import { Font } from "@react-pdf/renderer";

// Enregistrement idempotent des polices locales dans @react-pdf/renderer
// (navigateur via /fonts/... et serveur Node/Vitest via public/fonts/...).

export const PDF_SYMBOL_FALLBACK_FONT = "NotoSansSymbols2";

let fontsRegistered = false;
let symbolFontRegistered = false;

function resolveFontFileSrc(fileName: string): string {
  if (typeof window !== "undefined") {
    return `/fonts/${fileName}`;
  }
  return `${process.cwd()}/public/fonts/${fileName}`;
}

/**
 * Enregistre la police de repli dédiée aux symboles Unicode (cases à cocher ☐/☑/☒,
 * coches ✓/✗, formes géométriques) absents des polices PDF standard WinAnsi et de LiberationSans.
 */
export function ensureSymbolFallbackFontRegistered(): void {
  if (symbolFontRegistered) return;
  symbolFontRegistered = true;

  const src = resolveFontFileSrc("NotoSansSymbols2-Regular.ttf");
  Font.register({
    family: PDF_SYMBOL_FALLBACK_FONT,
    fonts: [
      { src, fontWeight: "normal", fontStyle: "normal" },
      { src, fontWeight: "bold", fontStyle: "normal" },
      { src, fontWeight: "normal", fontStyle: "italic" },
      { src, fontWeight: "bold", fontStyle: "italic" },
    ],
  });
}

export function ensureDocumentBuilderFontsRegistered(): void {
  ensureSymbolFallbackFontRegistered();
  if (fontsRegistered) return;
  fontsRegistered = true;

  Font.register({
    family: "LiberationSans",
    src: resolveFontFileSrc("LiberationSans-Regular.ttf"),
  });
  Font.register({
    family: "LiberationSans-Bold",
    src: resolveFontFileSrc("LiberationSans-Bold.ttf"),
  });
  Font.register({
    family: "LiberationSans-Italic",
    src: resolveFontFileSrc("LiberationSans-Italic.ttf"),
  });
  Font.register({
    family: "LiberationSans-BoldItalic",
    src: resolveFontFileSrc("LiberationSans-BoldItalic.ttf"),
  });
}
