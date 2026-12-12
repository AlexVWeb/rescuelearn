"use server";

import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { isModuleActive } from "@/lib/organisme-modules/service";
import { buildQuestionReference } from "@/lib/question-reference";
import { RetentionService } from "@/lib/retention-service";
import { getTraineeInscription, requireTrainee } from "@/lib/trainee-session";
import { isCountedInscription } from "@/app/admin/training/lib/group-rules";
import {
  submitTrainingAnswerSchema,
  type QuizDifficultyValue,
  type QuizPacingModeValue,
  type QuizSessionPurposeValue,
  type TraineeQuestionRevealView,
  type TraineeQuizLiveSnapshot,
} from "@/lib/training/quiz-schemas";
import {
  computeSpeedPoints,
  deriveQuizPhase,
  evaluateResponseTiming,
} from "@/lib/training/quiz-state";
import {
  buildTraineeDisplayNickname,
  resolveCorrectOptionId,
} from "@/lib/training/quiz-analytics";

async function loadAuthorizedTraineeQuiz(
  inscriptionId: string,
  quizSessionId: string
) {
  const access = await requireTrainee();
  const inscription = await getTraineeInscription(access, inscriptionId);
  if (!inscription) {
    return { ok: false as const, error: "Formation introuvable." };
  }
  if (!isCountedInscription(inscription.status)) {
    return {
      ok: false as const,
      error: "Votre inscription ne permet pas d'accéder à ce quiz.",
    };
  }

  const quizModuleActive = await isModuleActive(
    inscription.trainingSession.organismeId,
    "quiz"
  );
  if (!quizModuleActive) {
    return {
      ok: false as const,
      error: "Le module quiz n'est pas actif pour cette formation.",
    };
  }

  const quizSession = await prisma.quizSession.findFirst({
    where: {
      id: quizSessionId,
      trainingSessionId: inscription.trainingSessionId,
    },
    include: {
      quiz: {
        include: {
          referenciel: { select: { title: true, pdfUrl: true } },
          questions: {
            orderBy: { id: "asc" },
            include: {
              options: { orderBy: { id: "asc" } },
              topic: {
                select: {
                  id: true,
                  chapter: true,
                  title: true,
                  pageStart: true,
                  pageEnd: true,
                  referenciel: { select: { title: true, pdfUrl: true } },
                },
              },
            },
          },
        },
      },
      participants: {
        include: { answers: { orderBy: { answeredAt: "asc" } } },
        orderBy: { score: "desc" },
      },
    },
  });

  if (!quizSession) {
    return { ok: false as const, error: "Session de quiz introuvable." };
  }
  if (quizSession.groupId && quizSession.groupId !== inscription.groupId) {
    return {
      ok: false as const,
      error: "Ce quiz est réservé à un autre groupe de la session.",
    };
  }

  return { ok: true as const, inscription, quizSession };
}

type LoadedTraineeContext = Extract<
  Awaited<ReturnType<typeof loadAuthorizedTraineeQuiz>>,
  { ok: true }
>;

function buildTraineeSnapshot(
  ctx: LoadedTraineeContext,
  participantId: string
): TraineeQuizLiveSnapshot | null {
  const { quizSession } = ctx;
  const participant = quizSession.participants.find(
    (p) => p.id === participantId
  );
  if (!participant) return null;

  const phase = deriveQuizPhase({
    status: quizSession.status,
    currentQuestionId: quizSession.currentQuestionId,
    currentQuestionRevealedAt: quizSession.currentQuestionRevealedAt,
    pausedAt: quizSession.pausedAt,
  });

  const isHard = quizSession.difficulty === "hard";
  const referenciel = quizSession.quiz.referenciel;
  const revealsByQuestionId: Record<number, TraineeQuestionRevealView> = {};

  for (const q of quizSession.quiz.questions) {
    const canRevealThisQuestion =
      phase === "FINISHED" ||
      (!isHard &&
        phase === "QUESTION_REVEAL" &&
        q.id === quizSession.currentQuestionId);

    if (canRevealThisQuestion) {
      revealsByQuestionId[q.id] = {
        questionId: q.id,
        correctOptionId: resolveCorrectOptionId(q.options, q.correctAnswer),
        explanation: q.explanation,
        reference: buildQuestionReference({
          topic: q.topic,
          quiz: { referenciel },
        }),
      };
    }
  }

  const leaderboard =
    phase === "FINISHED" && quizSession.showLeaderboardToTrainees
      ? quizSession.participants.map((p) => ({
          participantId: p.id,
          nickname: p.nickname,
          score: p.score,
          correctCount: p.answers.filter((a) => a.isCorrect).length,
          isMe: p.id === participant.id,
        }))
      : [];

  return {
    id: quizSession.id,
    trainingSessionId: quizSession.trainingSessionId!,
    quizTitle: quizSession.quiz.title,
    passingScore: quizSession.quiz.passingScore,
    timePerQuestion: quizSession.quiz.timePerQuestion,
    status: quizSession.status,
    phase,
    purpose: (quizSession.purpose as QuizSessionPurposeValue | null) ?? null,
    label: quizSession.label,
    difficulty: (quizSession.difficulty as QuizDifficultyValue) ?? "medium",
    pacingMode:
      (quizSession.pacingMode as QuizPacingModeValue) ?? "HOST_CONTROLLED",
    currentQuestionId: quizSession.currentQuestionId,
    currentQuestionStartedAt:
      quizSession.currentQuestionStartedAt?.toISOString() ?? null,
    currentQuestionRevealedAt:
      quizSession.currentQuestionRevealedAt?.toISOString() ?? null,
    pausedAt: quizSession.pausedAt?.toISOString() ?? null,
    pausedRemainingMs: quizSession.pausedRemainingMs,
    showLeaderboardToTrainees: quizSession.showLeaderboardToTrainees,
    serverNow: new Date().toISOString(),
    participant: {
      id: participant.id,
      nickname: participant.nickname,
      score: participant.score,
    },
    questions: quizSession.quiz.questions.map((q) => ({
      id: q.id,
      text: q.text,
      topic: q.topic
        ? { id: q.topic.id, chapter: q.topic.chapter, title: q.topic.title }
        : null,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
    })),
    myAnswers: participant.answers.map((a) => ({
      id: a.id,
      participantId: a.participantId,
      questionId: a.questionId,
      optionId: a.optionId,
      isCorrect: a.isCorrect,
      responseTime: a.responseTime,
      answeredAt: a.answeredAt.toISOString(),
    })),
    revealsByQuestionId,
    leaderboard,
  };
}

/**
 * Connexion en 1 clic idempotente depuis /espace (sans saisie de pseudo).
 * Autorisée en LOBBY, en IN_PROGRESS (retardataire / reconnexion) et en lecture
 * seule sur FINISHED si le stagiaire y a déjà participé.
 */
export async function joinTrainingQuizAction(
  inscriptionId: string,
  quizSessionId: string
): Promise<
  { ok: true; data: TraineeQuizLiveSnapshot } | { ok: false; error: string }
> {
  const ctx = await loadAuthorizedTraineeQuiz(inscriptionId, quizSessionId);
  if (!ctx.ok) return ctx;

  const { inscription, quizSession } = ctx;
  const existing = quizSession.participants.find(
    (p) => p.traineeId === inscription.traineeId
  );

  if (existing) {
    const snap = buildTraineeSnapshot(ctx, existing.id);
    return snap
      ? { ok: true, data: snap }
      : { ok: false, error: "Impossible de charger votre participation." };
  }

  if (quizSession.status === "FINISHED") {
    return {
      ok: false,
      error: "Ce quiz est terminé et vous n'y avez pas participé.",
    };
  }

  function isUniqueConstraintError(err: unknown): boolean {
    return (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: unknown }).code === "P2002"
    );
  }

  let knownNicknames = quizSession.participants.map((p) => p.nickname);

  try {
    let participant: { id: string } | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const nickname = buildTraineeDisplayNickname(
        inscription.trainee,
        knownNicknames
      );
      try {
        participant = await prisma.quizParticipant.upsert({
          where: {
            sessionId_traineeId: {
              sessionId: quizSession.id,
              traineeId: inscription.traineeId,
            },
          },
          update: {},
          create: {
            sessionId: quizSession.id,
            traineeId: inscription.traineeId,
            nickname,
          },
        });
        break;
      } catch (err) {
        if (!isUniqueConstraintError(err) || attempt === 4) {
          throw err;
        }
        // Concurrence : soit double clic du même stagiaire, soit homonyme simultané
        const already = await prisma.quizParticipant.findUnique({
          where: {
            sessionId_traineeId: {
              sessionId: quizSession.id,
              traineeId: inscription.traineeId,
            },
          },
          select: { id: true },
        });
        if (already) {
          participant = already;
          break;
        }
        const currentParticipants = await prisma.quizParticipant.findMany({
          where: { sessionId: quizSession.id },
          select: { nickname: true },
        });
        knownNicknames = [
          ...new Set([...currentParticipants.map((p) => p.nickname), nickname]),
        ];
      }
    }

    if (!participant) {
      return { ok: false, error: "Impossible de rejoindre le quiz." };
    }

    await RetentionService.touchTrainee(inscription.traineeId).catch((err) => {
      logger.warn("Impossible de rafraîchir lastActivityAt stagiaire", err);
    });

    const refreshed = await loadAuthorizedTraineeQuiz(
      inscriptionId,
      quizSessionId
    );
    if (!refreshed.ok) return refreshed;

    const snap = buildTraineeSnapshot(refreshed, participant.id);
    return snap
      ? { ok: true, data: snap }
      : { ok: false, error: "Impossible de charger votre participation." };
  } catch (error) {
    logger.error("Erreur lors de la connexion stagiaire au quiz", error);
    return { ok: false, error: "Impossible de rejoindre le quiz." };
  }
}

export async function getTraineeQuizSnapshot(
  inscriptionId: string,
  quizSessionId: string
): Promise<
  { ok: true; data: TraineeQuizLiveSnapshot } | { ok: false; error: string }
> {
  const ctx = await loadAuthorizedTraineeQuiz(inscriptionId, quizSessionId);
  if (!ctx.ok) return ctx;

  const participant = ctx.quizSession.participants.find(
    (p) => p.traineeId === ctx.inscription.traineeId
  );
  if (!participant) {
    return joinTrainingQuizAction(inscriptionId, quizSessionId);
  }

  const snap = buildTraineeSnapshot(ctx, participant.id);
  return snap
    ? { ok: true, data: snap }
    : { ok: false, error: "Participation introuvable." };
}

export async function submitTrainingQuizAnswer(rawInput: {
  inscriptionId: string;
  quizSessionId: string;
  questionId: number;
  optionId: number;
}): Promise<
  | {
      ok: true;
      answer: {
        id: string;
        questionId: number;
        optionId: number;
        isCorrect: boolean;
        responseTime: number;
        answeredAt: string;
      };
      points: number;
      reveal: TraineeQuestionRevealView | null;
    }
  | { ok: false; error: string }
> {
  const parsed = submitTrainingAnswerSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Paramètres de réponse invalides." };
  }
  const { inscriptionId, quizSessionId, questionId, optionId } = parsed.data;

  const ctx = await loadAuthorizedTraineeQuiz(inscriptionId, quizSessionId);
  if (!ctx.ok) return ctx;

  const { inscription, quizSession } = ctx;
  const phase = deriveQuizPhase({
    status: quizSession.status,
    currentQuestionId: quizSession.currentQuestionId,
    currentQuestionRevealedAt: quizSession.currentQuestionRevealedAt,
    pausedAt: quizSession.pausedAt,
  });

  if (
    phase !== "QUESTION_OPEN" ||
    quizSession.currentQuestionId !== questionId
  ) {
    return {
      ok: false,
      error: "Cette question n'accepte plus de réponse pour le moment.",
    };
  }

  const participant = quizSession.participants.find(
    (p) => p.traineeId === inscription.traineeId
  );
  if (!participant) {
    return { ok: false, error: "Vous n'êtes pas inscrit dans ce salon." };
  }

  const already = participant.answers.find((a) => a.questionId === questionId);
  if (already) {
    return { ok: false, error: "Vous avez déjà répondu à cette question." };
  }

  const question = quizSession.quiz.questions.find((q) => q.id === questionId);
  if (!question) {
    return { ok: false, error: "Question introuvable." };
  }
  if (!question.options.some((o) => o.id === optionId)) {
    return { ok: false, error: "Option invalide pour cette question." };
  }

  const { responseTimeMs, isTimeout } = evaluateResponseTiming({
    difficulty: quizSession.difficulty,
    timePerQuestion: quizSession.quiz.timePerQuestion,
    currentQuestionStartedAt: quizSession.currentQuestionStartedAt,
    nowMs: Date.now(),
  });

  const correctOptionId = resolveCorrectOptionId(
    question.options,
    question.correctAnswer
  );
  const isCorrect = !isTimeout && correctOptionId === optionId;
  const points = computeSpeedPoints({
    isCorrect,
    difficulty: quizSession.difficulty,
    timePerQuestion: quizSession.quiz.timePerQuestion,
    responseTimeMs,
  });

  try {
    const [created] = await prisma.$transaction([
      prisma.quizAnswer.create({
        data: {
          participantId: participant.id,
          questionId,
          optionId,
          isCorrect,
          responseTime: responseTimeMs,
        },
      }),
      prisma.quizParticipant.update({
        where: { id: participant.id },
        data: { score: { increment: points } },
      }),
    ]);

    // En mode AUTO (non-hard), on renvoie la correction tout de suite ;
    // en mode HOST_CONTROLLED, on attend la révélation du formateur.
    const revealNow =
      quizSession.pacingMode === "AUTO" && quizSession.difficulty !== "hard";

    return {
      ok: true,
      answer: {
        id: created.id,
        questionId: created.questionId,
        optionId: created.optionId ?? optionId,
        isCorrect: created.isCorrect,
        responseTime: created.responseTime,
        answeredAt: created.answeredAt.toISOString(),
      },
      points,
      reveal: revealNow
        ? {
            questionId,
            correctOptionId,
            explanation: question.explanation,
            reference: buildQuestionReference({
              topic: question.topic,
              quiz: { referenciel: quizSession.quiz.referenciel },
            }),
          }
        : null,
    };
  } catch (error) {
    logger.error("Erreur lors de l'enregistrement de la réponse quiz", error);
    return { ok: false, error: "Impossible d'enregistrer votre réponse." };
  }
}

export async function getTraineeQuestionReveal(
  inscriptionId: string,
  quizSessionId: string,
  questionId: number
): Promise<
  { ok: true; reveal: TraineeQuestionRevealView } | { ok: false; error: string }
> {
  const ctx = await loadAuthorizedTraineeQuiz(inscriptionId, quizSessionId);
  if (!ctx.ok) return ctx;

  const { quizSession } = ctx;
  const phase = deriveQuizPhase({
    status: quizSession.status,
    currentQuestionId: quizSession.currentQuestionId,
    currentQuestionRevealedAt: quizSession.currentQuestionRevealedAt,
    pausedAt: quizSession.pausedAt,
  });

  const allowed =
    phase === "FINISHED" ||
    (quizSession.difficulty !== "hard" &&
      phase === "QUESTION_REVEAL" &&
      quizSession.currentQuestionId === questionId);

  if (!allowed) {
    return {
      ok: false,
      error: "La correction n'est pas encore disponible pour cette question.",
    };
  }

  const question = quizSession.quiz.questions.find((q) => q.id === questionId);
  if (!question) {
    return { ok: false, error: "Question introuvable." };
  }

  return {
    ok: true,
    reveal: {
      questionId: question.id,
      correctOptionId: resolveCorrectOptionId(
        question.options,
        question.correctAnswer
      ),
      explanation: question.explanation,
      reference: buildQuestionReference({
        topic: question.topic,
        quiz: { referenciel: quizSession.quiz.referenciel },
      }),
    },
  };
}
