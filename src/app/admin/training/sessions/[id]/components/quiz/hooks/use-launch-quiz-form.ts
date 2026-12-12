"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  createTrainingQuizSession,
  getAvailableQuizzesForSession,
} from "@/app/admin/training/actions";
import {
  QUIZ_DIFFICULTY,
  QUIZ_PACING_MODE,
  QUIZ_SESSION_PURPOSE,
  type AvailableQuizCatalogItem,
  type HostQuizLiveSnapshot,
  type QuizDifficultyValue,
  type QuizPacingModeValue,
  type QuizSessionPurposeValue,
} from "@/lib/training/quiz-schemas";
import { broadcastTrainingSessionLiveEvent } from "./use-host-quiz-live";

export function useLaunchQuizForm({
  open,
  trainingSessionId,
  defaultGroupId,
  hasExistingQuizzes,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  trainingSessionId: string;
  defaultGroupId: string | null;
  hasExistingQuizzes: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (snapshot: HostQuizLiveSnapshot) => void;
}) {
  const [catalog, setCatalog] = useState<AvailableQuizCatalogItem[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [purpose, setPurpose] = useState<QuizSessionPurposeValue>(
    hasExistingQuizzes
      ? QUIZ_SESSION_PURPOSE.REVISION
      : QUIZ_SESSION_PURPOSE.POSITIONING
  );
  const [label, setLabel] = useState("");
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [groupId, setGroupId] = useState<string>(defaultGroupId ?? "ALL");
  const [search, setSearch] = useState("");
  const [showAllLevels, setShowAllLevels] = useState(false);

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [difficulty, setDifficulty] = useState<QuizDifficultyValue>(
    QUIZ_DIFFICULTY.MEDIUM
  );
  const [pacingMode, setPacingMode] = useState<QuizPacingModeValue>(
    QUIZ_PACING_MODE.HOST_CONTROLLED
  );
  const [showLeaderboard, setShowLeaderboard] =
    useState<boolean>(hasExistingQuizzes);
  const [anonymousProjection, setAnonymousProjection] = useState<boolean>(true);

  const loadingCatalog = open && !catalogLoaded;

  useEffect(() => {
    if (!open || catalogLoaded) return;
    let cancelled = false;
    getAvailableQuizzesForSession(trainingSessionId)
      .then((items) => {
        if (cancelled) return;
        setCatalog(items);
        setCatalogLoaded(true);
        if (items.length > 0) {
          setSelectedQuizId((prev) => prev ?? items[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCatalogLoaded(true);
          toast.error(
            err instanceof Error
              ? err.message
              : "Impossible de charger le catalogue des quiz"
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, catalogLoaded, trainingSessionId]);

  const hasMatchingQuizzes = useMemo(
    () => catalog.some((q) => q.matchesSessionType),
    [catalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (!showAllLevels && hasMatchingQuizzes && !item.matchesSessionType) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.levelName?.toLowerCase().includes(q) ?? false) ||
        (item.referencielTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [catalog, search, showAllLevels, hasMatchingQuizzes]);

  function handlePurposeChange(next: QuizSessionPurposeValue) {
    setPurpose(next);
    setShowLeaderboard(next !== QUIZ_SESSION_PURPOSE.POSITIONING);
  }

  async function handleSubmit() {
    if (!selectedQuizId) {
      toast.error("Sélectionnez un quiz à lancer.");
      return;
    }
    setSubmitting(true);
    try {
      const targetGroupId = groupId === "ALL" ? null : groupId;
      const snapshot = await createTrainingQuizSession(trainingSessionId, {
        quizId: selectedQuizId,
        purpose,
        label: label.trim() || null,
        groupId: targetGroupId,
        difficulty,
        pacingMode,
        showLeaderboardToTrainees: showLeaderboard,
        anonymousProjection,
      });

      void broadcastTrainingSessionLiveEvent(trainingSessionId, {
        type: "quiz-opened",
        quizSessionId: snapshot.id,
        groupId: targetGroupId,
      });

      toast.success("Salon de quiz ouvert ! Les stagiaires peuvent rejoindre.");
      onOpenChange(false);
      onCreated(snapshot);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible d'ouvrir le quiz"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return {
    loadingCatalog,
    submitting,
    purpose,
    label,
    setLabel,
    selectedQuizId,
    setSelectedQuizId,
    groupId,
    setGroupId,
    search,
    setSearch,
    showAllLevels,
    setShowAllLevels,
    advancedOpen,
    setAdvancedOpen,
    difficulty,
    setDifficulty,
    pacingMode,
    setPacingMode,
    showLeaderboard,
    setShowLeaderboard,
    anonymousProjection,
    setAnonymousProjection,
    hasMatchingQuizzes,
    filteredCatalog,
    handlePurposeChange,
    handleSubmit,
  };
}
