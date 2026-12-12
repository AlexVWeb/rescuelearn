"use server";

import dayjs from "dayjs";
import { prisma } from "@/lib/prisma";
import {
  markEmargementSigned,
  markFormateurEmargementSigned,
} from "@/lib/emargement-sign";
import {
  assertNotRateLimited,
  getClientIp,
  registerFailure,
  type RateLimitRule,
} from "@/lib/rate-limit";
import { EMARGEMENT_STATUS, SESSION_STATUS } from "../types";
import {
  formatFormateurSnapshotName,
  isAssignedFormateur,
} from "../lib/formateurs";

// Actions appelées sans authentification depuis /validation.
// Chaque action revérifie le PIN côté serveur : un emargementId seul ne suffit
// jamais, et aucune donnée d'identification (date de naissance, e-mail) ne quitte le serveur.

const PIN_PATTERN = /^\d{6}$/;
const MIN_PREFIX_LENGTH = 3;
const FAILURE_WINDOW_SECONDS = 15 * 60;

// Généreux : une salle entière partage souvent la même IP publique
function pinRule(ip: string): RateLimitRule {
  return {
    key: `validation:pin:${ip}`,
    max: 30,
    windowSeconds: FAILURE_WINDOW_SECONDS,
  };
}

function stableIdsKey(items: ReadonlyArray<{ id: string }>): string {
  return items
    .map((item) => item.id)
    .sort()
    .join(",");
}

// Clé fondée sur le PIN + les IDs correspondants (insensible aux variantes de préfixe)
function dobRule(
  pin: string,
  matched: ReadonlyArray<{ id: string }>
): RateLimitRule {
  return {
    key: `validation:dob:${pin}:${stableIdsKey(matched)}`,
    max: 5,
    windowSeconds: FAILURE_WINDOW_SECONDS,
  };
}

// Clé fondée sur le PIN + les IDs des formateurs correspondants
function emailRule(
  pin: string,
  matched: ReadonlyArray<{ id: string }>
): RateLimitRule {
  return {
    key: `validation:email:${pin}:${stableIdsKey(matched)}`,
    max: 5,
    windowSeconds: FAILURE_WINDOW_SECONDS,
  };
}

function normalizeString(str: string): string {
  return str.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

function normalizePrefix(lastNamePrefix: string): string {
  const prefix = normalizeString(lastNamePrefix);
  if (prefix.length < MIN_PREFIX_LENGTH) {
    throw new Error("Saisissez les 3 premières lettres de votre nom.");
  }
  return prefix;
}

function formatDob(dateOfBirth: string | null | undefined): string | null {
  return dateOfBirth ? dayjs(dateOfBirth).format("YYYY-MM-DD") : null;
}

async function findParticipantsByPin(pin: string) {
  const rule = pinRule(await getClientIp());
  await assertNotRateLimited(rule);

  const openSessionFilter = {
    trainingSession: {
      status: {
        notIn: [SESSION_STATUS.TERMINEE, SESSION_STATUS.ANNULEE],
      },
    },
  };

  const [emargements, rawFormateurEmargements] = PIN_PATTERN.test(pin)
    ? await Promise.all([
        prisma.emargement.findMany({
          where: { validationCode: pin, slot: openSessionFilter },
          include: {
            slot: { include: { trainingSession: true } },
            inscription: { include: { trainee: true } },
          },
        }),
        prisma.formateurEmargement.findMany({
          where: {
            validationCode: pin,
            userId: { not: null },
            slot: openSessionFilter,
          },
          include: {
            slot: {
              include: {
                trainingSession: {
                  include: { formateurs: { select: { userId: true } } },
                },
              },
            },
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        }),
      ])
    : [[], []];

  // Un formateur retiré de la session ne peut plus émarger par code PIN (#4)
  const formateurEmargements = rawFormateurEmargements.filter(
    (
      e
    ): e is typeof e & {
      userId: string;
      user: NonNullable<typeof e.user>;
    } =>
      e.userId !== null &&
      e.user !== null &&
      isAssignedFormateur(e.userId, e.slot.trainingSession)
  );

  if (emargements.length === 0 && formateurEmargements.length === 0) {
    await registerFailure(rule);
    throw new Error("Code PIN invalide");
  }

  return { emargements, formateurEmargements };
}

type PinData = Awaited<ReturnType<typeof findParticipantsByPin>>;
type PinEmargement = PinData["emargements"][number];
type PinFormateurEmargement = PinData["formateurEmargements"][number];

function matchTraineesByPrefix(emargements: PinEmargement[], prefix: string) {
  return emargements.filter((e) =>
    normalizeString(e.inscription.trainee?.lastName || "").startsWith(prefix)
  );
}

function matchFormateursByPrefix(
  formateurEmargements: PinFormateurEmargement[],
  prefix: string
) {
  return formateurEmargements.filter((e) =>
    normalizeString(e.user.lastName || "").startsWith(prefix)
  );
}

function toTraineeEntry(e: PinEmargement) {
  return {
    emargementId: e.id,
    slotLabel: e.slot.label,
    sessionTitle: e.slot.trainingSession.title,
    traineeId: e.inscription.trainee.id,
    firstName: e.inscription.trainee.firstName || "",
    lastName: e.inscription.trainee.lastName || "",
    status: e.status,
  };
}

function toFormateurEntry(e: PinFormateurEmargement) {
  return {
    emargementId: e.id,
    slotLabel: e.slot.label,
    sessionTitle: e.slot.trainingSession.title,
    traineeId: e.user.id,
    firstName: e.user.firstName || "",
    lastName: e.user.lastName || "",
    status: e.status,
    kind: "formateur" as const,
  };
}

export async function getSessionDetailsByPin(pin: string) {
  const { emargements, formateurEmargements } =
    await findParticipantsByPin(pin);
  const first = emargements[0] ?? formateurEmargements[0];

  return {
    sessionTitle: first.slot.trainingSession.title,
    slotLabel: first.slot.label,
  };
}

// - Ambiguïté stagiaire : calculée UNIQUEMENT sur les stagiaires (#1), afin qu'un
//   stagiaire unique sans date de naissance puisse toujours émarger.
// - Formateurs : l'e-mail est TOUJOURS exigé avant d'exposer le nom ou valider (#3).
export async function getTraineesByPinAndName(
  pin: string,
  lastNamePrefix: string
) {
  const prefix = normalizePrefix(lastNamePrefix);
  const { emargements, formateurEmargements } =
    await findParticipantsByPin(pin);

  const matchedTrainees = matchTraineesByPrefix(emargements, prefix);
  const matchedFormateurs = matchFormateursByPrefix(
    formateurEmargements,
    prefix
  );

  const requiresDob = matchedTrainees.length > 1;
  const requiresEmail = matchedFormateurs.length > 0;
  const trainees =
    matchedTrainees.length === 1 ? matchedTrainees.map(toTraineeEntry) : [];

  return requiresEmail
    ? { requiresDob, requiresEmail: true as const, trainees }
    : { requiresDob, trainees };
}

export async function getTraineesByPinNameAndDob(
  pin: string,
  lastNamePrefix: string,
  dateOfBirth: string
) {
  const prefix = normalizePrefix(lastNamePrefix);
  const { emargements } = await findParticipantsByPin(pin);
  const matched = matchTraineesByPrefix(emargements, prefix);

  if (matched.length <= 1) {
    throw new Error("Vérification par date de naissance non requise.");
  }

  const rule = dobRule(pin, matched);
  await assertNotRateLimited(rule);

  const byDob = matched.filter(
    (e) => formatDob(e.inscription.trainee.dateOfBirth) === dateOfBirth
  );
  if (byDob.length === 0) {
    await registerFailure(rule);
    throw new Error("Date de naissance incorrecte.");
  }

  return byDob.map(toTraineeEntry);
}

export async function getFormateursByPinNameAndEmail(
  pin: string,
  lastNamePrefix: string,
  email: string
) {
  const prefix = normalizePrefix(lastNamePrefix);
  const { formateurEmargements } = await findParticipantsByPin(pin);
  const matched = matchFormateursByPrefix(formateurEmargements, prefix);

  if (matched.length === 0) {
    throw new Error("Formateur introuvable pour ce code.");
  }

  const rule = emailRule(pin, matched);
  await assertNotRateLimited(rule);

  const normalized = normalizeEmail(email);
  const byEmail = normalized
    ? matched.filter((e) => normalizeEmail(e.user.email) === normalized)
    : [];
  if (byEmail.length === 0) {
    await registerFailure(rule);
    throw new Error("Adresse e-mail incorrecte.");
  }

  return byEmail.map(toFormateurEntry);
}

export async function validatePresencePublic(input: {
  pin: string;
  emargementId: string;
  lastNamePrefix: string;
  dateOfBirth?: string;
  email?: string;
  kind?: "trainee" | "formateur";
}) {
  const prefix = normalizePrefix(input.lastNamePrefix);
  const { emargements, formateurEmargements } = await findParticipantsByPin(
    input.pin
  );

  if (input.kind === "formateur") {
    const matchedFormateurs = matchFormateursByPrefix(
      formateurEmargements,
      prefix
    );
    const target = matchedFormateurs.find((e) => e.id === input.emargementId);
    if (!target) throw new Error("Formateur introuvable pour ce code.");

    // L'e-mail est TOUJOURS vérifié côté serveur pour un formateur (#3)
    const rule = emailRule(input.pin, matchedFormateurs);
    await assertNotRateLimited(rule);
    const normalized = normalizeEmail(input.email);
    if (!normalized || normalizeEmail(target.user.email) !== normalized) {
      await registerFailure(rule);
      throw new Error("Adresse e-mail incorrecte.");
    }

    // Signature anonyme par PIN : signedById reste null (#3), formateurName figé (#6)
    await markFormateurEmargementSigned(
      target,
      "pin",
      null,
      formatFormateurSnapshotName(target.user) || null
    );
    return { status: EMARGEMENT_STATUS.VALIDE };
  }

  const matchedTrainees = matchTraineesByPrefix(emargements, prefix);
  const target = matchedTrainees.find((e) => e.id === input.emargementId);
  if (!target) throw new Error("Stagiaire introuvable pour ce code.");

  // Ambiguïté calculée uniquement sur les stagiaires (#1)
  if (matchedTrainees.length > 1) {
    const rule = dobRule(input.pin, matchedTrainees);
    await assertNotRateLimited(rule);
    if (
      formatDob(target.inscription.trainee.dateOfBirth) !== input.dateOfBirth
    ) {
      await registerFailure(rule);
      throw new Error("Date de naissance incorrecte.");
    }
  }

  await markEmargementSigned(target, "pin");

  return { status: EMARGEMENT_STATUS.VALIDE };
}
