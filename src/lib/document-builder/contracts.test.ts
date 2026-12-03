import { describe, expect, it } from "vitest";
import { TEMPLATE_IDS } from "@/lib/documents/catalog";
import {
  DOCUMENT_BUILDER_SCHEMA_VERSION,
  SHARED_TEMPLATE_KEY,
  TEMPLATE_CONTRACTS,
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  evaluateTemplateContract,
  getTemplateContract,
  type ChromeOverrideLayout,
  type FullPageTemplateLayout,
} from "./index";

describe("Document Builder — Contrats métier (contracts.ts)", () => {
  it("déclare un contrat complet pour chacun des 9 modèles du catalogue", () => {
    for (const templateId of TEMPLATE_IDS) {
      const contract = getTemplateContract(templateId);
      expect(contract).not.toBeNull();
      expect(contract?.templateId).toBe(templateId);
      expect(TEMPLATE_CONTRACTS[templateId]).toBe(contract);
    }
    expect(getTemplateContract(SHARED_TEMPLATE_KEY)).toBeNull();
    expect(TEMPLATE_CONTRACTS.emargement.orientation).toBe("landscape");
    expect(TEMPLATE_CONTRACTS.emargement.multiPage).toBe(true);
    expect(TEMPLATE_CONTRACTS.pv.multiPage).toBe(true);
    expect(TEMPLATE_CONTRACTS.attestation.electronicSignature).toBe(true);
  });

  it("valide le preset par défaut de l'Attestation à 100 % sans erreur ni avertissement", () => {
    const layout = createDefaultAttestationLayout();
    const result = evaluateTemplateContract("attestation", layout);
    expect(result.isValidForSave).toBe(true);
    expect(result.blockingErrors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("bloque l'enregistrement de l'Attestation si la signature obligatoire ou une variable critique manque", () => {
    const base = createDefaultAttestationLayout();
    const withoutSignature: FullPageTemplateLayout = {
      ...base,
      blocks: base.blocks.filter((b) => b.type !== "signature"),
    };
    const res1 = evaluateTemplateContract("attestation", withoutSignature);
    expect(res1.isValidForSave).toBe(false);
    expect(res1.blockingErrors.map((e) => e.id)).toContain(
      "sig-attestation-formateur"
    );

    // Signature présente mais rôle 'participant' (non accepté pour l'attestation)
    const wrongRoleSig: FullPageTemplateLayout = {
      ...base,
      blocks: base.blocks.map((b) =>
        b.type === "signature" ? { ...b, role: "participant" as const } : b
      ),
    };
    const resWrongRole = evaluateTemplateContract("attestation", wrongRoleSig);
    expect(resWrongRole.isValidForSave).toBe(false);

    // Sans variable stagiaire.fullName
    const withoutTrainee: FullPageTemplateLayout = {
      ...base,
      blocks: base.blocks.filter((b) => b.id !== "att-stagiaire"),
    };
    const res2 = evaluateTemplateContract("attestation", withoutTrainee);
    expect(res2.isValidForSave).toBe(false);
    expect(res2.blockingErrors.map((e) => e.id)).toContain(
      "var-stagiaire-fullname"
    );
  });

  it("autorise l'enregistrement avec avertissements non bloquants sur FISE PSC / PV / Fiche formative", () => {
    const emptyOverlay: ChromeOverrideLayout = {
      ...createInheritingChromeOverride(),
      overlay: { blocks: [] },
    };
    const shared = createDefaultSharedBranding();

    for (const id of ["fise-psc", "pv", "fiche-formative"] as const) {
      const result = evaluateTemplateContract(id, emptyOverlay, shared);
      expect(result.isValidForSave).toBe(true);
      expect(result.blockingErrors).toHaveLength(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    }
  });

  it("détecte les variables présentes dans signature.label ainsi que dans text.content", () => {
    const layout: ChromeOverrideLayout = {
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "chrome-override",
      inheritTheme: true,
      inheritHeader: true,
      inheritFooter: true,
      overlay: {
        blocks: [
          {
            id: "sig-1",
            type: "signature",
            role: "formateur",
            x: 15,
            y: 230,
            width: 80,
            height: 30,
            zIndex: 1,
            visible: true,
            label: "{{formateur.fullName}}",
            showMetadata: true,
            fontSize: 9,
          },
          {
            id: "txt-1",
            type: "text",
            x: 15,
            y: 265,
            width: 80,
            height: 8,
            zIndex: 2,
            visible: true,
            content: "Fait le {{document.signatureDate}}",
            fontSize: 9,
            fontWeight: "normal",
            italic: false,
            underline: false,
            align: "left",
            lineHeight: 1.2,
            borderWidth: 0,
            padding: 0,
          },
        ],
      },
    };

    const result = evaluateTemplateContract(
      "fise-psc",
      layout,
      createDefaultSharedBranding()
    );
    expect(result.isValidForSave).toBe(true);
    expect(result.warnings).toHaveLength(0);
    expect(result.signatures.every((s) => s.satisfied)).toBe(true);
    expect(result.variables.every((v) => v.satisfied)).toBe(true);
  });

  it("ignore les blocs masqués (visible: false) lors de l'évaluation du contrat", () => {
    const base = createDefaultAttestationLayout();
    const hiddenSig: FullPageTemplateLayout = {
      ...base,
      blocks: base.blocks.map((b) =>
        b.type === "signature" ? { ...b, visible: false } : b
      ),
    };
    const result = evaluateTemplateContract("attestation", hiddenSig);
    expect(result.isValidForSave).toBe(false);
    expect(result.blockingErrors.some((e) => e.kind === "signature")).toBe(
      true
    );
  });
});
