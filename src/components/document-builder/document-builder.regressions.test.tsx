// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  type ChromeOverrideLayout,
} from "@/lib/document-builder";
import { DocumentBuilder } from "./document-builder";
import { createDefaultBlock } from "./types";
import { useBuilderState } from "./use-builder-state";

describe("DocumentBuilder regressions (Gate 2 Challenger)", () => {
  beforeEach(() => {
    cleanup();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("Bug 2: clearing a numeric field (fontSize) must not commit 0 and break validation on save", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const shared = createDefaultSharedBranding();

    render(
      <DocumentBuilder
        templateKey="__shared__"
        mode="chrome"
        initialLayout={shared}
        assets={[]}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByTestId("canvas-block-shared-header-text"));
    const fontSizeInput = screen.getByLabelText(
      "Taille (pt)"
    ) as HTMLInputElement;

    // User clears the input before typing a new value
    fireEvent.change(fontSizeInput, { target: { value: "" } });

    // Save should still succeed with a valid schema fontSize (>= 6), not fail with fontSize = 0
    fireEvent.click(screen.getByRole("button", { name: /enregistrer/i }));
    await waitFor(() => {
      expect(screen.queryByTestId("builder-save-error")).toBeNull();
    });
  });

  it("Bug 3: resetting a customized chrome-override restores inheriting zones", async () => {
    const shared = createDefaultSharedBranding();
    const customOverride: ChromeOverrideLayout = {
      schemaVersion: 1,
      kind: "chrome-override",
      inheritTheme: false,
      theme: { ...shared.theme, primaryColor: "#dc2626" },
      inheritHeader: false,
      header: { heightMm: 45, blocks: [] },
      inheritFooter: true,
    };
    const onReset = vi.fn().mockResolvedValue(undefined);

    render(
      <DocumentBuilder
        templateKey="pv"
        mode="chrome"
        initialLayout={customOverride}
        sharedBranding={shared}
        assets={[]}
        onSave={vi.fn()}
        onReset={onReset}
      />
    );

    expect(screen.queryByTestId("zone-readonly-overlay-header")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /réinitialiser/i }));
    await waitFor(() => {
      expect(onReset).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId("zone-readonly-overlay-header")).toBeDefined();
    expect(screen.getByTestId("zone-readonly-overlay-footer")).toBeDefined();
    expect(screen.queryByTestId("unsaved-badge")).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: /enregistrer/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it("NumberInput clamps out-of-range values, restores value on blur after clearing, and protects ThemeInspector zone heights", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const shared = createDefaultSharedBranding();

    render(
      <DocumentBuilder
        templateKey="__shared__"
        mode="chrome"
        initialLayout={shared}
        assets={[]}
        onSave={onSave}
      />
    );

    // ThemeInspector header height clearing must not commit 0
    const headerHeightInput = screen.getByLabelText(
      "En-tête (mm)"
    ) as HTMLInputElement;
    const initialHeaderHeight = headerHeightInput.value;
    fireEvent.change(headerHeightInput, { target: { value: "" } });
    expect(headerHeightInput.value).toBe("");
    fireEvent.blur(headerHeightInput);
    expect(headerHeightInput.value).toBe(initialHeaderHeight);

    // Out-of-range value clamps to max (120) on blur and save
    fireEvent.change(headerHeightInput, { target: { value: "500" } });
    fireEvent.blur(headerHeightInput);
    expect(headerHeightInput.value).toBe("120");

    // BlockInspector NumberInput clears, restores on blur, and clamps to [min, max]
    fireEvent.click(screen.getByTestId("canvas-block-shared-header-text"));
    const fontSizeInput = screen.getByLabelText(
      "Taille (pt)"
    ) as HTMLInputElement;
    const initialFontSize = fontSizeInput.value;
    fireEvent.change(fontSizeInput, { target: { value: "" } });
    fireEvent.blur(fontSizeInput);
    expect(fontSizeInput.value).toBe(initialFontSize);

    fireEvent.change(fontSizeInput, { target: { value: "999" } });
    fireEvent.blur(fontSizeInput);
    expect(fontSizeInput.value).toBe("36");

    fireEvent.click(screen.getByRole("button", { name: /enregistrer/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
  });

  it("useBuilderState.resetDraft resets chrome-override to inheriting and clears isDirty", () => {
    const shared = createDefaultSharedBranding();
    const custom: ChromeOverrideLayout = {
      schemaVersion: 1,
      kind: "chrome-override",
      inheritTheme: false,
      theme: { ...shared.theme, primaryColor: "#dc2626" },
      inheritHeader: false,
      header: { heightMm: 45, blocks: [] },
      inheritFooter: true,
    };
    const { result } = renderHook(() =>
      useBuilderState({
        templateKey: "pv",
        mode: "chrome",
        initialLayout: custom,
        sharedBranding: shared,
      })
    );

    act(() => {
      result.current.updateZoneHeight("header", 50);
    });
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.resetDraft();
    });
    expect(result.current.draft).toMatchObject({
      kind: "chrome-override",
      inheritTheme: true,
      inheritHeader: true,
      inheritFooter: true,
    });
    expect(result.current.isDirty).toBe(false);
  });

  it("places newly added blocks above existing ones (zIndex = maxZ + 1)", () => {
    const shared = createDefaultSharedBranding();
    const { result } = renderHook(() =>
      useBuilderState({
        templateKey: "__shared__",
        mode: "chrome",
        initialLayout: shared,
      })
    );

    const newBlock = createDefaultBlock("text");
    expect(newBlock.zIndex).toBe(1);

    act(() => {
      result.current.addBlock("header", newBlock);
    });

    const header =
      result.current.draft.kind !== "full-page"
        ? result.current.draft.header
        : null;
    const added = header?.blocks.find((b) => b.id === newBlock.id);
    expect(added?.zIndex).toBe(4); // default header has max zIndex = 3
  });

  it("clamps zone blocks inside bounds when reducing header/footer height", () => {
    const shared = createDefaultSharedBranding();
    const { result } = renderHook(() =>
      useBuilderState({
        templateKey: "__shared__",
        mode: "chrome",
        initialLayout: shared,
      })
    );

    act(() => {
      result.current.updateZoneHeight("header", 12);
    });

    const header =
      result.current.draft.kind !== "full-page"
        ? result.current.draft.header
        : null;
    expect(header?.heightMm).toBe(12);
    for (const block of header?.blocks ?? []) {
      expect(block.y + block.height).toBeLessThanOrEqual(12);
    }
  });

  it("ignores global keyboard shortcuts when shortcutsDisabled is true", () => {
    const shared = createDefaultSharedBranding();
    const { result } = renderHook(() =>
      useBuilderState({
        templateKey: "__shared__",
        mode: "chrome",
        initialLayout: shared,
        shortcutsDisabled: true,
      })
    );

    act(() => {
      result.current.selectBlock({
        zone: "header",
        blockId: "shared-header-text",
      });
    });

    fireEvent.keyDown(window, { key: "Delete" });

    const header =
      result.current.draft.kind !== "full-page"
        ? result.current.draft.header
        : null;
    expect(header?.blocks.some((b) => b.id === "shared-header-text")).toBe(
      true
    );
  });

  it("toggles visible grid and alignment guides overlays from toolbar buttons", () => {
    const shared = createDefaultSharedBranding();
    render(
      <DocumentBuilder
        templateKey="__shared__"
        mode="chrome"
        initialLayout={shared}
        assets={[]}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByTestId("canvas-grid-header")).toBeDefined();
    expect(screen.getByTestId("canvas-guides-header")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /grille/i }));
    expect(screen.queryByTestId("canvas-grid-header")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /repères/i }));
    expect(screen.queryByTestId("canvas-guides-header")).toBeNull();
  });

  it("allows adding a signature block with dynamic variables in chrome mode", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const shared = createDefaultSharedBranding();

    render(
      <DocumentBuilder
        templateKey="__shared__"
        mode="chrome"
        initialLayout={shared}
        assets={[]}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByTestId("palette-item-signature"));
    const labelInput = screen.getByLabelText("Libellé") as HTMLTextAreaElement;
    fireEvent.change(labelInput, {
      target: {
        value:
          "Formateurs : {{formateur.allNames}} — Le {{document.signatureDate}}",
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /enregistrer/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    const saved = onSave.mock.calls[0][0];
    expect(
      saved.header.blocks.some(
        (b: { type: string; label?: string }) =>
          b.type === "signature" &&
          b.label ===
            "Formateurs : {{formateur.allNames}} — Le {{document.signatureDate}}"
      )
    ).toBe(true);
  });

  it("does not trigger an infinite render loop when onChromePreviewChange updates parent state with an inline callback", () => {
    const shared = createDefaultSharedBranding();
    const override = createInheritingChromeOverride();
    const onChangeSpy = vi.fn();

    function ParentHarness() {
      const [, setChromeState] = React.useState<unknown>(null);
      return (
        <DocumentBuilder
          templateKey="fise-psc"
          mode="chrome"
          initialLayout={override}
          sharedBranding={shared}
          assets={[]}
          onSave={vi.fn()}
          onChromePreviewChange={(chrome) => {
            onChangeSpy(chrome);
            setChromeState({ chrome });
          }}
        />
      );
    }

    render(<ParentHarness />);
    expect(onChangeSpy).toHaveBeenCalledTimes(1);

    // Adding a block on overlay must NOT re-trigger onChromePreviewChange
    fireEvent.click(screen.getByTestId("palette-item-text"));
    expect(onChangeSpy).toHaveBeenCalledTimes(1);
  });
});
