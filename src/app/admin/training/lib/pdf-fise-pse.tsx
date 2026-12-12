import React from "react";
import { View, Text, StyleSheet } from "@react-pdf/renderer";
import dayjs from "dayjs";
import {
  A4_PORTRAIT,
  mmToPt,
  type DocumentTheme,
} from "@/lib/document-builder";
import { SharedChromePage } from "@/lib/document-builder/pdf/SharedChromePage";
import {
  computeChromePagePadding,
  resolvePdfFont,
} from "@/lib/document-builder/pdf/pdf-styles";
import { Slot, Inscription } from "../types";
import {
  PSE1_LEFT_GROUPS,
  PSE1_RIGHT_SECTIONS,
  PSE2_SECTIONS,
  type PseLevel,
  type PseTechniqueSection,
} from "@/lib/training/practice-grids";
import type { ResolvedPseFiseData } from "@/lib/training/practice-schemas";

export type { PseLevel };

const LEVEL_LABELS: Record<PseLevel, string> = {
  PSE1: "PREMIERS SECOURS EN EQUIPE DE NIVEAU 1",
  PSE2: "PREMIERS SECOURS EN EQUIPE DE NIVEAU 2",
};

// ──────────────────────────────────────────────────────────────────────────
// STYLES
// ──────────────────────────────────────────────────────────────────────────

const BOLD = "Helvetica-Bold";
const ITALIC = "Helvetica-Oblique";

const styles = StyleSheet.create({
  page: {
    paddingVertical: 30,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
  },
  title: {
    fontSize: 14,
    fontFamily: BOLD,
    textAlign: "center",
    marginTop: 40,
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 11,
    textAlign: "center",
    marginBottom: 24,
  },
  table: {
    border: "1 solid #000",
    marginBottom: 18,
  },
  row: {
    flexDirection: "row",
  },
  borderTop: {
    borderTop: "1 solid #000",
  },
  borderRight: {
    borderRight: "1 solid #000",
  },
  infoCell: {
    padding: 5,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  label: {
    fontSize: 10,
    fontFamily: BOLD,
    marginRight: 4,
  },
  value: {
    fontSize: 10,
  },
  // ── Pages d'évaluation ──
  evalPage: {
    paddingVertical: 24,
    paddingHorizontal: 24,
    fontFamily: "Helvetica",
  },
  identityBar: {
    flexDirection: "row",
    border: "1 solid #000",
    paddingVertical: 3,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  identityText: {
    fontSize: 9,
  },
  barTitle: {
    fontSize: 9,
    fontFamily: BOLD,
    textAlign: "center",
  },
  headerRow: {
    flexDirection: "row",
    borderBottom: "1 solid #000",
  },
  headerLabel: {
    flex: 1,
    fontSize: 8,
    fontFamily: BOLD,
    textAlign: "center",
    paddingVertical: 2,
  },
  headerCheck: {
    fontSize: 8,
    fontFamily: BOLD,
    textAlign: "center",
    paddingVertical: 2,
    borderLeft: "1 solid #000",
  },
  categoryRow: {
    borderBottom: "1 solid #000",
  },
  categoryText: {
    fontSize: 8,
    fontFamily: BOLD,
    textAlign: "center",
    paddingVertical: 2,
  },
  techniqueRow: {
    flexDirection: "row",
    borderBottom: "1 solid #000",
  },
  techniqueLabel: {
    flex: 1,
    paddingHorizontal: 3,
    paddingVertical: 1.5,
    justifyContent: "center",
  },
  techniqueCheck: {
    borderLeft: "1 solid #000",
    justifyContent: "center",
    alignItems: "center",
  },
  techniqueMark: {
    fontSize: 8.5,
    fontFamily: BOLD,
    textAlign: "center",
  },
  footnote: {
    fontSize: 7.5,
    fontFamily: ITALIC,
  },
  pse1Frame: {
    border: "1 solid #000",
    padding: 6,
  },
  pse2Frame: {
    border: "1 solid #000",
    padding: 8,
    minHeight: 560,
  },
  summaryRow: {
    flexDirection: "row",
    border: "1 solid #000",
    backgroundColor: "#dbe5f1",
    marginTop: 8,
    marginHorizontal: 6,
  },
  summaryLabel: {
    flex: 1,
    fontSize: 9,
    fontFamily: BOLD,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  summaryChoice: {
    width: 45,
    fontSize: 9,
    fontFamily: BOLD,
    textAlign: "center",
    paddingVertical: 2,
    borderLeft: "1 solid #000",
  },
  observations: {
    fontSize: 9,
    fontFamily: BOLD,
    marginTop: 4,
  },
  observationsText: {
    fontSize: 8.5,
    marginTop: 2,
    lineHeight: 1.3,
  },
  summaryChoiceSelected: {
    backgroundColor: "#b8d4f4",
  },
});

// ──────────────────────────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────────────────────────

function getTrainingDates(
  startDate: Date | null,
  slots: Slot[]
): { start: string; end: string } {
  const times = slots.map((s) => new Date(s.date).getTime());
  if (times.length === 0) {
    const d = startDate ? dayjs(startDate).format("DD/MM/YYYY") : "";
    return { start: d, end: d };
  }
  return {
    start: dayjs(Math.min(...times)).format("DD/MM/YYYY"),
    end: dayjs(Math.max(...times)).format("DD/MM/YYYY"),
  };
}

function formatDateRange(start: string, end: string): string {
  return start === end ? start : `du ${start} au ${end}`;
}

// ──────────────────────────────────────────────────────────────────────────
// COMPONENTS
// ──────────────────────────────────────────────────────────────────────────

interface TechniqueTableTheme {
  headerLabel: string;
  checkLabel: string;
  checkWidth: number;
  headerColor: string;
  categoryColor: string;
  categoryTextColor: string;
  fontSize: number;
  bold: boolean;
  rowMinHeight: number;
}

const PSE1_THEME: TechniqueTableTheme = {
  headerLabel: "Évaluation de la technicité :",
  checkLabel: "Validé*",
  checkWidth: 40,
  headerColor: "#ffff00",
  categoryColor: "#00b0f0",
  categoryTextColor: "#000000",
  fontSize: 6.6,
  bold: true,
  rowMinHeight: 15.5,
};

const PSE2_THEME: TechniqueTableTheme = {
  headerLabel: "Évaluation de la technicité :",
  checkLabel: "Validé*",
  checkWidth: 70,
  headerColor: "#ffff99",
  categoryColor: "#9dd9f7",
  categoryTextColor: "#000000",
  fontSize: 8.5,
  bold: true,
  rowMinHeight: 20,
};

const TechniqueTable: React.FC<{
  sections: readonly PseTechniqueSection[];
  theme: TechniqueTableTheme;
  documentTheme?: DocumentTheme;
  validatedTechniqueIds?: ReadonlySet<string>;
  style?: React.ComponentProps<typeof View>["style"];
  /** Faux : tableau de suite, sans la ligne jaune d'en-tête */
  showHeader?: boolean;
}> = ({
  sections,
  theme,
  documentTheme,
  validatedTechniqueIds,
  style,
  showHeader = true,
}) => {
  const boldFont = documentTheme
    ? resolvePdfFont(documentTheme.fontFamily, "bold")
    : BOLD;
  const normalFont = documentTheme
    ? resolvePdfFont(documentTheme.fontFamily)
    : "Helvetica";

  return (
    <View style={[{ border: "1 solid #000", borderBottom: 0 }, style ?? {}]}>
      {showHeader && (
        <View
          style={[styles.headerRow, { backgroundColor: theme.headerColor }]}
        >
          <Text style={[styles.headerLabel, { fontFamily: boldFont }]}>
            {theme.headerLabel}
          </Text>
          <Text
            style={[
              styles.headerCheck,
              { width: theme.checkWidth, fontFamily: boldFont },
            ]}
          >
            {theme.checkLabel}
          </Text>
        </View>
      )}
      {sections.map((section, si) => (
        <View key={section.id ?? si}>
          {section.title && (
            <View
              style={[
                styles.categoryRow,
                { backgroundColor: theme.categoryColor },
              ]}
            >
              <Text
                style={[
                  styles.categoryText,
                  { color: theme.categoryTextColor, fontFamily: boldFont },
                ]}
              >
                {section.title}
              </Text>
            </View>
          )}
          {section.techniques.map((technique) => {
            const isValidated = validatedTechniqueIds?.has(technique.id);
            return (
              <View
                key={technique.id}
                style={[styles.techniqueRow, { minHeight: theme.rowMinHeight }]}
                wrap={false}
              >
                <View style={styles.techniqueLabel}>
                  <Text
                    style={{
                      fontSize: theme.fontSize,
                      fontFamily: theme.bold ? boldFont : normalFont,
                    }}
                  >
                    {technique.label}
                  </Text>
                </View>
                <View
                  style={[styles.techniqueCheck, { width: theme.checkWidth }]}
                >
                  {isValidated && (
                    <Text
                      style={[styles.techniqueMark, { fontFamily: boldFont }]}
                    >
                      X
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
};

import type { TemplateRenderOptions } from "@/lib/document-builder/pdf/SharedChromePage";

interface EvaluationPageProps {
  lastName: string;
  firstName: string;
  start: string;
  end: string;
}

interface ChromeThemeProps extends TemplateRenderOptions {
  organismeLogoBase64?: string | null;
}

/** Bandeau d'identité du participant, rappelé au-dessus de la grille */
const IdentityBar: React.FC<
  EvaluationPageProps & { style?: React.ComponentProps<typeof View>["style"] }
> = ({ lastName, firstName, start, end, style }) => (
  <View style={[styles.identityBar, style ?? {}]}>
    <Text style={[styles.identityText, { flex: 1 }]}>Nom : {lastName}</Text>
    <Text style={[styles.identityText, { flex: 1 }]}>Prénom : {firstName}</Text>
    <Text style={[styles.identityText, { flex: 1.4 }]}>
      Formation du {start} au {end}
    </Text>
  </View>
);

interface InfoPageProps extends ChromeThemeProps {
  level: PseLevel;
  datesStr: string;
  location: string;
  inscription: Inscription;
  equipePedagogique: string[];
  responsablePedagogique?: string;
  /** PSE 2 : le bandeau d'identité clôt la page 1 (cf. référentiel) */
  identity?: EvaluationPageProps;
}

/**
 * Page 1 : renseignements (commune au PSE 1 et au PSE 2)
 */
const InfoPage: React.FC<InfoPageProps> = ({
  level,
  datesStr,
  location,
  inscription,
  equipePedagogique,
  responsablePedagogique,
  identity,
  templateConfig,
  organismeLogoBase64,
  templateAssets,
  templateVariables,
}) => {
  const trainee = inscription.trainee;
  const dob = trainee?.dateOfBirth
    ? dayjs(trainee.dateOfBirth).format("DD/MM/YYYY")
    : "";
  const dobStr = [dob, trainee?.birthPlace].filter(Boolean).join(" à ");

  // Le modèle prévoit au moins 2 lignes pour l'équipe pédagogique
  const equipeRows = [...equipePedagogique];
  while (equipeRows.length < 2) equipeRows.push("");

  const theme = templateConfig?.theme;
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : BOLD;
  const titleStyle = theme
    ? [
        styles.title,
        {
          fontFamily: boldFont,
          color: theme.primaryColor,
          marginTop: templateConfig.header.heightMm > 0 ? 8 : 40,
        },
      ]
    : styles.title;
  const labelStyle = theme
    ? [styles.label, { fontFamily: boldFont }]
    : styles.label;

  return (
    <SharedChromePage
      size="A4"
      basePaddingTop={30}
      basePaddingBottom={30}
      basePaddingHorizontal={40}
      templateConfig={templateConfig}
      logoBase64={organismeLogoBase64}
      templateAssets={templateAssets}
      templateVariables={templateVariables}
    >
      <Text style={titleStyle}>FICHE DE SUIVI INDIVIDUEL D'EVALUATION</Text>
      <Text
        style={
          theme
            ? [styles.subtitle, { color: theme.secondaryColor }]
            : styles.subtitle
        }
      >
        {LEVEL_LABELS[level]}
      </Text>

      <View style={styles.table}>
        <View style={styles.row}>
          <View style={[styles.infoCell, { width: "40%" }, styles.borderRight]}>
            <Text style={labelStyle}>Dates de formation :</Text>
          </View>
          <View style={[styles.infoCell, { flex: 1 }]}>
            <Text style={styles.value}>{datesStr}</Text>
          </View>
        </View>
        <View style={[styles.row, styles.borderTop]}>
          <View style={[styles.infoCell, { width: "40%" }, styles.borderRight]}>
            <Text style={labelStyle}>Lieu :</Text>
          </View>
          <View style={[styles.infoCell, { flex: 1 }]}>
            <Text style={styles.value}>{location}</Text>
          </View>
        </View>
      </View>

      <View style={styles.table}>
        <View style={[styles.row, { minHeight: 40 }]}>
          <View style={[styles.infoCell, { flex: 1 }, styles.borderRight]}>
            <Text style={labelStyle}>Nom :</Text>
            <Text style={styles.value}>{trainee?.lastName ?? ""}</Text>
          </View>
          <View style={[styles.infoCell, { flex: 1 }]}>
            <Text style={labelStyle}>Prénom :</Text>
            <Text style={styles.value}>{trainee?.firstName ?? ""}</Text>
          </View>
        </View>
        <View style={[styles.infoCell, styles.borderTop, { minHeight: 40 }]}>
          <Text style={labelStyle}>Date et lieu de naissance :</Text>
          <Text style={styles.value}>{dobStr}</Text>
        </View>
        <View style={[styles.infoCell, styles.borderTop, { minHeight: 80 }]}>
          <Text style={labelStyle}>Adresse :</Text>
          <Text style={styles.value}>{trainee?.address ?? ""}</Text>
        </View>
        <View style={[styles.infoCell, styles.borderTop, { minHeight: 34 }]}>
          <Text style={labelStyle}>
            {level === "PSE2" ? "Tél. :" : "Tél :"}
          </Text>
          <Text style={styles.value}>{trainee?.phone ?? ""}</Text>
        </View>
        <View style={[styles.infoCell, styles.borderTop, { minHeight: 40 }]}>
          <Text style={labelStyle}>Mail :</Text>
          <Text style={styles.value}>{trainee?.email ?? ""}</Text>
        </View>
      </View>

      <View style={styles.table}>
        <View style={[styles.row, { minHeight: 40 }]}>
          <View style={[styles.infoCell, { width: "50%" }, styles.borderRight]}>
            <Text style={labelStyle}>Responsable pédagogique :</Text>
          </View>
          <View style={[styles.infoCell, { flex: 1 }]}>
            <Text style={styles.value}>{responsablePedagogique ?? ""}</Text>
          </View>
        </View>
        <View style={[styles.row, styles.borderTop]}>
          <View style={[styles.infoCell, { width: "50%" }, styles.borderRight]}>
            <Text style={labelStyle}>Equipe pédagogique :</Text>
          </View>
          <View style={{ flex: 1 }}>
            {equipeRows.map((name, i) => (
              <View
                key={i}
                style={[
                  styles.infoCell,
                  { minHeight: 40 },
                  i > 0 ? styles.borderTop : {},
                ]}
              >
                <Text style={styles.value}>{name}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {identity && <IdentityBar {...identity} style={{ marginTop: 30 }} />}
    </SharedChromePage>
  );
};

/**
 * Page 2 PSE 1 : grille sur 2 colonnes dans un cadre, synthèse en pied de page
 * (même pied que le PSE 2, conforme au référentiel)
 */
const Pse1EvaluationPage: React.FC<
  EvaluationPageProps & ChromeThemeProps & { pseFise?: ResolvedPseFiseData }
> = ({
  lastName,
  firstName,
  start,
  end,
  pseFise,
  templateConfig,
  organismeLogoBase64,
  templateAssets,
  templateVariables,
}) => {
  const theme = templateConfig?.theme;
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : BOLD;
  const italicFont = theme
    ? resolvePdfFont(theme.fontFamily, "normal", true)
    : ITALIC;

  return (
    <SharedChromePage
      size="A4"
      basePaddingTop={24}
      basePaddingBottom={24}
      basePaddingHorizontal={24}
      templateConfig={templateConfig}
      logoBase64={organismeLogoBase64}
      templateAssets={templateAssets}
      templateVariables={templateVariables}
    >
      <IdentityBar
        lastName={lastName}
        firstName={firstName}
        start={start}
        end={end}
      />

      <View style={styles.pse1Frame}>
        <Text
          style={[
            styles.barTitle,
            {
              marginBottom: 6,
              fontFamily: boldFont,
              ...(theme ? { color: theme.primaryColor } : {}),
            },
          ]}
        >
          Evaluation des techniques et procédures PSE 1
        </Text>
        {/* Chaque colonne garde sa hauteur : pas de cadre étiré sous la plus courte */}
        <View style={[styles.row, { gap: 24, alignItems: "flex-start" }]}>
          <View style={{ flex: 1 }}>
            {PSE1_LEFT_GROUPS.map((group, i) => (
              <TechniqueTable
                key={group[0].id}
                sections={group}
                theme={PSE1_THEME}
                documentTheme={theme}
                validatedTechniqueIds={pseFise?.validatedTechniqueIds}
                showHeader={i === 0}
                style={i > 0 ? { marginTop: 10 } : undefined}
              />
            ))}
          </View>
          <TechniqueTable
            sections={PSE1_RIGHT_SECTIONS}
            theme={PSE1_THEME}
            documentTheme={theme}
            validatedTechniqueIds={pseFise?.validatedTechniqueIds}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <Text style={[styles.footnote, { marginTop: 3, fontFamily: italicFont }]}>
        *Mettre une croix lorsque le participant a réalisé correctement la
        technique lors de l'apprentissage ou la mise en situation (cas concret).
      </Text>

      <View style={styles.summaryRow}>
        <Text style={[styles.summaryLabel, { fontFamily: boldFont }]}>
          Chaque technique a été réalisée correctement au moins 1 fois
        </Text>
        <Text
          style={[
            styles.summaryChoice,
            { fontFamily: boldFont },
            pseFise?.allTechniquesValidated === true
              ? styles.summaryChoiceSelected
              : {},
          ]}
        >
          {pseFise?.allTechniquesValidated === true ? "[X] OUI" : "OUI"}
        </Text>
        <Text
          style={[
            styles.summaryChoice,
            { fontFamily: boldFont },
            pseFise?.allTechniquesValidated === false
              ? styles.summaryChoiceSelected
              : {},
          ]}
        >
          {pseFise?.allTechniquesValidated === false ? "[X] NON" : "NON"}
        </Text>
      </View>
      <Text style={[styles.observations, { fontFamily: boldFont }]}>
        Observations :
      </Text>
      {pseFise?.observations ? (
        <Text style={styles.observationsText}>{pseFise.observations}</Text>
      ) : null}
    </SharedChromePage>
  );
};

/**
 * Page 2 PSE 2 : deux tableaux sur une colonne (identité en bas de page 1)
 */
const Pse2EvaluationPage: React.FC<
  ChromeThemeProps & { pseFise?: ResolvedPseFiseData }
> = ({
  pseFise,
  templateConfig,
  organismeLogoBase64,
  templateAssets,
  templateVariables,
}) => {
  const theme = templateConfig?.theme;
  const boldFont = theme ? resolvePdfFont(theme.fontFamily, "bold") : BOLD;
  const italicFont = theme
    ? resolvePdfFont(theme.fontFamily, "normal", true)
    : ITALIC;

  const pse2FrameMinHeight = (() => {
    if (!templateConfig) return undefined;
    const padding = computeChromePagePadding({
      headerHeightMm: templateConfig.header.heightMm,
      footerHeightMm: templateConfig.footer.heightMm,
      baseTopPt: 24,
      baseBottomPt: 24,
      baseHorizontalPt: 24,
    });
    const availableBodyPt =
      mmToPt(A4_PORTRAIT.heightMm) - padding.paddingTop - padding.paddingBottom;
    // Réserve ~64 pt pour la note de bas de tableau, la ligne de synthèse et "Observations :"
    return Math.max(0, Math.min(560, Math.floor(availableBodyPt - 64)));
  })();

  return (
    <SharedChromePage
      size="A4"
      basePaddingTop={24}
      basePaddingBottom={24}
      basePaddingHorizontal={24}
      templateConfig={templateConfig}
      logoBase64={organismeLogoBase64}
      templateAssets={templateAssets}
      templateVariables={templateVariables}
    >
      <View
        style={[
          styles.pse2Frame,
          pse2FrameMinHeight !== undefined
            ? { minHeight: pse2FrameMinHeight }
            : {},
        ]}
      >
        <Text
          style={[
            styles.barTitle,
            {
              fontSize: 10,
              marginBottom: 8,
              fontFamily: boldFont,
              ...(theme ? { color: theme.primaryColor } : {}),
            },
          ]}
        >
          EVALUATION DES TECHNIQUES ET PROCEDURES PSE2
        </Text>
        {PSE2_SECTIONS.map((section) => (
          <TechniqueTable
            key={section.id}
            sections={[section]}
            theme={PSE2_THEME}
            documentTheme={theme}
            validatedTechniqueIds={pseFise?.validatedTechniqueIds}
            style={{ width: "93%", marginBottom: 12 }}
          />
        ))}
      </View>

      <Text style={[styles.footnote, { marginTop: 3, fontFamily: italicFont }]}>
        *Mettre une croix lorsque le participant a réalisé correctement la
        technique lors de l'apprentissage ou la mise en situation (cas concret).
      </Text>

      <View style={styles.summaryRow}>
        <Text style={[styles.summaryLabel, { fontFamily: boldFont }]}>
          Chaque technique a été réalisée correctement au moins 1 fois
        </Text>
        <Text
          style={[
            styles.summaryChoice,
            { fontFamily: boldFont },
            pseFise?.allTechniquesValidated === true
              ? styles.summaryChoiceSelected
              : {},
          ]}
        >
          {pseFise?.allTechniquesValidated === true ? "[X] OUI" : "OUI"}
        </Text>
        <Text
          style={[
            styles.summaryChoice,
            { fontFamily: boldFont },
            pseFise?.allTechniquesValidated === false
              ? styles.summaryChoiceSelected
              : {},
          ]}
        >
          {pseFise?.allTechniquesValidated === false ? "[X] NON" : "NON"}
        </Text>
      </View>
      <Text style={[styles.observations, { fontFamily: boldFont }]}>
        Observations :
      </Text>
      {pseFise?.observations ? (
        <Text style={styles.observationsText}>{pseFise.observations}</Text>
      ) : null}
    </SharedChromePage>
  );
};

export interface FisePsePagesProps extends ChromeThemeProps {
  level: PseLevel;
  session: {
    location: string;
    startDate: Date | null;
    slots: Slot[];
  };
  inscription: Inscription;
  equipePedagogique: string[];
  responsablePedagogique?: string;
  pseFise?: ResolvedPseFiseData;
  /** Charte spécifique de la page 2 (Grille d'évaluation PSE1/PSE2), sinon hérite de `templateConfig`. */
  grilleTemplateConfig?: ChromeThemeProps["templateConfig"];
}

/**
 * Fiche de suivi individuel d'évaluation PSE 1 / PSE 2 (2 pages par participant)
 */
export const FisePsePages: React.FC<FisePsePagesProps> = ({
  level,
  session,
  inscription,
  equipePedagogique,
  responsablePedagogique,
  pseFise,
  templateConfig,
  grilleTemplateConfig,
  organismeLogoBase64,
  templateAssets,
  templateVariables,
}) => {
  const { start, end } = getTrainingDates(session.startDate, session.slots);
  const evaluationProps: EvaluationPageProps = {
    lastName: inscription.trainee?.lastName ?? "",
    firstName: inscription.trainee?.firstName ?? "",
    start,
    end,
  };
  const page2Config = grilleTemplateConfig ?? templateConfig;

  return (
    <>
      <InfoPage
        level={level}
        datesStr={formatDateRange(start, end)}
        location={session.location}
        inscription={inscription}
        equipePedagogique={equipePedagogique}
        responsablePedagogique={responsablePedagogique}
        identity={level === "PSE2" ? evaluationProps : undefined}
        templateConfig={templateConfig}
        organismeLogoBase64={organismeLogoBase64}
        templateAssets={templateAssets}
        templateVariables={templateVariables}
      />
      {level === "PSE1" ? (
        <Pse1EvaluationPage
          {...evaluationProps}
          pseFise={pseFise}
          templateConfig={page2Config}
          organismeLogoBase64={organismeLogoBase64}
          templateAssets={templateAssets}
          templateVariables={templateVariables}
        />
      ) : (
        <Pse2EvaluationPage
          pseFise={pseFise}
          templateConfig={page2Config}
          organismeLogoBase64={organismeLogoBase64}
          templateAssets={templateAssets}
          templateVariables={templateVariables}
        />
      )}
    </>
  );
};
