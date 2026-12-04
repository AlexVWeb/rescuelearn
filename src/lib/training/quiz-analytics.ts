import { answerIndex } from "@/lib/quiz-answers";
import type {
  HostQuizQuestionView,
  QuizAnswerRecordView,
  QuizParticipantView,
  QuizSessionPurposeValue,
  SessionTargetTrainee,
  TopicAccuracySummary,
  TraineeQuizMetric,
  TraineeSessionQuizSummary,
} from "./quiz-schemas";

export interface OptionDistributionItem {
  optionId: number;
  letter: string;
  text: string;
  isCorrect: boolean;
  count: number;
  percent: number;
  responders: Array<{
    participantId: string;
    displayName: string;
    responseTime: number;
  }>;
}

export interface QuestionLiveStats {
  questionId: number;
  answeredCount: number;
  correctCount: number;
  accuracyPercent: number | null;
  avgResponseTimeMs: number | null;
  needsReview: boolean;
  distribution: OptionDistributionItem[];
}

export type LiveTraineeConnectionStatus =
  "answered" | "thinking" | "disconnected" | "not_joined";

export interface LiveTraineeRadarItem {
  key: string;
  traineeId: string | null;
  inscriptionId: string | null;
  participantId: string | null;
  displayName: string;
  hasAccessLink: boolean;
  status: LiveTraineeConnectionStatus;
  currentAnswer: {
    optionId: number | null;
    letter: string | null;
    isCorrect: boolean;
    responseTime: number;
  } | null;
  correctCount: number;
  answeredCount: number;
  playedQuestionsCount: number;
  accuracyPercent: number | null;
  avgResponseTimeMs: number | null;
  needsAttention: boolean;
  consecutiveWrong: number;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function resolveCorrectOptionId(
  options: readonly { id: number }[],
  correctAnswer: string
): number | null {
  const idx = answerIndex(correctAnswer);
  if (idx < 0 || idx >= options.length) return null;
  return options[idx]?.id ?? null;
}

/**
 * Génère un pseudo lisible et sans doublon à partir du prénom/nom du stagiaire
 * (ex: "Marie D.", puis "Marie Du.", puis "Marie D. #2").
 */
export function buildTraineeDisplayNickname(
  trainee: { firstName?: string | null; lastName?: string | null },
  existingNicknames: Iterable<string>
): string {
  const taken = new Set(
    Array.from(existingNicknames, (n) => n.trim().toLowerCase())
  );
  const first = (trainee.firstName ?? "").trim();
  const last = (trainee.lastName ?? "").trim();

  const candidates: string[] = [];
  if (first && last) {
    candidates.push(`${first} ${last.slice(0, 1).toUpperCase()}.`);
    if (last.length >= 2) {
      candidates.push(`${first} ${last.slice(0, 2)}.`);
    }
  } else if (first) {
    candidates.push(first);
  } else if (last) {
    candidates.push(`${last.slice(0, 1).toUpperCase()}.`);
  } else {
    candidates.push("Stagiaire");
  }

  for (const candidate of candidates) {
    const trimmed = candidate.slice(0, 32);
    if (!taken.has(trimmed.toLowerCase())) return trimmed;
  }

  const base = candidates[0].slice(0, 26);
  let suffix = 2;
  while (taken.has(`${base} #${suffix}`.toLowerCase())) {
    suffix++;
  }
  return `${base} #${suffix}`;
}

/**
 * Calcule la répartition temps réel A/B/C/D et les indicateurs de réussite
 * pour une question donnée.
 */
export function computeQuestionLiveStats(
  question: HostQuizQuestionView,
  participants: readonly QuizParticipantView[]
): QuestionLiveStats {
  const respondersByOption = new Map<
    number,
    Array<{
      participantId: string;
      displayName: string;
      responseTime: number;
    }>
  >();

  let answeredCount = 0;
  let correctCount = 0;
  let totalTimeMs = 0;

  for (const participant of participants) {
    const answer = participant.answers.find(
      (a) => a.questionId === question.id
    );
    if (!answer) continue;
    answeredCount++;
    if (answer.isCorrect) correctCount++;
    totalTimeMs += answer.responseTime;

    if (answer.optionId !== null) {
      const list = respondersByOption.get(answer.optionId) ?? [];
      list.push({
        participantId: participant.id,
        displayName: participant.traineeFullName || participant.nickname,
        responseTime: answer.responseTime,
      });
      respondersByOption.set(answer.optionId, list);
    }
  }

  const accuracyPercent =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : null;
  const avgResponseTimeMs =
    answeredCount > 0 ? Math.round(totalTimeMs / answeredCount) : null;

  const distribution: OptionDistributionItem[] = question.options.map(
    (opt, index) => {
      const responders = respondersByOption.get(opt.id) ?? [];
      return {
        optionId: opt.id,
        letter: OPTION_LETTERS[index] ?? String(index + 1),
        text: opt.text,
        isCorrect: opt.id === question.correctOptionId,
        count: responders.length,
        percent:
          answeredCount > 0
            ? Math.round((responders.length / answeredCount) * 100)
            : 0,
        responders,
      };
    }
  );

  return {
    questionId: question.id,
    answeredCount,
    correctCount,
    accuracyPercent,
    avgResponseTimeMs,
    needsReview: accuracyPercent !== null && accuracyPercent < 60,
    distribution,
  };
}

/**
 * Construit le radar temps réel croisant inscrits cibles, participants DB et présence WebSocket.
 */
export function buildLiveTraineeRadar({
  targetTrainees,
  participants,
  onlineParticipantIds,
  questions,
  currentQuestionId,
  passingScore,
}: {
  targetTrainees: readonly SessionTargetTrainee[];
  participants: readonly QuizParticipantView[];
  onlineParticipantIds: ReadonlySet<string>;
  questions: readonly HostQuizQuestionView[];
  currentQuestionId: number | null;
  passingScore: number;
}): LiveTraineeRadarItem[] {
  const participantByTraineeId = new Map<string, QuizParticipantView>();
  const orphanParticipants: QuizParticipantView[] = [];
  const targetTraineeIds = new Set(targetTrainees.map((t) => t.traineeId));

  for (const p of participants) {
    if (p.traineeId && targetTraineeIds.has(p.traineeId)) {
      participantByTraineeId.set(p.traineeId, p);
    } else {
      orphanParticipants.push(p);
    }
  }

  const currentQuestion =
    currentQuestionId !== null
      ? (questions.find((q) => q.id === currentQuestionId) ?? null)
      : null;

  const currentIdx =
    currentQuestionId !== null
      ? questions.findIndex((q) => q.id === currentQuestionId)
      : -1;
  const playedQuestions =
    currentIdx >= 0 ? questions.slice(0, currentIdx + 1) : questions;

  function buildItem(
    target: SessionTargetTrainee | null,
    participant: QuizParticipantView | null
  ): LiveTraineeRadarItem {
    const displayName =
      target?.fullName ||
      participant?.traineeFullName ||
      participant?.nickname ||
      "Stagiaire";

    if (!participant) {
      return {
        key: target ? `trainee:${target.traineeId}` : "unknown",
        traineeId: target?.traineeId ?? null,
        inscriptionId: target?.inscriptionId ?? null,
        participantId: null,
        displayName,
        hasAccessLink: target?.hasAccessLink ?? false,
        status: "not_joined",
        currentAnswer: null,
        correctCount: 0,
        answeredCount: 0,
        playedQuestionsCount: playedQuestions.length,
        accuracyPercent: null,
        avgResponseTimeMs: null,
        needsAttention: false,
        consecutiveWrong: 0,
      };
    }

    const answerByQuestionId = new Map<number, QuizAnswerRecordView>(
      participant.answers.map((a) => [a.questionId, a])
    );

    const rawCurrentAnswer =
      currentQuestion !== null
        ? (answerByQuestionId.get(currentQuestion.id) ?? null)
        : null;

    let currentLetter: string | null = null;
    if (rawCurrentAnswer?.optionId && currentQuestion) {
      const optIdx = currentQuestion.options.findIndex(
        (o) => o.id === rawCurrentAnswer.optionId
      );
      if (optIdx >= 0) {
        currentLetter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);
      }
    }

    const isOnline = onlineParticipantIds.has(participant.id);
    const status: LiveTraineeConnectionStatus = rawCurrentAnswer
      ? "answered"
      : isOnline
        ? "thinking"
        : "disconnected";

    const answeredCount = participant.answers.length;
    const correctCount = participant.answers.filter((a) => a.isCorrect).length;
    const accuracyPercent =
      answeredCount > 0
        ? Math.round((correctCount / answeredCount) * 100)
        : null;
    const avgResponseTimeMs =
      answeredCount > 0
        ? Math.round(
            participant.answers.reduce((acc, a) => acc + a.responseTime, 0) /
              answeredCount
          )
        : null;

    let consecutiveWrong = 0;
    for (let i = playedQuestions.length - 1; i >= 0; i--) {
      const ans = answerByQuestionId.get(playedQuestions[i].id);
      if (!ans) continue;
      if (!ans.isCorrect) consecutiveWrong++;
      else break;
    }

    const needsAttention =
      consecutiveWrong >= 2 ||
      (answeredCount >= 3 &&
        accuracyPercent !== null &&
        accuracyPercent < passingScore);

    return {
      key: target
        ? `trainee:${target.traineeId}`
        : `participant:${participant.id}`,
      traineeId: target?.traineeId ?? participant.traineeId,
      inscriptionId: target?.inscriptionId ?? null,
      participantId: participant.id,
      displayName,
      hasAccessLink: target?.hasAccessLink ?? false,
      status,
      currentAnswer: rawCurrentAnswer
        ? {
            optionId: rawCurrentAnswer.optionId,
            letter: currentLetter,
            isCorrect: rawCurrentAnswer.isCorrect,
            responseTime: rawCurrentAnswer.responseTime,
          }
        : null,
      correctCount,
      answeredCount,
      playedQuestionsCount: playedQuestions.length,
      accuracyPercent,
      avgResponseTimeMs,
      needsAttention,
      consecutiveWrong,
    };
  }

  const items: LiveTraineeRadarItem[] = targetTrainees.map((target) =>
    buildItem(target, participantByTraineeId.get(target.traineeId) ?? null)
  );
  for (const orphan of orphanParticipants) {
    items.push(buildItem(null, orphan));
  }

  return items;
}

export interface FinishedQuizInput {
  id: string;
  quizTitle: string;
  label: string | null;
  purpose: QuizSessionPurposeValue | null;
  finishedAt: string | null;
  passingScore: number;
  questions: Array<{
    id: number;
    topic: { id: string; chapter: string; title: string } | null;
  }>;
  participants: Array<{
    traineeId: string | null;
    answers: Array<{
      questionId: number;
      isCorrect: boolean;
      responseTime: number;
    }>;
  }>;
}

function aggregateTopicAccuracies(
  records: Array<{
    topic: { id: string; chapter: string; title: string };
    isCorrect: boolean;
  }>
): TopicAccuracySummary[] {
  const byTopic = new Map<
    string,
    { chapter: string; title: string; correct: number; total: number }
  >();
  for (const rec of records) {
    const existing = byTopic.get(rec.topic.id) ?? {
      chapter: rec.topic.chapter,
      title: rec.topic.title,
      correct: 0,
      total: 0,
    };
    existing.total++;
    if (rec.isCorrect) existing.correct++;
    byTopic.set(rec.topic.id, existing);
  }
  return [...byTopic.entries()]
    .map(([topicId, v]) => ({
      topicId,
      chapter: v.chapter,
      title: v.title,
      correctCount: v.correct,
      totalAnswers: v.total,
      accuracyPercent: Math.round((v.correct / v.total) * 100),
    }))
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent);
}

/**
 * Calcule la traçabilité pédagogique complète d'une session de formation
 * (par stagiaire + synthèse groupe + delta Positionnement → Révision/Évaluation).
 */
export function computeSessionPedagogicalAnalytics({
  inscriptions,
  finishedQuizzes,
}: {
  inscriptions: ReadonlyArray<{ id: string; traineeId: string }>;
  finishedQuizzes: readonly FinishedQuizInput[];
}): {
  byInscription: Record<string, TraineeSessionQuizSummary>;
  groupStats: {
    finishedCount: number;
    positioningAveragePercent: number | null;
    latestRevisionOrEvalAveragePercent: number | null;
    averageProgressionDelta: number | null;
    weakestTopics: TopicAccuracySummary[];
  };
} {
  const orderedQuizzes = [...finishedQuizzes].sort((a, b) =>
    (a.finishedAt ?? "").localeCompare(b.finishedAt ?? "")
  );

  const byInscription: Record<string, TraineeSessionQuizSummary> = {};
  const allGroupTopicRecords: Array<{
    topic: { id: string; chapter: string; title: string };
    isCorrect: boolean;
  }> = [];

  for (const ins of inscriptions) {
    const metrics: TraineeQuizMetric[] = [];
    const traineeTopicRecords: Array<{
      topic: { id: string; chapter: string; title: string };
      isCorrect: boolean;
    }> = [];

    for (const quiz of orderedQuizzes) {
      const totalQuestions = quiz.questions.length;
      const participant = quiz.participants.find(
        (p) => p.traineeId === ins.traineeId
      );

      if (!participant || totalQuestions === 0) {
        metrics.push({
          quizSessionId: quiz.id,
          quizTitle: quiz.quizTitle,
          label: quiz.label,
          purpose: quiz.purpose,
          finishedAt: quiz.finishedAt,
          participated: false,
          answeredCount: 0,
          correctCount: 0,
          totalQuestions,
          accuracyPercent: null,
          passingScore: quiz.passingScore,
          passed: null,
          avgResponseTimeMs: null,
        });
        continue;
      }

      const topicByQuestion = new Map(
        quiz.questions
          .filter((q) => q.topic !== null)
          .map((q) => [q.id, q.topic!])
      );

      const answeredCount = participant.answers.length;
      const correctCount = participant.answers.filter(
        (a) => a.isCorrect
      ).length;
      const accuracyPercent = Math.round((correctCount / totalQuestions) * 100);
      const avgResponseTimeMs =
        answeredCount > 0
          ? Math.round(
              participant.answers.reduce((acc, a) => acc + a.responseTime, 0) /
                answeredCount
            )
          : null;

      for (const ans of participant.answers) {
        const topic = topicByQuestion.get(ans.questionId);
        if (topic) {
          traineeTopicRecords.push({ topic, isCorrect: ans.isCorrect });
          allGroupTopicRecords.push({ topic, isCorrect: ans.isCorrect });
        }
      }

      metrics.push({
        quizSessionId: quiz.id,
        quizTitle: quiz.quizTitle,
        label: quiz.label,
        purpose: quiz.purpose,
        finishedAt: quiz.finishedAt,
        participated: true,
        answeredCount,
        correctCount,
        totalQuestions,
        accuracyPercent,
        passingScore: quiz.passingScore,
        passed: accuracyPercent >= quiz.passingScore,
        avgResponseTimeMs,
      });
    }

    const participatedMetrics = metrics.filter(
      (m) => m.participated && m.accuracyPercent !== null
    );
    const firstPositioning = participatedMetrics.find(
      (m) => m.purpose === "POSITIONING"
    );
    const revOrEval = participatedMetrics.filter(
      (m) => m.purpose === "REVISION" || m.purpose === "EVALUATION"
    );
    const latestRevOrEval = revOrEval.at(-1) ?? null;

    const positioningPercent = firstPositioning?.accuracyPercent ?? null;
    const latestRevisionOrEvalPercent =
      latestRevOrEval?.accuracyPercent ?? null;
    const progressionDelta =
      positioningPercent !== null && latestRevisionOrEvalPercent !== null
        ? latestRevisionOrEvalPercent - positioningPercent
        : null;
    const overallAveragePercent =
      participatedMetrics.length > 0
        ? Math.round(
            participatedMetrics.reduce(
              (acc, m) => acc + (m.accuracyPercent ?? 0),
              0
            ) / participatedMetrics.length
          )
        : null;

    const weakTopics = aggregateTopicAccuracies(traineeTopicRecords)
      .filter((t) => t.accuracyPercent < 70)
      .slice(0, 5);

    byInscription[ins.id] = {
      traineeId: ins.traineeId,
      inscriptionId: ins.id,
      quizzes: metrics,
      positioningPercent,
      latestRevisionOrEvalPercent,
      progressionDelta,
      overallAveragePercent,
      weakTopics,
    };
  }

  const summaries = Object.values(byInscription);
  const avg = (values: number[]): number | null =>
    values.length > 0
      ? Math.round(values.reduce((s, v) => s + v, 0) / values.length)
      : null;

  const positioningAveragePercent = avg(
    summaries
      .map((s) => s.positioningPercent)
      .filter((v): v is number => v !== null)
  );
  const latestRevisionOrEvalAveragePercent = avg(
    summaries
      .map((s) => s.latestRevisionOrEvalPercent)
      .filter((v): v is number => v !== null)
  );
  const averageProgressionDelta = avg(
    summaries
      .map((s) => s.progressionDelta)
      .filter((v): v is number => v !== null)
  );

  return {
    byInscription,
    groupStats: {
      finishedCount: orderedQuizzes.length,
      positioningAveragePercent,
      latestRevisionOrEvalAveragePercent,
      averageProgressionDelta,
      weakestTopics: aggregateTopicAccuracies(allGroupTopicRecords).slice(0, 5),
    },
  };
}
