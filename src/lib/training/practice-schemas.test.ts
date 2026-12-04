import { describe, expect, it } from "vitest";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_ROLE,
  PRACTICE_SOURCE,
  PSC_EVALUATION_SECTIONS,
  PSE1_TECHNIQUES,
  PSE2_TECHNIQUES,
} from "./practice-grids";
import {
  computeSectionScore,
  createPracticeScenarioSchema,
  findMissingTechniquesForGroup,
  inferAttendanceFromEmargements,
  parseExpectedCriteria,
  parseSectionResults,
  resolvePscFiseData,
  resolvePseFiseData,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type TraineePracticeFollowUpItem,
} from "./practice-schemas";

const BASE_SCENARIO: PracticeScenarioItem = {
  id: "sc-1",
  trainingSessionId: "sess-1",
  createdById: "u-1",
  createdByName: "Paul Durand",
  groupId: null,
  position: 0,
  title: "Coupure cuisine",
  theme: "Hémorragie externe — accident domestique",
  description: "Coupure avant-bras",
  expectedCriteria: { protection: "Écarter le couteau" },
  targetTechniqueIds: [],
  source: PRACTICE_SOURCE.MANUAL,
  createdAt: "2026-12-03T10:00:00.000Z",
  updatedAt: "2026-12-03T10:00:00.000Z",
};

function makeEvaluation(
  overrides: Partial<PracticeEvaluationItem> = {}
): PracticeEvaluationItem {
  return {
    id: "ev-1",
    scenarioId: "sc-1",
    inscriptionId: "ins-1",
    evaluatorId: "u-1",
    evaluatorName: "Paul Durand",
    role: PRACTICE_ROLE.SAUVETEUR,
    status: PRACTICE_EVALUATION_STATUS.VALIDE,
    sectionResults: {
      presence: { passed: true, comment: "" },
      protection: { passed: true, comment: "Couteau écarté" },
      secourir: { passed: true, comment: "Bonne compression" },
      alerter: { passed: false, comment: "Adresse incomplète" },
    },
    validatedTechniqueIds: [],
    globalObservation: "Bon passage global",
    evaluatedAt: "2026-12-03T11:00:00.000Z",
    updatedAt: "2026-12-03T11:00:00.000Z",
    ...overrides,
  };
}

describe("practice-schemas", () => {
  it("valide le schéma de création de scénario et rejette les champs vides", () => {
    expect(
      createPracticeScenarioSchema.safeParse({
        title: "  Chute escalier ",
        theme: "Traumatisme membre",
      }).success
    ).toBe(true);
    expect(
      createPracticeScenarioSchema.safeParse({ title: "", theme: "Test" })
        .success
    ).toBe(false);
  });

  it("parse proprement sectionResults et expectedCriteria même si malformés", () => {
    expect(parseSectionResults(null)).toEqual({});
    expect(
      parseSectionResults({ secourir: { passed: true, comment: "OK" } })
    ).toEqual({ secourir: { passed: true, comment: "OK" } });
    expect(parseExpectedCriteria(null)).toBeNull();
    expect(parseExpectedCriteria({ protection: "Gants" })).toEqual({
      protection: "Gants",
    });
  });

  it("calcule le score des sections", () => {
    const ev = makeEvaluation();
    expect(
      computeSectionScore(ev.sectionResults, PSC_EVALUATION_SECTIONS)
    ).toEqual({
      passedCount: 3,
      failedCount: 1,
      answeredCount: 4,
      total: 6,
    });
  });

  it("infère la présence depuis les émargements", () => {
    expect(inferAttendanceFromEmargements([], [])).toBeNull();
    expect(
      inferAttendanceFromEmargements(
        [
          { slotId: "s1", status: "validé" },
          { slotId: "s2", status: "validé" },
        ],
        ["s1", "s2"]
      )
    ).toBe(true);
    expect(
      inferAttendanceFromEmargements(
        [
          { slotId: "s1", status: "validé" },
          { slotId: "s2", status: "absent" },
        ],
        ["s1", "s2"]
      )
    ).toBe(false);
    expect(
      inferAttendanceFromEmargements(
        [{ slotId: "s1", status: "validé" }],
        ["s1", "s2"]
      )
    ).toBeNull();
  });

  it("consolide les données FISE PSC (auto + surcharges manuelles + rôle victime exclu)", () => {
    const scenariosById = new Map([[BASE_SCENARIO.id, BASE_SCENARIO]]);
    const ev = makeEvaluation();
    const followUp: TraineePracticeFollowUpItem = {
      id: "fu-1",
      inscriptionId: "ins-1",
      attendedAllPhases: null,
      performedAllWorkshops: true,
      participatedInScenario: null,
      primaryScenarioTheme: null,
      certificateDelivered: null,
      workshopTechniqueIds: [],
      allTechniquesValidated: null,
      fiseObservations: null,
      updatedAt: "2026-12-03T11:30:00.000Z",
    };

    const resolved = resolvePscFiseData({
      emargements: [{ slotId: "s1", status: "validé" }],
      slotIds: ["s1"],
      attestationResult: null,
      evaluations: [ev],
      scenariosById,
      followUp,
    });

    expect(resolved).toEqual({
      attendedAllPhases: true,
      performedAllWorkshops: true,
      participatedInScenario: true,
      scenarioTheme: "Hémorragie externe — accident domestique",
      certificateDelivered: true,
      observations: "Bon passage global",
    });

    // Un stagiaire uniquement "victime" ne valide pas le critère de mise en situation
    const victimOnly = resolvePscFiseData({
      emargements: [],
      slotIds: [],
      evaluations: [makeEvaluation({ role: PRACTICE_ROLE.VICTIME })],
      scenariosById,
      followUp: null,
    });
    expect(victimOnly.participatedInScenario).toBeNull();
    expect(victimOnly.scenarioTheme).toBe("");
  });

  it("consolide les techniques PSE1/PSE2 (union ateliers + cas concrets) et détecte les manquantes", () => {
    const allPse2Ids = PSE2_TECHNIQUES.map((t) => t.id);
    const half = Math.floor(allPse2Ids.length / 2);

    const followUp: TraineePracticeFollowUpItem = {
      id: "fu-2",
      inscriptionId: "ins-1",
      attendedAllPhases: null,
      performedAllWorkshops: null,
      participatedInScenario: null,
      primaryScenarioTheme: null,
      certificateDelivered: null,
      workshopTechniqueIds: [...allPse2Ids.slice(0, half), "id.invalide"],
      allTechniquesValidated: null,
      fiseObservations: "Très bon niveau",
      updatedAt: "2026-12-03T12:00:00.000Z",
    };

    const ev = makeEvaluation({
      role: PRACTICE_ROLE.CHEF_EQUIPE,
      validatedTechniqueIds: allPse2Ids.slice(half),
    });

    const pse2 = resolvePseFiseData({
      level: "PSE2",
      evaluations: [ev],
      followUp,
    });
    expect(pse2.validatedCount).toBe(PSE2_TECHNIQUES.length);
    expect(pse2.allTechniquesValidated).toBe(true);
    expect(pse2.observations).toBe("Très bon niveau");

    const missing = findMissingTechniquesForGroup({
      sessionType: "PSE1",
      inscriptionIds: ["ins-1", "ins-2"],
      evaluations: [
        makeEvaluation({
          inscriptionId: "ins-1",
          validatedTechniqueIds: [PSE1_TECHNIQUES[0].id],
        }),
      ],
      followUps: [],
    });
    expect(missing).toHaveLength(PSE1_TECHNIQUES.length);
    // La technique validée par 1 seul stagiaire passe après celles manquantes chez les 2
    expect(missing[missing.length - 1]).toBe(PSE1_TECHNIQUES[0].id);
  });
});
