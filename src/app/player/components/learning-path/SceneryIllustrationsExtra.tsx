"use client";

import React from "react";
import type { SceneryKind } from "./types";

export function ExtraSceneryIllustration({ kind }: { kind: SceneryKind }) {
  switch (kind) {
    case "triangle":
      return (
        <svg
          width="60"
          height="54"
          viewBox="0 0 60 54"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="30"
            cy="47"
            rx="21"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          <rect
            x="16"
            y="43"
            width="28"
            height="3.5"
            rx="1.75"
            className="fill-slate-600 dark:fill-slate-500"
          />
          <path
            d="M30 9 L50 43 H10 L30 9 Z"
            className="fill-rose-500 stroke-rose-600 dark:fill-rose-600 dark:stroke-rose-500"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M30 18 L42 38 H18 L30 18 Z"
            className="fill-white dark:fill-slate-900"
            strokeLinejoin="round"
          />
          <rect
            x="28.6"
            y="24"
            width="2.8"
            height="7.5"
            rx="1.4"
            className="fill-amber-500 dark:fill-amber-400"
          />
          <circle
            cx="30"
            cy="34.5"
            r="1.6"
            className="fill-amber-500 dark:fill-amber-400"
          />
        </svg>
      );
    case "beacon":
      return (
        <svg
          width="54"
          height="58"
          viewBox="0 0 54 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="27"
            cy="52"
            rx="16"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Halo lumineux */}
          <circle
            cx="27"
            cy="19"
            r="14"
            className="fill-amber-300/25 dark:fill-amber-400/20"
          />
          <rect
            x="14"
            y="38"
            width="26"
            height="12"
            rx="3.5"
            className="fill-slate-700 dark:fill-slate-800"
          />
          <rect
            x="17"
            y="42"
            width="20"
            height="3.2"
            rx="1.2"
            className="fill-amber-400"
          />
          <path
            d="M19 38 V22 C19 16.5 35 16.5 35 22 V38 H19 Z"
            className="fill-amber-500 stroke-amber-600 dark:fill-amber-400 dark:stroke-amber-500"
            strokeWidth="1.5"
          />
          <path
            d="M23 23 C23 20 26 19.5 27 19.5"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />
        </svg>
      );
    case "radio":
      return (
        <svg
          width="56"
          height="62"
          viewBox="0 0 56 62"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="28"
            cy="56"
            rx="16"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Borne d'appel d'urgence 112 */}
          <rect
            x="17"
            y="14"
            width="22"
            height="40"
            rx="6"
            className="fill-orange-500 stroke-orange-600 dark:fill-orange-600 dark:stroke-orange-500"
            strokeWidth="1.8"
          />
          <rect
            x="21"
            y="19"
            width="14"
            height="11"
            rx="2.5"
            className="fill-white dark:fill-slate-900"
          />
          <text
            x="28"
            y="27.2"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="800"
            className="fill-orange-600 dark:fill-orange-400"
          >
            112
          </text>
          <circle cx="28" cy="38" r="4" className="fill-white/95" />
          <circle cx="28" cy="38" r="2" className="fill-rose-500" />
          {/* Ondes d'appel */}
          <path
            d="M42 15 C46 18 46 24 42 27"
            strokeWidth="2"
            strokeLinecap="round"
            className="stroke-sky-400/80"
          />
          <path
            d="M46 12 C51.5 16.5 51.5 25.5 46 30"
            strokeWidth="2"
            strokeLinecap="round"
            className="stroke-sky-400/50"
          />
        </svg>
      );
    case "medkit":
      return (
        <svg
          width="62"
          height="54"
          viewBox="0 0 62 54"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="31"
            cy="47"
            rx="22"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Poignée */}
          <path
            d="M23 18 V14 C23 12 24.5 10.5 26.5 10.5 H35.5 C37.5 10.5 39 12 39 14 V18"
            strokeWidth="3"
            className="stroke-emerald-600 dark:stroke-emerald-400"
          />
          {/* Boîtier DAE / trousse verte */}
          <rect
            x="11"
            y="17"
            width="40"
            height="28"
            rx="6"
            className="fill-emerald-500 stroke-emerald-600 dark:fill-emerald-600 dark:stroke-emerald-500"
            strokeWidth="1.8"
          />
          {/* Cœur + éclair DAE */}
          <path
            d="M31 39 C31 39 21 33.2 21 27.2 C21 24.1 23.4 22 26.2 22 C28.1 22 29.9 23.1 31 24.8 C32.1 23.1 33.9 22 35.8 22 C38.6 22 41 24.1 41 27.2 C41 33.2 31 39 31 39 Z"
            fill="#FFFFFF"
          />
          <path
            d="M31.6 25 L28.2 30.8 H31 L30.2 35.5 L34 29.6 H31.2 L31.6 25 Z"
            className="fill-amber-400"
          />
        </svg>
      );
    case "stretcher":
      return (
        <svg
          width="68"
          height="48"
          viewBox="0 0 68 48"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="34"
            cy="42"
            rx="26"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Châssis croisé */}
          <path
            d="M18 27 L48 39 M50 27 L20 39"
            strokeWidth="2.6"
            strokeLinecap="round"
            className="stroke-slate-400 dark:stroke-slate-500"
          />
          {/* Roulettes */}
          <circle cx="19" cy="40" r="3" className="fill-slate-700" />
          <circle cx="49" cy="40" r="3" className="fill-slate-700" />
          {/* Poignées */}
          <rect
            x="6"
            y="22"
            width="56"
            height="4"
            rx="2"
            className="fill-slate-500 dark:fill-slate-400"
          />
          {/* Matelas orange secours */}
          <rect
            x="12"
            y="16"
            width="44"
            height="8.5"
            rx="4"
            className="fill-amber-500 dark:fill-amber-500/90"
          />
          {/* Oreiller / sangles */}
          <rect
            x="15"
            y="13.5"
            width="10"
            height="4.5"
            rx="2.2"
            className="fill-white dark:fill-slate-200"
          />
          <rect
            x="29"
            y="16"
            width="3.5"
            height="8.5"
            className="fill-slate-700/80"
          />
          <rect
            x="42"
            y="16"
            width="3.5"
            height="8.5"
            className="fill-slate-700/80"
          />
        </svg>
      );
    case "tent":
    default:
      return (
        <svg
          width="70"
          height="58"
          viewBox="0 0 70 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="35"
            cy="51"
            rx="27"
            ry="4.5"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Tente poste de secours */}
          <path
            d="M10 49 L14 26 H56 L60 49 H10 Z"
            className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700"
            strokeWidth="1.8"
          />
          <path
            d="M8 27 L35 10 L62 27 H8 Z"
            className="fill-blue-600 dark:fill-blue-500"
          />
          <rect
            x="27"
            y="34"
            width="16"
            height="15"
            rx="2.5"
            className="fill-sky-100 stroke-sky-300 dark:fill-slate-900 dark:stroke-sky-700"
            strokeWidth="1.5"
          />
          {/* Croix secours sur le toit */}
          <circle cx="35" cy="19.5" r="5" fill="#FFFFFF" />
          <rect
            x="33.8"
            y="16.2"
            width="2.4"
            height="6.6"
            rx="0.6"
            className="fill-rose-500"
          />
          <rect
            x="31.7"
            y="18.3"
            width="6.6"
            height="2.4"
            rx="0.6"
            className="fill-rose-500"
          />
        </svg>
      );
  }
}
