"use client";

import { useEffect, useState } from "react";
import { Timer, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

// Chrono purement visuel : la durée qui compte est mesurée par le serveur
export function GameTimer({
  running,
  targetSec,
}: {
  running: boolean;
  targetSec: number;
}) {
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => clearInterval(id);
  }, [running, startedAt]);

  const sec = Math.floor(elapsed / 1000);
  const underTarget = sec <= targetSec;
  const label = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
      <span className="flex items-center gap-1 text-gray-500 dark:text-slate-400">
        <Timer className="h-4 w-4" aria-hidden /> {label}
      </span>
      <span
        className={cn(
          "flex items-center gap-1",
          underTarget
            ? "text-amber-500"
            : "text-gray-300 line-through dark:text-slate-600"
        )}
        title={`Réussis en moins de ${targetSec} s pour un bonus XP`}
      >
        <Zap className="h-4 w-4" aria-hidden /> {targetSec} s
      </span>
    </div>
  );
}
