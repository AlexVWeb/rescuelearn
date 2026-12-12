import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_THEME,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
} from "@/lib/document-builder";
import {
  clearTemplatePreviewCache,
  computeTemplatePreviewCacheKey,
  getCachedTemplatePreview,
} from "./preview-cache";
import type { PreviewContext } from "./template-preview";

const BASE_CONTEXT: PreviewContext = {
  organisme: {
    name: "Croix Exemple",
    city: "Lyon",
    federation: "CROIX_BLANCHE",
    federationName: null,
    documentHeader: null,
  },
  logoBase64: null,
  templatesData: {
    shared: null,
    templates: {},
    assets: [],
    assetsBase64: {},
    organismeVariables: { "organisme.name": "Croix Exemple" },
  },
};

describe("preview-cache", () => {
  beforeEach(() => {
    clearTemplatePreviewCache();
  });

  it("n'invalide que la clé du modèle modifié lors d'une surcharge isolée", () => {
    const fiseBefore = computeTemplatePreviewCacheKey("fise-psc", BASE_CONTEXT);
    const pvBefore = computeTemplatePreviewCacheKey("pv", BASE_CONTEXT);

    const updatedContext: PreviewContext = {
      ...BASE_CONTEXT,
      templatesData: {
        ...BASE_CONTEXT.templatesData!,
        templates: {
          pv: {
            ...createInheritingChromeOverride(),
            inheritTheme: false,
            theme: { ...DEFAULT_THEME, primaryColor: "#dc2626" },
          },
        },
      },
    };

    const fiseAfter = computeTemplatePreviewCacheKey(
      "fise-psc",
      updatedContext
    );
    const pvAfter = computeTemplatePreviewCacheKey("pv", updatedContext);

    expect(fiseAfter).toBe(fiseBefore);
    expect(pvAfter).not.toBe(pvBefore);
  });

  it("invalide les modèles héritiers quand la charte partagée change", () => {
    const fiseBefore = computeTemplatePreviewCacheKey("fise-psc", BASE_CONTEXT);
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#0f766e";

    const withShared: PreviewContext = {
      ...BASE_CONTEXT,
      templatesData: {
        ...BASE_CONTEXT.templatesData!,
        shared,
      },
    };

    expect(computeTemplatePreviewCacheKey("fise-psc", withShared)).not.toBe(
      fiseBefore
    );
  });

  it("met en cache les promesses réussies et évince les erreurs pour permettre un retry", async () => {
    const blob = new Blob(["%PDF-1.4"]);
    const loader = vi.fn().mockResolvedValue(blob);

    const first = await getCachedTemplatePreview("k1", loader);
    const second = await getCachedTemplatePreview("k1", loader);
    expect(first).toBe(blob);
    expect(second).toBe(blob);
    expect(loader).toHaveBeenCalledTimes(1);

    const flaky = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(blob);

    await expect(getCachedTemplatePreview("k2", flaky)).rejects.toThrow("boom");
    const recovered = await getCachedTemplatePreview("k2", flaky);
    expect(recovered).toBe(blob);
    expect(flaky).toHaveBeenCalledTimes(2);
  });

  it("borne la taille du cache LRU à 24 entrées", async () => {
    const blob = new Blob(["%PDF-1.4"]);
    for (let i = 0; i < 26; i++) {
      await getCachedTemplatePreview(`k-${i}`, async () => blob);
    }

    const loader = vi.fn().mockResolvedValue(blob);
    // k-0 a été évincé, donc le loader doit être rappelé
    await getCachedTemplatePreview("k-0", loader);
    expect(loader).toHaveBeenCalledTimes(1);
  });
});
