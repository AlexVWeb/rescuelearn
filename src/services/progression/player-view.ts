import type { Prisma, ProgressionExerciseType } from "@prisma/client";
import { isR2PdfUrl } from "@/lib/referenciel-pdf";
import {
  buildPlayerGame,
  parseMiniGameConfig,
  type IdFor,
} from "@/lib/progression/mini-games";

import {
  NODE_COLOR_CLASSES,
  parseNodeColor,
} from "@/lib/progression/path-config";

// Mise en forme côté joueur : statut des nœuds, couleurs et exercices
// envoyés au client (sans les réponses).

export type NodeStatus = "completed" | "current" | "locked";

const THEME_COLORS = [
  "from-green-400 to-green-500 border-green-600 shadow-green-200 dark:from-green-500 dark:to-green-600 dark:border-green-800 dark:shadow-green-950/60",
  "from-blue-400 to-blue-500 border-blue-600 shadow-blue-200 dark:from-blue-500 dark:to-blue-600 dark:border-blue-800 dark:shadow-blue-950/60",
  "from-amber-400 to-amber-500 border-amber-600 shadow-amber-200 dark:from-amber-500 dark:to-amber-600 dark:border-amber-800 dark:shadow-amber-950/60",
  "from-purple-400 to-purple-500 border-purple-600 shadow-purple-200 dark:from-purple-500 dark:to-purple-600 dark:border-purple-800 dark:shadow-purple-950/60",
  "from-rose-400 to-rose-500 border-rose-600 shadow-rose-200 dark:from-rose-500 dark:to-rose-600 dark:border-rose-800 dark:shadow-rose-950/60",
  "from-cyan-400 to-cyan-500 border-cyan-600 shadow-cyan-200 dark:from-cyan-500 dark:to-cyan-600 dark:border-cyan-800 dark:shadow-cyan-950/60",
];

// Arbre proposé selon l'expérience déclarée à l'onboarding
export function levelForExperience(experience: string | null): string {
  if (experience === "intermediate") return "PSC";
  if (experience === "professional") return "PSE1";
  return "GQS";
}

// Filière gravie par le joueur ; le SST reste un parcours à part
export const LEVEL_CHAIN = ["GQS", "PSC", "PSE1", "PSE2"];

function isTreeCompleted(
  tree: { nodes: { id: string }[] },
  completedNodeIds: Set<string>
) {
  return (
    tree.nodes.length > 0 &&
    tree.nodes.every((node) => completedNodeIds.has(node.id))
  );
}

/**
 * Niveau courant : en partant du niveau d'onboarding, le joueur monte au
 * niveau suivant dès que son parcours est entièrement terminé, à condition
 * que le parcours suivant contienne des leçons.
 */
export function resolvePlayerLevel<
  T extends { level: string; nodes: { id: string }[] },
>(
  startLevel: string,
  trees: T[],
  completedNodeIds: Set<string>
): { tree: T; nextLevel: string | null } | null {
  const startIndex = LEVEL_CHAIN.indexOf(startLevel);
  const chain = startIndex >= 0 ? LEVEL_CHAIN.slice(startIndex) : [startLevel];

  let index = 0;
  let tree = trees.find((t) => t.level === chain[0]);
  if (!tree) return null;

  while (index + 1 < chain.length && isTreeCompleted(tree, completedNodeIds)) {
    const next = trees.find((t) => t.level === chain[index + 1]);
    if (!next || next.nodes.length === 0) break;
    tree = next;
    index++;
  }

  return { tree, nextLevel: chain[index + 1] ?? null };
}

export function themeColorForIndex(index: number): string {
  return THEME_COLORS[index % THEME_COLORS.length];
}

export function themeColorForNode(
  color: string | null | undefined,
  index: number
): string {
  const parsed = parseNodeColor(color);
  if (parsed) {
    return NODE_COLOR_CLASSES[parsed];
  }
  return themeColorForIndex(index);
}

// Un nœud est jouable si c'est le premier ou si le précédent est terminé
export function nodeStatus(
  nodes: { id: string }[],
  index: number,
  completedNodeIds: Set<string>
): NodeStatus {
  if (completedNodeIds.has(nodes[index].id)) return "completed";
  if (index === 0 || completedNodeIds.has(nodes[index - 1].id)) {
    return "current";
  }
  return "locked";
}

type SessionExercise = {
  id: string;
  type: ProgressionExerciseType;
  order: number;
  courseTitle: string | null;
  courseContent: string | null;
  question: {
    id: number;
    text: string;
    options: { id: number; text: string }[];
  } | null;
  learningCard: {
    id: number;
    theme: string;
    niveau: string;
    info: string;
    reference: string;
    referenciel: { pdfUrl: string } | null;
  } | null;
  videoYoutubeId: string | null;
  videoTitle: string | null;
  videoDurationSec: number | null;
  gameConfig: Prisma.JsonValue | null;
};

type VideoWatchState = { watchedSec: number; completedAt: Date | null };

export function toClientExercise(
  ex: SessionExercise,
  videoWatch?: VideoWatchState | null,
  idFor?: IdFor
) {
  if (ex.type === "MINI_GAME") {
    const config = parseMiniGameConfig(ex.gameConfig);
    // Mini-jeu mal configuré : non jouable, retiré de la session
    if (!config || !idFor) return null;
    return {
      id: ex.id,
      type: ex.type,
      order: ex.order,
      miniGame: buildPlayerGame(config, idFor),
    };
  }
  if (ex.type === "QUIZ_QUESTION" && ex.question) {
    return {
      id: ex.id,
      type: ex.type,
      order: ex.order,
      question: {
        id: ex.question.id,
        text: ex.question.text,
        // Ni bonne réponse ni explication : révélées par answerExercise
        options: ex.question.options.map((o) => ({
          id: o.id,
          text: o.text,
        })),
      },
    };
  }
  if (ex.type === "FLASHCARD" && ex.learningCard) {
    return {
      id: ex.id,
      type: ex.type,
      order: ex.order,
      flashcard: {
        id: ex.learningCard.id,
        theme: ex.learningCard.theme,
        niveau: ex.learningCard.niveau,
        info: ex.learningCard.info,
        reference: ex.learningCard.reference,
        // PDF R2 uniquement (pas les anciens chemins locaux)
        pdfUrl:
          ex.learningCard.referenciel &&
          isR2PdfUrl(ex.learningCard.referenciel.pdfUrl)
            ? ex.learningCard.referenciel.pdfUrl
            : null,
      },
    };
  }
  if (ex.type === "VIDEO" && ex.videoYoutubeId && ex.videoDurationSec) {
    return {
      id: ex.id,
      type: ex.type,
      order: ex.order,
      video: {
        youtubeId: ex.videoYoutubeId,
        title: ex.videoTitle,
        durationSec: ex.videoDurationSec,
        // Reprise là où le joueur s'est arrêté ; lecture libre une fois validée
        watchedSec: videoWatch?.watchedSec ?? 0,
        completed: Boolean(videoWatch?.completedAt),
      },
    };
  }
  return {
    id: ex.id,
    type: ex.type,
    order: ex.order,
    courseTitle: ex.courseTitle,
    courseContent: ex.courseContent,
  };
}
