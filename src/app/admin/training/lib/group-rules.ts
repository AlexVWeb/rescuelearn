import { INSCRIPTION_STATUS, type SessionType } from "../types";

// Ratios apprenants / formateur des référentiels nationaux (RIFP PSC, PSE1, PSE2)
export const GROUP_RULES: Partial<
  Record<SessionType, { maxPerFormateur: number }>
> = {
  PSC: { maxPerFormateur: 10 },
  PSE1: { maxPerFormateur: 12 },
  PSE2: { maxPerFormateur: 12 },
};

// Arrêté du 15 juin 2024, section 2.4 « Encadrement de la formation » (PSE1 / PSE2)
export const PSE_MIN_TRAINEES = 6;
export const PSE_MAX_TRAINEES = 18;
export const PSE_REGULATION_SOURCE = "Arrêté du 15 juin 2024, section 2.4";

export type GroupWarningCode =
  | "over_capacity"
  | "no_formateur"
  | "duplicate_formateur"
  | "not_enough_formateurs"
  | "missing_responsable_pedagogique"
  | "below_min_trainees"
  | "over_max_trainees"
  | "unassigned";

export interface GroupWarning {
  code: GroupWarningCode;
  message: string;
  groupId?: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  formateurId: string | null;
  traineeCount: number;
}

export interface SupervisionRequirement {
  minTrainees?: number;
  maxTrainees?: number;
  maxPerFormateur: number;
  responsablePedagogiqueRequired: number;
  additionalFormateursRequired: number;
  totalStaffRequired: number;
  sourceLabel: string;
}

export function isPseType(type: string): boolean {
  return type === "PSE1" || type === "PSE2";
}

export function getMaxPerGroup(type: string): number | null {
  return GROUP_RULES[type as SessionType]?.maxPerFormateur ?? null;
}

/**
 * Calcule les exigences réglementaires d'encadrement selon le type de session,
 * la modalité (initiale / continue) et l'effectif d'apprenants.
 *
 * PSE1 / PSE2 (Arrêté du 15 juin 2024, section 2.4) :
 * - Initiale  6–12 apprenants : 1 RP + 1 formateur additionnel  = 2 encadrants
 * - Initiale 13–18 apprenants : 1 RP + 2 formateurs additionnels = 3 encadrants
 * - Continue  6–12 apprenants : 1 RP + 0 formateur additionnel  = 1 encadrant
 * - Continue 13–18 apprenants : 1 RP + 1 formateur additionnel  = 2 encadrants
 *
 * PSC : 10 apprenants maximum par formateur.
 */
export function getSupervisionRequirement(
  type: string,
  traineeCount: number,
  isFC = false
): SupervisionRequirement | null {
  if (traineeCount <= 0) return null;

  if (isPseType(type)) {
    const totalStaffRequired = isFC
      ? Math.max(1, Math.ceil(traineeCount / 6) - 1)
      : Math.max(2, Math.ceil(traineeCount / 6));
    return {
      minTrainees: PSE_MIN_TRAINEES,
      maxTrainees: PSE_MAX_TRAINEES,
      maxPerFormateur: 12,
      responsablePedagogiqueRequired: 1,
      additionalFormateursRequired: Math.max(0, totalStaffRequired - 1),
      totalStaffRequired,
      sourceLabel: PSE_REGULATION_SOURCE,
    };
  }

  const max = getMaxPerGroup(type);
  if (max === null) return null;

  const totalStaffRequired = Math.ceil(traineeCount / max);
  return {
    maxPerFormateur: max,
    responsablePedagogiqueRequired: 0,
    additionalFormateursRequired: totalStaffRequired,
    totalStaffRequired,
    sourceLabel: `Référentiel national ${type}`,
  };
}

/**
 * Compte l'effectif d'encadrement distinct (sans double-compter un responsable
 * pédagogique également listé dans les formateurs affectés).
 */
export function countDistinctStaff(
  formateurIds: readonly string[],
  responsablePedagogiqueId?: string | null
): number {
  const ids = new Set(formateurIds.filter(Boolean));
  if (responsablePedagogiqueId) ids.add(responsablePedagogiqueId);
  return ids.size;
}

export function requiredGroupCount(
  type: string,
  traineeCount: number,
  isFC = false
) {
  if (traineeCount === 0) return 0;
  const req = getSupervisionRequirement(type, traineeCount, isFC);
  if (req && isPseType(type)) {
    return req.totalStaffRequired;
  }
  const max = getMaxPerGroup(type);
  return max ? Math.ceil(traineeCount / max) : 1;
}

export function defaultGroupCount(
  type: string,
  traineeCount: number,
  formateurCount: number,
  isFC = false
) {
  return Math.max(
    1,
    formateurCount,
    requiredGroupCount(type, traineeCount, isFC)
  );
}

export function groupName(index: number) {
  return index < 26
    ? `Groupe ${String.fromCharCode(65 + index)}`
    : `Groupe ${index + 1}`;
}

export function isCountedInscription(status: string) {
  return status !== INSCRIPTION_STATUS.ELIMINE;
}

export function formatSupervisionSummary(
  type: string,
  traineeCount: number,
  isFC = false
): string | null {
  const req = getSupervisionRequirement(type, traineeCount, isFC);
  if (!req) return null;

  if (isPseType(type)) {
    const mode = isFC ? "formation continue" : "formation initiale";
    const addLabel =
      req.additionalFormateursRequired === 0
        ? "aucun formateur additionnel"
        : `${req.additionalFormateursRequired} formateur${req.additionalFormateursRequired > 1 ? "s" : ""} additionnel${req.additionalFormateursRequired > 1 ? "s" : ""}`;
    return `${type} (${mode}) : ${req.totalStaffRequired} encadrant${req.totalStaffRequired > 1 ? "s" : ""} minimum (1 responsable pédagogique + ${addLabel})`;
  }

  return `${type} : ${req.totalStaffRequired} formateur${req.totalStaffRequired > 1 ? "s" : ""} minimum (${req.maxPerFormateur} apprenants max/formateur)`;
}

/**
 * Contrôle les ratios réglementaires d'encadrement pour une session (PSC, PSE1, PSE2).
 */
export function checkSupervisionRatio({
  type,
  isFC = false,
  traineeCount,
  formateurIds,
  formateurCount,
  responsablePedagogiqueId,
}: {
  type: string;
  isFC?: boolean;
  traineeCount: number;
  formateurIds?: readonly string[];
  formateurCount?: number;
  responsablePedagogiqueId?: string | null;
}): GroupWarning[] {
  const req = getSupervisionRequirement(type, traineeCount, isFC);
  if (!req) return [];

  const warnings: GroupWarning[] = [];
  const totalStaff = formateurIds
    ? countDistinctStaff(formateurIds, responsablePedagogiqueId)
    : (formateurCount ?? 0);

  if (isPseType(type)) {
    const mode = isFC ? "formation continue" : "formation initiale";

    if (req.minTrainees !== undefined && traineeCount < req.minTrainees) {
      warnings.push({
        code: "below_min_trainees",
        message: `Effectif inférieur au minimum réglementaire : ${traineeCount} apprenant${traineeCount > 1 ? "s" : ""} en ${type} (minimum ${req.minTrainees} apprenants — ${req.sourceLabel}).`,
      });
    }

    if (req.maxTrainees !== undefined && traineeCount > req.maxTrainees) {
      warnings.push({
        code: "over_max_trainees",
        message: `Effectif supérieur au plafond réglementaire : ${traineeCount} apprenants en ${type} (maximum ${req.maxTrainees} apprenants par session — ${req.sourceLabel}).`,
      });
    }

    if (
      responsablePedagogiqueId !== undefined &&
      !responsablePedagogiqueId &&
      req.responsablePedagogiqueRequired > 0
    ) {
      warnings.push({
        code: "missing_responsable_pedagogique",
        message: `Aucun responsable pédagogique désigné pour cette session ${type} (1 responsable pédagogique requis — ${req.sourceLabel}).`,
      });
    }

    if (totalStaff < req.totalStaffRequired) {
      const addPart =
        req.additionalFormateursRequired > 0
          ? ` + ${req.additionalFormateursRequired} formateur${req.additionalFormateursRequired > 1 ? "s" : ""} additionnel${req.additionalFormateursRequired > 1 ? "s" : ""}`
          : "";
      warnings.push({
        code: "not_enough_formateurs",
        message: `Encadrement insuffisant en ${type} (${mode}) : ${traineeCount} apprenant${traineeCount > 1 ? "s" : ""} nécessite${traineeCount > 1 ? "nt" : ""} au minimum ${req.totalStaffRequired} encadrant${req.totalStaffRequired > 1 ? "s" : ""} (1 responsable pédagogique${addPart}), ${totalStaff} affecté${totalStaff > 1 ? "s" : ""}.`,
      });
    }

    return warnings;
  }

  if (totalStaff < req.totalStaffRequired) {
    warnings.push({
      code: "not_enough_formateurs",
      message: `${traineeCount} apprenants en ${type} nécessitent ${req.totalStaffRequired} formateur${req.totalStaffRequired > 1 ? "s" : ""} (${req.maxPerFormateur} max/formateur), ${totalStaff} affecté(s).`,
    });
  }

  return warnings;
}

export function checkGroups({
  type,
  isFC = false,
  groups,
  formateurCount,
  formateurIds,
  responsablePedagogiqueId,
  unassignedCount,
}: {
  type: string;
  isFC?: boolean;
  groups: GroupSummary[];
  formateurCount: number;
  formateurIds?: readonly string[];
  responsablePedagogiqueId?: string | null;
  unassignedCount: number;
}): GroupWarning[] {
  const warnings: GroupWarning[] = [];
  const max = getMaxPerGroup(type);

  for (const group of groups) {
    if (max && group.traineeCount > max) {
      warnings.push({
        code: "over_capacity",
        groupId: group.id,
        message: `${group.name} : ${group.traineeCount} apprenants pour ${max} maximum par formateur (${type}).`,
      });
    }
    if (!group.formateurId) {
      warnings.push({
        code: "no_formateur",
        groupId: group.id,
        message: `${group.name} n'a pas de formateur référent.`,
      });
    }
  }

  const referents = groups.map((g) => g.formateurId).filter(Boolean);
  if (new Set(referents).size < referents.length) {
    warnings.push({
      code: "duplicate_formateur",
      message: "Un même formateur est référent de plusieurs groupes.",
    });
  }

  const total =
    groups.reduce((sum, g) => sum + g.traineeCount, 0) + unassignedCount;
  warnings.push(
    ...checkSupervisionRatio({
      type,
      isFC,
      traineeCount: total,
      formateurIds,
      formateurCount,
      responsablePedagogiqueId,
    })
  );

  if (groups.length > 0 && unassignedCount > 0) {
    warnings.push({
      code: "unassigned",
      message: `${unassignedCount} apprenant(s) sans groupe.`,
    });
  }

  return warnings;
}

export type GroupStrategy = "random" | "alphabetical" | "mixAges";

export const GROUP_STRATEGY_LABELS: Record<GroupStrategy, string> = {
  random: "Aléatoire",
  alphabetical: "Ordre alphabétique",
  mixAges: "Mélanger les âges",
};

export interface GroupableTrainee {
  inscriptionId: string;
  lastName: string;
  firstName: string;
  age: number | null;
}

export interface GroupDraft {
  name: string;
  formateurId: string | null;
  inscriptionIds: string[];
}

export function balancedSizes(total: number, count: number) {
  const base = Math.floor(total / count);
  const extra = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

function compareNames(a: GroupableTrainee, b: GroupableTrainee) {
  return (
    a.lastName.localeCompare(b.lastName, "fr") ||
    a.firstName.localeCompare(b.firstName, "fr")
  );
}

function shuffle<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildGroups(
  trainees: GroupableTrainee[],
  formateurIds: string[],
  {
    count,
    strategy,
    random = Math.random,
  }: { count: number; strategy: GroupStrategy; random?: () => number }
): GroupDraft[] {
  const n = Math.max(1, count);
  const groups: GroupDraft[] = Array.from({ length: n }, (_, i) => ({
    name: groupName(i),
    formateurId: formateurIds[i] ?? null,
    inscriptionIds: [],
  }));

  if (strategy === "mixAges") {
    // Serpentin A→Z puis Z→A : chaque groupe reçoit des âges variés
    const byAge = [...trainees].sort(
      (a, b) =>
        (a.age ?? Number.MAX_SAFE_INTEGER) - (b.age ?? Number.MAX_SAFE_INTEGER)
    );
    byAge.forEach((t, i) => {
      const offset = i % n;
      const index = Math.floor(i / n) % 2 === 0 ? offset : n - 1 - offset;
      groups[index].inscriptionIds.push(t.inscriptionId);
    });
    return groups;
  }

  const ordered =
    strategy === "alphabetical"
      ? [...trainees].sort(compareNames)
      : shuffle(trainees, random);
  let cursor = 0;
  balancedSizes(ordered.length, n).forEach((size, i) => {
    groups[i].inscriptionIds = ordered
      .slice(cursor, cursor + size)
      .map((t) => t.inscriptionId);
    cursor += size;
  });
  return groups;
}
