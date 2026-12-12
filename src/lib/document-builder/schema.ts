import { z } from "zod";
import { TEMPLATE_IDS, type TemplateId } from "@/lib/documents/catalog";

// Contrat unique du Document Builder (client, serveur, PDF).
// Toutes les coordonnées et dimensions sont exprimées en millimètres (mm).

export const DOCUMENT_BUILDER_SCHEMA_VERSION = 1 as const;
export const SHARED_TEMPLATE_KEY = "__shared__" as const;

export const TEMPLATE_KEYS = [SHARED_TEMPLATE_KEY, ...TEMPLATE_IDS] as const;
export type DocumentTemplateKey = (typeof TEMPLATE_KEYS)[number];

/** Modèles autorisant l'édition libre de la page entière en V1. */
export const FULL_PAGE_TEMPLATE_IDS: readonly TemplateId[] = ["attestation"];

export const FONT_FAMILIES = [
  "Helvetica",
  "LiberationSans",
  "Times-Roman",
  "Courier",
] as const;
export type DocumentFontFamily = (typeof FONT_FAMILIES)[number];

export const TEXT_ALIGNS = ["left", "center", "right"] as const;
export type DocumentTextAlign = (typeof TEXT_ALIGNS)[number];

export const PAGE_ORIENTATIONS = ["portrait", "landscape"] as const;
export type PageOrientation = (typeof PAGE_ORIENTATIONS)[number];

export const IMAGE_FITS = ["contain", "cover"] as const;
export type ImageFit = (typeof IMAGE_FITS)[number];

export const SIGNATURE_ROLES = [
  "formateur",
  "participant",
  "responsable",
  "organisme",
  "libre",
] as const;
export type SignatureRole = (typeof SIGNATURE_ROLES)[number];

export const OVERLAY_PAGE_TARGETS = ["last", "first", "all"] as const;
export type OverlayPageTarget = (typeof OVERLAY_PAGE_TARGETS)[number];

export const MAX_ZONE_HEIGHT_MM = 120;
export const MAX_ZONE_BLOCKS = 40;
export const MAX_PAGE_BLOCKS = 120;

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export const hexColorSchema = z
  .string()
  .regex(HEX_COLOR_REGEX, "Couleur hexadécimale invalide (#RRGGBB attendu)");

const safeIdSchema = z
  .string()
  .regex(SAFE_ID_REGEX, "Identifiant invalide (alphanumérique, - ou _)");

export const documentThemeSchema = z.object({
  primaryColor: hexColorSchema,
  secondaryColor: hexColorSchema,
  textColor: hexColorSchema,
  fontFamily: z.enum(FONT_FAMILIES),
});
export type DocumentTheme = z.infer<typeof documentThemeSchema>;

const baseBlockShape = {
  id: safeIdSchema,
  x: z.number().finite().min(0).max(297),
  y: z.number().finite().min(0).max(297),
  width: z.number().finite().min(1).max(297),
  height: z.number().finite().min(0.5).max(297),
  zIndex: z.number().int().min(0).max(1000).default(1),
  visible: z.boolean().default(true),
  /** Prévu pour la V2 (verrouillage fédéral ou réglementaire). */
  locked: z.boolean().optional(),
  /** Ciblage de page pour les blocs du calque sur les documents multi-pages. */
  pageTarget: z.enum(OVERLAY_PAGE_TARGETS).optional(),
};

const logoBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("logo"),
  fit: z.enum(IMAGE_FITS).default("contain"),
  opacity: z.number().finite().min(0).max(1).default(1),
});

const imageBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("image"),
  /** Identifiant d'un OrganismeTemplateAsset (jamais d'URL arbitraire : anti-SSRF). */
  assetId: safeIdSchema,
  fit: z.enum(IMAGE_FITS).default("contain"),
  opacity: z.number().finite().min(0).max(1).default(1),
});

const textStyleShape = {
  fontWeight: z.enum(["normal", "bold"]).default("normal"),
  italic: z.boolean().default(false),
  underline: z.boolean().default(false),
  align: z.enum(TEXT_ALIGNS).default("left"),
  color: hexColorSchema.optional(),
  backgroundColor: hexColorSchema.optional(),
  borderColor: hexColorSchema.optional(),
  borderWidth: z.number().finite().min(0).max(5).default(0),
  padding: z.number().finite().min(0).max(20).default(0),
};

const headingBlockSchema = z.object({
  ...baseBlockShape,
  ...textStyleShape,
  type: z.literal("heading"),
  content: z.string().max(300),
  fontSize: z.number().finite().min(8).max(48).default(14),
  fontWeight: z.enum(["normal", "bold"]).default("bold"),
});

const textBlockSchema = z.object({
  ...baseBlockShape,
  ...textStyleShape,
  type: z.literal("text"),
  content: z.string().max(2000),
  fontSize: z.number().finite().min(6).max(36).default(10),
  lineHeight: z.number().finite().min(1).max(2.5).default(1.3),
});

const dividerBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("divider"),
  orientation: z.enum(["horizontal", "vertical"]).default("horizontal"),
  thickness: z.number().finite().min(0.1).max(5).default(0.4),
  color: hexColorSchema.optional(),
});

const boxBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("box"),
  backgroundColor: hexColorSchema.optional(),
  borderColor: hexColorSchema.optional(),
  borderWidth: z.number().finite().min(0).max(5).default(0.4),
  borderRadius: z.number().finite().min(0).max(20).default(0),
});

const signatureBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("signature"),
  role: z.enum(SIGNATURE_ROLES).default("formateur"),
  label: z.string().max(200).default("Signature du Formateur"),
  showMetadata: z.boolean().default(true),
  fontSize: z.number().finite().min(7).max(16).default(10),
  color: hexColorSchema.optional(),
  backgroundColor: hexColorSchema.optional(),
});

const pageNumberBlockSchema = z.object({
  ...baseBlockShape,
  type: z.literal("page-number"),
  format: z.string().max(80).default("Page {{page}} / {{totalPages}}"),
  fontSize: z.number().finite().min(6).max(16).default(8),
  align: z.enum(TEXT_ALIGNS).default("right"),
  color: hexColorSchema.optional(),
});

export const canvasBlockSchema = z.discriminatedUnion("type", [
  logoBlockSchema,
  imageBlockSchema,
  headingBlockSchema,
  textBlockSchema,
  dividerBlockSchema,
  boxBlockSchema,
  signatureBlockSchema,
  pageNumberBlockSchema,
]);
export type CanvasBlock = z.infer<typeof canvasBlockSchema>;
export type CanvasBlockType = CanvasBlock["type"];

function hasUniqueBlockIds(blocks: CanvasBlock[]): boolean {
  const seen = new Set<string>();
  for (const block of blocks) {
    if (seen.has(block.id)) return false;
    seen.add(block.id);
  }
  return true;
}

export const zoneLayoutSchema = z.object({
  heightMm: z.number().finite().min(0).max(MAX_ZONE_HEIGHT_MM),
  blocks: z
    .array(canvasBlockSchema)
    .max(MAX_ZONE_BLOCKS)
    .refine(
      hasUniqueBlockIds,
      "Les identifiants de blocs doivent être uniques"
    ),
});
export type ZoneLayout = z.infer<typeof zoneLayoutSchema>;

export const sharedBrandingLayoutSchema = z.object({
  schemaVersion: z.literal(DOCUMENT_BUILDER_SCHEMA_VERSION),
  kind: z.literal("shared"),
  theme: documentThemeSchema,
  header: zoneLayoutSchema,
  footer: zoneLayoutSchema,
});
export type SharedBrandingLayout = z.infer<typeof sharedBrandingLayoutSchema>;

export const overlayLayerSchema = z.object({
  blocks: z
    .array(canvasBlockSchema)
    .max(MAX_PAGE_BLOCKS)
    .refine(
      hasUniqueBlockIds,
      "Les identifiants de blocs doivent être uniques"
    ),
});
export type OverlayLayer = z.infer<typeof overlayLayerSchema>;

export const chromeOverrideLayoutSchema = z.object({
  schemaVersion: z.literal(DOCUMENT_BUILDER_SCHEMA_VERSION),
  kind: z.literal("chrome-override"),
  inheritTheme: z.boolean().default(true),
  theme: documentThemeSchema.optional(),
  inheritHeader: z.boolean().default(true),
  header: zoneLayoutSchema.optional(),
  inheritFooter: z.boolean().default(true),
  footer: zoneLayoutSchema.optional(),
  /**
   * Calque de surcharge positionné en coordonnées absolues de page (mm).
   * - `undefined` : utilise le préréglage par défaut du modèle.
   * - `{ blocks: [] }` : calque volontairement vidé par l'utilisateur.
   */
  overlay: overlayLayerSchema.optional(),
});
export type ChromeOverrideLayout = z.infer<typeof chromeOverrideLayoutSchema>;

export const fullPageTemplateLayoutSchema = z.object({
  schemaVersion: z.literal(DOCUMENT_BUILDER_SCHEMA_VERSION),
  kind: z.literal("full-page"),
  orientation: z.enum(PAGE_ORIENTATIONS).default("portrait"),
  theme: documentThemeSchema,
  blocks: z
    .array(canvasBlockSchema)
    .max(MAX_PAGE_BLOCKS)
    .refine(
      hasUniqueBlockIds,
      "Les identifiants de blocs doivent être uniques"
    ),
});
export type FullPageTemplateLayout = z.infer<
  typeof fullPageTemplateLayoutSchema
>;

export const storedTemplateLayoutSchema = z.discriminatedUnion("kind", [
  sharedBrandingLayoutSchema,
  chromeOverrideLayoutSchema,
  fullPageTemplateLayoutSchema,
]);
export type StoredTemplateLayout = z.infer<typeof storedTemplateLayoutSchema>;

export const templateKeySchema = z.enum(TEMPLATE_KEYS);

export function isFullPageEditableTemplate(templateId: TemplateId): boolean {
  return FULL_PAGE_TEMPLATE_IDS.includes(templateId);
}

/**
 * Vérifie la cohérence entre une clé de modèle et le type de layout stocké :
 * - `__shared__` accepte uniquement `shared`
 * - `attestation` accepte `full-page` ou `chrome-override`
 * - les autres modèles acceptent uniquement `chrome-override`
 */
export function isCompatibleTemplateLayout(
  key: DocumentTemplateKey,
  layout: StoredTemplateLayout
): boolean {
  if (key === SHARED_TEMPLATE_KEY) {
    return layout.kind === "shared";
  }
  if (isFullPageEditableTemplate(key)) {
    return layout.kind === "full-page" || layout.kind === "chrome-override";
  }
  return layout.kind === "chrome-override";
}

export function parseStoredTemplateLayout(
  input: unknown
): StoredTemplateLayout | null {
  const result = storedTemplateLayoutSchema.safeParse(input);
  return result.success ? result.data : null;
}
