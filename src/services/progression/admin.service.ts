import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ProgressionExerciseInput } from "@/types/progression";
import { parseYoutubeId } from "@/lib/progression/video";
import {
  parseMiniGameConfig,
  type MiniGameConfig,
} from "@/lib/progression/mini-games";
import { defaultVehicleStyleForLevel } from "@/lib/progression/path-config";
import { getProgressionQuizBank } from "./ai-exercises";
import {
  generateEntireTreeWithAi,
  generateNextTreeNode,
  generateProgressionNodeWithAi,
  startTreeGenerationFromTopics,
} from "./generation";

const LEVELS = ["GQS", "PSC", "SST", "PSE1", "PSE2"];

// Une vidéo non jouable bloquerait le joueur : identifiant et durée requis
function parseVideoInput(ex: ProgressionExerciseInput) {
  const youtubeId = parseYoutubeId(ex.videoUrl ?? "");
  if (!youtubeId) {
    throw new Error("Lien YouTube invalide pour un exercice vidéo.");
  }
  if (!ex.videoDurationSec || ex.videoDurationSec <= 0) {
    throw new Error("Durée manquante pour un exercice vidéo.");
  }
  return {
    youtubeId,
    title: ex.videoTitle?.trim() || null,
    durationSec: ex.videoDurationSec,
  };
}

export class ProgressionAdminService {
  static generateProgressionNodeWithAi = generateProgressionNodeWithAi;
  static generateEntireTreeWithAi = generateEntireTreeWithAi;
  static startTreeGenerationFromTopics = startTreeGenerationFromTopics;
  static generateNextTreeNode = generateNextTreeNode;

  static async getProgressionTrees() {
    for (const lvl of LEVELS) {
      await prisma.progressionTree.upsert({
        where: { level: lvl },
        update: {},
        create: {
          level: lvl,
          description: `Arbre de progression pour la formation ${lvl}`,
          vehicleStyle: defaultVehicleStyleForLevel(lvl),
        },
      });
    }

    return prisma.progressionTree.findMany({
      include: {
        sectors: {
          orderBy: { order: "asc" },
        },
        nodes: {
          orderBy: { order: "asc" },
          include: {
            sector: true,
          },
        },
      },
      orderBy: { level: "asc" },
    });
  }

  static async getProgressionNodeDetails(nodeId: string) {
    const node = await prisma.progressionNode.findUnique({
      where: { id: nodeId },
      include: {
        tree: true,
        exercises: {
          orderBy: { order: "asc" },
          include: {
            question: {
              include: { options: true },
            },
            learningCard: true,
          },
        },
      },
    });

    if (!node) {
      throw new Error("Nœud introuvable.");
    }

    // Le builder édite un lien : l'identifiant brut est accepté par parseYoutubeId
    return {
      ...node,
      exercises: node.exercises.map((ex) => ({
        ...ex,
        videoUrl: ex.videoYoutubeId,
        gameConfig: ex.gameConfig as MiniGameConfig | null,
      })),
    };
  }

  static async createProgressionNode(data: {
    treeId: string;
    title: string;
    description?: string;
    xpReward: number;
    sectorId?: string | null;
    icon?: string | null;
    color?: string | null;
    sceneryKind?: string | null;
  }) {
    const {
      treeId,
      title,
      description,
      xpReward,
      sectorId,
      icon,
      color,
      sceneryKind,
    } = data;

    if (sectorId) {
      const sector = await prisma.progressionSector.findFirst({
        where: { id: sectorId, treeId },
        select: { id: true },
      });
      if (!sector) {
        throw new Error("Secteur introuvable pour ce parcours.");
      }
    }

    const count = await prisma.progressionNode.count({
      where: { treeId },
    });

    return prisma.progressionNode.create({
      data: {
        treeId,
        title,
        description,
        xpReward,
        ...(sectorId !== undefined ? { sectorId } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(color !== undefined ? { color } : {}),
        ...(sceneryKind !== undefined ? { sceneryKind } : {}),
        order: count,
      },
    });
  }

  static async updateProgressionNode(
    nodeId: string,
    data: {
      title: string;
      description?: string;
      xpReward: number;
      sectorId?: string | null;
      icon?: string | null;
      color?: string | null;
      sceneryKind?: string | null;
    }
  ) {
    const { title, description, xpReward, sectorId, icon, color, sceneryKind } =
      data;

    if (sectorId) {
      const existing = await prisma.progressionNode.findUnique({
        where: { id: nodeId },
        select: { treeId: true },
      });
      if (!existing) {
        throw new Error("Nœud introuvable.");
      }
      const sector = await prisma.progressionSector.findFirst({
        where: { id: sectorId, treeId: existing.treeId },
        select: { id: true },
      });
      if (!sector) {
        throw new Error("Secteur introuvable pour ce parcours.");
      }
    }

    return prisma.progressionNode.update({
      where: { id: nodeId },
      data: {
        title,
        description,
        xpReward,
        ...(sectorId !== undefined ? { sectorId } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(color !== undefined ? { color } : {}),
        ...(sceneryKind !== undefined ? { sceneryKind } : {}),
      },
    });
  }

  static async assignNodeSector(nodeId: string, sectorId: string | null) {
    const node = await prisma.progressionNode.findUnique({
      where: { id: nodeId },
      select: { treeId: true },
    });
    if (!node) {
      throw new Error("Nœud introuvable.");
    }
    if (sectorId) {
      const sector = await prisma.progressionSector.findFirst({
        where: { id: sectorId, treeId: node.treeId },
        select: { id: true },
      });
      if (!sector) {
        throw new Error("Secteur introuvable pour ce parcours.");
      }
    }

    return prisma.progressionNode.update({
      where: { id: nodeId },
      data: { sectorId },
    });
  }

  static async createProgressionSector(data: {
    treeId: string;
    title: string;
    subtitle?: string | null;
    theme: string;
    icon: string;
    sceneryKind: string;
  }) {
    const count = await prisma.progressionSector.count({
      where: { treeId: data.treeId },
    });

    return prisma.progressionSector.create({
      data: {
        treeId: data.treeId,
        title: data.title.trim(),
        subtitle: data.subtitle?.trim() || null,
        theme: data.theme,
        icon: data.icon,
        sceneryKind: data.sceneryKind,
        order: count,
      },
    });
  }

  static async updateProgressionSector(
    sectorId: string,
    data: {
      title: string;
      subtitle?: string | null;
      theme: string;
      icon: string;
      sceneryKind: string;
    }
  ) {
    return prisma.progressionSector.update({
      where: { id: sectorId },
      data: {
        title: data.title.trim(),
        subtitle: data.subtitle?.trim() || null,
        theme: data.theme,
        icon: data.icon,
        sceneryKind: data.sceneryKind,
      },
    });
  }

  static async deleteProgressionSector(sectorId: string) {
    const sector = await prisma.progressionSector.findUnique({
      where: { id: sectorId },
    });
    if (!sector) {
      throw new Error("Secteur introuvable.");
    }

    await prisma.progressionSector.delete({
      where: { id: sectorId },
    });

    const remaining = await prisma.progressionSector.findMany({
      where: { treeId: sector.treeId },
      orderBy: { order: "asc" },
    });
    for (let i = 0; i < remaining.length; i++) {
      await prisma.progressionSector.update({
        where: { id: remaining[i].id },
        data: { order: i },
      });
    }
  }

  static async updateTreeVisualSettings(
    treeId: string,
    data: {
      roadStyle: string;
      showScenery: boolean;
      showVehicle: boolean;
      vehicleStyle: string;
    }
  ) {
    return prisma.progressionTree.update({
      where: { id: treeId },
      data: {
        roadStyle: data.roadStyle,
        showScenery: data.showScenery,
        showVehicle: data.showVehicle,
        vehicleStyle: data.vehicleStyle,
      },
    });
  }

  static async deleteProgressionNode(nodeId: string) {
    const node = await prisma.progressionNode.findUnique({
      where: { id: nodeId },
    });

    if (!node) {
      throw new Error("Nœud introuvable.");
    }

    const { treeId } = node;

    await prisma.progressionNode.delete({
      where: { id: nodeId },
    });

    const remainingNodes = await prisma.progressionNode.findMany({
      where: { treeId },
      orderBy: { order: "asc" },
    });

    for (let i = 0; i < remainingNodes.length; i++) {
      await prisma.progressionNode.update({
        where: { id: remainingNodes[i].id },
        data: { order: i },
      });
    }
  }

  static async reorderProgressionNodes(treeId: string, nodeIds: string[]) {
    await prisma.$transaction(
      nodeIds.map((id, index) =>
        prisma.progressionNode.update({
          where: { id, treeId },
          data: { order: index },
        })
      )
    );
  }

  static async saveProgressionNodeExercises(
    nodeId: string,
    exercises: ProgressionExerciseInput[]
  ) {
    const node = await prisma.progressionNode.findUnique({
      where: { id: nodeId },
      include: { tree: true },
    });
    if (!node) {
      throw new Error("Nœud introuvable.");
    }

    const processedExercises = [];
    const linkedTopicIds = new Set<string>();

    for (const ex of exercises) {
      let finalQuestionId = ex.questionId || null;
      let finalLearningCardId = ex.learningCardId || null;

      if (ex._newQuestion) {
        const quiz = await getProgressionQuizBank(node.tree.level);
        const createdQuestion = await prisma.question.create({
          data: {
            quizId: quiz.id,
            text: ex._newQuestion.text,
            correctAnswer: ex._newQuestion.correctAnswer,
            explanation: ex._newQuestion.explanation || "",
            topicId: ex._newQuestion.topicId ?? null,
            options: {
              create: ex._newQuestion.options.map(
                (opt: string, oIdx: number) => ({
                  text: opt,
                  optionId: String(oIdx),
                })
              ),
            },
          },
        });
        finalQuestionId = createdQuestion.id;
        if (ex._newQuestion.topicId)
          linkedTopicIds.add(ex._newQuestion.topicId);
      }

      if (ex._newFlashcard) {
        const createdCard = await prisma.learningCard.create({
          data: {
            theme: ex._newFlashcard.theme,
            info: ex._newFlashcard.info,
            reference: ex._newFlashcard.reference,
            niveau: ex._newFlashcard.niveau,
          },
        });
        finalLearningCardId = createdCard.id;
      }

      const video = ex.type === "VIDEO" ? parseVideoInput(ex) : null;
      const miniGameConfig =
        ex.type === "MINI_GAME" ? parseMiniGameConfig(ex.gameConfig) : null;
      if (ex.type === "MINI_GAME" && !miniGameConfig) {
        throw new Error("Configuration invalide pour un mini-jeu.");
      }

      processedExercises.push({
        type: ex.type,
        questionId: finalQuestionId,
        learningCardId: finalLearningCardId,
        courseTitle: ex.courseTitle || null,
        courseContent: ex.courseContent || null,
        videoYoutubeId: video?.youtubeId ?? null,
        videoTitle: video?.title ?? null,
        videoDurationSec: video?.durationSec ?? null,
        gameConfig: miniGameConfig ?? Prisma.DbNull,
      });
    }

    await prisma.$transaction([
      prisma.progressionNodeExercise.deleteMany({
        where: { nodeId },
      }),
      ...processedExercises.map((ex, index) =>
        prisma.progressionNodeExercise.create({
          data: { nodeId, order: index, ...ex },
        })
      ),
    ]);

    // Leçon générée sur des sujets : le nœud est rattaché à ces sujets
    if (linkedTopicIds.size > 0) {
      await prisma.progressionNode.update({
        where: { id: nodeId },
        data: {
          topics: { connect: [...linkedTopicIds].map((id) => ({ id })) },
        },
      });
    }
  }
}
