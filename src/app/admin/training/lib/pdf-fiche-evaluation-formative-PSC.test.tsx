import { describe, expect, it } from "vitest";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
} from "@/lib/document-builder";
import type { Inscription } from "../types";
import {
  FICHE_EVALUATION_BLOCKS,
  renderFicheEvaluationPDFBuffer,
} from "./pdf-fiche-evaluation-formative-PSC";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function sampleInscriptions(): Inscription[] {
  return [
    {
      id: "ins-1",
      traineeId: "t-1",
      trainingSessionId: "s-1",
      status: "présent",
      attestationResult: "acquis",
      trainee: {
        id: "t-1",
        civility: "Mme",
        firstName: "Marie",
        lastName: "Dupont",
        email: null,
        phone: null,
        dateOfBirth: new Date("1994-03-12T00:00:00Z"),
        birthPlace: "Lyon",
        address: null,
        organismeId: "org-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      emargements: [],
    },
    {
      id: "ins-2",
      traineeId: "t-2",
      trainingSessionId: "s-1",
      status: "présent",
      attestationResult: null,
      trainee: {
        id: "t-2",
        civility: "M.",
        firstName: "Lucas",
        lastName: "Martin",
        email: null,
        phone: null,
        dateOfBirth: new Date("1988-11-02T00:00:00Z"),
        birthPlace: "Grenoble",
        address: null,
        organismeId: "org-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      emargements: [],
    },
  ];
}

const SAMPLE_SESSION = {
  title: "Session PSC Exemple",
  location: "Lyon",
  startDate: new Date("2026-06-15T00:00:00Z"),
  slots: [],
  isFC: false,
};

const SAMPLE_FORMATEUR = { firstName: "Paul", lastName: "Durand" };

describe("pdf-fiche-evaluation-formative-PSC", () => {
  it("expose les 6 blocs de critères PSC réglementaires", () => {
    expect(FICHE_EVALUATION_BLOCKS).toHaveLength(6);
  });

  it("génère un PDF valide par défaut sans templateConfig (formation initiale et continue)", async () => {
    const initialBuf = await renderFicheEvaluationPDFBuffer({
      session: SAMPLE_SESSION,
      inscriptions: sampleInscriptions(),
      formateur: SAMPLE_FORMATEUR,
      organismeLogoBase64: PNG_1X1,
    });
    expect(initialBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(initialBuf.length).toBeGreaterThan(500);

    const fcBuf = await renderFicheEvaluationPDFBuffer({
      session: { ...SAMPLE_SESSION, isFC: true, startDate: null },
      inscriptions: sampleInscriptions().slice(0, 1),
      formateur: SAMPLE_FORMATEUR,
      organismeLogoBase64: "https://invalid.example/logo.png",
    });
    expect(fcBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("génère un PDF valide avec une charte Document Builder personnalisée", async () => {
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#dc2626";
    shared.theme.fontFamily = "Times-Roman";

    const buf = await renderFicheEvaluationPDFBuffer({
      session: SAMPLE_SESSION,
      inscriptions: sampleInscriptions().slice(0, 1),
      formateur: SAMPLE_FORMATEUR,
      organismeLogoBase64: PNG_1X1,
      templateConfig: resolveEffectiveChrome(shared, null),
      templateAssets: {},
      templateVariables: {
        "organisme.name": "Association Exemple",
        "organisme.city": "Lyon",
        "organisme.headerText": "Association Exemple\nLyon",
      },
    });

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(500);
  });

  it("génère un PDF sans boucle infinie même avec des zones extrêmes (header=120mm, footer=120mm)", async () => {
    const shared = createDefaultSharedBranding();
    shared.header.heightMm = 120;
    shared.footer.heightMm = 120;

    const buf = await renderFicheEvaluationPDFBuffer({
      session: SAMPLE_SESSION,
      inscriptions: sampleInscriptions().slice(0, 1),
      formateur: SAMPLE_FORMATEUR,
      organismeLogoBase64: PNG_1X1,
      templateConfig: resolveEffectiveChrome(shared, null),
    });

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("pré-remplit le thème, le formateur évaluateur, les croix Oui/Non et les observations par section", async () => {
    const { extractText } = await import("unpdf");
    const buf = await renderFicheEvaluationPDFBuffer({
      session: SAMPLE_SESSION,
      inscriptions: sampleInscriptions().slice(0, 1),
      formateur: SAMPLE_FORMATEUR,
      practiceData: {
        scenarios: [
          {
            id: "sc-1",
            trainingSessionId: "s-1",
            createdById: "u-1",
            createdByName: "Sophie Laurent",
            groupId: null,
            position: 0,
            title: "Coupure cuisine",
            theme: "Hémorragie externe — accident domestique",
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
            id: "ev-1",
            scenarioId: "sc-1",
            inscriptionId: "ins-1",
            evaluatorId: "u-1",
            evaluatorName: "Sophie Laurent",
            role: "sauveteur",
            status: "valide",
            sectionResults: {
              presence: { passed: true, comment: "Présente toute la journée" },
              protection: {
                passed: true,
                comment: "Couteau écarté rapidement",
              },
              secourir: {
                passed: true,
                comment: "Compression manuelle efficace",
              },
              alerter: { passed: false, comment: "Oubli de préciser l'étage" },
            },
            validatedTechniqueIds: [],
            globalObservation: "Très bonne attitude rassurante",
            evaluatedAt: "2026-12-03T11:00:00Z",
            updatedAt: "2026-12-03T11:00:00Z",
          },
        ],
        followUps: [],
      },
    });

    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("Hémorragie externe — accident domestique");
    expect(text).toContain("Sophie Laurent");
    expect(text).toContain("Couteau écarté rapidement");
    expect(text).toContain("Oubli de préciser l'étage");
    expect(text).toContain("Très bonne attitude rassurante");
  });
});
