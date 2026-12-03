import React from "react";
import {
  Document,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import dayjs from "dayjs";
import {
  SharedChromePage,
  type TemplateRenderOptions,
} from "@/lib/document-builder/pdf/SharedChromePage";
import { resolvePdfFont } from "@/lib/document-builder/pdf/pdf-styles";
import { EMARGEMENT_STATUS, type Inscription, type Slot } from "../types";
import { downloadPdfDocument } from "./pdf-download";

export type EmargementSession = {
  title: string;
  location?: string | null;
  type?: string;
};

export interface EmargementDocumentProps extends TemplateRenderOptions {
  session: EmargementSession;
  slots: Slot[];
  inscriptions: Inscription[];
  organismeLogoBase64?: string | null;
}

const styles = StyleSheet.create({
  headerBox: {
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#000000",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "bold",
    textAlign: "center",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
    fontSize: 10,
  },
  infoItem: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  infoLabel: {
    fontWeight: "bold",
  },
  table: {
    borderWidth: 0.75,
    borderStyle: "solid",
    borderColor: "#cbd5e1",
  },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#2980b9",
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 0.5,
    borderTopStyle: "solid",
    borderTopColor: "#cbd5e1",
    minHeight: 22,
  },
  tableRowAlt: {
    backgroundColor: "#f5f7fa",
  },
  traineeHeaderCell: {
    width: "21%",
    paddingVertical: 6,
    paddingHorizontal: 6,
    justifyContent: "center",
    borderRightWidth: 0.5,
    borderRightStyle: "solid",
    borderRightColor: "#ffffff",
  },
  slotHeaderCell: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 2,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 0.5,
    borderRightStyle: "solid",
    borderRightColor: "#ffffff",
  },
  slotHeaderCellLast: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  headerCellText: {
    color: "#ffffff",
    fontWeight: "bold",
    textAlign: "center",
    lineHeight: 1.25,
  },
  traineeHeaderText: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 8.5,
    textAlign: "left",
  },
  traineeCell: {
    width: "21%",
    paddingVertical: 5,
    paddingHorizontal: 6,
    justifyContent: "center",
    borderRightWidth: 0.5,
    borderRightStyle: "solid",
    borderRightColor: "#cbd5e1",
  },
  traineeNameText: {
    fontSize: 9,
    fontWeight: "bold",
  },
  slotCell: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 2,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 0.5,
    borderRightStyle: "solid",
    borderRightColor: "#cbd5e1",
  },
  slotCellLast: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  statusPresent: {
    color: "#16a34a",
    fontWeight: "bold",
    textAlign: "center",
  },
  statusAbsent: {
    color: "#dc2626",
    fontWeight: "bold",
    textAlign: "center",
  },
  statusEmpty: {
    textAlign: "center",
  },
});

export const EmargementDocument: React.FC<EmargementDocumentProps> = ({
  session,
  slots,
  inscriptions,
  organismeLogoBase64,
  templateConfig,
  templateAssets,
  templateVariables,
}) => {
  const theme = templateConfig?.theme;
  const headerFill = theme?.primaryColor ?? "#2980b9";
  const accentColor = theme?.primaryColor ?? "#000000";
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : undefined;
  const boldStyle = boldFont
    ? { fontFamily: boldFont, fontWeight: "normal" as const }
    : {};

  // Adapte la taille de police pour conserver la lisibilité jusqu'à 12+ créneaux en paysage
  const slotHeaderFontSize = slots.length > 9 ? 6.5 : 7.5;
  const cellFontSize = slots.length > 9 ? 7.5 : 8.5;

  return (
    <Document>
      <SharedChromePage
        size="A4"
        orientation="landscape"
        basePaddingTop={26}
        basePaddingBottom={22}
        basePaddingHorizontal={28}
        templateConfig={templateConfig}
        logoBase64={organismeLogoBase64}
        templateAssets={templateAssets}
        templateVariables={templateVariables}
      >
        <View
          style={[styles.headerBox, theme ? { borderColor: accentColor } : {}]}
        >
          <Text
            style={[
              styles.headerTitle,
              boldStyle,
              theme ? { color: accentColor } : {},
            ]}
          >
            FEUILLE D&apos;ÉMARGEMENT
          </Text>
        </View>

        <View style={styles.infoRow}>
          <View style={[styles.infoItem, { flex: 2 }]}>
            <Text style={[styles.infoLabel, boldStyle]}>Formation : </Text>
            <Text>{session.title}</Text>
          </View>
          <View style={[styles.infoItem, { flex: 1.5 }]}>
            <Text style={[styles.infoLabel, boldStyle]}>Lieu : </Text>
            <Text>{session.location || "Non spécifié"}</Text>
          </View>
          <View style={[styles.infoItem, { flex: 0.8 }]}>
            <Text style={[styles.infoLabel, boldStyle]}>Type : </Text>
            <Text>{session.type || ""}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View
            fixed
            style={[styles.tableHeaderRow, { backgroundColor: headerFill }]}
          >
            <View style={styles.traineeHeaderCell}>
              <Text style={[styles.traineeHeaderText, boldStyle]}>
                Stagiaire
              </Text>
            </View>
            {slots.map((slot, index) => {
              const isLast = index === slots.length - 1;
              const dateLabel = dayjs(slot.date)
                .startOf("day")
                .format("DD/MM/YYYY");
              const timeLabel = `${slot.startTime}-${slot.endTime}`;
              return (
                <View
                  key={slot.id}
                  style={
                    isLast ? styles.slotHeaderCellLast : styles.slotHeaderCell
                  }
                >
                  <Text
                    style={[
                      styles.headerCellText,
                      boldStyle,
                      { fontSize: slotHeaderFontSize },
                    ]}
                  >
                    {`${dateLabel}\n${timeLabel}`}
                  </Text>
                </View>
              );
            })}
          </View>

          {inscriptions.map((inscription, rowIndex) => {
            const traineeName =
              `${inscription.trainee?.lastName ?? ""} ${inscription.trainee?.firstName ?? ""}`.trim();
            return (
              <View
                key={inscription.id}
                wrap={false}
                style={[
                  styles.tableRow,
                  rowIndex % 2 === 1 ? styles.tableRowAlt : {},
                ]}
              >
                <View style={styles.traineeCell}>
                  <Text style={[styles.traineeNameText, boldStyle]}>
                    {traineeName}
                  </Text>
                </View>
                {slots.map((slot, colIndex) => {
                  const isLast = colIndex === slots.length - 1;
                  const emargement = inscription.emargements?.find(
                    (e) => e.slotId === slot.id
                  );
                  const isPresent =
                    emargement?.status === EMARGEMENT_STATUS.VALIDE;
                  const isAbsent =
                    emargement?.status === EMARGEMENT_STATUS.ABSENT;
                  return (
                    <View
                      key={slot.id}
                      style={isLast ? styles.slotCellLast : styles.slotCell}
                    >
                      <Text
                        style={[
                          isPresent
                            ? styles.statusPresent
                            : isAbsent
                              ? styles.statusAbsent
                              : styles.statusEmpty,
                          isPresent || isAbsent ? boldStyle : {},
                          { fontSize: cellFontSize },
                        ]}
                      >
                        {isPresent ? "Présent" : isAbsent ? "Absent" : ""}
                      </Text>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      </SharedChromePage>
    </Document>
  );
};

export function generateEmargementPDF(
  session: EmargementSession,
  slots: Slot[],
  inscriptions: Inscription[],
  options?: TemplateRenderOptions & { organismeLogoBase64?: string | null }
) {
  return downloadPdfDocument(
    <EmargementDocument
      session={session}
      slots={slots}
      inscriptions={inscriptions}
      organismeLogoBase64={options?.organismeLogoBase64}
      templateConfig={options?.templateConfig}
      templateAssets={options?.templateAssets}
      templateVariables={options?.templateVariables}
    />,
    `Emargement_${session.title.replace(/\s+/g, "_")}.pdf`
  );
}

export async function renderEmargementPDFBuffer(
  props: EmargementDocumentProps
): Promise<Buffer> {
  return renderToBuffer(<EmargementDocument {...props} />);
}
