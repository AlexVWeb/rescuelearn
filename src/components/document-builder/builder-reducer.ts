import {
  clampRectToBounds,
  createDefaultSharedBranding,
  getPageDimensions,
  roundMm,
  type CanvasBlock,
  type DocumentTemplateKey,
  type DocumentTheme,
  type PageOrientation,
  type RectMm,
  type SharedBrandingLayout,
  type StoredTemplateLayout,
  type ZoneLayout,
} from "@/lib/document-builder";
import {
  applyZReorder,
  cloneZone,
  getZoneBlocks,
  getZoneBounds,
  isZoneEditable,
  layoutToBuilderDraft,
  replaceZoneBlocks,
  resetDraftOverlayBlocks,
  serializeDraft,
  toStoredTemplateLayout,
  type ZOrderDirection,
} from "./builder-draft-utils";
import {
  createSafeBlockId,
  type BuilderDraft,
  type BuilderSelection,
  type BuilderZoneKey,
  type DocumentBuilderMode,
} from "./types";

export {
  getZoneBlocks,
  getZoneBounds,
  isZoneEditable,
  layoutToBuilderDraft,
  serializeDraft,
  toStoredTemplateLayout,
  type ZOrderDirection,
};

export const MAX_HISTORY_ENTRIES = 50;
export type InheritField = "inheritTheme" | "inheritHeader" | "inheritFooter";

export interface BuilderState {
  templateKey: DocumentTemplateKey;
  mode: DocumentBuilderMode;
  sharedBranding: SharedBrandingLayout;
  history: BuilderDraft[];
  historyIndex: number;
  savedSnapshot: string;
  selection: BuilderSelection | null;
}

export type BuilderAction =
  | { type: "SELECT_BLOCK"; selection: BuilderSelection }
  | { type: "CLEAR_SELECTION" }
  | { type: "ADD_BLOCK"; zone: BuilderZoneKey; block: CanvasBlock }
  | {
      type: "UPDATE_BLOCK";
      zone: BuilderZoneKey;
      blockId: string;
      patch: Partial<CanvasBlock>;
    }
  | {
      type: "MOVE_BLOCK";
      zone: BuilderZoneKey;
      blockId: string;
      x: number;
      y: number;
    }
  | {
      type: "RESIZE_BLOCK";
      zone: BuilderZoneKey;
      blockId: string;
      rect: RectMm;
    }
  | { type: "DELETE_BLOCK"; zone: BuilderZoneKey; blockId: string }
  | { type: "DUPLICATE_BLOCK"; zone: BuilderZoneKey; blockId: string }
  | {
      type: "REORDER_BLOCK_Z";
      zone: BuilderZoneKey;
      blockId: string;
      direction: ZOrderDirection;
    }
  | { type: "UPDATE_THEME"; patch: Partial<DocumentTheme> }
  | { type: "UPDATE_ZONE_HEIGHT"; zone: "header" | "footer"; heightMm: number }
  | { type: "SET_INHERIT_FLAG"; field: InheritField; value: boolean }
  | { type: "SET_ORIENTATION"; orientation: PageOrientation }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "RESET_OVERLAY" }
  | { type: "RESET_DRAFT"; nextLayout: StoredTemplateLayout }
  | { type: "MARK_SAVED" };

function pushDraftHistory(
  state: BuilderState,
  nextDraft: BuilderDraft,
  nextSelection: BuilderSelection | null = state.selection
): BuilderState {
  const appended = [
    ...state.history.slice(0, state.historyIndex + 1),
    nextDraft,
  ];
  const capped =
    appended.length > MAX_HISTORY_ENTRIES
      ? appended.slice(appended.length - MAX_HISTORY_ENTRIES)
      : appended;
  return {
    ...state,
    history: capped,
    historyIndex: capped.length - 1,
    selection: nextSelection,
  };
}

function getEditableTarget(
  draft: BuilderDraft,
  zone: BuilderZoneKey,
  blockId: string,
  allowLocked = false
): { blocks: CanvasBlock[]; target: CanvasBlock } | null {
  if (!isZoneEditable(draft, zone)) return null;
  const blocks = getZoneBlocks(draft, zone);
  const target = blocks?.find((b) => b.id === blockId);
  if (!blocks || !target || (!allowLocked && target.locked)) return null;
  return { blocks, target };
}

export function createInitialBuilderState(params: {
  templateKey: DocumentTemplateKey;
  mode: DocumentBuilderMode;
  initialLayout: StoredTemplateLayout;
  sharedBranding?: SharedBrandingLayout | null;
}): BuilderState {
  const sharedBranding = params.sharedBranding ?? createDefaultSharedBranding();
  const initialDraft = layoutToBuilderDraft(
    params.initialLayout,
    sharedBranding,
    params.templateKey
  );
  return {
    templateKey: params.templateKey,
    mode: params.mode,
    sharedBranding,
    history: [initialDraft],
    historyIndex: 0,
    savedSnapshot: serializeDraft(initialDraft),
    selection: null,
  };
}

export function builderReducer(
  state: BuilderState,
  action: BuilderAction
): BuilderState {
  const draft = state.history[state.historyIndex];

  switch (action.type) {
    case "SELECT_BLOCK":
      return { ...state, selection: action.selection };
    case "CLEAR_SELECTION":
      return state.selection === null ? state : { ...state, selection: null };
    case "UNDO":
      return state.historyIndex <= 0
        ? state
        : { ...state, historyIndex: state.historyIndex - 1, selection: null };
    case "REDO":
      return state.historyIndex >= state.history.length - 1
        ? state
        : { ...state, historyIndex: state.historyIndex + 1, selection: null };
    case "MARK_SAVED":
      return { ...state, savedSnapshot: serializeDraft(draft) };
    case "RESET_OVERLAY": {
      const nextDraft = resetDraftOverlayBlocks(draft, state.templateKey);
      if (!nextDraft) return state;
      return pushDraftHistory(
        state,
        nextDraft,
        state.selection?.zone === "overlay" ? null : state.selection
      );
    }
    case "RESET_DRAFT": {
      const nextDraft = layoutToBuilderDraft(
        action.nextLayout,
        state.sharedBranding,
        state.templateKey
      );
      return {
        ...state,
        history: [nextDraft],
        historyIndex: 0,
        savedSnapshot: serializeDraft(nextDraft),
        selection: null,
      };
    }
    case "UPDATE_THEME": {
      if (draft.kind === "chrome-override" && draft.inheritTheme) return state;
      return pushDraftHistory(state, {
        ...draft,
        theme: { ...draft.theme, ...action.patch },
      });
    }
    case "UPDATE_ZONE_HEIGHT": {
      if (draft.kind === "full-page" || !isZoneEditable(draft, action.zone)) {
        return state;
      }
      const heightMm = Math.max(0, Math.min(120, roundMm(action.heightMm)));
      const zoneObj = action.zone === "header" ? draft.header : draft.footer;
      const bounds = {
        widthMm: getZoneBounds(draft, action.zone).widthMm,
        heightMm,
      };
      const nextBlocks =
        heightMm > 0
          ? zoneObj.blocks.map((block) => ({
              ...block,
              ...clampRectToBounds(block, bounds, 0.5),
            }))
          : zoneObj.blocks;
      const nextZone: ZoneLayout = { heightMm, blocks: nextBlocks };
      return pushDraftHistory(
        state,
        action.zone === "header"
          ? { ...draft, header: nextZone }
          : { ...draft, footer: nextZone }
      );
    }
    case "SET_INHERIT_FLAG": {
      if (draft.kind !== "chrome-override") return state;
      const base = state.sharedBranding;
      if (action.field === "inheritTheme") {
        return pushDraftHistory(state, {
          ...draft,
          inheritTheme: action.value,
          theme: { ...(action.value ? base.theme : draft.theme) },
        });
      }
      const zoneKey = action.field === "inheritHeader" ? "header" : "footer";
      const nextSelection =
        action.value && state.selection?.zone === zoneKey
          ? null
          : state.selection;
      const nextZone = cloneZone(
        action.value
          ? base[zoneKey]
          : zoneKey === "header"
            ? draft.header
            : draft.footer
      );
      return pushDraftHistory(
        state,
        zoneKey === "header"
          ? { ...draft, inheritHeader: action.value, header: nextZone }
          : { ...draft, inheritFooter: action.value, footer: nextZone },
        nextSelection
      );
    }
    case "SET_ORIENTATION": {
      if (draft.kind !== "full-page") return state;
      const bounds = getPageDimensions(action.orientation);
      return pushDraftHistory(state, {
        ...draft,
        orientation: action.orientation,
        blocks: draft.blocks.map((b) => ({
          ...b,
          ...clampRectToBounds(b, bounds, 0.5),
        })),
      });
    }
    case "ADD_BLOCK": {
      if (!isZoneEditable(draft, action.zone)) return state;
      const blocks = getZoneBlocks(draft, action.zone);
      if (!blocks) return state;
      const bounds = getZoneBounds(draft, action.zone);
      const clamped = clampRectToBounds(action.block, bounds, 0.5);
      const maxZ = blocks.reduce((max, b) => Math.max(max, b.zIndex), 0);
      const nextBlock: CanvasBlock = {
        ...action.block,
        ...clamped,
        zIndex: maxZ + 1,
      };
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, [...blocks, nextBlock]),
        { zone: action.zone, blockId: nextBlock.id }
      );
    }
    case "UPDATE_BLOCK": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId);
      if (!ctx) return state;
      const bounds = getZoneBounds(draft, action.zone);
      const merged = {
        ...ctx.target,
        ...action.patch,
        id: ctx.target.id,
        type: ctx.target.type,
      } as CanvasBlock;
      const clamped = clampRectToBounds(merged, bounds, 0.5);
      const nextBlocks = ctx.blocks.map((b) =>
        b.id === action.blockId ? { ...merged, ...clamped } : b
      );
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, nextBlocks)
      );
    }
    case "MOVE_BLOCK": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId);
      if (!ctx) return state;
      const bounds = getZoneBounds(draft, action.zone);
      const clamped = clampRectToBounds(
        {
          x: action.x,
          y: action.y,
          width: ctx.target.width,
          height: ctx.target.height,
        },
        bounds,
        0.5
      );
      const nextBlocks = ctx.blocks.map((b) =>
        b.id === action.blockId ? { ...b, x: clamped.x, y: clamped.y } : b
      );
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, nextBlocks)
      );
    }
    case "RESIZE_BLOCK": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId);
      if (!ctx) return state;
      const bounds = getZoneBounds(draft, action.zone);
      const clamped = clampRectToBounds(action.rect, bounds, 0.5);
      const nextBlocks = ctx.blocks.map((b) =>
        b.id === action.blockId ? { ...b, ...clamped } : b
      );
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, nextBlocks)
      );
    }
    case "DELETE_BLOCK": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId);
      if (!ctx) return state;
      const nextSelection =
        state.selection?.blockId === action.blockId ? null : state.selection;
      return pushDraftHistory(
        state,
        replaceZoneBlocks(
          draft,
          action.zone,
          ctx.blocks.filter((b) => b.id !== action.blockId)
        ),
        nextSelection
      );
    }
    case "DUPLICATE_BLOCK": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId, true);
      if (!ctx) return state;
      const bounds = getZoneBounds(draft, action.zone);
      const clamped = clampRectToBounds(
        {
          x: ctx.target.x + 4,
          y: ctx.target.y + 4,
          width: ctx.target.width,
          height: ctx.target.height,
        },
        bounds,
        0.5
      );
      const maxZ = ctx.blocks.reduce((max, b) => Math.max(max, b.zIndex), 0);
      const copy: CanvasBlock = {
        ...ctx.target,
        ...clamped,
        id: createSafeBlockId(ctx.target.type),
        zIndex: maxZ + 1,
        locked: undefined,
      };
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, [...ctx.blocks, copy]),
        { zone: action.zone, blockId: copy.id }
      );
    }
    case "REORDER_BLOCK_Z": {
      const ctx = getEditableTarget(draft, action.zone, action.blockId);
      if (!ctx) return state;
      const reordered = applyZReorder(
        ctx.blocks,
        action.blockId,
        action.direction
      );
      if (reordered === ctx.blocks) return state;
      return pushDraftHistory(
        state,
        replaceZoneBlocks(draft, action.zone, reordered)
      );
    }
  }
}
