import type { TemplateId } from "@/lib/documents/catalog";
import {
  DOCUMENT_BUILDER_SCHEMA_VERSION,
  type CanvasBlock,
  type ChromeOverrideLayout,
  type DocumentTheme,
  type FullPageTemplateLayout,
  type SharedBrandingLayout,
  type ZoneLayout,
} from "./schema";
import { getDefaultOverlayBlocks } from "./overlay-presets";

// Presets par défaut et résolution de l'héritage (charte globale -> surcharge modèle).

export const DEFAULT_THEME: DocumentTheme = {
  primaryColor: "#1d4ed8",
  secondaryColor: "#64748b",
  textColor: "#111827",
  fontFamily: "Helvetica",
};

export interface ResolvedChromeConfig {
  theme: DocumentTheme;
  header: ZoneLayout;
  footer: ZoneLayout;
  /** Blocs du calque de surcharge positionnés en coordonnées absolues (mm). */
  overlay: CanvasBlock[];
}

/**
 * Charte partagée par défaut : logo à gauche, texte d'en-tête à droite,
 * filet de séparation et pied de page discret avec numérotation.
 */
export function createDefaultSharedBranding(): SharedBrandingLayout {
  return {
    schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
    kind: "shared",
    theme: { ...DEFAULT_THEME },
    header: {
      heightMm: 26,
      blocks: [
        {
          id: "shared-header-logo",
          type: "logo",
          x: 12,
          y: 4,
          width: 42,
          height: 16,
          zIndex: 1,
          visible: true,
          fit: "contain",
          opacity: 1,
        },
        {
          id: "shared-header-text",
          type: "text",
          x: 62,
          y: 5,
          width: 136,
          height: 15,
          zIndex: 2,
          visible: true,
          content: "{{organisme.headerText}}",
          fontSize: 9,
          fontWeight: "normal",
          italic: false,
          underline: false,
          align: "right",
          lineHeight: 1.35,
          borderWidth: 0,
          padding: 0,
        },
        {
          id: "shared-header-divider",
          type: "divider",
          x: 12,
          y: 23,
          width: 186,
          height: 1,
          zIndex: 3,
          visible: true,
          orientation: "horizontal",
          thickness: 0.4,
        },
      ],
    },
    footer: {
      heightMm: 14,
      blocks: [
        {
          id: "shared-footer-divider",
          type: "divider",
          x: 12,
          y: 1,
          width: 186,
          height: 1,
          zIndex: 1,
          visible: true,
          orientation: "horizontal",
          thickness: 0.3,
        },
        {
          id: "shared-footer-org",
          type: "text",
          x: 12,
          y: 4,
          width: 130,
          height: 7,
          zIndex: 2,
          visible: true,
          content: "{{organisme.name}} — {{organisme.city}}",
          fontSize: 8,
          fontWeight: "normal",
          italic: false,
          underline: false,
          align: "left",
          lineHeight: 1.2,
          borderWidth: 0,
          padding: 0,
        },
        {
          id: "shared-footer-page",
          type: "page-number",
          x: 150,
          y: 4,
          width: 48,
          height: 7,
          zIndex: 3,
          visible: true,
          format: "Page {{page}} / {{totalPages}}",
          fontSize: 8,
          align: "right",
        },
      ],
    },
  };
}

/** Crée une surcharge vide héritant intégralement de la charte partagée. */
export function createInheritingChromeOverride(): ChromeOverrideLayout {
  return {
    schemaVersion: DOCUMENT_BUILDER_SCHEMA_VERSION,
    kind: "chrome-override",
    inheritTheme: true,
    inheritHeader: true,
    inheritFooter: true,
  };
}

/**
 * Résout le thème, l'en-tête, le pied de page et le calque de surcharge effectifs
 * d'un document en fusionnant :
 * défaut système <- charte partagée de l'organisme <- surcharge propre au modèle.
 *
 * Convention calque :
 * - `override?.overlay !== undefined` : utilise explicitement `override.overlay.blocks` (même vide).
 * - `override?.overlay === undefined` et `templateId` fourni : applique le préréglage par défaut.
 * - sans `templateId` (ex. `__shared__`) : calque vide `[]`.
 */
export function resolveEffectiveChrome(
  shared: SharedBrandingLayout | null | undefined,
  override?: ChromeOverrideLayout | null,
  templateId?: TemplateId
): ResolvedChromeConfig {
  const base = shared ?? createDefaultSharedBranding();
  const defaultOverlay = templateId ? getDefaultOverlayBlocks(templateId) : [];

  if (!override) {
    return {
      theme: base.theme,
      header: base.header,
      footer: base.footer,
      overlay: defaultOverlay,
    };
  }

  return {
    theme:
      !override.inheritTheme && override.theme ? override.theme : base.theme,
    header:
      !override.inheritHeader && override.header
        ? override.header
        : base.header,
    footer:
      !override.inheritFooter && override.footer
        ? override.footer
        : base.footer,
    overlay: override.overlay ? override.overlay.blocks : defaultOverlay,
  };
}

/**
 * Résout le layout effectif d'un modèle page complète (ex: Attestation).
 * Si aucun layout page complète personnalisé n'est défini, applique le thème
 * de la charte partagée sur le preset fourni.
 */
export function resolveEffectiveFullPage(
  shared: SharedBrandingLayout | null | undefined,
  override: FullPageTemplateLayout | null | undefined,
  fallbackFactory: () => FullPageTemplateLayout
): FullPageTemplateLayout {
  if (override) {
    return override;
  }

  const fallback = fallbackFactory();
  if (!shared) {
    return fallback;
  }

  return {
    ...fallback,
    theme: shared.theme,
  };
}
