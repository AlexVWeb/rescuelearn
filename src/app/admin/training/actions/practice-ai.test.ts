import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireOrganisme: vi.fn(),
  assertNotRateLimited: vi.fn(),
  registerFailure: vi.fn(),
  generateIdeas: vi.fn(),
  structureScenario: vi.fn(),
  parseReport: vi.fn(),
  prisma: {
    trainingSession: { findFirst: vi.fn() },
    practiceScenario: { findFirst: vi.fn() },
    referencielTopic: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/context", () => ({
  requireOrganisme: () => mocks.requireOrganisme(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    assertNotRateLimited: (rule: unknown) => mocks.assertNotRateLimited(rule),
    registerFailure: (rule: unknown) => mocks.registerFailure(rule),
  };
});
vi.mock("@/lib/gemini", () => ({
  generatePracticeScenarioIdeasWithAi: (p: unknown) => mocks.generateIdeas(p),
  structurePracticeScenarioWithAi: (p: unknown) => mocks.structureScenario(p),
  parseEvaluationReportWithAi: (p: unknown) => mocks.parseReport(p),
}));

import { RateLimitError } from "@/lib/rate-limit";
import {
  generatePracticeScenarioIdeasAction,
  parseEvaluationReportAction,
  structurePracticeScenarioAction,
} from "./practice-ai";

describe("actions/practice-ai", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireOrganisme.mockResolvedValue({
      id: "user-1",
      organismeId: "org-1",
    });
    mocks.assertNotRateLimited.mockResolvedValue(undefined);
    mocks.registerFailure.mockResolvedValue(undefined);
  });

  it("génère des idées IA avec contexte session et référentiel", async () => {
    mocks.prisma.trainingSession.findFirst.mockResolvedValueOnce({
      id: "sess-1",
      type: "PSC",
      practiceScenarios: [{ theme: "Hémorragie externe" }],
      inscriptions: [],
    });
    mocks.prisma.referencielTopic.findMany.mockResolvedValueOnce([
      { chapter: "Malaises", title: "Malaise cardiaque" },
    ]);
    mocks.generateIdeas.mockResolvedValueOnce([
      {
        title: "Malaise bureau",
        theme: "Malaise — douleur thoracique",
        description: "Un collègue ressent une oppression thoracique.",
        expectedCriteria: { secourir: "Position de repos" },
        targetTechniqueIds: [],
      },
    ]);

    const res = await generatePracticeScenarioIdeasAction({
      sessionId: "sess-1",
      count: 1,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.scenarios).toHaveLength(1);
    }
    expect(mocks.registerFailure).toHaveBeenCalledTimes(1);
  });

  it("retourne l'erreur de rate limit quand le quota est dépassé", async () => {
    mocks.prisma.trainingSession.findFirst.mockResolvedValueOnce({
      id: "sess-1",
      type: "PSC",
    });
    mocks.assertNotRateLimited.mockRejectedValueOnce(
      new RateLimitError("Quota dépassé")
    );

    const res = await structurePracticeScenarioAction({
      sessionId: "sess-1",
      rawText: "Une victime chute dans les escaliers et se tord la cheville.",
    });
    expect(res).toEqual({ success: false, error: "Quota dépassé" });
  });

  it("analyse un compte-rendu libre pour une mise en situation de la session", async () => {
    mocks.prisma.practiceScenario.findFirst.mockResolvedValueOnce({
      id: "sc-1",
      title: "Coupure",
      theme: "Hémorragie externe",
      description: "Avant-bras",
      targetTechniqueIds: [],
      trainingSession: { type: "PSC" },
    });
    mocks.parseReport.mockResolvedValueOnce({
      sectionResults: {
        protection: { passed: true, comment: "Couteau écarté" },
      },
      validatedTechniqueIds: [],
      globalObservation: "Bon geste.",
    });

    const res = await parseEvaluationReportAction({
      sessionId: "sess-1",
      scenarioId: "sc-1",
      reportText: "A bien écarté le couteau et comprimé la plaie.",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.draft.globalObservation).toBe("Bon geste.");
    }
  });
});
