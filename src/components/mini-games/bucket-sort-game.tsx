"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, type PanInfo } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Undo2,
  Check,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  MiniGameAnswer,
  MiniGameSolution,
  PlayerMiniGame,
} from "@/lib/progression/mini-games";

type Props = {
  game: Extract<PlayerMiniGame, { kind: "BUCKET_SORT" }>;
  solution: Extract<MiniGameSolution, { kind: "BUCKET_SORT" }> | null;
  onAnswerChange: (answer: MiniGameAnswer | null) => void;
};

const SWIPE_PX = 80;
const DIRECTION_ICONS = [ArrowLeft, ArrowRight, ArrowUp];

export function BucketSortGame({ game, solution, onAnswerChange }: Props) {
  const [placements, setPlacements] = useState<
    { cardId: string; bucketId: string }[]
  >([]);
  const locked = solution !== null;
  const labelOf = useMemo(
    () => new Map(game.buckets.map((b) => [b.id, b.label])),
    [game.buckets]
  );
  const textOf = useMemo(
    () => new Map(game.cards.map((c) => [c.id, c.text])),
    [game.cards]
  );
  const remaining = game.cards.filter(
    (c) => !placements.some((p) => p.cardId === c.id)
  );
  const current = remaining[0];

  useEffect(() => {
    onAnswerChange(
      placements.length === game.cards.length
        ? { kind: "BUCKET_SORT", placements }
        : null
    );
  }, [placements, game.cards.length, onAnswerChange]);

  const place = (bucketId: string) => {
    if (!current || locked) return;
    setPlacements((prev) => [...prev, { cardId: current.id, bucketId }]);
    navigator.vibrate?.(10);
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const { x, y } = info.offset;
    const [left, right, up] = game.buckets;
    if (x < -SWIPE_PX) place(left.id);
    else if (x > SWIPE_PX) place(right.id);
    else if (up && y < -SWIPE_PX) place(up.id);
  };

  if (solution) {
    return (
      <ul className="space-y-2">
        {placements.map((p) => {
          const expected = solution.placements.find(
            (s) => s.cardId === p.cardId
          )?.bucketId;
          const ok = expected === p.bucketId;
          return (
            <li
              key={p.cardId}
              className={cn(
                "rounded-2xl border-2 p-3 text-sm",
                ok
                  ? "border-green-500 bg-green-50 dark:bg-emerald-950/60"
                  : "border-red-500 bg-red-50 dark:bg-rose-950/60"
              )}
            >
              <div className="flex items-center justify-between gap-2 font-bold">
                <span>{textOf.get(p.cardId)}</span>
                {ok ? (
                  <Check className="h-5 w-5 shrink-0 text-green-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
                )}
              </div>
              <p className="mt-1 text-xs">
                {ok
                  ? labelOf.get(p.bucketId)
                  : `${labelOf.get(p.bucketId)} → ${labelOf.get(expected ?? "")}`}
              </p>
              {solution.cardExplanations[p.cardId] && (
                <p className="mt-1 text-xs text-gray-600 dark:text-slate-300">
                  {solution.cardExplanations[p.cardId]}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-[11px] font-black tracking-wide uppercase">
        <span className="text-blue-600 dark:text-blue-400">
          ← {game.buckets[0].label}
        </span>
        {game.buckets[2] && (
          <span className="text-purple-600 dark:text-purple-400">
            ↑ {game.buckets[2].label}
          </span>
        )}
        <span className="text-amber-600 dark:text-amber-400">
          {game.buckets[1].label} →
        </span>
      </div>

      <div className="relative flex h-48 items-center justify-center">
        {current ? (
          <motion.div
            key={current.id}
            drag={game.buckets.length === 3 ? true : "x"}
            dragSnapToOrigin
            onDragEnd={handleDragEnd}
            whileDrag={{ scale: 1.05, rotate: 2 }}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex h-40 w-full max-w-xs cursor-grab touch-none items-center justify-center rounded-3xl border-2 border-b-[6px] border-gray-200 bg-white p-6 text-center text-lg font-black shadow-md active:cursor-grabbing dark:border-slate-700 dark:bg-slate-900"
          >
            {current.text}
          </motion.div>
        ) : (
          <p className="text-sm font-bold text-gray-500 dark:text-slate-400">
            Toutes les cartes sont triées. Valide !
          </p>
        )}
        <span className="absolute right-0 bottom-0 text-xs text-gray-400">
          {remaining.length} / {game.cards.length}
        </span>
      </div>

      <div
        className={cn(
          "grid gap-2",
          game.buckets.length === 3 ? "grid-cols-3" : "grid-cols-2"
        )}
      >
        {game.buckets.map((bucket, i) => {
          const Icon = DIRECTION_ICONS[i];
          return (
            <Button
              key={bucket.id}
              type="button"
              variant="outline"
              disabled={!current}
              onClick={() => place(bucket.id)}
              className="h-auto rounded-2xl py-3 text-xs font-bold whitespace-normal"
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden /> {bucket.label}
            </Button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={placements.length === 0}
        onClick={() => setPlacements((prev) => prev.slice(0, -1))}
        className="mx-auto flex items-center gap-1 text-xs font-bold text-blue-600 disabled:text-gray-300 dark:text-blue-400 dark:disabled:text-slate-600"
      >
        <Undo2 className="h-3 w-3" /> Annuler la dernière carte
      </button>
    </div>
  );
}
