"use server";

import { getUserContext } from "@/lib/context";
import { hasRole, UserRole } from "@/lib/roles";
import { logger } from "@/lib/logger";
import { getAiErrorMessage } from "@/lib/gemini/errors";
import { ProgressionAdminService } from "@/services/progression.service";
import { z } from "zod";
import { MAX_TOPICS_PER_GENERATION } from "@/lib/topic-coverage";
import { miniGameConfigSchema } from "@/lib/progression/mini-games";
import {
  nodeColorSchema,
  nodeScenerySchema,
  progressionIconSchema,
  roadStyleSchema,
  sectorScenerySchema,
  sectorThemeSchema,
  vehicleStyleSchema,
} from "@/lib/progression/path-config";

// Helper to assert super admin
async function assertSuperAdmin() {
  const user = await getUserContext();
  const roles =
    typeof user.roles === "string" ? JSON.parse(user.roles) : user.roles;
  if (!hasRole(roles, UserRole.SUPER_ADMIN)) {
    throw new Error("Action non autorisée.");
  }
}

export async function getProgressionTreesAction() {
  try {
    await assertSuperAdmin();
    const trees = await ProgressionAdminService.getProgressionTrees();
    return { success: true, data: trees };
  } catch (error) {
    logger.error("Erreur getProgressionTreesAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function getProgressionNodeDetailsAction(nodeId: string) {
  try {
    await assertSuperAdmin();
    const node =
      await ProgressionAdminService.getProgressionNodeDetails(nodeId);
    return { success: true, data: node };
  } catch (error) {
    logger.error("Erreur getProgressionNodeDetailsAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

const nodeSchema = z.object({
  treeId: z.string(),
  title: z.string().min(1, "Le titre est requis"),
  description: z.string().optional(),
  xpReward: z.number().min(0),
  sectorId: z.string().nullable().optional(),
  icon: progressionIconSchema.nullable().optional(),
  color: nodeColorSchema.nullable().optional(),
  sceneryKind: nodeScenerySchema.nullable().optional(),
});

const sectorSchema = z.object({
  treeId: z.string().min(1),
  title: z.string().trim().min(1, "Le nom du secteur est requis").max(80),
  subtitle: z.string().trim().max(160).nullable().optional(),
  theme: sectorThemeSchema,
  icon: progressionIconSchema,
  sceneryKind: sectorScenerySchema,
});

const treeVisualSettingsSchema = z.object({
  roadStyle: roadStyleSchema,
  showScenery: z.boolean(),
  showVehicle: z.boolean(),
  vehicleStyle: vehicleStyleSchema,
});

export async function createProgressionNodeAction(data: unknown) {
  try {
    await assertSuperAdmin();
    const parsed = nodeSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const node = await ProgressionAdminService.createProgressionNode(
      parsed.data
    );
    logger.info(
      `Nœud de progression créé : ${parsed.data.title} (arbre: ${parsed.data.treeId})`
    );
    return { success: true, data: node };
  } catch (error) {
    logger.error("Erreur createProgressionNodeAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function updateProgressionNodeAction(
  nodeId: string,
  data: unknown
) {
  try {
    await assertSuperAdmin();
    const parsed = nodeSchema.omit({ treeId: true }).safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const node = await ProgressionAdminService.updateProgressionNode(
      nodeId,
      parsed.data
    );
    logger.info(`Nœud de progression mis à jour : ${parsed.data.title}`);
    return { success: true, data: node };
  } catch (error) {
    logger.error("Erreur updateProgressionNodeAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function deleteProgressionNodeAction(nodeId: string) {
  try {
    await assertSuperAdmin();
    await ProgressionAdminService.deleteProgressionNode(nodeId);
    logger.info(`Nœud de progression supprimé et arbre réordonné : ${nodeId}`);
    return { success: true };
  } catch (error) {
    logger.error("Erreur deleteProgressionNodeAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function reorderProgressionNodesAction(
  treeId: string,
  nodeIds: string[]
) {
  try {
    await assertSuperAdmin();
    await ProgressionAdminService.reorderProgressionNodes(treeId, nodeIds);
    logger.info(`Arbre de progression réordonné avec succès : ${treeId}`);
    return { success: true };
  } catch (error) {
    logger.error("Erreur reorderProgressionNodesAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function assignNodeSectorAction(
  nodeId: string,
  sectorId: string | null
) {
  try {
    await assertSuperAdmin();
    const parsed = z
      .object({
        nodeId: z.string().min(1),
        sectorId: z.string().min(1).nullable(),
      })
      .safeParse({ nodeId, sectorId });
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides." };
    }
    await ProgressionAdminService.assignNodeSector(
      parsed.data.nodeId,
      parsed.data.sectorId
    );
    return { success: true };
  } catch (error) {
    logger.error("Erreur assignNodeSectorAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function createProgressionSectorAction(data: unknown) {
  try {
    await assertSuperAdmin();
    const parsed = sectorSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }
    const sector = await ProgressionAdminService.createProgressionSector(
      parsed.data
    );
    logger.info(
      `Secteur de progression créé : ${parsed.data.title} (arbre: ${parsed.data.treeId})`
    );
    return { success: true, data: sector };
  } catch (error) {
    logger.error("Erreur createProgressionSectorAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function updateProgressionSectorAction(
  sectorId: string,
  data: unknown
) {
  try {
    await assertSuperAdmin();
    const parsed = sectorSchema.omit({ treeId: true }).safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }
    const sector = await ProgressionAdminService.updateProgressionSector(
      sectorId,
      parsed.data
    );
    logger.info(`Secteur de progression mis à jour : ${parsed.data.title}`);
    return { success: true, data: sector };
  } catch (error) {
    logger.error("Erreur updateProgressionSectorAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function deleteProgressionSectorAction(sectorId: string) {
  try {
    await assertSuperAdmin();
    await ProgressionAdminService.deleteProgressionSector(sectorId);
    logger.info(`Secteur de progression supprimé : ${sectorId}`);
    return { success: true };
  } catch (error) {
    logger.error("Erreur deleteProgressionSectorAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

export async function updateTreeVisualSettingsAction(
  treeId: string,
  data: unknown
) {
  try {
    await assertSuperAdmin();
    const parsed = treeVisualSettingsSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: "Paramètres visuels invalides." };
    }
    const tree = await ProgressionAdminService.updateTreeVisualSettings(
      treeId,
      parsed.data
    );
    logger.info(`Apparence du parcours mise à jour : ${treeId}`);
    return { success: true, data: tree };
  } catch (error) {
    logger.error("Erreur updateTreeVisualSettingsAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

const exerciseSaveSchema = z
  .object({
    type: z.enum([
      "MICRO_COURSE",
      "QUIZ_QUESTION",
      "FLASHCARD",
      "VIDEO",
      "MINI_GAME",
    ]),
    questionId: z.number().nullable().optional(),
    learningCardId: z.number().nullable().optional(),
    courseTitle: z.string().nullable().optional(),
    courseContent: z.string().nullable().optional(),
    videoUrl: z.string().nullable().optional(),
    videoTitle: z.string().max(200).nullable().optional(),
    videoDurationSec: z.number().int().nullable().optional(),
    gameConfig: miniGameConfigSchema.nullable().optional(),
    _newQuestion: z
      .object({
        text: z.string(),
        options: z.array(z.string()),
        correctAnswer: z.string(),
        explanation: z.string().optional(),
        topicId: z.string().optional(),
      })
      .optional(),
    _newFlashcard: z
      .object({
        theme: z.string(),
        info: z.string(),
        reference: z.string(),
        niveau: z.string(),
      })
      .optional(),
  })
  .refine((ex) => ex.type !== "MINI_GAME" || ex.gameConfig, {
    message: "Mini-jeu incomplet",
    path: ["gameConfig"],
  });

export async function saveProgressionNodeExercisesAction(
  nodeId: string,
  exercises: unknown[]
) {
  try {
    await assertSuperAdmin();
    const parsedExercises = z.array(exerciseSaveSchema).parse(exercises);
    await ProgressionAdminService.saveProgressionNodeExercises(
      nodeId,
      parsedExercises
    );
    logger.info(`Exercices sauvegardés pour le nœud ${nodeId}`);
    return { success: true };
  } catch (error) {
    logger.error("Erreur saveProgressionNodeExercisesAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

const aiGenSchema = z
  .object({
    referencielId: z.number(),
    topic: z.string().optional(),
    topicIds: z.array(z.string()).max(MAX_TOPICS_PER_GENERATION).optional(),
    level: z.string().optional(),
    structureConfig: z.object({
      microCourseCount: z.number().min(0).max(10),
      quizCount: z.number().min(0).max(10),
      flashcardCount: z.number().min(0).max(10),
      miniGameCount: z.number().min(0).max(2).optional(),
    }),
  })
  .refine((d) => d.topic?.trim() || d.topicIds?.length, {
    message: "Sujet ou sujets requis",
  });

export async function generateProgressionNodeWithAiAction(jsonData: unknown) {
  try {
    await assertSuperAdmin();
    const parsed = aiGenSchema.safeParse(jsonData);
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides" };
    }

    const aiResult =
      await ProgressionAdminService.generateProgressionNodeWithAi(parsed.data);
    return { success: true, data: aiResult };
  } catch (error) {
    logger.error("Erreur generateProgressionNodeWithAiAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

const entireTreeAiSchema = z.object({
  treeId: z.string(),
  referencielId: z.number(),
  topic: z.string().min(1),
});

export async function generateEntireTreeWithAiAction(jsonData: unknown) {
  try {
    await assertSuperAdmin();
    const parsed = entireTreeAiSchema.safeParse(jsonData);
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides" };
    }

    await ProgressionAdminService.generateEntireTreeWithAi(parsed.data);
    logger.info(
      `L'arbre de progression (arbre: ${parsed.data.treeId}) a été entièrement généré par l'IA.`
    );
    return { success: true };
  } catch (error) {
    logger.error("Erreur generateEntireTreeWithAiAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

const treeFromTopicsSchema = z.object({
  treeId: z.string(),
  referencielId: z.number(),
  restart: z.boolean().optional(),
});

// Prépare la génération du parcours ; la page enchaîne ensuite generateNextTreeNodeAction
export async function startTreeGenerationFromTopicsAction(jsonData: unknown) {
  try {
    await assertSuperAdmin();
    const parsed = treeFromTopicsSchema.safeParse(jsonData);
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides" };
    }

    const result = await ProgressionAdminService.startTreeGenerationFromTopics(
      parsed.data
    );
    return { success: true, data: result };
  } catch (error) {
    logger.error("Erreur startTreeGenerationFromTopicsAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}

// Génère un seul nœud (~40 s) : reste sous la durée max d'une fonction
export async function generateNextTreeNodeAction(treeId: string) {
  try {
    await assertSuperAdmin();
    const step = await ProgressionAdminService.generateNextTreeNode(treeId);
    return { success: true, data: step };
  } catch (error) {
    logger.error("Erreur generateNextTreeNodeAction:", error);
    return {
      success: false,
      error: getAiErrorMessage(error, "Une erreur est survenue."),
    };
  }
}
