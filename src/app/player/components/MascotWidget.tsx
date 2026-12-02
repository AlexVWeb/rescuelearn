"use client";

import React from "react";
import { RotateCcw } from "lucide-react";

interface MascotWidgetProps {
  onResetOnboarding: () => void;
}

export function MascotWidget({ onResetOnboarding }: MascotWidgetProps) {
  return (
    <div className="relative flex flex-col items-center gap-5 overflow-hidden rounded-3xl border-2 border-gray-100 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="absolute top-0 right-0 h-16 w-16 rounded-full bg-blue-500/10 blur-2xl dark:bg-blue-500/15" />
      <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-tr from-blue-500 to-indigo-600 text-4xl text-white shadow-md dark:border-slate-800">
        🚑
        <span className="absolute right-0 bottom-0 rounded-full border-2 border-white bg-emerald-500 p-1 dark:border-slate-900">
          <span className="block h-2 w-2 animate-pulse rounded-full bg-white" />
        </span>
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-black text-gray-900 dark:text-slate-100">
          Rescuy
        </h3>
        <p className="text-xs font-bold tracking-widest text-blue-600 uppercase dark:text-blue-400">
          Conseiller Secourisme
        </p>
      </div>
      <p className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm leading-relaxed text-gray-600 italic dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
        "Chaque jour est une opportunité d'apprendre les gestes qui sauvent.
        Enchaîne les leçons pour débloquer ton prochain insigne !"
      </p>

      <button
        onClick={onResetOnboarding}
        className="mt-2 flex items-center gap-1 rounded-md px-2 py-1 text-xs text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:outline-blue-400"
        aria-label="Recommencer le questionnaire d'onboarding"
      >
        <RotateCcw className="h-3 w-3" /> Recommencer le questionnaire
      </button>
    </div>
  );
}
