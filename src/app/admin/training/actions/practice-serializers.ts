import { formatFormateurName } from "../lib/formateurs";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_SOURCE,
  getValidSectionIdsForSessionType,
  getValidTechniqueIdsForSessionType,
  type PracticeEvaluationStatus,
  type PracticeRole,
  type PracticeSource,
} from "@/lib/training/practice-grids";
import {
  parseExpectedCriteria,
  parseSectionResults,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type PracticeSectionResultsMap,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";

export const USER_NAME_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

export function sanitizeTechniqueIds(
  ids: readonly string[],
  sessionType: string
): string[] {
  const valid = getValidTechniqueIdsForSessionType(sessionType);
  return [...new Set(ids.filter((id) => valid.has(id)))];
}

export function sanitizeSectionResults(
  results: PracticeSectionResultsMap,
  sessionType: string
): PracticeSectionResultsMap {
  const valid = getValidSectionIdsForSessionType(sessionType);
  const clean: PracticeSectionResultsMap = {};
  for (const [key, value] of Object.entries(results)) {
    if (valid.has(key)) {
      clean[key] = value;
    }
  }
  return clean;
}

export function serializeScenario(row: {
  id: string;
  trainingSessionId: string;
  createdById: string | null;
  createdBy: {
    firstName: string | null;
    lastName: string | null;
    email: string;
  } | null;
  groupId: string | null;
  position: number;
  title: string;
  theme: string;
  description: string | null;
  expectedCriteria: unknown;
  targetTechniqueIds: string[];
  source: string;
  createdAt: Date;
  updatedAt: Date;
}): PracticeScenarioItem {
  const source: PracticeSource =
    row.source === PRACTICE_SOURCE.AI || row.source === PRACTICE_SOURCE.LIBRARY
      ? row.source
      : PRACTICE_SOURCE.MANUAL;
  return {
    id: row.id,
    trainingSessionId: row.trainingSessionId,
    createdById: row.createdById,
    createdByName: row.createdBy ? formatFormateurName(row.createdBy) : null,
    groupId: row.groupId,
    position: row.position,
    title: row.title,
    theme: row.theme,
    description: row.description,
    expectedCriteria: parseExpectedCriteria(row.expectedCriteria),
    targetTechniqueIds: row.targetTechniqueIds,
    source,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeEvaluation(row: {
  id: string;
  scenarioId: string;
  inscriptionId: string;
  evaluatorId: string | null;
  evaluator: {
    firstName: string | null;
    lastName: string | null;
    email: string;
  } | null;
  role: string | null;
  status: string;
  sectionResults: unknown;
  validatedTechniqueIds: string[];
  globalObservation: string | null;
  evaluatedAt: Date | null;
  updatedAt: Date;
}): PracticeEvaluationItem {
  const status: PracticeEvaluationStatus =
    row.status === PRACTICE_EVALUATION_STATUS.VALIDE ||
    row.status === PRACTICE_EVALUATION_STATUS.A_REVOIR
      ? row.status
      : PRACTICE_EVALUATION_STATUS.BROUILLON;
  return {
    id: row.id,
    scenarioId: row.scenarioId,
    inscriptionId: row.inscriptionId,
    evaluatorId: row.evaluatorId,
    evaluatorName: row.evaluator ? formatFormateurName(row.evaluator) : null,
    role: (row.role as PracticeRole | null) ?? null,
    status,
    sectionResults: parseSectionResults(row.sectionResults),
    validatedTechniqueIds: row.validatedTechniqueIds,
    globalObservation: row.globalObservation,
    evaluatedAt: row.evaluatedAt ? row.evaluatedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeFollowUp(row: {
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
  updatedAt: Date;
}): TraineePracticeFollowUpItem {
  return {
    id: row.id,
    inscriptionId: row.inscriptionId,
    attendedAllPhases: row.attendedAllPhases,
    performedAllWorkshops: row.performedAllWorkshops,
    participatedInScenario: row.participatedInScenario,
    primaryScenarioTheme: row.primaryScenarioTheme,
    certificateDelivered: row.certificateDelivered,
    workshopTechniqueIds: row.workshopTechniqueIds,
    allTechniquesValidated: row.allTechniquesValidated,
    fiseObservations: row.fiseObservations,
    updatedAt: row.updatedAt.toISOString(),
  };
}
