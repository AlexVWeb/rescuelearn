"use server";

import { z } from "zod";
import { requireOrganisme, getTenantPrisma } from "@/lib/context";
import { hasRole, UserRole } from "@/lib/roles";
import { EMARGEMENT_STATUS, SESSION_STATUS } from "../types";
import {
  FORMATEUR_NAME_SELECT,
  isAssignedFormateur,
  resolveSessionFormateurName,
} from "../lib/formateurs";

const formateurEmargementInputSchema = z.object({
  userId: z.string().min(1),
  slotId: z.string().min(1),
  status: z.enum([
    EMARGEMENT_STATUS.EN_ATTENTE,
    EMARGEMENT_STATUS.VALIDE,
    EMARGEMENT_STATUS.ABSENT,
  ]),
});

function isSessionClosed(status: string) {
  return (
    status === SESSION_STATUS.TERMINEE || status === SESSION_STATUS.ANNULEE
  );
}

function canManageAllFormateurs(roles: unknown): boolean {
  return (
    hasRole(roles, UserRole.ADMIN_ORGANISME) ||
    hasRole(roles, UserRole.SUPER_ADMIN)
  );
}

/**
 * Pointage d'un formateur sur un créneau depuis l'espace authentifié.
 * Règle Qualiopi stricte : un formateur ne modifie que sa propre ligne ;
 * ADMIN_ORGANISME et SUPER_ADMIN peuvent pointer/corriger tous les formateurs.
 */
export async function updateFormateurEmargementStatus(
  userId: string,
  slotId: string,
  status: string
) {
  const currentUser = await requireOrganisme();
  const parsed = formateurEmargementInputSchema.parse({
    userId,
    slotId,
    status,
  });
  const tenant = await getTenantPrisma();

  const slot = await tenant.slot.findUnique({
    where: { id: parsed.slotId },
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

  if (!slot || slot.trainingSession.organismeId !== currentUser.organismeId) {
    throw new Error("Créneau introuvable ou non autorisé");
  }

  if (isSessionClosed(slot.trainingSession.status)) {
    throw new Error("Impossible de modifier une session clôturée");
  }

  if (!isAssignedFormateur(parsed.userId, slot.trainingSession)) {
    throw new Error("Formateur non affecté à cette session");
  }

  const isSelf = parsed.userId === currentUser.id;
  const isAdmin = canManageAllFormateurs(currentUser.roles);
  if (!isSelf && !isAdmin) {
    throw new Error("Vous ne pouvez modifier que votre propre émargement.");
  }

  const formateurName = resolveSessionFormateurName(
    parsed.userId,
    slot.trainingSession
  );

  const updateData =
    parsed.status === EMARGEMENT_STATUS.VALIDE
      ? {
          status: parsed.status,
          ...(formateurName ? { formateurName } : {}),
        }
      : {
          status: parsed.status,
          ...(formateurName ? { formateurName } : {}),
          signedVia: null,
          signedById: null,
          validatedAt: null,
        };

  const emargement = await tenant.formateurEmargement.upsert({
    where: { userId_slotId: { userId: parsed.userId, slotId: parsed.slotId } },
    update: updateData,
    create: {
      userId: parsed.userId,
      slotId: parsed.slotId,
      status: parsed.status,
      ...(formateurName ? { formateurName } : {}),
    },
  });

  if (parsed.status === EMARGEMENT_STATUS.VALIDE) {
    await tenant.formateurEmargement.updateMany({
      where: {
        userId: parsed.userId,
        slotId: parsed.slotId,
        status: EMARGEMENT_STATUS.VALIDE,
        signedVia: null,
      },
      data: {
        signedVia: isSelf ? "self" : "admin",
        signedById: currentUser.id,
        validatedAt: new Date(),
      },
    });
  }

  return emargement;
}
