import { computeQuestionLiveStats } from "./quiz-analytics";
import type { QuestionLiveStats } from "./quiz-analytics";
import type {
  HostQuizLiveSnapshot,
  HostQuizQuestionView,
  QuizParticipantView,
  TraineeQuizLiveSnapshot,
} from "./quiz-schemas";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

// ──────────────────────────────────────────────────────────────────────────
// 1. MATRICE STAGIAIRES × QUESTIONS (COCKPIT FORMATEUR)
// ──────────────────────────────────────────────────────────────────────────

export interface QuizMatrixCellView {
  questionId: number;
  status: "correct" | "wrong" | "current" | "empty";
  tooltip: string;
  isCurrent: boolean;
}

export interface QuizMatrixRowView {
  participantId: string;
  displayName: string;
  accuracyPercent: number | null;
  passed: boolean;
  avgResponseLabel: string;
  cells: QuizMatrixCellView[];
}

export interface QuizMatrixViewModel {
  rows: QuizMatrixRowView[];
  questionAccuracyPercents: Array<number | null>;
}

export function buildQuizMatrixViewModel({
  questions,
  participants,
  currentQuestionId,
  passingScore,
}: {
  questions: readonly HostQuizQuestionView[];
  participants: readonly QuizParticipantView[];
  currentQuestionId: number | null;
  passingScore: number;
}): QuizMatrixViewModel {
  const questionAccuracyPercents = questions.map((q) => {
    let total = 0;
    let correct = 0;
    for (const p of participants) {
      const ans = p.answers.find((a) => a.questionId === q.id);
      if (!ans) continue;
      total++;
      if (ans.isCorrect) correct++;
    }
    return total > 0 ? Math.round((correct / total) * 100) : null;
  });

  const sortedParticipants = [...participants].sort((a, b) => {
    const aName = a.traineeFullName || a.nickname;
    const bName = b.traineeFullName || b.nickname;
    return aName.localeCompare(bName, "fr");
  });

  const rows: QuizMatrixRowView[] = sortedParticipants.map((p) => {
    const ansByQ = new Map(p.answers.map((a) => [a.questionId, a]));
    const answered = p.answers.length;
    const correct = p.answers.filter((a) => a.isCorrect).length;
    const accuracyPercent =
      answered > 0 ? Math.round((correct / answered) * 100) : null;
    const avgMs =
      answered > 0
        ? Math.round(
            p.answers.reduce((s, a) => s + a.responseTime, 0) / answered
          )
        : null;

    const cells: QuizMatrixCellView[] = questions.map((q) => {
      const ans = ansByQ.get(q.id);
      const isCurrent = q.id === currentQuestionId;
      if (!ans) {
        return {
          questionId: q.id,
          status: isCurrent ? "current" : "empty",
          tooltip: isCurrent ? "En cours" : "Non répondu",
          isCurrent,
        };
      }
      const optIdx =
        ans.optionId !== null
          ? q.options.findIndex((o) => o.id === ans.optionId)
          : -1;
      const letter =
        optIdx >= 0 ? (OPTION_LETTERS[optIdx] ?? String(optIdx + 1)) : "?";
      return {
        questionId: q.id,
        status: ans.isCorrect ? "correct" : "wrong",
        tooltip: `Option ${letter} · ${(ans.responseTime / 1000).toFixed(1)}s`,
        isCurrent,
      };
    });

    return {
      participantId: p.id,
      displayName: p.traineeFullName || p.nickname,
      accuracyPercent,
      passed: accuracyPercent !== null && accuracyPercent >= passingScore,
      avgResponseLabel: avgMs !== null ? `${(avgMs / 1000).toFixed(1)}s` : "—",
      cells,
    };
  });

  return { rows, questionAccuracyPercents };
}

// ──────────────────────────────────────────────────────────────────────────
// 2. VUE PROJECTION SALLE
// ──────────────────────────────────────────────────────────────────────────

export interface ProjectionViewModel {
  currentQuestionIndex: number;
  currentQuestion: HostQuizQuestionView | null;
  questionStats: QuestionLiveStats | null;
  isRevealed: boolean;
  podium: Array<{ id: string; nickname: string; score: number }>;
  collectiveAccuracy: number | null;
}

export function buildProjectionViewModel(
  snapshot: HostQuizLiveSnapshot
): ProjectionViewModel {
  const currentQuestionIndex =
    snapshot.currentQuestionId === null
      ? -1
      : snapshot.questions.findIndex(
          (q) => q.id === snapshot.currentQuestionId
        );
  const currentQuestion =
    currentQuestionIndex >= 0 ? snapshot.questions[currentQuestionIndex] : null;

  const questionStats = currentQuestion
    ? computeQuestionLiveStats(currentQuestion, snapshot.participants)
    : null;

  const podium =
    snapshot.phase === "FINISHED" && snapshot.showLeaderboardToTrainees
      ? [...snapshot.participants]
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map((p) => ({ id: p.id, nickname: p.nickname, score: p.score }))
      : [];

  let collectiveAccuracy: number | null = null;
  if (snapshot.participants.length > 0 && snapshot.questions.length > 0) {
    const total = snapshot.questions.length;
    const sum = snapshot.participants.reduce((acc, p) => {
      const correct = p.answers.filter((a) => a.isCorrect).length;
      return acc + Math.round((correct / total) * 100);
    }, 0);
    collectiveAccuracy = Math.round(sum / snapshot.participants.length);
  }

  return {
    currentQuestionIndex,
    currentQuestion,
    questionStats,
    isRevealed: snapshot.phase === "QUESTION_REVEAL",
    podium,
    collectiveAccuracy,
  };
}

// ──────────────────────────────────────────────────────────────────────────
// 3. BILAN INDIVIDUEL STAGIAIRE (/espace)
// ──────────────────────────────────────────────────────────────────────────

export interface TraineeSummaryQuestionRow {
  id: number;
  index: number;
  text: string;
  isCorrect: boolean;
  pickedText: string;
  correctText: string | null;
  explanation: string | null;
  reference: TraineeQuizLiveSnapshot["revealsByQuestionId"][number]["reference"];
}

export interface TraineeSummaryViewModel {
  total: number;
  correct: number;
  accuracyPercent: number;
  passed: boolean;
  weakTopics: Array<{ id: string; chapter: string; title: string }>;
  questionRows: TraineeSummaryQuestionRow[];
}

export function buildTraineeSummaryViewModel(
  snapshot: TraineeQuizLiveSnapshot
): TraineeSummaryViewModel {
  const total = snapshot.questions.length;
  const correct = snapshot.myAnswers.filter((a) => a.isCorrect).length;
  const accuracyPercent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = accuracyPercent >= snapshot.passingScore;
  const answersByQ = new Map(snapshot.myAnswers.map((a) => [a.questionId, a]));

  const weakTopicsMap = new Map<
    string,
    { id: string; chapter: string; title: string }
  >();
  const questionRows: TraineeSummaryQuestionRow[] = snapshot.questions.map(
    (q, idx) => {
      const ans = answersByQ.get(q.id);
      const reveal = snapshot.revealsByQuestionId[q.id];
      const isCorrect = Boolean(ans?.isCorrect);
      if (q.topic && !isCorrect) {
        weakTopicsMap.set(q.topic.id, {
          id: q.topic.id,
          chapter: q.topic.chapter,
          title: q.topic.title,
        });
      }
      const pickedText =
        q.options.find((o) => o.id === ans?.optionId)?.text ?? "Non répondu";
      const correctText =
        q.options.find((o) => o.id === reveal?.correctOptionId)?.text ?? null;

      return {
        id: q.id,
        index: idx + 1,
        text: q.text,
        isCorrect,
        pickedText,
        correctText,
        explanation: reveal?.explanation ?? null,
        reference: reveal?.reference ?? null,
      };
    }
  );

  return {
    total,
    correct,
    accuracyPercent,
    passed,
    weakTopics: [...weakTopicsMap.values()],
    questionRows,
  };
}

// ──────────────────────────────────────────────────────────────────────────
// 4. EXPORT CSV DU RAPPORT DE QUIZ
// ──────────────────────────────────────────────────────────────────────────

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildQuizReportCsv(snapshot: HostQuizLiveSnapshot): string {
  const headers = [
    "Stagiaire",
    "Score (%)",
    "Bonnes réponses",
    "Total questions",
    "Seuil atteint",
    ...snapshot.questions.map((_, i) => `Q${i + 1}`),
  ];

  const rows = snapshot.participants.map((p) => {
    const total = snapshot.questions.length;
    const correct = p.answers.filter((a) => a.isCorrect).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const ansByQ = new Map(p.answers.map((a) => [a.questionId, a]));
    return [
      p.traineeFullName || p.nickname,
      pct,
      correct,
      total,
      pct >= snapshot.passingScore ? "Oui" : "Non",
      ...snapshot.questions.map((q) => {
        const ans = ansByQ.get(q.id);
        if (!ans) return "—";
        return ans.isCorrect ? "Juste" : "Faux";
      }),
    ];
  });

  return [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(";"))
    .join("\n");
}
