import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  progressionAttempt: { findUnique: vi.fn(), updateMany: vi.fn() },
  progressionNodeExercise: { findUnique: vi.fn() },
  progressionGameRun: { upsert: vi.fn(), findUnique: vi.fn() },
  progressionAttemptAnswer: { create: vi.fn(), findMany: vi.fn() },
  progressionNode: { findUnique: vi.fn() },
  playerVideoWatch: { count: vi.fn() },
  playerProgress: { create: vi.fn(), update: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  ProgressionPlayerService,
  ProgressionPlayError,
} from "./player.service";
import { buildPlayerGame } from "@/lib/progression/mini-games";
import { opaqueIdFor } from "@/lib/progression/mini-games-server";

const config = {
  kind: "ORDERING" as const,
  prompt: "Ordre",
  steps: ["A", "B", "C", "D"],
  targetSec: 20,
};

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET = "test-secret-at-least-32-characters-long";
});

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.progressionAttempt.findUnique.mockResolvedValue({
    id: "att1",
    userId: "u1",
    nodeId: "n1",
    completedAt: null,
  });
  mockPrisma.progressionNodeExercise.findUnique.mockResolvedValue({
    id: "ex1",
    nodeId: "n1",
    type: "MINI_GAME",
    gameConfig: config,
  });
  vi.spyOn(
    ProgressionPlayerService as unknown as {
      requireHearts: () => Promise<number>;
    },
    "requireHearts"
  ).mockResolvedValue(3);
  vi.spyOn(ProgressionPlayerService, "loseHeart").mockResolvedValue({
    hearts: 2,
    nextHeartAt: null,
  });
});

function correctOrder() {
  const game = buildPlayerGame(config, opaqueIdFor("att1", "ex1"));
  if (game.kind !== "ORDERING") throw new Error();
  return ["A", "B", "C", "D"].map(
    (t) => game.items.find((i) => i.text === t)!.id
  );
}

describe("answerMiniGame", () => {
  it("records a correct answer with its server-side duration", async () => {
    mockPrisma.progressionGameRun.findUnique.mockResolvedValue({
      startedAt: new Date(Date.now() - 8_000),
    });
    const res = await ProgressionPlayerService.answerMiniGame(
      "u1",
      "att1",
      "ex1",
      {
        kind: "ORDERING",
        order: correctOrder(),
      }
    );
    expect(res.isCorrect).toBe(true);
    expect(res.speedBonus).toBe(5);
    expect(res.hearts).toBe(3);
    const data =
      mockPrisma.progressionAttemptAnswer.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      attemptId: "att1",
      exerciseId: "ex1",
      isCorrect: true,
    });
    expect(data.durationMs).toBeGreaterThanOrEqual(8_000);
  });

  it("costs a heart on a wrong answer", async () => {
    mockPrisma.progressionGameRun.findUnique.mockResolvedValue(null);
    const order = correctOrder().reverse();
    const res = await ProgressionPlayerService.answerMiniGame(
      "u1",
      "att1",
      "ex1",
      {
        kind: "ORDERING",
        order,
      }
    );
    expect(res.isCorrect).toBe(false);
    expect(res.hearts).toBe(2);
    expect(res.speedBonus).toBe(0);
  });

  it("rejects an invalid answer without costing a heart", async () => {
    await expect(
      ProgressionPlayerService.answerMiniGame("u1", "att1", "ex1", {
        kind: "ORDERING",
        order: ["x"],
      })
    ).rejects.toBeInstanceOf(ProgressionPlayError);
    expect(ProgressionPlayerService.loseHeart).not.toHaveBeenCalled();
    expect(mockPrisma.progressionAttemptAnswer.create).not.toHaveBeenCalled();
  });

  it("rejects a second answer", async () => {
    const { Prisma } = await import("@prisma/client");
    mockPrisma.progressionGameRun.findUnique.mockResolvedValue(null);
    mockPrisma.progressionAttemptAnswer.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("dup", {
        code: "P2002",
        clientVersion: "7",
      })
    );
    await expect(
      ProgressionPlayerService.answerMiniGame("u1", "att1", "ex1", {
        kind: "ORDERING",
        order: correctOrder(),
      })
    ).rejects.toThrow("Mini-jeu déjà joué.");
  });
});

describe("startMiniGame", () => {
  it("keeps the first start time", async () => {
    await ProgressionPlayerService.startMiniGame("u1", "att1", "ex1");
    expect(mockPrisma.progressionGameRun.upsert).toHaveBeenCalledWith({
      where: { attemptId_exerciseId: { attemptId: "att1", exerciseId: "ex1" } },
      create: { attemptId: "att1", exerciseId: "ex1" },
      update: {},
    });
  });
});

describe("submitNodeCompletion with mini-games", () => {
  beforeEach(() => {
    mockPrisma.progressionNode.findUnique.mockResolvedValue({
      id: "n1",
      title: "Nœud",
      xpReward: 100,
      exercises: [
        {
          id: "ex1",
          type: "MINI_GAME",
          gameConfig: config,
          videoYoutubeId: null,
          videoDurationSec: null,
        },
        {
          id: "ex2",
          type: "MINI_GAME",
          gameConfig: { kind: "ORDERING" },
          videoYoutubeId: null,
          videoDurationSec: null,
        },
      ],
    });
    mockPrisma.progressionAttempt.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.user.findUnique.mockResolvedValue({
      email: "p@x.fr",
      xp: 0,
      streak: 0,
      lastActiveAt: null,
    });
    mockPrisma.user.update.mockImplementation(({ data }) =>
      Promise.resolve({ xp: data.xp.increment, streak: 1 })
    );
  });

  it("requires every valid mini-game to be answered", async () => {
    mockPrisma.progressionAttemptAnswer.findMany.mockResolvedValue([]);
    await expect(
      ProgressionPlayerService.submitNodeCompletion("u1", "att1")
    ).rejects.toThrow("Toutes les questions doivent être répondues.");
  });

  it("adds the speed bonus on first completion only", async () => {
    mockPrisma.progressionAttemptAnswer.findMany.mockResolvedValue([
      { exerciseId: "ex1", isCorrect: true, durationMs: 9_000 },
    ]);
    mockPrisma.playerProgress.create.mockResolvedValue({});
    const first = await ProgressionPlayerService.submitNodeCompletion(
      "u1",
      "att1"
    );
    expect(first).toMatchObject({ xpGained: 105, speedBonusXp: 5, score: 100 });

    const { Prisma } = await import("@prisma/client");
    mockPrisma.playerProgress.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("dup", {
        code: "P2002",
        clientVersion: "7",
      })
    );
    const again = await ProgressionPlayerService.submitNodeCompletion(
      "u1",
      "att1"
    );
    expect(again).toMatchObject({ xpGained: 0, speedBonusXp: 0 });
  });
});
