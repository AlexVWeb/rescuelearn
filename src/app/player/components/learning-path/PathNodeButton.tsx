"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Check,
  Flag,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ProgressionIcon } from "@/components/progression/ProgressionIcon";
import type { LevelNode, PathNodeLayout } from "./types";

interface PathNodeButtonProps {
  layout: PathNodeLayout;
  isSelected: boolean;
  isJustCompleted: boolean;
  nextLevel?: string | null;
  buttonRef?: (el: HTMLButtonElement | null) => void;
  onSelect: (node: LevelNode) => void;
  onLaunch: (node: LevelNode) => void;
  onClosePopover: () => void;
  onLockedAttempt: (node: LevelNode) => void;
}

export function PathNodeButton({
  layout,
  isSelected,
  isJustCompleted,
  nextLevel,
  buttonRef,
  onSelect,
  onLaunch,
  onClosePopover,
  onLockedAttempt,
}: PathNodeButtonProps) {
  const { node, xPercent, y, isBoss, isMilestone, labelSide, popoverSide } =
    layout;
  const reducedMotion = Boolean(useReducedMotion());
  const [shakeCount, setShakeCount] = useState(0);

  const isLocked = node.status === "locked";
  const isCurrent = node.status === "current";
  const isCompleted = node.status === "completed";

  const BaseIcon = isBoss
    ? Trophy
    : isMilestone
      ? Flag
      : node.type === "quiz"
        ? HelpCircle
        : node.type === "snv"
          ? Activity
          : BookOpen;

  const handlePrimaryClick = () => {
    if (isLocked) {
      setShakeCount((c) => c + 1);
      onLockedAttempt(node);
      return;
    }
    onSelect(node);
  };

  const buttonSizeClass = isBoss
    ? "h-[88px] w-[88px] sm:h-[98px] sm:w-[98px]"
    : "h-[74px] w-[74px] sm:h-[84px] sm:w-[84px]";

  // Place le libellé sur le côté libre de la route (3h ou 9h), ou sous le nœud final (pas de route dessous)
  const labelPositionClass =
    labelSide === "left"
      ? "right-[calc(100%+12px)] top-1/2 -translate-y-1/2 text-right sm:right-[calc(100%+18px)]"
      : labelSide === "right"
        ? "left-[calc(100%+12px)] top-1/2 -translate-y-1/2 text-left sm:left-[calc(100%+18px)]"
        : "top-[calc(100%+12px)] left-1/2 -translate-x-1/2 text-center";

  // Détermine le placement du popover sans jamais déborder sur mobile ni desktop
  const popoverPositionClass =
    popoverSide === "left"
      ? "right-0 top-[calc(100%+12px)] sm:right-[calc(100%+20px)] sm:top-1/2 sm:-translate-y-1/2"
      : popoverSide === "right"
        ? "left-0 top-[calc(100%+12px)] sm:left-[calc(100%+20px)] sm:top-1/2 sm:-translate-y-1/2"
        : "left-1/2 top-[calc(100%+12px)] -translate-x-1/2";

  return (
    <div
      style={{
        left: `${xPercent}%`,
        top: `${y}px`,
      }}
      className={cn(
        "absolute -translate-x-1/2 -translate-y-1/2",
        isSelected ? "z-40" : isCurrent ? "z-30" : "z-20"
      )}
    >
      <div className="relative flex items-center justify-center">
        {/* Badge flottant "Jouer !" ou "Débloque ..." au-dessus du médaillon */}
        {isCurrent && (
          <motion.div
            animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute -top-9 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-white bg-amber-500 px-3 py-1 text-[11px] font-extrabold whitespace-nowrap text-white shadow-md dark:border-slate-900 dark:bg-amber-400 dark:text-slate-950"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{isBoss ? "Épreuve finale" : "Jouer !"}</span>
          </motion.div>
        )}

        {isBoss && !isCurrent && (
          <div className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-amber-800 shadow-xs dark:border-amber-700/80 dark:bg-amber-950/90 dark:text-amber-300">
            {nextLevel ? `Débloque ${nextLevel}` : "Épreuve finale"}
          </div>
        )}

        {/* Ondes radar sur l'étape courante */}
        {isCurrent && !reducedMotion && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 1.48], opacity: [0.55, 0] }}
              transition={{
                duration: 2.1,
                repeat: Infinity,
                ease: "easeOut",
              }}
              className="pointer-events-none absolute inset-0 rounded-full border-[3px] border-amber-400 dark:border-amber-400/80"
            />
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 1.72], opacity: [0.35, 0] }}
              transition={{
                duration: 2.1,
                delay: 0.7,
                repeat: Infinity,
                ease: "easeOut",
              }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-blue-400/80 dark:border-sky-400/60"
            />
          </>
        )}

        {/* Anneau extérieur décoratif pour le nœud Boss ou fraîchement validé */}
        {(isBoss || isJustCompleted) && !isLocked && (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -inset-2 rounded-full border-2 border-dashed",
              isBoss
                ? "border-amber-400/75 dark:border-amber-400/60"
                : "border-emerald-400/80"
            )}
          />
        )}

        {/* Médaillon 3D cliquable */}
        <motion.button
          ref={buttonRef}
          type="button"
          key={shakeCount > 0 ? `shake-${shakeCount}` : "idle"}
          onClick={handlePrimaryClick}
          animate={
            shakeCount > 0 && !reducedMotion
              ? { x: [0, -7, 7, -5, 5, -2, 0] }
              : isJustCompleted && !reducedMotion
                ? { scale: [1, 1.18, 1] }
                : undefined
          }
          whileHover={
            isLocked || reducedMotion ? undefined : { scale: 1.06, y: -2 }
          }
          whileTap={
            isLocked || reducedMotion ? undefined : { scale: 0.96, y: 4 }
          }
          transition={{ duration: 0.35 }}
          aria-label={`${node.title} - ${
            isCompleted
              ? "Terminée"
              : isCurrent
                ? "Étape en cours"
                : "Verrouillée"
          }`}
          aria-expanded={!isLocked ? isSelected : undefined}
          aria-haspopup={!isLocked ? "dialog" : undefined}
          className={cn(
            "relative flex items-center justify-center rounded-full border-b-[9px] text-white shadow-lg transition-shadow focus-visible:ring-4 focus-visible:ring-blue-500/60 focus-visible:outline-none active:translate-y-[5px] active:border-b-[4px]",
            buttonSizeClass,
            isLocked
              ? "cursor-not-allowed border-slate-300 bg-slate-200 text-slate-400 shadow-none active:translate-y-0 active:border-b-[9px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500"
              : isBoss
                ? "border-amber-600 bg-gradient-to-b from-yellow-400 via-amber-400 to-orange-500 shadow-amber-300/60 dark:border-amber-800 dark:from-amber-400 dark:via-amber-500 dark:to-orange-600 dark:shadow-amber-950/70"
                : `bg-gradient-to-b ${node.themeColor}`,
            isSelected &&
              !isLocked &&
              "ring-4 ring-blue-500/70 ring-offset-2 ring-offset-white dark:ring-sky-400/80 dark:ring-offset-slate-950"
          )}
        >
          {/* Reflet brillant supérieur façon jeton de jeu */}
          {!isLocked && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-1/2 h-3.5 w-10 -translate-x-1/2 rounded-full bg-white/30 blur-[1px]"
            />
          )}

          {isLocked ? (
            <Lock className="h-7 w-7 sm:h-8 sm:w-8" />
          ) : node.icon ? (
            <ProgressionIcon
              icon={node.icon}
              className="h-9 w-9 stroke-[2.3] sm:h-10 sm:w-10"
            />
          ) : isCompleted ? (
            isBoss ? (
              <Trophy className="h-9 w-9 stroke-[2.5] sm:h-10 sm:w-10" />
            ) : (
              <Check className="h-9 w-9 stroke-[4] sm:h-10 sm:w-10" />
            )
          ) : (
            <BaseIcon className="h-9 w-9 stroke-[2.5] sm:h-10 sm:w-10" />
          )}

          {/* Pastille de validation (coche si icône perso, étoile sinon) */}
          {isCompleted && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-sm dark:border-slate-900",
                node.icon
                  ? "bg-emerald-500 text-white"
                  : "bg-amber-400 text-amber-950"
              )}
            >
              {node.icon ? (
                <Check className="h-3.5 w-3.5 stroke-[3.5]" />
              ) : (
                <Star className="h-3.5 w-3.5 fill-current" />
              )}
            </span>
          )}
        </motion.button>

        {/* Libellé placé à côté du médaillon (hors de la route) */}
        {!isSelected && (
          <button
            type="button"
            onClick={handlePrimaryClick}
            className={cn(
              "group absolute z-20 w-max max-w-[136px] rounded-2xl px-2.5 py-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none sm:max-w-[215px]",
              labelPositionClass,
              isLocked
                ? "cursor-not-allowed text-slate-400 dark:text-slate-500"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/70"
            )}
          >
            <span
              className={cn(
                "block text-xs leading-snug font-extrabold sm:text-sm",
                isCurrent
                  ? "text-slate-950 dark:text-white"
                  : isCompleted
                    ? "text-slate-800 dark:text-slate-100"
                    : "text-slate-500 dark:text-slate-400"
              )}
            >
              {node.title}
            </span>
            <span
              className={cn(
                "mt-0.5 hidden items-center gap-1.5 text-[11px] font-semibold sm:inline-flex",
                labelSide === "left"
                  ? "justify-end"
                  : labelSide === "bottom"
                    ? "justify-center"
                    : "justify-start",
                isCurrent
                  ? "text-amber-600 dark:text-amber-400"
                  : isCompleted
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400 dark:text-slate-500"
              )}
            >
              <span>{node.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>+{node.xpReward} XP</span>
            </span>
          </button>
        )}

        {/* Bulle interactive (Popover) au clic sur une étape débloquée */}
        <AnimatePresence>
          {isSelected && !isLocked && (
            <motion.div
              role="dialog"
              aria-label={`Détails de l'étape ${node.title}`}
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.92, y: 8 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.94, y: 6 }
              }
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className={cn(
                "absolute z-50 w-[264px] rounded-3xl border-2 bg-white p-4 text-left shadow-xl sm:w-[292px] dark:bg-slate-900",
                isCurrent
                  ? "border-amber-400 shadow-amber-200/50 dark:border-amber-500/80 dark:shadow-slate-950/70"
                  : "border-emerald-300 shadow-emerald-100/50 dark:border-emerald-700/80 dark:shadow-slate-950/70",
                popoverPositionClass
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                      isCompleted
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300"
                    )}
                  >
                    {node.subtitle}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-yellow-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                    +{node.xpReward} XP
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onClosePopover}
                  aria-label="Fermer l'aperçu de l'étape"
                  className="rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h3 className="mt-2 text-base font-extrabold text-slate-900 dark:text-slate-100">
                {node.title}
              </h3>

              {node.description && (
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {node.description}
                </p>
              )}

              <button
                type="button"
                onClick={() => onLaunch(node)}
                className={cn(
                  "mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-all active:translate-y-0.5 active:border-b-0",
                  isCompleted
                    ? "border-emerald-700 bg-emerald-600 hover:bg-emerald-500 dark:border-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    : "border-blue-800 bg-blue-600 hover:bg-blue-500 dark:border-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500"
                )}
              >
                {isCompleted ? (
                  <>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Rejouer cette étape</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Commencer l'étape</span>
                  </>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
