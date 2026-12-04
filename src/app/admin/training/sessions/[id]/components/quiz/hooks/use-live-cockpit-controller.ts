"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  deleteTrainingQuizSession,
  finishTrainingQuizSession,
  nextTrainingQuizQuestion,
  pauseTrainingQuizQuestion,
  resumeTrainingQuizQuestion,
  revealTrainingQuizQuestion,
  startTrainingQuizSession,
} from "@/app/admin/training/actions";
import type { HostQuizLiveSnapshot } from "@/lib/training/quiz-schemas";
import {
  buildLiveTraineeRadar,
  computeQuestionLiveStats,
} from "@/lib/training/quiz-analytics";
import {
  broadcastTrainingSessionLiveEvent,
  useHostQuizLive,
} from "./use-host-quiz-live";

export interface UseLiveCockpitControllerOptions {
  initialSnapshot: HostQuizLiveSnapshot;
  canAnimate: boolean;
  canCloseActive: boolean;
  onSessionFinished: () => void;
  onSessionDeleted: () => void;
}

export function useLiveCockpitController({
  initialSnapshot,
  canAnimate,
  canCloseActive,
  onSessionFinished,
  onSessionDeleted,
}: UseLiveCockpitControllerOptions) {
  const {
    snapshot,
    onlineParticipantIds,
    realtimeMode,
    remainingSeconds,
    activityLog,
    appendLog,
    applyServerSnapshot,
    broadcastControl,
  } = useHostQuizLive({
    initialSnapshot,
    onFinished: onSessionFinished,
  });

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [selectedOption, setSelectedOption] = useState<{
    questionId: number | null;
    optionId: number | null;
  }>({ questionId: null, optionId: null });
  const [copiedCode, setCopiedCode] = useState(false);
  const autoAdvanceLockRef = useRef<number | null>(null);

  const selectedOptionId =
    selectedOption.questionId === snapshot.currentQuestionId
      ? selectedOption.optionId
      : null;

  function handleSelectOption(optionId: number | null) {
    setSelectedOption({
      questionId: snapshot.currentQuestionId,
      optionId,
    });
  }

  const currentQuestionIndex = useMemo(
    () =>
      snapshot.currentQuestionId === null
        ? -1
        : snapshot.questions.findIndex(
            (q) => q.id === snapshot.currentQuestionId
          ),
    [snapshot.questions, snapshot.currentQuestionId]
  );

  const currentQuestion =
    currentQuestionIndex >= 0 ? snapshot.questions[currentQuestionIndex] : null;

  const questionStats = useMemo(
    () =>
      currentQuestion
        ? computeQuestionLiveStats(currentQuestion, snapshot.participants)
        : null,
    [currentQuestion, snapshot.participants]
  );

  const radarItems = useMemo(
    () =>
      buildLiveTraineeRadar({
        targetTrainees: snapshot.targetTrainees,
        participants: snapshot.participants,
        onlineParticipantIds,
        questions: snapshot.questions,
        currentQuestionId: snapshot.currentQuestionId,
        passingScore: snapshot.passingScore,
      }),
    [
      snapshot.targetTrainees,
      snapshot.participants,
      onlineParticipantIds,
      snapshot.questions,
      snapshot.currentQuestionId,
      snapshot.passingScore,
    ]
  );

  async function runHostAction(
    key: string,
    fn: () => Promise<HostQuizLiveSnapshot>,
    broadcastType:
      "start" | "pause" | "resume" | "reveal" | "next-question" | "finish",
    logMessage: string,
    allowWhenClosed = false
  ) {
    if ((!canAnimate && !(allowWhenClosed && canCloseActive)) || busyAction) {
      return;
    }
    setBusyAction(key);
    try {
      const updated = await fn();
      applyServerSnapshot(updated);
      appendLog("control", logMessage);
      broadcastControl({
        type: updated.status === "FINISHED" ? "finish" : broadcastType,
        currentQuestionId: updated.currentQuestionId,
        serverNow: updated.serverNow,
      });
      if (updated.status === "FINISHED") {
        void broadcastTrainingSessionLiveEvent(updated.trainingSessionId, {
          type: "quiz-finished",
          quizSessionId: updated.id,
          groupId: updated.groupId,
        });
        onSessionFinished();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible");
    } finally {
      setBusyAction(null);
    }
  }

  const triggerAutoAdvance = useEffectEvent(() => {
    if (!currentQuestion) return;
    if (autoAdvanceLockRef.current === currentQuestion.id) return;
    autoAdvanceLockRef.current = currentQuestion.id;
    void runHostAction(
      "next",
      () => nextTrainingQuizQuestion(snapshot.id),
      "next-question",
      "Passage automatique à la question suivante"
    );
  });

  useEffect(() => {
    if (
      !canAnimate ||
      snapshot.pacingMode !== "AUTO" ||
      snapshot.phase !== "QUESTION_OPEN" ||
      !currentQuestion ||
      !questionStats
    ) {
      return;
    }
    const allParticipantsAnswered =
      snapshot.participants.length > 0 &&
      questionStats.answeredCount >= snapshot.participants.length;
    const timedOut =
      snapshot.difficulty !== "easy" &&
      remainingSeconds !== null &&
      remainingSeconds <= 0;

    if (allParticipantsAnswered || timedOut) {
      triggerAutoAdvance();
    }
  }, [
    canAnimate,
    snapshot.pacingMode,
    snapshot.phase,
    snapshot.difficulty,
    snapshot.participants.length,
    currentQuestion,
    questionStats,
    remainingSeconds,
  ]);

  const isLastQuestion =
    currentQuestionIndex >= 0 &&
    currentQuestionIndex === snapshot.questions.length - 1;
  const projectUrl = `/admin/training/sessions/${snapshot.trainingSessionId}/quiz/${snapshot.id}/project`;

  async function handleDeleteLobby() {
    if (!confirm("Annuler et supprimer ce salon de quiz non démarré ?")) return;
    setBusyAction("delete");
    try {
      await deleteTrainingQuizSession(snapshot.id);
      void broadcastTrainingSessionLiveEvent(snapshot.trainingSessionId, {
        type: "quiz-finished",
        quizSessionId: snapshot.id,
        groupId: snapshot.groupId,
      });
      toast.success("Salon supprimé");
      onSessionDeleted();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de supprimer ce salon"
      );
    } finally {
      setBusyAction(null);
    }
  }

  function handleCopyCode() {
    void navigator.clipboard.writeText(snapshot.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  return {
    snapshot,
    realtimeMode,
    remainingSeconds,
    activityLog,
    busyAction,
    copiedCode,
    selectedOptionId,
    currentQuestionIndex,
    currentQuestion,
    questionStats,
    radarItems,
    isLastQuestion,
    projectUrl,
    handleSelectOption,
    handleCopyCode,
    handleDeleteLobby,
    handleStart: () =>
      runHostAction(
        "start",
        () => startTrainingQuizSession(snapshot.id),
        "start",
        "Démarrage du quiz (Question 1)"
      ),
    handlePause: () =>
      runHostAction(
        "pause",
        () => pauseTrainingQuizQuestion(snapshot.id),
        "pause",
        "Chronomètre mis en pause"
      ),
    handleResume: () =>
      runHostAction(
        "resume",
        () => resumeTrainingQuizQuestion(snapshot.id),
        "resume",
        "Chronomètre repris"
      ),
    handleReveal: () =>
      runHostAction(
        "reveal",
        () => revealTrainingQuizQuestion(snapshot.id),
        "reveal",
        "Correction révélée aux stagiaires"
      ),
    handleNext: () =>
      runHostAction(
        "next",
        () => nextTrainingQuizQuestion(snapshot.id),
        "next-question",
        isLastQuestion
          ? "Quiz clôturé"
          : `Passage à la question ${currentQuestionIndex + 2}`
      ),
    handleFinish: () => {
      if (
        confirm(
          "Clôturer ce quiz maintenant ? Les scores actuels seront enregistrés."
        )
      ) {
        void runHostAction(
          "finish",
          () => finishTrainingQuizSession(snapshot.id),
          "finish",
          "Quiz clôturé manuellement par le formateur",
          true
        );
      }
    },
  };
}
