import React from "react";
import { Document, Page } from "@react-pdf/renderer";
import {
  getPageDimensions,
  type FullPageTemplateLayout,
  type TemplateVariableValues,
} from "@/lib/document-builder";
import { resolvePdfFontStack } from "./pdf-styles";
import {
  ZonePdfRenderer,
  type ZonePdfSignatureMeta,
  type ZonePdfSignaturesByRole,
} from "./ZonePdfRenderer";

export interface FullPagePdfPageProps {
  layout: FullPageTemplateLayout;
  logoBase64?: string | null;
  assets?: Record<string, string>;
  variables?: TemplateVariableValues;
  signature?: ZonePdfSignatureMeta;
  signaturesByRole?: ZonePdfSignaturesByRole;
}

/**
 * Rend une page A4 complète (portrait ou paysage) à partir d'un layout déclaratif
 * du Document Builder (utilisé notamment pour l'Attestation de fin de formation).
 */
export const FullPagePdfPage: React.FC<FullPagePdfPageProps> = ({
  layout,
  logoBase64,
  assets,
  variables = {},
  signature,
  signaturesByRole,
}) => {
  const dims = getPageDimensions(layout.orientation);

  return (
    <Page
      size="A4"
      orientation={layout.orientation}
      style={{
        padding: 0,
        fontFamily: resolvePdfFontStack(layout.theme.fontFamily),
        color: layout.theme.textColor,
      }}
    >
      <ZonePdfRenderer
        zone={{ heightMm: dims.heightMm, blocks: layout.blocks }}
        theme={layout.theme}
        logoBase64={logoBase64}
        assets={assets}
        variables={variables}
        signature={signature}
        signaturesByRole={signaturesByRole}
      />
    </Page>
  );
};

export interface FullPagePdfDocumentProps {
  layout: FullPageTemplateLayout;
  pages: Array<{
    key: string;
    variables?: TemplateVariableValues;
    signature?: ZonePdfSignatureMeta;
    signaturesByRole?: ZonePdfSignaturesByRole;
  }>;
  logoBase64?: string | null;
  assets?: Record<string, string>;
}

export const FullPagePdfDocument: React.FC<FullPagePdfDocumentProps> = ({
  layout,
  pages,
  logoBase64,
  assets,
}) => (
  <Document>
    {pages.map((page) => (
      <FullPagePdfPage
        key={page.key}
        layout={layout}
        logoBase64={logoBase64}
        assets={assets}
        variables={page.variables}
        signature={page.signature}
        signaturesByRole={page.signaturesByRole}
      />
    ))}
  </Document>
);
