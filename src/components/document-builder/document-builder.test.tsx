// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  type SharedBrandingLayout,
} from "@/lib/document-builder";
import { DocumentBuilder } from "./document-builder";

describe("DocumentBuilder UI", () => {
  beforeEach(() => {
    cleanup();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders chrome mode with locked business body, adds & edits a block, and saves valid SharedBrandingLayout", async () => {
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

    expect(screen.getByTestId("locked-business-body")).toBeDefined();
    expect(screen.getByTestId("palette-item-signature")).toBeDefined();

    const saveBtn = screen.getByRole("button", {
      name: /enregistrer/i,
    }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);

    // Quick-add heading block
    fireEvent.click(screen.getByTestId("palette-item-heading"));
    expect(screen.getByTestId("unsaved-badge")).toBeDefined();

    // Edit content in BlockInspector
    const textarea = screen.getByLabelText("Contenu") as HTMLTextAreaElement;
    fireEvent.change(textarea, {
      target: { value: "Nouvel en-tête officiel" },
    });

    expect(saveBtn.disabled).toBe(false);
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    const savedPayload = onSave.mock.calls[0][0] as SharedBrandingLayout;
    expect(savedPayload.kind).toBe("shared");
    expect(
      savedPayload.header.blocks.some(
        (b) => b.type === "heading" && b.content === "Nouvel en-tête officiel"
      )
    ).toBe(true);
  });

  it("enforces read-only inherited zones in chrome-override mode and allows unlocking", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const shared = createDefaultSharedBranding();
    const override = createInheritingChromeOverride();

    render(
      <DocumentBuilder
        templateKey="pv"
        mode="chrome"
        initialLayout={override}
        sharedBranding={shared}
        assets={[]}
        onSave={onSave}
      />
    );

    expect(screen.getByTestId("zone-readonly-overlay-header")).toBeDefined();
    expect(screen.getByTestId("zone-readonly-overlay-footer")).toBeDefined();
    // Le calque overlay est toujours éditable sur chrome-override
    expect(screen.getByTestId("canvas-zone-overlay")).toBeDefined();
    expect(
      (screen.getByTestId("palette-item-text") as HTMLButtonElement).disabled
    ).toBe(false);

    // Unlock header zone
    const unlockButtons = screen.getAllByRole("button", {
      name: /personnaliser cette zone/i,
    });
    fireEvent.click(unlockButtons[0]);

    expect(screen.queryByTestId("zone-readonly-overlay-header")).toBeNull();
    expect(
      (screen.getByTestId("palette-item-text") as HTMLButtonElement).disabled
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /enregistrer/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    const payload = onSave.mock.calls[0][0];
    expect(payload.kind).toBe("chrome-override");
    expect(payload.inheritHeader).toBe(false);
    expect(payload.header).toBeDefined();
    expect(payload.inheritFooter).toBe(true);
    expect(payload.footer).toBeUndefined();
    expect(payload.theme).toBeUndefined();
  });

  it("enforces attestation missing-signature guard when signature is deleted or hidden", () => {
    const onSave = vi.fn();
    const attestation = createDefaultAttestationLayout();

    render(
      <DocumentBuilder
        templateKey="attestation"
        mode="full-page"
        initialLayout={attestation}
        assets={[]}
        onSave={onSave}
      />
    );

    expect(screen.getByTestId("palette-item-signature")).toBeDefined();
    expect(screen.queryByTestId("attestation-signature-warning")).toBeNull();

    // Select signature block and delete it
    fireEvent.click(screen.getByTestId("canvas-block-att-signature"));
    fireEvent.click(screen.getByRole("button", { name: /supprimer le bloc/i }));

    expect(screen.getByTestId("attestation-signature-warning")).toBeDefined();
    expect(
      (
        screen.getByRole("button", {
          name: /enregistrer/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("protects locked blocks, renders hidden blocks with EyeOff badge, and shows missing asset placeholder", () => {
    const attestation = createDefaultAttestationLayout();
    attestation.blocks = [
      { ...attestation.blocks[0], locked: true },
      { ...attestation.blocks[2], visible: false },
      {
        id: "img-missing",
        type: "image",
        assetId: "missing-asset-id",
        x: 20,
        y: 120,
        width: 40,
        height: 20,
        zIndex: 5,
        visible: true,
        fit: "contain",
        opacity: 1,
      },
      attestation.blocks[attestation.blocks.length - 1],
    ];

    render(
      <DocumentBuilder
        templateKey="attestation"
        mode="full-page"
        initialLayout={attestation}
        assets={[]}
        onSave={vi.fn()}
      />
    );

    // Locked block badge & inspector guard
    expect(screen.getByTestId("block-locked-badge-att-logo")).toBeDefined();
    fireEvent.click(screen.getByTestId("canvas-block-att-logo"));
    expect(screen.getByTestId("locked-block-notice")).toBeDefined();
    expect(
      (
        screen.getByRole("button", {
          name: /supprimer le bloc/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);

    // Hidden block stays rendered on canvas with EyeOff badge and can be clicked
    const hiddenBlock = screen.getByTestId("canvas-block-att-title");
    expect(hiddenBlock.getAttribute("data-hidden")).toBe("true");
    expect(screen.getByTestId("block-hidden-badge-att-title")).toBeDefined();

    // Missing asset shows clean fallback placeholder
    expect(screen.getByText("Image introuvable")).toBeDefined();
  });

  it("affiche la checklist contrat, permet '+ Placer', autorise la sauvegarde avec avertissement sur fise-psc, et masque/affiche pageTarget selon multiPage", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const shared = createDefaultSharedBranding();
    const emptyOverlay = {
      ...createInheritingChromeOverride(),
      overlay: { blocks: [] },
    };

    const { unmount } = render(
      <DocumentBuilder
        templateKey="fise-psc"
        mode="chrome"
        initialLayout={emptyOverlay}
        sharedBranding={shared}
        assets={[]}
        onSave={onSave}
      />
    );

    // Checklist affichée avec signature formateur manquante
    expect(screen.getByTestId("contract-checklist")).toBeDefined();
    const sigItem = screen.getByTestId("contract-item-sig-fise-psc-formateur");
    expect(sigItem.getAttribute("data-satisfied")).toBe("false");
    expect(screen.getByTestId("contract-toolbar-warning")).toBeDefined();

    // Clic sur '+ Placer' ajoute le bloc signature dans overlay et satisfait le contrat
    fireEvent.click(
      screen.getByTestId("contract-place-sig-fise-psc-formateur")
    );
    expect(
      screen
        .getByTestId("contract-item-sig-fise-psc-formateur")
        .getAttribute("data-satisfied")
    ).toBe("true");

    // fise-psc n'est pas multi-pages -> sélecteur pageTarget masqué
    expect(screen.queryByTestId("overlay-page-target-field")).toBeNull();

    // Sauvegarde autorisée même avec des variables recommandées manquantes
    fireEvent.click(screen.getByRole("button", { name: /enregistrer/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    unmount();

    // Sur PV (multi-pages), le sélecteur pageTarget est visible pour un bloc overlay
    render(
      <DocumentBuilder
        templateKey="pv"
        mode="chrome"
        initialLayout={createInheritingChromeOverride()}
        sharedBranding={shared}
        assets={[]}
        onSave={vi.fn()}
      />
    );
    fireEvent.click(
      screen.getByTestId("canvas-block-overlay-pv-sig-formateur")
    );
    expect(screen.getByTestId("overlay-page-target-field")).toBeDefined();
  });
});
