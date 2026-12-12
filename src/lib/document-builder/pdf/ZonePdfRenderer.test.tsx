import { describe, it, expect } from "vitest";
import React from "react";
import { Document, Page, renderToBuffer } from "@react-pdf/renderer";
import { extractText } from "unpdf";
import {
  DEFAULT_THEME,
  FONT_FAMILIES,
  type ZoneLayout,
} from "@/lib/document-builder";
import { PDF_SYMBOL_FALLBACK_FONT } from "./fonts";
import {
  computeChromePagePadding,
  formatPageNumberText,
  resolvePdfFont,
  resolvePdfFontStack,
  resolveSafePdfImageSrc,
  sortBlocksByZIndex,
} from "./pdf-styles";
import { ZonePdfRenderer } from "./ZonePdfRenderer";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("pdf-styles helpers", () => {
  it("résout les variantes de polices PDF standard", () => {
    expect(resolvePdfFont("Helvetica")).toBe("Helvetica");
    expect(resolvePdfFont("Helvetica", "bold")).toBe("Helvetica-Bold");
    expect(resolvePdfFont("Helvetica", "normal", true)).toBe(
      "Helvetica-Oblique"
    );
    expect(resolvePdfFont("Helvetica", "bold", true)).toBe(
      "Helvetica-BoldOblique"
    );

    expect(resolvePdfFont("Times-Roman")).toBe("Times-Roman");
    expect(resolvePdfFont("Times-Roman", "bold")).toBe("Times-Bold");
    expect(resolvePdfFont("Times-Roman", "normal", true)).toBe("Times-Italic");
    expect(resolvePdfFont("Times-Roman", "bold", true)).toBe(
      "Times-BoldItalic"
    );

    expect(resolvePdfFont("Courier", "bold", true)).toBe("Courier-BoldOblique");
  });

  it("construit la pile de polices avec repli symboles pour chaque police du thème", () => {
    expect(resolvePdfFontStack("Helvetica")).toEqual([
      "Helvetica",
      PDF_SYMBOL_FALLBACK_FONT,
    ]);
    expect(resolvePdfFontStack("LiberationSans", "bold", true)).toEqual([
      "LiberationSans-BoldItalic",
      PDF_SYMBOL_FALLBACK_FONT,
    ]);
    expect(resolvePdfFontStack("Times-Roman", "normal", true)).toEqual([
      "Times-Italic",
      PDF_SYMBOL_FALLBACK_FONT,
    ]);
    expect(resolvePdfFontStack("Courier", "bold")).toEqual([
      "Courier-Bold",
      PDF_SYMBOL_FALLBACK_FONT,
    ]);
  });

  it("formate les jetons de pagination", () => {
    expect(formatPageNumberText("Page {{page}} / {{totalPages}}", 2, 5)).toBe(
      "Page 2 / 5"
    );
    expect(formatPageNumberText("{{ page }} sur {{ totalPages }}", 1, 3)).toBe(
      "1 sur 3"
    );
  });

  it("filtre les blocs masqués et trie par zIndex croissant de façon stable", () => {
    const zone: ZoneLayout = {
      heightMm: 30,
      blocks: [
        {
          id: "b3",
          type: "box",
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          zIndex: 5,
          visible: true,
          borderWidth: 0.4,
          borderRadius: 0,
        },
        {
          id: "hidden",
          type: "box",
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          zIndex: 0,
          visible: false,
          borderWidth: 0.4,
          borderRadius: 0,
        },
        {
          id: "b1",
          type: "box",
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          zIndex: 1,
          visible: true,
          borderWidth: 0.4,
          borderRadius: 0,
        },
      ],
    };

    expect(sortBlocksByZIndex(zone.blocks).map((b) => b.id)).toEqual([
      "b1",
      "b3",
    ]);
  });

  it("calcule les paddings anti-collision", () => {
    const result = computeChromePagePadding({
      headerHeightMm: 30,
      footerHeightMm: 0,
      baseTopPt: 30,
      baseBottomPt: 30,
      baseHorizontalPt: 24,
    });
    expect(result.paddingTop).toBeGreaterThan(80);
    expect(result.paddingBottom).toBe(30);
    expect(result.paddingHorizontal).toBe(24);
  });

  it("valide les data URLs d'images PNG/JPEG et rejette les sources invalides", () => {
    expect(resolveSafePdfImageSrc(TINY_PNG)).toBe(TINY_PNG);
    expect(resolveSafePdfImageSrc(null)).toBeNull();
    expect(resolveSafePdfImageSrc("")).toBeNull();
    expect(resolveSafePdfImageSrc("https://evil.example/img.png")).toBeNull();
    expect(
      resolveSafePdfImageSrc("data:image/png;base64,INVALID!!")
    ).toBeNull();
    expect(
      resolveSafePdfImageSrc("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")
    ).toBeNull();
  });
});

describe("ZonePdfRenderer", () => {
  it("rend les 8 types de blocs, interpole les variables et ignore les blocs masqués", async () => {
    const zone: ZoneLayout = {
      heightMm: 120,
      blocks: [
        {
          id: "bg-box",
          type: "box",
          x: 5,
          y: 5,
          width: 180,
          height: 100,
          zIndex: 1,
          visible: true,
          backgroundColor: "#f8fafc",
          borderColor: "#1d4ed8",
          borderWidth: 0.5,
          borderRadius: 2,
        },
        {
          id: "logo",
          type: "logo",
          x: 10,
          y: 10,
          width: 25,
          height: 15,
          zIndex: 2,
          visible: true,
          fit: "contain",
          opacity: 1,
        },
        {
          id: "img",
          type: "image",
          x: 40,
          y: 10,
          width: 25,
          height: 15,
          zIndex: 2,
          visible: true,
          assetId: "asset-1",
          fit: "cover",
          opacity: 0.9,
        },
        {
          id: "heading",
          type: "heading",
          x: 70,
          y: 10,
          width: 110,
          height: 12,
          zIndex: 3,
          visible: true,
          content: "Organisme : {{organisme.name}}",
          fontSize: 14,
          fontWeight: "bold",
          italic: false,
          underline: true,
          align: "left",
          borderWidth: 0,
          padding: 1,
        },
        {
          id: "text",
          type: "text",
          x: 10,
          y: 30,
          width: 170,
          height: 15,
          zIndex: 3,
          visible: true,
          content: "Session {{session.title}} à {{session.location}}",
          fontSize: 10,
          fontWeight: "normal",
          italic: true,
          underline: false,
          align: "left",
          lineHeight: 1.3,
          borderWidth: 0.3,
          padding: 1,
        },
        {
          id: "hidden-text",
          type: "text",
          x: 10,
          y: 45,
          width: 100,
          height: 10,
          zIndex: 3,
          visible: false,
          content: "SECRET_INVISIBLE",
          fontSize: 10,
          fontWeight: "normal",
          italic: false,
          underline: false,
          align: "left",
          lineHeight: 1.2,
          borderWidth: 0,
          padding: 0,
        },
        {
          id: "div-h",
          type: "divider",
          x: 10,
          y: 50,
          width: 170,
          height: 1,
          zIndex: 4,
          visible: true,
          orientation: "horizontal",
          thickness: 0.4,
        },
        {
          id: "div-v",
          type: "divider",
          x: 100,
          y: 55,
          width: 1,
          height: 20,
          zIndex: 4,
          visible: true,
          orientation: "vertical",
          thickness: 0.4,
        },
        {
          id: "sig",
          type: "signature",
          role: "formateur",
          x: 110,
          y: 55,
          width: 70,
          height: 30,
          zIndex: 5,
          visible: true,
          label: "Signature Formateur ({{formateur.allNames}})",
          showMetadata: true,
          fontSize: 9,
        },
        {
          id: "page-num",
          type: "page-number",
          x: 10,
          y: 90,
          width: 60,
          height: 10,
          zIndex: 6,
          visible: true,
          format: "Page {{page}} / {{totalPages}}",
          fontSize: 8,
          align: "left",
        },
      ],
    };

    const buffer = await renderToBuffer(
      <Document>
        <Page size="A4">
          <ZonePdfRenderer
            zone={zone}
            theme={DEFAULT_THEME}
            logoBase64={TINY_PNG}
            assets={{ "asset-1": TINY_PNG }}
            variables={{
              "organisme.name": "Croix Blanche Test",
              "session.title": "PSC Niveau 1",
              "session.location": "Lyon",
              "formateur.allNames": "Durand Paul, Martin Claire",
            }}
            signature={{
              imageDataUrl: TINY_PNG,
              signerName: "Jean Dupont",
              signedAtLabel: "03/12/2026",
              reference: "SIG-99",
            }}
          />
        </Page>
      </Document>
    );

    expect(buffer.subarray(0, 4).toString("latin1")).toBe("%PDF");
    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("Organisme : Croix Blanche Test");
    expect(text).toContain("Session PSC Niveau 1 à Lyon");
    expect(text.replace(/\s+/g, " ")).toContain(
      "Signature Formateur (Durand Paul, Martin Claire)"
    );
    expect(text).toContain("Jean Dupont");
    expect(text).toContain("Réf. SIG-99");
    expect(text).toContain("Page 1 / 1");
    expect(text).not.toContain("SECRET_INVISIBLE");
  });

  it("gère les assets manquants ou corrompus sans lever d'exception", async () => {
    const zone: ZoneLayout = {
      heightMm: 40,
      blocks: [
        {
          id: "logo-bad",
          type: "logo",
          x: 5,
          y: 5,
          width: 20,
          height: 10,
          zIndex: 1,
          visible: true,
          fit: "contain",
          opacity: 1,
        },
        {
          id: "img-missing",
          type: "image",
          x: 30,
          y: 5,
          width: 20,
          height: 10,
          zIndex: 2,
          visible: true,
          assetId: "missing-id",
          fit: "contain",
          opacity: 1,
        },
        {
          id: "img-corrupt",
          type: "image",
          x: 55,
          y: 5,
          width: 20,
          height: 10,
          zIndex: 3,
          visible: true,
          assetId: "corrupt-id",
          fit: "contain",
          opacity: 1,
        },
        {
          id: "ok-text",
          type: "text",
          x: 5,
          y: 20,
          width: 100,
          height: 10,
          zIndex: 4,
          visible: true,
          content: "Rendu sain malgré images absentes",
          fontSize: 10,
          fontWeight: "normal",
          italic: false,
          underline: false,
          align: "left",
          lineHeight: 1.2,
          borderWidth: 0,
          padding: 0,
        },
      ],
    };

    const buffer = await renderToBuffer(
      <Document>
        <Page size="A4">
          <ZonePdfRenderer
            zone={zone}
            theme={DEFAULT_THEME}
            logoBase64="data:image/png;base64,NOT_A_PNG"
            assets={{ "corrupt-id": "https://unsafe.example/ssrf.png" }}
          />
        </Page>
      </Document>
    );

    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("Rendu sain malgré images absentes");
  });

  it("route les métadonnées de signature par rôle métier et supporte un fond blanc opaque", async () => {
    const zone: ZoneLayout = {
      heightMm: 100,
      blocks: [
        {
          id: "sig-trainer",
          type: "signature",
          role: "formateur",
          x: 10,
          y: 10,
          width: 80,
          height: 30,
          zIndex: 1,
          visible: true,
          label: "Bloc Formateur",
          showMetadata: true,
          fontSize: 9,
          backgroundColor: "#ffffff",
        },
        {
          id: "sig-trainee",
          type: "signature",
          role: "participant",
          x: 100,
          y: 10,
          width: 80,
          height: 30,
          zIndex: 2,
          visible: true,
          label: "Bloc Participant",
          showMetadata: true,
          fontSize: 9,
        },
      ],
    };

    const buffer = await renderToBuffer(
      <Document>
        <Page size="A4">
          <ZonePdfRenderer
            zone={zone}
            theme={DEFAULT_THEME}
            signature={{
              signerName: "Paul Durand",
              signedAtLabel: "03/12/2026",
            }}
            signaturesByRole={{
              participant: {
                signerName: "Marie Dupont",
                signedAtLabel: "03/12/2026",
              },
            }}
          />
        </Page>
      </Document>
    );

    const { text } = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    expect(text).toContain("Bloc Formateur");
    expect(text).toContain("Paul Durand");
    expect(text).toContain("Bloc Participant");
    expect(text).toContain("Marie Dupont");
  });

  it("rend les cases à cocher (☐, ☑, ☒) et coches (✓, ✗) avec toutes les polices du thème", async () => {
    const checkboxContent =
      "Nature de l'action (article L 6313-1 du Code du travail) :\n☐ Action de préformation ;\n☑ Action d'acquisition ;\n☒ Action annulée ;\n✓ Validé / ✗ Refusé.";

    const zone: ZoneLayout = {
      heightMm: 60,
      blocks: [
        {
          id: "checkbox-text",
          type: "text",
          x: 10,
          y: 10,
          width: 170,
          height: 45,
          zIndex: 1,
          visible: true,
          content: checkboxContent,
          fontSize: 9.5,
          fontWeight: "normal",
          italic: false,
          underline: false,
          align: "left",
          lineHeight: 1.4,
          borderWidth: 0,
          padding: 0,
        },
      ],
    };

    for (const fontFamily of FONT_FAMILIES) {
      const buffer = await renderToBuffer(
        <Document>
          <Page size="A4">
            <ZonePdfRenderer
              zone={zone}
              theme={{ ...DEFAULT_THEME, fontFamily }}
            />
          </Page>
        </Document>
      );

      const { text } = await extractText(new Uint8Array(buffer), {
        mergePages: true,
      });
      expect(text, `fontFamily=${fontFamily}`).toContain(
        "☐ Action de préformation ;"
      );
      expect(text, `fontFamily=${fontFamily}`).toContain(
        "☑ Action d'acquisition ;"
      );
      expect(text, `fontFamily=${fontFamily}`).toContain("☒ Action annulée ;");
      expect(text, `fontFamily=${fontFamily}`).toContain(
        "✓ Validé / ✗ Refusé."
      );
    }
  });
});
