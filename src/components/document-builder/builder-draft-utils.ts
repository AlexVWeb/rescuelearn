import {
  DOCUMENT_BUILDER_SCHEMA_VERSION,
  SHARED_TEMPLATE_KEY,
  createDefaultSharedBranding,
  getDefaultOverlayBlocks,
  getPageDimensions,
  getTemplateContract,
  type CanvasBlock,
  type DimensionsMm,
  type DocumentTemplateKey,
  type SharedBrandingLayout,
  type StoredTemplateLayout,
  type ZoneLayout,
} from "@/lib/document-builder";
import type { BuilderDraft, BuilderZoneKey } from "./types";

export function cloneZone(zone: ZoneLayout): ZoneLayout {
  return {
    heightMm: zone.heightMm,
    blocks: zone.blocks.map((block) => ({ ...block })),
  };
}

export function serializeDraft(draft: BuilderDraft): string {
  return JSON.stringify(draft);
}

export function layoutToBuilderDraft(
  layout: StoredTemplateLayout,
  sharedBranding?: SharedBrandingLayout | null,
  templateKey?: DocumentTemplateKey
): BuilderDraft {
  const base = sharedBranding ?? createDefaultSharedBranding();

  if (layout.kind === "shared") {
    return {
      kind: "shared",
      orientation: "portrait",
      inheritTheme: false,
      theme: { ...layout.theme },
      inheritHeader: false,
      header: cloneZone(layout.header),
      inheritFooter: false,
      footer: cloneZone(layout.footer),
      overlay: [],
    };
  }

  if (layout.kind === "chrome-override") {
    const contract = templateKey ? getTemplateContract(templateKey) : null;
    const defaultOverlay =
      templateKey && templateKey !== SHARED_TEMPLATE_KEY
        ? getDefaultOverlayBlocks(templateKey)
        : [];
    const overlayBlocks = layout.overlay
      ? layout.overlay.blocks
      : defaultOverlay;

    return {
      kind: "chrome-override",
      orientation: contract?.orientation ?? "portrait",
      inheritTheme: layout.inheritTheme,
      theme: {
        ...(!layout.inheritTheme && layout.theme ? layout.theme : base.theme),
      },
      inheritHeader: layout.inheritHeader,
      header: cloneZone(
        !layout.inheritHeader && layout.header ? layout.header : base.header
      ),
      inheritFooter: layout.inheritFooter,
      footer: cloneZone(
        !layout.inheritFooter && layout.footer ? layout.footer : base.footer
      ),
      overlay: overlayBlocks.map((block) => ({ ...block })),
    };
  }

  return {
    kind: "full-page",
    orientation: layout.orientation,
    theme: { ...layout.theme },
    blocks: layout.blocks.map((block) => ({ ...block })),
  };
}

export function toStoredTemplateLayout(
  templateKey: DocumentTemplateKey,
  draft: BuilderDraft
): StoredTemplateLayout {
  if (draft.kind === "full-page") {
    if (templateKey === SHARED_TEMPLATE_KEY) {
      const base = createDefaultSharedBranding();
      return {
        schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
        kind: "shared",
        theme: { ...draft.theme },
        header: base.header,
        footer: base.footer,
      };
    }
    return {
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "full-page",
      orientation: draft.orientation,
      theme: { ...draft.theme },
      blocks: draft.blocks.map((block) => ({ ...block })),
    };
  }

  if (draft.kind === "shared" || templateKey === SHARED_TEMPLATE_KEY) {
    return {
      schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
      kind: "shared",
      theme: { ...draft.theme },
      header: cloneZone(draft.header),
      footer: cloneZone(draft.footer),
    };
  }

  return {
    schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
    kind: "chrome-override",
    inheritTheme: draft.inheritTheme,
    ...(draft.inheritTheme ? {} : { theme: { ...draft.theme } }),
    inheritHeader: draft.inheritHeader,
    ...(draft.inheritHeader ? {} : { header: cloneZone(draft.header) }),
    inheritFooter: draft.inheritFooter,
    ...(draft.inheritFooter ? {} : { footer: cloneZone(draft.footer) }),
    overlay: { blocks: draft.overlay.map((block) => ({ ...block })) },
  };
}

export function getZoneBounds(
  draft: BuilderDraft,
  zone: BuilderZoneKey
): DimensionsMm {
  const pageDims = getPageDimensions(draft.orientation);
  if (draft.kind === "full-page" || zone === "overlay") {
    return pageDims;
  }
  const heightMm =
    zone === "header" ? draft.header.heightMm : draft.footer.heightMm;
  return { widthMm: pageDims.widthMm, heightMm: Math.max(0.5, heightMm) };
}

export function isZoneEditable(
  draft: BuilderDraft,
  zone: BuilderZoneKey
): boolean {
  if (draft.kind === "full-page") return zone === "page";
  if (zone === "page") return false;
  if (draft.kind === "shared") return zone === "header" || zone === "footer";
  if (zone === "overlay") return true;
  return zone === "header" ? !draft.inheritHeader : !draft.inheritFooter;
}

export function getZoneBlocks(
  draft: BuilderDraft,
  zone: BuilderZoneKey
): CanvasBlock[] | null {
  if (draft.kind === "full-page") return zone === "page" ? draft.blocks : null;
  if (zone === "header") return draft.header.blocks;
  if (zone === "footer") return draft.footer.blocks;
  if (zone === "overlay" && draft.kind === "chrome-override") {
    return draft.overlay;
  }
  return null;
}

export function replaceZoneBlocks(
  draft: BuilderDraft,
  zone: BuilderZoneKey,
  blocks: CanvasBlock[]
): BuilderDraft {
  if (draft.kind === "full-page") return { ...draft, blocks };
  if (zone === "header")
    return { ...draft, header: { ...draft.header, blocks } };
  if (zone === "footer")
    return { ...draft, footer: { ...draft.footer, blocks } };
  if (zone === "overlay" && draft.kind === "chrome-override") {
    return { ...draft, overlay: blocks };
  }
  return draft;
}

export function resetDraftOverlayBlocks(
  draft: BuilderDraft,
  templateKey: DocumentTemplateKey
): BuilderDraft | null {
  if (draft.kind !== "chrome-override" || templateKey === SHARED_TEMPLATE_KEY) {
    return null;
  }
  return {
    ...draft,
    overlay: getDefaultOverlayBlocks(templateKey).map((block) => ({
      ...block,
    })),
  };
}

export type ZOrderDirection = "front" | "back" | "forward" | "backward";

export function applyZReorder(
  blocks: CanvasBlock[],
  blockId: string,
  direction: ZOrderDirection
): CanvasBlock[] {
  const target = blocks.find((b) => b.id === blockId);
  if (!target) return blocks;
  const sorted = [...blocks].sort((a, b) => a.zIndex - b.zIndex);
  const index = sorted.findIndex((b) => b.id === blockId);
  if (index === -1) return blocks;

  let nextOrder = [...sorted];
  if (direction === "front") {
    nextOrder = [...sorted.filter((b) => b.id !== blockId), target];
  } else if (direction === "back") {
    nextOrder = [target, ...sorted.filter((b) => b.id !== blockId)];
  } else if (direction === "forward" && index < sorted.length - 1) {
    [nextOrder[index], nextOrder[index + 1]] = [
      nextOrder[index + 1],
      nextOrder[index],
    ];
  } else if (direction === "backward" && index > 0) {
    [nextOrder[index - 1], nextOrder[index]] = [
      nextOrder[index],
      nextOrder[index - 1],
    ];
  } else {
    return blocks;
  }

  const zMap = new Map<string, number>();
  nextOrder.forEach((b, idx) => zMap.set(b.id, idx + 1));
  return blocks.map((b) => ({ ...b, zIndex: zMap.get(b.id) ?? b.zIndex }));
}
