import { prisma } from "@/lib/prisma";
import { getFile } from "@/lib/r2";
import { logger } from "@/lib/logger";
import { documentHeaderLines } from "@/lib/documents/registry";
import type { TemplateId } from "@/lib/documents/catalog";
import {
  SHARED_TEMPLATE_KEY,
  isCompatibleTemplateLayout,
  parseStoredTemplateLayout,
  resolveEffectiveChrome,
  resolveEffectiveFullPage,
  templateKeySchema,
  type CanvasBlock,
  type ChromeOverrideLayout,
  type DocumentTemplateKey,
  type FullPageTemplateLayout,
  type ResolvedChromeConfig,
  type SharedBrandingLayout,
  type StoredTemplateLayout,
  type TemplateVariableValues,
} from "@/lib/document-builder";

export interface DocumentTemplateDTO {
  id: string;
  templateKey: DocumentTemplateKey;
  schemaVersion: number;
  layout: StoredTemplateLayout;
  updatedAt: string;
}

export interface TemplateAssetDTO {
  id: string;
  label: string;
  mimeType: string;
  size: number;
  createdAt: string;
  /** Data URL base64 résolue côté serveur (null si non chargée ou erreur R2). */
  dataUrl: string | null;
}

export type TemplateAssetsBase64Map = Record<string, string>;

export interface LoadedOrganismeTemplates {
  shared: SharedBrandingLayout | null;
  templates: Partial<Record<DocumentTemplateKey, StoredTemplateLayout>>;
  records: DocumentTemplateDTO[];
  assets: TemplateAssetDTO[];
  assetsBase64: TemplateAssetsBase64Map;
}

export const ALLOWED_TEMPLATE_ASSET_MIMES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
};

export const MAX_TEMPLATE_ASSET_BYTES = 2 * 1024 * 1024;
export const MAX_TEMPLATE_ASSETS_PER_ORGANISME = 50;

export function matchesTemplateAssetSignature(
  mimeType: string,
  buffer: Buffer
): boolean {
  if (mimeType === "image/png") {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  return false;
}

export async function resolveTemplateAssetsBase64(
  assets: Array<{ id: string; fileKey: string; mimeType: string }>
): Promise<TemplateAssetsBase64Map> {
  if (assets.length === 0) return {};

  const entries = await Promise.all(
    assets.map(async (asset) => {
      try {
        const { buffer } = await getFile(asset.fileKey);
        const mimeType =
          asset.mimeType in ALLOWED_TEMPLATE_ASSET_MIMES
            ? asset.mimeType
            : "image/png";
        const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
        return [asset.id, dataUrl] as const;
      } catch (error) {
        logger.warn("Impossible de charger l'asset de modèle depuis R2", {
          assetId: asset.id,
          message: error instanceof Error ? error.message : "Erreur inconnue",
        });
        return null;
      }
    })
  );

  const result: TemplateAssetsBase64Map = {};
  for (const entry of entries) {
    if (entry) {
      result[entry[0]] = entry[1];
    }
  }
  return result;
}

function parseTemplateRow(row: {
  id: string;
  organismeId: string;
  templateKey: string;
  schemaVersion: number;
  layout: unknown;
  updatedAt: Date;
}): DocumentTemplateDTO | null {
  const keyResult = templateKeySchema.safeParse(row.templateKey);
  if (!keyResult.success) {
    logger.warn("Modèle de document ignoré : templateKey invalide", {
      templateId: row.id,
      organismeId: row.organismeId,
      templateKey: row.templateKey,
    });
    return null;
  }

  const parsedLayout = parseStoredTemplateLayout(row.layout);
  if (
    !parsedLayout ||
    !isCompatibleTemplateLayout(keyResult.data, parsedLayout)
  ) {
    logger.warn("Modèle de document ignoré : layout JSON invalide", {
      templateId: row.id,
      organismeId: row.organismeId,
      templateKey: keyResult.data,
    });
    return null;
  }

  return {
    id: row.id,
    templateKey: keyResult.data,
    schemaVersion: row.schemaVersion,
    layout: parsedLayout,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type AssetsBase64Mode = "all" | "referenced" | "none";

export async function getOrganismeTemplatesData(
  organismeId: string,
  options?: {
    includeAssetsBase64?: boolean;
    assetsBase64Mode?: AssetsBase64Mode;
  }
): Promise<LoadedOrganismeTemplates> {
  const mode: AssetsBase64Mode =
    options?.assetsBase64Mode ??
    (options?.includeAssetsBase64 === false ? "none" : "all");

  const [templateRows, assetRows] = await Promise.all([
    prisma.organismeDocumentTemplate.findMany({
      where: { organismeId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.organismeTemplateAsset.findMany({
      where: { organismeId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  let shared: SharedBrandingLayout | null = null;
  const templates: Partial<Record<DocumentTemplateKey, StoredTemplateLayout>> =
    {};
  const records: DocumentTemplateDTO[] = [];

  for (const row of templateRows) {
    const parsed = parseTemplateRow(row);
    if (!parsed) continue;

    records.push(parsed);
    templates[parsed.templateKey] = parsed.layout;
    if (
      parsed.templateKey === SHARED_TEMPLATE_KEY &&
      parsed.layout.kind === "shared"
    ) {
      shared = parsed.layout;
    }
  }

  let assetsToResolve = assetRows;
  if (mode === "none") {
    assetsToResolve = [];
  } else if (mode === "referenced") {
    const referencedIds = new Set(
      records.flatMap((record) => extractImageAssetIds(record.layout))
    );
    assetsToResolve = assetRows.filter((asset) => referencedIds.has(asset.id));
  }

  const assetsBase64 =
    assetsToResolve.length > 0
      ? await resolveTemplateAssetsBase64(assetsToResolve)
      : {};

  const assets: TemplateAssetDTO[] = assetRows.map((asset) => ({
    id: asset.id,
    label: asset.label,
    mimeType: asset.mimeType,
    size: asset.size,
    createdAt: asset.createdAt.toISOString(),
    dataUrl: assetsBase64[asset.id] ?? null,
  }));

  return {
    shared,
    templates,
    records,
    assets,
    assetsBase64,
  };
}

export async function resolveOrganismeChromeConfig(
  organismeId: string,
  templateId: TemplateId
): Promise<ResolvedChromeConfig> {
  const rows = await prisma.organismeDocumentTemplate.findMany({
    where: {
      organismeId,
      templateKey: { in: [SHARED_TEMPLATE_KEY, templateId] },
    },
  });

  let shared: SharedBrandingLayout | null = null;
  let override: ChromeOverrideLayout | null = null;

  for (const row of rows) {
    const parsed = parseTemplateRow(row);
    if (!parsed) continue;

    if (
      parsed.templateKey === SHARED_TEMPLATE_KEY &&
      parsed.layout.kind === "shared"
    ) {
      shared = parsed.layout;
    } else if (
      parsed.templateKey === templateId &&
      parsed.layout.kind === "chrome-override"
    ) {
      override = parsed.layout;
    }
  }

  return resolveEffectiveChrome(shared, override, templateId);
}

export async function resolveOrganismeFullPageLayout(
  organismeId: string,
  templateId: TemplateId,
  fallbackFactory: () => FullPageTemplateLayout
): Promise<FullPageTemplateLayout> {
  const rows = await prisma.organismeDocumentTemplate.findMany({
    where: {
      organismeId,
      templateKey: { in: [SHARED_TEMPLATE_KEY, templateId] },
    },
  });

  let shared: SharedBrandingLayout | null = null;
  let fullPage: FullPageTemplateLayout | null = null;

  for (const row of rows) {
    const parsed = parseTemplateRow(row);
    if (!parsed) continue;

    if (
      parsed.templateKey === SHARED_TEMPLATE_KEY &&
      parsed.layout.kind === "shared"
    ) {
      shared = parsed.layout;
    } else if (
      parsed.templateKey === templateId &&
      parsed.layout.kind === "full-page"
    ) {
      fullPage = parsed.layout;
    }
  }

  return resolveEffectiveFullPage(shared, fullPage, fallbackFactory);
}

export function buildOrganismeTemplateVariables(organisme: {
  name: string;
  documentHeader?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  siret?: string | null;
  agreementNumber?: string | null;
}): TemplateVariableValues {
  const headerText = documentHeaderLines({
    name: organisme.name,
    city: organisme.city ?? null,
    documentHeader: organisme.documentHeader ?? null,
  }).join("\n");

  return {
    "organisme.name": organisme.name,
    "organisme.headerText": headerText,
    "organisme.address": organisme.address?.trim() ?? "",
    "organisme.postalCode": organisme.postalCode?.trim() ?? "",
    "organisme.city": organisme.city?.trim() ?? "",
    "organisme.phone": organisme.phone?.trim() ?? "",
    "organisme.email": organisme.email?.trim() ?? "",
    "organisme.website": organisme.website?.trim() ?? "",
    "organisme.siret": organisme.siret?.trim() ?? "",
    "organisme.agreementNumber": organisme.agreementNumber?.trim() ?? "",
  };
}

export function extractImageAssetIds(layout: StoredTemplateLayout): string[] {
  const blocks: CanvasBlock[] =
    layout.kind === "shared"
      ? [...layout.header.blocks, ...layout.footer.blocks]
      : layout.kind === "chrome-override"
        ? [
            ...(layout.header?.blocks ?? []),
            ...(layout.footer?.blocks ?? []),
            ...(layout.overlay?.blocks ?? []),
          ]
        : layout.blocks;

  const assetIds = blocks
    .filter(
      (block): block is Extract<CanvasBlock, { type: "image" }> =>
        block.type === "image"
    )
    .map((block) => block.assetId);

  return [...new Set(assetIds)];
}

/** Liste les clés de modèles de l'organisme référençant encore `assetId`. */
export async function findTemplatesReferencingAsset(
  organismeId: string,
  assetId: string
): Promise<DocumentTemplateKey[]> {
  if (
    !prisma.organismeDocumentTemplate ||
    typeof prisma.organismeDocumentTemplate.findMany !== "function"
  ) {
    return [];
  }
  const rows = await prisma.organismeDocumentTemplate.findMany({
    where: { organismeId },
  });
  const referencing: DocumentTemplateKey[] = [];
  for (const row of rows) {
    const parsed = parseTemplateRow(row);
    if (!parsed) continue;
    if (extractImageAssetIds(parsed.layout).includes(assetId)) {
      referencing.push(parsed.templateKey);
    }
  }
  return referencing;
}

export function sanitizeTemplateAssetLabel(
  rawLabel: unknown,
  filename: string
): string {
  const clean = (value: string) =>
    [...value]
      .filter((ch) => {
        const code = ch.charCodeAt(0);
        return code >= 32 && code !== 127 && ch !== "<" && ch !== ">";
      })
      .join("")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);

  if (typeof rawLabel === "string") {
    const cleaned = clean(rawLabel);
    if (cleaned.length > 0) return cleaned;
  }
  const fallback = clean(filename.replace(/\.[^.]+$/, ""));
  return fallback.length > 0 ? fallback : "Image";
}
