import { describe, it, expect, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { persistAiExercises } from "./ai-exercises";

describe("persistAiExercises — MINI_GAME", () => {
  const createExercise = vi.fn();
  const tx = {
    question: { create: vi.fn() },
    learningCard: { create: vi.fn() },
    progressionNodeExercise: { create: createExercise },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists valid mini-games from both gameConfig and raw miniGame, skips invalid ones without order gaps", async () => {
    await persistAiExercises(
      tx,
      "node-1",
      [
        {
          type: "MICRO_COURSE",
          courseTitle: "Intro",
          courseContent: "# Contenu",
        },
        {
          type: "MINI_GAME",
          gameConfig: {
            kind: "ORDERING",
            prompt: "Ordre",
            steps: ["A", "B", "C", "D"],
          },
        },
        {
          type: "MINI_GAME",
          miniGame: { kind: "MATCHING", prompt: "Invalide", pairs: [] },
        },
        {
          type: "MINI_GAME",
          miniGame: {
            kind: "MATCHING",
            prompt: "Paires",
            pairs: [
              { left: "L1", right: "R1" },
              { left: "L2", right: "R2" },
              { left: "L3", right: "R3" },
              { left: "L4", right: "R4" },
            ],
          },
        },
      ],
      { quizId: 1, level: "GQS", fallbackTheme: "Test" }
    );

    expect(createExercise).toHaveBeenCalledTimes(3);
    expect(createExercise.mock.calls.map((c) => c[0].data.order)).toEqual([
      0, 1, 2,
    ]);
    expect(createExercise.mock.calls[1][0].data).toMatchObject({
      type: "MINI_GAME",
      courseContent: null,
      gameConfig: {
        kind: "ORDERING",
        prompt: "Ordre",
        steps: ["A", "B", "C", "D"],
      },
    });
    expect(createExercise.mock.calls[2][0].data).toMatchObject({
      type: "MINI_GAME",
      courseContent: null,
      gameConfig: { kind: "MATCHING", prompt: "Paires" },
    });
  });
});
