"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type {
  MiniGameAnswer,
  MiniGameSolution,
  PlayerItem,
  PlayerMiniGame,
} from "@/lib/progression/mini-games";

type Props = {
  game: Extract<PlayerMiniGame, { kind: "MATCHING" }>;
  solution: Extract<MiniGameSolution, { kind: "MATCHING" }> | null;
  onAnswerChange: (answer: MiniGameAnswer | null) => void;
};

const PAIR_COLORS = [
  "border-blue-500 bg-blue-50 dark:bg-blue-950/60",
  "border-purple-500 bg-purple-50 dark:bg-purple-950/60",
  "border-amber-500 bg-amber-50 dark:bg-amber-950/60",
  "border-cyan-500 bg-cyan-50 dark:bg-cyan-950/60",
  "border-pink-500 bg-pink-50 dark:bg-pink-950/60",
];

export function MatchingGame({ game, solution, onAnswerChange }: Props) {
  const [pairs, setPairs] = useState<[string, string][]>([]);
  const [pendingLeft, setPendingLeft] = useState<string | null>(null);
  const locked = solution !== null;
  const rightText = useMemo(
    () => new Map(game.right.map((r) => [r.id, r.text])),
    [game.right]
  );

  useEffect(() => {
    onAnswerChange(
      pairs.length === game.left.length ? { kind: "MATCHING", pairs } : null
    );
  }, [pairs, game.left.length, onAnswerChange]);

  const pairIndex = (side: 0 | 1, id: string) =>
    pairs.findIndex((p) => p[side] === id);
  const isGoodPair = (pair: [string, string]) =>
    solution?.pairs.some(([l, r]) => l === pair[0] && r === pair[1]) ?? false;

  const tapLeft = (id: string) => {
    if (locked) return;
    const index = pairIndex(0, id);
    if (index >= 0) {
      setPairs((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    setPendingLeft((prev) => (prev === id ? null : id));
  };

  const tapRight = (id: string) => {
    if (locked) return;
    const index = pairIndex(1, id);
    if (index >= 0) {
      setPairs((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    if (pendingLeft) {
      setPairs((prev) => [...prev, [pendingLeft, id]]);
      setPendingLeft(null);
    }
  };

  const tileClass = (side: 0 | 1, item: PlayerItem) => {
    const index = pairIndex(side, item.id);
    const base =
      "min-h-14 w-full rounded-2xl border-2 p-3 text-left text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
    if (solution && index >= 0) {
      return cn(
        base,
        isGoodPair(pairs[index])
          ? "border-green-500 bg-green-50 dark:bg-emerald-950/60"
          : "border-red-500 bg-red-50 dark:bg-rose-950/60"
      );
    }
    if (index >= 0) return cn(base, PAIR_COLORS[index % PAIR_COLORS.length]);
    if (side === 0 && pendingLeft === item.id) {
      return cn(base, "border-blue-500 ring-2 ring-blue-300");
    }
    return cn(
      base,
      "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900"
    );
  };

  const correctRightFor = (leftId: string) =>
    rightText.get(solution?.pairs.find(([l]) => l === leftId)?.[1] ?? "");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          {game.left.map((item) => {
            const idx = pairIndex(0, item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => tapLeft(item.id)}
                aria-pressed={pendingLeft === item.id || idx >= 0}
                className={tileClass(0, item)}
              >
                <span className="flex items-start justify-between gap-2">
                  <span>{item.text}</span>
                  {idx >= 0 && (
                    <span className="shrink-0 rounded-full bg-black/10 px-1.5 text-[10px] font-black dark:bg-white/10">
                      {idx + 1}
                    </span>
                  )}
                </span>
                {solution && idx >= 0 && !isGoodPair(pairs[idx]) && (
                  <span className="mt-1 block text-[11px] font-semibold text-green-700 dark:text-emerald-300">
                    → {correctRightFor(item.id)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {game.right.map((item) => {
            const idx = pairIndex(1, item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked || (!pendingLeft && idx < 0)}
                onClick={() => tapRight(item.id)}
                className={tileClass(1, item)}
              >
                <span className="flex items-start justify-between gap-2">
                  <span>{item.text}</span>
                  {idx >= 0 && (
                    <span className="shrink-0 rounded-full bg-black/10 px-1.5 text-[10px] font-black dark:bg-white/10">
                      {idx + 1}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {!locked && (
        <p className="text-center text-xs text-gray-500 dark:text-slate-400">
          Touche un élément à gauche puis son duo à droite. Touche une paire
          pour la défaire.
        </p>
      )}
    </div>
  );
}
