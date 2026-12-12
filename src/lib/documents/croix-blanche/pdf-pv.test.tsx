import { describe, it, expect } from "vitest";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { extractText } from "unpdf";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
} from "@/lib/document-builder";
import type { Inscription } from "@/app/admin/training/types";
import { PvDocument } from "./pdf-pv";

function makeInscriptions(count: number): Inscription[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `ins-${idx + 1}`,
    traineeId: `tr-${idx + 1}`,
    trainingSessionId: "sess-pv",
    status: "présent",
    attestationResult: idx % 3 === 0 ? "non_acquis" : "acquis",
    trainee: {
      id: `tr-${idx + 1}`,
      civility: idx % 2 === 0 ? "Mme" : "M.",
      firstName: `Prenom${idx + 1}`,
      lastName: `NOM${idx + 1}`,
      email: `user${idx + 1}@exemple.fr`,
      phone: null,
      dateOfBirth: new Date("1995-05-10T00:00:00.000Z"),
      birthPlace: "Lyon",
      address: null,
      organismeId: "org-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  })) as unknown as Inscription[];
}

describe("PvDocument", () => {
  it("rend le PV par défaut sans templateConfig (rétrocompatibilité)", async () => {
    const buffer = await renderToBuffer(
      <PvDocument
        session={{
          title: "Session PSC",
          location: "Lyon",
          startDate: new Date("2026-06-15T00:00:00.000Z"),
          endDate: new Date("2026-06-15T00:00:00.000Z"),
          slots: [],
        }}
        inscriptions={makeInscriptions(3)}
        formateur={{ firstName: "Paul", lastName: "Durand" }}
        headerLines={["Comité Croix Blanche Rhône", "Délégation Lyon"]}
      />
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("PROCES VERBAL DE LA FORMATION");
    expect(text).toContain("Comité Croix Blanche Rhône");
    expect(text).toContain("NOM1");
    expect(text).toContain("NOM3");
    expect(text).toContain("Nombre de participants");
  });

  it("génère un PV multi-pages avec en-tête/pied répétés et tous les stagiaires préservés", async () => {
    const shared = createDefaultSharedBranding();
    shared.theme.fontFamily = "Times-Roman";
    shared.theme.primaryColor = "#0f766e";
    const templateConfig = resolveEffectiveChrome(shared, null, "pv");
    const inscriptions = makeInscriptions(28);

    const buffer = await renderToBuffer(
      <PvDocument
        session={{
          title: "Grande Session",
          location: "Bordeaux",
          startDate: new Date("2026-06-15T00:00:00.000Z"),
          endDate: new Date("2026-06-16T00:00:00.000Z"),
          slots: [],
        }}
        inscriptions={inscriptions}
        formateur={{ firstName: "Paul", lastName: "Durand" }}
        headerLines={["ANCIEN_SOUS_TITRE"]}
        templateConfig={templateConfig}
        templateVariables={{
          "organisme.headerText": "Croix Blanche Aquitaine",
          "organisme.name": "Croix Blanche Aquitaine",
          "organisme.city": "Bordeaux",
        }}
      />
    );

    const { totalPages, text: pages } = await extractText(
      new Uint8Array(buffer),
      { mergePages: false }
    );

    expect(totalPages).toBeGreaterThanOrEqual(2);
    pages.forEach((pageText, idx) => {
      expect(pageText).toContain("Croix Blanche Aquitaine");
      expect(pageText).toContain(`Page ${idx + 1} / ${totalPages}`);
    });

    const fullText = pages.join("\n");
    expect(fullText).not.toContain("ANCIEN_SOUS_TITRE");
    expect(fullText).toContain("NOM1");
    expect(fullText).toContain("NOM28");
    expect(fullText).toContain("Nombre de participants");
  });

  it("masque l'en-tête legacy quand templateConfig définit header.heightMm = 0", async () => {
    const shared = createDefaultSharedBranding();
    shared.header.heightMm = 0;

    const buffer = await renderToBuffer(
      <PvDocument
        session={{
          title: "Session Sans Entête",
          location: "Lyon",
          startDate: new Date("2026-06-15T00:00:00.000Z"),
          endDate: new Date("2026-06-15T00:00:00.000Z"),
          slots: [],
        }}
        inscriptions={makeInscriptions(2)}
        formateur={{ firstName: "Paul", lastName: "Durand" }}
        headerLines={["ENTETE_LEGACY_MASQUE"]}
        templateConfig={resolveEffectiveChrome(shared)}
      />
    );

    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("PROCES VERBAL DE LA FORMATION");
    expect(text).not.toContain("ENTETE_LEGACY_MASQUE");
  });
});
