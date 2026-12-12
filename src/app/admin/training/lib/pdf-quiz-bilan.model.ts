import dayjs from "dayjs";
import {
  QUIZ_PURPOSE_SHORT_LABELS,
  type SessionQuizData,
  type TopicAccuracySummary,
} from "@/lib/training/quiz-schemas";
import type { Inscription } from "../types";

export interface QuizBilanColumnView {
  id: string;
  headerLabel: string;
}

export interface QuizBilanRowView {
  inscriptionId: string;
  traineeName: string;
  cells: string[];
  progressionLabel: string;
}

export interface QuizBilanViewModel {
  title: string;
  subtitle: string;
  generatedAtLabel: string;
  kpis: {
    finishedCount: string;
    positioningAverage: string;
    revisionAverage: string;
    progressionAverage: string;
  };
  columns: QuizBilanColumnView[];
  rows: QuizBilanRowView[];
  topics: TopicAccuracySummary[];
}

export interface QuizBilanModelInput {
  session: {
    title: string;
    type: string;
    location: string;
    startDate: Date | null;
    endDate?: Date | null;
  };
  inscriptions: Inscription[];
  quizData: SessionQuizData;
  formateurName?: string;
  now?: Date;
}

export function buildQuizBilanFileName(sessionTitle: string): string {
  const safeTitle = sessionTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `bilan-quiz-${safeTitle || "session"}.pdf`;
}

function formatDateRange(
  startDate: Date | null,
  endDate?: Date | null
): string {
  if (!startDate) return "Dates non renseignées";
  const start = dayjs(startDate).format("DD/MM/YYYY");
  if (!endDate) return start;
  const end = dayjs(endDate).format("DD/MM/YYYY");
  return start !== end ? `Du ${start} au ${end}` : start;
}

function formatDelta(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value >= 0 ? "+" : ""}${value} pts`;
}

/**
 * Prépare l'ensemble des données affichées dans le PDF « Bilan pédagogique des quiz »
 * afin que le template PDF reste purement déclaratif.
 */
export function buildQuizBilanViewModel({
  session,
  inscriptions,
  quizData,
  formateurName,
  now = new Date(),
}: QuizBilanModelInput): QuizBilanViewModel {
  const finishedQuizzes = [...quizData.sessions]
    .filter((s) => s.status === "FINISHED")
    .sort((a, b) =>
      (a.finishedAt ?? a.createdAt).localeCompare(b.finishedAt ?? b.createdAt)
    );

  const columns: QuizBilanColumnView[] = finishedQuizzes.map((q) => ({
    id: q.id,
    headerLabel: `${q.purpose ? `${QUIZ_PURPOSE_SHORT_LABELS[q.purpose]} ` : ""}${q.label || q.quizTitle}`,
  }));

  const rows: QuizBilanRowView[] = inscriptions.map((ins) => {
    const traineeName =
      `${ins.trainee?.firstName ?? ""} ${ins.trainee?.lastName ?? ""}`.trim() ||
      "Stagiaire";
    const summary = quizData.byInscription[ins.id];
    const metricByQuiz = new Map(
      (summary?.quizzes ?? []).map((m) => [m.quizSessionId, m])
    );

    const cells = finishedQuizzes.map((q) => {
      const m = metricByQuiz.get(q.id);
      if (!m || !m.participated || m.accuracyPercent === null) {
        return "Non participé";
      }
      return `${m.accuracyPercent}% (${m.correctCount}/${m.totalQuestions})`;
    });

    return {
      inscriptionId: ins.id,
      traineeName,
      cells,
      progressionLabel: formatDelta(summary?.progressionDelta),
    };
  });

  const { groupStats } = quizData;
  const dateRange = formatDateRange(session.startDate, session.endDate);

  return {
    title: `Bilan pédagogique des quiz — ${session.title}`,
    subtitle: `${session.type} · ${dateRange} · ${session.location}${formateurName ? ` · Formateur : ${formateurName}` : ""}`,
    generatedAtLabel: dayjs(now).format("DD/MM/YYYY à HH:mm"),
    kpis: {
      finishedCount: String(groupStats.finishedCount),
      positioningAverage:
        groupStats.positioningAveragePercent !== null
          ? `${groupStats.positioningAveragePercent}%`
          : "—",
      revisionAverage:
        groupStats.latestRevisionOrEvalAveragePercent !== null
          ? `${groupStats.latestRevisionOrEvalAveragePercent}%`
          : "—",
      progressionAverage: formatDelta(groupStats.averageProgressionDelta),
    },
    columns,
    rows,
    topics: groupStats.weakestTopics,
  };
}
