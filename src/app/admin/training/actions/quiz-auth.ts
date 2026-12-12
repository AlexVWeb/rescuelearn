import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireOrganisme } from "@/lib/context";
import { hasRole, UserRole } from "@/lib/roles";
import { isModuleActive } from "@/lib/organisme-modules/service";
import { buildQuestionReference } from "@/lib/question-reference";
import { isCountedInscription } from "@/app/admin/training/lib/group-rules";
import { SESSION_STATUS } from "@/app/admin/training/types";
import { deriveQuizPhase } from "@/lib/training/quiz-state";
import { resolveCorrectOptionId } from "@/lib/training/quiz-analytics";
import type {
  HostQuizLiveSnapshot,
  HostQuizQuestionView,
  QuizDifficultyValue,
  QuizPacingModeValue,
  QuizParticipantView,
  QuizSessionPurposeValue,
  SessionTargetTrainee,
} from "@/lib/training/quiz-schemas";

export const QUIZ_MODULE_INACTIVE_ERROR =
  "Le module Quiz multijoueur n'est pas activé pour votre organisme.";
export const QUIZ_FORBIDDEN_ERROR =
  "Seuls les formateurs rattachés à cette session ou les administrateurs de l'organisme peuvent animer ce quiz.";
export const QUIZ_SESSION_CLOSED_ERROR =
  "Impossible d'animer un quiz sur une session clôturée.";

export function isSessionClosed(status: string): boolean {
  return (
    status === SESSION_STATUS.TERMINEE || status === SESSION_STATUS.ANNULEE
  );
}

/**
 * Co-animation : autorise les ADMIN_ORGANISME / SUPER_ADMIN de l'organisme,
 * le formateur propriétaire et tous les formateurs rattachés à la session.
 */
export function canAnimateTrainingSession(
  user: { id: string; roles: unknown },
  session: {
    formateurId: string;
    formateurs: ReadonlyArray<{ userId: string }>;
  }
): boolean {
  if (
    hasRole(user.roles, UserRole.SUPER_ADMIN) ||
    hasRole(user.roles, UserRole.ADMIN_ORGANISME)
  ) {
    return true;
  }
  if (session.formateurId === user.id) return true;
  return session.formateurs.some((f) => f.userId === user.id);
}

export async function requireQuizModuleAccess(organismeId: string) {
  const active = await isModuleActive(organismeId, "quiz");
  if (!active) {
    throw new Error(QUIZ_MODULE_INACTIVE_ERROR);
  }
}

export async function requireSessionForQuizRead(trainingSessionId: string) {
  const user = await requireOrganisme();
  const session = await prisma.trainingSession.findFirst({
    where: { id: trainingSessionId, organismeId: user.organismeId },
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      organismeId: true,
      formateurId: true,
      formateurs: { select: { userId: true } },
      groups: { select: { id: true, name: true } },
    },
  });
  if (!session) throw new Error("Session introuvable");
  return { user, session };
}

export async function requireSessionForQuizAnimate(trainingSessionId: string) {
  const { user, session } = await requireSessionForQuizRead(trainingSessionId);
  await requireQuizModuleAccess(session.organismeId);
  if (isSessionClosed(session.status)) {
    throw new Error(QUIZ_SESSION_CLOSED_ERROR);
  }
  if (!canAnimateTrainingSession(user, session)) {
    throw new Error(QUIZ_FORBIDDEN_ERROR);
  }
  return { user, session };
}

export async function requireQuizSessionForHost(
  quizSessionId: string,
  options: { requireEditable?: boolean; requireCanAnimate?: boolean } = {}
) {
  const user = await requireOrganisme();
  const quizSession = await prisma.quizSession.findFirst({
    where: {
      id: quizSessionId,
      trainingSessionId: { not: null },
      trainingSession: { organismeId: user.organismeId },
    },
    include: {
      group: { select: { id: true, name: true } },
      trainingSession: {
        select: {
          id: true,
          title: true,
          status: true,
          organismeId: true,
          formateurId: true,
          formateurs: { select: { userId: true } },
          inscriptions: {
            include: { trainee: true },
            orderBy: { id: "asc" },
          },
        },
      },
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
        include: {
          trainee: true,
          answers: { orderBy: { answeredAt: "asc" } },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!quizSession || !quizSession.trainingSession) {
    throw new Error("Session de quiz introuvable");
  }

  if (options.requireEditable) {
    await requireQuizModuleAccess(quizSession.trainingSession.organismeId);
    if (isSessionClosed(quizSession.trainingSession.status)) {
      throw new Error(QUIZ_SESSION_CLOSED_ERROR);
    }
    if (!canAnimateTrainingSession(user, quizSession.trainingSession)) {
      throw new Error(QUIZ_FORBIDDEN_ERROR);
    }
  } else if (options.requireCanAnimate) {
    if (!canAnimateTrainingSession(user, quizSession.trainingSession)) {
      throw new Error(QUIZ_FORBIDDEN_ERROR);
    }
  }

  return { user, quizSession };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/** Génère un code unique sur toute la table QuizSession (évite les collisions @unique). */
export async function generateUniqueQuizCode(): Promise<string> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const code = randomCode(attempt < 10 ? 4 : 6);
    const existing = await prisma.quizSession.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  throw new Error("Impossible de générer un code de salon unique");
}

type LoadedHostQuizSession = Awaited<
  ReturnType<typeof requireQuizSessionForHost>
>["quizSession"];

function formatTraineeFullName(
  trainee: { firstName: string | null; lastName: string | null } | null
): string | null {
  if (!trainee) return null;
  const name = [trainee.firstName, trainee.lastName]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(" ")
    .trim();
  return name || null;
}

export function serializeHostLiveSnapshot(
  quizSession: LoadedHostQuizSession
): HostQuizLiveSnapshot {
  const ts = quizSession.trainingSession!;
  const referenciel = quizSession.quiz.referenciel;

  const questions: HostQuizQuestionView[] = quizSession.quiz.questions.map(
    (q) => ({
      id: q.id,
      text: q.text,
      correctAnswer: q.correctAnswer,
      correctOptionId: resolveCorrectOptionId(q.options, q.correctAnswer),
      explanation: q.explanation,
      reference: buildQuestionReference({
        topic: q.topic,
        quiz: { referenciel },
      }),
      topic: q.topic
        ? { id: q.topic.id, chapter: q.topic.chapter, title: q.topic.title }
        : null,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
    })
  );

  const participants: QuizParticipantView[] = quizSession.participants.map(
    (p) => ({
      id: p.id,
      nickname: p.nickname,
      traineeId: p.traineeId,
      traineeFullName: formatTraineeFullName(p.trainee),
      score: p.score,
      joinedAt: p.joinedAt.toISOString(),
      answers: p.answers.map((a) => ({
        id: a.id,
        participantId: a.participantId,
        questionId: a.questionId,
        optionId: a.optionId,
        isCorrect: a.isCorrect,
        responseTime: a.responseTime,
        answeredAt: a.answeredAt.toISOString(),
      })),
    })
  );

  const targetTrainees: SessionTargetTrainee[] = ts.inscriptions
    .filter((ins) => {
      if (!isCountedInscription(ins.status)) return false;
      if (quizSession.groupId && ins.groupId !== quizSession.groupId) {
        return false;
      }
      return true;
    })
    .map((ins) => ({
      inscriptionId: ins.id,
      traineeId: ins.traineeId,
      fullName: formatTraineeFullName(ins.trainee) ?? "Stagiaire",
      groupId: ins.groupId,
      hasAccessLink: Boolean(ins.accessTokenHash),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "fr"));

  return {
    id: quizSession.id,
    code: quizSession.code,
    trainingSessionId: ts.id,
    trainingSessionTitle: ts.title,
    quizId: quizSession.quizId,
    quizTitle: quizSession.quiz.title,
    passingScore: quizSession.quiz.passingScore,
    timePerQuestion: quizSession.quiz.timePerQuestion,
    status: quizSession.status,
    phase: deriveQuizPhase({
      status: quizSession.status,
      currentQuestionId: quizSession.currentQuestionId,
      currentQuestionRevealedAt: quizSession.currentQuestionRevealedAt,
      pausedAt: quizSession.pausedAt,
    }),
    purpose: (quizSession.purpose as QuizSessionPurposeValue | null) ?? null,
    label: quizSession.label,
    groupId: quizSession.groupId,
    groupName: quizSession.group?.name ?? null,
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
    startedAt: quizSession.startedAt?.toISOString() ?? null,
    finishedAt: quizSession.finishedAt?.toISOString() ?? null,
    createdAt: quizSession.createdAt.toISOString(),
    showLeaderboardToTrainees: quizSession.showLeaderboardToTrainees,
    anonymousProjection: quizSession.anonymousProjection,
    serverNow: new Date().toISOString(),
    questions,
    participants,
    targetTrainees,
  };
}
