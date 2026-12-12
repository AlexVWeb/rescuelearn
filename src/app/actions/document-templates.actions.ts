"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUserContext } from "@/lib/context";
import { UserRole, hasRole } from "@/lib/roles";
import { logger } from "@/lib/logger";
import { deleteFile, getStorageKey, uploadFile } from "@/lib/r2";
import {
  DOCUMENT_BUILDER_SCHEMA_VERSION,
  evaluateTemplateContract,
  isCompatibleTemplateLayout,
  storedTemplateLayoutSchema,
  templateKeySchema,
  type DocumentTemplateKey,
} from "@/lib/document-builder";
import {
  ALLOWED_TEMPLATE_ASSET_MIMES,
  MAX_TEMPLATE_ASSETS_PER_ORGANISME,
  MAX_TEMPLATE_ASSET_BYTES,
  extractImageAssetIds,
  findTemplatesReferencingAsset,
  getOrganismeTemplatesData,
  matchesTemplateAssetSignature,
  sanitizeTemplateAssetLabel,
  type DocumentTemplateDTO,
  type LoadedOrganismeTemplates,
  type TemplateAssetDTO,
} from "@/lib/document-builder/service";

export type ActionResult<T> =
  { success: true; data: T } | { success: false; error: string };

const assetIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Identifiant d'asset invalide");

function revalidateTemplatePaths(organismeId: string) {
  revalidatePath("/admin/training/organisme");
  revalidatePath(`/admin/organismes/${organismeId}`);
}

function isAuthError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message === "Non autorisé" ||
      error.message === "Utilisateur introuvable")
  );
}

async function resolveAuthorizedOrganisme(
  access: "read" | "write",
  organismeId?: string
): Promise<
  | { ok: true; userId: string; organismeId: string }
  | { ok: false; error: string }
> {
  let user: Awaited<ReturnType<typeof getUserContext>>;
  try {
    user = await getUserContext();
  } catch (error) {
    if (isAuthError(error)) return { ok: false, error: "Unauthorized" };
    throw error;
  }

  const isSuperAdmin = hasRole(user.roles, UserRole.SUPER_ADMIN);
  const isAdminOrganisme = hasRole(user.roles, UserRole.ADMIN_ORGANISME);
  const isFormateur = hasRole(user.roles, UserRole.FORMATEUR);
  const hasPermission =
    access === "read"
      ? isSuperAdmin || isAdminOrganisme || isFormateur
      : isSuperAdmin || isAdminOrganisme;

  if (!hasPermission) return { ok: false, error: "Forbidden" };

  const requestedOrganismeId = organismeId?.trim() || undefined;
  if (
    !isSuperAdmin &&
    requestedOrganismeId &&
    requestedOrganismeId !== user.organismeId
  ) {
    return { ok: false, error: "Forbidden" };
  }

  const targetOrganismeId = isSuperAdmin
    ? (requestedOrganismeId ?? user.organismeId)
    : user.organismeId;

  if (!targetOrganismeId) {
    return { ok: false, error: "Aucun organisme associé" };
  }

  if (isSuperAdmin && requestedOrganismeId) {
    const exists = await prisma.organisme.findUnique({
      where: { id: targetOrganismeId },
      select: { id: true },
    });
    if (!exists) return { ok: false, error: "Organisme introuvable" };
  }

  return { ok: true, userId: user.id, organismeId: targetOrganismeId };
}

export async function getDocumentTemplatesAction(
  organismeId?: string
): Promise<ActionResult<LoadedOrganismeTemplates>> {
  try {
    const auth = await resolveAuthorizedOrganisme("read", organismeId);
    if (!auth.ok) return { success: false, error: auth.error };

    const data = await getOrganismeTemplatesData(auth.organismeId);
    return { success: true, data };
  } catch (error) {
    logger.error("Failed to fetch document templates", error);
    return {
      success: false,
      error: "Impossible de charger les modèles de documents",
    };
  }
}

export async function saveDocumentTemplateAction(input: {
  templateKey: string;
  layout: unknown;
  organismeId?: string;
}): Promise<ActionResult<DocumentTemplateDTO>> {
  try {
    const auth = await resolveAuthorizedOrganisme("write", input?.organismeId);
    if (!auth.ok) return { success: false, error: auth.error };

    const keyResult = templateKeySchema.safeParse(input?.templateKey);
    if (!keyResult.success) {
      return { success: false, error: "Clé de modèle invalide" };
    }

    const layoutResult = storedTemplateLayoutSchema.safeParse(input?.layout);
    if (!layoutResult.success) {
      return { success: false, error: "Configuration de modèle invalide" };
    }

    const parsedKey = keyResult.data;
    const parsedLayout = layoutResult.data;
    if (!isCompatibleTemplateLayout(parsedKey, parsedLayout)) {
      return {
        success: false,
        error: "Type de mise en page incompatible avec ce modèle",
      };
    }

    const contractEvaluation = evaluateTemplateContract(
      parsedKey,
      parsedLayout
    );
    if (!contractEvaluation.isValidForSave) {
      const missing = contractEvaluation.blockingErrors
        .map((i) => i.label)
        .join(", ");
      return {
        success: false,
        error: `Éléments obligatoires manquants pour ce modèle : ${missing}`,
      };
    }

    const uniqueAssetIds = extractImageAssetIds(parsedLayout);
    if (uniqueAssetIds.length > 0) {
      const found = await prisma.organismeTemplateAsset.findMany({
        where: { organismeId: auth.organismeId, id: { in: uniqueAssetIds } },
        select: { id: true },
      });
      if (found.length !== uniqueAssetIds.length) {
        return {
          success: false,
          error: "Image référencée introuvable pour cet organisme",
        };
      }
    }

    const saved = await prisma.organismeDocumentTemplate.upsert({
      where: {
        organismeId_templateKey: {
          organismeId: auth.organismeId,
          templateKey: parsedKey,
        },
      },
      create: {
        organismeId: auth.organismeId,
        templateKey: parsedKey,
        schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
        layout: parsedLayout as unknown as Prisma.InputJsonValue,
        updatedById: auth.userId,
      },
      update: {
        schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
        layout: parsedLayout as unknown as Prisma.InputJsonValue,
        updatedById: auth.userId,
      },
    });

    revalidateTemplatePaths(auth.organismeId);

    return {
      success: true,
      data: {
        id: saved.id,
        templateKey: parsedKey,
        schemaVersion: saved.schemaVersion,
        layout: parsedLayout,
        updatedAt: saved.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    logger.error("Failed to save document template", error);
    return {
      success: false,
      error: "Impossible d'enregistrer le modèle de document",
    };
  }
}

export async function resetDocumentTemplateAction(input: {
  templateKey: string;
  organismeId?: string;
}): Promise<ActionResult<{ templateKey: DocumentTemplateKey }>> {
  try {
    const auth = await resolveAuthorizedOrganisme("write", input?.organismeId);
    if (!auth.ok) return { success: false, error: auth.error };

    const keyResult = templateKeySchema.safeParse(input?.templateKey);
    if (!keyResult.success) {
      return { success: false, error: "Clé de modèle invalide" };
    }

    await prisma.organismeDocumentTemplate.deleteMany({
      where: { organismeId: auth.organismeId, templateKey: keyResult.data },
    });

    revalidateTemplatePaths(auth.organismeId);
    return { success: true, data: { templateKey: keyResult.data } };
  } catch (error) {
    logger.error("Failed to reset document template", error);
    return {
      success: false,
      error: "Impossible de réinitialiser le modèle de document",
    };
  }
}

export async function uploadTemplateAssetAction(
  formData: FormData,
  organismeId?: string
): Promise<ActionResult<TemplateAssetDTO>> {
  try {
    const auth = await resolveAuthorizedOrganisme("write", organismeId);
    if (!auth.ok) return { success: false, error: auth.error };

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { success: false, error: "Fichier manquant" };
    }

    const ext = ALLOWED_TEMPLATE_ASSET_MIMES[file.type];
    if (!ext) {
      return {
        success: false,
        error: "Format non supporté. Utilisez PNG ou JPEG.",
      };
    }

    if (file.size <= 0 || file.size > MAX_TEMPLATE_ASSET_BYTES) {
      return {
        success: false,
        error: "Fichier invalide ou trop volumineux (max 2 Mo).",
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_TEMPLATE_ASSET_BYTES) {
      return {
        success: false,
        error: "Fichier invalide ou trop volumineux (max 2 Mo).",
      };
    }

    if (!matchesTemplateAssetSignature(file.type, buffer)) {
      return {
        success: false,
        error:
          "Le contenu du fichier ne correspond pas à une image PNG ou JPEG.",
      };
    }

    const existingCount = await prisma.organismeTemplateAsset.count({
      where: { organismeId: auth.organismeId },
    });
    if (existingCount >= MAX_TEMPLATE_ASSETS_PER_ORGANISME) {
      return {
        success: false,
        error: `Nombre maximal d'images atteint (${MAX_TEMPLATE_ASSETS_PER_ORGANISME}).`,
      };
    }

    const label = sanitizeTemplateAssetLabel(formData.get("label"), file.name);
    const assetId = crypto.randomUUID();
    const key = getStorageKey(
      auth.organismeId,
      "template-assets",
      `${assetId}.${ext}`
    );

    await uploadFile(key, buffer, file.type);

    let created: {
      id: string;
      label: string;
      mimeType: string;
      size: number;
      createdAt: Date;
    };
    try {
      created = await prisma.organismeTemplateAsset.create({
        data: {
          id: assetId,
          organismeId: auth.organismeId,
          label,
          fileKey: key,
          mimeType: file.type,
          size: buffer.length,
        },
      });
    } catch (dbError) {
      await deleteFile(key).catch((cleanupError) => {
        logger.warn("Échec du nettoyage R2 après erreur DB", {
          assetId,
          message:
            cleanupError instanceof Error
              ? cleanupError.message
              : "Erreur inconnue",
        });
      });
      throw dbError;
    }

    revalidateTemplatePaths(auth.organismeId);

    return {
      success: true,
      data: {
        id: created.id,
        label: created.label,
        mimeType: created.mimeType,
        size: created.size,
        createdAt: created.createdAt.toISOString(),
        dataUrl: `data:${created.mimeType};base64,${buffer.toString("base64")}`,
      },
    };
  } catch (error) {
    logger.error("Failed to upload template asset", error);
    return { success: false, error: "Impossible d'envoyer l'image" };
  }
}

export async function deleteTemplateAssetAction(input: {
  assetId: string;
  organismeId?: string;
}): Promise<ActionResult<{ assetId: string }>> {
  try {
    const auth = await resolveAuthorizedOrganisme("write", input?.organismeId);
    if (!auth.ok) return { success: false, error: auth.error };

    const idResult = assetIdSchema.safeParse(input?.assetId);
    if (!idResult.success) {
      return { success: false, error: "Identifiant d'asset invalide" };
    }

    const asset = await prisma.organismeTemplateAsset.findFirst({
      where: { id: idResult.data, organismeId: auth.organismeId },
    });
    if (!asset) {
      return { success: false, error: "Asset introuvable" };
    }

    const referencingKeys = await findTemplatesReferencingAsset(
      auth.organismeId,
      asset.id
    );
    if (referencingKeys.length > 0) {
      return {
        success: false,
        error:
          "Cette image est utilisée dans un ou plusieurs modèles. Retirez-la de vos mises en page avant de la supprimer.",
      };
    }

    await prisma.organismeTemplateAsset.delete({ where: { id: asset.id } });

    try {
      await deleteFile(asset.fileKey);
    } catch (r2Error) {
      logger.error("Failed to delete template asset from R2", r2Error);
    }

    revalidateTemplatePaths(auth.organismeId);
    return { success: true, data: { assetId: asset.id } };
  } catch (error) {
    logger.error("Failed to delete template asset", error);
    return { success: false, error: "Impossible de supprimer l'image" };
  }
}
