import { describe, expect, it } from "vitest";
import {
  DOCUMENT_BUILDER_SCHEMA_VERSION,
  MAX_ZONE_BLOCKS,
  SHARED_TEMPLATE_KEY,
  canvasBlockSchema,
  chromeOverrideLayoutSchema,
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  fullPageTemplateLayoutSchema,
  hexColorSchema,
  isCompatibleTemplateLayout,
  isFullPageEditableTemplate,
  parseStoredTemplateLayout,
  sharedBrandingLayoutSchema,
  templateKeySchema,
  zoneLayoutSchema,
} from "./index";

describe("document-builder schema", () => {
  it("valide les couleurs hexadécimales strictes #RRGGBB", () => {
    expect(hexColorSchema.safeParse("#1d4ed8").success).toBe(true);
    expect(hexColorSchema.safeParse("#ABCDEF").success).toBe(true);
    expect(hexColorSchema.safeParse("#fff").success).toBe(false);
    expect(hexColorSchema.safeParse("rgb(0,0,0)").success).toBe(false);
    expect(hexColorSchema.safeParse("1d4ed8").success).toBe(false);
  });

  it("valide les presets par défaut (charte partagée et attestation)", () => {
    const shared = createDefaultSharedBranding();
    const attestation = createDefaultAttestationLayout();
    const override = createInheritingChromeOverride();

    expect(sharedBrandingLayoutSchema.safeParse(shared).success).toBe(true);
    expect(fullPageTemplateLayoutSchema.safeParse(attestation).success).toBe(
      true
    );
    expect(chromeOverrideLayoutSchema.safeParse(override).success).toBe(true);
  });

  it("valide tous les types de blocs de la discriminated union", () => {
    const blocks = [
      { id: "b-logo", type: "logo", x: 10, y: 5, width: 30, height: 15 },
      {
        id: "b-img",
        type: "image",
        assetId: "asset_123",
        x: 50,
        y: 5,
        width: 20,
        height: 15,
      },
      {
        id: "b-head",
        type: "heading",
        content: "Titre",
        x: 10,
        y: 25,
        width: 100,
        height: 10,
      },
      {
        id: "b-txt",
        type: "text",
        content: "Contenu",
        x: 10,
        y: 40,
        width: 100,
        height: 12,
      },
      {
        id: "b-div",
        type: "divider",
        x: 10,
        y: 55,
        width: 180,
        height: 1,
      },
      { id: "b-box", type: "box", x: 10, y: 60, width: 100, height: 20 },
      {
        id: "b-sig",
        type: "signature",
        x: 120,
        y: 240,
        width: 70,
        height: 35,
      },
      {
        id: "b-pg",
        type: "page-number",
        x: 150,
        y: 5,
        width: 40,
        height: 6,
      },
    ];

    for (const block of blocks) {
      const parsed = canvasBlockSchema.safeParse(block);
      expect(parsed.success).toBe(true);
    }
  });

  it("rejette les identifiants dangereux (anti-SSRF / injection) et URLs dans assetId", () => {
    const withUrl = canvasBlockSchema.safeParse({
      id: "img-1",
      type: "image",
      assetId: "https://evil.example/ssrf.png",
      x: 10,
      y: 10,
      width: 20,
      height: 20,
    });
    expect(withUrl.success).toBe(false);

    const withTraversal = canvasBlockSchema.safeParse({
      id: "../bad",
      type: "logo",
      x: 10,
      y: 10,
      width: 20,
      height: 20,
    });
    expect(withTraversal.success).toBe(false);
  });

  it("rejette les doublons d'identifiants de blocs et les dépassements de quotas", () => {
    const duplicate = zoneLayoutSchema.safeParse({
      heightMm: 30,
      blocks: [
        { id: "dup", type: "logo", x: 0, y: 0, width: 20, height: 10 },
        { id: "dup", type: "box", x: 30, y: 0, width: 20, height: 10 },
      ],
    });
    expect(duplicate.success).toBe(false);

    const tooMany = zoneLayoutSchema.safeParse({
      heightMm: 30,
      blocks: Array.from({ length: MAX_ZONE_BLOCKS + 1 }, (_, i) => ({
        id: `b-${i}`,
        type: "box" as const,
        x: 0,
        y: 0,
        width: 10,
        height: 10,
      })),
    });
    expect(tooMany.success).toBe(false);
  });

  it("valide la compatibilité clé de modèle <-> type de layout", () => {
    const shared = createDefaultSharedBranding();
    const fullPage = createDefaultAttestationLayout();
    const override = createInheritingChromeOverride();

    expect(templateKeySchema.safeParse(SHARED_TEMPLATE_KEY).success).toBe(true);
    expect(templateKeySchema.safeParse("attestation").success).toBe(true);
    expect(templateKeySchema.safeParse("inconnu").success).toBe(false);

    expect(isFullPageEditableTemplate("attestation")).toBe(true);
    expect(isFullPageEditableTemplate("fise-psc")).toBe(false);

    expect(isCompatibleTemplateLayout(SHARED_TEMPLATE_KEY, shared)).toBe(true);
    expect(isCompatibleTemplateLayout(SHARED_TEMPLATE_KEY, override)).toBe(
      false
    );
    expect(isCompatibleTemplateLayout("attestation", fullPage)).toBe(true);
    expect(isCompatibleTemplateLayout("attestation", override)).toBe(true);
    expect(isCompatibleTemplateLayout("attestation", shared)).toBe(false);
    expect(isCompatibleTemplateLayout("fise-psc", override)).toBe(true);
    expect(isCompatibleTemplateLayout("fise-psc", fullPage)).toBe(false);
    expect(isCompatibleTemplateLayout("pv", override)).toBe(true);
  });

  it("parseStoredTemplateLayout renvoie null si le JSON est invalide ou de mauvaise version", () => {
    const shared = createDefaultSharedBranding();
    expect(parseStoredTemplateLayout(shared)).toEqual(shared);
    expect(
      parseStoredTemplateLayout({
        ...shared,
        schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION + 1,
      })
    ).toBeNull();
    expect(parseStoredTemplateLayout(null)).toBeNull();
    expect(parseStoredTemplateLayout("invalid")).toBeNull();
  });

  it("reste 100 % rétrocompatible avec les anciens JSON sans role, pageTarget ni overlay", () => {
    const legacyChrome = {
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "chrome-override",
      inheritTheme: true,
      inheritHeader: true,
      inheritFooter: true,
    };
    const parsedChrome = parseStoredTemplateLayout(legacyChrome);
    expect(parsedChrome).not.toBeNull();
    expect(parsedChrome?.kind).toBe("chrome-override");
    if (parsedChrome?.kind === "chrome-override") {
      expect(parsedChrome.overlay).toBeUndefined();
    }

    const legacyAttestation = {
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "full-page",
      orientation: "portrait",
      theme: createDefaultSharedBranding().theme,
      blocks: [
        {
          id: "legacy-sig",
          type: "signature",
          x: 100,
          y: 220,
          width: 70,
          height: 30,
          label: "Signature",
        },
      ],
    };
    const parsedAtt = parseStoredTemplateLayout(legacyAttestation);
    expect(parsedAtt?.kind).toBe("full-page");
    if (parsedAtt?.kind === "full-page") {
      const sig = parsedAtt.blocks[0];
      expect(sig.type).toBe("signature");
      if (sig.type === "signature") {
        expect(sig.role).toBe("formateur");
        expect(sig.backgroundColor).toBeUndefined();
      }
    }
  });

  it("valide overlay, role, backgroundColor et pageTarget sur chrome-override", () => {
    const withOverlay = parseStoredTemplateLayout({
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "chrome-override",
      inheritTheme: true,
      inheritHeader: true,
      inheritFooter: true,
      overlay: {
        blocks: [
          {
            id: "ov-sig",
            type: "signature",
            role: "participant",
            x: 20,
            y: 220,
            width: 80,
            height: 30,
            label: "Participant",
            backgroundColor: "#ffffff",
            pageTarget: "last",
          },
        ],
      },
    });
    expect(withOverlay?.kind).toBe("chrome-override");
    if (withOverlay?.kind === "chrome-override") {
      expect(withOverlay.overlay?.blocks).toHaveLength(1);
      const blk = withOverlay.overlay?.blocks[0];
      expect(blk?.pageTarget).toBe("last");
      if (blk?.type === "signature") {
        expect(blk.role).toBe("participant");
        expect(blk.backgroundColor).toBe("#ffffff");
      }
    }
  });
});
