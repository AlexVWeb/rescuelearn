"use client";

import React from "react";
import type { SceneryKind } from "./types";

export function TeamSceneryIllustration({ kind }: { kind: SceneryKind }) {
  switch (kind) {
    case "oxygen":
      return (
        <svg
          width="54"
          height="64"
          viewBox="0 0 54 64"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="27"
            cy="58"
            rx="14"
            ry="3.5"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Manodétendeur & robinet */}
          <rect
            x="23.5"
            y="8"
            width="7"
            height="7"
            rx="2"
            className="fill-slate-500 dark:fill-slate-400"
          />
          <circle
            cx="35"
            cy="12"
            r="4"
            className="fill-white stroke-slate-500 dark:fill-slate-800 dark:stroke-slate-400"
            strokeWidth="1.5"
          />
          <path
            d="M35 12 L37 10.5"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="stroke-emerald-500"
          />
          {/* Corps bouteille blanche oxygène médical */}
          <path
            d="M17 24 C17 17.5 21 14.5 27 14.5 C33 14.5 37 17.5 37 24 V51 C37 53.8 34.8 56 32 56 H22 C19.2 56 17 53.8 17 51 V24 Z"
            className="fill-white stroke-slate-300 dark:fill-slate-100 dark:stroke-slate-400"
            strokeWidth="1.8"
          />
          {/* Bande bleue + étiquette O2 */}
          <rect
            x="17.8"
            y="29"
            width="18.4"
            height="12"
            className="fill-sky-500"
          />
          <text
            x="27"
            y="37.8"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="800"
            fill="#FFFFFF"
          >
            O₂
          </text>
        </svg>
      );
    case "bavu":
      return (
        <svg
          width="66"
          height="54"
          viewBox="0 0 66 54"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="33"
            cy="47"
            rx="24"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Ballon auto-remplisseur (BAVU) bleu */}
          <ellipse
            cx="36"
            cy="26"
            rx="15"
            ry="11"
            className="fill-sky-500 stroke-sky-600 dark:fill-sky-500 dark:stroke-sky-400"
            strokeWidth="1.6"
          />
          <path
            d="M27 21 C32 18.5 40 18.5 45 21"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Valve unidirectionnelle */}
          <rect
            x="17"
            y="22"
            width="6"
            height="8"
            rx="2"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-700"
            strokeWidth="1.2"
          />
          {/* Masque facial triangulaire */}
          <path
            d="M17 21 L8 15 C6.5 19 6.5 33 8 37 L17 31 V21 Z"
            className="fill-sky-100/90 stroke-blue-500 dark:fill-sky-900/80 dark:stroke-sky-400"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Ballon réserve O2 à l'arrière */}
          <path
            d="M51 24 H56 C59 24 61 27 61 31 C61 35 58 37 55 37 C52 37 50 35 50 32"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="stroke-amber-400"
          />
        </svg>
      );
    case "collar":
      return (
        <svg
          width="64"
          height="52"
          viewBox="0 0 64 52"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="32"
            cy="45"
            rx="22"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Collier cervical rigide */}
          <path
            d="M10 18 C16 14 24 13 32 13 C40 13 48 14 54 18 L51 37 C45 40 39 41 32 41 C25 41 19 40 13 37 L10 18 Z"
            className="fill-sky-500 stroke-sky-700/50 dark:fill-sky-600 dark:stroke-sky-400/60"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Mentonnière mousse blanche */}
          <path
            d="M20 14 C24 18.5 40 18.5 44 14"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {/* Ouverture trachéale centrale */}
          <ellipse
            cx="32"
            cy="29"
            rx="6.5"
            ry="5"
            className="fill-white stroke-sky-700/40 dark:fill-slate-900"
            strokeWidth="1.4"
          />
          {/* Sangles velcro latérales */}
          <rect
            x="14"
            y="25"
            width="6"
            height="6"
            rx="1.5"
            className="fill-slate-200 dark:fill-slate-300"
          />
          <rect
            x="44"
            y="25"
            width="6"
            height="6"
            rx="1.5"
            className="fill-slate-200 dark:fill-slate-300"
          />
        </svg>
      );
    case "splint":
      return (
        <svg
          width="66"
          height="50"
          viewBox="0 0 66 50"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="33"
            cy="43"
            rx="25"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Attelle à dépression orange */}
          <path
            d="M9 28 L53 14 C56 13 59 15 59.5 18 L60.5 23 C61 26 59 29 56 30 L14 40 C10.5 41 7.5 38.5 7 35 L6.5 32.5 C6 30.2 7.2 28.6 9 28 Z"
            className="fill-orange-500 stroke-orange-600 dark:fill-orange-600 dark:stroke-orange-500"
            strokeWidth="1.6"
          />
          {/* Sangles de maintien gris foncé */}
          <path
            d="M21 24.2 L24.5 37.5 M35 19.8 L38.5 34.2 M48 15.8 L51 31"
            strokeWidth="4"
            strokeLinecap="round"
            className="stroke-slate-700 dark:stroke-slate-900"
          />
          {/* Valve d'aspiration */}
          <circle cx="13" cy="34" r="2.6" className="fill-white" />
        </svg>
      );
    case "oximeter":
      return (
        <svg
          width="58"
          height="56"
          viewBox="0 0 58 56"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="29"
            cy="50"
            rx="18"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Boîtier oxymètre de pouls */}
          <rect
            x="11"
            y="12"
            width="36"
            height="34"
            rx="8"
            className="fill-slate-800 stroke-slate-600 dark:fill-slate-900 dark:stroke-slate-700"
            strokeWidth="2"
          />
          {/* Écran OLED */}
          <rect
            x="16"
            y="17"
            width="26"
            height="18"
            rx="3.5"
            className="fill-slate-950"
          />
          <text x="23" y="26.5" fontSize="8.5" fontWeight="800" fill="#38BDF8">
            98
          </text>
          <text x="33.5" y="25" fontSize="5.5" fontWeight="700" fill="#34D399">
            %
          </text>
          {/* Courbe pléthysmographique */}
          <path
            d="M18 32 H23 L25 28.5 L27.5 32.5 L30 29.5 L32 32 H40"
            stroke="#34D399"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Bouton power */}
          <circle cx="29" cy="40.5" r="2.6" className="fill-sky-400" />
        </svg>
      );
    case "psebag":
      return (
        <svg
          width="60"
          height="62"
          viewBox="0 0 60 62"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="30"
            cy="56"
            rx="20"
            ry="4"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Poignée supérieure */}
          <path
            d="M23 15 V11 C23 9.5 24.2 8.5 25.8 8.5 H34.2 C35.8 8.5 37 9.5 37 11 V15"
            strokeWidth="3.2"
            className="stroke-slate-700 dark:stroke-slate-400"
          />
          {/* Corps sac d'intervention rouge PSE */}
          <rect
            x="13"
            y="14"
            width="34"
            height="39"
            rx="8"
            className="fill-rose-600 stroke-rose-700 dark:fill-rose-600 dark:stroke-rose-500"
            strokeWidth="1.8"
          />
          {/* Poches latérales */}
          <rect
            x="9"
            y="26"
            width="5"
            height="18"
            rx="2.5"
            className="fill-rose-700"
          />
          <rect
            x="46"
            y="26"
            width="5"
            height="18"
            rx="2.5"
            className="fill-rose-700"
          />
          {/* Bandes réfléchissantes jaunes */}
          <rect
            x="13.8"
            y="41"
            width="32.4"
            height="4"
            className="fill-amber-300"
          />
          {/* Croix blanche */}
          <rect x="27.5" y="21" width="5" height="14" rx="1.4" fill="#FFFFFF" />
          <rect x="23" y="25.5" width="14" height="5" rx="1.4" fill="#FFFFFF" />
        </svg>
      );
    case "spineboard":
    default:
      return (
        <svg
          width="68"
          height="46"
          viewBox="0 0 68 46"
          fill="none"
          aria-hidden="true"
        >
          <ellipse
            cx="34"
            cy="40"
            rx="27"
            ry="3.8"
            className="fill-slate-300/45 dark:fill-slate-950/60"
          />
          {/* Plan dur jaune rigide */}
          <rect
            x="6"
            y="13"
            width="56"
            height="22"
            rx="7"
            className="fill-amber-400 stroke-amber-500 dark:fill-amber-500 dark:stroke-amber-400"
            strokeWidth="1.8"
          />
          {/* Poignées ajourées sur le pourtour */}
          <rect
            x="11"
            y="16"
            width="7"
            height="2.6"
            rx="1.3"
            className="fill-white/85 dark:fill-slate-900/70"
          />
          <rect
            x="50"
            y="16"
            width="7"
            height="2.6"
            rx="1.3"
            className="fill-white/85 dark:fill-slate-900/70"
          />
          <rect
            x="11"
            y="29.4"
            width="7"
            height="2.6"
            rx="1.3"
            className="fill-white/85 dark:fill-slate-900/70"
          />
          <rect
            x="50"
            y="29.4"
            width="7"
            height="2.6"
            rx="1.3"
            className="fill-white/85 dark:fill-slate-900/70"
          />
          {/* Cales-tête rouges (immobilisateur de tête) */}
          <rect
            x="14"
            y="19.5"
            width="8"
            height="9"
            rx="2"
            className="fill-rose-500"
          />
          {/* Sangles araignée */}
          <rect
            x="29"
            y="13"
            width="3.5"
            height="22"
            className="fill-slate-800/80"
          />
          <rect
            x="41"
            y="13"
            width="3.5"
            height="22"
            className="fill-slate-800/80"
          />
          <rect
            x="22"
            y="22.4"
            width="28"
            height="3.2"
            rx="1.5"
            className="fill-blue-600/85"
          />
        </svg>
      );
  }
}
