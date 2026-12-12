import React from "react";
import { Document, Text, View, renderToBuffer } from "@react-pdf/renderer";
import dayjs from "dayjs";
import {
  SharedChromePage,
  type TemplateRenderOptions,
} from "@/lib/document-builder/pdf/SharedChromePage";
import { resolvePdfFont } from "@/lib/document-builder/pdf/pdf-styles";
import {
  EMARGEMENT_STATUS,
  type EmargementStatus,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "../types";
import {
  buildFormateurEmargementRows,
  formatFormateurName,
  getFormateurEmargementStatus,
} from "./formateurs";
import { downloadPdfDocument } from "./pdf-download";
import { emargementPdfStyles as styles } from "./pdf-emargement-styles";

export type EmargementSession = {
  title: string;
  location?: string | null;
  type?: string;
};

export interface EmargementDocumentProps extends TemplateRenderOptions {
  session: EmargementSession;
  slots: Slot[];
  inscriptions: Inscription[];
  formateurs?: SessionFormateurUser[];
  organismeLogoBase64?: string | null;
}

export const EmargementDocument: React.FC<EmargementDocumentProps> = ({
  session,
  slots,
  inscriptions,
  formateurs,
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
  const formateurRows = buildFormateurEmargementRows(formateurs ?? [], slots);

  const renderStatusCell = (
    slot: Slot,
    colIndex: number,
    status: EmargementStatus | undefined
  ) => {
    const isLast = colIndex === slots.length - 1;
    const isPresent = status === EMARGEMENT_STATUS.VALIDE;
    const isAbsent = status === EMARGEMENT_STATUS.ABSENT;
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
  };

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
                  const emargement = inscription.emargements?.find(
                    (e) => e.slotId === slot.id
                  );
                  return renderStatusCell(slot, colIndex, emargement?.status);
                })}
              </View>
            );
          })}

          {formateurRows.length > 0 && (
            <>
              <View wrap={false} style={styles.sectionRow}>
                <Text style={[styles.sectionRowText, boldStyle]}>
                  Formateurs
                </Text>
              </View>
              {formateurRows.map(({ user }, rowIndex) => {
                const name = formatFormateurName(user) || user.email;
                return (
                  <View
                    key={user.id}
                    wrap={false}
                    style={[
                      styles.tableRow,
                      rowIndex % 2 === 1 ? styles.tableRowAlt : {},
                    ]}
                  >
                    <View style={styles.traineeCell}>
                      <Text style={[styles.traineeNameText, boldStyle]}>
                        {name}
                      </Text>
                    </View>
                    {slots.map((slot, colIndex) =>
                      renderStatusCell(
                        slot,
                        colIndex,
                        getFormateurEmargementStatus(slot, user.id)
                      )
                    )}
                  </View>
                );
              })}
            </>
          )}
        </View>
      </SharedChromePage>
    </Document>
  );
};

export function generateEmargementPDF(
  session: EmargementSession,
  slots: Slot[],
  inscriptions: Inscription[],
  options?: TemplateRenderOptions & {
    organismeLogoBase64?: string | null;
    formateurs?: SessionFormateurUser[];
  }
) {
  return downloadPdfDocument(
    <EmargementDocument
      session={session}
      slots={slots}
      inscriptions={inscriptions}
      formateurs={options?.formateurs}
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
