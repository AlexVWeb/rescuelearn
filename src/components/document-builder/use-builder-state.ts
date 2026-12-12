"use client";

import { useCallback, useEffect, useReducer } from "react";
import {
  SHARED_TEMPLATE_KEY,
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  roundMm,
  type CanvasBlock,
  type DocumentTemplateKey,
  type DocumentTheme,
  type PageOrientation,
  type RectMm,
  type SharedBrandingLayout,
  type StoredTemplateLayout,
} from "@/lib/document-builder";
import {
  MAX_HISTORY_ENTRIES,
  builderReducer,
  createInitialBuilderState,
  getZoneBlocks,
  getZoneBounds,
  isZoneEditable,
  layoutToBuilderDraft,
  serializeDraft,
  toStoredTemplateLayout,
  type BuilderAction,
  type BuilderState,
  type InheritField,
  type ZOrderDirection,
} from "./builder-reducer";
import type {
  BuilderSelection,
  BuilderZoneKey,
  DocumentBuilderMode,
} from "./types";

export {
  MAX_HISTORY_ENTRIES,
  builderReducer,
  createInitialBuilderState,
  getZoneBounds,
  layoutToBuilderDraft,
  serializeDraft,
  toStoredTemplateLayout,
  type BuilderAction,
  type BuilderState,
  type InheritField,
  type ZOrderDirection,
};

function isEditableInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

export function useBuilderState(params: {
  templateKey: DocumentTemplateKey;
  mode: DocumentBuilderMode;
  initialLayout: StoredTemplateLayout;
  sharedBranding?: SharedBrandingLayout | null;
  shortcutsDisabled?: boolean;
}) {
  const [state, dispatch] = useReducer(
    builderReducer,
    params,
    createInitialBuilderState
  );

  const draft = state.history[state.historyIndex];
  const canUndo = state.historyIndex > 0;
  const canRedo = state.historyIndex < state.history.length - 1;
  const isDirty = serializeDraft(draft) !== state.savedSnapshot;

  const selectedBlock = (() => {
    if (!state.selection) return null;
    const blocks = getZoneBlocks(draft, state.selection.zone);
    return blocks?.find((b) => b.id === state.selection?.blockId) ?? null;
  })();

  const selectBlock = useCallback((selection: BuilderSelection) => {
    dispatch({ type: "SELECT_BLOCK", selection });
  }, []);

  const clearSelection = useCallback(() => {
    dispatch({ type: "CLEAR_SELECTION" });
  }, []);

  const addBlock = useCallback((zone: BuilderZoneKey, block: CanvasBlock) => {
    dispatch({ type: "ADD_BLOCK", zone, block });
  }, []);

  const updateBlock = useCallback(
    (zone: BuilderZoneKey, blockId: string, patch: Partial<CanvasBlock>) => {
      dispatch({ type: "UPDATE_BLOCK", zone, blockId, patch });
    },
    []
  );

  const moveBlock = useCallback(
    (zone: BuilderZoneKey, blockId: string, x: number, y: number) => {
      dispatch({ type: "MOVE_BLOCK", zone, blockId, x, y });
    },
    []
  );

  const resizeBlock = useCallback(
    (zone: BuilderZoneKey, blockId: string, rect: RectMm) => {
      dispatch({ type: "RESIZE_BLOCK", zone, blockId, rect });
    },
    []
  );

  const deleteBlock = useCallback((zone: BuilderZoneKey, blockId: string) => {
    dispatch({ type: "DELETE_BLOCK", zone, blockId });
  }, []);

  const duplicateBlock = useCallback(
    (zone: BuilderZoneKey, blockId: string) => {
      dispatch({ type: "DUPLICATE_BLOCK", zone, blockId });
    },
    []
  );

  const reorderBlockZ = useCallback(
    (zone: BuilderZoneKey, blockId: string, direction: ZOrderDirection) => {
      dispatch({ type: "REORDER_BLOCK_Z", zone, blockId, direction });
    },
    []
  );

  const updateTheme = useCallback((patch: Partial<DocumentTheme>) => {
    dispatch({ type: "UPDATE_THEME", patch });
  }, []);

  const updateZoneHeight = useCallback(
    (zone: "header" | "footer", heightMm: number) => {
      dispatch({ type: "UPDATE_ZONE_HEIGHT", zone, heightMm });
    },
    []
  );

  const setInheritFlag = useCallback((field: InheritField, value: boolean) => {
    dispatch({ type: "SET_INHERIT_FLAG", field, value });
  }, []);

  const setOrientation = useCallback((orientation: PageOrientation) => {
    dispatch({ type: "SET_ORIENTATION", orientation });
  }, []);

  const undo = useCallback(() => dispatch({ type: "UNDO" }), []);
  const redo = useCallback(() => dispatch({ type: "REDO" }), []);
  const resetOverlay = useCallback(
    () => dispatch({ type: "RESET_OVERLAY" }),
    []
  );

  const resetDraft = useCallback(
    (nextLayout?: StoredTemplateLayout) => {
      const fallbackLayout =
        nextLayout ??
        (params.templateKey === SHARED_TEMPLATE_KEY
          ? createDefaultSharedBranding()
          : params.mode === "full-page"
            ? createDefaultAttestationLayout()
            : createInheritingChromeOverride());
      dispatch({ type: "RESET_DRAFT", nextLayout: fallbackLayout });
    },
    [params.mode, params.templateKey]
  );

  const markSaved = useCallback(() => dispatch({ type: "MARK_SAVED" }), []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableInputTarget(event.target)) return;

      const isMod = event.metaKey || event.ctrlKey;
      const lower = event.key.toLowerCase();

      if (isMod && lower === "z" && !event.shiftKey) {
        event.preventDefault();
        dispatch({ type: "UNDO" });
        return;
      }

      if (isMod && ((lower === "z" && event.shiftKey) || lower === "y")) {
        event.preventDefault();
        dispatch({ type: "REDO" });
        return;
      }

      if (!state.selection || !selectedBlock || selectedBlock.locked) return;
      if (!isZoneEditable(draft, state.selection.zone)) return;

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        dispatch({
          type: "DELETE_BLOCK",
          zone: state.selection.zone,
          blockId: selectedBlock.id,
        });
        return;
      }

      const step = event.shiftKey ? 0.5 : 1;
      let dx = 0;
      let dy = 0;
      if (event.key === "ArrowLeft") dx = -step;
      else if (event.key === "ArrowRight") dx = step;
      else if (event.key === "ArrowUp") dy = -step;
      else if (event.key === "ArrowDown") dy = step;
      else return;

      event.preventDefault();
      dispatch({
        type: "MOVE_BLOCK",
        zone: state.selection.zone,
        blockId: selectedBlock.id,
        x: roundMm(selectedBlock.x + dx),
        y: roundMm(selectedBlock.y + dy),
      });
    };

    if (params.shortcutsDisabled) return;

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [draft, params.shortcutsDisabled, selectedBlock, state.selection]);

  return {
    draft,
    selection: state.selection,
    selectedBlock,
    canUndo,
    canRedo,
    isDirty,
    selectBlock,
    clearSelection,
    addBlock,
    updateBlock,
    moveBlock,
    resizeBlock,
    deleteBlock,
    duplicateBlock,
    reorderBlockZ,
    updateTheme,
    updateZoneHeight,
    setInheritFlag,
    setOrientation,
    undo,
    redo,
    resetOverlay,
    resetDraft,
    markSaved,
  };
}
