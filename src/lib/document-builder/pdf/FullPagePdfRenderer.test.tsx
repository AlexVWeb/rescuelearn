import React from "react";
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { extractText } from "unpdf";
import { createDefaultAttestationLayout } from "@/lib/document-builder";
import { FullPagePdfDocument } from "./FullPagePdfRenderer";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("FullPagePdfRenderer", () => {
  it("rend une page complète avec variables interpolées et bloc signature", async () => {
    const layout = createDefaultAttestationLayout();
    layout.theme.primaryColor = "#b91c1c";

    const buf = await renderToBuffer(
      <FullPagePdfDocument
        layout={layout}
        logoBase64={PNG_1X1}
        pages={[
          {
            key: "p1",
            variables: {
              "organisme.headerText": "Centre Secours Lyon",
              "formateur.fullName": "Paul Durand",
              "stagiaire.fullName": "Marie Dupont",
              "session.title": "PSC1",
              "session.location": "Lyon",
              "session.dates": "15/06/2026",
              "session.horaires": "09:00 - 17:00",
              "session.durationLabel": "7 heures",
              "attestation.resultLabel": "Acquis",
              "attestation.validatedAt": "15/06/2026",
            },
            signature: {
              imageDataUrl: PNG_1X1,
              signerName: "Signé électroniquement par Paul Durand",
              signedAtLabel: "le 15/06/2026 à 17h30",
              reference: "sig-xyz",
            },
          },
        ]}
      />
    );

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("ATTESTATION DE FIN DE FORMATION");
    expect(text).toContain("Centre Secours Lyon");
    expect(text).toContain("Marie Dupont");
    expect(text).toContain("sig-xyz");
    expect(text).toContain("☐ Action de préformation");
    expect(text).toContain("☑ Action d'acquisition");
    expect(text).toContain("☐ Action de prévention.");
  });

  it("supporte l'orientation paysage", async () => {
    const layout = createDefaultAttestationLayout();
    layout.orientation = "landscape";

    const buf = await renderToBuffer(
      <FullPagePdfDocument
        layout={layout}
        pages={[{ key: "p1", variables: { "stagiaire.fullName": "Lucas" } }]}
      />
    );
    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("embarque la police locale LiberationSans (haute fidélité) sans erreur", async () => {
    const layout = createDefaultAttestationLayout();
    layout.theme.fontFamily = "LiberationSans";

    const buf = await renderToBuffer(
      <FullPagePdfDocument
        layout={layout}
        pages={[
          {
            key: "p1",
            variables: {
              "organisme.headerText": "Organisme Évaluation",
              "stagiaire.fullName": "Chloé Lefèvre",
              "attestation.resultLabel": "Acquis",
              "attestation.validatedAt": "03/12/2026",
            },
          },
        ]}
      />
    );

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    const { text } = await extractText(new Uint8Array(buf), {
      mergePages: true,
    });
    expect(text).toContain("ATTESTATION DE FIN DE FORMATION");
    expect(text).toContain("Chloé Lefèvre");
    expect(text).toContain("☐ Action de préformation");
    expect(text).toContain("☑ Action d'acquisition");
  });
});
