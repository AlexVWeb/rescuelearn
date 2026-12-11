"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import {
  PlayerStatsBanner,
  type LevelProgress,
} from "../components/PlayerStatsBanner";
import { PlayerOnboarding } from "../components/PlayerOnboarding";
import { LearningPath, type LevelNode } from "../components/LearningPath";
import type {
  RoadStyle,
  VehicleStyle,
} from "../components/learning-path/types";
import { consumeJustCompletedNode } from "../components/learning-path/celebration";
import { getPlayerProgressionPathAction } from "@/app/actions/progression-player-actions";
import { useRouter } from "next/navigation";
import { usePlayerSound } from "../hooks/usePlayerSound";
import { usePlayerOnboarding } from "../hooks/usePlayerOnboarding";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProgresserPage() {
  const router = useRouter();
  const { soundEnabled, toggleSound, playSound } = usePlayerSound();

  // Game States
  const [streak, setStreak] = useState(0);
  const [xp, setXp] = useState(0);
  const [hearts, setHearts] = useState(0);
  const [nextHeartAt, setNextHeartAt] = useState<string | null>(null);
  const [levels, setLevels] = useState<LevelNode[]>([]);
  const [roadStyle, setRoadStyle] = useState<RoadStyle>("asphalt");
  const [showScenery, setShowScenery] = useState(true);
  const [showVehicle, setShowVehicle] = useState(true);
  const [vehicleStyle, setVehicleStyle] = useState<VehicleStyle>("rescuer");
  const [levelProgress, setLevelProgress] = useState<LevelProgress | null>(
    null
  );
  const [celebratedNodeId, setCelebratedNodeId] = useState<string | null>(null);

  const loadPath = async () => {
    const pathRes = await getPlayerProgressionPathAction();
    if (pathRes.success && pathRes.data) {
      // Convert node structure to match visual component props
      const mappedNodes: LevelNode[] = pathRes.data.nodes.map((node) => ({
        id: node.id,
        title: node.title,
        subtitle: node.subtitle,
        description: node.description,
        type: "quiz" as const, // Default fallback type for LearningPath icons
        status: node.status,
        xpReward: node.xpReward,
        themeColor: node.themeColor,
        icon: node.icon,
        sceneryKind: node.sceneryKind,
        sector: node.sector,
      }));
      setLevels(mappedNodes);
      setRoadStyle(pathRes.data.roadStyle);
      setShowScenery(pathRes.data.showScenery);
      setShowVehicle(pathRes.data.showVehicle);
      setVehicleStyle(pathRes.data.vehicleStyle);
      setLevelProgress({
        level: pathRes.data.level,
        nextLevel: pathRes.data.nextLevel,
        completedNodes: mappedNodes.filter((n) => n.status === "completed")
          .length,
        totalNodes: mappedNodes.length,
      });
      setXp(pathRes.data.stats.xp);
      setHearts(pathRes.data.stats.hearts);
      setNextHeartAt(pathRes.data.stats.nextHeartAt);
      setStreak(pathRes.data.stats.streak);

      const justCompleted = consumeJustCompletedNode();
      if (
        justCompleted &&
        mappedNodes.some(
          (n) => n.id === justCompleted && n.status === "completed"
        )
      ) {
        setCelebratedNodeId(justCompleted);
        playSound("success");
      }
    }
  };

  const onboarding = usePlayerOnboarding({
    onCompleted: loadPath,
    onFinishSuccess: () => playSound("success"),
  });

  if (onboarding.loadingOnboarding) return null;

  if (!onboarding.onboardingCompleted) {
    return (
      <PlayerOnboarding
        experience={onboarding.experience}
        setExperience={onboarding.setExperience}
        objective={onboarding.objective}
        setObjective={onboarding.setObjective}
        expectation={onboarding.expectation}
        setExpectation={onboarding.setExpectation}
        onFinish={onboarding.finishOnboarding}
        playSound={playSound}
      />
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-7xl px-4 py-6 md:py-10">
      <PlayerStatsBanner
        levelProgress={levelProgress}
        streak={streak}
        xp={xp}
        hearts={hearts}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
      />

      {hearts <= 0 && (
        <div
          role="status"
          className="mx-auto mb-6 max-w-2xl rounded-3xl border-2 border-rose-100 bg-rose-50 p-4 text-center text-sm font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          💔 Plus de vies !
          {nextHeartAt
            ? ` Prochaine vie à ${formatTime(nextHeartAt)}.`
            : " Reviens un peu plus tard."}
        </div>
      )}

      <div className="py-2">
        {levels.length === 0 ? (
          <div className="text-muted-foreground flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-lg font-semibold text-gray-700 dark:text-slate-200">
              Aucun arbre disponible
            </p>
            <p className="text-sm">
              Votre formateur configurera bientôt votre parcours
              d'apprentissage.
            </p>
          </div>
        ) : (
          <LearningPath
            levels={levels}
            levelName={levelProgress?.level}
            nextLevel={levelProgress?.nextLevel}
            roadStyle={roadStyle}
            showScenery={showScenery}
            showVehicle={showVehicle}
            vehicleStyle={vehicleStyle}
            celebratedNodeId={celebratedNodeId}
            onNodeSelect={() => playSound("click")}
            onLevelClick={(node) => {
              if (node.status === "locked") {
                playSound("locked");
                toast.error(
                  "Cette étape est verrouillée ! Terminez l'étape précédente."
                );
              } else if (hearts <= 0) {
                playSound("locked");
                toast.error(
                  nextHeartAt
                    ? `Plus de vies ! Prochaine vie à ${formatTime(nextHeartAt)}.`
                    : "Plus de vies ! Reviens un peu plus tard."
                );
              } else {
                playSound("click");
                router.push(`/player/progression/play/${node.id}`);
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
