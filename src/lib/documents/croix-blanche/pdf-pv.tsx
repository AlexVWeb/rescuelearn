import React from "react";
import { Document, View, Text, StyleSheet } from "@react-pdf/renderer";
import dayjs from "dayjs";
import type {
  ResolvedChromeConfig,
  TemplateVariableValues,
} from "@/lib/document-builder";
import { SharedChromePage } from "@/lib/document-builder/pdf/SharedChromePage";
import { resolvePdfFont } from "@/lib/document-builder/pdf/pdf-styles";
import type { Slot, Inscription } from "@/app/admin/training/types";
import { downloadPdfDocument } from "@/app/admin/training/lib/pdf-download";

// ──────────────────────────────────────────────────────────────────────────
// STYLES
// ──────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontFamily: "Helvetica",
  },
  mainTitle: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 20,
  },
  subTitle: {
    fontSize: 10,
    marginBottom: 5,
    marginLeft: 60,
  },
  table: {
    width: "auto",
    borderStyle: "solid",
    borderWidth: 1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    marginTop: 20,
    marginBottom: 20,
  },
  tableRow: {
    margin: "auto",
    flexDirection: "row",
  },
  tableHeader: {
    backgroundColor: "#f0f0f0",
  },
  tableCol: {
    borderStyle: "solid",
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  tableCellHeader: {
    margin: 5,
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
  },
  tableCell: {
    margin: 5,
    fontSize: 9,
    textAlign: "center",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  metaText: {
    fontSize: 10,
  },
  legendText: {
    fontSize: 10,
    marginBottom: 30,
  },
  signatureText: {
    fontSize: 10,
    fontWeight: "bold",
    fontStyle: "italic",
    textDecoration: "underline",
    marginBottom: 20,
  },
  footerText: {
    fontSize: 10,
    marginBottom: 10,
  },
  summaryTable: {
    width: 250,
    borderStyle: "solid",
    borderWidth: 1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    alignSelf: "center",
    marginTop: 30,
  },
  summaryRow: {
    flexDirection: "row",
  },
  summaryColLabel: {
    width: "70%",
    borderStyle: "solid",
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 5,
  },
  summaryColValue: {
    width: "30%",
    borderStyle: "solid",
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 5,
  },
  summaryLabelText: {
    fontSize: 10,
    fontWeight: "bold",
    textAlign: "center",
  },
  summaryValueText: {
    fontSize: 10,
    textAlign: "center",
  },
});

// ──────────────────────────────────────────────────────────────────────────
// COMPONENT
// ──────────────────────────────────────────────────────────────────────────

export interface PvPageProps {
  session: {
    title: string;
    location: string;
    startDate: Date | null;
    endDate?: Date | null;
    slots: Slot[];
  };
  inscriptions: Inscription[];
  formateur: {
    lastName: string | null;
    firstName: string | null;
  };
  /** Cf. documentHeaderLines() */
  headerLines: string[];
  templateConfig?: ResolvedChromeConfig;
  templateAssets?: Record<string, string>;
  templateVariables?: TemplateVariableValues;
  organismeLogoBase64?: string | null;
}

const PV_COLUMNS = [
  { label: "Civilité\nM/Mme", width: "10%" },
  { label: "Nom", width: "20%" },
  { label: "Prénom", width: "20%" },
  { label: "Date et lieu de naissance", width: "20%" },
  { label: "Evaluation (*)", width: "15%" },
  { label: "N°\ndu diplôme", width: "15%" },
] as const;

const PvPage: React.FC<PvPageProps> = ({
  session,
  inscriptions,
  headerLines,
  templateConfig,
  templateAssets,
  templateVariables,
  organismeLogoBase64,
}) => {
  const startDateStr = session.startDate
    ? dayjs(session.startDate).format("DD/MM/YYYY")
    : "_______________";
  const endDateStr = session.endDate
    ? dayjs(session.endDate).format("DD/MM/YYYY")
    : "_______________";

  const total = inscriptions.length;
  const valides = inscriptions.filter(
    (i) => i.attestationResult === "acquis"
  ).length;
  const nonValides = inscriptions.filter(
    (i) => i.attestationResult === "non_acquis"
  ).length;
  const formationContinue = 0;

  const theme = templateConfig?.theme;
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : undefined;
  const boldItalicFont = theme
    ? resolvePdfFont(theme.fontFamily, "bold", true)
    : undefined;
  const showLegacyHeader = !templateConfig;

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
      <Text
        style={[
          styles.mainTitle,
          theme
            ? {
                color: theme.primaryColor,
                fontFamily: boldFont,
                fontWeight: "normal",
              }
            : {},
        ]}
      >
        PROCES VERBAL DE LA FORMATION
      </Text>

      {showLegacyHeader &&
        headerLines.map((line, idx) => (
          <Text key={idx} style={styles.subTitle}>
            {line}
          </Text>
        ))}

      <View
        style={[
          styles.table,
          theme ? { borderColor: theme.secondaryColor } : {},
        ]}
      >
        <View style={[styles.tableRow, styles.tableHeader]} wrap={false}>
          {PV_COLUMNS.map((col, idx) => (
            <View key={idx} style={[styles.tableCol, { width: col.width }]}>
              <Text
                style={[
                  styles.tableCellHeader,
                  boldFont
                    ? { fontFamily: boldFont, fontWeight: "normal" }
                    : {},
                ]}
              >
                {col.label}
              </Text>
            </View>
          ))}
        </View>

        {inscriptions.map((inscription, idx) => {
          let dobStr = inscription.trainee?.dateOfBirth
            ? dayjs(inscription.trainee.dateOfBirth).format("DD/MM/YYYY")
            : "";
          if (dobStr && inscription.trainee?.birthPlace) {
            dobStr += ` à ${inscription.trainee.birthPlace}`;
          }

          let evalStr = "";
          if (inscription.attestationResult === "acquis") evalStr = "A";
          else if (inscription.attestationResult === "non_acquis")
            evalStr = "I";

          const cells = [
            inscription.trainee?.civility || "",
            inscription.trainee?.lastName || "",
            inscription.trainee?.firstName || "",
            dobStr,
            evalStr,
            "",
          ];

          return (
            <View style={styles.tableRow} key={idx} wrap={false}>
              {PV_COLUMNS.map((col, ci) => (
                <View key={ci} style={[styles.tableCol, { width: col.width }]}>
                  <Text style={styles.tableCell}>{cells[ci]}</Text>
                </View>
              ))}
            </View>
          );
        })}

        {Array.from({ length: Math.max(0, 10 - inscriptions.length) }).map(
          (_, idx) => (
            <View style={styles.tableRow} key={`empty-${idx}`} wrap={false}>
              {PV_COLUMNS.map((col, ci) => (
                <View
                  key={ci}
                  style={[styles.tableCol, { width: col.width, height: 20 }]}
                >
                  <Text style={styles.tableCell}></Text>
                </View>
              ))}
            </View>
          )
        )}
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Session du {startDateStr} au {endDateStr}
        </Text>
        <Text style={styles.metaText}>
          lieu : {session.location || "__________________"}
        </Text>
      </View>

      <Text style={styles.legendText}>
        * Préciser : Apte : A - Inapte : I - R : révision
      </Text>

      <Text
        style={[
          styles.signatureText,
          boldItalicFont
            ? {
                fontFamily: boldItalicFont,
                fontWeight: "normal",
                fontStyle: "normal",
              }
            : {},
        ]}
      >
        Nom et signature du ou des formateur(s)
      </Text>

      <Text style={styles.footerText}>
        PV transmis le : ________________________
      </Text>
      <Text style={styles.footerText}>
        Certificats reçu le : ________________________
      </Text>

      <View style={styles.summaryTable} wrap={false}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryColLabel}>
            <Text
              style={[
                styles.summaryLabelText,
                boldFont ? { fontFamily: boldFont, fontWeight: "normal" } : {},
              ]}
            >
              Nombre de participants
            </Text>
          </View>
          <View style={styles.summaryColValue}>
            <Text style={styles.summaryValueText}>{total}</Text>
          </View>
        </View>
        {[
          { label: "Validé", value: valides },
          { label: "Non validé", value: nonValides },
          { label: "Formation continue", value: formationContinue },
        ].map((item) => (
          <View style={styles.summaryRow} key={item.label}>
            <View style={styles.summaryColLabel}>
              <Text
                style={[
                  styles.summaryLabelText,
                  { fontWeight: "normal", textAlign: "left" },
                  theme ? { fontFamily: resolvePdfFont(theme.fontFamily) } : {},
                ]}
              >
                {item.label}
              </Text>
            </View>
            <View style={styles.summaryColValue}>
              <Text style={styles.summaryValueText}>{item.value}</Text>
            </View>
          </View>
        ))}
      </View>
    </SharedChromePage>
  );
};

export const PvDocument: React.FC<PvPageProps> = (props) => (
  <Document>
    <PvPage {...props} />
  </Document>
);

export function downloadPvPDF(props: PvPageProps) {
  return downloadPdfDocument(
    <PvDocument {...props} />,
    `PV_${props.session.title.replace(/\s+/g, "_")}.pdf`
  );
}
