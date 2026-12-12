"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Compass, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export function PlayerNav() {
  const pathname = usePathname();

  const isDashboard = pathname === "/player";
  const isProgresser = pathname === "/player/progresser";
  const isProfile = pathname === "/player/profil";

  return (
    <nav className="flex items-center gap-2" aria-label="Navigation principale">
      <Link
        href="/player"
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400",
          isDashboard
            ? "bg-blue-50/50 font-bold text-blue-600 dark:bg-blue-950/70 dark:text-blue-300"
            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        )}
      >
        <Trophy className="h-4 w-4" />
        Tableau de bord
      </Link>
      <Link
        href="/player/progresser"
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400",
          isProgresser
            ? "bg-blue-50/50 font-bold text-blue-600 dark:bg-blue-950/70 dark:text-blue-300"
            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        )}
      >
        <Compass className="h-4 w-4" />
        Progresser
      </Link>
      <Link
        href="/player/profil"
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400",
          isProfile
            ? "bg-blue-50/50 font-bold text-blue-600 dark:bg-blue-950/70 dark:text-blue-300"
            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        )}
      >
        <UserRound className="h-4 w-4" />
        Mon profil
      </Link>
    </nav>
  );
}
