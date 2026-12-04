"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  createTrainingQuizSchema,
  type AvailableQuizCatalogItem,
  type HostQuizLiveSnapshot,
  type QuizDifficultyValue,
  type QuizPacingModeValue,
  type QuizSessionPurposeValue,
  type SessionQuizData,
  type TrainingQuizSessionSummary,
} from "@/lib/training/quiz-schemas";
import {
  canPerformHostAction,
  computeRemainingMs,
  computeResumedStartedAt,
  deriveQuizPhase,
} from "@/lib/training/quiz-state";
import {
  computeSessionPedagogicalAnalytics,
  type FinishedQuizInput,
} from "@/lib/training/quiz-analytics";
import {
  generateUniqueQuizCode,
  requireQuizSessionForHost,
  requireSessionForQuizAnimate,
  requireSessionForQuizRead,
  serializeHostLiveSnapshot,
} from "./quiz-auth";

const EMPTY_SESSION_QUIZ_DATA: SessionQuizData = {
  activeSessionIds: [],
  sessions: [],
  byInscription: {},
  groupStats: {
    finishedCount: 0,
    positioningAveragePercent: null,
    latestRevisionOrEvalAveragePercent: null,
    averageProgressionDelta: null,
    weakestTopics: [],
  },
};

function matchesSessionType(
  sessionType: string,
  levelName: string | null,
  referencielLevels: readonly string[]
): boolean {
  const normalized = sessionType.trim().toUpperCase();
  if (referencielLevels.some((l) => l.trim().toUpperCase() === normalized)) {
    return true;
  }
  if (levelName && levelName.trim().toUpperCase().includes(normalized)) {
    return true;
  }
  return false;
}

/**
 * Charge l'historique des quiz et la synthèse pédagogique d'une session de formation.
 * Utilisé dans la phase « Animer », « Clôturer → Résultats » et « Documents ».
 */
export async function getSessionQuizData(
  trainingSessionId: string
): Promise<SessionQuizData> {
  await requireSessionForQuizRead(trainingSessionId);

  const [inscriptions, quizSessions] = await Promise.all([
    prisma.inscription.findMany({
      where: { trainingSessionId },
      select: { id: true, traineeId: true },
    }),
    prisma.quizSession.findMany({
      where: { trainingSessionId },
      orderBy: { createdAt: "desc" },
      include: {
        group: { select: { name: true } },
        quiz: {
          select: {
            id: true,
            title: true,
            passingScore: true,
            questions: {
              orderBy: { id: "asc" },
              select: {
                id: true,
                topic: {
                  select: { id: true, chapter: true, title: true },
                },
              },
            },
          },
        },
        participants: {
          select: {
            id: true,
            traineeId: true,
            answers: {
              select: {
                questionId: true,
                isCorrect: true,
                responseTime: true,
              },
            },
          },
        },
      },
    }),
  ]);

  if (quizSessions.length === 0) return EMPTY_SESSION_QUIZ_DATA;

  const activeSessionIds: string[] = [];
  const finishedInputs: FinishedQuizInput[] = [];

  const sessions: TrainingQuizSessionSummary[] = quizSessions.map((qs) => {
    const questionCount = qs.quiz.questions.length;
    const phase = deriveQuizPhase({
      status: qs.status,
      currentQuestionId: qs.currentQuestionId,
      currentQuestionRevealedAt: qs.currentQuestionRevealedAt,
      pausedAt: qs.pausedAt,
    });
    if (qs.status !== "FINISHED") {
      activeSessionIds.push(qs.id);
    }

    let averageAccuracyPercent: number | null = null;
    let passRatePercent: number | null = null;

    if (qs.status === "FINISHED") {
      finishedInputs.push({
        id: qs.id,
        quizTitle: qs.quiz.title,
        label: qs.label,
        purpose: (qs.purpose as QuizSessionPurposeValue | null) ?? null,
        finishedAt: (qs.finishedAt ?? qs.updatedAt).toISOString(),
        passingScore: qs.quiz.passingScore,
        questions: qs.quiz.questions.map((q) => ({
          id: q.id,
          topic: q.topic,
        })),
        participants: qs.participants.map((p) => ({
          traineeId: p.traineeId,
          answers: p.answers,
        })),
      });

      if (qs.participants.length > 0 && questionCount > 0) {
        const accuracies = qs.participants.map((p) => {
          const correct = p.answers.filter((a) => a.isCorrect).length;
          return Math.round((correct / questionCount) * 100);
        });
        averageAccuracyPercent = Math.round(
          accuracies.reduce((s, v) => s + v, 0) / accuracies.length
        );
        const passedCount = accuracies.filter(
          (a) => a >= qs.quiz.passingScore
        ).length;
        passRatePercent = Math.round(
          (passedCount / qs.participants.length) * 100
        );
      }
    }

    return {
      id: qs.id,
      code: qs.code,
      quizId: qs.quizId,
      quizTitle: qs.quiz.title,
      passingScore: qs.quiz.passingScore,
      questionCount,
      status: qs.status,
      phase,
      purpose: (qs.purpose as QuizSessionPurposeValue | null) ?? null,
      label: qs.label,
      groupId: qs.groupId,
      groupName: qs.group?.name ?? null,
      difficulty: (qs.difficulty as QuizDifficultyValue) ?? "medium",
      pacingMode: (qs.pacingMode as QuizPacingModeValue) ?? "HOST_CONTROLLED",
      startedAt: qs.startedAt?.toISOString() ?? null,
      finishedAt: qs.finishedAt?.toISOString() ?? null,
      createdAt: qs.createdAt.toISOString(),
      participantCount: qs.participants.length,
      averageAccuracyPercent,
      passRatePercent,
    };
  });

  const analytics = computeSessionPedagogicalAnalytics({
    inscriptions,
    finishedQuizzes: finishedInputs,
  });

  return {
    activeSessionIds,
    sessions,
    byInscription: analytics.byInscription,
    groupStats: analytics.groupStats,
  };
}

/**
 * Liste les quiz publics publiés de la plateforme (V1), triés en mettant en
 * avant ceux qui correspondent au type de la session (PSC, PSE1, PSE2, SST…).
 */
export async function getAvailableQuizzesForSession(
  trainingSessionId: string
): Promise<AvailableQuizCatalogItem[]> {
  const { session } = await requireSessionForQuizAnimate(trainingSessionId);

  const quizzes = await prisma.quiz.findMany({
    where: {
      status: "PUBLISHED",
      archivedAt: null,
      questions: { some: {} },
    },
    orderBy: { id: "desc" },
    include: {
      level: { select: { name: true } },
      referenciel: { select: { title: true, levels: true } },
      questions: { select: { id: true, topicId: true } },
    },
  });

  const items: AvailableQuizCatalogItem[] = quizzes.map((q) => {
    const referencielLevels = q.referenciel?.levels ?? [];
    const topicIds = new Set(
      q.questions.map((qn) => qn.topicId).filter((id): id is string => !!id)
    );
    return {
      id: q.id,
      title: q.title,
      timePerQuestion: q.timePerQuestion,
      passingScore: q.passingScore,
      questionCount: q.questions.length,
      levelName: q.level?.name ?? null,
      referencielTitle: q.referenciel?.title ?? null,
      referencielLevels,
      topicCount: topicIds.size,
      matchesSessionType: matchesSessionType(
        session.type,
        q.level?.name ?? null,
        referencielLevels
      ),
    };
  });

  return items.sort((a, b) => {
    if (a.matchesSessionType !== b.matchesSessionType) {
      return a.matchesSessionType ? -1 : 1;
    }
    return a.title.localeCompare(b.title, "fr");
  });
}

export async function createTrainingQuizSession(
  trainingSessionId: string,
  rawInput: unknown
): Promise<HostQuizLiveSnapshot> {
  const { user, session } =
    await requireSessionForQuizAnimate(trainingSessionId);
  const input = createTrainingQuizSchema.parse(rawInput);

  if (
    input.groupId &&
    !session.groups.some((group) => group.id === input.groupId)
  ) {
    throw new Error("Groupe introuvable pour cette session");
  }

  // Règle d'unicité opérationnelle : 1 seul quiz actif par périmètre (session ou groupe)
  const conflictingActive = await prisma.quizSession.findFirst({
    where: {
      trainingSessionId: session.id,
      status: { in: ["LOBBY", "IN_PROGRESS"] },
      ...(input.groupId
        ? { OR: [{ groupId: null }, { groupId: input.groupId }] }
        : {}),
    },
    select: { id: true },
  });
  if (conflictingActive) {
    throw new Error(
      "Un quiz est déjà actif pour ce périmètre. Clôturez-le avant d'en lancer un nouveau."
    );
  }

  const quiz = await prisma.quiz.findFirst({
    where: { id: input.quizId, status: "PUBLISHED", archivedAt: null },
    include: { _count: { select: { questions: true } } },
  });
  if (!quiz) throw new Error("Quiz introuvable ou indisponible");
  if (quiz._count.questions === 0) {
    throw new Error("Ce quiz ne contient aucune question");
  }

  const code = await generateUniqueQuizCode();
  const created = await prisma.quizSession.create({
    data: {
      code,
      quizId: quiz.id,
      status: "LOBBY",
      difficulty: input.difficulty,
      hostId: user.id,
      trainingSessionId: session.id,
      purpose: input.purpose,
      label: input.label?.trim() || null,
      groupId: input.groupId ?? null,
      pacingMode: input.pacingMode,
      showLeaderboardToTrainees: input.showLeaderboardToTrainees,
      anonymousProjection: input.anonymousProjection,
    },
    select: { id: true },
  });

  logger.info(
    `Quiz de formation créé (${code}) pour la session ${session.id} par ${user.id}`
  );
  revalidatePath(`/admin/training/sessions/${session.id}`);

  const { quizSession } = await requireQuizSessionForHost(created.id);
  return serializeHostLiveSnapshot(quizSession);
}

export async function getHostQuizLiveSnapshot(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId);
  return serializeHostLiveSnapshot(quizSession);
}

export async function startTrainingQuizSession(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireEditable: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "start")) {
    throw new Error("Ce quiz a déjà démarré");
  }
  const firstQuestion = quizSession.quiz.questions[0];
  if (!firstQuestion) {
    throw new Error("Ce quiz ne contient aucune question");
  }

  const now = new Date();
  await prisma.quizSession.updateMany({
    where: { id: quizSession.id, status: "LOBBY" },
    data: {
      status: "IN_PROGRESS",
      currentQuestionId: firstQuestion.id,
      currentQuestionStartedAt: now,
      currentQuestionRevealedAt: null,
      pausedAt: null,
      pausedRemainingMs: null,
      startedAt: now,
    },
  });

  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function pauseTrainingQuizQuestion(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireEditable: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "pause")) {
    throw new Error("Impossible de mettre en pause dans cet état");
  }

  const now = new Date();
  const remainingMs = computeRemainingMs({
    difficulty: quizSession.difficulty,
    timePerQuestion: quizSession.quiz.timePerQuestion,
    currentQuestionStartedAt: quizSession.currentQuestionStartedAt,
    pausedAt: null,
    pausedRemainingMs: null,
    nowMs: now.getTime(),
  });

  await prisma.quizSession.updateMany({
    where: {
      id: quizSession.id,
      status: "IN_PROGRESS",
      currentQuestionId: quizSession.currentQuestionId,
      pausedAt: null,
      currentQuestionRevealedAt: null,
    },
    data: {
      pausedAt: now,
      pausedRemainingMs: remainingMs,
    },
  });

  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function resumeTrainingQuizQuestion(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireEditable: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "resume")) {
    throw new Error("Le quiz n'est pas en pause");
  }

  const nowMs = Date.now();
  const resumedStartedAt = computeResumedStartedAt({
    timePerQuestion: quizSession.quiz.timePerQuestion,
    pausedRemainingMs: quizSession.pausedRemainingMs,
    nowMs,
  });

  await prisma.quizSession.updateMany({
    where: {
      id: quizSession.id,
      status: "IN_PROGRESS",
      currentQuestionId: quizSession.currentQuestionId,
      pausedAt: { not: null },
      currentQuestionRevealedAt: null,
    },
    data: {
      currentQuestionStartedAt: resumedStartedAt,
      pausedAt: null,
      pausedRemainingMs: null,
    },
  });

  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function revealTrainingQuizQuestion(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireEditable: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "reveal")) {
    throw new Error("Impossible de révéler la correction dans cet état");
  }

  await prisma.quizSession.updateMany({
    where: {
      id: quizSession.id,
      status: "IN_PROGRESS",
      currentQuestionId: quizSession.currentQuestionId,
      currentQuestionRevealedAt: null,
    },
    data: {
      currentQuestionRevealedAt: new Date(),
      pausedAt: null,
      pausedRemainingMs: null,
    },
  });

  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function nextTrainingQuizQuestion(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireEditable: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "next")) {
    throw new Error("Impossible de passer à la question suivante");
  }

  const questions = quizSession.quiz.questions;
  const expectedQuestionId = quizSession.currentQuestionId;
  const currentIdx = questions.findIndex((q) => q.id === expectedQuestionId);

  const now = new Date();
  if (currentIdx === -1 || currentIdx >= questions.length - 1) {
    const res = await prisma.quizSession.updateMany({
      where: {
        id: quizSession.id,
        status: "IN_PROGRESS",
        currentQuestionId: expectedQuestionId,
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
    if (res.count > 0) {
      revalidatePath(
        `/admin/training/sessions/${quizSession.trainingSessionId}`
      );
    }
  } else {
    const nextQ = questions[currentIdx + 1];
    await prisma.quizSession.updateMany({
      where: {
        id: quizSession.id,
        status: "IN_PROGRESS",
        currentQuestionId: expectedQuestionId,
      },
      data: {
        currentQuestionId: nextQ.id,
        currentQuestionStartedAt: now,
        currentQuestionRevealedAt: null,
        pausedAt: null,
        pausedRemainingMs: null,
      },
    });
  }

  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function finishTrainingQuizSession(
  quizSessionId: string
): Promise<HostQuizLiveSnapshot> {
  // Autorisé même si la session de formation vient d'être clôturée afin
  // qu'aucun quiz actif ne reste bloqué jusqu'au cron de nettoyage.
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireCanAnimate: true,
  });
  const phase = deriveQuizPhase(quizSession);
  if (!canPerformHostAction(phase, "finish")) {
    return serializeHostLiveSnapshot(quizSession);
  }

  const res = await prisma.quizSession.updateMany({
    where: { id: quizSession.id, status: { not: "FINISHED" } },
    data: {
      status: "FINISHED",
      currentQuestionId: null,
      currentQuestionStartedAt: null,
      currentQuestionRevealedAt: null,
      pausedAt: null,
      pausedRemainingMs: null,
      finishedAt: new Date(),
    },
  });

  if (res.count > 0) {
    revalidatePath(`/admin/training/sessions/${quizSession.trainingSessionId}`);
  }
  const reloaded = await requireQuizSessionForHost(quizSession.id);
  return serializeHostLiveSnapshot(reloaded.quizSession);
}

export async function deleteTrainingQuizSession(
  quizSessionId: string
): Promise<{ deleted: true }> {
  // Autorisé même si la session de formation est clôturée (salon LOBBY vide)
  const { quizSession } = await requireQuizSessionForHost(quizSessionId, {
    requireCanAnimate: true,
  });
  const totalAnswers = quizSession.participants.reduce(
    (sum, p) => sum + p.answers.length,
    0
  );
  if (quizSession.status !== "LOBBY" || totalAnswers > 0) {
    throw new Error(
      "Impossible de supprimer un quiz déjà commencé ou contenant des réponses (traçabilité pédagogique)."
    );
  }

  await prisma.quizSession.delete({ where: { id: quizSession.id } });
  revalidatePath(`/admin/training/sessions/${quizSession.trainingSessionId}`);
  return { deleted: true };
}
