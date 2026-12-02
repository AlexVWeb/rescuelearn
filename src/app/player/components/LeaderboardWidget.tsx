"use client";

import React from "react";
import { Construction, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

interface LeaderboardUser {
  name: string;
  xp: number;
  avatar: string;
  current: boolean;
}

interface LeaderboardWidgetProps {
  leaderboard: LeaderboardUser[];
}

export function LeaderboardWidget({ leaderboard }: LeaderboardWidgetProps) {
  return (
    <section
      className="space-y-4 rounded-3xl border-2 border-gray-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      aria-labelledby="leaderboard-title"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="leaderboard-title"
          className="flex items-center gap-2 text-sm font-black tracking-wider text-gray-900 uppercase dark:text-slate-100"
        >
          <Trophy className="h-4 w-4 text-yellow-500 dark:text-yellow-400" />
          Classement Ligue
        </h2>
        <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black tracking-wider text-amber-700 uppercase dark:bg-amber-950/80 dark:text-amber-300 dark:ring-1 dark:ring-amber-800/60">
          <Construction className="h-3 w-3" />
          En développement
        </span>
      </div>
      <p className="text-xs font-semibold text-gray-500 dark:text-slate-400">
        Le classement arrive bientôt. Aperçu non représentatif.
      </p>
      <div
        className="pointer-events-none space-y-3 opacity-50 grayscale select-none"
        aria-hidden="true"
      >
        {leaderboard.map((user, idx) => (
          <div
            key={idx}
            className={cn(
              "flex items-center justify-between rounded-2xl p-2.5 transition-all",
              user.current
                ? "border-2 border-blue-200 bg-blue-50/70 shadow-sm dark:border-blue-800 dark:bg-blue-950/60"
                : "border-2 border-transparent"
            )}
          >
            <div className="flex items-center gap-3">
              <span className="w-4 text-xs font-black text-gray-400 dark:text-slate-400">
                {idx + 1}
              </span>
              <span className="text-2xl">{user.avatar}</span>
              <span
                className={cn(
                  "max-w-[100px] truncate text-xs font-bold",
                  user.current
                    ? "font-extrabold text-blue-700 dark:text-blue-300"
                    : "text-gray-700 dark:text-slate-200"
                )}
              >
                {user.name}
              </span>
            </div>
            <span className="text-xs font-black text-gray-900 dark:text-slate-100">
              {user.xp} XP
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
