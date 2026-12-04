import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContentMock = vi.fn();

vi.mock("./client", () => ({
  GEMINI_MODEL: "gemini-2.5-pro",
  getAiClient: () => ({
    models: {
      generateContent: generateContentMock,
    },
  }),
  retryWithBackoff: <T>(fn: () => Promise<T>) => fn(),
}));

import {
  buildGenerateScenarioIdeasPrompt,
  buildParseReportPrompt,
  buildStructureScenarioPrompt,
  generatePracticeScenarioIdeasWithAi,
  parseEvaluationReportWithAi,
  structurePracticeScenarioWithAi,
} from "./practice-scenarios";

describe("gemini/practice-scenarios", () => {
  beforeEach(() => {
    generateContentMock.mockReset();
  });

  it("construit des prompts fidèles au niveau sans PII", () => {
    const pscPrompt = buildGenerateScenarioIdeasPrompt({
      sessionType: "PSC",
      topic: "Brûlure",
      environment: "Domicile",
      count: 2,
      existingThemes: ["Hémorragie externe"],
      missingTechniqueIds: [],
      referencielTopics: [{ chapter: "Plaies", title: "Brûlure thermique" }],
    });
    expect(pscPrompt).toContain("PSC");
    expect(pscPrompt).toContain("Brûlure");
    expect(pscPrompt).toContain("Hémorragie externe");

    const psePrompt = buildStructureScenarioPrompt({
      sessionType: "PSE1",
      rawText: "Chute en vélo avec fracture ouverte du bras.",
    });
    expect(psePrompt).toContain("pse1.urgences.compression_manuelle");

    const reportPrompt = buildParseReportPrompt({
      sessionType: "PSC",
      scenarioTitle: "Coupure",
      scenarioTheme: "Hémorragie externe",
      scenarioDescription: "Avant-bras",
      targetTechniqueIds: [],
      reportText: "A bien protégé mais oublié l'alerte.",
    });
    expect(reportPrompt).toContain("A bien protégé");
  });

  it("génère des idées et filtre les identifiants hallucinés", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        scenarios: [
          {
            title: "Chute scooter",
            theme: "Traumatisme du rachis",
            description: "Victime casquée au sol.",
            expectedCriteria: [
              { sectionId: "protection_securite", expected: "Balisage + EPI" },
              { sectionId: "section_inexistante", expected: "Ignoré" },
            ],
            targetTechniqueIds: [
              "pse1.traumatismes.retrait_casque",
              "pse1.hallucinee.fake",
            ],
          },
        ],
      }),
    });

    const ideas = await generatePracticeScenarioIdeasWithAi({
      sessionType: "PSE1",
      count: 1,
      existingThemes: [],
      missingTechniqueIds: ["pse1.traumatismes.retrait_casque"],
      referencielTopics: [],
    });

    expect(ideas).toHaveLength(1);
    expect(ideas[0].expectedCriteria).toEqual({
      protection_securite: "Balisage + EPI",
    });
    expect(ideas[0].targetTechniqueIds).toEqual([
      "pse1.traumatismes.retrait_casque",
    ]);
  });

  it("structure un texte libre en scénario PSC propre", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        title: "Coupure garage",
        theme: "Hémorragie externe — accident de bricolage",
        description: "Victime coupée à l'avant-bras avec une scie.",
        expectedCriteria: [
          { sectionId: "protection", expected: "Éloigner la scie" },
          { sectionId: "secourir", expected: "Compression manuelle" },
        ],
        targetTechniqueIds: ["pse1.urgences.garrot"],
      }),
    });

    const result = await structurePracticeScenarioWithAi({
      sessionType: "PSC",
      rawText: "Un bricoleur se coupe avec une scie dans le garage.",
    });

    expect(result.theme).toBe("Hémorragie externe — accident de bricolage");
    expect(result.targetTechniqueIds).toEqual([]);
    expect(result.expectedCriteria.protection).toBe("Éloigner la scie");
  });

  it("analyse un compte-rendu libre et pré-remplit sections + techniques valides", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        sections: [
          {
            sectionId: "protection_securite",
            passed: true,
            comment: "Gants portés et périmètre sécurisé",
          },
          {
            sectionId: "alerte_transmission",
            passed: false,
            comment: "Bilan incomplet",
          },
          {
            sectionId: "inconnue",
            passed: true,
            comment: "Ignorée",
          },
        ],
        validatedTechniqueIds: [
          "pse1.urgences.compression_manuelle",
          "fake.tech",
        ],
        globalObservation:
          "Bonne prise en charge initiale, bilan à structurer.",
      }),
    });

    const draft = await parseEvaluationReportWithAi({
      sessionType: "PSE1",
      scenarioTitle: "Atelier",
      scenarioTheme: "Hémorragie externe",
      scenarioDescription: null,
      targetTechniqueIds: ["pse1.urgences.compression_manuelle"],
      reportText:
        "A bien mis ses gants et comprimé la plaie mais le bilan au 15 était incomplet.",
    });

    expect(draft.sectionResults).toEqual({
      protection_securite: {
        passed: true,
        comment: "Gants portés et périmètre sécurisé",
      },
      alerte_transmission: {
        passed: false,
        comment: "Bilan incomplet",
      },
    });
    expect(draft.validatedTechniqueIds).toEqual([
      "pse1.urgences.compression_manuelle",
    ]);
    expect(draft.globalObservation).toContain("Bonne prise en charge");
  });
});
