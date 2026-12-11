"use client";

import { useEffect } from "react";
import { startMiniGameAction } from "@/app/actions/progression-player-actions";
import {
  MiniGameBoard,
  type MiniGameBoardProps,
} from "@/components/mini-games/mini-game-board";

export function MiniGameExercise({
  attemptId,
  exerciseId,
  ...board
}: MiniGameBoardProps & { attemptId: string; exerciseId: string }) {
  useEffect(() => {
    // Idempotent côté serveur : un double appel (StrictMode) garde le 1er départ
    void startMiniGameAction({ attemptId, exerciseId });
  }, [attemptId, exerciseId]);

  return <MiniGameBoard {...board} />;
}
