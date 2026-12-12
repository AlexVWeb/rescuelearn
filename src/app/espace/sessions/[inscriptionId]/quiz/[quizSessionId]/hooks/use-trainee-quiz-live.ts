"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { logger } from "@/lib/logger";
import {
  getTraineeQuizSnapshot,
  submitTrainingQuizAnswer,
} from "@/app/espace/quiz-actions";
import { computeRemainingMs } from "@/lib/training/quiz-state";
import type {
  QuizRoomBroadcastEvent,
  TraineeQuizLiveSnapshot,
} from "@/lib/training/quiz-schemas";

export function useTraineeQuizLive({
  inscriptionId,
  initialSnapshot,
}: {
  inscriptionId: string;
  initialSnapshot: TraineeQuizLiveSnapshot;
}) {
  const [snapshot, setSnapshot] =
    useState<TraineeQuizLiveSnapshot>(initialSnapshot);
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "live" | "polling"
  >(supabase ? "connecting" : "polling");
  const [selectedOption, setSelectedOption] = useState<{
    questionId: number | null;
    optionId: number | null;
  }>({ questionId: null, optionId: null });
  const [submitting, setSubmitting] = useState(false);

  const selectedOptionId =
    selectedOption.questionId === snapshot.currentQuestionId
      ? selectedOption.optionId
      : null;

  const channelRef = useRef<RealtimeChannel | null>(null);
  const clockOffsetRef = useRef<number>(
    new Date(initialSnapshot.serverNow).getTime() - Date.now()
  );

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

  const syncFromServer = useCallback(async () => {
    try {
      const res = await getTraineeQuizSnapshot(
        inscriptionId,
        initialSnapshot.id
      );
      if (res.ok) {
        clockOffsetRef.current =
          new Date(res.data.serverNow).getTime() - Date.now();
        setSnapshot(res.data);
      }
    } catch (err) {
      logger.error("Erreur resync quiz stagiaire", err);
    }
  }, [inscriptionId, initialSnapshot.id]);

  const handleBroadcastEvent = useEffectEvent(() => {
    void syncFromServer();
  });

  const quizSessionId = initialSnapshot.id;
  const participantId = initialSnapshot.participant.id;
  const participantNickname = initialSnapshot.participant.nickname;

  useEffect(() => {
    if (!supabase) return;

    const client = supabase;
    const channel = client
      .channel(`quiz-room-${quizSessionId}`)
      .on(
        "broadcast",
        { event: "quiz-control" },
        (msg: { payload: QuizRoomBroadcastEvent }) => {
          if (msg.payload?.type !== "answer-submitted") {
            handleBroadcastEvent();
          }
        }
      )
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
          await channel.track({
            id: participantId,
            nickname: participantNickname,
            role: "trainee",
          });
          handleBroadcastEvent();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("polling");
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      client.removeChannel(channel);
    };
  }, [quizSessionId, participantId, participantNickname]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void syncFromServer();
      }
    };
    const onOnline = () => void syncFromServer();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [syncFromServer]);

  useEffect(() => {
    if (realtimeStatus !== "polling" || snapshot.status === "FINISHED") return;
    const timer = setInterval(() => {
      void syncFromServer();
    }, 4000);
    return () => clearInterval(timer);
  }, [realtimeStatus, snapshot.status, syncFromServer]);

  useEffect(() => {
    const tick = () => {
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

    tick();
    if (snapshot.phase !== "QUESTION_OPEN") return;
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [
    snapshot.phase,
    snapshot.difficulty,
    snapshot.timePerQuestion,
    snapshot.currentQuestionStartedAt,
    snapshot.pausedAt,
    snapshot.pausedRemainingMs,
  ]);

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

  const currentAnswer = useMemo(
    () =>
      currentQuestion
        ? (snapshot.myAnswers.find(
            (a) => a.questionId === currentQuestion.id
          ) ?? null)
        : null,
    [currentQuestion, snapshot.myAnswers]
  );

  async function handleSelectOption(optionId: number) {
    if (!currentQuestion || submitting || currentAnswer) return;
    setSelectedOption({ questionId: currentQuestion.id, optionId });
    setSubmitting(true);
    try {
      const res = await submitTrainingQuizAnswer({
        inscriptionId,
        quizSessionId: snapshot.id,
        questionId: currentQuestion.id,
        optionId,
      });

      if (!res.ok) {
        toast.error(res.error);
        setSelectedOption({ questionId: currentQuestion.id, optionId: null });
        void syncFromServer();
        return;
      }

      setSnapshot((prev) => ({
        ...prev,
        participant: {
          ...prev.participant,
          score: prev.participant.score + res.points,
        },
        myAnswers: [
          ...prev.myAnswers,
          {
            id: res.answer.id,
            participantId: prev.participant.id,
            questionId: res.answer.questionId,
            optionId: res.answer.optionId,
            isCorrect: res.answer.isCorrect,
            responseTime: res.answer.responseTime,
            answeredAt: res.answer.answeredAt,
          },
        ],
        revealsByQuestionId: res.reveal
          ? {
              ...prev.revealsByQuestionId,
              [res.reveal.questionId]: res.reveal,
            }
          : prev.revealsByQuestionId,
      }));

      void channelRef.current?.send({
        type: "broadcast",
        event: "quiz-control",
        payload: { type: "answer-submitted" } satisfies QuizRoomBroadcastEvent,
      });
    } catch (err) {
      logger.error("Erreur soumission réponse stagiaire", err);
      toast.error("Erreur réseau lors de l'envoi de votre réponse.");
      setSelectedOption({ questionId: currentQuestion.id, optionId: null });
    } finally {
      setSubmitting(false);
    }
  }

  return {
    snapshot,
    remainingSeconds,
    selectedOptionId,
    submitting,
    currentQuestionIndex,
    currentQuestion,
    currentAnswer,
    handleSelectOption,
  };
}
