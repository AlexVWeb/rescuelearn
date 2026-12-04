import {
  mmToPt,
  type CanvasBlock,
  type DocumentFontFamily,
} from "@/lib/document-builder";
import {
  PDF_SYMBOL_FALLBACK_FONT,
  ensureDocumentBuilderFontsRegistered,
  ensureSymbolFallbackFontRegistered,
} from "./fonts";

const FONT_MAP: Record<
  DocumentFontFamily,
  { normal: string; bold: string; italic: string; boldItalic: string }
> = {
  Helvetica: {
    normal: "Helvetica",
    bold: "Helvetica-Bold",
    italic: "Helvetica-Oblique",
    boldItalic: "Helvetica-BoldOblique",
  },
  LiberationSans: {
    normal: "LiberationSans",
    bold: "LiberationSans-Bold",
    italic: "LiberationSans-Italic",
    boldItalic: "LiberationSans-BoldItalic",
  },
  "Times-Roman": {
    normal: "Times-Roman",
    bold: "Times-Bold",
    italic: "Times-Italic",
    boldItalic: "Times-BoldItalic",
  },
  Courier: {
    normal: "Courier",
    bold: "Courier-Bold",
    italic: "Courier-Oblique",
    boldItalic: "Courier-BoldOblique",
  },
};

export function resolvePdfFont(
  family: DocumentFontFamily,
  weight: "normal" | "bold" = "normal",
  italic = false
): string {
  if (family === "LiberationSans") {
    ensureDocumentBuilderFontsRegistered();
  }
  const entry = FONT_MAP[family] ?? FONT_MAP.Helvetica;
  if (weight === "bold" && italic) return entry.boldItalic;
  if (weight === "bold") return entry.bold;
  if (italic) return entry.italic;
  return entry.normal;
}

/**
 * Retourne une pile de polices `@react-pdf/renderer` avec repli automatique vers
 * `NotoSansSymbols2` afin que les cases à cocher (`☐`, `☑`, `☒`) et symboles Unicode
 * hors WinAnsi s'affichent quelle que soit la police principale du thème.
 */
export function resolvePdfFontStack(
  family: DocumentFontFamily,
  weight: "normal" | "bold" = "normal",
  italic = false
): string[] {
  ensureSymbolFallbackFontRegistered();
  return [resolvePdfFont(family, weight, italic), PDF_SYMBOL_FALLBACK_FONT];
}

export function formatPageNumberText(
  format: string,
  pageNumber: number,
  totalPages: number
): string {
  return format
    .replace(/\{\{\s*page\s*\}\}/g, String(pageNumber))
    .replace(/\{\{\s*totalPages\s*\}\}/g, String(totalPages));
}

export function sortBlocksByZIndex(
  blocks: readonly CanvasBlock[]
): CanvasBlock[] {
  return blocks
    .filter((block) => block.visible !== false)
    .map((block, index) => ({ block, index }))
    .sort((a, b) => a.block.zIndex - b.block.zIndex || a.index - b.index)
    .map((entry) => entry.block);
}

export interface ComputeChromePagePaddingOptions {
  headerHeightMm: number;
  footerHeightMm: number;
  baseTopPt: number;
  baseBottomPt: number;
  baseHorizontalPt: number;
}

export interface ComputedChromePagePadding {
  paddingTop: number;
  paddingBottom: number;
  paddingHorizontal: number;
}

const CHROME_GAP_PT = 12;

export function computeChromePagePadding({
  headerHeightMm,
  footerHeightMm,
  baseTopPt,
  baseBottomPt,
  baseHorizontalPt,
}: ComputeChromePagePaddingOptions): ComputedChromePagePadding {
  const paddingTop =
    headerHeightMm > 0
      ? Math.max(baseTopPt, mmToPt(headerHeightMm) + CHROME_GAP_PT)
      : baseTopPt;
  const paddingBottom =
    footerHeightMm > 0
      ? Math.max(baseBottomPt, mmToPt(footerHeightMm) + CHROME_GAP_PT)
      : baseBottomPt;

  return {
    paddingTop,
    paddingBottom,
    paddingHorizontal: baseHorizontalPt,
  };
}

const DATA_IMAGE_URL_REGEX =
  /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/;

/**
 * Valide qu'une source d'image est une Data URL PNG/JPEG bien formée avec magic bytes valides
 * afin d'éviter toute injection d'URL distante (SSRF) ou crash de `@react-pdf/renderer`.
 */
export function resolveSafePdfImageSrc(
  src: string | null | undefined
): string | null {
  if (typeof src !== "string") return null;
  const trimmed = src.trim();
  const match = DATA_IMAGE_URL_REGEX.exec(trimmed);
  if (!match) return null;

  const subtype = match[1];
  const base64Clean = match[2].replace(/\s+/g, "");
  if (base64Clean.length < 16) return null;

  try {
    const headerBytes = atob(base64Clean.slice(0, 16));
    if (headerBytes.length < 4) return null;

    const b0 = headerBytes.charCodeAt(0);
    const b1 = headerBytes.charCodeAt(1);
    const b2 = headerBytes.charCodeAt(2);
    const b3 = headerBytes.charCodeAt(3);

    const isValidMagic =
      subtype === "png"
        ? b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47
        : b0 === 0xff && b1 === 0xd8 && b2 === 0xff;

    if (!isValidMagic) return null;
    // Vérifie que l'ensemble du payload base64 est décodable
    atob(base64Clean);
    return `data:image/${subtype};base64,${base64Clean}`;
  } catch {
    return null;
  }
}
