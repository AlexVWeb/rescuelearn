"use server";

import { randomInt } from "node:crypto";
import dayjs from "dayjs";
import { requireOrganisme, getTenantPrisma } from "@/lib/context";
import { Inscription, Slot } from "@prisma/client";
import { SESSION_STATUS } from "../types";
import {
  FORMATEUR_NAME_SELECT,
  resolveAssignedFormateurIds,
  resolveSessionFormateurName,
} from "../lib/formateurs";

function isSessionClosed(status: string) {
  return (
    status === SESSION_STATUS.TERMINEE || status === SESSION_STATUS.ANNULEE
  );
}

function generatePin() {
  return randomInt(100000, 1000000).toString();
}

type Tenant = Awaited<ReturnType<typeof getTenantPrisma>>;

// Hors validation, l'origine de la signature n'a plus de sens
function statusUpdate(status: string) {
  return status === "validé" ? { status } : { status, signedVia: null };
}

// Seuls les émargements sans origine passent à "formateur" : une signature
// faite par le stagiaire (portail, PIN) garde sa preuve d'origine
async function markValidatedByFormateur(
  tenant: Tenant,
  where: { slotId: string; inscriptionId?: string }
) {
  await tenant.emargement.updateMany({
    where: { ...where, status: "validé", signedVia: null },
    data: { signedVia: "formateur", validatedAt: new Date() },
  });
}

export async function generateSlotPin(slotId: string) {
  const user = await requireOrganisme();
  const tenant = await getTenantPrisma();

  // On cherche le créneau. L'extension filtrera la session d'entraînement par organismeId
  const slot = await tenant.slot.findUnique({
    where: { id: slotId },
    include: {
      trainingSession: {
        include: {
          formateur: { select: FORMATEUR_NAME_SELECT },
          formateurs: {
            select: { userId: true, user: { select: FORMATEUR_NAME_SELECT } },
          },
        },
      },
    },
  });

  // Si l'extension fonctionne sur trainingSession via l'include,
  // slot.trainingSession sera null ou l'include échouera si l'organisme ne correspond pas.
  // Par sécurité et clarté, on garde la vérification explicite.
  if (!slot || slot.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Créneau introuvable ou non autorisé");
  }

  if (isSessionClosed(slot.trainingSession.status)) {
    throw new Error("Impossible de modifier une session clôturée");
  }

  const pin = generatePin();
  const now = dayjs().toDate();

  const inscriptions = await tenant.inscription.findMany({
    where: { trainingSessionId: slot.trainingSessionId },
  });
  const formateurIds = resolveAssignedFormateurIds(slot.trainingSession);

  await tenant.$transaction([
    ...inscriptions.map((inscription: Inscription) =>
      tenant.emargement.upsert({
        where: {
          inscriptionId_slotId: { inscriptionId: inscription.id, slotId },
        },
        update: { validationCode: pin, codeSentAt: now },
        create: {
          inscriptionId: inscription.id,
          slotId,
          validationCode: pin,
          codeSentAt: now,
        },
      })
    ),
    ...formateurIds.map((formateurId) => {
      const formateurName = resolveSessionFormateurName(
        formateurId,
        slot.trainingSession
      );
      return tenant.formateurEmargement.upsert({
        where: { userId_slotId: { userId: formateurId, slotId } },
        update: { validationCode: pin, codeSentAt: now },
        create: {
          userId: formateurId,
          slotId,
          ...(formateurName ? { formateurName } : {}),
          validationCode: pin,
          codeSentAt: now,
        },
      });
    }),
  ]);

  return pin;
}

export async function generateSessionPin(sessionId: string) {
  const user = await requireOrganisme();
  const tenant = await getTenantPrisma();

  const session = await tenant.trainingSession.findUnique({
    where: { id: sessionId },
    include: {
      slots: true,
      formateur: { select: FORMATEUR_NAME_SELECT },
      formateurs: {
        select: { userId: true, user: { select: FORMATEUR_NAME_SELECT } },
      },
    },
  });

  if (!session || session.organismeId !== user.organismeId) {
    throw new Error("Session introuvable ou non autorisée");
  }

  if (isSessionClosed(session.status)) {
    throw new Error("Impossible de modifier une session clôturée");
  }

  const pinBySlot = Object.fromEntries(
    session.slots.map((slot: Slot) => [slot.id, generatePin()])
  );

  const inscriptions = await tenant.inscription.findMany({
    where: { trainingSessionId: sessionId },
  });
  const formateurIds = resolveAssignedFormateurIds(session);

  const now = dayjs().toDate();

  await tenant.$transaction([
    ...inscriptions.flatMap((ins: Inscription) =>
      session.slots.map((slot: Slot) =>
        tenant.emargement.upsert({
          where: {
            inscriptionId_slotId: { inscriptionId: ins.id, slotId: slot.id },
          },
          update: { validationCode: pinBySlot[slot.id], codeSentAt: now },
          create: {
            inscriptionId: ins.id,
            slotId: slot.id,
            validationCode: pinBySlot[slot.id],
            codeSentAt: now,
          },
        })
      )
    ),
    ...formateurIds.flatMap((formateurId) => {
      const formateurName = resolveSessionFormateurName(formateurId, session);
      return session.slots.map((slot: Slot) =>
        tenant.formateurEmargement.upsert({
          where: { userId_slotId: { userId: formateurId, slotId: slot.id } },
          update: { validationCode: pinBySlot[slot.id], codeSentAt: now },
          create: {
            userId: formateurId,
            slotId: slot.id,
            ...(formateurName ? { formateurName } : {}),
            validationCode: pinBySlot[slot.id],
            codeSentAt: now,
          },
        })
      );
    }),
  ]);

  return pinBySlot;
}

export async function updateEmargementStatus(
  inscriptionId: string,
  slotId: string,
  status: string
) {
  const user = await requireOrganisme();
  const tenant = await getTenantPrisma();

  const inscription = await tenant.inscription.findUnique({
    where: { id: inscriptionId },
    include: { trainingSession: true },
  });

  if (
    !inscription ||
    inscription.trainingSession.organismeId !== user.organismeId
  ) {
    throw new Error("Inscription introuvable ou non autorisée");
  }

  if (isSessionClosed(inscription.trainingSession.status)) {
    throw new Error("Impossible de modifier une session clôturée");
  }

  const emargement = await tenant.emargement.upsert({
    where: { inscriptionId_slotId: { inscriptionId, slotId } },
    update: statusUpdate(status),
    create: { inscriptionId, slotId, status },
  });

  if (status === "validé") {
    await markValidatedByFormateur(tenant, { inscriptionId, slotId });
    await tenant.inscription.update({
      where: { id: inscriptionId },
      data: { status: "présent" },
    });
  }

  return emargement;
}

export async function bulkUpdateEmargementStatus(
  slotId: string,
  status: string
) {
  const user = await requireOrganisme();
  const tenant = await getTenantPrisma();

  const slot = await tenant.slot.findUnique({
    where: { id: slotId },
    include: { trainingSession: true },
  });

  if (!slot || slot.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Créneau introuvable ou non autorisé");
  }

  if (isSessionClosed(slot.trainingSession.status)) {
    throw new Error("Impossible de modifier une session clôturée");
  }

  const inscriptions = await tenant.inscription.findMany({
    where: { trainingSessionId: slot.trainingSessionId },
  });

  const results = await tenant.$transaction(
    inscriptions.map((ins: Inscription) =>
      tenant.emargement.upsert({
        where: { inscriptionId_slotId: { inscriptionId: ins.id, slotId } },
        update: statusUpdate(status),
        create: { inscriptionId: ins.id, slotId, status },
      })
    )
  );

  if (status === "validé" && inscriptions.length > 0) {
    await markValidatedByFormateur(tenant, { slotId });
    await tenant.inscription.updateMany({
      where: {
        id: { in: inscriptions.map((ins: Inscription) => ins.id) },
      },
      data: { status: "présent" },
    });
  }

  return results;
}
