import {
  clampRectToBounds,
  computeSnapPosition,
  pxToMm,
  type CanvasBlock,
  type CanvasBlockType,
  type RectMm,
  type TemplateSignatureRequirement,
  type TemplateVariableRequirement,
} from "@/lib/document-builder";
import { getZoneBounds } from "./builder-draft-utils";
import {
  createDefaultBlock,
  type BuilderDraft,
  type BuilderSelection,
  type BuilderZoneKey,
  type PaletteDragData,
} from "./types";

export function parseDropZoneId(overId: unknown): BuilderZoneKey | null {
  if (overId === "zone:header") return "header";
  if (overId === "zone:footer") return "footer";
  if (overId === "zone:overlay") return "overlay";
  if (overId === "zone:page") return "page";
  return null;
}

export function isPaletteDragData(data: unknown): data is PaletteDragData {
  return (
    Boolean(data) &&
    typeof data === "object" &&
    (data as { source?: unknown }).source === "palette"
  );
}

export function getZoneBlockList(
  draft: BuilderDraft,
  zone: BuilderZoneKey
): CanvasBlock[] {
  if (draft.kind === "full-page") return zone === "page" ? draft.blocks : [];
  if (zone === "overlay" && draft.kind === "chrome-override") {
    return draft.overlay;
  }
  if (zone === "header") return draft.header.blocks;
  if (zone === "footer") return draft.footer.blocks;
  return [];
}

export function resolveQuickAddZone(
  draft: BuilderDraft,
  selection: BuilderSelection | null
): BuilderZoneKey | null {
  if (draft.kind === "full-page") return "page";
  if (selection) {
    const selZone = selection.zone;
    if (selZone === "overlay" && draft.kind === "chrome-override") {
      return "overlay";
    }
    if (
      selZone === "header" &&
      !(draft.kind === "chrome-override" && draft.inheritHeader)
    ) {
      return "header";
    }
    if (
      selZone === "footer" &&
      !(draft.kind === "chrome-override" && draft.inheritFooter)
    ) {
      return "footer";
    }
  }
  if (draft.kind === "chrome-override") return "overlay";
  if (draft.kind === "shared") return "header";
  return null;
}

export function buildContractSignatureBlock(
  draft: BuilderDraft,
  zone: BuilderZoneKey,
  requirement: TemplateSignatureRequirement
): CanvasBlock {
  const bounds = getZoneBounds(draft, zone);
  const raw = createDefaultBlock("signature", {
    x: requirement.defaultBlock.x,
    y: requirement.defaultBlock.y,
    width: requirement.defaultBlock.width,
    height: requirement.defaultBlock.height,
    role: requirement.defaultBlock.role,
    label: requirement.defaultBlock.label,
    showMetadata: requirement.defaultBlock.showMetadata ?? true,
    fontSize: requirement.defaultBlock.fontSize ?? 9,
    pageTarget: requirement.defaultBlock.pageTarget,
  });
  const clamped = clampRectToBounds(raw, bounds, 0.5);
  return { ...raw, ...clamped };
}

export function buildContractVariableBlock(
  draft: BuilderDraft,
  zone: BuilderZoneKey,
  requirement: TemplateVariableRequirement,
  multiPage: boolean
): CanvasBlock {
  const bounds = getZoneBounds(draft, zone);
  const existingCount = getZoneBlockList(draft, zone).length;
  const offset = (existingCount % 5) * 6;
  const baseY =
    draft.kind === "chrome-override"
      ? Math.max(draft.header.heightMm + 12, bounds.heightMm - 50)
      : Math.max(20, bounds.heightMm - 60);
  const raw = createDefaultBlock("text", {
    x: 16 + offset,
    y: Math.min(baseY, bounds.heightMm - 20),
    width: 90,
    height: 10,
    content: `{{${requirement.key}}}`,
    fontSize: 9.5,
    pageTarget: multiPage ? "last" : undefined,
  });
  const clamped = clampRectToBounds(raw, bounds, 0.5);
  return { ...raw, ...clamped };
}

export function buildDroppedBlock(params: {
  draft: BuilderDraft;
  targetZone: BuilderZoneKey;
  blockType: CanvasBlockType;
  assetId?: string;
  multiPage: boolean;
  zoom: number;
  snapToGrid: boolean;
  snapToGuides: boolean;
  activeRect: { left: number; top: number } | null;
  overRect: { left: number; top: number } | null;
}): CanvasBlock {
  const { draft, targetZone, blockType, assetId, multiPage, zoom } = params;
  const bounds = getZoneBounds(draft, targetZone);
  const rawBlock = createDefaultBlock(blockType, {
    assetId,
    pageTarget:
      targetZone === "overlay" && multiPage
        ? blockType === "signature"
          ? "last"
          : "all"
        : undefined,
  });
  const dropX =
    params.activeRect && params.overRect
      ? pxToMm(params.activeRect.left - params.overRect.left, zoom)
      : 12;
  const rawDropY =
    params.activeRect && params.overRect
      ? pxToMm(params.activeRect.top - params.overRect.top, zoom)
      : 4;
  const dropY =
    targetZone === "overlay" && draft.kind !== "full-page"
      ? rawDropY + draft.header.heightMm
      : rawDropY;

  const otherRects: RectMm[] = getZoneBlockList(draft, targetZone).map((b) => ({
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
  }));
  const snapped = computeSnapPosition(
    { x: dropX, y: dropY, width: rawBlock.width, height: rawBlock.height },
    otherRects,
    bounds,
    { snapToGrid: params.snapToGrid, snapToGuides: params.snapToGuides }
  );
  const clamped = clampRectToBounds(
    {
      x: snapped.x,
      y: snapped.y,
      width: rawBlock.width,
      height: rawBlock.height,
    },
    bounds,
    0.5
  );
  return { ...rawBlock, ...clamped };
}
