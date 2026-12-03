import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
} from "@/lib/document-builder";
import {
  deleteTemplateAssetAction,
  getDocumentTemplatesAction,
  resetDocumentTemplateAction,
  saveDocumentTemplateAction,
  uploadTemplateAssetAction,
} from "./document-templates.actions";

const mockPrisma = vi.hoisted(() => ({
  organisme: { findUnique: vi.fn() },
  organismeDocumentTemplate: {
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
  organismeTemplateAsset: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockGetUserContext = vi.hoisted(() => vi.fn());
const mockRevalidatePath = vi.hoisted(() => vi.fn());
const mockUploadFile = vi.hoisted(() => vi.fn());
const mockDeleteFile = vi.hoisted(() => vi.fn());
const mockGetFile = vi.hoisted(() => vi.fn());
const mockLogger = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/context", () => ({ getUserContext: mockGetUserContext }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/r2", () => ({
  uploadFile: mockUploadFile,
  deleteFile: mockDeleteFile,
  getFile: mockGetFile,
  getStorageKey: (orgId: string, type: string, filename: string) =>
    `dev/organisme/${orgId}/${type}/${filename}`,
}));
vi.mock("@/lib/logger", () => ({ logger: mockLogger }));

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

function makeUser(
  overrides: { id?: string; roles?: string[]; organismeId?: string | null } = {}
) {
  return {
    id: overrides.id ?? "user-1",
    email: "user@test.fr",
    name: "Test User",
    roles: overrides.roles ?? ["ADMIN_ORGANISME"],
    organismeId:
      overrides.organismeId === undefined ? "org-1" : overrides.organismeId,
    firstName: "Test",
    lastName: "User",
  };
}

const ADMIN_ORG_1 = makeUser({
  roles: ["ADMIN_ORGANISME"],
  organismeId: "org-1",
});

function fileForm(file: File, label?: string) {
  const form = new FormData();
  form.set("file", file);
  if (label !== undefined) form.set("label", label);
  return form;
}

describe("document-templates.actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValue([]);
    mockPrisma.organismeTemplateAsset.findMany.mockResolvedValue([]);
  });

  describe("Auth & RBAC isolation", () => {
    it("returns Unauthorized when getUserContext throws auth error", async () => {
      mockGetUserContext.mockRejectedValue(new Error("Non autorisé"));
      expect(await getDocumentTemplatesAction()).toEqual({
        success: false,
        error: "Unauthorized",
      });
    });

    it("forbids PLAYER on read and write actions", async () => {
      mockGetUserContext.mockResolvedValue(makeUser({ roles: ["PLAYER"] }));
      expect(await getDocumentTemplatesAction()).toEqual({
        success: false,
        error: "Forbidden",
      });
      expect(
        await saveDocumentTemplateAction({
          templateKey: "__shared__",
          layout: createDefaultSharedBranding(),
        })
      ).toEqual({ success: false, error: "Forbidden" });
    });

    it("allows FORMATEUR on read but forbids FORMATEUR on all write actions", async () => {
      mockGetUserContext.mockResolvedValue(makeUser({ roles: ["FORMATEUR"] }));
      expect((await getDocumentTemplatesAction()).success).toBe(true);
      const shared = createDefaultSharedBranding();
      const form = fileForm(
        new File([PNG_BYTES], "logo.png", { type: "image/png" })
      );
      const writes = await Promise.all([
        saveDocumentTemplateAction({
          templateKey: "__shared__",
          layout: shared,
        }),
        resetDocumentTemplateAction({ templateKey: "pv" }),
        uploadTemplateAssetAction(form),
        deleteTemplateAssetAction({ assetId: "asset-1" }),
      ]);
      for (const r of writes) {
        expect(r).toEqual({ success: false, error: "Forbidden" });
      }
    });

    it("forbids ADMIN_ORGANISME from accessing another organisme", async () => {
      mockGetUserContext.mockResolvedValue(ADMIN_ORG_1);
      expect(await getDocumentTemplatesAction("org-2")).toEqual({
        success: false,
        error: "Forbidden",
      });
      expect(
        await saveDocumentTemplateAction({
          templateKey: "__shared__",
          layout: createDefaultSharedBranding(),
          organismeId: "org-2",
        })
      ).toEqual({ success: false, error: "Forbidden" });
    });

    it("handles SUPER_ADMIN with organismeId null targeting missing or valid organisme", async () => {
      mockGetUserContext.mockResolvedValue(
        makeUser({ roles: ["SUPER_ADMIN"], organismeId: null })
      );
      expect(await getDocumentTemplatesAction()).toEqual({
        success: false,
        error: "Aucun organisme associé",
      });

      mockPrisma.organisme.findUnique.mockResolvedValueOnce(null);
      expect(await getDocumentTemplatesAction("missing-org")).toEqual({
        success: false,
        error: "Organisme introuvable",
      });

      mockPrisma.organisme.findUnique.mockResolvedValueOnce({ id: "org-9" });
      const ok = await getDocumentTemplatesAction("org-9");
      expect(ok.success).toBe(true);
      expect(
        mockPrisma.organismeDocumentTemplate.findMany
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { organismeId: "org-9" } })
      );
    });
  });

  describe("saveDocumentTemplateAction & resetDocumentTemplateAction", () => {
    beforeEach(() => {
      mockGetUserContext.mockResolvedValue(ADMIN_ORG_1);
    });

    it("rejects invalid templateKey, invalid Zod layout, and incompatible templateKey vs kind", async () => {
      const shared = createDefaultSharedBranding();
      expect(
        await saveDocumentTemplateAction({
          templateKey: "bad-key",
          layout: shared,
        })
      ).toEqual({ success: false, error: "Clé de modèle invalide" });

      expect(
        await saveDocumentTemplateAction({
          templateKey: "__shared__",
          layout: { kind: "shared", theme: { primaryColor: "not-hex" } },
        })
      ).toEqual({ success: false, error: "Configuration de modèle invalide" });

      expect(
        await saveDocumentTemplateAction({
          templateKey: "fise-psc",
          layout: createDefaultAttestationLayout(),
        })
      ).toEqual({
        success: false,
        error: "Type de mise en page incompatible avec ce modèle",
      });

      expect(
        await saveDocumentTemplateAction({
          templateKey: "__shared__",
          layout: createInheritingChromeOverride(),
        })
      ).toEqual({
        success: false,
        error: "Type de mise en page incompatible avec ce modèle",
      });

      // Contrat bloquant côté serveur : attestation sans bloc signature refusée
      const attNoSig = createDefaultAttestationLayout();
      attNoSig.blocks = attNoSig.blocks.filter((b) => b.type !== "signature");
      const rejectedAtt = await saveDocumentTemplateAction({
        templateKey: "attestation",
        layout: attNoSig,
      });
      expect(rejectedAtt.success).toBe(false);
      if (!rejectedAtt.success) {
        expect(rejectedAtt.error).toContain("Éléments obligatoires manquants");
      }
    });

    it("accepts duplicate assetId in same layout and rejects cross-tenant assetId", async () => {
      const layout = createDefaultSharedBranding();
      const img = {
        id: "img-1",
        type: "image" as const,
        assetId: "asset-same",
        x: 10,
        y: 2,
        width: 20,
        height: 10,
        zIndex: 4,
        visible: true,
        fit: "contain" as const,
        opacity: 1,
      };
      layout.header.blocks.push(img);
      layout.footer.blocks.push({ ...img, id: "img-2", x: 120 });

      mockPrisma.organismeTemplateAsset.findMany.mockResolvedValueOnce([
        { id: "asset-same" },
      ]);
      mockPrisma.organismeDocumentTemplate.upsert.mockResolvedValueOnce({
        id: "tpl-1",
        organismeId: "org-1",
        templateKey: "__shared__",
        schemaVersion: 1,
        layout,
        updatedAt: new Date("2026-12-03T11:00:00.000Z"),
      });

      const ok = await saveDocumentTemplateAction({
        templateKey: "__shared__",
        layout,
      });
      expect(ok.success).toBe(true);
      expect(mockPrisma.organismeTemplateAsset.findMany).toHaveBeenCalledWith({
        where: { organismeId: "org-1", id: { in: ["asset-same"] } },
        select: { id: true },
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/admin/training/organisme"
      );

      mockPrisma.organismeTemplateAsset.findMany.mockResolvedValueOnce([]);
      expect(
        await saveDocumentTemplateAction({ templateKey: "__shared__", layout })
      ).toEqual({
        success: false,
        error: "Image référencée introuvable pour cet organisme",
      });
    });

    it("resets scoped template row and revalidates paths", async () => {
      mockPrisma.organismeDocumentTemplate.deleteMany.mockResolvedValue({
        count: 1,
      });
      const res = await resetDocumentTemplateAction({ templateKey: "pv" });
      expect(res).toEqual({ success: true, data: { templateKey: "pv" } });
      expect(
        mockPrisma.organismeDocumentTemplate.deleteMany
      ).toHaveBeenCalledWith({
        where: { organismeId: "org-1", templateKey: "pv" },
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/admin/organismes/org-1"
      );
    });
  });

  describe("uploadTemplateAssetAction & deleteTemplateAssetAction", () => {
    beforeEach(() => {
      mockGetUserContext.mockResolvedValue(ADMIN_ORG_1);
    });

    it("rejects invalid MIME, spoofed magic bytes, oversized files, and quota exceeded", async () => {
      const badMime = fileForm(
        new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })
      );
      expect(await uploadTemplateAssetAction(badMime)).toEqual({
        success: false,
        error: "Format non supporté. Utilisez PNG ou JPEG.",
      });

      const spoofed = fileForm(
        new File(["not-a-png"], "fake.png", { type: "image/png" })
      );
      expect(await uploadTemplateAssetAction(spoofed)).toEqual({
        success: false,
        error:
          "Le contenu du fichier ne correspond pas à une image PNG ou JPEG.",
      });

      const big = new Uint8Array(2 * 1024 * 1024 + 1);
      const oversized = fileForm(
        new File([big], "big.png", { type: "image/png" })
      );
      expect(await uploadTemplateAssetAction(oversized)).toEqual({
        success: false,
        error: "Fichier invalide ou trop volumineux (max 2 Mo).",
      });

      mockPrisma.organismeTemplateAsset.count.mockResolvedValueOnce(50);
      const quota = fileForm(
        new File([JPEG_BYTES], "ok.jpg", { type: "image/jpeg" })
      );
      expect(await uploadTemplateAssetAction(quota)).toEqual({
        success: false,
        error: "Nombre maximal d'images atteint (50).",
      });
    });

    it("uploads valid PNG to R2, creates DB record, and cleans up R2 if DB create fails", async () => {
      mockPrisma.organismeTemplateAsset.count.mockResolvedValue(0);
      mockUploadFile.mockResolvedValue("https://cdn.example/key");
      mockPrisma.organismeTemplateAsset.create.mockResolvedValueOnce({
        id: "uuid-1",
        label: "Mon Tampon",
        mimeType: "image/png",
        size: PNG_BYTES.length,
        createdAt: new Date("2026-12-03T11:30:00.000Z"),
      });

      const form = fileForm(
        new File([PNG_BYTES], "tampon.png", { type: "image/png" }),
        "  Mon <Tampon>  "
      );
      const ok = await uploadTemplateAssetAction(form);
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.label).toBe("Mon Tampon");
        expect(ok.data.dataUrl).toMatch(/^data:image\/png;base64,/);
      }
      expect(mockUploadFile).toHaveBeenCalledWith(
        expect.stringMatching(
          /^dev\/organisme\/org-1\/template-assets\/.+\.png$/
        ),
        expect.any(Buffer),
        "image/png"
      );

      mockPrisma.organismeTemplateAsset.create.mockRejectedValueOnce(
        new Error("DB error")
      );
      mockDeleteFile.mockResolvedValueOnce(undefined);
      expect(await uploadTemplateAssetAction(form)).toEqual({
        success: false,
        error: "Impossible d'envoyer l'image",
      });
      expect(mockDeleteFile).toHaveBeenCalledTimes(1);
    });

    it("refuses deleting an asset referenced by a layout and deletes unused assets with best-effort R2 cleanup", async () => {
      mockPrisma.organismeTemplateAsset.findFirst.mockResolvedValueOnce(null);
      expect(
        await deleteTemplateAssetAction({ assetId: "asset-other" })
      ).toEqual({
        success: false,
        error: "Asset introuvable",
      });

      // Asset encore référencé par un layout : suppression refusée
      const sharedWithImg = createDefaultSharedBranding();
      sharedWithImg.header.blocks.push({
        id: "img-ref",
        type: "image",
        assetId: "asset-1",
        x: 60,
        y: 4,
        width: 20,
        height: 10,
        zIndex: 4,
        visible: true,
        fit: "contain",
        opacity: 1,
      });
      mockPrisma.organismeTemplateAsset.findFirst.mockResolvedValueOnce({
        id: "asset-1",
        organismeId: "org-1",
        fileKey: "dev/organisme/org-1/template-assets/asset-1.png",
      });
      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValueOnce([
        {
          id: "tpl-shared",
          organismeId: "org-1",
          templateKey: "__shared__",
          schemaVersion: 1,
          layout: sharedWithImg,
          updatedAt: new Date(),
        },
      ]);
      const blocked = await deleteTemplateAssetAction({ assetId: "asset-1" });
      expect(blocked.success).toBe(false);
      expect(mockPrisma.organismeTemplateAsset.delete).not.toHaveBeenCalled();

      // Asset non référencé : suppression autorisée
      mockPrisma.organismeTemplateAsset.findFirst.mockResolvedValueOnce({
        id: "asset-1",
        organismeId: "org-1",
        fileKey: "dev/organisme/org-1/template-assets/asset-1.png",
      });
      mockPrisma.organismeDocumentTemplate.findMany.mockResolvedValueOnce([]);
      mockPrisma.organismeTemplateAsset.delete.mockResolvedValueOnce({
        id: "asset-1",
      });
      mockDeleteFile.mockRejectedValueOnce(new Error("R2 delete failed"));

      const res = await deleteTemplateAssetAction({ assetId: "asset-1" });
      expect(res).toEqual({ success: true, data: { assetId: "asset-1" } });
      expect(mockPrisma.organismeTemplateAsset.delete).toHaveBeenCalledWith({
        where: { id: "asset-1" },
      });
      expect(mockLogger.error).toHaveBeenCalledTimes(1);
    });
  });
});
