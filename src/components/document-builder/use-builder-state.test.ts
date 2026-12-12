// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  type CanvasBlock,
  type ChromeOverrideLayout,
} from "@/lib/document-builder";
import {
  MAX_HISTORY_ENTRIES,
  builderReducer,
  createInitialBuilderState,
  serializeDraft,
  toStoredTemplateLayout,
  useBuilderState,
} from "./use-builder-state";

function makeTextBlock(
  id: string,
  overrides: Partial<CanvasBlock> = {}
): CanvasBlock {
  return {
    id,
    type: "text",
    x: 10,
    y: 4,
    width: 60,
    height: 10,
    zIndex: 1,
    visible: true,
    content: "Test",
    fontSize: 10,
    fontWeight: "normal",
    italic: false,
    underline: false,
    align: "left",
    lineHeight: 1.3,
    borderWidth: 0,
    padding: 0,
    ...overrides,
  } as CanvasBlock;
}

describe("builderReducer & useBuilderState", () => {
  beforeEach(() => {
    cleanup();
  });
  afterEach(() => {
    cleanup();
  });

  it("handles add, update, move, resize, duplicate, reorderZ, and delete", () => {
    const shared = createDefaultSharedBranding();
    let state = createInitialBuilderState({
      templateKey: "__shared__",
      mode: "chrome",
      initialLayout: shared,
    });

    const newBlock = makeTextBlock("blk-custom");
    state = builderReducer(state, {
      type: "ADD_BLOCK",
      zone: "header",
      block: newBlock,
    });
    let draft = state.history[state.historyIndex];
    expect(draft.kind).toBe("shared");
    if (draft.kind !== "shared") return;
    expect(draft.header.blocks.some((b) => b.id === "blk-custom")).toBe(true);
    expect(state.selection).toEqual({ zone: "header", blockId: "blk-custom" });

    state = builderReducer(state, {
      type: "UPDATE_BLOCK",
      zone: "header",
      blockId: "blk-custom",
      patch: { content: "Mis à jour" },
    });
    state = builderReducer(state, {
      type: "MOVE_BLOCK",
      zone: "header",
      blockId: "blk-custom",
      x: 25,
      y: 8,
    });
    state = builderReducer(state, {
      type: "RESIZE_BLOCK",
      zone: "header",
      blockId: "blk-custom",
      rect: { x: 25, y: 8, width: 80, height: 12 },
    });

    draft = state.history[state.historyIndex];
    if (draft.kind !== "shared") return;
    const updated = draft.header.blocks.find((b) => b.id === "blk-custom");
    expect(updated).toMatchObject({
      x: 25,
      y: 8,
      width: 80,
      height: 12,
      content: "Mis à jour",
    });

    state = builderReducer(state, {
      type: "REORDER_BLOCK_Z",
      zone: "header",
      blockId: "blk-custom",
      direction: "back",
    });
    draft = state.history[state.historyIndex];
    if (draft.kind !== "shared") return;
    expect(draft.header.blocks.find((b) => b.id === "blk-custom")?.zIndex).toBe(
      1
    );

    state = builderReducer(state, {
      type: "DUPLICATE_BLOCK",
      zone: "header",
      blockId: "blk-custom",
    });
    draft = state.history[state.historyIndex];
    if (draft.kind !== "shared") return;
    expect(draft.header.blocks.length).toBe(shared.header.blocks.length + 2);

    state = builderReducer(state, {
      type: "DELETE_BLOCK",
      zone: "header",
      blockId: "blk-custom",
    });
    draft = state.history[state.historyIndex];
    if (draft.kind !== "shared") return;
    expect(draft.header.blocks.some((b) => b.id === "blk-custom")).toBe(false);
  });

  it("caps undo history at 50 entries and keeps savedSnapshot isDirty accurate past 50 edits", () => {
    const shared = createDefaultSharedBranding();
    let state = createInitialBuilderState({
      templateKey: "__shared__",
      mode: "chrome",
      initialLayout: shared,
    });

    for (let i = 1; i <= 60; i++) {
      state = builderReducer(state, {
        type: "MOVE_BLOCK",
        zone: "header",
        blockId: "shared-header-logo",
        x: 10 + (i % 40),
        y: 4,
      });
    }

    expect(state.history).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(state.historyIndex).toBe(MAX_HISTORY_ENTRIES - 1);

    // Even after 49 undos (to the oldest kept history entry), isDirty remains true
    // because the original saved snapshot was pushed out of the 50-entry stack.
    for (let i = 0; i < MAX_HISTORY_ENTRIES - 1; i++) {
      state = builderReducer(state, { type: "UNDO" });
    }
    expect(state.historyIndex).toBe(0);
    expect(
      serializeDraft(state.history[state.historyIndex]) !== state.savedSnapshot
    ).toBe(true);

    // Redo restores latest edit
    for (let i = 0; i < MAX_HISTORY_ENTRIES - 1; i++) {
      state = builderReducer(state, { type: "REDO" });
    }
    expect(state.historyIndex).toBe(MAX_HISTORY_ENTRIES - 1);

    // Marking saved clears dirty state
    state = builderReducer(state, { type: "MARK_SAVED" });
    expect(
      serializeDraft(state.history[state.historyIndex]) === state.savedSnapshot
    ).toBe(true);
  });

  it("protects locked blocks from move, resize, update, reorderZ, and delete", () => {
    const attestation = createDefaultAttestationLayout();
    attestation.blocks[0] = { ...attestation.blocks[0], locked: true };
    const lockedId = attestation.blocks[0].id;

    let state = createInitialBuilderState({
      templateKey: "attestation",
      mode: "full-page",
      initialLayout: attestation,
    });
    const initialHistoryLen = state.history.length;

    state = builderReducer(state, {
      type: "MOVE_BLOCK",
      zone: "page",
      blockId: lockedId,
      x: 99,
      y: 99,
    });
    state = builderReducer(state, {
      type: "RESIZE_BLOCK",
      zone: "page",
      blockId: lockedId,
      rect: { x: 0, y: 0, width: 100, height: 100 },
    });
    state = builderReducer(state, {
      type: "UPDATE_BLOCK",
      zone: "page",
      blockId: lockedId,
      patch: { visible: false },
    });
    state = builderReducer(state, {
      type: "REORDER_BLOCK_Z",
      zone: "page",
      blockId: lockedId,
      direction: "front",
    });
    state = builderReducer(state, {
      type: "DELETE_BLOCK",
      zone: "page",
      blockId: lockedId,
    });

    expect(state.history).toHaveLength(initialHistoryLen);
    expect(serializeDraft(state.history[0])).toBe(state.savedSnapshot);
  });

  it("blocks mutations on inherited chrome-override zones/theme and seeds/resets on setInheritFlag", () => {
    const shared = createDefaultSharedBranding();
    const override = createInheritingChromeOverride();
    let state = createInitialBuilderState({
      templateKey: "fise-psc",
      mode: "chrome",
      initialLayout: override,
      sharedBranding: shared,
    });

    // Inherited theme and zones are read-only
    state = builderReducer(state, {
      type: "UPDATE_THEME",
      patch: { primaryColor: "#000000" },
    });
    state = builderReducer(state, {
      type: "ADD_BLOCK",
      zone: "header",
      block: makeTextBlock("x1"),
    });
    state = builderReducer(state, {
      type: "DELETE_BLOCK",
      zone: "header",
      blockId: "shared-header-logo",
    });
    state = builderReducer(state, {
      type: "UPDATE_ZONE_HEIGHT",
      zone: "footer",
      heightMm: 30,
    });
    expect(state.history).toHaveLength(1);

    // Disable header inheritance -> seeded from sharedBranding & editable
    state = builderReducer(state, {
      type: "SET_INHERIT_FLAG",
      field: "inheritHeader",
      value: false,
    });
    state = builderReducer(state, {
      type: "ADD_BLOCK",
      zone: "header",
      block: makeTextBlock("x2"),
    });
    let draft = state.history[state.historyIndex];
    expect(draft.kind).toBe("chrome-override");
    if (draft.kind !== "chrome-override") return;
    expect(draft.header.blocks.some((b) => b.id === "x2")).toBe(true);
    expect(state.selection).toEqual({ zone: "header", blockId: "x2" });

    // toStoredTemplateLayout omits still-inherited theme and footer, includes header
    const stored = toStoredTemplateLayout(
      "fise-psc",
      draft
    ) as ChromeOverrideLayout;
    expect(stored.inheritHeader).toBe(false);
    expect(stored.header).toBeDefined();
    expect(stored.inheritTheme).toBe(true);
    expect(stored.theme).toBeUndefined();
    expect(stored.inheritFooter).toBe(true);
    expect(stored.footer).toBeUndefined();

    // Re-enable header inheritance -> restores sharedBranding.header & clears header selection
    state = builderReducer(state, {
      type: "SET_INHERIT_FLAG",
      field: "inheritHeader",
      value: true,
    });
    draft = state.history[state.historyIndex];
    if (draft.kind !== "chrome-override") return;
    expect(draft.header.blocks.some((b) => b.id === "x2")).toBe(false);
    expect(state.selection).toBeNull();
  });

  it("supports keyboard shortcuts (Arrow nudge, Delete, Cmd/Ctrl+Z/Y) and ignores inputs", () => {
    const shared = createDefaultSharedBranding();
    const { result } = renderHook(() =>
      useBuilderState({
        templateKey: "__shared__",
        mode: "chrome",
        initialLayout: shared,
      })
    );

    act(() => {
      result.current.selectBlock({
        zone: "header",
        blockId: "shared-header-text",
      });
    });

    const initialX =
      result.current.draft.kind === "shared"
        ? (result.current.draft.header.blocks.find(
            (b) => b.id === "shared-header-text"
          )?.x ?? 0)
        : 0;

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    });
    const afterNudgeX =
      result.current.draft.kind === "shared"
        ? (result.current.draft.header.blocks.find(
            (b) => b.id === "shared-header-text"
          )?.x ?? 0)
        : 0;
    expect(afterNudgeX).toBe(initialX + 1);

    // Undo via Ctrl+Z
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "z", ctrlKey: true })
      );
    });
    const afterUndoX =
      result.current.draft.kind === "shared"
        ? (result.current.draft.header.blocks.find(
            (b) => b.id === "shared-header-text"
          )?.x ?? 0)
        : 0;
    expect(afterUndoX).toBe(initialX);

    // Input target must ignore Delete shortcut
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Delete", bubbles: true })
      );
    });
    expect(
      result.current.draft.kind === "shared" &&
        result.current.draft.header.blocks.some(
          (b) => b.id === "shared-header-text"
        )
    ).toBe(true);
    document.body.removeChild(input);
  });

  it("preserves height 0.5 mm on RESIZE_BLOCK (e.g. divider)", () => {
    const divider = makeTextBlock("div-1", {
      type: "divider",
      orientation: "horizontal",
      thickness: 0.4,
      height: 2,
    } as Partial<CanvasBlock>);
    let state = createInitialBuilderState({
      templateKey: "__shared__",
      mode: "chrome",
      initialLayout: createDefaultSharedBranding(),
    });
    state = builderReducer(state, {
      type: "ADD_BLOCK",
      zone: "header",
      block: divider,
    });
    state = builderReducer(state, {
      type: "RESIZE_BLOCK",
      zone: "header",
      blockId: "div-1",
      rect: { x: 10, y: 10, width: 80, height: 0.5 },
    });
    const draft = state.history[state.historyIndex];
    expect(
      draft.kind === "shared" &&
        draft.header.blocks.find((b) => b.id === "div-1")?.height
    ).toBe(0.5);
  });
});
