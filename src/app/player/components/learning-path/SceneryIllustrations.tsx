"use client";

import React from "react";
import type { SceneryKind } from "./types";
import { ExtraSceneryIllustration } from "./SceneryIllustrationsExtra";
import { SoloSceneryIllustration } from "./SceneryIllustrationsSolo";
import { TeamSceneryIllustration } from "./SceneryIllustrationsTeam";

export function SceneryIllustration({ kind }: { kind: SceneryKind }) {
  switch (kind) {
    case "triangle":
    case "beacon":
    case "radio":
    case "medkit":
    case "stretcher":
    case "tent":
      return <ExtraSceneryIllustration kind={kind} />;
    case "tourniquet":
    case "bandage":
    case "burn":
    case "cpr":
    case "pls":
    case "choking":
    case "blanket":
    case "gloves":
      return <SoloSceneryIllustration kind={kind} />;
    case "oxygen":
    case "bavu":
    case "collar":
    case "splint":
    case "oximeter":
    case "psebag":
    case "spineboard":
      return <TeamSceneryIllustration kind={kind} />;
    case "station":
      return (
        <svg
          width="68"
          height="64"
          viewBox="0 0 68 64"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="34"
            cy="57"
            rx="26"
            ry="5"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          <rect
            x="12"
            y="22"
            width="44"
            height="34"
            rx="6"
            className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700"
            strokeWidth="2"
          />
          <path
            d="M8 24 L34 10 L60 24"
            className="fill-rose-500/90 dark:fill-rose-600/90"
          />
          <rect
            x="24"
            y="38"
            width="20"
            height="18"
            rx="3"
            className="fill-sky-100 stroke-sky-300 dark:fill-slate-900 dark:stroke-sky-700"
            strokeWidth="1.5"
          />
          <rect
            x="31"
            y="24"
            width="6"
            height="10"
            rx="1.2"
            className="fill-rose-500 dark:fill-rose-400"
          />
          <rect
            x="29"
            y="26"
            width="10"
            height="6"
            rx="1.2"
            className="fill-rose-500 dark:fill-rose-400"
          />
        </svg>
      );
    case "trees":
      return (
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="32"
            cy="56"
            rx="22"
            ry="4.5"
            className="fill-emerald-200/50 dark:fill-slate-950/60"
          />
          <rect
            x="20"
            y="42"
            width="4"
            height="13"
            rx="1.5"
            className="fill-amber-700/70 dark:fill-amber-900"
          />
          <path
            d="M22 14 L33 34 L11 34 Z"
            className="fill-emerald-400/90 dark:fill-emerald-700/80"
          />
          <path
            d="M22 23 L35 44 L9 44 Z"
            className="fill-emerald-500/90 dark:fill-emerald-800/90"
          />
          <rect
            x="43"
            y="46"
            width="3.5"
            height="9"
            rx="1.5"
            className="fill-amber-700/70 dark:fill-amber-900"
          />
          <circle
            cx="45"
            cy="37"
            r="10"
            className="fill-teal-400/85 dark:fill-teal-800/85"
          />
          <circle
            cx="42"
            cy="34"
            r="4"
            className="fill-teal-300/60 dark:fill-teal-600/40"
          />
        </svg>
      );
    case "cones":
      return (
        <svg
          width="58"
          height="52"
          viewBox="0 0 58 52"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="29"
            cy="45"
            rx="20"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          <path
            d="M17 42 L22 18 H26 L31 42 Z"
            className="fill-orange-500 dark:fill-orange-500/90"
          />
          <path
            d="M19.8 29 H28.2 L29 33 H19 Z"
            className="fill-white/95 dark:fill-slate-100"
          />
          <rect
            x="14"
            y="41"
            width="20"
            height="3.5"
            rx="1.75"
            className="fill-orange-600 dark:fill-orange-700"
          />
          <path
            d="M35 43 L38.5 27 H41.5 L45 43 Z"
            className="fill-amber-500 dark:fill-amber-500/90"
          />
          <path
            d="M37 34 H43 L43.5 36.8 H36.5 Z"
            className="fill-white/95 dark:fill-slate-100"
          />
          <rect
            x="33"
            y="42"
            width="14"
            height="3"
            rx="1.5"
            className="fill-amber-600 dark:fill-amber-700"
          />
        </svg>
      );
    case "cross":
      return (
        <svg
          width="56"
          height="56"
          viewBox="0 0 56 56"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="28"
            cy="28"
            r="22"
            className="fill-emerald-100/80 stroke-emerald-300/80 dark:fill-emerald-950/70 dark:stroke-emerald-800/80"
            strokeWidth="2"
          />
          <rect
            x="23"
            y="14"
            width="10"
            height="28"
            rx="3"
            className="fill-emerald-500 dark:fill-emerald-400"
          />
          <rect
            x="14"
            y="23"
            width="28"
            height="10"
            rx="3"
            className="fill-emerald-500 dark:fill-emerald-400"
          />
        </svg>
      );
    case "hydrant":
      return (
        <svg
          width="52"
          height="58"
          viewBox="0 0 52 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="26"
            cy="52"
            rx="14"
            ry="3.5"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          <rect
            x="17"
            y="22"
            width="18"
            height="27"
            rx="4"
            className="fill-rose-500 dark:fill-rose-600"
          />
          <path
            d="M16 22 C16 14 36 14 36 22 Z"
            className="fill-rose-600 dark:fill-rose-500"
          />
          <rect
            x="23"
            y="10"
            width="6"
            height="5"
            rx="2"
            className="fill-rose-400 dark:fill-rose-400"
          />
          <rect
            x="11"
            y="28"
            width="6"
            height="7"
            rx="2"
            className="fill-rose-400 dark:fill-rose-500"
          />
          <rect
            x="35"
            y="28"
            width="6"
            height="7"
            rx="2"
            className="fill-rose-400 dark:fill-rose-500"
          />
          <circle
            cx="26"
            cy="32"
            r="4"
            className="fill-rose-200/80 dark:fill-rose-300/80"
          />
          <rect
            x="14"
            y="47"
            width="24"
            height="4"
            rx="2"
            className="fill-rose-700 dark:fill-rose-800"
          />
        </svg>
      );
    case "clouds":
    default:
      return (
        <svg
          width="74"
          height="46"
          viewBox="0 0 74 46"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 36 H56 C62 36 66 32 66 26.5 C66 21.5 62.2 17.5 57.2 17.2 C55.6 10.6 49.6 6 42.5 6 C35.5 6 29.6 10.5 27.9 17 C26.6 16.5 25.1 16.2 23.5 16.2 C16.6 16.2 11 21.4 11 27.8 C11 32.5 14 36 18 36 Z"
            className="fill-sky-100/90 stroke-sky-200/80 dark:fill-slate-800/85 dark:stroke-slate-700/80"
            strokeWidth="1.5"
          />
          <circle
            cx="54"
            cy="10"
            r="2.2"
            className="fill-amber-300/0 dark:fill-amber-300/80"
          />
          <circle
            cx="14"
            cy="12"
            r="1.6"
            className="fill-sky-300/0 dark:fill-sky-300/75"
          />
        </svg>
      );
  }
}
