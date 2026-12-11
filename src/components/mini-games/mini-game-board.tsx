"use client";

import type {
  MiniGameAnswer,
  MiniGameSolution,
  PlayerMiniGame,
} from "@/lib/progression/mini-games";
import { MINI_GAME_LABELS } from "@/lib/progression/mini-games";
import { GameTimer } from "./game-timer";
import { OrderingGame } from "./ordering-game";
import { MatchingGame } from "./matching-game";
import { BucketSortGame } from "./bucket-sort-game";

export interface MiniGameBoardProps {
  game: PlayerMiniGame;
  solution: MiniGameSolution | null;
  onAnswerChange: (answer: MiniGameAnswer | null) => void;
}

export function MiniGameBoard({
  game,
  solution,
  onAnswerChange,
}: MiniGameBoardProps) {
  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-black tracking-widest text-amber-700 uppercase dark:bg-amber-950/60 dark:text-amber-300">
          {MINI_GAME_LABELS[game.kind]}
        </span>
        <GameTimer running={solution === null} targetSec={game.targetSec} />
      </div>
      <h3 className="text-xl leading-tight font-black text-gray-900 dark:text-slate-100">
        {game.prompt}
      </h3>

      {game.kind === "ORDERING" && (
        <OrderingGame
          game={game}
          solution={solution?.kind === "ORDERING" ? solution : null}
          onAnswerChange={onAnswerChange}
        />
      )}
      {game.kind === "MATCHING" && (
        <MatchingGame
          game={game}
          solution={solution?.kind === "MATCHING" ? solution : null}
          onAnswerChange={onAnswerChange}
        />
      )}
      {game.kind === "BUCKET_SORT" && (
        <BucketSortGame
          game={game}
          solution={solution?.kind === "BUCKET_SORT" ? solution : null}
          onAnswerChange={onAnswerChange}
        />
      )}

      {solution?.explanation && (
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs leading-relaxed text-blue-900 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-100">
          <strong>💡 Explication :</strong> {solution.explanation}
        </div>
      )}
    </div>
  );
}
