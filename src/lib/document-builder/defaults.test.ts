import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME,
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  findUnknownVariables,
  resolveEffectiveChrome,
  resolveEffectiveFullPage,
} from "./index";

describe("document-builder defaults & resolution", () => {
  it("n'utilise que des variables connues dans tous les presets par défaut", () => {
    const shared = createDefaultSharedBranding();
    const attestation = createDefaultAttestationLayout();

    const allBlocks = [
      ...shared.header.blocks,
      ...shared.footer.blocks,
      ...attestation.blocks,
    ];

    for (const block of allBlocks) {
      if (block.type === "text" || block.type === "heading") {
        expect(findUnknownVariables(block.content)).toEqual([]);
      }
      if (block.type === "page-number") {
        expect(
          findUnknownVariables(block.format, { allowPagination: true })
        ).toEqual([]);
      }
    }
  });

  it("inclut un bloc signature visible dans le preset d'attestation par défaut", () => {
    const attestation = createDefaultAttestationLayout();
    const sig = attestation.blocks.find((b) => b.type === "signature");
    expect(sig).toBeDefined();
    expect(sig?.visible).toBe(true);
  });

  it("résout la charte effective avec fallback système puis héritage puis surcharge partielle", () => {
    // 1. Aucun enregistrement -> défaut système
    const fromDefault = resolveEffectiveChrome(null, null);
    expect(fromDefault.theme).toEqual(DEFAULT_THEME);

    // 2. Charte personnalisée + override héritant intégralement
    const customShared = createDefaultSharedBranding();
    customShared.theme.primaryColor = "#dc2626";
    customShared.header.heightMm = 32;

    const inherited = resolveEffectiveChrome(
      customShared,
      createInheritingChromeOverride()
    );
    expect(inherited.theme.primaryColor).toBe("#dc2626");
    expect(inherited.header.heightMm).toBe(32);

    // 3. Surcharge complète (thème, en-tête et pied de page)
    const partialOverride = {
      ...createInheritingChromeOverride(),
      inheritTheme: false,
      theme: { ...DEFAULT_THEME, primaryColor: "#0f766e" },
      inheritHeader: false,
      header: { heightMm: 20, blocks: [] },
      inheritFooter: false,
      footer: { heightMm: 18, blocks: [] },
    };
    const merged = resolveEffectiveChrome(customShared, partialOverride);
    expect(merged.theme.primaryColor).toBe("#0f766e");
    expect(merged.header.heightMm).toBe(20);
    expect(merged.footer.heightMm).toBe(18);
  });

  it("résout le layout page complète en propageant le thème partagé si aucun override", () => {
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#9333ea";

    const withSharedTheme = resolveEffectiveFullPage(
      shared,
      null,
      createDefaultAttestationLayout
    );
    expect(withSharedTheme.theme.primaryColor).toBe("#9333ea");

    const defaultOnly = resolveEffectiveFullPage(
      null,
      null,
      createDefaultAttestationLayout
    );
    expect(defaultOnly.theme).toEqual(DEFAULT_THEME);

    const customPage = createDefaultAttestationLayout();
    customPage.theme.primaryColor = "#ea580c";
    const resolved = resolveEffectiveFullPage(
      shared,
      customPage,
      createDefaultAttestationLayout
    );
    expect(resolved).toBe(customPage);
  });
});
