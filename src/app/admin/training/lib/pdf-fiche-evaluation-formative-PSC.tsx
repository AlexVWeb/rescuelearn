import React from "react";
import {
  Document,
  Image,
  Line,
  Rect,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import dayjs from "dayjs";
import {
  SharedChromePage,
  type TemplateRenderOptions,
} from "@/lib/document-builder/pdf/SharedChromePage";
import {
  resolvePdfFont,
  resolveSafePdfImageSrc,
} from "@/lib/document-builder/pdf/pdf-styles";
import type { Inscription, Slot } from "../types";
import { downloadPdfDocument } from "./pdf-download";
import {
  FICHE_EVALUATION_BLOCKS,
  ficheEvaluationStyles as styles,
} from "./pdf-fiche-evaluation-formative-PSC-styles";

export { FICHE_EVALUATION_BLOCKS } from "./pdf-fiche-evaluation-formative-PSC-styles";

export type FicheEvaluationSession = {
  title: string;
  location: string;
  startDate: Date | null;
  slots: Slot[];
  isFC?: boolean;
};

export type FicheEvaluationFormateur = {
  lastName: string | null;
  firstName: string | null;
};

export interface FicheEvaluationDocumentProps extends TemplateRenderOptions {
  session: FicheEvaluationSession;
  inscriptions: Inscription[];
  formateur: FicheEvaluationFormateur;
  organismeLogoBase64?: string | null;
}

function PdfCheckbox({
  checked,
  strokeColor,
}: {
  checked: boolean;
  strokeColor: string;
}) {
  return (
    <Svg width={10} height={10} viewBox="0 0 10 10">
      <Rect
        x={0.8}
        y={0.8}
        width={8.4}
        height={8.4}
        fill="none"
        stroke={strokeColor}
        strokeWidth={0.9}
      />
      {checked && (
        <>
          <Line
            x1={2}
            y1={2}
            x2={8}
            y2={8}
            stroke={strokeColor}
            strokeWidth={1.1}
          />
          <Line
            x1={8}
            y1={2}
            x2={2}
            y2={8}
            stroke={strokeColor}
            strokeWidth={1.1}
          />
        </>
      )}
    </Svg>
  );
}

interface FicheEvaluationPageProps extends TemplateRenderOptions {
  session: FicheEvaluationSession;
  inscription: Inscription;
  formateur: FicheEvaluationFormateur;
  organismeLogoBase64?: string | null;
}

const FicheEvaluationPage: React.FC<FicheEvaluationPageProps> = ({
  session,
  inscription,
  formateur,
  organismeLogoBase64,
  templateConfig,
  templateAssets,
  templateVariables,
}) => {
  const theme = templateConfig?.theme;
  const accentColor = theme?.primaryColor ?? "#000000";
  const textColor = theme?.textColor ?? "#000000";
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : undefined;
  const boldStyle = boldFont
    ? { fontFamily: boldFont, fontWeight: "normal" as const }
    : {};
  const accentBorder = theme ? { borderColor: accentColor } : {};
  const accentBorderBottom = theme ? { borderBottomColor: accentColor } : {};
  const accentBorderRight = theme ? { borderRightColor: accentColor } : {};
  const accentText = theme ? { color: accentColor } : {};

  const safeLogo = resolveSafePdfImageSrc(organismeLogoBase64);
  const traineeName =
    `${inscription.trainee?.lastName ?? ""} ${inscription.trainee?.firstName ?? ""}`.trim();
  const formateurName =
    `${formateur.lastName ?? ""} ${formateur.firstName ?? ""}`.trim();
  const formattedDate = session.startDate
    ? dayjs(session.startDate).format("DD/MM/YYYY")
    : "";
  const isFC = session.isFC ?? false;

  return (
    <SharedChromePage
      size="A4"
      basePaddingTop={28}
      basePaddingBottom={28}
      basePaddingHorizontal={38}
      templateConfig={templateConfig}
      logoBase64={organismeLogoBase64}
      templateAssets={templateAssets}
      templateVariables={templateVariables}
    >
      <View style={[styles.titleBox, accentBorder]}>
        <View style={[styles.titleTopRow, accentBorderBottom]}>
          {!templateConfig && (
            <View style={styles.logoSlot}>
              {safeLogo && (
                /* eslint-disable-next-line jsx-a11y/alt-text -- Image react-pdf */
                <Image src={safeLogo} style={styles.logoImg} />
              )}
            </View>
          )}
          <Text style={[styles.titleMain, boldStyle, accentText]}>
            FORMATION EN PREMIERS SECOURS CITOYEN
          </Text>
          <Text style={[styles.refText, { color: textColor }]}>7.2</Text>
        </View>
        <View style={styles.subtitleRow}>
          <Text style={[styles.subtitleText, boldStyle, accentText]}>
            FICHE D&apos;EVALUATION FORMATIVE PSC
          </Text>
        </View>
      </View>

      <View style={styles.checkboxRow}>
        <View style={styles.checkboxItem}>
          <PdfCheckbox checked={!isFC} strokeColor={textColor} />
          <Text style={styles.checkboxLabel}>Formation initiale</Text>
        </View>
        <View style={styles.checkboxItem}>
          <PdfCheckbox checked={isFC} strokeColor={textColor} />
          <Text style={styles.checkboxLabel}>Formation continue</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaField}>
          <Text style={[styles.fieldLabel, boldStyle]}>DATE :</Text>
          <Text>{formattedDate}</Text>
        </View>
        <View style={styles.metaField}>
          <Text style={[styles.fieldLabel, boldStyle]}>LIEU :</Text>
          <Text>{session.location}</Text>
        </View>
      </View>

      <View style={styles.lineField}>
        <Text style={[styles.fieldLabel, boldStyle]}>
          Nom-prénom participant(e) :
        </Text>
        <Text style={styles.fieldValueLine}>{traineeName}</Text>
      </View>
      <View style={styles.lineField}>
        <Text style={[styles.fieldLabel, boldStyle]}>
          Nom-prénom formateur :
        </Text>
        <Text style={styles.fieldValueLine}>{formateurName}</Text>
      </View>
      <View style={styles.lineField}>
        <Text style={[styles.fieldLabel, boldStyle]}>
          THEME de la mise en situation :
        </Text>
        <Text style={styles.fieldValueLine}> </Text>
      </View>

      <View style={[styles.tableOuter, accentBorder]}>
        <View fixed style={[styles.tableHeaderRow, accentBorderBottom]}>
          <View style={[styles.criteriaCol, accentBorderRight]}>
            <Text style={[styles.headerCellCenter, boldStyle, accentText]}>
              Critères
            </Text>
          </View>
          <View style={[styles.faitCol, accentBorderRight]}>
            <View style={[styles.faitTopCell, accentBorderBottom]}>
              <Text style={[styles.headerCellTight, boldStyle, accentText]}>
                Fait
              </Text>
            </View>
            <View style={styles.faitSubRow}>
              <View style={[styles.ouiSubCell, accentBorderRight]}>
                <Text style={[styles.headerCellTight, boldStyle]}>Oui</Text>
              </View>
              <View style={styles.nonSubCell}>
                <Text style={[styles.headerCellTight, boldStyle]}>Non</Text>
              </View>
            </View>
          </View>
          <View style={styles.obsCol}>
            <Text style={[styles.headerCellCenter, boldStyle, accentText]}>
              Observations
            </Text>
          </View>
        </View>

        <View style={styles.tableBodyRow}>
          <View style={styles.leftBlocksCol}>
            {FICHE_EVALUATION_BLOCKS.map((block, index) => {
              const isLast = index === FICHE_EVALUATION_BLOCKS.length - 1;
              return (
                <View
                  key={block.title}
                  wrap={false}
                  style={isLast ? styles.blockRowLast : styles.blockRow}
                >
                  <View style={styles.blockCriteriaCell}>
                    <Text style={[styles.blockTitle, boldStyle]}>
                      {block.title}
                    </Text>
                    {block.items?.map((item) => (
                      <Text key={item} style={styles.blockItem}>
                        {item}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.blockOuiCell} />
                  <View style={styles.blockNonCell} />
                </View>
              );
            })}
          </View>
          <View style={styles.obsBodyCol} />
        </View>
      </View>

      <View wrap={false} style={[styles.signatureBox, accentBorder]}>
        <View style={[styles.signatureHalfLeft, accentBorderRight]}>
          <Text style={styles.signatureLabel}>Signature du formateur</Text>
        </View>
        <View style={styles.signatureHalfRight}>
          <Text style={styles.signatureLabel}>Signature du participant</Text>
        </View>
      </View>
    </SharedChromePage>
  );
};

export const FicheEvaluationDocument: React.FC<
  FicheEvaluationDocumentProps
> = ({
  session,
  inscriptions,
  formateur,
  organismeLogoBase64,
  templateConfig,
  templateAssets,
  templateVariables,
}) => (
  <Document>
    {inscriptions.map((inscription) => (
      <FicheEvaluationPage
        key={inscription.id}
        session={session}
        inscription={inscription}
        formateur={formateur}
        organismeLogoBase64={organismeLogoBase64}
        templateConfig={templateConfig}
        templateAssets={templateAssets}
        templateVariables={templateVariables}
      />
    ))}
  </Document>
);

export function generateFicheEvaluationPDF(
  session: FicheEvaluationSession,
  inscription: Inscription,
  formateur: FicheEvaluationFormateur,
  organismeLogoBase64?: string | null,
  options?: TemplateRenderOptions
) {
  return downloadPdfDocument(
    <FicheEvaluationDocument
      session={session}
      inscriptions={[inscription]}
      formateur={formateur}
      organismeLogoBase64={organismeLogoBase64}
      templateConfig={options?.templateConfig}
      templateAssets={options?.templateAssets}
      templateVariables={options?.templateVariables}
    />,
    `FicheEvaluation_${inscription.trainee?.lastName}_${inscription.trainee?.firstName}.pdf`
  );
}

export function generateAllFichesEvaluationPDF(
  session: FicheEvaluationSession,
  inscriptions: Inscription[],
  formateur: FicheEvaluationFormateur,
  organismeLogoBase64?: string | null,
  options?: TemplateRenderOptions
) {
  return downloadPdfDocument(
    <FicheEvaluationDocument
      session={session}
      inscriptions={inscriptions}
      formateur={formateur}
      organismeLogoBase64={organismeLogoBase64}
      templateConfig={options?.templateConfig}
      templateAssets={options?.templateAssets}
      templateVariables={options?.templateVariables}
    />,
    `FichesEvaluation_${session.title.replace(/\s+/g, "_")}.pdf`
  );
}

export async function renderFicheEvaluationPDFBuffer(
  props: FicheEvaluationDocumentProps
): Promise<Buffer> {
  return renderToBuffer(<FicheEvaluationDocument {...props} />);
}
