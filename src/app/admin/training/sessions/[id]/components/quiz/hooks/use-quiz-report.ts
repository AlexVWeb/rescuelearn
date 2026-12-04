"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getHostQuizLiveSnapshot } from "@/app/admin/training/actions";
import type { HostQuizLiveSnapshot } from "@/lib/training/quiz-schemas";
import { computeQuestionLiveStats } from "@/lib/training/quiz-analytics";
import {
  buildQuizMatrixViewModel,
  buildQuizReportCsv,
} from "@/lib/training/quiz-view-models";

export function useQuizReport({
  quizSessionId,
  onClose,
}: {
  quizSessionId: string | null;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState<HostQuizLiveSnapshot | null>(null);
  const snapshot = loaded && loaded.id === quizSessionId ? loaded : null;
  const loading = quizSessionId !== null && snapshot === null;

  useEffect(() => {
    if (!quizSessionId) return;
    let cancelled = false;
    getHostQuizLiveSnapshot(quizSessionId)
      .then((data) => {
        if (!cancelled) setLoaded(data);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Impossible de charger le rapport du quiz"
          );
          onClose();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [quizSessionId, onClose]);

  const matrix = useMemo(
    () =>
      snapshot
        ? buildQuizMatrixViewModel({
            questions: snapshot.questions,
            participants: snapshot.participants,
            currentQuestionId: null,
            passingScore: snapshot.passingScore,
          })
        : null,
    [snapshot]
  );

  const questionStatsList = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.questions.map((q) => ({
      question: q,
      stats: computeQuestionLiveStats(q, snapshot.participants),
    }));
  }, [snapshot]);

  function handleExportCsv() {
    if (!snapshot) return;
    const csv = buildQuizReportCsv(snapshot);
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bilan-quiz-${snapshot.code.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
    snapshot,
    loading,
    matrix,
    questionStatsList,
    handleExportCsv,
  };
}
