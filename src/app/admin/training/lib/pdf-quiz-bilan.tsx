import React from "react";
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { downloadPdfDocument } from "./pdf-download";
import {
  buildQuizBilanFileName,
  buildQuizBilanViewModel,
  type QuizBilanModelInput,
} from "./pdf-quiz-bilan.model";

export interface QuizBilanPdfProps extends Omit<QuizBilanModelInput, "now"> {
  headerLines?: string[];
  organismeLogoBase64?: string | null;
}

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#0f172a",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 10,
    marginBottom: 14,
  },
  logo: {
    width: 110,
    height: 36,
    objectFit: "contain",
  },
  headerMeta: {
    alignItems: "flex-end",
  },
  orgLine: {
    fontSize: 9,
    color: "#334155",
  },
  title: {
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 10,
    color: "#475569",
    marginBottom: 14,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 8,
    backgroundColor: "#f8fafc",
  },
  kpiLabel: {
    fontSize: 8,
    color: "#64748b",
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 13,
    fontWeight: "bold",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 6,
  },
  table: {
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#1e293b",
    color: "#ffffff",
    fontWeight: "bold",
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  cellName: {
    width: "26%",
    padding: 5,
  },
  cellQuiz: {
    flex: 1,
    padding: 5,
    textAlign: "center",
  },
  cellDelta: {
    width: "14%",
    padding: 5,
    textAlign: "center",
    fontWeight: "bold",
  },
  topicRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 4,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

/** Template PDF purement déclaratif (toute la logique est dans pdf-quiz-bilan.model.ts). */
export function QuizBilanDocument({
  session,
  inscriptions,
  quizData,
  headerLines = [],
  organismeLogoBase64,
  formateurName,
}: QuizBilanPdfProps) {
  const vm = buildQuizBilanViewModel({
    session,
    inscriptions,
    quizData,
    formateurName,
  });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {organismeLogoBase64 ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={organismeLogoBase64} style={styles.logo} />
            ) : (
              <Text style={{ fontWeight: "bold", fontSize: 11 }}>
                {headerLines[0] ?? "Organisme de formation"}
              </Text>
            )}
          </View>
          <View style={styles.headerMeta}>
            {headerLines.map((line, i) => (
              <Text key={i} style={styles.orgLine}>
                {line}
              </Text>
            ))}
          </View>
        </View>

        <Text style={styles.title}>{vm.title}</Text>
        <Text style={styles.subtitle}>{vm.subtitle}</Text>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Quiz réalisés</Text>
            <Text style={styles.kpiValue}>{vm.kpis.finishedCount}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Positionnement initial</Text>
            <Text style={styles.kpiValue}>{vm.kpis.positioningAverage}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Révision / Bilan</Text>
            <Text style={styles.kpiValue}>{vm.kpis.revisionAverage}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Progression moyenne</Text>
            <Text style={styles.kpiValue}>{vm.kpis.progressionAverage}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>
          Résultats nominatifs par stagiaire ({vm.rows.length})
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.cellName}>Stagiaire</Text>
            {vm.columns.map((col) => (
              <Text key={col.id} style={styles.cellQuiz}>
                {col.headerLabel}
              </Text>
            ))}
            <Text style={styles.cellDelta}>Progression</Text>
          </View>

          {vm.rows.map((row, idx) => (
            <View
              key={row.inscriptionId}
              style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
            >
              <Text style={styles.cellName}>{row.traineeName}</Text>
              {row.cells.map((cell, cIdx) => (
                <Text key={vm.columns[cIdx].id} style={styles.cellQuiz}>
                  {cell}
                </Text>
              ))}
              <Text style={styles.cellDelta}>{row.progressionLabel}</Text>
            </View>
          ))}
        </View>

        {vm.topics.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.sectionTitle}>
              Synthèse par thématique du référentiel
            </Text>
            {vm.topics.map((topic) => (
              <View key={topic.topicId} style={styles.topicRow}>
                <Text>
                  {topic.chapter} — {topic.title}
                </Text>
                <Text style={{ fontWeight: "bold" }}>
                  {topic.accuracyPercent}% ({topic.correctCount}/
                  {topic.totalAnswers})
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>
            Document de traçabilité pédagogique — généré le{" "}
            {vm.generatedAtLabel}
          </Text>
          <Text>RescueLearn</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderQuizBilanPdfBuffer(props: QuizBilanPdfProps) {
  return renderToBuffer(<QuizBilanDocument {...props} />);
}

export async function downloadQuizBilanPDF(props: QuizBilanPdfProps) {
  await downloadPdfDocument(
    <QuizBilanDocument {...props} />,
    buildQuizBilanFileName(props.session.title)
  );
}
