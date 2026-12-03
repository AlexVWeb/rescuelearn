import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
} from "@/lib/document-builder";
import {
  buildOrganismeTemplateVariables,
  extractImageAssetIds,
  getOrganismeTemplatesData,
  matchesTemplateAssetSignature,
  resolveOrganismeChromeConfig,
  resolveOrganismeFullPageLayout,
  resolveTemplateAssetsBase64,
} from "./service";

const mockPrisma = vi.hoisted(() => ({
  organismeDocumentTemplate: {
    findMany: vi.fn(),
  },
  organismeTemplateAsset: {
    findMany: vi.fn(),
  },
}));

const mockGetFile = vi.hoisted(() => vi.fn());
const mockLogger = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/lib/r2", () => ({
  getFile: mockGetFile,
}));

vi.mock("@/lib/logger", () => ({
  logger: mockLogger,
}));

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe("document-builder/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("matchesTemplateAssetSignature", () => {
    it("accepts valid PNG and JPEG signatures", () => {
      expect(matchesTemplateAssetSignature("image/png", PNG_BUFFER)).toBe(true);
      expect(matchesTemplateAssetSignature("image/jpeg", JPEG_BUFFER)).toBe(
        true
      );
    });

    it("rejects mismatched magic bytes, short buffers, and unsupported mimes", () => {
      expect(matchesTemplateAssetSignature("image/png", JPEG_BUFFER)).toBe(
        false
      );
      expect(matchesTemplateAssetSignature("image/jpeg", PNG_BUFFER)).toBe(
        false
      );
      expect(
        matchesTemplateAssetSignature("image/png", Buffer.from([0x89, 0x50]))
      ).toBe(false);
      expect(
        matchesTemplateAssetSignature("image/svg+xml", Buffer.from("<svg/>"))
      ).toBe(false);
    });
  });

  describe("resolveTemplateAssetsBase64", () => {
    it("resolves assets to data URLs and skips failing R2 reads gracefully", async () => {
      mockGetFile
        .mockResolvedValueOnce({ buffer: PNG_BUFFER })
        .mockRejectedValueOnce(new Error("R2 unavailable"));

      const map = await resolveTemplateAssetsBase64([
        { id: "asset-1", fileKey: "k1", mimeType: "image/png" },
        { id: "asset-2", fileKey: "k2", mimeType: "image/jpeg" },
      ]);

      expect(map["asset-1"]).toBe(
        `data:image/png;base64,${PNG_BUFFER.toString("base64")}`
      );
      expect(map["asset-2"]).toBeUndefined();
      expect(mockLogger.warn).toHaveBeenCalledTimes(1);
    });

    it("returns an empty map without calling R2 when assets is empty", async () => {
      const map = await resolveTemplateAssetsBase64([]);
      expect(map).toEqual({});
      expect(mockGetFile).not.toHaveBeenCalled();
    });
  });

  describe("getOrganismeTemplatesData", () => {
    it("loads valid layouts, skips corrupt rows with logger.warn, and attaches asset dataUrls", async () => {
      const sharedLayout = createDefaultSharedBranding();
      const attestationLayout = createDefaultAttestationLayout();
      const now = new Date("2026-12-03T10:00:00.000Z");

      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([
        {
          id: "tpl-shared",
          organismeId: "org-1",
          templateKey: "__shared__",
          schemaVersion: 1,
          layout: sharedLayout,
          updatedAt: now,
        },
        {
          id: "tpl-att",
          organismeId: "org-1",
          templateKey: "attestation",
          schemaVersion: 1,
          layout: attestationLayout,
          updatedAt: now,
        },
        {
          id: "tpl-corrupt",
          organismeId: "org-1",
          templateKey: "fise-psc",
          schemaVersion: 1,
          layout: { kind: "full-page", blocks: [] }, // incompatible with fise-psc
          updatedAt: now,
        },
        {
          id: "tpl-unknown-key",
          organismeId: "org-1",
          templateKey: "unknown-key",
          schemaVersion: 1,
          layout: sharedLayout,
          updatedAt: now,
        },
      ]);

      mockPrisma.organismeTemplateAsset.findMany.mockResolvedValue([
        {
          id: "asset-1",
          organismeId: "org-1",
          label: "Tampon",
          fileKey: "dev/organisme/org-1/template-assets/asset-1.png",
          mimeType: "image/png",
          size: PNG_BUFFER.length,
          createdAt: now,
        },
      ]);
      mockGetFile.mockResolvedValue({ buffer: PNG_BUFFER });

      const result = await getOrganismeTemplatesData("org-1");

      expect(result.shared).toEqual(sharedLayout);
      expect(result.templates["__shared__"]).toEqual(sharedLayout);
      expect(result.templates["attestation"]).toEqual(attestationLayout);
      expect(result.templates["fise-psc"]).toBeUndefined();
      expect(result.records).toHaveLength(2);
      expect(result.assets).toHaveLength(1);
      expect(result.assets[0]?.dataUrl).toBe(
        `data:image/png;base64,${PNG_BUFFER.toString("base64")}`
      );
      expect(mockLogger.warn).toHaveBeenCalledTimes(2);
    });

    it("skips R2 fetches when includeAssetsBase64 is false", async () => {
      const now = new Date("2026-12-03T10:00:00.000Z");
      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([]);
      mockPrisma.organismeTemplateAsset.findMany.mockResolvedValue([
        {
          id: "asset-1",
          organismeId: "org-1",
          label: "Tampon",
          fileKey: "k1",
          mimeType: "image/png",
          size: 123,
          createdAt: now,
        },
      ]);

      const result = await getOrganismeTemplatesData("org-1", {
        includeAssetsBase64: false,
      });

      expect(mockGetFile).not.toHaveBeenCalled();
      expect(result.assetsBase64).toEqual({});
      expect(result.assets[0]?.dataUrl).toBeNull();
    });
  });

  describe("resolveOrganismeChromeConfig & resolveOrganismeFullPageLayout", () => {
    it("merges shared branding and chrome override", async () => {
      const shared = createDefaultSharedBranding();
      shared.theme.primaryColor = "#dc2626";
      const now = new Date("2026-12-03T10:00:00.000Z");

      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([
        {
          id: "tpl-shared",
          organismeId: "org-1",
          templateKey: "__shared__",
          schemaVersion: 1,
          layout: shared,
          updatedAt: now,
        },
        {
          id: "tpl-pv",
          organismeId: "org-1",
          templateKey: "pv",
          schemaVersion: 1,
          layout: {
            schemaVersion: 1,
            kind: "chrome-override",
            inheritTheme: true,
            inheritHeader: false,
            header: { heightMm: 18, blocks: [] },
            inheritFooter: true,
          },
          updatedAt: now,
        },
      ]);

      const resolved = await resolveOrganismeChromeConfig("org-1", "pv");
      expect(resolved.theme.primaryColor).toBe("#dc2626");
      expect(resolved.header).toEqual({ heightMm: 18, blocks: [] });
      expect(resolved.footer).toEqual(shared.footer);
    });

    it("resolves full-page attestation with shared theme fallback when no custom attestation exists", async () => {
      const shared = createDefaultSharedBranding();
      shared.theme.primaryColor = "#0f766e";
      const now = new Date("2026-12-03T10:00:00.000Z");

      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([
        {
          id: "tpl-shared",
          organismeId: "org-1",
          templateKey: "__shared__",
          schemaVersion: 1,
          layout: shared,
          updatedAt: now,
        },
      ]);

      const resolved = await resolveOrganismeFullPageLayout(
        "org-1",
        "attestation",
        createDefaultAttestationLayout
      );

      expect(resolved.kind).toBe("full-page");
      expect(resolved.theme.primaryColor).toBe("#0f766e");
    });
  });

  describe("buildOrganismeTemplateVariables", () => {
    it("uses documentHeader when provided and falls back to name + city otherwise", () => {
      const withHeader = buildOrganismeTemplateVariables({
        name: "Secours Lyon",
        city: "Lyon",
        documentHeader: "Ligne 1\n  Ligne 2  ",
        address: " 10 rue Test ",
        postalCode: "69001",
        phone: "04 00 00 00 00",
        email: "contact@secours.fr",
        website: "https://secours.fr",
        siret: "12345678900011",
        agreementNumber: "AGR-42",
      });

      expect(withHeader["organisme.headerText"]).toBe("Ligne 1\nLigne 2");
      expect(withHeader["organisme.address"]).toBe("10 rue Test");
      expect(withHeader["organisme.agreementNumber"]).toBe("AGR-42");

      const withoutHeader = buildOrganismeTemplateVariables({
        name: "Secours Lyon",
        city: "Lyon",
        documentHeader: null,
      });

      expect(withoutHeader["organisme.headerText"]).toBe("Secours Lyon\nLyon");
      expect(withoutHeader["organisme.siret"]).toBe("");
    });
  });

  describe("assetsBase64Mode='referenced'", () => {
    it("télécharge depuis R2 uniquement les images réellement référencées par les layouts", async () => {
      const now = new Date("2026-12-03T10:00:00.000Z");
      const shared = createDefaultSharedBranding();
      shared.header.blocks.push({
        id: "img-used",
        type: "image",
        assetId: "asset-used",
        x: 60,
        y: 4,
        width: 20,
        height: 10,
        zIndex: 4,
        visible: true,
        fit: "contain",
        opacity: 1,
      });

      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([
        {
          id: "tpl-1",
          organismeId: "org-1",
          templateKey: "__shared__",
          schemaVersion: 1,
          layout: shared,
          updatedAt: now,
        },
      ]);
      mockPrisma.organismeTemplateAsset.findMany.mockResolvedValue([
        {
          id: "asset-used",
          label: "Utilisée",
          fileKey: "dev/org-1/template-assets/used.png",
          mimeType: "image/png",
          size: 100,
          createdAt: now,
        },
        {
          id: "asset-unused",
          label: "Inutilisée",
          fileKey: "dev/org-1/template-assets/unused.png",
          mimeType: "image/png",
          size: 100,
          createdAt: now,
        },
      ]);
      mockGetFile.mockResolvedValue({
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        contentType: "image/png",
      });

      const res = await getOrganismeTemplatesData("org-1", {
        assetsBase64Mode: "referenced",
      });

      expect(mockGetFile).toHaveBeenCalledTimes(1);
      expect(mockGetFile).toHaveBeenCalledWith(
        "dev/org-1/template-assets/used.png"
      );
      expect(res.assetsBase64["asset-used"]).toMatch(
        /^data:image\/png;base64,/
      );
      expect(res.assetsBase64["asset-unused"]).toBeUndefined();
    });

    it("inclut les images placées dans overlay.blocks dans extractImageAssetIds et la résolution overlay undefined vs vide", async () => {
      const now = new Date("2026-12-03T10:00:00.000Z");
      const overrideWithOverlayImage = {
        ...createInheritingChromeOverride(),
        overlay: {
          blocks: [
            {
              id: "ov-stamp",
              type: "image" as const,
              assetId: "asset-stamp",
              x: 120,
              y: 220,
              width: 30,
              height: 30,
              zIndex: 5,
              visible: true,
              fit: "contain" as const,
              opacity: 1,
            },
          ],
        },
      };

      expect(extractImageAssetIds(overrideWithOverlayImage)).toEqual([
        "asset-stamp",
      ]);

      // overlay: undefined -> préréglage par défaut de fise-psc
      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValueOnce([
        {
          id: "tpl-fise",
          organismeId: "org-1",
          templateKey: "fise-psc",
          schemaVersion: 1,
          layout: createInheritingChromeOverride(),
          updatedAt: now,
        },
      ]);
      const resolvedDefault = await resolveOrganismeChromeConfig(
        "org-1",
        "fise-psc"
      );
      expect(resolvedDefault.overlay.length).toBeGreaterThan(0);

      // overlay: { blocks: [] } -> calque explicitement vidé
      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValueOnce([
        {
          id: "tpl-fise",
          organismeId: "org-1",
          templateKey: "fise-psc",
          schemaVersion: 1,
          layout: {
            ...createInheritingChromeOverride(),
            overlay: { blocks: [] },
          },
          updatedAt: now,
        },
      ]);
      const resolvedEmpty = await resolveOrganismeChromeConfig(
        "org-1",
        "fise-psc"
      );
      expect(resolvedEmpty.overlay).toEqual([]);
    });
  });
});
