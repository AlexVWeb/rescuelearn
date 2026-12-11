"use client";

import React from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { cn } from "@/lib/utils";
import { ProgressionIcon } from "@/components/progression/ProgressionIcon";
import { SceneryIllustration } from "./SceneryIllustrations";
import type {
  SceneryPropLayout,
  SectorBannerLayout,
  SectorTheme,
} from "./types";

const SECTOR_THEME_STYLES: Record<
  SectorTheme,
  {
    banner: string;
    badge: string;
    divider: string;
    orb: string;
  }
> = {
  sky: {
    banner:
      "border-sky-200 bg-white text-sky-950 shadow-sm dark:border-sky-800/70 dark:bg-slate-900 dark:text-sky-100",
    badge: "bg-sky-100 text-sky-700 dark:bg-sky-950/90 dark:text-sky-300",
    divider: "via-sky-200/90 dark:via-sky-800/60",
    orb: "bg-sky-300/20 dark:bg-sky-500/10",
  },
  amber: {
    banner:
      "border-amber-200 bg-white text-amber-950 shadow-sm dark:border-amber-800/70 dark:bg-slate-900 dark:text-amber-100",
    badge:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300",
    divider: "via-amber-200/90 dark:via-amber-800/60",
    orb: "bg-amber-300/20 dark:bg-amber-500/10",
  },
  emerald: {
    banner:
      "border-emerald-200 bg-white text-emerald-950 shadow-sm dark:border-emerald-800/70 dark:bg-slate-900 dark:text-emerald-100",
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300",
    divider: "via-emerald-200/90 dark:via-emerald-800/60",
    orb: "bg-emerald-300/20 dark:bg-emerald-500/10",
  },
  indigo: {
    banner:
      "border-indigo-200 bg-white text-indigo-950 shadow-sm dark:border-indigo-800/70 dark:bg-slate-900 dark:text-indigo-100",
    badge:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/90 dark:text-indigo-300",
    divider: "via-indigo-200/90 dark:via-indigo-800/60",
    orb: "bg-indigo-300/20 dark:bg-indigo-500/10",
  },
  rose: {
    banner:
      "border-rose-200 bg-white text-rose-950 shadow-sm dark:border-rose-800/70 dark:bg-slate-900 dark:text-rose-100",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-950/90 dark:text-rose-300",
    divider: "via-rose-200/90 dark:via-rose-800/60",
    orb: "bg-rose-300/20 dark:bg-rose-500/10",
  },
  cyan: {
    banner:
      "border-cyan-200 bg-white text-cyan-950 shadow-sm dark:border-cyan-800/70 dark:bg-slate-900 dark:text-cyan-100",
    badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/90 dark:text-cyan-300",
    divider: "via-cyan-200/90 dark:via-cyan-800/60",
    orb: "bg-cyan-300/20 dark:bg-cyan-500/10",
  },
};

function ParallaxSceneryItem({
  prop,
  scrollYProgress,
  reducedMotion,
}: {
  prop: SceneryPropLayout;
  scrollYProgress: MotionValue<number>;
  reducedMotion: boolean;
}) {
  const yShift = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [0, 0] : [-prop.parallaxSpeed, prop.parallaxSpeed]
  );

  return (
    <motion.div
      style={{
        left: `${prop.xPercent}%`,
        top: `${prop.y}px`,
        y: yShift,
      }}
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 opacity-80 select-none sm:opacity-95"
      aria-hidden="true"
    >
      <div
        style={{
          transform: `${prop.flipX ? "scaleX(-1) " : ""}scale(${prop.scale})`,
        }}
        className="transition-transform duration-500"
      >
        <SceneryIllustration kind={prop.kind} />
      </div>
    </motion.div>
  );
}

interface PathSceneryProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  sectors: SectorBannerLayout[];
  scenery: SceneryPropLayout[];
  totalHeight: number;
  showScenery?: boolean;
}

export function PathScenery({
  containerRef,
  sectors,
  scenery,
  totalHeight,
  showScenery = true,
}: PathSceneryProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  return (
    <>
      {/* Lueurs radiales diffuses qui se fondent dans la page sans cadre ni bande */}
      {sectors.length > 0 && (
        <div
          className="pointer-events-none absolute inset-0 overflow-x-clip"
          aria-hidden="true"
        >
          {sectors.map((sector, idx) => {
            const nextY = sectors[idx + 1]?.y ?? totalHeight;
            const centerY = Math.round((sector.y + nextY) / 2);
            const styles = SECTOR_THEME_STYLES[sector.theme];

            return (
              <div
                key={`sector-orb-${sector.id}`}
                style={{ top: `${centerY}px` }}
                className={cn(
                  "absolute left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl sm:h-96 sm:w-[32rem]",
                  styles.orb
                )}
              />
            );
          })}
        </div>
      )}

      {/* Panneaux de secteurs administrés placés AU-DESSUS de la route (z-20) */}
      {sectors.map((sector) => {
        const styles = SECTOR_THEME_STYLES[sector.theme];
        const isSectorComplete =
          sector.totalCount > 0 && sector.completedCount === sector.totalCount;

        return (
          <div
            key={`sector-banner-${sector.id}`}
            style={{ top: `${sector.y}px` }}
            className="pointer-events-none absolute inset-x-0 z-20 flex -translate-y-1/2 items-center justify-center gap-3 px-2 sm:px-4"
          >
            <span
              aria-hidden="true"
              className={cn(
                "hidden h-px flex-1 bg-gradient-to-r from-transparent to-transparent sm:block",
                styles.divider
              )}
            />
            <div
              className={cn(
                "flex items-center gap-3 rounded-2xl border px-4 py-2",
                styles.banner
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                  styles.badge
                )}
              >
                <ProgressionIcon icon={sector.icon} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold tracking-tight sm:text-sm">
                  {sector.title}
                </p>
                {sector.subtitle && (
                  <p className="hidden truncate text-[11px] opacity-70 sm:block">
                    {sector.subtitle}
                  </p>
                )}
              </div>
              <span
                className={cn(
                  "ml-1 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                  isSectorComplete
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/90 dark:text-emerald-300"
                    : styles.badge
                )}
              >
                {sector.completedCount}/{sector.totalCount}
              </span>
            </div>
            <span
              aria-hidden="true"
              className={cn(
                "hidden h-px flex-1 bg-gradient-to-r from-transparent to-transparent sm:block",
                styles.divider
              )}
            />
          </div>
        );
      })}

      {/* Décors vectoriels en espace négatif avec parallaxe douce */}
      {showScenery && scenery.length > 0 && (
        <div
          className="pointer-events-none absolute inset-0 hidden overflow-x-clip md:block"
          aria-hidden="true"
        >
          {scenery.map((prop) => (
            <ParallaxSceneryItem
              key={prop.id}
              prop={prop}
              scrollYProgress={scrollYProgress}
              reducedMotion={reducedMotion}
            />
          ))}
        </div>
      )}
    </>
  );
}
