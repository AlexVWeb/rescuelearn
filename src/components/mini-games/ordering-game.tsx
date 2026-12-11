"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, GripVertical, Undo2, X, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  MiniGameAnswer,
  MiniGameSolution,
  PlayerItem,
  PlayerMiniGame,
} from "@/lib/progression/mini-games";

type Props = {
  game: Extract<PlayerMiniGame, { kind: "ORDERING" }>;
  solution: Extract<MiniGameSolution, { kind: "ORDERING" }> | null;
  onAnswerChange: (answer: MiniGameAnswer | null) => void;
};

function SortableStep({
  item,
  index,
  locked,
  status,
  canExclude,
  onExclude,
}: {
  item: PlayerItem;
  index: number;
  locked: boolean;
  status: "correct" | "wrong" | null;
  canExclude: boolean;
  onExclude: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: locked });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex touch-none items-center gap-3 rounded-2xl border-2 bg-white p-3 text-sm font-bold dark:bg-slate-900",
        isDragging && "z-10 shadow-lg",
        status === null && "border-gray-200 dark:border-slate-700",
        status === "correct" &&
          "border-green-500 bg-green-50 dark:border-emerald-500 dark:bg-emerald-950/60",
        status === "wrong" &&
          "border-red-500 bg-red-50 dark:border-rose-500 dark:bg-rose-950/60"
      )}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs text-blue-600 dark:bg-blue-950 dark:text-blue-300">
        {index + 1}
      </span>
      <button
        type="button"
        className="flex flex-1 cursor-grab items-center gap-2 text-left active:cursor-grabbing disabled:cursor-default"
        disabled={locked}
        aria-label={`Déplacer : ${item.text}`}
        {...attributes}
        {...listeners}
      >
        {!locked && (
          <GripVertical
            className="h-4 w-4 shrink-0 text-gray-400"
            aria-hidden
          />
        )}
        {item.text}
      </button>
      {status === "correct" && (
        <Check className="h-5 w-5 shrink-0 text-green-600" aria-hidden />
      )}
      {status === "wrong" && (
        <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden />
      )}
      {canExclude && !locked && (
        <button
          type="button"
          onClick={onExclude}
          className="rounded-lg p-1 text-gray-400 hover:text-red-500"
          aria-label={`Écarter : ${item.text}`}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}

export function OrderingGame({ game, solution, onAnswerChange }: Props) {
  const [order, setOrder] = useState(() => game.items.map((i) => i.id));
  const [excludedId, setExcludedId] = useState<string | null>(null);
  const locked = solution !== null;
  const byId = useMemo(
    () => new Map(game.items.map((i) => [i.id, i])),
    [game.items]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 120, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    const complete = !game.hasIntruder || excludedId !== null;
    onAnswerChange(
      complete
        ? { kind: "ORDERING", order, ...(excludedId ? { excludedId } : {}) }
        : null
    );
  }, [order, excludedId, game.hasIntruder, onAnswerChange]);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setOrder((prev) =>
      arrayMove(
        prev,
        prev.indexOf(String(active.id)),
        prev.indexOf(String(over.id))
      )
    );
  };

  const exclude = (id: string) => {
    setOrder((prev) => [
      ...prev.filter((x) => x !== id),
      ...(excludedId ? [excludedId] : []),
    ]);
    setExcludedId(id);
  };

  const restore = () => {
    if (!excludedId) return;
    setOrder((prev) => [...prev, excludedId]);
    setExcludedId(null);
  };

  const statusAt = (id: string, index: number) =>
    solution ? (solution.order[index] === id ? "correct" : "wrong") : null;

  return (
    <div className="space-y-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {order.map((id, index) => (
              <SortableStep
                key={id}
                item={byId.get(id)!}
                index={index}
                locked={locked}
                status={statusAt(id, index)}
                canExclude={game.hasIntruder && excludedId === null}
                onExclude={() => exclude(id)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      {game.hasIntruder && (
        <div
          className={cn(
            "rounded-2xl border-2 border-dashed p-3 text-sm",
            excludedId
              ? "border-gray-300 dark:border-slate-700"
              : "border-amber-300 bg-amber-50/50 dark:border-amber-700 dark:bg-amber-950/30"
          )}
        >
          <p className="mb-2 text-[10px] font-black tracking-widest text-gray-500 uppercase dark:text-slate-400">
            Geste à écarter (1 intrus)
          </p>
          {excludedId ? (
            <div className="flex items-center justify-between gap-2 font-bold">
              <span
                className={cn(
                  solution &&
                    (excludedId === solution.intruderId
                      ? "text-green-700 dark:text-emerald-300"
                      : "text-red-700 dark:text-rose-300")
                )}
              >
                {byId.get(excludedId)?.text}
              </span>
              {!locked && (
                <button
                  type="button"
                  onClick={restore}
                  className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400"
                >
                  <Undo2 className="h-3 w-3" /> Remettre
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Touche ✕ sur le geste dangereux ou inutile.
            </p>
          )}
        </div>
      )}

      {solution && (
        <div className="space-y-2 rounded-2xl border bg-gray-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-900">
          <p className="font-black">Ordre correct :</p>
          <ol className="list-decimal space-y-1 pl-5">
            {solution.order.map((id) => (
              <li key={id}>{byId.get(id)?.text}</li>
            ))}
          </ol>
          {solution.intruderId && (
            <p>
              <strong>Intrus : {byId.get(solution.intruderId)?.text}.</strong>{" "}
              {solution.intruderExplanation}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
