"use client";

import React from "react";
import type { SceneryKind } from "./types";

export function SoloSceneryIllustration({ kind }: { kind: SceneryKind }) {
  switch (kind) {
    case "tourniquet":
      return (
        <svg
          width="64"
          height="54"
          viewBox="0 0 64 54"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="32"
            cy="47"
            rx="22"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Boucle sangle noire du garrot tourniquet */}
          <rect
            x="10"
            y="22"
            width="44"
            height="16"
            rx="8"
            className="fill-slate-800 stroke-slate-600 dark:fill-slate-700 dark:stroke-slate-500"
            strokeWidth="2"
          />
          {/* Bande horaire blanche TIME */}
          <rect
            x="22"
            y="25.5"
            width="20"
            height="9"
            rx="2"
            className="fill-white dark:fill-slate-100"
          />
          <rect
            x="25"
            y="28.5"
            width="14"
            height="2.6"
            rx="1.2"
            className="fill-slate-400"
          />
          {/* Bâtonnet / treuil rouge de serrage */}
          <path
            d="M22 14 L44 21"
            strokeWidth="5"
            strokeLinecap="round"
            className="stroke-rose-500 dark:stroke-rose-400"
          />
          <circle
            cx="33"
            cy="18"
            r="3.2"
            className="fill-slate-900 dark:fill-slate-200"
          />
        </svg>
      );
    case "bandage":
      return (
        <svg
          width="62"
          height="56"
          viewBox="0 0 62 56"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="31"
            cy="49"
            rx="20"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Deux bandes croisées en X */}
          <g transform="rotate(-35 31 28)">
            <rect
              x="10"
              y="20"
              width="42"
              height="16"
              rx="8"
              className="fill-amber-200 stroke-amber-400 dark:fill-amber-800/80 dark:stroke-amber-600"
              strokeWidth="1.6"
            />
          </g>
          <g transform="rotate(35 31 28)">
            <rect
              x="10"
              y="20"
              width="42"
              height="16"
              rx="8"
              className="fill-amber-100 stroke-amber-400 dark:fill-amber-700/90 dark:stroke-amber-500"
              strokeWidth="1.6"
            />
            <rect
              x="24"
              y="22.5"
              width="14"
              height="11"
              rx="2.5"
              className="fill-white dark:fill-slate-100"
            />
          </g>
          {/* Petite croix rouge sur la compresse */}
          <rect
            x="29.8"
            y="24.2"
            width="2.4"
            height="7.6"
            rx="0.8"
            className="fill-rose-500"
          />
          <rect
            x="27.2"
            y="26.8"
            width="7.6"
            height="2.4"
            rx="0.8"
            className="fill-rose-500"
          />
        </svg>
      );
    case "burn":
      return (
        <svg
          width="58"
          height="60"
          viewBox="0 0 58 60"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="29"
            cy="54"
            rx="18"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Flamme stylisée */}
          <path
            d="M27 12 C27 12 39 22 39 34 C39 42 33 48 25.5 48 C18 48 13 42.5 13 35.5 C13 29 18 24 20 20 C20.5 23.5 22.5 25 22.5 25 C22.5 25 22 17 27 12 Z"
            className="fill-orange-500 dark:fill-orange-500/90"
          />
          <path
            d="M26 26 C26 26 32.5 31.5 32.5 37.5 C32.5 41.8 29.2 44.8 25.5 44.8 C21.8 44.8 19 41.8 19 38 C19 34.5 22.5 31 26 26 Z"
            className="fill-amber-300"
          />
          {/* Gouttes d'eau tempérée (refroidissement) */}
          <path
            d="M44 10 C44 10 50 17.5 50 21 C50 24.3 47.3 27 44 27 C40.7 27 38 24.3 38 21 C38 17.5 44 10 44 10 Z"
            className="fill-sky-400 dark:fill-sky-400"
          />
          <path
            d="M47 32 C47 32 51 37 51 39.4 C51 41.6 49.2 43.4 47 43.4 C44.8 43.4 43 41.6 43 39.4 C43 37 47 32 47 32 Z"
            className="fill-sky-300 dark:fill-sky-300"
          />
        </svg>
      );
    case "cpr":
      return (
        <svg
          width="62"
          height="58"
          viewBox="0 0 62 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="31"
            cy="52"
            rx="21"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Ondes rythmiques RCP */}
          <circle
            cx="31"
            cy="30"
            r="22"
            className="fill-rose-100/70 stroke-rose-200 dark:fill-rose-950/50 dark:stroke-rose-800/70"
            strokeWidth="1.8"
          />
          {/* Cœur */}
          <path
            d="M31 44 C31 44 16 35.5 16 25.5 C16 20.8 19.6 17.5 24 17.5 C26.9 17.5 29.4 19.2 31 21.6 C32.6 19.2 35.1 17.5 38 17.5 C42.4 17.5 46 20.8 46 25.5 C46 35.5 31 44 31 44 Z"
            className="fill-rose-500 dark:fill-rose-500"
          />
          {/* Tracé ECG blanc */}
          <path
            d="M19 30 H24.5 L27 24.5 L30.5 35.5 L33.5 27.5 L35.5 30 H43"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Flèches de compression */}
          <path
            d="M31 6 V13 M28 10.5 L31 13.5 L34 10.5"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-blue-600 dark:stroke-sky-400"
          />
        </svg>
      );
    case "pls":
      return (
        <svg
          width="68"
          height="50"
          viewBox="0 0 68 50"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="34"
            cy="43"
            rx="27"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Tapis de sol bleu doux */}
          <rect
            x="6"
            y="36"
            width="56"
            height="5"
            rx="2.5"
            className="fill-sky-200 dark:fill-sky-900/70"
          />
          {/* Silhouette stylisée en PLS (tête sur main, jambe fléchie stabilisatrice) */}
          <circle
            cx="17"
            cy="27"
            r="6"
            className="fill-blue-600 dark:fill-blue-400"
          />
          <path
            d="M23 30 H41 C43 30 45 27 48 25 L54 34"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-blue-500 dark:stroke-blue-400"
          />
          <path
            d="M39 32 L58 33"
            strokeWidth="5"
            strokeLinecap="round"
            className="stroke-blue-700/80 dark:stroke-blue-500/80"
          />
          {/* Flèche courbe de basculement latéral */}
          <path
            d="M24 14 C31 8 42 9 46 16"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="stroke-emerald-500 dark:stroke-emerald-400"
          />
          <path
            d="M42.5 16 L46.5 16.5 L46.5 12.2"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-emerald-500 dark:stroke-emerald-400"
          />
        </svg>
      );
    case "choking":
      return (
        <svg
          width="58"
          height="58"
          viewBox="0 0 58 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="29"
            cy="52"
            rx="18"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Voies aériennes / poumons stylisés */}
          <circle
            cx="29"
            cy="28"
            r="21"
            className="fill-sky-50 stroke-sky-200 dark:fill-slate-800 dark:stroke-slate-700"
            strokeWidth="1.8"
          />
          <path
            d="M29 12 V26"
            strokeWidth="4"
            strokeLinecap="round"
            className="stroke-sky-500 dark:stroke-sky-400"
          />
          <path
            d="M29 25 C24 25 17 29 17 36 C17 40 20 42 23 42 C26 42 27.5 39 27.5 35 V26"
            className="fill-sky-300/85 dark:fill-sky-600/80"
          />
          <path
            d="M29 25 C34 25 41 29 41 36 C41 40 38 42 35 42 C32 42 30.5 39 30.5 35 V26"
            className="fill-sky-300/85 dark:fill-sky-600/80"
          />
          {/* Corps étranger / alerte obstruction */}
          <circle cx="29" cy="20" r="4.2" className="fill-amber-500" />
          <path
            d="M29 18 V20.5"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="29" cy="22.3" r="0.8" fill="#FFFFFF" />
        </svg>
      );
    case "blanket":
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
            rx="21"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Face or de la couverture de survie */}
          <rect
            x="11"
            y="12"
            width="40"
            height="32"
            rx="5"
            className="fill-amber-400 stroke-amber-500 dark:fill-amber-500 dark:stroke-amber-400"
            strokeWidth="1.8"
          />
          {/* Coin replié face argent */}
          <path
            d="M35 12 H46 C48.8 12 51 14.2 51 17 V28 L35 12 Z"
            className="fill-slate-200 dark:fill-slate-300"
          />
          <path
            d="M35 12 V23 C35 25.8 37.2 28 40 28 H51 L35 12 Z"
            className="fill-slate-300 dark:fill-slate-400"
          />
          {/* Reflet brillant */}
          <path
            d="M17 20 L25 36 M22 18 L30 34"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />
        </svg>
      );
    case "gloves":
    default:
      return (
        <svg
          width="60"
          height="58"
          viewBox="0 0 60 58"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="30"
            cy="52"
            rx="19"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Gant arrière (bleu clair nitrile) */}
          <path
            d="M27 24 V12 C27 10.5 29.5 10.5 29.5 12 V22 H31 V10.5 C31 9 33.5 9 33.5 10.5 V22 H35 V12 C35 10.5 37.5 10.5 37.5 12 V24 H39 V16 C39 14.5 41.5 14.5 41.5 16 V34 C41.5 40 37 44 31 44 H27 V24 Z"
            className="fill-sky-300 dark:fill-sky-700"
          />
          {/* Gant avant (bleu nitrile vif) */}
          <path
            d="M16 30 L12 24 C11 22.6 13 21 14.5 22.3 L18 26 V15 C18 13.5 20.5 13.5 20.5 15 V25 H22 V13 C22 11.5 24.5 11.5 24.5 13 V25 H26 V14.5 C26 13 28.5 13 28.5 14.5 V26 H30 V18 C30 16.5 32.5 16.5 32.5 18 V35 C32.5 42 28 47 22 47 C17.5 47 16 43 16 37 V30 Z"
            className="fill-blue-500 stroke-blue-600 dark:fill-sky-500 dark:stroke-sky-400"
            strokeWidth="1.4"
          />
          {/* Manchette */}
          <rect
            x="16.5"
            y="43.5"
            width="14.5"
            height="3.5"
            rx="1.75"
            className="fill-blue-700 dark:fill-sky-300"
          />
        </svg>
      );
  }
}
