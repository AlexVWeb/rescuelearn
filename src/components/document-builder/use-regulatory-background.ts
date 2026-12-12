"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DocumentTheme, ZoneLayout } from "@/lib/document-builder";
import type { OrganismeTemplatesClientData } from "@/lib/document-builder/runtime";
import type { TemplateId } from "@/lib/documents/catalog";
import type { DocumentOrganisme } from "@/lib/documents/registry";
import { logger } from "@/lib/logger";
import {
  computeTemplatePreviewCacheKey,
  getCachedTemplatePreview,
} from "@/app/admin/organismes/[id]/components/templates/preview-cache";
import { buildTemplatePreview } from "@/app/admin/organismes/[id]/components/templates/template-preview";

const MAX_BG_CACHE_ENTRIES = 16;
const backgroundImageCache = new Map<string, string>();

function setCachedBackground(key: string, dataUrl: string): void {
  if (backgroundImageCache.size >= MAX_BG_CACHE_ENTRIES) {
    const oldest = backgroundImageCache.keys().next().value;
    if (oldest !== undefined) backgroundImageCache.delete(oldest);
  }
  backgroundImageCache.set(key, dataUrl);
}

async function renderPdfBlobPageToDataUrl(
  blob: Blob,
  pageNumber: number
): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(Math.min(pageNumber, doc.numPages));
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/png");
  } finally {
    await task.destroy();
  }
}

export interface UseRegulatoryBackgroundParams {
  enabled: boolean;
  templateId: TemplateId | null;
  page?: number;
  chrome: {
    theme: DocumentTheme;
    header: ZoneLayout;
    footer: ZoneLayout;
  } | null;
  organisme: DocumentOrganisme;
  logoBase64: string | null;
  templatesData: OrganismeTemplatesClientData;
}

/**
 * Génère en arrière-plan (avec debounce 350 ms + cache LRU) l'image PNG du PDF
 * réglementaire sans le calque de surcharge (`overlay: []`), afin de l'afficher
 * grisé et verrouillé sous le calque libre du Builder.
 *
 * Ignore volontairement les modifications de `overlay` pour éviter toute
 * régénération PDF pendant le déplacement des blocs.
 */
export function useRegulatoryBackground({
  enabled,
  templateId,
  page = 1,
  chrome,
  organisme,
  logoBase64,
  templatesData,
}: UseRegulatoryBackgroundParams): {
  backgroundPreviewUrl: string | null;
  isLoadingBackground: boolean;
} {
  const [state, setState] = useState<{
    key: string | null;
    url: string | null;
  }>({ key: null, url: null });
  const tokenRef = useRef(0);

  const chromeOverride = useMemo(
    () => (chrome ? { ...chrome, overlay: [] } : undefined),
    [chrome]
  );

  const cacheKey = useMemo(() => {
    if (!enabled || !templateId || !chromeOverride) return null;
    const pdfKey = computeTemplatePreviewCacheKey(templateId, {
      organisme,
      logoBase64,
      templatesData,
      chromeOverride,
    });
    return `${pdfKey}#page=${page}`;
  }, [
    enabled,
    templateId,
    chromeOverride,
    organisme,
    logoBase64,
    templatesData,
    page,
  ]);

  useEffect(() => {
    if (!cacheKey || !templateId || !chromeOverride) return;
    if (backgroundImageCache.has(cacheKey)) return;

    const token = ++tokenRef.current;
    const timer = window.setTimeout(() => {
      const previewCtx = {
        organisme,
        logoBase64,
        templatesData,
        chromeOverride,
      };
      const pdfCacheKey = computeTemplatePreviewCacheKey(
        templateId,
        previewCtx
      );

      getCachedTemplatePreview(pdfCacheKey, () =>
        buildTemplatePreview(templateId, previewCtx)
      )
        .then((blob) => renderPdfBlobPageToDataUrl(blob, page))
        .then((dataUrl) => {
          if (token !== tokenRef.current) return;
          setCachedBackground(cacheKey, dataUrl);
          setState({ key: cacheKey, url: dataUrl });
        })
        .catch((error) => {
          if (token !== tokenRef.current) return;
          logger.warn("Impossible de rendre le fond PDF réglementaire", {
            templateId,
            message: error instanceof Error ? error.message : "Erreur inconnue",
          });
          setState({ key: cacheKey, url: null });
        });
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    cacheKey,
    templateId,
    page,
    chromeOverride,
    organisme,
    logoBase64,
    templatesData,
  ]);

  if (!cacheKey) {
    return { backgroundPreviewUrl: null, isLoadingBackground: false };
  }

  const isUpToDate = state.key === cacheKey;
  return {
    backgroundPreviewUrl: isUpToDate
      ? state.url
      : (backgroundImageCache.get(cacheKey) ?? state.url),
    isLoadingBackground: !isUpToDate && !backgroundImageCache.has(cacheKey),
  };
}
