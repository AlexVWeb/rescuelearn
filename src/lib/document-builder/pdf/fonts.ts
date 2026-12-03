import { Font } from "@react-pdf/renderer";

// Enregistrement idempotent des polices locales dans @react-pdf/renderer
// (navigateur via /fonts/... et serveur Node/Vitest via public/fonts/...).

let fontsRegistered = false;

function resolveFontFileSrc(fileName: string): string {
  if (typeof window !== "undefined") {
    return `/fonts/${fileName}`;
  }
  return `${process.cwd()}/public/fonts/${fileName}`;
}

export function ensureDocumentBuilderFontsRegistered(): void {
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
