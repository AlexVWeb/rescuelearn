import { logger } from "@/lib/logger";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withCronMonitor } from "@/lib/sentry/cron";

async function handler(req: NextRequest) {
  const authHeader = req.headers.get("authorization");

  // En production, Vercel injecte CRON_SECRET et passe l'en-tête Authorization: Bearer <CRON_SECRET>
  if (
    process.env.NODE_ENV === "production" &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    logger.warn(
      "Tentative non autorisée d'accès au cron de nettoyage des sessions"
    );
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);

    // 2h pour les salons publics, 6h pour les quiz de session de formation
    // (ex: pause déjeuner en salle) tout en préservant l'historique FINISHED.
    const result = await prisma.quizSession.updateMany({
      where: {
        status: { in: ["LOBBY", "IN_PROGRESS"] },
        OR: [
          { trainingSessionId: null, updatedAt: { lt: twoHoursAgo } },
          {
            trainingSessionId: { not: null },
            updatedAt: { lt: sixHoursAgo },
          },
        ],
      },
      data: {
        status: "FINISHED",
        currentQuestionId: null,
        currentQuestionStartedAt: null,
        currentQuestionRevealedAt: null,
        pausedAt: null,
        pausedRemainingMs: null,
        finishedAt: now,
      },
    });

    logger.info(
      `Nettoyage des sessions de quiz inactives terminé : ${result.count} sessions clôturées.`
    );
    return NextResponse.json({
      success: true,
      closedSessionsCount: result.count,
    });
  } catch (error) {
    logger.error("Le cron de nettoyage des sessions de quiz a échoué :", error);
    return NextResponse.json(
      { success: false, error: "Failed to cleanup stale sessions" },
      { status: 500 }
    );
  }
}

export const GET = withCronMonitor("/api/cron/cleanup-sessions", handler);
