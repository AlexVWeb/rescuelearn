import { z } from "zod";
import type { QuestionReference } from "@/lib/open-referenciel-pdf";

// ──────────────────────────────────────────────────────────────────────────
// CONSTANTES & ENUMS PARTAGÉS
// ──────────────────────────────────────────────────────────────────────────

export const QUIZ_SESSION_PURPOSE = {
  POSITIONING: "POSITIONING",
  REVISION: "REVISION",
  EVALUATION: "EVALUATION",
} as const;

export type QuizSessionPurposeValue =
  (typeof QUIZ_SESSION_PURPOSE)[keyof typeof QUIZ_SESSION_PURPOSE];

export const QUIZ_PURPOSE_LABELS: Record<QuizSessionPurposeValue, string> = {
  POSITIONING: "Positionnement initial",
  REVISION: "Révision",
  EVALUATION: "Évaluation / Bilan",
};

export const QUIZ_PURPOSE_SHORT_LABELS: Record<
  QuizSessionPurposeValue,
  string
> = {
  POSITIONING: "Pos.",
  REVISION: "Rév.",
  EVALUATION: "Bilan",
};

export const QUIZ_PACING_MODE = {
  HOST_CONTROLLED: "HOST_CONTROLLED",
  AUTO: "AUTO",
} as const;

export type QuizPacingModeValue =
  (typeof QUIZ_PACING_MODE)[keyof typeof QUIZ_PACING_MODE];

export const QUIZ_DIFFICULTY = {
  EASY: "easy",
  MEDIUM: "medium",
  HARD: "hard",
} as const;

export type QuizDifficultyValue =
  (typeof QUIZ_DIFFICULTY)[keyof typeof QUIZ_DIFFICULTY];

export const QUIZ_DIFFICULTY_LABELS: Record<QuizDifficultyValue, string> = {
  easy: "Sans chrono (pédagogique)",
  medium: "Chrono + correction",
  hard: "Examen (sans correction immédiate)",
};

export type QuizLivePhase =
  | "LOBBY"
  | "QUESTION_OPEN"
  | "QUESTION_PAUSED"
  | "QUESTION_REVEAL"
  | "FINISHED";

// ──────────────────────────────────────────────────────────────────────────
// SCHÉMAS ZOD (VALIDATION STRICTE DES ENTRÉES)
// ──────────────────────────────────────────────────────────────────────────

export const quizPurposeSchema = z.enum([
  QUIZ_SESSION_PURPOSE.POSITIONING,
  QUIZ_SESSION_PURPOSE.REVISION,
  QUIZ_SESSION_PURPOSE.EVALUATION,
]);

export const quizPacingModeSchema = z.enum([
  QUIZ_PACING_MODE.HOST_CONTROLLED,
  QUIZ_PACING_MODE.AUTO,
]);

export const quizDifficultySchema = z.enum([
  QUIZ_DIFFICULTY.EASY,
  QUIZ_DIFFICULTY.MEDIUM,
  QUIZ_DIFFICULTY.HARD,
]);

export const createTrainingQuizSchema = z.object({
  quizId: z.number().int().positive("Quiz invalide"),
  purpose: quizPurposeSchema.default(QUIZ_SESSION_PURPOSE.POSITIONING),
  label: z.string().trim().max(120, "Libellé trop long").nullable().optional(),
  groupId: z.string().trim().min(1).nullable().optional(),
  difficulty: quizDifficultySchema.default(QUIZ_DIFFICULTY.MEDIUM),
  pacingMode: quizPacingModeSchema.default(QUIZ_PACING_MODE.HOST_CONTROLLED),
  showLeaderboardToTrainees: z.boolean().default(true),
  anonymousProjection: z.boolean().default(true),
});

export type CreateTrainingQuizInput = z.infer<typeof createTrainingQuizSchema>;

export const submitTrainingAnswerSchema = z.object({
  inscriptionId: z.string().trim().min(1),
  quizSessionId: z.string().trim().min(1),
  questionId: z.number().int().positive(),
  optionId: z.number().int().positive(),
});

// ──────────────────────────────────────────────────────────────────────────
// TYPES SÉRIALISÉS (CLIENT / SERVEUR)
// ──────────────────────────────────────────────────────────────────────────

export interface AvailableQuizCatalogItem {
  id: number;
  title: string;
  timePerQuestion: number;
  passingScore: number;
  questionCount: number;
  levelName: string | null;
  referencielTitle: string | null;
  referencielLevels: string[];
  topicCount: number;
  matchesSessionType: boolean;
}

export interface QuizQuestionOptionView {
  id: number;
  text: string;
}

export interface QuizQuestionTopicView {
  id: string;
  chapter: string;
  title: string;
}

/** Question complète réservée au formateur (avec bonne réponse et explication). */
export interface HostQuizQuestionView {
  id: number;
  text: string;
  correctAnswer: string;
  correctOptionId: number | null;
  explanation: string | null;
  reference: QuestionReference | null;
  topic: QuizQuestionTopicView | null;
  options: QuizQuestionOptionView[];
}

/** Question sanitisée côté stagiaire (jamais de bonne réponse avant révélation). */
export interface TraineeQuizQuestionView {
  id: number;
  text: string;
  topic: QuizQuestionTopicView | null;
  options: QuizQuestionOptionView[];
}

export interface QuizAnswerRecordView {
  id: string;
  participantId: string;
  questionId: number;
  optionId: number | null;
  isCorrect: boolean;
  responseTime: number;
  answeredAt: string;
}

export interface QuizParticipantView {
  id: string;
  nickname: string;
  traineeId: string | null;
  traineeFullName: string | null;
  score: number;
  joinedAt: string;
  answers: QuizAnswerRecordView[];
}

export interface SessionTargetTrainee {
  inscriptionId: string;
  traineeId: string;
  fullName: string;
  groupId: string | null;
  hasAccessLink: boolean;
}

export interface HostQuizLiveSnapshot {
  id: string;
  code: string;
  trainingSessionId: string;
  trainingSessionTitle: string;
  quizId: number;
  quizTitle: string;
  passingScore: number;
  timePerQuestion: number;
  status: "LOBBY" | "IN_PROGRESS" | "FINISHED";
  phase: QuizLivePhase;
  purpose: QuizSessionPurposeValue | null;
  label: string | null;
  groupId: string | null;
  groupName: string | null;
  difficulty: QuizDifficultyValue;
  pacingMode: QuizPacingModeValue;
  currentQuestionId: number | null;
  currentQuestionStartedAt: string | null;
  currentQuestionRevealedAt: string | null;
  pausedAt: string | null;
  pausedRemainingMs: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  showLeaderboardToTrainees: boolean;
  anonymousProjection: boolean;
  serverNow: string;
  questions: HostQuizQuestionView[];
  participants: QuizParticipantView[];
  targetTrainees: SessionTargetTrainee[];
}

export interface TraineeQuestionRevealView {
  questionId: number;
  correctOptionId: number | null;
  explanation: string | null;
  reference: QuestionReference | null;
}

export interface TraineeQuizLiveSnapshot {
  id: string;
  trainingSessionId: string;
  quizTitle: string;
  passingScore: number;
  timePerQuestion: number;
  status: "LOBBY" | "IN_PROGRESS" | "FINISHED";
  phase: QuizLivePhase;
  purpose: QuizSessionPurposeValue | null;
  label: string | null;
  difficulty: QuizDifficultyValue;
  pacingMode: QuizPacingModeValue;
  currentQuestionId: number | null;
  currentQuestionStartedAt: string | null;
  currentQuestionRevealedAt: string | null;
  pausedAt: string | null;
  pausedRemainingMs: number | null;
  showLeaderboardToTrainees: boolean;
  serverNow: string;
  participant: {
    id: string;
    nickname: string;
    score: number;
  };
  questions: TraineeQuizQuestionView[];
  myAnswers: QuizAnswerRecordView[];
  /** Présent uniquement si la question active est révélée (hors mode hard) ou si FINISHED. */
  revealsByQuestionId: Record<number, TraineeQuestionRevealView>;
  /** Présent uniquement si FINISHED et showLeaderboardToTrainees = true. */
  leaderboard: Array<{
    participantId: string;
    nickname: string;
    score: number;
    correctCount: number;
    isMe: boolean;
  }>;
}

/** Résumé d'un quiz dans une session de formation (liste & historique). */
export interface TrainingQuizSessionSummary {
  id: string;
  code: string;
  quizId: number;
  quizTitle: string;
  passingScore: number;
  questionCount: number;
  status: "LOBBY" | "IN_PROGRESS" | "FINISHED";
  phase: QuizLivePhase;
  purpose: QuizSessionPurposeValue | null;
  label: string | null;
  groupId: string | null;
  groupName: string | null;
  difficulty: QuizDifficultyValue;
  pacingMode: QuizPacingModeValue;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  participantCount: number;
  averageAccuracyPercent: number | null;
  passRatePercent: number | null;
}

export interface TraineeQuizMetric {
  quizSessionId: string;
  quizTitle: string;
  label: string | null;
  purpose: QuizSessionPurposeValue | null;
  finishedAt: string | null;
  participated: boolean;
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number | null;
  passingScore: number;
  passed: boolean | null;
  avgResponseTimeMs: number | null;
}

export interface TopicAccuracySummary {
  topicId: string;
  chapter: string;
  title: string;
  correctCount: number;
  totalAnswers: number;
  accuracyPercent: number;
}

export interface TraineeSessionQuizSummary {
  traineeId: string;
  inscriptionId: string;
  quizzes: TraineeQuizMetric[];
  positioningPercent: number | null;
  latestRevisionOrEvalPercent: number | null;
  progressionDelta: number | null;
  overallAveragePercent: number | null;
  weakTopics: TopicAccuracySummary[];
}

export interface SessionQuizData {
  activeSessionIds: string[];
  sessions: TrainingQuizSessionSummary[];
  /** Résumé pédagogique par `inscriptionId` (uniquement sur les quiz FINISHED). */
  byInscription: Record<string, TraineeSessionQuizSummary>;
  groupStats: {
    finishedCount: number;
    positioningAveragePercent: number | null;
    latestRevisionOrEvalAveragePercent: number | null;
    averageProgressionDelta: number | null;
    weakestTopics: TopicAccuracySummary[];
  };
}

/** Carte affichée dans /espace quand un quiz est actif. */
export interface ActivePortalQuizView {
  id: string;
  quizTitle: string;
  label: string | null;
  purpose: QuizSessionPurposeValue | null;
  status: "LOBBY" | "IN_PROGRESS";
  alreadyJoined: boolean;
  questionCount: number;
}

/** Élément d'historique affiché dans /espace pour le stagiaire. */
export interface PortalQuizHistoryItem {
  id: string;
  quizTitle: string;
  label: string | null;
  purpose: QuizSessionPurposeValue | null;
  finishedAt: string | null;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  passingScore: number;
  passed: boolean;
}

/** Payload Broadcast sur le canal temps réel `quiz-room-${id}`. */
export interface QuizRoomBroadcastEvent {
  type:
    | "start"
    | "pause"
    | "resume"
    | "reveal"
    | "next-question"
    | "finish"
    | "answer-submitted";
  currentQuestionId?: number | null;
  serverNow?: string;
}

/** Payload Broadcast sur `training-session-${id}-live` pour /espace. */
export interface TrainingSessionLiveEvent {
  type: "quiz-opened" | "quiz-updated" | "quiz-finished";
  quizSessionId: string;
  groupId?: string | null;
}
