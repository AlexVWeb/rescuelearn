import { z } from "zod";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_ROLE,
  PRACTICE_SOURCE,
  getTechniquesForPseLevel,
  isPseSessionType,
  type PracticeEvaluationStatus,
  type PracticeRole,
  type PracticeSectionDefinition,
  type PracticeSource,
  type PseLevel,
} from "./practice-grids";

// ──────────────────────────────────────────────────────────────────────────
// SCHÉMAS ZOD
// ──────────────────────────────────────────────────────────────────────────

export const sectionResultSchema = z.object({
  passed: z.boolean().nullable(),
  subItems: z.record(z.string().max(64), z.boolean()).optional(),
  comment: z.string().max(1000).default(""),
});

export type PracticeSectionResult = z.infer<typeof sectionResultSchema>;

export const sectionResultsMapSchema = z.record(
  z.string().max(64),
  sectionResultSchema
);

export type PracticeSectionResultsMap = z.infer<typeof sectionResultsMapSchema>;

export const expectedCriteriaSchema = z.record(
  z.string().max(64),
  z.string().max(600)
);

export type ExpectedCriteriaMap = z.infer<typeof expectedCriteriaSchema>;

export const practiceEvaluationStatusSchema = z.enum([
  PRACTICE_EVALUATION_STATUS.BROUILLON,
  PRACTICE_EVALUATION_STATUS.VALIDE,
  PRACTICE_EVALUATION_STATUS.A_REVOIR,
]);

export const practiceRoleSchema = z.enum([
  PRACTICE_ROLE.SAUVETEUR,
  PRACTICE_ROLE.CHEF_EQUIPE,
  PRACTICE_ROLE.EQUIPIER,
  PRACTICE_ROLE.VICTIME,
]);

export const practiceSourceSchema = z.enum([
  PRACTICE_SOURCE.MANUAL,
  PRACTICE_SOURCE.LIBRARY,
  PRACTICE_SOURCE.AI,
]);

export const createPracticeScenarioSchema = z.object({
  title: z.string().trim().min(1, "Titre requis").max(120),
  theme: z.string().trim().min(1, "Thème requis").max(220),
  description: z.string().trim().max(4000).nullable().optional(),
  groupId: z.string().trim().min(1).nullable().optional(),
  expectedCriteria: expectedCriteriaSchema.nullable().optional(),
  targetTechniqueIds: z.array(z.string().max(80)).max(80).optional(),
  source: practiceSourceSchema.optional(),
});

export const updatePracticeScenarioSchema = z.object({
  title: z.string().trim().min(1, "Titre requis").max(120).optional(),
  theme: z.string().trim().min(1, "Thème requis").max(220).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  groupId: z.string().trim().min(1).nullable().optional(),
  expectedCriteria: expectedCriteriaSchema.nullable().optional(),
  targetTechniqueIds: z.array(z.string().max(80)).max(80).optional(),
  position: z.number().int().min(0).max(500).optional(),
});

export const upsertPracticeEvaluationSchema = z.object({
  scenarioId: z.string().trim().min(1),
  inscriptionId: z.string().trim().min(1),
  evaluatorId: z.string().trim().min(1).nullable().optional(),
  role: practiceRoleSchema.nullable().optional(),
  status: practiceEvaluationStatusSchema.optional(),
  sectionResults: sectionResultsMapSchema,
  validatedTechniqueIds: z.array(z.string().max(80)).max(80).optional(),
  globalObservation: z.string().trim().max(2500).nullable().optional(),
});

export const upsertTraineeFollowUpSchema = z.object({
  inscriptionId: z.string().trim().min(1),
  attendedAllPhases: z.boolean().nullable().optional(),
  performedAllWorkshops: z.boolean().nullable().optional(),
  participatedInScenario: z.boolean().nullable().optional(),
  primaryScenarioTheme: z.string().trim().max(240).nullable().optional(),
  certificateDelivered: z.boolean().nullable().optional(),
  workshopTechniqueIds: z.array(z.string().max(80)).max(100).optional(),
  allTechniquesValidated: z.boolean().nullable().optional(),
  fiseObservations: z.string().trim().max(3000).nullable().optional(),
});

export const generateScenarioIdeasInputSchema = z.object({
  sessionId: z.string().trim().min(1),
  topic: z.string().trim().max(200).optional(),
  environment: z.string().trim().max(100).optional(),
  count: z.number().int().min(1).max(3).default(3),
  targetMissingTechniques: z.boolean().optional(),
  groupId: z.string().trim().min(1).nullable().optional(),
});

export const structureScenarioInputSchema = z.object({
  sessionId: z.string().trim().min(1),
  rawText: z
    .string()
    .trim()
    .min(10, "Décrivez la situation en au moins 10 caractères")
    .max(3000),
});

export const parseEvaluationReportInputSchema = z.object({
  sessionId: z.string().trim().min(1),
  scenarioId: z.string().trim().min(1),
  reportText: z
    .string()
    .trim()
    .min(10, "Décrivez le passage en au moins 10 caractères")
    .max(3000),
});

// ──────────────────────────────────────────────────────────────────────────
// TYPES CLIENT SÉRIALISÉS
// ──────────────────────────────────────────────────────────────────────────

export interface PracticeScenarioItem {
  id: string;
  trainingSessionId: string;
  createdById: string | null;
  createdByName: string | null;
  groupId: string | null;
  position: number;
  title: string;
  theme: string;
  description: string | null;
  expectedCriteria: ExpectedCriteriaMap | null;
  targetTechniqueIds: string[];
  source: PracticeSource;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeEvaluationItem {
  id: string;
  scenarioId: string;
  inscriptionId: string;
  evaluatorId: string | null;
  evaluatorName: string | null;
  role: PracticeRole | null;
  status: PracticeEvaluationStatus;
  sectionResults: PracticeSectionResultsMap;
  validatedTechniqueIds: string[];
  globalObservation: string | null;
  evaluatedAt: string | null;
  updatedAt: string;
}

export interface TraineePracticeFollowUpItem {
  id: string;
  inscriptionId: string;
  attendedAllPhases: boolean | null;
  performedAllWorkshops: boolean | null;
  participatedInScenario: boolean | null;
  primaryScenarioTheme: string | null;
  certificateDelivered: boolean | null;
  workshopTechniqueIds: string[];
  allTechniquesValidated: boolean | null;
  fiseObservations: string | null;
  updatedAt: string;
}

export interface SessionPracticeData {
  scenarios: PracticeScenarioItem[];
  evaluations: PracticeEvaluationItem[];
  followUps: TraineePracticeFollowUpItem[];
}

// ──────────────────────────────────────────────────────────────────────────
// HELPERS MÉTIER PURS (CONSOLIDATION FISE & SCORES)
// ──────────────────────────────────────────────────────────────────────────

export function parseSectionResults(value: unknown): PracticeSectionResultsMap {
  const parsed = sectionResultsMapSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

export function parseExpectedCriteria(
  value: unknown
): ExpectedCriteriaMap | null {
  if (!value) return null;
  const parsed = expectedCriteriaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function computeSectionScore(
  sectionResults: PracticeSectionResultsMap,
  sections: readonly PracticeSectionDefinition[]
): {
  passedCount: number;
  failedCount: number;
  answeredCount: number;
  total: number;
} {
  let passedCount = 0;
  let failedCount = 0;
  for (const section of sections) {
    const res = sectionResults[section.id];
    if (res?.passed === true) passedCount++;
    else if (res?.passed === false) failedCount++;
  }
  return {
    passedCount,
    failedCount,
    answeredCount: passedCount + failedCount,
    total: sections.length,
  };
}

/**
 * Calcule automatiquement la présence à toutes les phases depuis les émargements.
 * Retourne `null` s'il n'y a pas de créneaux ou si certains sont encore en attente.
 */
export function inferAttendanceFromEmargements(
  emargements: readonly { slotId: string; status: string }[] | undefined,
  slotIds: readonly string[]
): boolean | null {
  if (slotIds.length === 0) return null;
  const bySlot = new Map((emargements ?? []).map((e) => [e.slotId, e.status]));
  const statuses = slotIds.map((id) => bySlot.get(id));
  if (statuses.some((s) => s === "absent")) return false;
  if (statuses.every((s) => s === "validé")) return true;
  return null;
}

export interface ResolvedPscFiseData {
  attendedAllPhases: boolean | null;
  performedAllWorkshops: boolean | null;
  participatedInScenario: boolean | null;
  scenarioTheme: string;
  certificateDelivered: boolean | null;
  observations: string;
}

/**
 * Consolide toutes les données d'un stagiaire PSC pour pré-remplir sa FISE PSC.
 */
export function resolvePscFiseData({
  emargements,
  slotIds,
  attestationResult,
  evaluations,
  scenariosById,
  followUp,
}: {
  emargements?: readonly { slotId: string; status: string }[];
  slotIds: readonly string[];
  attestationResult?: string | null;
  evaluations: readonly PracticeEvaluationItem[];
  scenariosById: ReadonlyMap<string, PracticeScenarioItem>;
  followUp?: TraineePracticeFollowUpItem | null;
}): ResolvedPscFiseData {
  const rescuerEvals = evaluations.filter(
    (ev) => ev.role !== PRACTICE_ROLE.VICTIME
  );

  const inferredAttendance = inferAttendanceFromEmargements(
    emargements,
    slotIds
  );
  const attendedAllPhases =
    followUp?.attendedAllPhases !== undefined &&
    followUp?.attendedAllPhases !== null
      ? followUp.attendedAllPhases
      : inferredAttendance;

  const performedAllWorkshops = followUp?.performedAllWorkshops ?? null;

  const participatedInScenario =
    followUp?.participatedInScenario !== undefined &&
    followUp?.participatedInScenario !== null
      ? followUp.participatedInScenario
      : rescuerEvals.length > 0
        ? true
        : null;

  const uniqueThemes: string[] = [];
  for (const ev of rescuerEvals) {
    const theme = scenariosById.get(ev.scenarioId)?.theme?.trim();
    if (theme && !uniqueThemes.includes(theme)) {
      uniqueThemes.push(theme);
    }
  }
  const scenarioTheme =
    followUp?.primaryScenarioTheme?.trim() || uniqueThemes.join(" / ");

  let certificateDelivered: boolean | null =
    followUp?.certificateDelivered ?? null;
  if (certificateDelivered === null) {
    if (attestationResult === "acquis") {
      certificateDelivered = true;
    } else if (attestationResult === "non_acquis") {
      certificateDelivered = false;
    } else if (
      attendedAllPhases === true &&
      performedAllWorkshops === true &&
      participatedInScenario === true
    ) {
      certificateDelivered = true;
    }
  }

  const autoObservations = rescuerEvals
    .map((ev) => ev.globalObservation?.trim())
    .filter((v): v is string => Boolean(v))
    .join("\n");

  const observations = followUp?.fiseObservations?.trim() || autoObservations;

  return {
    attendedAllPhases,
    performedAllWorkshops,
    participatedInScenario,
    scenarioTheme,
    certificateDelivered,
    observations,
  };
}

export interface ResolvedPseFiseData {
  validatedTechniqueIds: Set<string>;
  validatedCount: number;
  totalCount: number;
  allTechniquesValidated: boolean | null;
  observations: string;
}

/**
 * Consolide les techniques validées (ateliers + cas concrets) pour la page 2 de la FISE PSE1/PSE2.
 */
export function resolvePseFiseData({
  level,
  evaluations,
  followUp,
}: {
  level: PseLevel;
  evaluations: readonly PracticeEvaluationItem[];
  followUp?: TraineePracticeFollowUpItem | null;
}): ResolvedPseFiseData {
  const allTechniques = getTechniquesForPseLevel(level);
  const validIds = new Set(allTechniques.map((t) => t.id));
  const validated = new Set<string>();

  for (const id of followUp?.workshopTechniqueIds ?? []) {
    if (validIds.has(id)) validated.add(id);
  }
  for (const ev of evaluations) {
    if (ev.role === PRACTICE_ROLE.VICTIME) continue;
    for (const id of ev.validatedTechniqueIds) {
      if (validIds.has(id)) validated.add(id);
    }
  }

  const totalCount = allTechniques.length;
  const validatedCount = validated.size;

  let allTechniquesValidated: boolean | null =
    followUp?.allTechniquesValidated ?? null;
  if (allTechniquesValidated === null && totalCount > 0 && validatedCount > 0) {
    allTechniquesValidated = validatedCount === totalCount ? true : null;
  }

  const evalObs = evaluations
    .filter((ev) => ev.role !== PRACTICE_ROLE.VICTIME)
    .map((ev) => ev.globalObservation?.trim())
    .filter((v): v is string => Boolean(v))
    .join("\n");

  return {
    validatedTechniqueIds: validated,
    validatedCount,
    totalCount,
    allTechniquesValidated,
    observations: followUp?.fiseObservations?.trim() || evalObs,
  };
}

/**
 * Liste les IDs de techniques PSE manquantes chez au moins un stagiaire du groupe donné.
 */
export function findMissingTechniquesForGroup({
  sessionType,
  inscriptionIds,
  evaluations,
  followUps,
}: {
  sessionType: string;
  inscriptionIds: readonly string[];
  evaluations: readonly PracticeEvaluationItem[];
  followUps: readonly TraineePracticeFollowUpItem[];
}): string[] {
  if (!isPseSessionType(sessionType) || inscriptionIds.length === 0) return [];
  const allTechniques = getTechniquesForPseLevel(sessionType);
  const followUpByInscription = new Map(
    followUps.map((f) => [f.inscriptionId, f])
  );
  const evalsByInscription = new Map<string, PracticeEvaluationItem[]>();
  for (const ev of evaluations) {
    const list = evalsByInscription.get(ev.inscriptionId) ?? [];
    list.push(ev);
    evalsByInscription.set(ev.inscriptionId, list);
  }

  const missingCount = new Map<string, number>();
  for (const insId of inscriptionIds) {
    const resolved = resolvePseFiseData({
      level: sessionType,
      evaluations: evalsByInscription.get(insId) ?? [],
      followUp: followUpByInscription.get(insId) ?? null,
    });
    for (const tech of allTechniques) {
      if (!resolved.validatedTechniqueIds.has(tech.id)) {
        missingCount.set(tech.id, (missingCount.get(tech.id) ?? 0) + 1);
      }
    }
  }

  return [...missingCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}
