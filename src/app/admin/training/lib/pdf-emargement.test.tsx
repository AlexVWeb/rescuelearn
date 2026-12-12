import { describe, expect, it } from "vitest";
import { extractText } from "unpdf";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
} from "@/lib/document-builder";
import {
  EMARGEMENT_STATUS,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "../types";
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

  it("affiche une section Formateurs sous les stagiaires avec leurs statuts Présent/Absent", async () => {
    const slots = makeSlots(2);
    const formateurs: SessionFormateurUser[] = [
      {
        id: "f-1",
        firstName: "Paul",
        lastName: "DURAND",
        email: "paul@secours.fr",
      },
      {
        id: "f-2",
        firstName: "Claire",
        lastName: "BERNARD",
        email: "claire@secours.fr",
      },
    ];
    slots[0].formateurEmargements = [
      {
        id: "fem-1",
        userId: "f-1",
        slotId: slots[0].id,
        status: EMARGEMENT_STATUS.VALIDE,
        validatedAt: new Date("2026-06-10T09:05:00Z"),
        user: formateurs[0],
      },
      {
        id: "fem-2",
        userId: "f-2",
        slotId: slots[0].id,
        status: EMARGEMENT_STATUS.ABSENT,
        validatedAt: null,
        user: formateurs[1],
      },
    ];
    const inscriptions = makeInscriptions(2, slots);

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session PSC", location: "Lyon", type: "PSC" },
      slots,
      inscriptions,
      formateurs,
    });

    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    const lastTraineeIndex = text.indexOf("NOM2 Prénom2");
    const formateursHeaderIndex = text.indexOf("Formateurs");
    const firstFormateurIndex = text.indexOf("DURAND Paul");

    expect(lastTraineeIndex).toBeGreaterThan(-1);
    expect(formateursHeaderIndex).toBeGreaterThan(lastTraineeIndex);
    expect(firstFormateurIndex).toBeGreaterThan(formateursHeaderIndex);
    expect(text).toContain("BERNARD Claire");
  });

  it("inclut un formateur historique retiré s'il a déjà émargé sur au moins un créneau", async () => {
    const slots = makeSlots(2);
    const currentFormateur: SessionFormateurUser = {
      id: "f-1",
      firstName: "Paul",
      lastName: "DURAND",
      email: "paul@secours.fr",
    };
    const removedSigned: SessionFormateurUser = {
      id: "f-old",
      firstName: "Marc",
      lastName: "ANCIEN",
      email: "marc@secours.fr",
    };
    const removedPending: SessionFormateurUser = {
      id: "f-pending",
      firstName: "Luc",
      lastName: "INACTIF",
      email: "luc@secours.fr",
    };
    slots[0].formateurEmargements = [
      {
        id: "fem-old",
        userId: removedSigned.id,
        slotId: slots[0].id,
        status: EMARGEMENT_STATUS.VALIDE,
        validatedAt: new Date(),
        user: removedSigned,
      },
      {
        id: "fem-pending",
        userId: removedPending.id,
        slotId: slots[0].id,
        status: EMARGEMENT_STATUS.EN_ATTENTE,
        validatedAt: null,
        user: removedPending,
      },
    ];

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session PSE1", location: "Lyon", type: "PSE1" },
      slots,
      inscriptions: makeInscriptions(1, slots),
      formateurs: [currentFormateur],
    });

    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("DURAND Paul");
    expect(text).toContain("ANCIEN Marc");
    expect(text).not.toContain("INACTIF Luc");
  });

  it("conserve dans le PDF un formateur dont le compte User a été supprimé via formateurName (#6)", async () => {
    const slots = makeSlots(2);
    slots[0].formateurEmargements = [
      {
        id: "fem-deleted",
        userId: null,
        slotId: slots[0].id,
        status: EMARGEMENT_STATUS.VALIDE,
        validatedAt: new Date(),
        formateurName: "SUPPRIME Ancien",
        user: null,
      },
    ];

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session Archive", location: "Lyon", type: "PSC" },
      slots,
      inscriptions: makeInscriptions(1, slots),
      formateurs: [],
    });

    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("Formateurs");
    expect(text).toContain("SUPPRIME Ancien");
    expect(text).toContain("Présent");
  });

  it("gère le cas extrême multi-pages avec 12 créneaux, 25 stagiaires et 3 formateurs", async () => {
    const slots = makeSlots(12);
    const formateurs: SessionFormateurUser[] = Array.from(
      { length: 3 },
      (_, i) => ({
        id: `f-${i + 1}`,
        firstName: `PrénomF${i + 1}`,
        lastName: `FORMATEUR${i + 1}`,
        email: `f${i + 1}@secours.fr`,
      })
    );
    slots[0].formateurEmargements = formateurs.map((f, idx) => ({
      id: `fem-${idx}`,
      userId: f.id,
      slotId: slots[0].id,
      status: EMARGEMENT_STATUS.VALIDE,
      validatedAt: new Date(),
      user: f,
    }));

    const buf = await renderEmargementPDFBuffer({
      session: { title: "Session PSE2", location: "Grenoble", type: "PSE2" },
      slots,
      inscriptions: makeInscriptions(25, slots),
      formateurs,
    });

    const { text, totalPages } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(totalPages).toBeGreaterThanOrEqual(2);
    expect(text).toContain("NOM25 Prénom25");
    expect(text).toContain("Formateurs");
    expect(text).toContain("FORMATEUR3 PrénomF3");
  });
});
