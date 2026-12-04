"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getHostQuizLiveSnapshot } from "@/app/admin/training/actions";
import type { TrainingGroup } from "@/app/admin/training/types";
import type {
  HostQuizLiveSnapshot,
  SessionQuizData,
} from "@/lib/training/quiz-schemas";

export function useSessionQuizTab({
  groups,
  currentUserId,
  initialData,
}: {
  groups: TrainingGroup[];
  currentUserId: string | null;
  initialData: SessionQuizData;
}) {
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const [launchOpen, setLaunchOpen] = useState(false);
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(
    () => initialData.activeSessionIds[0] ?? null
  );
  const [activeSnapshot, setActiveSnapshot] =
    useState<HostQuizLiveSnapshot | null>(null);
  const [failedActiveId, setFailedActiveId] = useState<string | null>(null);
  const [reportQuizId, setReportQuizId] = useState<string | null>(null);

  const defaultGroupId =
    currentUserId !== null
      ? (groups.find((g) => g.formateurId === currentUserId)?.id ?? null)
      : null;

  const targetActiveId =
    selectedActiveId && initialData.activeSessionIds.includes(selectedActiveId)
      ? selectedActiveId
      : activeSnapshot && activeSnapshot.status !== "FINISHED"
        ? activeSnapshot.id
        : null;

  const isLoadingSelectedActive = Boolean(
    targetActiveId &&
    activeSnapshot?.id !== targetActiveId &&
    failedActiveId !== targetActiveId
  );

  useEffect(() => {
    if (!targetActiveId || activeSnapshot?.id === targetActiveId) return;
    let cancelled = false;
    getHostQuizLiveSnapshot(targetActiveId)
      .then((snap) => {
        if (!cancelled) {
          setActiveSnapshot(snap);
          setFailedActiveId(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFailedActiveId(targetActiveId);
          toast.error(
            err instanceof Error
              ? err.message
              : "Impossible de charger le quiz en cours"
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [targetActiveId, activeSnapshot?.id]);

  function openCockpit(quizSessionId: string) {
    setFailedActiveId(null);
    setSelectedActiveId(quizSessionId);
  }

  function refreshData() {
    startRefresh(() => router.refresh());
  }

  function handleCreated(snap: HostQuizLiveSnapshot) {
    setSelectedActiveId(snap.id);
    setActiveSnapshot(snap);
    refreshData();
  }

  function handleFinished() {
    if (activeSnapshot) setReportQuizId(activeSnapshot.id);
    setActiveSnapshot(null);
    setSelectedActiveId(null);
    refreshData();
  }

  function handleDeleted() {
    setActiveSnapshot(null);
    setSelectedActiveId(null);
    refreshData();
  }

  const finishedSessions = initialData.sessions.filter(
    (s) => s.status === "FINISHED"
  );
  const otherActiveSessions = initialData.sessions.filter(
    (s) => s.status !== "FINISHED" && s.id !== activeSnapshot?.id
  );

  return {
    launchOpen,
    setLaunchOpen,
    activeSnapshot,
    isLoadingSelectedActive,
    reportQuizId,
    setReportQuizId,
    defaultGroupId,
    finishedSessions,
    otherActiveSessions,
    openCockpit,
    handleCreated,
    handleFinished,
    handleDeleted,
  };
}
