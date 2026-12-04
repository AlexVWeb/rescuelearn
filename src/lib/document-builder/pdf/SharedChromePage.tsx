import React from "react";
import { Page, View } from "@react-pdf/renderer";
import {
  getPageDimensions,
  mmToPt,
  type CanvasBlock,
  type ResolvedChromeConfig,
  type TemplateVariableValues,
} from "@/lib/document-builder";
import { computeChromePagePadding, resolvePdfFontStack } from "./pdf-styles";
import {
  ZonePdfRenderer,
  buildZonePdfTree,
  type ZonePdfSignatureMeta,
  type ZonePdfSignaturesByRole,
} from "./ZonePdfRenderer";

export interface TemplateRenderOptions {
  templateConfig?: ResolvedChromeConfig;
  templateAssets?: Record<string, string>;
  templateVariables?: TemplateVariableValues;
  /** Masque volontairement le calque de surcharge (ex. rendu du fond grisé dans le Builder). */
  omitOverlay?: boolean;
  signature?: ZonePdfSignatureMeta;
  signaturesByRole?: ZonePdfSignaturesByRole;
}

export interface SharedChromePageProps {
  size?: React.ComponentProps<typeof Page>["size"];
  orientation?: "portrait" | "landscape";
  basePaddingTop?: number;
  basePaddingBottom?: number;
  basePaddingHorizontal?: number;
  fontFamily?: string;
  templateConfig?: ResolvedChromeConfig;
  logoBase64?: string | null;
  templateAssets?: Record<string, string>;
  templateVariables?: TemplateVariableValues;
  omitOverlay?: boolean;
  signature?: ZonePdfSignatureMeta;
  signaturesByRole?: ZonePdfSignaturesByRole;
  children: React.ReactNode;
}

export const SharedChromePage: React.FC<SharedChromePageProps> = ({
  size = "A4",
  orientation = "portrait",
  basePaddingTop = 30,
  basePaddingBottom = 30,
  basePaddingHorizontal = 30,
  fontFamily = "Helvetica",
  templateConfig,
  logoBase64,
  templateAssets,
  templateVariables,
  omitOverlay = false,
  signature,
  signaturesByRole,
  children,
}) => {
  if (!templateConfig) {
    return (
      <Page
        size={size}
        orientation={orientation}
        style={{
          paddingTop: basePaddingTop,
          paddingBottom: basePaddingBottom,
          paddingHorizontal: basePaddingHorizontal,
          fontFamily,
        }}
      >
        {children}
      </Page>
    );
  }

  const padding = computeChromePagePadding({
    headerHeightMm: templateConfig.header.heightMm,
    footerHeightMm: templateConfig.footer.heightMm,
    baseTopPt: basePaddingTop,
    baseBottomPt: basePaddingBottom,
    baseHorizontalPt: basePaddingHorizontal,
  });

  const dims = getPageDimensions(orientation);
  const overlayBlocks: CanvasBlock[] = omitOverlay
    ? []
    : (templateConfig.overlay ?? []);
  const allPageBlocks = overlayBlocks.filter(
    (b) => !b.pageTarget || b.pageTarget === "all"
  );
  const firstPageBlocks = overlayBlocks.filter((b) => b.pageTarget === "first");
  const lastPageBlocks = overlayBlocks.filter((b) => b.pageTarget === "last");

  const overlayContainerStyle = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    width: mmToPt(dims.widthMm),
    height: mmToPt(dims.heightMm),
  };

  return (
    <Page
      size={size}
      orientation={orientation}
      style={{
        paddingTop: padding.paddingTop,
        paddingBottom: padding.paddingBottom,
        paddingHorizontal: padding.paddingHorizontal,
        fontFamily: resolvePdfFontStack(templateConfig.theme.fontFamily),
        color: templateConfig.theme.textColor,
      }}
    >
      {templateConfig.header.heightMm > 0 && (
        <View
          fixed
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: mmToPt(templateConfig.header.heightMm),
          }}
        >
          <ZonePdfRenderer
            zone={templateConfig.header}
            theme={templateConfig.theme}
            logoBase64={logoBase64}
            assets={templateAssets}
            variables={templateVariables}
            signature={signature}
            signaturesByRole={signaturesByRole}
          />
        </View>
      )}

      {children}

      {allPageBlocks.length > 0 && (
        <View fixed style={overlayContainerStyle}>
          <ZonePdfRenderer
            zone={{ heightMm: dims.heightMm, blocks: allPageBlocks }}
            theme={templateConfig.theme}
            logoBase64={logoBase64}
            assets={templateAssets}
            variables={templateVariables}
            signature={signature}
            signaturesByRole={signaturesByRole}
          />
        </View>
      )}

      {firstPageBlocks.length > 0 && (
        <View
          fixed
          style={overlayContainerStyle}
          render={(renderProps) => {
            const { pageNumber, totalPages } = renderProps as {
              pageNumber: number;
              totalPages?: number;
            };
            return pageNumber === 1
              ? buildZonePdfTree({
                  zone: { heightMm: dims.heightMm, blocks: firstPageBlocks },
                  theme: templateConfig.theme,
                  logoBase64,
                  assets: templateAssets,
                  variables: templateVariables,
                  signature,
                  signaturesByRole,
                  pageContext: {
                    pageNumber,
                    totalPages: totalPages ?? pageNumber,
                  },
                })
              : null;
          }}
        />
      )}

      {lastPageBlocks.length > 0 && (
        <View
          fixed
          style={overlayContainerStyle}
          render={(renderProps) => {
            const { pageNumber, totalPages } = renderProps as {
              pageNumber: number;
              totalPages?: number;
            };
            return totalPages !== undefined && pageNumber === totalPages
              ? buildZonePdfTree({
                  zone: { heightMm: dims.heightMm, blocks: lastPageBlocks },
                  theme: templateConfig.theme,
                  logoBase64,
                  assets: templateAssets,
                  variables: templateVariables,
                  signature,
                  signaturesByRole,
                  pageContext: { pageNumber, totalPages },
                })
              : null;
          }}
        />
      )}

      {templateConfig.footer.heightMm > 0 && (
        <View
          fixed
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: mmToPt(templateConfig.footer.heightMm),
          }}
        >
          <ZonePdfRenderer
            zone={templateConfig.footer}
            theme={templateConfig.theme}
            logoBase64={logoBase64}
            assets={templateAssets}
            variables={templateVariables}
            signature={signature}
            signaturesByRole={signaturesByRole}
          />
        </View>
      )}
    </Page>
  );
};
