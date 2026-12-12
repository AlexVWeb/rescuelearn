import { describe, expect, it } from "vitest";
import { TEMPLATE_IDS } from "@/lib/documents/catalog";
import {
  TEMPLATE_CONTRACTS,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  evaluateTemplateContract,
  getDefaultOverlayBlocks,
  getPageDimensions,
  overlayLayerSchema,
} from "./index";

describe("Document Builder — Préréglages d'overlay (overlay-presets.ts)", () => {
  it("produit des blocs conformes au schéma Zod et dans les bornes de la page pour les 9 modèles", () => {
    for (const templateId of TEMPLATE_IDS) {
      const blocks = getDefaultOverlayBlocks(templateId);
      const parsed = overlayLayerSchema.safeParse({ blocks });
      expect(parsed.success).toBe(true);

      const contract = TEMPLATE_CONTRACTS[templateId];
      const dims = getPageDimensions(contract.orientation);
      for (const block of blocks) {
        expect(block.x).toBeGreaterThanOrEqual(0);
        expect(block.y).toBeGreaterThanOrEqual(0);
        expect(block.x + block.width).toBeLessThanOrEqual(dims.widthMm);
        expect(block.y + block.height).toBeLessThanOrEqual(dims.heightMm);
      }
    }
  });

  it("satisfait les exigences de signature attendues par défaut sur les modèles réglementaires concernés", () => {
    const shared = createDefaultSharedBranding();
    const override = createInheritingChromeOverride();

    for (const id of [
      "fise-psc",
      "fiche-formative",
      "pv",
      "emargement",
      "grille-pse1",
      "grille-pse2",
    ] as const) {
      const result = evaluateTemplateContract(id, override, shared);
      expect(result.signatures.every((s) => s.satisfied)).toBe(true);
    }
  });

  it("cible explicitement la dernière page sur les modèles multi-pages (pv et emargement)", () => {
    for (const id of ["pv", "emargement"] as const) {
      const blocks = getDefaultOverlayBlocks(id);
      expect(blocks.length).toBeGreaterThan(0);
      expect(blocks.every((b) => b.pageTarget === "last")).toBe(true);
    }
  });

  it("retourne un calque vide par défaut pour fise-pse1, fise-pse2 et attestation", () => {
    expect(getDefaultOverlayBlocks("fise-pse1")).toEqual([]);
    expect(getDefaultOverlayBlocks("fise-pse2")).toEqual([]);
    expect(getDefaultOverlayBlocks("attestation")).toEqual([]);
  });
});
