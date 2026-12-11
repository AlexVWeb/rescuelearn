import {
  buildQuestionReference,
  questionReferenceInclude,
} from "@/lib/question-reference";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { answerIndex } from "@/lib/quiz-answers";
import { Prisma } from "@prisma/client";
import {
  MAX_HEARTS,
  computeProgressionStats,
  displayedStreak,
  lessonScore,
  nextHeartAt,
  nextStreak,
  regenerateHearts,
} from "@/lib/progression/player-stats";
import { nextVideoWatch } from "@/lib/progression/video";
import {
  SPEED_BONUS_XP,
  earnsSpeedBonus,
  gradeMiniGame,
  parseMiniGameConfig,
  speedBonusXp,
  targetSecOf,
  type MiniGameAnswer,
} from "@/lib/progression/mini-games";
import { opaqueIdFor } from "@/lib/progression/mini-games-server";
import {
  LEVEL_CHAIN,
  levelForExperience,
  nodeStatus,
  resolvePlayerLevel,
  themeColorForNode,
  toClientExercise,
} from "./player-view";
import {
  parseNodeScenery,
  parseProgressionIcon,
  parseRoadStyle,
  parseSectorScenery,
  parseSectorTheme,
  parseVehicleStyle,
} from "@/lib/progression/path-config";

// Erreur métier dont le message peut être montré au joueur
export class ProgressionPlayError extends Error {}

function isUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export class ProgressionPlayerService {
  /**
   * Arbre du joueur : celui de son niveau d'onboarding, puis le niveau
   * suivant de la filière dès que le parcours est entièrement terminé.
   */
  private static async getPlayerTree(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        onboardingExperience: true,
      },
    });

    if (!user) {
      throw new Error("Utilisateur introuvable.");
    }

    const startLevel = levelForExperience(user.onboardingExperience);

    const [trees, progress] = await Promise.all([
      prisma.progressionTree.findMany({
        where: { level: { in: [...LEVEL_CHAIN, startLevel] } },
        include: {
          nodes: {
            orderBy: { order: "asc" },
            include: {
              sector: true,
            },
          },
        },
      }),
      prisma.playerProgress.findMany({
        where: { userId: user.id },
        select: { nodeId: true },
      }),
    ]);
    const completedNodeIds = new Set(progress.map((p) => p.nodeId));

    const resolved =
      resolvePlayerLevel(startLevel, trees, completedNodeIds) ??
      resolvePlayerLevel("GQS", trees, completedNodeIds);
    if (resolved) {
      return { user, completedNodeIds, ...resolved };
    }

    const tree = await prisma.progressionTree.upsert({
      where: { level: "GQS" },
      update: {},
      create: {
        level: "GQS",
        description: "Arbre de progression pour la formation GQS",
      },
      include: {
        nodes: {
          orderBy: { order: "asc" },
          include: {
            sector: true,
          },
        },
      },
    });

    return { user, completedNodeIds, tree, nextLevel: LEVEL_CHAIN[1] };
  }

  static async getPlayerProgressionPath(userId: string) {
    const { user, tree, nextLevel, completedNodeIds } =
      await this.getPlayerTree(userId);

    const nodesWithStatus = tree.nodes.map((node, index) => ({
      id: node.id,
      title: node.title,
      subtitle: `Niveau ${index + 1}`,
      description: node.description || "",
      xpReward: node.xpReward,
      status: nodeStatus(tree.nodes, index, completedNodeIds),
      themeColor: themeColorForNode(node.color, index),
      icon: parseProgressionIcon(node.icon),
      sceneryKind: parseNodeScenery(node.sceneryKind),
      sector: node.sector
        ? {
            id: node.sector.id,
            title: node.sector.title,
            subtitle: node.sector.subtitle || "",
            theme: parseSectorTheme(node.sector.theme),
            icon: parseProgressionIcon(node.sector.icon) ?? "shield",
            sceneryKind: parseSectorScenery(node.sector.sceneryKind),
          }
        : null,
    }));

    const stats = await this.getPlayerStats(user.id);

    return {
      treeId: tree.id,
      level: tree.level,
      nextLevel,
      roadStyle: parseRoadStyle(tree.roadStyle),
      showScenery: tree.showScenery ?? true,
      showVehicle: tree.showVehicle ?? true,
      vehicleStyle: parseVehicleStyle(tree.vehicleStyle, tree.level),
      nodes: nodesWithStatus,
      stats,
    };
  }

  static async getProgressionStats(userId: string) {
    const { user, tree, nextLevel } = await this.getPlayerTree(userId);

    const progress = await prisma.playerProgress.findMany({
      where: { userId: user.id, node: { treeId: tree.id } },
      select: { nodeId: true, score: true, completedAt: true },
    });

    return {
      level: tree.level,
      nextLevel,
      ...computeProgressionStats(tree.nodes, progress),
    };
  }

  static async getPlayerStats(userId: string) {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        xp: true,
        hearts: true,
        heartsUpdatedAt: true,
        streak: true,
        lastActiveAt: true,
      },
    });

    if (!dbUser) {
      throw new Error("Utilisateur introuvable.");
    }

    const hearts = await this.refreshHearts(userId, dbUser);

    return {
      xp: dbUser.xp,
      hearts: hearts.hearts,
      maxHearts: MAX_HEARTS,
      nextHeartAt: nextHeartAt(hearts)?.toISOString() ?? null,
      streak: displayedStreak(dbUser.streak, dbUser.lastActiveAt),
    };
  }

  static async loseHeart(userId: string) {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { hearts: true, heartsUpdatedAt: true },
    });

    if (!dbUser) {
      throw new Error("Utilisateur introuvable.");
    }

    const current = regenerateHearts(dbUser);
    const nextHearts = Math.max(0, current.hearts - 1);
    // Quitter le maximum démarre un nouveau cycle de recharge.
    const heartsUpdatedAt = current.heartsUpdatedAt ?? new Date();

    await prisma.user.update({
      where: { id: userId },
      data: { hearts: nextHearts, heartsUpdatedAt },
    });

    return {
      hearts: nextHearts,
      nextHeartAt:
        nextHeartAt({ hearts: nextHearts, heartsUpdatedAt })?.toISOString() ??
        null,
    };
  }

  private static async refreshHearts(
    userId: string,
    state: { hearts: number; heartsUpdatedAt: Date | null }
  ) {
    const regenerated = regenerateHearts(state);
    if (regenerated.changed) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          hearts: regenerated.hearts,
          heartsUpdatedAt: regenerated.heartsUpdatedAt,
        },
      });
    }
    return regenerated;
  }

  // Vies restantes du joueur, sinon erreur
  private static async requireHearts(userId: string) {
    const { hearts } = await this.getPlayerStats(userId);
    if (hearts <= 0) {
      throw new ProgressionPlayError("Plus de vies disponibles.");
    }
    return hearts;
  }

  static async startProgressionNodeSession(userId: string, nodeId: string) {
    const node = await prisma.progressionNode.findUnique({
      where: { id: nodeId },
      include: {
        exercises: {
          orderBy: { order: "asc" },
          include: {
            question: {
              include: { options: { orderBy: { id: "asc" } } },
            },
            learningCard: {
              include: { referenciel: { select: { pdfUrl: true } } },
            },
          },
        },
      },
    });

    if (!node) {
      throw new Error("Nœud introuvable.");
    }

    const treeNodes = await prisma.progressionNode.findMany({
      where: { treeId: node.treeId },
      orderBy: { order: "asc" },
    });

    const nodeIndex = treeNodes.findIndex((n) => n.id === node.id);
    if (nodeIndex > 0) {
      const prevNode = treeNodes[nodeIndex - 1];
      const prevCompleted = await prisma.playerProgress.findUnique({
        where: {
          userId_nodeId: {
            userId,
            nodeId: prevNode.id,
          },
        },
      });

      if (!prevCompleted) {
        throw new Error("Ce niveau est verrouillé.");
      }
    }

    const hearts = await this.requireHearts(userId);

    const attempt = await prisma.progressionAttempt.create({
      data: { userId, nodeId: node.id },
    });

    const videoWatches = await prisma.playerVideoWatch.findMany({
      where: {
        userId,
        exerciseId: {
          in: node.exercises
            .filter((ex) => ex.type === "VIDEO")
            .map((ex) => ex.id),
        },
      },
      select: { exerciseId: true, watchedSec: true, completedAt: true },
    });
    const watchByExercise = new Map(
      videoWatches.map((watch) => [watch.exerciseId, watch])
    );

    const exercises = node.exercises.flatMap((ex) => {
      const client = toClientExercise(
        ex,
        watchByExercise.get(ex.id),
        ex.type === "MINI_GAME" ? opaqueIdFor(attempt.id, ex.id) : undefined
      );
      if (!client) {
        logger.warn(`Mini-jeu ${ex.id} mal configuré : retiré de la session`);
        return [];
      }
      return [client];
    });

    return {
      attemptId: attempt.id,
      nodeId: node.id,
      title: node.title,
      xpReward: node.xpReward,
      hearts,
      exercises,
    };
  }

  // Tentative en cours appartenant au joueur, sinon erreur
  private static async getOpenAttempt(userId: string, attemptId: string) {
    const attempt = await prisma.progressionAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt || attempt.userId !== userId) {
      throw new ProgressionPlayError("Tentative introuvable.");
    }
    if (attempt.completedAt) {
      throw new ProgressionPlayError("Tentative déjà terminée.");
    }
    return attempt;
  }

  /**
   * Note une réponse côté serveur. Seule la première réponse à une question
   * compte : la contrainte unique (attemptId, exerciseId) empêche de
   * retenter après avoir vu la correction.
   */
  static async answerExercise(
    userId: string,
    attemptId: string,
    exerciseId: string,
    optionIndex: number
  ) {
    const attempt = await this.getOpenAttempt(userId, attemptId);

    const exercise = await prisma.progressionNodeExercise.findUnique({
      where: { id: exerciseId },
      include: { question: { include: questionReferenceInclude } },
    });
    if (
      !exercise ||
      exercise.nodeId !== attempt.nodeId ||
      exercise.type !== "QUIZ_QUESTION" ||
      !exercise.question
    ) {
      throw new ProgressionPlayError("Question introuvable.");
    }

    const hearts = await this.requireHearts(userId);

    const correctAnswerIndex = answerIndex(exercise.question.correctAnswer);
    const isCorrect = optionIndex === correctAnswerIndex;

    try {
      await prisma.progressionAttemptAnswer.create({
        data: { attemptId, exerciseId, isCorrect },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ProgressionPlayError("Question déjà répondue.");
      }
      throw error;
    }

    const remainingHearts = isCorrect
      ? hearts
      : (await this.loseHeart(userId)).hearts;

    return {
      isCorrect,
      correctAnswerIndex,
      explanation: exercise.question.explanation,
      reference: buildQuestionReference(exercise.question),
      hearts: remainingHearts,
    };
  }

  private static async getMiniGame(attemptNodeId: string, exerciseId: string) {
    const exercise = await prisma.progressionNodeExercise.findUnique({
      where: { id: exerciseId },
      select: { id: true, nodeId: true, type: true, gameConfig: true },
    });
    const config =
      exercise &&
      exercise.nodeId === attemptNodeId &&
      exercise.type === "MINI_GAME"
        ? parseMiniGameConfig(exercise.gameConfig)
        : null;
    if (!config) {
      throw new ProgressionPlayError("Mini-jeu introuvable.");
    }
    return config;
  }

  /** Premier affichage d'un mini-jeu : point de départ du chrono serveur. */
  static async startMiniGame(
    userId: string,
    attemptId: string,
    exerciseId: string
  ) {
    const attempt = await this.getOpenAttempt(userId, attemptId);
    await this.getMiniGame(attempt.nodeId, exerciseId);
    await prisma.progressionGameRun.upsert({
      where: { attemptId_exerciseId: { attemptId, exerciseId } },
      create: { attemptId, exerciseId },
      update: {},
    });
    return { started: true };
  }

  /**
   * Note un mini-jeu côté serveur, une seule fois par tentative. Une réponse
   * mal formée (ou faite sur une version précédente du jeu) ne coûte rien.
   */
  static async answerMiniGame(
    userId: string,
    attemptId: string,
    exerciseId: string,
    answer: MiniGameAnswer
  ) {
    const attempt = await this.getOpenAttempt(userId, attemptId);
    const config = await this.getMiniGame(attempt.nodeId, exerciseId);
    const hearts = await this.requireHearts(userId);

    const grade = gradeMiniGame(
      config,
      answer,
      opaqueIdFor(attemptId, exerciseId)
    );
    if (!grade.valid) {
      throw new ProgressionPlayError(
        "Réponse invalide ou exercice modifié : relance la leçon."
      );
    }

    const run = await prisma.progressionGameRun.findUnique({
      where: { attemptId_exerciseId: { attemptId, exerciseId } },
      select: { startedAt: true },
    });
    const durationMs = run ? Date.now() - run.startedAt.getTime() : null;

    try {
      await prisma.progressionAttemptAnswer.create({
        data: { attemptId, exerciseId, isCorrect: grade.isCorrect, durationMs },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ProgressionPlayError("Mini-jeu déjà joué.");
      }
      throw error;
    }

    const remainingHearts = grade.isCorrect
      ? hearts
      : (await this.loseHeart(userId)).hearts;

    return {
      isCorrect: grade.isCorrect,
      solution: grade.solution,
      durationMs,
      speedBonus: earnsSpeedBonus(
        grade.isCorrect,
        durationMs,
        targetSecOf(config)
      )
        ? SPEED_BONUS_XP
        : 0,
      hearts: remainingHearts,
    };
  }

  /**
   * Point de contrôle de visionnage : le serveur n'accorde que le temps
   * réellement écoulé depuis le précédent. Une fois validée, la vidéo l'est
   * pour de bon (révision libre). Ne consomme pas de cœur.
   */
  static async recordVideoCheckpoint(
    userId: string,
    attemptId: string,
    exerciseId: string,
    position: number
  ) {
    const attempt = await this.getOpenAttempt(userId, attemptId);

    const exercise = await prisma.progressionNodeExercise.findUnique({
      where: { id: exerciseId },
      select: { nodeId: true, type: true, videoDurationSec: true },
    });
    if (
      !exercise ||
      exercise.nodeId !== attempt.nodeId ||
      exercise.type !== "VIDEO" ||
      !exercise.videoDurationSec
    ) {
      throw new ProgressionPlayError("Vidéo introuvable.");
    }

    const watch = await prisma.playerVideoWatch.upsert({
      where: { userId_exerciseId: { userId, exerciseId } },
      create: { userId, exerciseId },
      update: {},
    });
    if (watch.completedAt) {
      return {
        watchedSec: watch.watchedSec,
        completed: true,
        rejected: false,
      };
    }

    const now = new Date();
    const next = nextVideoWatch(
      watch,
      position,
      exercise.videoDurationSec,
      now
    );

    // Mise à jour conditionnelle : deux points de contrôle simultanés
    // (deux onglets) ne peuvent pas cumuler le même temps écoulé.
    const updated = await prisma.playerVideoWatch.updateMany({
      where: { id: watch.id, lastCheckpointAt: watch.lastCheckpointAt },
      data: {
        watchedSec: next.watchedSec,
        lastCheckpointAt: now,
        completedAt: next.completed ? now : null,
      },
    });
    if (updated.count === 0) {
      const current = await prisma.playerVideoWatch.findUniqueOrThrow({
        where: { id: watch.id },
      });
      return {
        watchedSec: current.watchedSec,
        completed: Boolean(current.completedAt),
        rejected: true,
      };
    }

    return next;
  }

  static async submitNodeCompletion(userId: string, attemptId: string) {
    const attempt = await this.getOpenAttempt(userId, attemptId);

    const node = await prisma.progressionNode.findUnique({
      where: { id: attempt.nodeId },
      include: {
        exercises: {
          select: {
            id: true,
            type: true,
            gameConfig: true,
            videoYoutubeId: true,
            videoDurationSec: true,
          },
        },
      },
    });

    if (!node) {
      throw new Error("Nœud introuvable.");
    }

    const answers = await prisma.progressionAttemptAnswer.findMany({
      where: { attemptId },
      select: { exerciseId: true, isCorrect: true, durationMs: true },
    });
    const answered = new Map(answers.map((a) => [a.exerciseId, a]));

    // Mini-jeux mal configurés : non jouables, ils ne bloquent pas le nœud
    const miniGames = node.exercises.flatMap((ex) => {
      const config =
        ex.type === "MINI_GAME" ? parseMiniGameConfig(ex.gameConfig) : null;
      return config ? [{ id: ex.id, config }] : [];
    });
    const gradedIds = [
      ...node.exercises
        .filter((ex) => ex.type === "QUIZ_QUESTION")
        .map((ex) => ex.id),
      ...miniGames.map((g) => g.id),
    ];
    if (gradedIds.some((id) => !answered.has(id))) {
      throw new ProgressionPlayError(
        "Toutes les questions doivent être répondues."
      );
    }

    // Une vidéo mal configurée n'est pas jouable : elle ne bloque pas le nœud
    const videoIds = node.exercises
      .filter(
        (ex) => ex.type === "VIDEO" && ex.videoYoutubeId && ex.videoDurationSec
      )
      .map((ex) => ex.id);
    if (videoIds.length > 0) {
      const watchedVideos = await prisma.playerVideoWatch.count({
        where: {
          userId,
          exerciseId: { in: videoIds },
          completedAt: { not: null },
        },
      });
      if (watchedVideos < videoIds.length) {
        throw new ProgressionPlayError(
          "Toutes les vidéos doivent être visionnées."
        );
      }
    }

    const playableExercises = node.exercises.filter(
      (ex) => ex.type !== "MINI_GAME" || miniGames.some((g) => g.id === ex.id)
    );
    const score = lessonScore(
      playableExercises,
      gradedIds.filter((id) => answered.get(id)?.isCorrect).length
    );

    // Clôture atomique : une tentative ne peut être validée qu'une fois.
    const closed = await prisma.progressionAttempt.updateMany({
      where: { id: attemptId, completedAt: null },
      data: { completedAt: new Date() },
    });
    if (closed.count === 0) {
      throw new ProgressionPlayError("Tentative déjà terminée.");
    }

    const firstCompletion = await this.recordProgress(userId, node.id, score);
    const bonusXp = firstCompletion
      ? speedBonusXp(
          miniGames.map((g) => ({
            isCorrect: answered.get(g.id)?.isCorrect ?? false,
            durationMs: answered.get(g.id)?.durationMs ?? null,
            targetSec: targetSecOf(g.config),
          }))
        )
      : 0;
    const xpGained = firstCompletion ? node.xpReward + bonusXp : 0;

    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, xp: true, streak: true, lastActiveAt: true },
    });

    if (!dbUser) {
      throw new Error("Utilisateur introuvable.");
    }

    const now = new Date();
    const newStreak = nextStreak(dbUser.streak ?? 0, dbUser.lastActiveAt, now);

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        xp: { increment: xpGained },
        streak: newStreak,
        lastActiveAt: now,
      },
    });

    logger.info(
      `Le joueur ${dbUser.email} a complété le nœud ${node.title}. XP gagnés: ${xpGained}, Nouvelle série: ${newStreak}`
    );

    return {
      xpGained,
      speedBonusXp: bonusXp,
      alreadyCompleted: !firstCompletion,
      score,
      totalXp: updatedUser.xp,
      streak: updatedUser.streak,
    };
  }

  // Enregistre le score du nœud ; renvoie true à la première complétion
  private static async recordProgress(
    userId: string,
    nodeId: string,
    score: number
  ) {
    try {
      await prisma.playerProgress.create({
        data: { userId, nodeId, score },
      });
      return true;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      await prisma.playerProgress.update({
        where: { userId_nodeId: { userId, nodeId } },
        data: { score },
      });
      return false;
    }
  }
}
