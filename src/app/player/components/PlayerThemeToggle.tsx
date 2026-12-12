"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { usePlayerTheme } from "./PlayerThemeProvider";

export function PlayerThemeToggle() {
  const { isDark, toggleTheme } = usePlayerTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Activer le thème clair" : "Activer le thème sombre"}
      aria-pressed={isDark}
      title={isDark ? "Passer en thème clair" : "Passer en thème sombre"}
      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 dark:hover:text-amber-200 dark:focus-visible:outline-blue-400"
    >
      {isDark ? (
        <Sun
          className="h-4 w-4 transition-transform duration-200"
          aria-hidden="true"
        />
      ) : (
        <Moon
          className="h-4 w-4 transition-transform duration-200"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
