"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Compass, MapPin, Sparkles } from "lucide-react";
import {
  computeLearningPathLayout,
  PATH_VIEWBOX_WIDTH,
} from "./learning-path/path-geometry";
import { PathScenery } from "./learning-path/PathScenery";
import { PathNodeButton } from "./learning-path/PathNodeButton";
import { RescuyRoadVehicle } from "./learning-path/RescuyRoadVehicle";
import { triggerPathConfetti } from "./learning-path/celebration";
import { ROAD_STYLE_PALETTES } from "./learning-path/road-styles";
import type { LevelNode, RoadStyle, VehicleStyle } from "./learning-path/types";

export type { LevelNode };

interface LearningPathProps {
  levels: LevelNode[];
  levelName?: string;
  nextLevel?: string | null;
  roadStyle?: RoadStyle;
  showScenery?: boolean;
  showVehicle?: boolean;
  vehicleStyle?: VehicleStyle;
  celebratedNodeId?: string | null;
  onNodeSelect?: (node: LevelNode) => void;
  onLevelClick: (node: LevelNode) => void;
}

export function LearningPath({
  levels,
  levelName,
  nextLevel,
  roadStyle = "asphalt",
  showScenery = true,
  showVehicle = true,
  vehicleStyle = "rescuer",
  celebratedNodeId = null,
  onNodeSelect,
  onLevelClick,
}: LearningPathProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const gradientId = useId();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const currentNodeButtonRef = useRef<HTMLButtonElement | null>(null);
  const hasAutoScrolledRef = useRef(false);
  const hasCelebratedRef = useRef<string | null>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showJumpButton, setShowJumpButton] = useState(false);

  const layout = useMemo(() => computeLearningPathLayout(levels), [levels]);
  const completedCount = useMemo(
    () => levels.filter((level) => level.status === "completed").length,
    [levels]
  );

  const scrollToCurrentNode = useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      const target = currentNodeButtonRef.current;
      if (!target || typeof target.scrollIntoView !== "function") return;
      target.scrollIntoView({
        behavior: reducedMotion ? "auto" : behavior,
        block: "center",
      });
    },
    [reducedMotion]
  );

  // Défilement initial doux vers l'étape courante si le joueur a déjà avancé
  useEffect(() => {
    if (hasAutoScrolledRef.current) return;
    if (layout.currentNodeIndex >= 2 && currentNodeButtonRef.current) {
      hasAutoScrolledRef.current = true;
      const timer = window.setTimeout(() => {
        scrollToCurrentNode("smooth");
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [layout.currentNodeIndex, scrollToCurrentNode]);

  // Célébration au retour d'une étape fraîchement réussie
  useEffect(() => {
    if (!celebratedNodeId || hasCelebratedRef.current === celebratedNodeId) {
      return;
    }
    const exists = levels.some((n) => n.id === celebratedNodeId);
    if (!exists) return;

    hasCelebratedRef.current = celebratedNodeId;
    triggerPathConfetti(reducedMotion);
  }, [celebratedNodeId, levels, reducedMotion]);

  // Ferme la bulle d'aperçu au clavier (Échap) ou au clic hors de la zone
  useEffect(() => {
    if (!selectedNodeId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedNodeId(null);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-learning-node-root='true']")) return;
      setSelectedNodeId(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [selectedNodeId]);

  // Observe si le nœud courant sort de l'écran pour afficher le bouton "Mon étape"
  useEffect(() => {
    const target = currentNodeButtonRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setShowJumpButton(!entry.isIntersecting);
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [layout.currentNodeIndex, levels.length]);

  const activeSegment = useMemo(
    () => layout.segments.find((segment) => segment.state === "active") ?? null,
    [layout.segments]
  );

  const handleSelectNode = useCallback(
    (node: LevelNode) => {
      onNodeSelect?.(node);
      setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
    },
    [onNodeSelect]
  );

  const handleLaunchNode = useCallback(
    (node: LevelNode) => {
      setSelectedNodeId(null);
      onLevelClick(node);
    },
    [onLevelClick]
  );

  const handleLockedAttempt = useCallback(
    (node: LevelNode) => {
      setSelectedNodeId(null);
      onLevelClick(node);
    },
    [onLevelClick]
  );

  const progressGradId = `road-progress-${gradientId.replace(/:/g, "")}`;
  const roadPalette =
    ROAD_STYLE_PALETTES[roadStyle] ?? ROAD_STYLE_PALETTES.asphalt;

  return (
    <section
      className="space-y-5 lg:col-span-6"
      aria-labelledby="learning-path-title"
    >
      {/* En-tête du parcours */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="learning-path-title"
              className="text-lg font-black tracking-tight text-slate-900 sm:text-xl dark:text-slate-100"
            >
              Chemin de Secourisme
            </h2>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {completedCount} sur {levels.length} étape
              {levels.length > 1 ? "s" : ""} validée
              {completedCount > 1 ? "s" : ""}
              {levelName ? ` · Filière ${levelName}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {layout.nodes.length > 1 && (
            <button
              type="button"
              onClick={() => scrollToCurrentNode("smooth")}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-600 dark:hover:text-blue-300"
            >
              <MapPin
                className="h-3.5 w-3.5 text-amber-500"
                aria-hidden="true"
              />
              <span>Mon étape</span>
            </button>
          )}
        </div>
      </div>

      {/* Parcours sinueux intégré directement à la page (sans cadre séparé) */}
      <div
        ref={stageRef}
        style={{ height: `${layout.totalHeight}px` }}
        className="relative mx-auto w-full max-w-[820px]"
      >
        {/* Décors de secteurs & illustrations en parallaxe légère */}
        <PathScenery
          containerRef={stageRef}
          sectors={layout.sectors}
          scenery={layout.scenery}
          totalHeight={layout.totalHeight}
          showScenery={showScenery}
        />

        {/* Route SVG sinueuse en courbes de Bézier */}
        {layout.fullPathD && (
          <svg
            viewBox={`0 0 ${PATH_VIEWBOX_WIDTH} ${layout.totalHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={progressGradId}
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor={roadPalette.gradStart} />
                <stop offset="65%" stopColor={roadPalette.gradMid} />
                <stop offset="100%" stopColor={roadPalette.gradEnd} />
              </linearGradient>
            </defs>

            {/* Bordure extérieure / trottoir de la route */}
            <path
              d={layout.fullPathD}
              fill="none"
              strokeWidth={roadPalette.outerWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className={roadPalette.outerClass}
            />

            {/* Chaussée principale */}
            <path
              d={layout.fullPathD}
              fill="none"
              strokeWidth={roadPalette.innerWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className={roadPalette.innerClass}
            />

            {/* Marquage central en pointillés */}
            {roadPalette.showDash && (
              <path
                d={layout.fullPathD}
                fill="none"
                strokeWidth={roadPalette.dashWidth}
                strokeLinecap="round"
                strokeDasharray={roadPalette.dashArray}
                vectorEffect="non-scaling-stroke"
                className={roadPalette.dashClass}
              />
            )}

            {/* Tracé illuminé de la progression validée */}
            {layout.completedPathD && (
              <>
                <motion.path
                  d={layout.completedPathD}
                  fill="none"
                  stroke={`url(#${progressGradId})`}
                  strokeWidth={roadPalette.progressWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  initial={
                    reducedMotion ? { pathLength: 1 } : { pathLength: 0 }
                  }
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
                {roadPalette.showDash && (
                  <path
                    d={layout.completedPathD}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.55)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeDasharray="6 14"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </>
            )}

            {/* Flux lumineux animé sur le tronçon menant à l'étape active */}
            {activeSegment && !reducedMotion && (
              <motion.path
                d={activeSegment.d}
                fill="none"
                stroke="#FDE68A"
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray="6 22"
                vectorEffect="non-scaling-stroke"
                animate={{ strokeDashoffset: [28, 0] }}
                transition={{
                  duration: 1.3,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />
            )}
          </svg>
        )}

        {/* Compagnon Rescuy (bonhomme secouriste ou ambulance) sur la courbe */}
        {showVehicle && layout.vehicle && (
          <RescuyRoadVehicle
            pose={layout.vehicle}
            vehicleStyle={vehicleStyle}
            celebrating={Boolean(celebratedNodeId)}
          />
        )}

        {/* Étapes interactives positionnées sur la courbe */}
        {layout.nodes.map((nodeLayout) => {
          const isTargetCurrent = nodeLayout.index === layout.currentNodeIndex;
          return (
            <div key={nodeLayout.node.id} data-learning-node-root="true">
              <PathNodeButton
                layout={nodeLayout}
                isSelected={selectedNodeId === nodeLayout.node.id}
                isJustCompleted={celebratedNodeId === nodeLayout.node.id}
                nextLevel={nextLevel}
                buttonRef={
                  isTargetCurrent
                    ? (el) => {
                        currentNodeButtonRef.current = el;
                      }
                    : undefined
                }
                onSelect={handleSelectNode}
                onLaunch={handleLaunchNode}
                onClosePopover={() => setSelectedNodeId(null)}
                onLockedAttempt={handleLockedAttempt}
              />
            </div>
          );
        })}
      </div>

      {/* Bouton flottant de recentrage lorsque l'étape active sort du viewport */}
      <AnimatePresence>
        {showJumpButton && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            className="fixed right-5 bottom-6 z-40"
          >
            <button
              type="button"
              onClick={() => scrollToCurrentNode("smooth")}
              className="flex items-center gap-2 rounded-full border-b-4 border-blue-800 bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg transition-transform hover:bg-blue-500 active:translate-y-0.5 active:border-b-0 dark:border-blue-950 dark:bg-blue-600"
            >
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Revenir à mon étape</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
