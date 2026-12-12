import {
  EMARGEMENT_STATUS,
  type Emargement,
  type EmargementStatus,
  type FormateurEmargement,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "../types";

export interface FormateurName {
  lastName: string | null;
  firstName: string | null;
}

export interface FormateurEmargementRow {
  user: SessionFormateurUser;
  /** Formateur retiré de la session (ou compte supprimé) après avoir déjà émargé */
  isRemoved: boolean;
}

export interface SessionFormateurScope {
  formateurId?: string | null;
  formateurs?: ReadonlyArray<{ userId: string }>;
}

const DELETED_FORMATEUR_PREFIX = "deleted:";

export function formatFormateurName(f: FormateurName): string {
  return `${f.lastName ?? ""} ${f.firstName ?? ""}`.trim();
}

export function formatFormateurSnapshotName(
  user: FormateurName & { email?: string | null }
): string {
  return formatFormateurName(user) || user.email?.trim() || "";
}

export const FORMATEUR_NAME_SELECT = {
  firstName: true,
  lastName: true,
  email: true,
} as const;

export type FormateurNameRecord = {
  firstName: string | null;
  lastName: string | null;
  email: string;
};

export function resolveSessionFormateurName(
  userId: string,
  session: {
    formateurId?: string | null;
    formateur?: FormateurNameRecord | null;
    formateurs?: ReadonlyArray<{
      userId: string;
      user?: FormateurNameRecord | null;
    }>;
  }
): string | null {
  const match = session.formateurs?.find((f) => f.userId === userId)?.user;
  const record =
    match ?? (session.formateurId === userId ? session.formateur : null);
  if (!record) return null;
  return formatFormateurSnapshotName(record) || null;
}

/**
 * Source de vérité unique pour les formateurs affectés à une session :
 * utilise la table de jointure `formateurs`, et ne retombe sur le propriétaire
 * (`formateurId`) que si la liste des formateurs affectés est vide.
 */
export function resolveAssignedFormateurIds(
  session: SessionFormateurScope
): string[] {
  const fromJoin = (session.formateurs ?? []).map((f) => f.userId);
  if (fromJoin.length > 0) return [...new Set(fromJoin)];
  return session.formateurId ? [session.formateurId] : [];
}

export function isAssignedFormateur(
  userId: string,
  session: SessionFormateurScope
): boolean {
  return resolveAssignedFormateurIds(session).includes(userId);
}

/**
 * Les générateurs PDF attendent un seul `{ lastName, firstName }` et affichent
 * `${lastName} ${firstName}`. On y concatène tous les formateurs affectés ;
 * repli sur `fallback` (utilisateur connecté) si aucun nom exploitable.
 */
export function toPdfFormateur(
  formateurs: FormateurName[],
  fallback: FormateurName
): FormateurName {
  const names = formateurs.map(formatFormateurName).filter(Boolean);
  if (names.length === 0) return fallback;
  return { lastName: names.join(", "), firstName: null };
}

function resolveRowKey(em: FormateurEmargement): string | null {
  if (em.userId) return em.userId;
  const snapshot = em.formateurName?.trim();
  if (!snapshot) return null;
  return `${DELETED_FORMATEUR_PREFIX}${snapshot}`;
}

/**
 * Construit la liste ordonnée des lignes formateurs pour l'émargement :
 * d'abord les formateurs affectés (dédupliqués), puis d'éventuels formateurs
 * historiques retirés (ou comptes supprimés conservés via `formateurName`)
 * qui ont déjà un émargement enregistré (hors en_attente).
 */
export function buildFormateurEmargementRows(
  assignedFormateurs: readonly SessionFormateurUser[],
  slots: readonly Slot[]
): FormateurEmargementRow[] {
  const seen = new Set<string>();
  const rows: FormateurEmargementRow[] = [];

  for (const user of assignedFormateurs) {
    if (seen.has(user.id)) continue;
    seen.add(user.id);
    rows.push({ user, isRemoved: false });
  }

  for (const slot of slots) {
    for (const em of slot.formateurEmargements ?? []) {
      if (em.status === EMARGEMENT_STATUS.EN_ATTENTE) continue;

      const rowKey = resolveRowKey(em);
      if (!rowKey || seen.has(rowKey)) continue;

      if (em.user) {
        seen.add(rowKey);
        rows.push({ user: em.user, isRemoved: true });
      } else if (em.formateurName?.trim()) {
        seen.add(rowKey);
        rows.push({
          user: {
            id: rowKey,
            firstName: null,
            lastName: em.formateurName.trim(),
            email: "",
          },
          isRemoved: true,
        });
      }
    }
  }

  return rows;
}

export function getFormateurEmargementStatus(
  slot: Slot,
  rowUserId: string
): EmargementStatus {
  const found = slot.formateurEmargements?.find((e) => {
    if (rowUserId.startsWith(DELETED_FORMATEUR_PREFIX)) {
      return resolveRowKey(e) === rowUserId;
    }
    return e.userId === rowUserId;
  });
  return found?.status ?? EMARGEMENT_STATUS.EN_ATTENTE;
}

export function getSlotPin(
  inscriptions: readonly Inscription[],
  slot: Slot
): string | null {
  for (const inscription of inscriptions) {
    const found = inscription.emargements?.find(
      (e: Emargement) => e.slotId === slot.id && e.validationCode
    );
    if (found?.validationCode) return found.validationCode;
  }
  const formateurFound = slot.formateurEmargements?.find(
    (e) => e.validationCode
  );
  return formateurFound?.validationCode ?? null;
}
