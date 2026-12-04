import { describe, it, expect } from "vitest";
import { extractText } from "unpdf";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
} from "@/lib/document-builder";
import type { Inscription, Slot } from "../types";
import { generateAllFisePDFBuffer, generateFisePDFBuffer } from "./pdf-fise";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const baseSlots: Slot[] = [
  {
    id: "slot-1",
    label: "Jour 1",
    date: new Date("2026-06-15T09:00:00.000Z"),
    startTime: "09:00",
    endTime: "17:00",
    trainingSessionId: "sess-1",
  },
];

const sampleInscription = {
  id: "ins-1",
  traineeId: "tr-1",
  trainingSessionId: "sess-1",
  status: "présent",
  trainee: {
    id: "tr-1",
    civility: "Mme",
    firstName: "Marie",
    lastName: "Dupont",
    email: "marie@exemple.fr",
    phone: "0600000000",
    dateOfBirth: new Date("1994-03-12T00:00:00.000Z"),
    birthPlace: "Lyon",
    address: "12 rue des Secours",
    organismeId: "org-1",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
} as unknown as Inscription;

const formateur = { firstName: "Paul", lastName: "Durand" };

describe("pdf-fise (PSC, PSE1, PSE2)", () => {
  it("génère une FISE PSC valide sans templateConfig (rétrocompatibilité)", async () => {
    const buffer = await generateFisePDFBuffer(
      {
        title: "Formation PSC",
        type: "PSC",
        location: "Lyon",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      TINY_PNG
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("FICHE DE RENSEIGNEMENTS, DE SUIVI ET D'EVALUATION");
    expect(text).toContain("Dupont");
    expect(text).toContain("Marie");
    expect(text).toContain("Lyon");
  });

  it("applique la charte templateConfig sur FISE PSC sans dupliquer l'ancien en-tête", async () => {
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#b91c1c";
    shared.theme.fontFamily = "Courier";
    const templateConfig = resolveEffectiveChrome(shared);

    const buffer = await generateFisePDFBuffer(
      {
        title: "Formation PSC",
        type: "PSC",
        location: "Marseille",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      TINY_PNG,
      {
        headerLines: ["ANCIEN_ENTETE_A_MASQUER"],
        templateConfig,
        templateVariables: {
          "organisme.headerText": "Nouvel En-tête Organisme",
          "organisme.name": "Secours Sud",
          "organisme.city": "Marseille",
        },
      }
    );

    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("Nouvel En-tête Organisme");
    expect(text).toContain("Secours Sud — Marseille");
    expect(text).toContain("Page 1 / 1");
    expect(text).not.toContain("ANCIEN_ENTETE_A_MASQUER");
  });

  it("génère FISE PSE1 et PSE2 avec et sans templateConfig", async () => {
    const templateConfig = resolveEffectiveChrome(
      createDefaultSharedBranding()
    );

    const pse1Default = await generateFisePDFBuffer(
      {
        title: "PSE1",
        type: "PSE1",
        location: "Paris",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur
    );
    expect(pse1Default.subarray(0, 4).toString("latin1")).toBe("%PDF");

    const pse1Themed = await generateFisePDFBuffer(
      {
        title: "PSE1",
        type: "PSE1",
        location: "Paris",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      TINY_PNG,
      {
        templateConfig,
        templateVariables: {
          "organisme.headerText": "Charte PSE1",
          "organisme.name": "Org PSE1",
          "organisme.city": "Paris",
        },
      }
    );
    const { totalPages: pse1Pages, text: pse1Text } = await extractText(
      new Uint8Array(pse1Themed),
      { mergePages: false }
    );
    expect(pse1Pages).toBe(2);
    expect(pse1Text[0]).toContain("Charte PSE1");
    expect(pse1Text[1]).toContain(
      "Evaluation des techniques et procédures PSE 1"
    );

    const pse2Themed = await generateAllFisePDFBuffer(
      {
        title: "PSE2",
        type: "PSE2",
        location: "Toulouse",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      [sampleInscription],
      formateur,
      null,
      {
        templateConfig,
        templateVariables: {
          "organisme.headerText": "Charte PSE2",
          "organisme.name": "Org PSE2",
          "organisme.city": "Toulouse",
        },
      }
    );
    const { totalPages: pse2Pages, text: pse2Text } = await extractText(
      new Uint8Array(pse2Themed),
      { mergePages: false }
    );
    expect(pse2Pages).toBe(2);
    expect(pse2Text[0]).toContain("Charte PSE2");
    expect(pse2Text[1]).toContain(
      "EVALUATION DES TECHNIQUES ET PROCEDURES PSE2"
    );
  });

  it("génère PSE1 et PSE2 sans boucle infinie même avec des zones max (header=120mm, footer=120mm)", async () => {
    const shared = createDefaultSharedBranding();
    shared.header.heightMm = 120;
    shared.footer.heightMm = 120;
    const maxChromeConfig = resolveEffectiveChrome(shared);

    const pse2Max = await generateFisePDFBuffer(
      {
        title: "PSE2 Max Chrome",
        type: "PSE2",
        location: "Lyon",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      null,
      {
        templateConfig: maxChromeConfig,
        templateVariables: {
          "organisme.headerText": "En-tête 120mm",
          "organisme.name": "Org Max",
          "organisme.city": "Lyon",
        },
      }
    );
    expect(pse2Max.subarray(0, 4).toString("latin1")).toBe("%PDF");
    const { text: pse2MaxText } = await extractText(new Uint8Array(pse2Max), {
      mergePages: true,
    });
    expect(pse2MaxText).toContain("En-tête 120mm");
    expect(pse2MaxText).toContain(
      "EVALUATION DES TECHNIQUES ET PROCEDURES PSE2"
    );

    const pse1Max = await generateFisePDFBuffer(
      {
        title: "PSE1 Max Chrome",
        type: "PSE1",
        location: "Lyon",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      null,
      {
        templateConfig: maxChromeConfig,
        templateVariables: {
          "organisme.headerText": "En-tête 120mm",
          "organisme.name": "Org Max",
          "organisme.city": "Lyon",
        },
      }
    );
    expect(pse1Max.subarray(0, 4).toString("latin1")).toBe("%PDF");
    const { text: pse1MaxText } = await extractText(new Uint8Array(pse1Max), {
      mergePages: true,
    });
    expect(pse1MaxText).toContain("En-tête 120mm");
    expect(pse1MaxText).toContain(
      "Evaluation des techniques et procédures PSE 1"
    );
  });

  it("applique une grilleTemplateConfig distincte sur la page 2 (Grille PSE1) tout en gardant templateConfig en page 1", async () => {
    const page1Shared = createDefaultSharedBranding();
    page1Shared.header.blocks = [
      {
        id: "p1-h",
        type: "text",
        x: 12,
        y: 4,
        width: 180,
        height: 12,
        zIndex: 1,
        visible: true,
        content: "ENTETE_PAGE_1_FISE",
        fontSize: 10,
        fontWeight: "bold",
        italic: false,
        underline: false,
        align: "left",
        lineHeight: 1.2,
        borderWidth: 0,
        padding: 0,
      },
    ];
    const page2Shared = createDefaultSharedBranding();
    page2Shared.header.blocks = [
      {
        id: "p2-h",
        type: "text",
        x: 12,
        y: 4,
        width: 180,
        height: 12,
        zIndex: 1,
        visible: true,
        content: "ENTETE_PAGE_2_GRILLE",
        fontSize: 10,
        fontWeight: "bold",
        italic: false,
        underline: false,
        align: "left",
        lineHeight: 1.2,
        borderWidth: 0,
        padding: 0,
      },
    ];

    const buf = await generateFisePDFBuffer(
      {
        title: "PSE1",
        type: "PSE1",
        location: "Paris",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      null,
      {
        templateConfig: resolveEffectiveChrome(page1Shared),
        grilleTemplateConfig: resolveEffectiveChrome(page2Shared),
      }
    );

    const { totalPages, text } = await extractText(new Uint8Array(buf), {
      mergePages: false,
    });
    expect(totalPages).toBe(2);
    expect(text[0]).toContain("ENTETE_PAGE_1_FISE");
    expect(text[0]).not.toContain("ENTETE_PAGE_2_GRILLE");
    expect(text[1]).toContain("ENTETE_PAGE_2_GRILLE");
    expect(text[1]).not.toContain("ENTETE_PAGE_1_FISE");
  });

  it("pré-remplit la FISE PSC et la FISE PSE2 depuis les données de mises en situation", async () => {
    const pscBuf = await generateFisePDFBuffer(
      {
        title: "PSC",
        type: "PSC",
        location: "Lyon",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      null,
      {
        practiceData: {
          scenarios: [
            {
              id: "sc-psc",
              trainingSessionId: "sess-1",
              createdById: "u-1",
              createdByName: "Paul Durand",
              groupId: null,
              position: 0,
              title: "Malaise bureau",
              theme: "Malaise — douleur thoracique",
              description: null,
              expectedCriteria: null,
              targetTechniqueIds: [],
              source: "manual",
              createdAt: "2026-12-03T10:00:00Z",
              updatedAt: "2026-12-03T10:00:00Z",
            },
          ],
          evaluations: [
            {
              id: "ev-psc",
              scenarioId: "sc-psc",
              inscriptionId: "ins-1",
              evaluatorId: "u-1",
              evaluatorName: "Paul Durand",
              role: "sauveteur",
              status: "valide",
              sectionResults: { secourir: { passed: true, comment: "OK" } },
              validatedTechniqueIds: [],
              globalObservation: "Excellente posture de sauveteur",
              evaluatedAt: "2026-12-03T11:00:00Z",
              updatedAt: "2026-12-03T11:00:00Z",
            },
          ],
          followUps: [
            {
              id: "fu-psc",
              inscriptionId: "ins-1",
              attendedAllPhases: true,
              performedAllWorkshops: true,
              participatedInScenario: null,
              primaryScenarioTheme: null,
              certificateDelivered: true,
              workshopTechniqueIds: [],
              allTechniquesValidated: null,
              fiseObservations:
                "Très bonne participation tout au long du stage",
              updatedAt: "2026-12-03T12:00:00Z",
            },
          ],
        },
      }
    );

    const { text: pscText } = await extractText(new Uint8Array(pscBuf), {
      mergePages: true,
    });
    const normalizedPscText = pscText.replace(/\s+/g, " ");
    expect(normalizedPscText).toContain("Malaise — douleur thoracique");
    expect(normalizedPscText).toContain("[X] OUI");
    expect(normalizedPscText).toContain(
      "Très bonne participation tout au long du stage"
    );

    const pse2Buf = await generateFisePDFBuffer(
      {
        title: "PSE2",
        type: "PSE2",
        location: "Lyon",
        startDate: new Date("2026-06-15T00:00:00.000Z"),
        slots: baseSlots,
      },
      sampleInscription,
      formateur,
      null,
      {
        practiceData: {
          scenarios: [],
          evaluations: [],
          followUps: [
            {
              id: "fu-pse2",
              inscriptionId: "ins-1",
              attendedAllPhases: null,
              performedAllWorkshops: null,
              participatedInScenario: null,
              primaryScenarioTheme: null,
              certificateDelivered: null,
              workshopTechniqueIds: ["pse2.traumatismes.plan_dur"],
              allTechniquesValidated: false,
              fiseObservations: "Reste à valider le brancard cuillère",
              updatedAt: "2026-12-03T12:00:00Z",
            },
          ],
        },
      }
    );

    const { text: pse2Pages } = await extractText(new Uint8Array(pse2Buf), {
      mergePages: false,
    });
    expect(pse2Pages[1]).toContain("[X] NON");
    expect(pse2Pages[1]).toContain("Reste à valider le brancard cuillère");
  });
});
