import React from "react";
import { View, Text, Image } from "@react-pdf/renderer";
import {
  interpolateTemplateText,
  mmToPt,
  type CanvasBlock,
  type DocumentTheme,
  type SignatureRole,
  type TemplateVariableValues,
  type ZoneLayout,
} from "@/lib/document-builder";
import { logger } from "@/lib/logger";
import {
  formatPageNumberText,
  resolvePdfFontStack,
  resolveSafePdfImageSrc,
  sortBlocksByZIndex,
} from "./pdf-styles";

export interface ZonePdfSignatureMeta {
  imageDataUrl?: string | null;
  signerName?: string;
  signedAtLabel?: string;
  reference?: string;
}

export type ZonePdfSignaturesByRole = Partial<
  Record<SignatureRole, ZonePdfSignatureMeta>
>;

export interface ZonePdfPageContext {
  pageNumber: number;
  totalPages: number;
}

export interface ZonePdfRendererProps {
  zone: ZoneLayout;
  theme: DocumentTheme;
  logoBase64?: string | null;
  assets?: Record<string, string>;
  variables?: TemplateVariableValues;
  /** Optionnel : métadonnées de signature par défaut (repli pour formateur/organisme). */
  signature?: ZonePdfSignatureMeta;
  /** Optionnel : métadonnées de signature routées par rôle sémantique. */
  signaturesByRole?: ZonePdfSignaturesByRole;
  /**
   * Fourni lors d'un rendu à l'intérieur d'une render-prop `@react-pdf/renderer`
   * afin de résoudre directement la pagination sans sous-render-prop imbriquée.
   */
  pageContext?: ZonePdfPageContext;
}

function resolveSignatureMeta(
  role: SignatureRole,
  signature: ZonePdfSignatureMeta | undefined,
  signaturesByRole: ZonePdfSignaturesByRole | undefined
): ZonePdfSignatureMeta | undefined {
  if (signaturesByRole && role in signaturesByRole) {
    return signaturesByRole[role];
  }
  if (signature && (role === "formateur" || role === "organisme")) {
    return signature;
  }
  return undefined;
}

function renderBlock(
  block: CanvasBlock,
  theme: DocumentTheme,
  logoBase64: string | null | undefined,
  assets: Record<string, string> | undefined,
  variables: TemplateVariableValues,
  signature: ZonePdfSignatureMeta | undefined,
  signaturesByRole: ZonePdfSignaturesByRole | undefined,
  pageContext: ZonePdfPageContext | undefined
): React.ReactNode {
  "use no memo";
  const baseRect = {
    position: "absolute" as const,
    left: mmToPt(block.x),
    top: mmToPt(block.y),
    width: mmToPt(block.width),
    height: mmToPt(block.height),
  };

  switch (block.type) {
    case "logo": {
      const safeSrc = resolveSafePdfImageSrc(logoBase64);
      if (!safeSrc) {
        if (logoBase64) {
          logger.warn("Logo organisme ignoré : format d'image PDF invalide", {
            blockId: block.id,
          });
        }
        return null;
      }
      return (
        <View key={block.id} style={{ ...baseRect, overflow: "hidden" }}>
          <Image
            src={safeSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: block.fit,
              opacity: block.opacity,
            }}
          />
        </View>
      );
    }

    case "image": {
      const rawSrc = assets?.[block.assetId];
      const safeSrc = resolveSafePdfImageSrc(rawSrc);
      if (!safeSrc) {
        if (rawSrc) {
          logger.warn("Asset image ignoré : format d'image PDF invalide", {
            blockId: block.id,
            assetId: block.assetId,
          });
        }
        return null;
      }
      return (
        <View key={block.id} style={{ ...baseRect, overflow: "hidden" }}>
          <Image
            src={safeSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: block.fit,
              opacity: block.opacity,
            }}
          />
        </View>
      );
    }

    case "heading":
    case "text": {
      const text = interpolateTemplateText(block.content, variables);
      const hasBorder = block.borderWidth > 0;
      return (
        <View
          key={block.id}
          style={{
            ...baseRect,
            backgroundColor: block.backgroundColor,
            padding: block.padding > 0 ? mmToPt(block.padding) : undefined,
            borderStyle: hasBorder ? "solid" : undefined,
            borderWidth: hasBorder ? mmToPt(block.borderWidth) : undefined,
            borderColor: hasBorder
              ? (block.borderColor ?? theme.secondaryColor)
              : undefined,
          }}
        >
          <Text
            style={{
              fontFamily: resolvePdfFontStack(
                theme.fontFamily,
                block.fontWeight,
                block.italic
              ),
              fontSize: block.fontSize,
              color: block.color ?? theme.textColor,
              textAlign: block.align,
              textDecoration: block.underline ? "underline" : undefined,
              ...(block.type === "text"
                ? { lineHeight: block.lineHeight }
                : {}),
            }}
          >
            {text}
          </Text>
        </View>
      );
    }

    case "divider": {
      const isHorizontal = block.orientation === "horizontal";
      return (
        <View
          key={block.id}
          style={{
            position: "absolute",
            left: mmToPt(block.x),
            top: mmToPt(block.y),
            width: isHorizontal ? mmToPt(block.width) : mmToPt(block.thickness),
            height: isHorizontal
              ? mmToPt(block.thickness)
              : mmToPt(block.height),
            backgroundColor: block.color ?? theme.secondaryColor,
          }}
        />
      );
    }

    case "box": {
      const hasBorder = block.borderWidth > 0;
      return (
        <View
          key={block.id}
          style={{
            ...baseRect,
            backgroundColor: block.backgroundColor,
            borderRadius:
              block.borderRadius > 0 ? mmToPt(block.borderRadius) : undefined,
            borderStyle: hasBorder ? "solid" : undefined,
            borderWidth: hasBorder ? mmToPt(block.borderWidth) : undefined,
            borderColor: hasBorder
              ? (block.borderColor ?? theme.primaryColor)
              : undefined,
          }}
        />
      );
    }

    case "page-number": {
      const pageNumStyle = {
        fontFamily: resolvePdfFontStack(theme.fontFamily),
        fontSize: block.fontSize,
        textAlign: block.align,
        color: block.color ?? theme.secondaryColor,
      };
      if (pageContext) {
        return (
          <View key={block.id} style={baseRect}>
            <Text style={pageNumStyle}>
              {formatPageNumberText(
                block.format,
                pageContext.pageNumber,
                pageContext.totalPages
              )}
            </Text>
          </View>
        );
      }
      return (
        <View key={block.id} style={baseRect}>
          <Text
            render={({ pageNumber, totalPages }) =>
              formatPageNumberText(block.format, pageNumber, totalPages)
            }
            style={pageNumStyle}
          />
        </View>
      );
    }

    case "signature": {
      const role: SignatureRole = block.role ?? "formateur";
      const resolvedSig = resolveSignatureMeta(
        role,
        signature,
        signaturesByRole
      );
      const sigImage = resolveSafePdfImageSrc(resolvedSig?.imageDataUrl);
      const metaFontSize = Math.max(6.5, block.fontSize - 2);
      const textColor = block.color ?? theme.textColor;
      const renderedLabel = interpolateTemplateText(block.label, variables);
      return (
        <View
          key={block.id}
          style={{
            ...baseRect,
            backgroundColor: block.backgroundColor,
            borderStyle: "solid",
            borderWidth: 0.75,
            borderColor: theme.secondaryColor,
            padding: 4,
            justifyContent: "space-between",
          }}
        >
          <Text
            style={{
              fontFamily: resolvePdfFontStack(theme.fontFamily, "bold"),
              fontSize: block.fontSize,
              color: textColor,
              textAlign: "center",
            }}
          >
            {renderedLabel}
          </Text>
          {sigImage && (
            <Image
              src={sigImage}
              style={{
                width: "100%",
                flex: 1,
                objectFit: "contain",
                marginVertical: 2,
              }}
            />
          )}
          {block.showMetadata &&
            (resolvedSig?.signerName ||
              resolvedSig?.signedAtLabel ||
              resolvedSig?.reference) && (
              <View>
                {(resolvedSig.signerName || resolvedSig.signedAtLabel) && (
                  <Text
                    style={{
                      fontFamily: resolvePdfFontStack(theme.fontFamily),
                      fontSize: metaFontSize,
                      color: theme.secondaryColor,
                      textAlign: "center",
                    }}
                  >
                    {[resolvedSig.signerName, resolvedSig.signedAtLabel]
                      .filter(Boolean)
                      .join(" — ")}
                  </Text>
                )}
                {resolvedSig.reference && (
                  <Text
                    style={{
                      fontFamily: resolvePdfFontStack(theme.fontFamily),
                      fontSize: metaFontSize,
                      color: theme.secondaryColor,
                      textAlign: "center",
                    }}
                  >
                    {`Réf. ${resolvedSig.reference}`}
                  </Text>
                )}
              </View>
            )}
        </View>
      );
    }
  }
}

/**
 * Construit directement l'arbre de primitives `@react-pdf/renderer` (`View`, `Text`, `Image`)
 * sans composant React intermédiaire.
 *
 * Indispensable pour les render-props `<View fixed render={...} />` car `@react-pdf/renderer`
 * invoque les composants retournés hors cycle React, ce qui ferait planter les hooks injectés
 * par React Compiler (`useMemoCache`).
 */
export function buildZonePdfTree({
  zone,
  theme,
  logoBase64,
  assets,
  variables = {},
  signature,
  signaturesByRole,
  pageContext,
}: ZonePdfRendererProps): React.ReactElement {
  "use no memo";
  const sortedBlocks = sortBlocksByZIndex(zone.blocks);

  return (
    <View
      style={{
        position: "relative",
        width: "100%",
        height: mmToPt(zone.heightMm),
      }}
    >
      {sortedBlocks.map((block) =>
        renderBlock(
          block,
          theme,
          logoBase64,
          assets,
          variables,
          signature,
          signaturesByRole,
          pageContext
        )
      )}
    </View>
  );
}

export const ZonePdfRenderer: React.FC<ZonePdfRendererProps> = (props) =>
  buildZonePdfTree(props);
