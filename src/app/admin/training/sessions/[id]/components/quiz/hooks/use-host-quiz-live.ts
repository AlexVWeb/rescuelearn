"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { logger } from "@/lib/logger";
import { getHostQuizLiveSnapshot } from "@/app/admin/training/actions";
import { computeRemainingMs } from "@/lib/training/quiz-state";
import type {
  HostQuizLiveSnapshot,
  QuizAnswerRecordView,
  QuizRoomBroadcastEvent,
  TrainingSessionLiveEvent,
} from "@/lib/training/quiz-schemas";

export interface LiveActivityEvent {
  id: string;
  at: string;
  kind: "join" | "answer" | "control" | "disconnect";
  message: string;
  tone?: "success" | "error" | "neutral";
}

interface PresenceItem {
  id?: string;
  nickname?: string;
  role?: string;
}

interface RawQuizAnswerChange {
  id: string;
  participantId: string;
  questionId: number;
  optionId: number | null;
  isCorrect: boolean;
  responseTime: number;
  answeredAt: string;
}

/**
 * Diffuse un événement léger vers le portail /espace de tous les stagiaires
 * de la session afin que la carte "Rejoindre en 1 clic" apparaisse sans F5.
 */
export async function broadcastTrainingSessionLiveEvent(
  trainingSessionId: string,
  payload: TrainingSessionLiveEvent
): Promise<void> {
  if (!supabase) return;
  const client = supabase;
  const channel = client.channel(`training-session-${trainingSessionId}-live`);
  try {
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 1500);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
    await channel.send({
      type: "broadcast",
      event: "session-quiz-live",
      payload,
    });
  } catch (err) {
    logger.warn("Broadcast session-quiz-live échoué", err);
  } finally {
    client.removeChannel(channel);
  }
}

export function useHostQuizLive({
  initialSnapshot,
  onFinished,
}: {
  initialSnapshot: HostQuizLiveSnapshot;
  onFinished?: () => void;
}) {
  const [snapshot, setSnapshot] =
    useState<HostQuizLiveSnapshot>(initialSnapshot);
  const [onlineParticipantIds, setOnlineParticipantIds] = useState<Set<string>>(
    () => new Set()
  );
  const [realtimeMode, setRealtimeMode] = useState<
    "connecting" | "live" | "polling"
  >(supabase ? "connecting" : "polling");
  const [activityLog, setActivityLog] = useState<LiveActivityEvent[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(
    () => {
      const ms = computeRemainingMs({
        difficulty: initialSnapshot.difficulty,
        timePerQuestion: initialSnapshot.timePerQuestion,
        currentQuestionStartedAt: initialSnapshot.currentQuestionStartedAt,
        pausedAt: initialSnapshot.pausedAt,
        pausedRemainingMs: initialSnapshot.pausedRemainingMs,
        nowMs: new Date(initialSnapshot.serverNow).getTime(),
      });
      return ms === null ? null : Math.ceil(ms / 1000);
    }
  );

  const channelRef = useRef<RealtimeChannel | null>(null);
  const hasDbRealtimeRef = useRef(false);
  const knownParticipantIdsRef = useRef<Set<string>>(
    new Set(initialSnapshot.participants.map((p) => p.id))
  );
  const clockOffsetRef = useRef<number>(
    new Date(initialSnapshot.serverNow).getTime() - Date.now()
  );
  const snapshotRef = useRef(snapshot);
  useEffect(() => {
    snapshotRef.current = snapshot;
    for (const p of snapshot.participants) {
      knownParticipantIdsRef.current.add(p.id);
    }
  }, [snapshot]);

  const appendLog = useCallback(
    (
      kind: LiveActivityEvent["kind"],
      message: string,
      tone: LiveActivityEvent["tone"] = "neutral"
    ) => {
      setActivityLog((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          at: new Date().toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          kind,
          message,
          tone,
        },
        ...prev.slice(0, 79),
      ]);
    },
    []
  );

  const applyServerSnapshot = useCallback((next: HostQuizLiveSnapshot) => {
    clockOffsetRef.current = new Date(next.serverNow).getTime() - Date.now();
    setSnapshot(next);
  }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      const fresh = await getHostQuizLiveSnapshot(snapshotRef.current.id);
      applyServerSnapshot(fresh);
      if (fresh.status === "FINISHED") {
        onFinished?.();
      }
    } catch (err) {
      logger.error("Erreur rafraîchissement snapshot quiz formateur", err);
    }
  }, [applyServerSnapshot, onFinished]);

  const broadcastControl = useCallback((event: QuizRoomBroadcastEvent) => {
    void channelRef.current?.send({
      type: "broadcast",
      event: "quiz-control",
      payload: event,
    });
  }, []);

  const handleAnswerInserted = useEffectEvent((raw: RawQuizAnswerChange) => {
    const current = snapshotRef.current;
    const participant = current.participants.find(
      (p) => p.id === raw.participantId
    );
    if (!participant) {
      // Retardataire ayant rejoint ce quiz et répondu avant la fin du refreshSnapshot
      if (knownParticipantIdsRef.current.has(raw.participantId)) {
        void refreshSnapshot();
      }
      // Sinon : réponse d'un autre quiz de l'organisme -> ignorer
      return;
    }

    const answer: QuizAnswerRecordView = {
      id: raw.id,
      participantId: raw.participantId,
      questionId: raw.questionId,
      optionId: raw.optionId,
      isCorrect: raw.isCorrect,
      responseTime: raw.responseTime,
      answeredAt: raw.answeredAt,
    };

    setSnapshot((prev) => {
      const target = prev.participants.find((p) => p.id === raw.participantId);
      if (!target) return prev;
      if (target.answers.some((a) => a.questionId === raw.questionId)) {
        return prev;
      }
      return {
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === raw.participantId
            ? { ...p, answers: [...p.answers, answer] }
            : p
        ),
      };
    });

    const name = participant.traineeFullName || participant.nickname;
    const secs = (raw.responseTime / 1000).toFixed(1);
    appendLog(
      "answer",
      `${name} a répondu (${raw.isCorrect ? "Juste" : "Faux"}, ${secs}s)`,
      raw.isCorrect ? "success" : "error"
    );
  });

  const handleRefreshEvent = useEffectEvent(() => {
    void refreshSnapshot();
  });

  // Abonnement Realtime stable (un seul canal pour toute la durée du quiz)
  const quizSessionId = initialSnapshot.id;
  useEffect(() => {
    if (!supabase) return;

    const client = supabase;
    let roomChannel: ReturnType<typeof client.channel> | null = null;
    let dbChannel: ReturnType<typeof client.channel> | null = null;
    let tokenRefreshTimer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const applyRealtimeToken = async (): Promise<number | null> => {
      try {
        const res = await fetch("/api/realtime/token", { cache: "no-store" });
        if (!res.ok) return null;
        const { token, expiresIn } = (await res.json()) as {
          token: string;
          expiresIn: number;
        };
        await client.realtime.setAuth(token);
        return expiresIn;
      } catch (err) {
        logger.error("Erreur récupération token Realtime quiz", err);
        return null;
      }
    };

    const start = async () => {
      const expiresIn = await applyRealtimeToken();
      if (cancelled) return;

      if (expiresIn !== null) {
        const refreshMs = Math.max((expiresIn - 300) * 1000, 60_000);
        tokenRefreshTimer = setInterval(() => {
          void applyRealtimeToken();
        }, refreshMs);
      }

      // 1) Canal Presence + Broadcast (statut en ligne + synchronisation co-formateurs)
      roomChannel = client
        .channel(`quiz-room-${quizSessionId}`)
        .on("presence", { event: "sync" }, () => {
          const state = roomChannel?.presenceState() ?? {};
          const ids = new Set<string>();
          Object.values(state).forEach((list) => {
            (list as unknown as PresenceItem[]).forEach((entry) => {
              if (entry.id && entry.role !== "host") {
                ids.add(entry.id);
              }
            });
          });
          setOnlineParticipantIds(ids);
        })
        .on(
          "broadcast",
          { event: "quiz-control" },
          (msg: { payload: QuizRoomBroadcastEvent }) => {
            // Quand postgres_changes est actif, les réponses arrivent déjà
            // directement sur dbChannel sans recharger tout le snapshot.
            if (
              msg.payload?.type === "answer-submitted" &&
              hasDbRealtimeRef.current
            ) {
              return;
            }
            handleRefreshEvent();
          }
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setRealtimeMode("live");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setRealtimeMode("polling");
          }
        });
      channelRef.current = roomChannel;

      // 2) Canal postgres_changes authentifié (JWT organisme)
      if (expiresIn !== null) {
        dbChannel = client
          .channel(`quiz-host-db-${quizSessionId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "QuizParticipant",
              filter: `sessionId=eq.${quizSessionId}`,
            },
            (payload) => {
              const joinedId = (payload.new as { id?: string } | null)?.id;
              if (joinedId) {
                knownParticipantIdsRef.current.add(joinedId);
              }
              appendLog("join", "Un stagiaire a rejoint le salon");
              handleRefreshEvent();
            }
          )
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "QuizAnswer",
            },
            (payload) => {
              const record = payload.new as Partial<RawQuizAnswerChange>;
              if (record.id && record.participantId && record.questionId) {
                handleAnswerInserted(record as RawQuizAnswerChange);
              }
            }
          )
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "QuizSession",
              filter: `id=eq.${quizSessionId}`,
            },
            () => {
              handleRefreshEvent();
            }
          )
          .subscribe((dbStatus) => {
            hasDbRealtimeRef.current = dbStatus === "SUBSCRIBED";
          });
      }
    };

    void start();

    return () => {
      cancelled = true;
      hasDbRealtimeRef.current = false;
      channelRef.current = null;
      if (tokenRefreshTimer) clearInterval(tokenRefreshTimer);
      if (roomChannel) client.removeChannel(roomChannel);
      if (dbChannel) client.removeChannel(dbChannel);
    };
  }, [quizSessionId, appendLog]);

  // Filet de sécurité : mode dégradé polling toutes les 3s si Realtime en erreur
  useEffect(() => {
    if (realtimeMode !== "polling" || snapshot.status === "FINISHED") return;
    const timer = setInterval(() => {
      void refreshSnapshot();
    }, 3000);
    return () => clearInterval(timer);
  }, [realtimeMode, snapshot.status, refreshSnapshot]);

  // Décompte du chronomètre recalé sur l'horloge serveur
  useEffect(() => {
    const updateTimer = () => {
      if (
        snapshot.phase !== "QUESTION_OPEN" &&
        snapshot.phase !== "QUESTION_PAUSED"
      ) {
        setRemainingSeconds(null);
        return;
      }
      const ms = computeRemainingMs({
        difficulty: snapshot.difficulty,
        timePerQuestion: snapshot.timePerQuestion,
        currentQuestionStartedAt: snapshot.currentQuestionStartedAt,
        pausedAt: snapshot.pausedAt,
        pausedRemainingMs: snapshot.pausedRemainingMs,
        nowMs: Date.now() + clockOffsetRef.current,
      });
      setRemainingSeconds(ms === null ? null : Math.ceil(ms / 1000));
    };

    updateTimer();
    if (snapshot.phase !== "QUESTION_OPEN") return;
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [
    snapshot.phase,
    snapshot.difficulty,
    snapshot.timePerQuestion,
    snapshot.currentQuestionStartedAt,
    snapshot.pausedAt,
    snapshot.pausedRemainingMs,
  ]);

  return {
    snapshot,
    onlineParticipantIds,
    realtimeMode,
    remainingSeconds,
    activityLog,
    appendLog,
    applyServerSnapshot,
    refreshSnapshot,
    broadcastControl,
  };
}
