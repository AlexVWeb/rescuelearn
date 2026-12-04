import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import dayjs from "dayjs";
import type {
  ResolvedChromeConfig,
  TemplateVariableValues,
} from "@/lib/document-builder";
import {
  SharedChromePage,
  type TemplateRenderOptions,
} from "@/lib/document-builder/pdf/SharedChromePage";
import { resolvePdfFont } from "@/lib/document-builder/pdf/pdf-styles";
import { Slot, Inscription } from "../types";
import { FisePsePages } from "./pdf-fise-pse";
import { formatFormateurName } from "./formateurs";
import { downloadPdfDocument } from "./pdf-download";
import {
  resolvePscFiseData,
  resolvePseFiseData,
  type ResolvedPscFiseData,
  type SessionPracticeData,
} from "@/lib/training/practice-schemas";

// ──────────────────────────────────────────────────────────────────────────
// STYLES
// ──────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontFamily: "Helvetica",
  },
  headerLogoContainer: {
    marginBottom: 20,
    height: 50,
  },
  headerLogo: {
    width: 150,
    height: 50,
    objectFit: "contain",
  },
  mainTitle: {
    fontSize: 11,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25,
    paddingHorizontal: 20,
  },
  metaText: {
    fontSize: 10,
  },
  textBold: {
    fontWeight: "bold",
  },
  subTitle: {
    fontSize: 12,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  section: {
    flexDirection: "row",
    border: "1 solid #000",
    marginBottom: 15,
  },
  grayBar: {
    width: 25,
    backgroundColor: "#d9d9d9",
    borderRight: "1 solid #000",
    justifyContent: "center",
    alignItems: "center",
  },
  verticalText: {
    transform: "rotate(-90deg)",
    fontSize: 10,
    fontWeight: "bold",
    width: 150,
    textAlign: "center",
  },
  contentCol: {
    flex: 1,
    flexDirection: "column",
  },
  row: {
    flexDirection: "row",
  },
  borderBottom: {
    borderBottom: "1 solid #000",
  },
  borderRight: {
    borderRight: "1 solid #000",
  },
  borderLeft: {
    borderLeft: "1 solid #000",
  },
  cell: {
    padding: 6,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  cellLabel: {
    fontSize: 9,
    fontWeight: "bold",
    marginRight: 4,
  },
  cellValue: {
    fontSize: 9,
  },
  evalText: {
    fontSize: 9,
  },
  evalBox: {
    width: 35,
    borderLeft: "1 solid #000",
    justifyContent: "center",
    alignItems: "center",
  },
});

// ──────────────────────────────────────────────────────────────────────────
// FISE PAGE COMPONENT
// ──────────────────────────────────────────────────────────────────────────

interface FisePageProps {
  session: {
    title: string;
    type?: string;
    location: string;
    startDate: Date | null;
    slots: Slot[];
  };
  inscription: Inscription;
  formateur: {
    lastName: string | null;
    firstName: string | null;
  };
  /** Noms des formateurs affectés (FISE PSE : équipe pédagogique) */
  equipePedagogique?: string[];
  /** Nom du responsable pédagogique (FISE PSE) */
  responsablePedagogique?: string;
  organismeLogoBase64?: string | null;
  /** En-tête saisi par l'organisme, cf. documentHeaderLines() */
  headerLines?: string[];
  practiceData?: SessionPracticeData;
  templateConfig?: ResolvedChromeConfig;
  grilleTemplateConfig?: ResolvedChromeConfig;
  templateAssets?: Record<string, string>;
  templateVariables?: TemplateVariableValues;
}

const FisePage: React.FC<FisePageProps & { pscFise?: ResolvedPscFiseData }> = ({
  session,
  inscription,
  formateur,
  organismeLogoBase64,
  headerLines = [],
  pscFise,
  templateConfig,
  templateAssets,
  templateVariables,
}) => {
  const dateStr = session.startDate
    ? dayjs(session.startDate).format("DD/MM/YYYY")
    : "";

  const formateurName = `${formateur.lastName ?? ""} ${
    formateur.firstName ?? ""
  }`.trim();

  const dobStr = inscription.trainee?.dateOfBirth
    ? dayjs(inscription.trainee.dateOfBirth).format("DD/MM/YYYY")
    : "";

  const theme = templateConfig?.theme;
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : undefined;
  const titleAccent = theme
    ? {
        color: theme.primaryColor,
        fontFamily: boldFont,
        fontWeight: "normal" as const,
      }
    : {};
  const sectionAccent = theme ? { borderColor: theme.secondaryColor } : {};
  const labelAccent = boldFont
    ? { fontFamily: boldFont, fontWeight: "normal" as const }
    : {};

  const body = (
    <>
      {!templateConfig && (
        <View style={styles.headerLogoContainer}>
          {organismeLogoBase64 && (
            <Image src={organismeLogoBase64} style={styles.headerLogo} />
          )}
        </View>
      )}

      <Text style={[styles.mainTitle, titleAccent]}>
        FICHE DE RENSEIGNEMENTS, DE SUIVI ET D'EVALUATION
      </Text>

      {!templateConfig && headerLines.length > 0 && (
        <View style={styles.metaRow}>
          {headerLines.map((line, idx) => (
            <Text key={idx} style={styles.metaText}>
              {line}
            </Text>
          ))}
        </View>
      )}

      <Text style={[styles.subTitle, titleAccent]}>
        FORMATION EN PREMIERS SECOURS CITOYEN
      </Text>

      {/* ── STAGE SECTION ───────────────────────────────────────────────────── */}
      <View style={[styles.section, sectionAccent]}>
        <View style={styles.grayBar}>
          <Text style={[styles.verticalText, titleAccent]}>STAGE</Text>
        </View>
        <View style={styles.contentCol}>
          <View style={[styles.row, { minHeight: 45 }]}>
            <View style={[styles.cell, { flex: 2 }, styles.borderRight]}>
              <Text style={[styles.cellLabel, labelAccent]}>Lieu :</Text>
              <Text style={styles.cellValue}>{session.location}</Text>
            </View>
            <View style={[styles.cell, { flex: 1 }, styles.borderRight]}>
              <Text style={[styles.cellLabel, labelAccent]}>Date :</Text>
              <Text style={styles.cellValue}>{dateStr}</Text>
            </View>
            <View style={[styles.cell, { flex: 2 }]}>
              <Text style={[styles.cellLabel, labelAccent]}>Formateur :</Text>
              <Text style={styles.cellValue}>{formateurName}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── PARTICIPANT SECTION ─────────────────────────────────────────────── */}
      <View style={[styles.section, sectionAccent]}>
        <View style={styles.grayBar}>
          <Text style={[styles.verticalText, titleAccent]}>PARTICIPANT</Text>
        </View>
        <View style={styles.contentCol}>
          {/* Row 1 */}
          <View style={[styles.row, styles.borderBottom]}>
            <View style={[styles.cell, { flex: 1.5 }, styles.borderRight]}>
              <Text style={[styles.cellLabel, labelAccent]}>Nom :</Text>
              <Text style={styles.cellValue}>
                {inscription.trainee?.lastName ?? ""}
              </Text>
            </View>
            <View style={[styles.cell, { flex: 1.5 }, styles.borderRight]}>
              <Text style={[styles.cellLabel, labelAccent]}>Prénom :</Text>
              <Text style={styles.cellValue}>
                {inscription.trainee?.firstName ?? ""}
              </Text>
            </View>
            <View style={[styles.cell, { flex: 2 }]}>
              <Text style={[styles.cellLabel, labelAccent]}>
                Date et lieu de naissance :
              </Text>
              <Text style={styles.cellValue}>{dobStr}</Text>
            </View>
          </View>
          {/* Row 2 */}
          <View style={[styles.row, styles.borderBottom]}>
            <View style={[styles.cell, { flex: 1 }]}>
              <Text style={[styles.cellLabel, labelAccent]}>Adresse :</Text>
              <Text style={styles.cellValue}>
                {inscription.trainee?.address ?? ""}
              </Text>
            </View>
          </View>
          {/* Row 3 */}
          <View style={[styles.row, styles.borderBottom]}>
            <View style={[styles.cell, { flex: 2 }, styles.borderRight]}>
              <Text style={[styles.cellLabel, labelAccent]}>Email :</Text>
              <Text style={styles.cellValue}>
                {inscription.trainee?.email ?? ""}
              </Text>
            </View>
            <View style={[styles.cell, { flex: 1 }]}>
              <Text style={[styles.cellLabel, labelAccent]}>Téléphone :</Text>
              <Text style={styles.cellValue}>
                {inscription.trainee?.phone ?? ""}
              </Text>
            </View>
          </View>
          {/* Row 4 */}
          <View style={[styles.row]}>
            <View style={[styles.cell, { flex: 1 }]}>
              <Text style={[styles.cellLabel, labelAccent]}>
                Autorisation parentale :
              </Text>
              <Text style={styles.cellValue}></Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── EVALUATION SECTION ──────────────────────────────────────────────── */}
      <View style={[styles.row, { paddingRight: 0 }]}>
        <View style={{ width: 25 }} />
        <View style={{ flex: 1 }} />
        <View
          style={{
            width: 35,
            border: "1 solid #000",
            borderBottom: 0,
            borderRight: 0,
            paddingVertical: 4,
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 9, fontWeight: "bold" }}>OUI</Text>
        </View>
        <View
          style={{
            width: 35,
            border: "1 solid #000",
            borderBottom: 0,
            borderRight: 0,
            paddingVertical: 4,
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 9, fontWeight: "bold" }}>NON</Text>
        </View>
        <View
          style={{
            width: 120,
            border: "1 solid #000",
            borderBottom: 0,
            paddingVertical: 4,
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 9, fontWeight: "bold" }}>Observations</Text>
        </View>
      </View>

      <View style={[styles.section, { marginBottom: 0 }, sectionAccent]}>
        <View style={styles.grayBar}>
          <Text style={[styles.verticalText, titleAccent]}>
            EVALUATION DU PARTICIPANT
          </Text>
        </View>
        <View style={[styles.contentCol, { flexDirection: "row" }]}>
          {/* Left (Questions + Boxes) */}
          <View style={{ flex: 1, flexDirection: "column" }}>
            {/* Row 1 */}
            <View style={[styles.row, styles.borderBottom, { minHeight: 45 }]}>
              <View style={{ flex: 1, padding: 6, justifyContent: "center" }}>
                <Text style={styles.evalText}>
                  Le participant a participé à toutes les phases de la formation
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.attendedAllPhases === true ? "X" : ""}
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.attendedAllPhases === false ? "X" : ""}
                </Text>
              </View>
            </View>
            {/* Row 2 */}
            <View style={[styles.row, styles.borderBottom, { minHeight: 45 }]}>
              <View style={{ flex: 1, padding: 6, justifyContent: "center" }}>
                <Text style={styles.evalText}>
                  Le participant a réalisé tous les gestes de premiers secours
                  au cours des ateliers d'apprentissage pratique
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.performedAllWorkshops === true ? "X" : ""}
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.performedAllWorkshops === false ? "X" : ""}
                </Text>
              </View>
            </View>
            {/* Row 3 */}
            <View style={[styles.row, styles.borderBottom, { minHeight: 45 }]}>
              <View style={{ flex: 1, padding: 6, justifyContent: "center" }}>
                <Text style={styles.evalText}>
                  Le participant a participé au moins une fois, comme sauveteur,
                  à une activité d'application (mise en situation)
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.participatedInScenario === true ? "X" : ""}
                </Text>
              </View>
              <View style={styles.evalBox}>
                <Text style={{ fontSize: 10, fontWeight: "bold" }}>
                  {pscFise?.participatedInScenario === false ? "X" : ""}
                </Text>
              </View>
            </View>
            {/* Row 4 */}
            <View style={[styles.row, styles.borderBottom, { minHeight: 45 }]}>
              <View
                style={{
                  width: "45%",
                  padding: 6,
                  justifyContent: "center",
                  borderRight: "1 solid #000",
                }}
              >
                <Text style={styles.evalText}>Thème de mise en situation</Text>
              </View>
              <View style={{ flex: 1, padding: 6, justifyContent: "center" }}>
                <Text style={styles.evalText}>
                  {pscFise?.scenarioTheme ?? ""}
                </Text>
              </View>
            </View>
            {/* Row 5 */}
            <View style={[styles.row, { minHeight: 45 }]}>
              <View style={{ flex: 1, padding: 6, justifyContent: "center" }}>
                <Text style={[styles.evalText, { marginBottom: 2 }]}>
                  Certificat de compétences délivré
                </Text>
                <Text style={styles.evalText}>(si 3 cases oui cochées)</Text>
              </View>
              <View
                style={[
                  styles.evalBox,
                  pscFise?.certificateDelivered === true
                    ? { backgroundColor: "#e2e8f0" }
                    : {},
                ]}
              >
                <Text style={{ fontSize: 9, fontWeight: "bold" }}>
                  {pscFise?.certificateDelivered === true ? "[X] OUI" : "OUI"}
                </Text>
              </View>
              <View
                style={[
                  styles.evalBox,
                  pscFise?.certificateDelivered === false
                    ? { backgroundColor: "#e2e8f0" }
                    : {},
                ]}
              >
                <Text style={{ fontSize: 9, fontWeight: "bold" }}>
                  {pscFise?.certificateDelivered === false ? "[X] NON" : "NON"}
                </Text>
              </View>
            </View>
          </View>

          {/* Right (Observations) */}
          <View style={{ width: 120, borderLeft: "1 solid #000", padding: 6 }}>
            {pscFise?.observations ? (
              <Text style={{ fontSize: 8.5, lineHeight: 1.3 }}>
                {pscFise.observations}
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      {/* ── SIGNATURE ────────────────────────────────────────────────────────── */}
      <View style={{ marginTop: 20, paddingLeft: 10 }}>
        <Text style={[{ fontSize: 10, fontWeight: "bold" }, labelAccent]}>
          SIGNATURE ET NOM DU FORMATEUR
        </Text>
      </View>
    </>
  );

  if (templateConfig) {
    return (
      <SharedChromePage
        size="A4"
        basePaddingTop={30}
        basePaddingBottom={30}
        basePaddingHorizontal={30}
        templateConfig={templateConfig}
        logoBase64={organismeLogoBase64}
        templateAssets={templateAssets}
        templateVariables={templateVariables}
      >
        {body}
      </SharedChromePage>
    );
  }

  return (
    <Page size="A4" style={styles.page}>
      {body}
    </Page>
  );
};

// ──────────────────────────────────────────────────────────────────────────
// PDF DOCUMENTS FOR EXPORT
// ──────────────────────────────────────────────────────────────────────────

/**
 * FISE pages for one participant, in the format matching the session type
 */
const FiseContent: React.FC<FisePageProps> = ({
  equipePedagogique,
  responsablePedagogique,
  practiceData,
  ...props
}) => {
  const level = props.session.type;
  const traineeEvals = practiceData
    ? practiceData.evaluations.filter(
        (ev) => ev.inscriptionId === props.inscription.id
      )
    : [];
  const followUp = practiceData
    ? (practiceData.followUps.find(
        (f) => f.inscriptionId === props.inscription.id
      ) ?? null)
    : null;

  if (level === "PSE1" || level === "PSE2") {
    const equipe = equipePedagogique?.length
      ? equipePedagogique
      : [formatFormateurName(props.formateur)].filter(Boolean);
    const pseFise = practiceData
      ? resolvePseFiseData({
          level,
          evaluations: traineeEvals,
          followUp,
        })
      : undefined;
    return (
      <FisePsePages
        level={level}
        session={props.session}
        inscription={props.inscription}
        equipePedagogique={equipe}
        responsablePedagogique={responsablePedagogique}
        pseFise={pseFise}
        organismeLogoBase64={props.organismeLogoBase64}
        templateConfig={props.templateConfig}
        grilleTemplateConfig={props.grilleTemplateConfig}
        templateAssets={props.templateAssets}
        templateVariables={props.templateVariables}
      />
    );
  }

  const pscFise = practiceData
    ? resolvePscFiseData({
        emargements: props.inscription.emargements,
        slotIds: props.session.slots.map((s) => s.id),
        attestationResult: props.inscription.attestationResult,
        evaluations: traineeEvals,
        scenariosById: new Map(practiceData.scenarios.map((s) => [s.id, s])),
        followUp,
      })
    : undefined;

  return <FisePage {...props} pscFise={pscFise} />;
};

/**
 * Single FISE PDF Document
 */
const SingleFiseDocument: React.FC<FisePageProps> = (props) => (
  <Document>
    <FiseContent {...props} />
  </Document>
);

/**
 * Multiple FISE PDFs in one document (one per page)
 */
interface MultipleFiseDocumentProps {
  session: {
    title: string;
    type?: string;
    location: string;
    startDate: Date | null;
    slots: Slot[];
  };
  inscriptions: Inscription[];
  formateur: {
    lastName: string | null;
    firstName: string | null;
  };
  /** Noms des formateurs affectés (FISE PSE : équipe pédagogique) */
  equipePedagogique?: string[];
  /** Nom du responsable pédagogique (FISE PSE) */
  responsablePedagogique?: string;
  organismeLogoBase64?: string | null;
  /** En-tête saisi par l'organisme, cf. documentHeaderLines() */
  headerLines?: string[];
  practiceData?: SessionPracticeData;
  templateConfig?: ResolvedChromeConfig;
  grilleTemplateConfig?: ResolvedChromeConfig;
  templateAssets?: Record<string, string>;
  templateVariables?: TemplateVariableValues;
}

export const MultipleFiseDocument: React.FC<MultipleFiseDocumentProps> = ({
  session,
  inscriptions,
  formateur,
  equipePedagogique,
  responsablePedagogique,
  organismeLogoBase64,
  headerLines,
  practiceData,
  templateConfig,
  grilleTemplateConfig,
  templateAssets,
  templateVariables,
}) => (
  <Document>
    {inscriptions.map((inscription, index) => (
      <FiseContent
        key={index}
        session={session}
        inscription={inscription}
        formateur={formateur}
        equipePedagogique={equipePedagogique}
        responsablePedagogique={responsablePedagogique}
        organismeLogoBase64={organismeLogoBase64}
        headerLines={headerLines}
        practiceData={practiceData}
        templateConfig={templateConfig}
        grilleTemplateConfig={grilleTemplateConfig}
        templateAssets={templateAssets}
        templateVariables={templateVariables}
      />
    ))}
  </Document>
);

// ──────────────────────────────────────────────────────────────────────────
// EXPORT FUNCTIONS (generated on demand)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Download a single FISE PDF
 */
export function downloadFisePDF(props: FisePageProps) {
  return downloadPdfDocument(
    <SingleFiseDocument {...props} />,
    `FISE_${props.inscription.trainee?.lastName}_${props.inscription.trainee?.firstName}.pdf`
  );
}

/**
 * Download every FISE of the session in one file
 */
export function downloadAllFisePDF(props: MultipleFiseDocumentProps) {
  return downloadPdfDocument(
    <MultipleFiseDocument {...props} />,
    `FISE_${props.session.title.replace(/\s+/g, "_")}.pdf`
  );
}

// ──────────────────────────────────────────────────────────────────────────
// ALTERNATIVE: Direct generation functions (if you prefer programmatic export)
// ──────────────────────────────────────────────────────────────────────────

export async function generateFisePDFBuffer(
  session: {
    title: string;
    type?: string;
    location: string;
    startDate: Date | null;
    slots: Slot[];
  },
  inscription: Inscription,
  formateur: { lastName: string | null; firstName: string | null },
  organismeLogoBase64?: string | null,
  options?: TemplateRenderOptions & {
    headerLines?: string[];
    grilleTemplateConfig?: ResolvedChromeConfig;
    practiceData?: SessionPracticeData;
  }
): Promise<Buffer> {
  const doc = (
    <SingleFiseDocument
      session={session}
      inscription={inscription}
      formateur={formateur}
      organismeLogoBase64={organismeLogoBase64}
      headerLines={options?.headerLines}
      practiceData={options?.practiceData}
      templateConfig={options?.templateConfig}
      grilleTemplateConfig={options?.grilleTemplateConfig}
      templateAssets={options?.templateAssets}
      templateVariables={options?.templateVariables}
    />
  );
  return await renderToBuffer(doc);
}

export async function generateAllFisePDFBuffer(
  session: {
    title: string;
    type?: string;
    location: string;
    startDate: Date | null;
    slots: Slot[];
  },
  inscriptions: Inscription[],
  formateur: { lastName: string | null; firstName: string | null },
  organismeLogoBase64?: string | null,
  options?: TemplateRenderOptions & {
    headerLines?: string[];
    practiceData?: SessionPracticeData;
  }
): Promise<Buffer> {
  const doc = (
    <MultipleFiseDocument
      session={session}
      inscriptions={inscriptions}
      formateur={formateur}
      organismeLogoBase64={organismeLogoBase64}
      headerLines={options?.headerLines}
      practiceData={options?.practiceData}
      templateConfig={options?.templateConfig}
      templateAssets={options?.templateAssets}
      templateVariables={options?.templateVariables}
    />
  );
  return await renderToBuffer(doc);
}
