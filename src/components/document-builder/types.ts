import type {
  CanvasBlock,
  CanvasBlockType,
  DocumentFontFamily,
  DocumentTemplateKey,
  DocumentTheme,
  OverlayPageTarget,
  PageOrientation,
  SharedBrandingLayout,
  SignatureRole,
  StoredTemplateLayout,
  TemplateVariableValues,
  VariableScope,
  ZoneLayout,
} from "@/lib/document-builder";

export type DocumentBuilderMode = "chrome" | "full-page";
export type ChromeZoneKey = "header" | "footer" | "overlay";
export type BuilderZoneKey = ChromeZoneKey | "page";
export type ResizeHandleDirection =
  "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface BuilderAsset {
  id: string;
  label: string;
  mimeType: string;
  size: number;
  dataUrl: string | null;
}

export interface BuilderSelection {
  zone: BuilderZoneKey;
  blockId: string;
}

export interface BuilderChromeDraft {
  kind: "shared" | "chrome-override";
  orientation: PageOrientation;
  inheritTheme: boolean;
  theme: DocumentTheme;
  inheritHeader: boolean;
  header: ZoneLayout;
  inheritFooter: boolean;
  footer: ZoneLayout;
  overlay: CanvasBlock[];
}

export interface BuilderFullPageDraft {
  kind: "full-page";
  orientation: PageOrientation;
  theme: DocumentTheme;
  blocks: CanvasBlock[];
}

export type BuilderDraft = BuilderChromeDraft | BuilderFullPageDraft;

export interface PaletteDragData {
  source: "palette";
  blockType: CanvasBlockType;
  assetId?: string;
}

export interface DocumentBuilderProps {
  templateKey: DocumentTemplateKey;
  mode: DocumentBuilderMode;
  initialLayout: StoredTemplateLayout;
  sharedBranding?: SharedBrandingLayout | null;
  logoBase64?: string | null;
  assets: BuilderAsset[];
  variableValues?: TemplateVariableValues;
  allowedScopes?: readonly VariableScope[];
  bodyPreviewLabel?: string;
  onSave: (layout: StoredTemplateLayout) => Promise<void> | void;
  onReset?: () => Promise<void> | void;
  onPreviewPdf?: (layout: StoredTemplateLayout) => Promise<void> | void;
  onUploadAsset?: (file: File) => Promise<BuilderAsset | null>;
  onDeleteAsset?: (assetId: string) => Promise<void>;
  isSaving?: boolean;
  /** Désactive les raccourcis clavier globaux (ex: quand une modale d'aperçu PDF est ouverte par-dessus). */
  shortcutsDisabled?: boolean;
  /** Image DataURL du rendu PDF réglementaire verrouillé en arrière-plan (mode chrome-override). */
  backgroundPreviewUrl?: string | null;
  /** Indique que le fond PDF réglementaire est en cours de génération. */
  isLoadingBackground?: boolean;
  /** Notifie le conteneur quand theme/header/footer changent (pour régénérer le fond PDF sans l'overlay). */
  onChromePreviewChange?: (chrome: {
    theme: DocumentTheme;
    header: ZoneLayout;
    footer: ZoneLayout;
  }) => void;
}

export const FONT_FAMILY_CSS: Record<DocumentFontFamily, string> = {
  Helvetica:
    "'LiberationSans', Helvetica, Arial, 'NotoSansSymbols2', sans-serif",
  LiberationSans:
    "'LiberationSans', Helvetica, Arial, 'NotoSansSymbols2', sans-serif",
  "Times-Roman": "'Times New Roman', Times, 'NotoSansSymbols2', serif",
  Courier: "'Courier New', Courier, 'NotoSansSymbols2', monospace",
};

export const FONT_FAMILY_LABELS: Record<DocumentFontFamily, string> = {
  Helvetica: "Helvetica (Standard PDF)",
  LiberationSans: "Liberation Sans (Haute fidélité)",
  "Times-Roman": "Times Roman (Serif)",
  Courier: "Courier (Chasse fixe)",
};

export function createSafeBlockId(prefix = "blk"): string {
  const safePrefix =
    prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12) || "blk";
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return `${safePrefix}_${randomPart}`;
}

export function createDefaultBlock(
  type: CanvasBlockType,
  options: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    zIndex?: number;
    assetId?: string;
    role?: SignatureRole;
    label?: string;
    content?: string;
    showMetadata?: boolean;
    fontSize?: number;
    pageTarget?: OverlayPageTarget;
  } = {}
): CanvasBlock {
  const id = createSafeBlockId(type);
  const x = options.x ?? 10;
  const y = options.y ?? 4;
  const zIndex = options.zIndex ?? 1;
  const pageTargetPatch = options.pageTarget
    ? { pageTarget: options.pageTarget }
    : {};

  switch (type) {
    case "logo":
      return {
        id,
        type: "logo",
        x,
        y,
        width: 38,
        height: 16,
        zIndex,
        visible: true,
        fit: "contain",
        opacity: 1,
      };
    case "image":
      return {
        id,
        type: "image",
        assetId: options.assetId ?? "asset",
        x,
        y,
        width: 40,
        height: 24,
        zIndex,
        visible: true,
        fit: "contain",
        opacity: 1,
      };
    case "heading":
      return {
        id,
        type: "heading",
        x,
        y,
        width: 100,
        height: 12,
        zIndex,
        visible: true,
        content: "Titre du document",
        fontSize: 14,
        fontWeight: "bold",
        italic: false,
        underline: false,
        align: "left",
        borderWidth: 0,
        padding: 0,
      };
    case "text":
      return {
        id,
        type: "text",
        x,
        y,
        width: options.width ?? 100,
        height: options.height ?? 16,
        zIndex,
        visible: true,
        content: options.content ?? "Nouveau texte",
        fontSize: options.fontSize ?? 10,
        fontWeight: "normal",
        italic: false,
        underline: false,
        align: "left",
        lineHeight: 1.3,
        borderWidth: 0,
        padding: 0,
        ...pageTargetPatch,
      };
    case "divider":
      return {
        id,
        type: "divider",
        x,
        y,
        width: 120,
        height: 2,
        zIndex,
        visible: true,
        orientation: "horizontal",
        thickness: 0.4,
      };
    case "box":
      return {
        id,
        type: "box",
        x,
        y,
        width: 60,
        height: 24,
        zIndex,
        visible: true,
        borderWidth: 0.4,
        borderRadius: 0,
      };
    case "signature":
      return {
        id,
        type: "signature",
        role: options.role ?? "formateur",
        x,
        y,
        width: options.width ?? 72,
        height: options.height ?? 36,
        zIndex,
        visible: true,
        label: options.label ?? "Signature du Formateur",
        showMetadata: options.showMetadata ?? true,
        fontSize: options.fontSize ?? 10,
        ...pageTargetPatch,
      };
    case "page-number":
      return {
        id,
        type: "page-number",
        x,
        y,
        width: 48,
        height: 7,
        zIndex,
        visible: true,
        format: "Page {{page}} / {{totalPages}}",
        fontSize: 8,
        align: "right",
      };
  }
}
