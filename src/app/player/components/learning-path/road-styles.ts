import type { RoadStyle } from "./types";

export interface RoadStylePalette {
  outerWidth: number;
  outerClass: string;
  innerWidth: number;
  innerClass: string;
  dashWidth: number;
  dashArray: string;
  dashClass: string;
  showDash: boolean;
  progressWidth: number;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
}

export const ROAD_STYLE_PALETTES: Record<RoadStyle, RoadStylePalette> = {
  asphalt: {
    outerWidth: 34,
    outerClass: "stroke-slate-200/90 dark:stroke-slate-800",
    innerWidth: 24,
    innerClass: "stroke-slate-100 dark:stroke-slate-900",
    dashWidth: 3,
    dashArray: "8 12",
    dashClass: "stroke-slate-300 dark:stroke-slate-700",
    showDash: true,
    progressWidth: 14,
    gradStart: "#10B981",
    gradMid: "#3B82F6",
    gradEnd: "#F59E0B",
  },
  trail: {
    outerWidth: 36,
    outerClass: "stroke-amber-200/80 dark:stroke-stone-800",
    innerWidth: 24,
    innerClass: "stroke-amber-50 dark:stroke-stone-900",
    dashWidth: 4,
    dashArray: "2 14",
    dashClass: "stroke-amber-300/90 dark:stroke-stone-700",
    showDash: true,
    progressWidth: 14,
    gradStart: "#059669",
    gradMid: "#10B981",
    gradEnd: "#D97706",
  },
  neon: {
    outerWidth: 32,
    outerClass: "stroke-slate-800/80 dark:stroke-sky-950/90",
    innerWidth: 22,
    innerClass: "stroke-slate-900 dark:stroke-slate-950",
    dashWidth: 3,
    dashArray: "12 12",
    dashClass: "stroke-sky-400/70 dark:stroke-sky-400/60",
    showDash: true,
    progressWidth: 12,
    gradStart: "#06B6D4",
    gradMid: "#3B82F6",
    gradEnd: "#A855F7",
  },
  minimal: {
    outerWidth: 16,
    outerClass: "stroke-slate-200/90 dark:stroke-slate-800",
    innerWidth: 10,
    innerClass: "stroke-slate-100 dark:stroke-slate-900",
    dashWidth: 0,
    dashArray: "",
    dashClass: "",
    showDash: false,
    progressWidth: 10,
    gradStart: "#10B981",
    gradMid: "#2563EB",
    gradEnd: "#F59E0B",
  },
};
