import React from "react";
import { describe, expect, it } from "vitest";
import { Document, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { extractText, getDocumentProxy } from "unpdf";
import {
  createDefaultSharedBranding,
  resolveEffectiveChrome,
  type CanvasBlock,
  type ResolvedChromeConfig,
} from "@/lib/document-builder";
import { SharedChromePage } from "./SharedChromePage";
import { buildZonePdfTree } from "./ZonePdfRenderer";

async function extractPagesText(buffer: Buffer): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: false });
  return Array.isArray(text) ? text : [text];
}

function makeTextBlock(
  id: string,
  content: string,
  y: number,
  pageTarget?: "first" | "last" | "all"
): CanvasBlock {
  return {
    id,
    type: "text",
    x: 15,
    y,
    width: 150,
    height: 12,
    zIndex: 10,
    visible: true,
    content,
    fontSize: 10,
    fontWeight: "bold",
    italic: false,
    underline: false,
    align: "left",
    lineHeight: 1.2,
    borderWidth: 0,
    padding: 0,
    ...(pageTarget ? { pageTarget } : {}),
  };
}

describe("SharedChromePage — calque de surcharge (overlay) & pageTarget", () => {
  it("rend les blocs overlay sur un document 1 page (all, first, last tous visibles)", async () => {
    const base = resolveEffectiveChrome(createDefaultSharedBranding(), null);
    const config = {
      ...base,
      overlay: [
        makeTextBlock("ov-all", "OVERLAY_ALL_TOKEN", 120, "all"),
        makeTextBlock("ov-first", "OVERLAY_FIRST_TOKEN", 140, "first"),
        makeTextBlock("ov-last", "OVERLAY_LAST_TOKEN", 160, "last"),
      ],
    };

    const buf = await renderToBuffer(
      <Document>
        <SharedChromePage templateConfig={config}>
          <Text>CONTENU_PAGE_UNIQUE</Text>
        </SharedChromePage>
      </Document>
    );

    const pages = await extractPagesText(buf);
    expect(pages).toHaveLength(1);
    expect(pages[0]).toContain("CONTENU_PAGE_UNIQUE");
    expect(pages[0]).toContain("OVERLAY_ALL_TOKEN");
    expect(pages[0]).toContain("OVERLAY_FIRST_TOKEN");
    expect(pages[0]).toContain("OVERLAY_LAST_TOKEN");
  });

  it("cible correctement first / last / all sur un document 2 pages", async () => {
    const base = resolveEffectiveChrome(createDefaultSharedBranding(), null);
    const config: ResolvedChromeConfig = {
      ...base,
      overlay: [
        makeTextBlock("ov-all", "OVERLAY_ALL_TOKEN", 120, "all"),
        makeTextBlock("ov-first", "OVERLAY_FIRST_TOKEN", 140, "first"),
        makeTextBlock("ov-last", "OVERLAY_LAST_TOKEN", 160, "last"),
        {
          id: "ov-sig-last",
          type: "signature",
          role: "formateur",
          x: 110,
          y: 220,
          width: 75,
          height: 30,
          zIndex: 11,
          visible: true,
          label: "SIG_LAST_PAGE_ONLY",
          showMetadata: true,
          fontSize: 9,
          backgroundColor: "#ffffff",
          pageTarget: "last",
        },
      ],
    };

    const buf = await renderToBuffer(
      <Document>
        <SharedChromePage templateConfig={config}>
          <View>
            <Text>DEBUT_PAGE_UN</Text>
          </View>
          <View break>
            <Text>DEBUT_PAGE_DEUX</Text>
          </View>
        </SharedChromePage>
      </Document>
    );

    const pages = await extractPagesText(buf);
    expect(pages).toHaveLength(2);

    expect(pages[0]).toContain("DEBUT_PAGE_UN");
    expect(pages[0]).toContain("OVERLAY_ALL_TOKEN");
    expect(pages[0]).toContain("OVERLAY_FIRST_TOKEN");
    expect(pages[0]).not.toContain("OVERLAY_LAST_TOKEN");
    expect(pages[0]).not.toContain("SIG_LAST_PAGE_ONLY");

    expect(pages[1]).toContain("DEBUT_PAGE_DEUX");
    expect(pages[1]).toContain("OVERLAY_ALL_TOKEN");
    expect(pages[1]).not.toContain("OVERLAY_FIRST_TOKEN");
    expect(pages[1]).toContain("OVERLAY_LAST_TOKEN");
    expect(pages[1]).toContain("SIG_LAST_PAGE_ONLY");
  });

  it("masque totalement l'overlay lorsque omitOverlay=true", async () => {
    const base = resolveEffectiveChrome(createDefaultSharedBranding(), null);
    const config = {
      ...base,
      overlay: [makeTextBlock("ov-hidden", "SHOULD_NOT_RENDER", 120, "all")],
    };

    const buf = await renderToBuffer(
      <Document>
        <SharedChromePage templateConfig={config} omitOverlay>
          <Text>FOND_REGLEMENTAIRE</Text>
        </SharedChromePage>
      </Document>
    );

    const pages = await extractPagesText(buf);
    expect(pages).toHaveLength(1);
    expect(pages[0]).toContain("FOND_REGLEMENTAIRE");
    expect(pages[0]).not.toContain("SHOULD_NOT_RENDER");
  });

  it("buildZonePdfTree retourne uniquement des primitives react-pdf (aucun composant fonctionnel incompatible avec React Compiler dans render-prop)", () => {
    const base = resolveEffectiveChrome(
      createDefaultSharedBranding(),
      null,
      "emargement"
    );
    const tree = buildZonePdfTree({
      zone: { heightMm: 210, blocks: base.overlay },
      theme: base.theme,
      variables: { "formateur.allNames": "Paul Durand" },
      pageContext: { pageNumber: 1, totalPages: 1 },
    });

    function assertOnlyStringElementTypes(node: React.ReactNode): void {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        node.forEach(assertOnlyStringElementTypes);
        return;
      }
      if (React.isValidElement(node)) {
        expect(typeof node.type).toBe("string");
        const props = node.props as { children?: React.ReactNode };
        assertOnlyStringElementTypes(props.children);
      }
    }

    assertOnlyStringElementTypes(tree);
  });
});
