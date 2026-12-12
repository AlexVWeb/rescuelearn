import { describe, expect, it } from "vitest";
import {
  PRACTICE_ROLE,
  PSC_EVALUATION_SECTIONS,
  PSE1_TECHNIQUES,
  PSE2_TECHNIQUES,
  PSE_EVALUATION_SECTIONS,
  getAvailableRolesForSessionType,
  getPracticeSectionsForSessionType,
  getTechniqueSectionsForPseLevel,
  getTechniquesForPseLevel,
  getValidSectionIdsForSessionType,
  getValidTechniqueIdsForSessionType,
  isPseSessionType,
} from "./practice-grids";
import {
  PRACTICE_SCENARIO_LIBRARY,
  filterPracticeLibrary,
} from "./practice-library";

describe("practice-grids", () => {
  it("expose les 6 blocs PSC et les 6 sections PSE avec des identifiants uniques", () => {
    expect(PSC_EVALUATION_SECTIONS).toHaveLength(6);
    expect(PSE_EVALUATION_SECTIONS).toHaveLength(6);
    expect(new Set(PSC_EVALUATION_SECTIONS.map((s) => s.id)).size).toBe(6);
    expect(new Set(PSE_EVALUATION_SECTIONS.map((s) => s.id)).size).toBe(6);
  });

  it("expose exactement 61 techniques PSE1 et 18 techniques PSE2 sans doublon", () => {
    expect(PSE1_TECHNIQUES).toHaveLength(61);
    expect(PSE2_TECHNIQUES).toHaveLength(18);
    expect(new Set(PSE1_TECHNIQUES.map((t) => t.id)).size).toBe(61);
    expect(new Set(PSE2_TECHNIQUES.map((t) => t.id)).size).toBe(18);
  });

  it("résout les sections, techniques et rôles selon le type de session", () => {
    expect(isPseSessionType("PSE1")).toBe(true);
    expect(isPseSessionType("PSE2")).toBe(true);
    expect(isPseSessionType("PSC")).toBe(false);

    expect(getPracticeSectionsForSessionType("PSC")).toBe(
      PSC_EVALUATION_SECTIONS
    );
    expect(getPracticeSectionsForSessionType("PSE1")).toBe(
      PSE_EVALUATION_SECTIONS
    );
    expect(getTechniquesForPseLevel("PSE1")).toHaveLength(61);
    expect(getTechniquesForPseLevel("PSE2")).toHaveLength(18);
    expect(getTechniqueSectionsForPseLevel("PSE1").length).toBeGreaterThan(5);
    expect(getTechniqueSectionsForPseLevel("PSE2")).toHaveLength(2);

    expect(getValidTechniqueIdsForSessionType("PSC").size).toBe(0);
    expect(getValidTechniqueIdsForSessionType("PSE1").size).toBe(61);
    expect(getValidSectionIdsForSessionType("PSC").has("protection")).toBe(
      true
    );

    expect(getAvailableRolesForSessionType("PSC")).toEqual([
      PRACTICE_ROLE.SAUVETEUR,
      PRACTICE_ROLE.VICTIME,
    ]);
    expect(getAvailableRolesForSessionType("PSE2")).toEqual([
      PRACTICE_ROLE.CHEF_EQUIPE,
      PRACTICE_ROLE.EQUIPIER,
      PRACTICE_ROLE.VICTIME,
    ]);
  });
});

describe("practice-library", () => {
  it("référence uniquement des sectionIds et techniqueIds valides", () => {
    const pscSections = getValidSectionIdsForSessionType("PSC");
    const pseSections = getValidSectionIdsForSessionType("PSE1");
    const pse1Techs = getValidTechniqueIdsForSessionType("PSE1");
    const pse2Techs = getValidTechniqueIdsForSessionType("PSE2");

    for (const idea of PRACTICE_SCENARIO_LIBRARY) {
      const isPse =
        idea.levels.includes("PSE1") || idea.levels.includes("PSE2");
      const allowedSections = isPse ? pseSections : pscSections;
      for (const secId of Object.keys(idea.expectedCriteria)) {
        expect(allowedSections.has(secId)).toBe(true);
      }
      if (idea.levels.includes("PSE1")) {
        for (const techId of idea.targetTechniqueIds) {
          expect(pse1Techs.has(techId)).toBe(true);
        }
      }
      if (idea.levels.includes("PSE2")) {
        for (const techId of idea.targetTechniqueIds) {
          expect(pse2Techs.has(techId)).toBe(true);
        }
      }
    }
  });

  it("filtre par niveau, catégorie, décor, thèmes exclus et priorise les techniques manquantes", () => {
    const pscIdeas = filterPracticeLibrary({ sessionType: "PSC" });
    expect(pscIdeas.length).toBeGreaterThan(0);
    expect(pscIdeas.every((i) => i.levels.includes("PSC"))).toBe(true);

    const excluded = filterPracticeLibrary({
      sessionType: "PSC",
      excludeThemes: [pscIdeas[0].theme],
    });
    expect(excluded.find((i) => i.id === pscIdeas[0].id)).toBeUndefined();

    const byCat = filterPracticeLibrary({
      sessionType: "PSC",
      category: "Hémorragie",
      environment: "Domicile",
    });
    expect(byCat.length).toBeGreaterThan(0);
    expect(byCat.every((i) => i.category === "Hémorragie")).toBe(true);

    const pse1Ranked = filterPracticeLibrary({
      sessionType: "PSE1",
      missingTechniqueIds: [
        "pse1.traumatismes.retrait_casque",
        "pse1.traumatismes.collier_cervical",
        "pse1.traumatismes.attelle_depression",
      ],
    });
    expect(pse1Ranked[0].id).toBe("pse1-trauma-scooter");
  });
});
