import { describe, expect, it } from "vitest";
import { extractText } from "unpdf";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
} from "@/lib/document-builder";
import { EMARGEMENT_STATUS, type Inscription, type Slot } from "../types";
import { renderEmargementPDFBuffer } from "./pdf-emargement";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function makeSlots(count: number): Slot[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `slot-${i + 1}`,
    label: `Créneau ${i + 1}`,
    date: new Date(
      `2026-06-${String(10 + Math.floor(i / 2)).padStart(2, "0")}T00:00:00Z`
    ),
    startTime: i % 2 === 0 ? "09:00" : "13:30",
    endTime: i % 2 === 0 ? "12:30" : "17:00",
    trainingSessionId: "sess-1",
  }));
}

function makeInscriptions(count: number, slots: Slot[]): Inscription[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `ins-${i + 1}`,
    traineeId: `t-${i + 1}`,
    trainingSessionId: "sess-1",
    status: "présent",
    attestationResult: null,
    trainee: {
      id: `t-${i + 1}`,
      civility: i % 2 === 0 ? "Mme" : "M.",
      firstName: `Prénom${i + 1}`,
      lastName: `NOM${i + 1}`,
      email: null,
      phone: null,
      dateOfBirth: new Date("1995-05-01T00:00:00Z"),
      birthPlace: "Lyon",
      address: null,
      organismeId: "org-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    emargements: slots.map((slot, sIdx) => ({
      id: `em-${i}-${sIdx}`,
      inscriptionId: `ins-${i + 1}`,
      slotId: slot.id,
      validatedAt: null,
      status:
        (i + sIdx) % 3 === 0
          ? EMARGEMENT_STATUS.VALIDE
          : (i + sIdx) % 3 === 1
            ? EMARGEMENT_STATUS.ABSENT
            : EMARGEMENT_STATUS.EN_ATTENTE,
    })),
  }));
}

describe("pdf-emargement", () => {
  it("génère un PDF valide par défaut sans templateConfig avec les statuts Présent/Absent", async () => {
    const slots = makeSlots(2);
    const inscriptions = makeInscriptions(2, slots);

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session PSC", location: "Lyon", type: "PSC" },
      slots,
      inscriptions,
    });

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("FEUILLE D'ÉMARGEMENT");
    expect(text).toContain("Session PSC");
    expect(text).toContain("NOM1 Prénom1");
    expect(text).toContain("Présent");
    expect(text).toContain("Absent");
  });

  it("génère un PDF valide avec la charte Document Builder en paysage et cas extrême (12 créneaux x 25 stagiaires)", async () => {
    const slots = makeSlots(12);
    const inscriptions = makeInscriptions(25, slots);
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#0f766e";
    shared.theme.fontFamily = "Times-Roman";

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session PSE2", location: "Grenoble", type: "PSE2" },
      slots,
      inscriptions,
      organismeLogoBase64: PNG_1X1,
      templateConfig: resolveEffectiveChrome(shared, null, "emargement"),
      templateAssets: {},
      templateVariables: {
        "organisme.name": "Organisme Secours",
        "organisme.city": "Grenoble",
        "organisme.headerText": "Organisme Secours\nGrenoble",
      },
    });

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const { text, totalPages } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(totalPages).toBeGreaterThanOrEqual(2);
    expect(text).toContain("Organisme Secours");
    expect(text).toContain("NOM25 Prénom25");
  });
});
