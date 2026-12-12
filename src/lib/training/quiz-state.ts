import type { QuizLivePhase } from "./quiz-schemas";

export interface QuizPhaseInput {
  status: "LOBBY" | "IN_PROGRESS" | "FINISHED";
  currentQuestionId: number | null;
  currentQuestionRevealedAt: Date | string | null;
  pausedAt: Date | string | null;
}

/** Dérive la phase temps réel exacte à partir des colonnes persistées en base. */
export function deriveQuizPhase(input: QuizPhaseInput): QuizLivePhase {
  if (input.status === "LOBBY") return "LOBBY";
  if (input.status === "FINISHED") return "FINISHED";
  if (input.currentQuestionRevealedAt) return "QUESTION_REVEAL";
  if (input.pausedAt) return "QUESTION_PAUSED";
  return "QUESTION_OPEN";
}

function toMs(value: Date | string | null): number | null {
  if (!value) return null;
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

/**
 * Calcule le temps restant en millisecondes pour la question en cours.
 * Retourne `null` en mode sans chronomètre (`difficulty === "easy"`).
 */
export function computeRemainingMs({
  difficulty,
  timePerQuestion,
  currentQuestionStartedAt,
  pausedAt,
  pausedRemainingMs,
  nowMs,
}: {
  difficulty: string;
  timePerQuestion: number;
  currentQuestionStartedAt: Date | string | null;
  pausedAt: Date | string | null;
  pausedRemainingMs: number | null;
  nowMs: number;
}): number | null {
  if (difficulty === "easy") return null;
  const durationMs = Math.max(1, timePerQuestion) * 1000;
  if (pausedAt) {
    if (pausedRemainingMs !== null && pausedRemainingMs >= 0) {
      return Math.min(durationMs, pausedRemainingMs);
    }
    const startedMs = toMs(currentQuestionStartedAt);
    const pausedMs = toMs(pausedAt);
    if (startedMs === null || pausedMs === null) return durationMs;
    return Math.max(0, durationMs - (pausedMs - startedMs));
  }
  const startedMs = toMs(currentQuestionStartedAt);
  if (startedMs === null) return durationMs;
  const elapsed = Math.max(0, nowMs - startedMs);
  return Math.max(0, durationMs - elapsed);
}

/**
 * Calcule le temps de réponse (ms) côté serveur et vérifie si la fenêtre
 * (avec période de grâce réseau de 2s) est dépassée.
 */
export function evaluateResponseTiming({
  difficulty,
  timePerQuestion,
  currentQuestionStartedAt,
  nowMs,
  gracePeriodMs = 2000,
}: {
  difficulty: string;
  timePerQuestion: number;
  currentQuestionStartedAt: Date | null;
  nowMs: number;
  gracePeriodMs?: number;
}): { responseTimeMs: number; isTimeout: boolean } {
  const startedMs = currentQuestionStartedAt
    ? currentQuestionStartedAt.getTime()
    : nowMs;
  const responseTimeMs = Math.max(0, nowMs - startedMs);

  if (difficulty === "easy") {
    return { responseTimeMs, isTimeout: false };
  }

  const limitMs = timePerQuestion * 1000 + gracePeriodMs;
  return {
    responseTimeMs,
    isTimeout: responseTimeMs > limitMs,
  };
}

/**
 * Calcule les points ludiques (base 500 + bonus vitesse max 500) pour une réponse.
 */
export function computeSpeedPoints({
  isCorrect,
  difficulty,
  timePerQuestion,
  responseTimeMs,
}: {
  isCorrect: boolean;
  difficulty: string;
  timePerQuestion: number;
  responseTimeMs: number;
}): number {
  if (!isCorrect) return 0;
  const basePoints = 500;
  if (difficulty === "easy") return basePoints;
  const maxTimeMs = Math.max(1, timePerQuestion) * 1000;
  const speedFactor = Math.max(0, Math.min(1, 1 - responseTimeMs / maxTimeMs));
  return basePoints + Math.round(500 * speedFactor);
}

/**
 * Calcule la nouvelle date `currentQuestionStartedAt` lors d'une reprise après pause,
 * de sorte que le temps restant reprenne exactement là où il avait été figé.
 */
export function computeResumedStartedAt({
  timePerQuestion,
  pausedRemainingMs,
  nowMs,
}: {
  timePerQuestion: number;
  pausedRemainingMs: number | null;
  nowMs: number;
}): Date {
  const durationMs = Math.max(1, timePerQuestion) * 1000;
  const remaining =
    pausedRemainingMs === null
      ? durationMs
      : Math.max(0, Math.min(durationMs, pausedRemainingMs));
  const elapsedBeforePause = durationMs - remaining;
  return new Date(nowMs - elapsedBeforePause);
}

export type HostQuizAction =
  "start" | "pause" | "resume" | "reveal" | "next" | "finish";

/** Vérifie si une transition pilotée par le formateur est valide dans la phase courante. */
export function canPerformHostAction(
  phase: QuizLivePhase,
  action: HostQuizAction
): boolean {
  switch (action) {
    case "start":
      return phase === "LOBBY";
    case "pause":
      return phase === "QUESTION_OPEN";
    case "resume":
      return phase === "QUESTION_PAUSED";
    case "reveal":
      return phase === "QUESTION_OPEN" || phase === "QUESTION_PAUSED";
    case "next":
      return (
        phase === "QUESTION_OPEN" ||
        phase === "QUESTION_PAUSED" ||
        phase === "QUESTION_REVEAL"
      );
    case "finish":
      return phase !== "FINISHED";
  }
}
