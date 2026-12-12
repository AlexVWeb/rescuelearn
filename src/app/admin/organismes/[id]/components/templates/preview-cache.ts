import type { TemplateId } from "@/lib/documents/catalog";
import {
  resolveEffectiveChromeForRender,
  resolveEffectiveFullPageForRender,
} from "@/lib/document-builder/runtime";
import type { PreviewContext } from "./template-preview";

// Cache mémoire LRU borné pour éviter de régénérer inutilement les aperçus PDF
// lorsqu'un autre modèle est modifié ou que l'utilisateur change d'onglet.

const MAX_PREVIEW_CACHE_ENTRIES = 24;
const previewCache = new Map<string, Promise<Blob>>();

function fingerprintDataUrl(value: string | null | undefined): string {
  if (!value) return "";
  return `${value.length}:${value.slice(0, 24)}:${value.slice(-16)}`;
}

function fingerprintAssets(
  assets: Record<string, string> | undefined
): Record<string, string> {
  if (!assets) return {};
  const entries = Object.keys(assets)
    .sort()
    .map((key) => [key, fingerprintDataUrl(assets[key])] as const);
  return Object.fromEntries(entries);
}

/**
 * Calcule une clé de cache stable dépendant uniquement des données qui influent
 * réellement sur le rendu du modèle `id`.
 */
export function computeTemplatePreviewCacheKey(
  id: TemplateId,
  context: PreviewContext
): string {
  const effectiveLayout =
    id === "attestation"
      ? (context.fullPageOverride ??
        resolveEffectiveFullPageForRender(context.templatesData, "attestation"))
      : (context.chromeOverride ??
        resolveEffectiveChromeForRender(context.templatesData, id));

  return JSON.stringify({
    id,
    organisme: context.organisme,
    logo: fingerprintDataUrl(context.logoBase64),
    layout: effectiveLayout ?? null,
    vars: context.templatesData?.organismeVariables ?? null,
    assets: fingerprintAssets(context.templatesData?.assetsBase64),
  });
}

export function getCachedTemplatePreview(
  key: string,
  loader: () => Promise<Blob>
): Promise<Blob> {
  const cached = previewCache.get(key);
  if (cached) {
    // Rafraîchit la fraîcheur LRU
    previewCache.delete(key);
    previewCache.set(key, cached);
    return cached;
  }

  const pending = loader().catch((error) => {
    previewCache.delete(key);
    throw error;
  });

  if (previewCache.size >= MAX_PREVIEW_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) {
      previewCache.delete(oldestKey);
    }
  }
  previewCache.set(key, pending);
  return pending;
}

export function clearTemplatePreviewCache(): void {
  previewCache.clear();
}
