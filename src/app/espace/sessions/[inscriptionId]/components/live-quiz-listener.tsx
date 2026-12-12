"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { TrainingSessionLiveEvent } from "@/lib/training/quiz-schemas";

interface LiveQuizListenerProps {
  trainingSessionId: string;
  groupId: string | null;
  enabled: boolean;
}

/**
 * Écoute en Broadcast l'ouverture ou la clôture d'un quiz par le formateur
 * afin de faire apparaître la carte « Rejoindre en 1 clic » sans rechargement.
 */
export function LiveQuizListener({
  trainingSessionId,
  groupId,
  enabled,
}: LiveQuizListenerProps) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled || !supabase) return;
    const client = supabase;
    const channel = client
      .channel(`training-session-${trainingSessionId}-live`)
      .on(
        "broadcast",
        { event: "session-quiz-live" },
        (msg: { payload: TrainingSessionLiveEvent }) => {
          const targetGroup = msg.payload?.groupId ?? null;
          if (targetGroup && targetGroup !== groupId) return;
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [trainingSessionId, groupId, enabled, router]);

  return null;
}
