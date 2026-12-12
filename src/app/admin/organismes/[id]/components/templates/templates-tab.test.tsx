// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  SHARED_TEMPLATE_KEY,
  createDefaultSharedBranding,
} from "@/lib/document-builder";
import type { OrganismeTemplatesClientData } from "@/lib/document-builder/runtime";
import { TemplatesTab } from "./templates-tab";

const refreshMock = vi.fn();
const saveMock = vi.fn();
const resetMock = vi.fn();
const uploadMock = vi.fn();
const deleteMock = vi.fn();
const buildPreviewMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/app/actions/document-templates.actions", () => ({
  saveDocumentTemplateAction: (...args: unknown[]) => saveMock(...args),
  resetDocumentTemplateAction: (...args: unknown[]) => resetMock(...args),
  uploadTemplateAssetAction: (...args: unknown[]) => uploadMock(...args),
  deleteTemplateAssetAction: (...args: unknown[]) => deleteMock(...args),
}));

vi.mock("./template-preview", () => ({
  buildTemplatePreview: (...args: unknown[]) => buildPreviewMock(...args),
}));

vi.mock("./pdf-thumbnail", () => ({
  PdfThumbnail: ({ title }: { title: string }) => (
    <div data-testid={`thumb-${title}`} />
  ),
}));

vi.mock("@/components/document-builder/document-builder", () => ({
  DocumentBuilder: ({
    templateKey,
    mode,
    onSave,
    onReset,
    onPreviewPdf,
  }: {
    templateKey: string;
    mode: string;
    onSave: (layout: unknown) => Promise<void>;
    onReset?: () => Promise<void>;
    onPreviewPdf?: (layout: unknown) => Promise<void>;
  }) => {
    const sampleShared = createDefaultSharedBranding();
    sampleShared.theme.primaryColor = "#dc2626";
    return (
      <div
        data-testid="mock-document-builder"
        data-key={templateKey}
        data-mode={mode}
      >
        <button type="button" onClick={() => void onSave(sampleShared)}>
          Mock Save
        </button>
        {onReset && (
          <button type="button" onClick={() => void onReset()}>
            Mock Reset
          </button>
        )}
        {onPreviewPdf && (
          <button type="button" onClick={() => void onPreviewPdf(sampleShared)}>
            Mock Preview PDF
          </button>
        )}
      </div>
    );
  },
}));

class MockIntersectionObserver {
  private cb: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb;
  }
  observe() {
    this.cb(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
  disconnect() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds = [];
}

const BASE_DATA: OrganismeTemplatesClientData = {
  shared: null,
  templates: {},
  assets: [],
  assetsBase64: {},
  organismeVariables: {
    "organisme.name": "Croix Exemple",
    "organisme.city": "Lyon",
  },
};

const BASE_ORGANISME = {
  name: "Croix Exemple",
  city: "Lyon",
  federation: "CROIX_BLANCHE" as const,
  federationName: null,
  documentHeader: null,
};

describe("TemplatesTab (Lot 4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    buildPreviewMock.mockResolvedValue(new Blob(["%PDF-1.4"]));
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:preview");
    } else {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  afterEach(() => {
    cleanup();
  });

  it("affiche la carte Charte partagée et ouvre le Builder sur __shared__", async () => {
    const savedLayout = createDefaultSharedBranding();
    savedLayout.theme.primaryColor = "#dc2626";
    saveMock.mockResolvedValue({
      success: true,
      data: {
        id: "tpl-1",
        templateKey: SHARED_TEMPLATE_KEY,
        schemaVersion: 1,
        layout: savedLayout,
        updatedAt: new Date().toISOString(),
      },
    });

    render(
      <TemplatesTab
        organismeId="org-1"
        organisme={BASE_ORGANISME}
        logoBase64={null}
        initialTemplatesData={BASE_DATA}
      />
    );

    expect(screen.getByText("Charte partagée des documents")).toBeTruthy();
    expect(screen.getByText("Par défaut")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /Personnaliser la charte/i })
    );

    const builder = await screen.findByTestId("mock-document-builder");
    expect(builder.getAttribute("data-key")).toBe(SHARED_TEMPLATE_KEY);

    fireEvent.click(screen.getByRole("button", { name: "Mock Save" }));

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith(
        expect.objectContaining({
          organismeId: "org-1",
          templateKey: SHARED_TEMPLATE_KEY,
        })
      );
    });

    expect(refreshMock).toHaveBeenCalled();
    expect(await screen.findByText("Personnalisée")).toBeTruthy();
  });

  it("affiche les boutons Personnaliser uniquement sur les modèles compatibles (FISE/Grilles/PV) et permet le reset", async () => {
    resetMock.mockResolvedValue({
      success: true,
      data: { templateKey: "pv" },
    });

    render(
      <TemplatesTab
        organismeId="org-1"
        organisme={BASE_ORGANISME}
        logoBase64={null}
        initialTemplatesData={BASE_DATA}
      />
    );

    // Tous les 9 modèles disponibles sont personnalisables (8 en mode charte + attestation en mode page complète)
    const customizeButtons = screen.getAllByRole("button", {
      name: /^Personnaliser$/i,
    });
    expect(customizeButtons).toHaveLength(9);

    // Le 2e modèle dans "Documents communs" est l'Attestation (mode full-page)
    fireEvent.click(customizeButtons[1]);
    const attBuilder = await screen.findByTestId("mock-document-builder");
    expect(attBuilder.getAttribute("data-key")).toBe("attestation");
    expect(attBuilder.getAttribute("data-mode")).toBe("full-page");

    // Le 3e modèle dans "Documents communs" est le PV de formation (mode chrome)
    fireEvent.click(customizeButtons[2]);

    const builder = await screen.findByTestId("mock-document-builder");
    expect(builder.getAttribute("data-key")).toBe("pv");
    expect(builder.getAttribute("data-mode")).toBe("chrome");

    fireEvent.click(screen.getByRole("button", { name: "Mock Reset" }));
    await waitFor(() => {
      expect(resetMock).toHaveBeenCalledWith({
        organismeId: "org-1",
        templateKey: "pv",
      });
    });

    // Croix Blanche a déjà une trame officielle -> pas d'encart de demande
    expect(screen.queryByTestId("federation-variant-callout")).toBeNull();
  });

  it("affiche tous les 9 modèles (dont le PV) et un encart discret pour une fédération sans variante dédiée", async () => {
    render(
      <TemplatesTab
        organismeId="org-2"
        organisme={{ ...BASE_ORGANISME, federation: "FFSS" }}
        logoBase64={null}
        initialTemplatesData={BASE_DATA}
      />
    );

    expect(await screen.findByTestId("thumb-PV de formation")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /^Personnaliser$/i })
    ).toHaveLength(9);
    expect(screen.getByTestId("federation-variant-callout")).toBeTruthy();
  });
});
