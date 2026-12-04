import { Type } from "@google/genai";
import { z } from "zod";
import { getAiClient, retryWithBackoff, GEMINI_MODEL } from "./client";
import {
  getPracticeSectionsForSessionType,
  getTechniquesForPseLevel,
  getValidSectionIdsForSessionType,
  getValidTechniqueIdsForSessionType,
  isPseSessionType,
} from "../training/practice-grids";
import type {
  ExpectedCriteriaMap,
  PracticeSectionResultsMap,
} from "../training/practice-schemas";

export interface GeneratedPracticeScenario {
  title: string;
  theme: string;
  description: string;
  expectedCriteria: ExpectedCriteriaMap;
  targetTechniqueIds: string[];
}

export interface ParsedEvaluationDraft {
  sectionResults: PracticeSectionResultsMap;
  validatedTechniqueIds: string[];
  globalObservation: string;
}

const aiScenarioSchema = z.object({
  title: z.string().trim().min(1).max(120),
  theme: z.string().trim().min(1).max(220),
  description: z.string().trim().min(1).max(4000),
  expectedCriteria: z
    .array(
      z.object({
        sectionId: z.string().trim(),
        expected: z.string().trim().max(600),
      })
    )
    .default([]),
  targetTechniqueIds: z.array(z.string().trim()).default([]),
});

const aiIdeasResponseSchema = z.object({
  scenarios: z.array(aiScenarioSchema).min(1).max(5),
});

const aiReportResponseSchema = z.object({
  sections: z
    .array(
      z.object({
        sectionId: z.string().trim(),
        passed: z.boolean().nullable(),
        comment: z.string().trim().max(1000).default(""),
      })
    )
    .default([]),
  validatedTechniqueIds: z.array(z.string().trim()).default([]),
  globalObservation: z.string().trim().max(2500).default(""),
});

function formatSectionsForPrompt(sessionType: string): string {
  const sections = getPracticeSectionsForSessionType(sessionType).filter(
    (s) => !s.autoFromEmargement
  );
  return sections
    .map(
      (s) =>
        `- ${s.id} (${s.title})${s.items.length > 0 ? " : " + s.items.map((i) => i.label).join(" ; ") : ""}`
    )
    .join("\n");
}

function formatTechniquesForPrompt(
  sessionType: string,
  missingTechniqueIds: readonly string[] = []
): string {
  if (!isPseSessionType(sessionType)) {
    return "Formation non PSE : laisser targetTechniqueIds vide ([]).";
  }
  const missingSet = new Set(missingTechniqueIds);
  const techniques = getTechniquesForPseLevel(sessionType);
  const lines = techniques.map(
    (t) =>
      `- ${t.id} : [${t.category}] ${t.label}${missingSet.has(t.id) ? " (PRIORITAIRE - non validée)" : ""}`
  );
  return `Techniques officielles ${sessionType} (utilise UNIQUEMENT ces identifiants exacts) :\n${lines.join("\n")}`;
}

function normalizeScenarioOutput(
  raw: z.infer<typeof aiScenarioSchema>,
  sessionType: string
): GeneratedPracticeScenario {
  const validSections = getValidSectionIdsForSessionType(sessionType);
  const validTechs = getValidTechniqueIdsForSessionType(sessionType);

  const expectedCriteria: ExpectedCriteriaMap = {};
  for (const entry of raw.expectedCriteria) {
    if (validSections.has(entry.sectionId) && entry.expected.length > 0) {
      expectedCriteria[entry.sectionId] = entry.expected;
    }
  }

  const targetTechniqueIds = [
    ...new Set(raw.targetTechniqueIds.filter((id) => validTechs.has(id))),
  ];

  return {
    title: raw.title,
    theme: raw.theme,
    description: raw.description,
    expectedCriteria,
    targetTechniqueIds,
  };
}

export function buildGenerateScenarioIdeasPrompt({
  sessionType,
  topic,
  environment,
  count,
  existingThemes,
  missingTechniqueIds,
  referencielTopics,
}: {
  sessionType: string;
  topic?: string;
  environment?: string;
  count: number;
  existingThemes: readonly string[];
  missingTechniqueIds: readonly string[];
  referencielTopics: readonly { title: string; chapter: string }[];
}): string {
  const levelLabel = isPseSessionType(sessionType) ? sessionType : "PSC";
  const parts = [
    `Tu es un formateur expert en secourisme français (recommandations DGSCGC).`,
    `Génère exactement ${count} idée(s) réaliste(s) et variée(s) de mise en situation (cas concret) pour une formation ${levelLabel}.`,
    topic
      ? `Thématique demandée : "${topic}".`
      : "Thématiques variées et complémentaires.",
    environment ? `Décor / environnement souhaité : "${environment}".` : "",
    existingThemes.length > 0
      ? `Thèmes déjà utilisés dans cette session (à NE PAS répéter) : ${existingThemes.join(" ; ")}.`
      : "",
    referencielTopics.length > 0
      ? `Sujets du référentiel disponibles : ${referencielTopics
          .slice(0, 25)
          .map((t) => `${t.chapter} - ${t.title}`)
          .join(" | ")}.`
      : "",
    `\nSections d'évaluation attendues :\n${formatSectionsForPrompt(sessionType)}`,
    `\n${formatTechniquesForPrompt(sessionType, missingTechniqueIds)}`,
    `\nConsignes strictes :`,
    `- Rédige entièrement en français, de manière concrète et directement exploitable par un formateur en salle.`,
    `- "title" : titre très court (<= 45 caractères) pour l'en-tête de colonne du tableau.`,
    `- "theme" : intitulé clair et réglementaire imprimé sur la fiche d'évaluation (ex: "Hémorragie externe — accident domestique").`,
    `- "description" : contexte, état initial de la victime, consignes de jeu pour la victime/témoin et matériel utile (4 à 6 phrases).`,
    `- "expectedCriteria" : un point attendu concis par sectionId de la liste ci-dessus.`,
    `- En ${levelLabel}, respecte strictement les recommandations officielles (ne pas inventer de geste hors niveau).`,
  ];
  return parts.filter(Boolean).join("\n");
}

const SCENARIO_ITEM_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    theme: { type: Type.STRING },
    description: { type: Type.STRING },
    expectedCriteria: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sectionId: { type: Type.STRING },
          expected: { type: Type.STRING },
        },
        required: ["sectionId", "expected"],
      },
    },
    targetTechniqueIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "title",
    "theme",
    "description",
    "expectedCriteria",
    "targetTechniqueIds",
  ],
};

export async function generatePracticeScenarioIdeasWithAi(params: {
  sessionType: string;
  topic?: string;
  environment?: string;
  count: number;
  existingThemes: readonly string[];
  missingTechniqueIds: readonly string[];
  referencielTopics: readonly { title: string; chapter: string }[];
}): Promise<GeneratedPracticeScenario[]> {
  const ai = getAiClient();
  const prompt = buildGenerateScenarioIdeasPrompt(params);

  const response = await retryWithBackoff(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [prompt],
      config: {
        temperature: 0.7,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scenarios: {
              type: Type.ARRAY,
              items: SCENARIO_ITEM_JSON_SCHEMA,
            },
          },
          required: ["scenarios"],
        },
      },
    })
  );

  const text = response.text;
  if (!text) {
    throw new Error("Réponse vide de l'assistant IA");
  }

  const parsed = aiIdeasResponseSchema.parse(JSON.parse(text));
  return parsed.scenarios.map((s) =>
    normalizeScenarioOutput(s, params.sessionType)
  );
}

export function buildStructureScenarioPrompt({
  sessionType,
  rawText,
}: {
  sessionType: string;
  rawText: string;
}): string {
  const levelLabel = isPseSessionType(sessionType) ? sessionType : "PSC";
  return [
    `Tu es un formateur expert en secourisme français (niveau ${levelLabel}).`,
    `Un formateur a rédigé librement la situation suivante :`,
    `"""`,
    rawText,
    `"""`,
    `\nTransforme cette description libre en une fiche structurée de mise en situation prête à remplir les fiches d'évaluation :`,
    `- "title" : titre court (<= 45 caractères) pour la colonne du tableau.`,
    `- "theme" : libellé concis et professionnel pour le champ "THÈME de la mise en situation" des documents officiels.`,
    `- "description" : version claire et exploitable du scénario conservant fidèlement l'idée du formateur.`,
    `- "expectedCriteria" : les attendus clés par sectionId parmi :\n${formatSectionsForPrompt(sessionType)}`,
    `\n${formatTechniquesForPrompt(sessionType)}`,
  ].join("\n");
}

export async function structurePracticeScenarioWithAi(params: {
  sessionType: string;
  rawText: string;
}): Promise<GeneratedPracticeScenario> {
  const ai = getAiClient();
  const prompt = buildStructureScenarioPrompt(params);

  const response = await retryWithBackoff(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [prompt],
      config: {
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: SCENARIO_ITEM_JSON_SCHEMA,
      },
    })
  );

  const text = response.text;
  if (!text) {
    throw new Error("Réponse vide de l'assistant IA");
  }

  const parsed = aiScenarioSchema.parse(JSON.parse(text));
  return normalizeScenarioOutput(parsed, params.sessionType);
}

export function buildParseReportPrompt({
  sessionType,
  scenarioTitle,
  scenarioTheme,
  scenarioDescription,
  targetTechniqueIds,
  reportText,
}: {
  sessionType: string;
  scenarioTitle: string;
  scenarioTheme: string;
  scenarioDescription: string | null;
  targetTechniqueIds: readonly string[];
  reportText: string;
}): string {
  const levelLabel = isPseSessionType(sessionType) ? sessionType : "PSC";
  return [
    `Tu assistes un formateur en secourisme (${levelLabel}) pour remplir une grille d'évaluation de mise en situation.`,
    `Mise en situation : "${scenarioTitle}" — Thème : "${scenarioTheme}".`,
    scenarioDescription ? `Scénario : ${scenarioDescription}` : "",
    targetTechniqueIds.length > 0
      ? `Techniques ciblées sur ce cas concret : ${targetTechniqueIds.join(", ")}.`
      : "",
    `\nObservations libres saisies par le formateur après le passage :`,
    `"""`,
    reportText,
    `"""`,
    `\nSections de la grille :\n${formatSectionsForPrompt(sessionType)}`,
    `\n${formatTechniquesForPrompt(sessionType)}`,
    `\nConsignes strictes :`,
    `- Pour chaque sectionId : mets "passed" à true si le formateur indique que c'est fait/acquis/correct, false s'il indique un oubli/erreur/échec, ou null si ce point n'est pas mentionné.`,
    `- Rédige un "comment" court, factuel et bienveillant en français uniquement pour les sections évoquées (sinon "").`,
    `- Ne jamais inventer d'information absente des notes du formateur.`,
    `- En PSE, n'ajoute dans "validatedTechniqueIds" que les techniques clairement réussies selon les notes.`,
    `- Rédige "globalObservation" comme une courte synthèse (1 à 2 phrases) adaptée au document officiel.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function parseEvaluationReportWithAi(params: {
  sessionType: string;
  scenarioTitle: string;
  scenarioTheme: string;
  scenarioDescription: string | null;
  targetTechniqueIds: readonly string[];
  reportText: string;
}): Promise<ParsedEvaluationDraft> {
  const ai = getAiClient();
  const prompt = buildParseReportPrompt(params);

  const response = await retryWithBackoff(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [prompt],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sectionId: { type: Type.STRING },
                  passed: { type: Type.BOOLEAN, nullable: true },
                  comment: { type: Type.STRING },
                },
                required: ["sectionId", "passed", "comment"],
              },
            },
            validatedTechniqueIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            globalObservation: { type: Type.STRING },
          },
          required: ["sections", "validatedTechniqueIds", "globalObservation"],
        },
      },
    })
  );

  const text = response.text;
  if (!text) {
    throw new Error("Réponse vide de l'assistant IA");
  }

  const parsed = aiReportResponseSchema.parse(JSON.parse(text));
  const validSections = getValidSectionIdsForSessionType(params.sessionType);
  const validTechs = getValidTechniqueIdsForSessionType(params.sessionType);

  const sectionResults: PracticeSectionResultsMap = {};
  for (const s of parsed.sections) {
    if (!validSections.has(s.sectionId)) continue;
    sectionResults[s.sectionId] = {
      passed: s.passed,
      comment: s.comment,
    };
  }

  const validatedTechniqueIds = [
    ...new Set(parsed.validatedTechniqueIds.filter((id) => validTechs.has(id))),
  ];

  return {
    sectionResults,
    validatedTechniqueIds,
    globalObservation: parsed.globalObservation,
  };
}
