import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireOrganismeMock, prismaMock } = vi.hoisted(() => ({
  requireOrganismeMock: vi.fn(),
  prismaMock: {
    trainingSession: { findFirst: vi.fn() },
    practiceScenario: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    practiceEvaluation: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    traineePracticeFollowUp: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    inscription: { findUnique: vi.fn() },
    member: { findFirst: vi.fn() },
  },
}));

vi.mock("@/lib/context", () => ({
  requireOrganisme: () => requireOrganismeMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

import {
  createPracticeScenario,
  getSessionPracticeData,
  toggleTraineeWorkshopTechnique,
  upsertPracticeEvaluation,
} from "./practice";

const AUTH_USER = {
  id: "user-1",
  organismeId: "org-1",
  firstName: "Paul",
  lastName: "Durand",
  email: "paul@test.fr",
};

describe("actions/practice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireOrganismeMock.mockResolvedValue(AUTH_USER);
  });

  it("refuse l'accès à une session d'un autre organisme", async () => {
    prismaMock.trainingSession.findFirst.mockResolvedValueOnce(null);
    await expect(getSessionPracticeData("sess-other")).rejects.toThrow(
      "Session introuvable"
    );
  });

  it("bloque la création de scénario sur une session clôturée", async () => {
    prismaMock.trainingSession.findFirst.mockResolvedValueOnce({
      id: "sess-1",
      type: "PSC",
      status: "terminée",
      organismeId: "org-1",
      groups: [],
    });

    await expect(
      createPracticeScenario("sess-1", {
        title: "Test",
        theme: "Hémorragie",
      })
    ).rejects.toThrow("Impossible de modifier une session clôturée");
  });

  it("crée un scénario en filtrant les techniques invalides", async () => {
    prismaMock.trainingSession.findFirst.mockResolvedValueOnce({
      id: "sess-1",
      type: "PSE1",
      status: "en_cours",
      organismeId: "org-1",
      groups: [{ id: "grp-1" }],
    });
    prismaMock.practiceScenario.findFirst.mockResolvedValueOnce({
      position: 1,
    });
    const now = new Date("2026-12-03T10:00:00Z");
    prismaMock.practiceScenario.create.mockResolvedValueOnce({
      id: "sc-2",
      trainingSessionId: "sess-1",
      createdById: "user-1",
      createdBy: {
        firstName: "Paul",
        lastName: "Durand",
        email: "paul@test.fr",
      },
      groupId: "grp-1",
      position: 2,
      title: "Hémorragie atelier",
      theme: "Hémorragie externe",
      description: "Desc",
      expectedCriteria: null,
      targetTechniqueIds: ["pse1.urgences.garrot"],
      source: "manual",
      createdAt: now,
      updatedAt: now,
    });

    const created = await createPracticeScenario("sess-1", {
      title: "Hémorragie atelier",
      theme: "Hémorragie externe",
      description: "Desc",
      groupId: "grp-1",
      targetTechniqueIds: ["pse1.urgences.garrot", "invalid.tech"],
    });

    expect(prismaMock.practiceScenario.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          position: 2,
          targetTechniqueIds: ["pse1.urgences.garrot"],
        }),
      })
    );
    expect(created.createdByName).toBe("Durand Paul");
  });

  it("nettoie les sections et techniques lors d'un upsertPracticeEvaluation", async () => {
    const now = new Date("2026-12-03T11:00:00Z");
    prismaMock.practiceScenario.findUnique.mockResolvedValueOnce({
      id: "sc-1",
      trainingSession: {
        id: "sess-1",
        type: "PSC",
        status: "en_cours",
        organismeId: "org-1",
      },
    });
    prismaMock.inscription.findUnique.mockResolvedValueOnce({
      id: "ins-1",
      trainingSessionId: "sess-1",
    });
    prismaMock.practiceEvaluation.upsert.mockResolvedValueOnce({
      id: "ev-1",
      scenarioId: "sc-1",
      inscriptionId: "ins-1",
      evaluatorId: "user-1",
      evaluator: {
        firstName: "Paul",
        lastName: "Durand",
        email: "paul@test.fr",
      },
      role: "sauveteur",
      status: "valide",
      sectionResults: {
        protection: { passed: true, comment: "OK" },
      },
      validatedTechniqueIds: [],
      globalObservation: "Très bien",
      evaluatedAt: now,
      updatedAt: now,
    });

    const saved = await upsertPracticeEvaluation({
      scenarioId: "sc-1",
      inscriptionId: "ins-1",
      role: "sauveteur",
      status: "valide",
      sectionResults: {
        protection: { passed: true, comment: "OK" },
        fake_section: { passed: true, comment: "Ignoré" },
      },
      validatedTechniqueIds: ["pse1.urgences.garrot"],
      globalObservation: "Très bien",
    });

    expect(prismaMock.practiceEvaluation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          sectionResults: { protection: { passed: true, comment: "OK" } },
          validatedTechniqueIds: [],
        }),
      })
    );
    expect(saved.status).toBe("valide");
  });

  it("bascule une technique atelier PSE2 et rejette une technique hors niveau", async () => {
    prismaMock.inscription.findUnique.mockResolvedValueOnce({
      id: "ins-1",
      trainingSession: {
        type: "PSE2",
        status: "en_cours",
        organismeId: "org-1",
      },
      practiceFollowUp: { workshopTechniqueIds: [] },
    });

    await expect(
      toggleTraineeWorkshopTechnique("ins-1", "pse1.urgences.garrot", true)
    ).rejects.toThrow("Technique invalide pour ce niveau de formation");

    const now = new Date("2026-12-03T12:00:00Z");
    prismaMock.inscription.findUnique.mockResolvedValueOnce({
      id: "ins-1",
      trainingSession: {
        type: "PSE2",
        status: "en_cours",
        organismeId: "org-1",
      },
      practiceFollowUp: { workshopTechniqueIds: [] },
    });
    prismaMock.traineePracticeFollowUp.upsert.mockResolvedValueOnce({
      id: "fu-1",
      inscriptionId: "ins-1",
      attendedAllPhases: null,
      performedAllWorkshops: null,
      participatedInScenario: null,
      primaryScenarioTheme: null,
      certificateDelivered: null,
      workshopTechniqueIds: ["pse2.traumatismes.plan_dur"],
      allTechniquesValidated: null,
      fiseObservations: null,
      updatedAt: now,
    });

    const res = await toggleTraineeWorkshopTechnique(
      "ins-1",
      "pse2.traumatismes.plan_dur",
      true
    );
    expect(res.workshopTechniqueIds).toEqual(["pse2.traumatismes.plan_dur"]);
  });
});
