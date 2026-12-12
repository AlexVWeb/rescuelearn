import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { assertAttestationsNotSigned } from "@/lib/attestation-signature";
import { formatFormateurSnapshotName } from "../lib/formateurs";
import {
  CreateTrainingSessionInput,
  UpdateTrainingSessionInput,
} from "../types";

const USER_SUMMARY = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

async function areMembers(userIds: string[], organismeId: string) {
  const members = await prisma.member.findMany({
    where: { organizationId: organismeId, userId: { in: userIds } },
    select: { userId: true },
  });
  const memberIds = new Set(members.map((m) => m.userId));
  return userIds.every((userId) => memberIds.has(userId));
}

export class TrainingSessionService {
  static async createSession(
    data: CreateTrainingSessionInput,
    organismeId: string,
    formateurId: string
  ) {
    if (
      data.responsablePedagogiqueId &&
      !(await areMembers([data.responsablePedagogiqueId], organismeId))
    ) {
      throw new Error("Responsable pédagogique invalide pour cet organisme");
    }

    return prisma.trainingSession.create({
      data: {
        ...data,
        organismeId,
        formateurId,
        formateurs: { create: { userId: formateurId } },
      },
    });
  }

  static async updateSession(
    id: string,
    data: UpdateTrainingSessionInput,
    organismeId: string
  ) {
    const session = await prisma.trainingSession.findFirst({
      where: { id, organismeId },
    });
    if (!session) throw new Error("Session introuvable");

    const isClosed =
      session.status === "terminée" || session.status === "annulée";

    if (isClosed) {
      // Si la session est clôturée, on vérifie qu'aucun autre champ significatif n'a été modifié
      // Fonction helper pour comparer deux dates au niveau du jour (YYYY-MM-DD) ou nullité
      const areDatesEqual = (
        d1: Date | null | undefined,
        d2: Date | null | undefined
      ) => {
        if (!d1 && !d2) return true;
        if (!d1 || !d2) return false;
        return (
          new Date(d1).toISOString().substring(0, 10) ===
          new Date(d2).toISOString().substring(0, 10)
        );
      };

      const hasOtherChanges =
        (data.title !== undefined && data.title !== session.title) ||
        (data.type !== undefined && data.type !== session.type) ||
        (data.location !== undefined && data.location !== session.location) ||
        (data.maxTrainees !== undefined &&
          data.maxTrainees !== session.maxTrainees) ||
        (data.isFC !== undefined && data.isFC !== session.isFC) ||
        (data.startDate !== undefined &&
          !areDatesEqual(data.startDate, session.startDate)) ||
        (data.endDate !== undefined &&
          !areDatesEqual(data.endDate, session.endDate)) ||
        (data.responsablePedagogiqueId !== undefined &&
          (data.responsablePedagogiqueId ?? null) !==
            (session.responsablePedagogiqueId ?? null));

      if (hasOtherChanges) {
        throw new Error(
          "Seul le statut peut être modifié sur une session clôturée"
        );
      }
    }

    if (
      data.responsablePedagogiqueId &&
      data.responsablePedagogiqueId !== session.responsablePedagogiqueId &&
      !(await areMembers([data.responsablePedagogiqueId], organismeId))
    ) {
      throw new Error("Responsable pédagogique invalide pour cet organisme");
    }

    // Validation des transitions de statut
    if (data.status && data.status !== session.status) {
      if (session.status === "terminée" && data.status === "planifiée") {
        throw new Error(
          "Impossible de faire repasser une session terminée au statut planifiée"
        );
      }
    }

    return prisma.trainingSession.update({
      where: { id },
      data,
    });
  }

  static async deleteSession(id: string, organismeId: string) {
    const session = await prisma.trainingSession.findFirst({
      where: { id, organismeId },
    });
    if (!session) throw new Error("Session introuvable");

    if (session.status === "terminée") {
      throw new Error("Impossible de supprimer une session terminée");
    }
    // Sinon la cascade supprimerait les lignes, pas les PDF signés sur R2
    await assertAttestationsNotSigned(id);

    // La cascade Prisma supprime les lignes, pas les fichiers R2
    const documents = await prisma.sessionDocument.findMany({
      where: { trainingSessionId: id },
      select: { fileKey: true },
    });

    const deleted = await prisma.trainingSession.delete({
      where: { id },
    });

    if (documents.length > 0) {
      const { deleteFile } = await import("@/lib/r2");
      const results = await Promise.allSettled(
        documents.map(({ fileKey }) => deleteFile(fileKey))
      );
      const failures = results.filter((r) => r.status === "rejected").length;
      if (failures > 0) {
        logger.error(
          `Suppression de session ${id} : ${failures} support(s) R2 non supprimé(s)`
        );
      }
    }

    return deleted;
  }

  static async getSessionById(id: string, organismeId: string) {
    const session = await prisma.trainingSession.findFirst({
      where: { id, organismeId },
      include: {
        slots: {
          orderBy: { date: "asc" },
          include: {
            formateurEmargements: {
              include: { user: { select: USER_SUMMARY } },
            },
          },
        },
        inscriptions: {
          include: {
            trainee: true,
            emargements: true,
          },
        },
        formateurs: {
          orderBy: { createdAt: "asc" },
          include: { user: { select: USER_SUMMARY } },
        },
        responsablePedagogique: { select: USER_SUMMARY },
        groups: {
          orderBy: { position: "asc" },
        },
        documents: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!session) throw new Error("Session introuvable");

    // Le hash du lien d'accès ne quitte pas le serveur : seul son existence compte
    return {
      ...session,
      inscriptions: session.inscriptions.map(
        ({ accessTokenHash, ...inscription }) => ({
          ...inscription,
          hasAccessLink: accessTokenHash !== null,
        })
      ),
    };
  }

  static async setFormateurs(
    id: string,
    userIds: string[],
    organismeId: string
  ) {
    const session = await prisma.trainingSession.findFirst({
      where: { id, organismeId },
    });
    if (!session) throw new Error("Session introuvable");

    if (session.status === "terminée" || session.status === "annulée") {
      throw new Error(
        "Impossible de modifier les formateurs d'une session clôturée"
      );
    }
    await assertAttestationsNotSigned(id);

    const uniqueIds = [...new Set(userIds)];
    if (uniqueIds.length === 0) {
      throw new Error("Au moins un formateur doit être affecté");
    }

    const members = await prisma.member.findMany({
      where: { organizationId: organismeId, userId: { in: uniqueIds } },
      select: {
        userId: true,
        user: { select: { firstName: true, lastName: true, email: true } },
      },
    });
    const memberById = new Map(members.map((m) => [m.userId, m.user]));
    if (!uniqueIds.every((userId) => memberById.has(userId))) {
      throw new Error("Formateur invalide pour cet organisme");
    }

    // Récupère les créneaux ayant déjà un PIN actif afin de le propager
    // aux nouveaux formateurs sans invalider le code déjà communiqué.
    const slotsWithActivePin = await prisma.slot.findMany({
      where: { trainingSessionId: id },
      select: {
        id: true,
        emargements: {
          where: { validationCode: { not: null } },
          select: { validationCode: true, codeSentAt: true },
          take: 1,
        },
        formateurEmargements: {
          where: { validationCode: { not: null } },
          select: { validationCode: true, codeSentAt: true },
          take: 1,
        },
      },
    });

    const activePinOps = slotsWithActivePin.flatMap((slot) => {
      const active = slot.emargements[0] ?? slot.formateurEmargements[0];
      if (!active?.validationCode) return [];
      return [
        prisma.formateurEmargement.createMany({
          data: uniqueIds.map((userId) => {
            const u = memberById.get(userId);
            return {
              slotId: slot.id,
              userId,
              formateurName: u ? formatFormateurSnapshotName(u) || null : null,
              validationCode: active.validationCode,
              codeSentAt: active.codeSentAt,
            };
          }),
          skipDuplicates: true,
        }),
        prisma.formateurEmargement.updateMany({
          where: {
            slotId: slot.id,
            userId: { in: uniqueIds },
            validationCode: null,
          },
          data: {
            validationCode: active.validationCode,
            codeSentAt: active.codeSentAt,
          },
        }),
      ];
    });

    await prisma.$transaction([
      prisma.trainingSessionFormateur.deleteMany({
        where: { trainingSessionId: id, userId: { notIn: uniqueIds } },
      }),
      prisma.trainingSessionFormateur.createMany({
        data: uniqueIds.map((userId) => ({ trainingSessionId: id, userId })),
        skipDuplicates: true,
      }),
      // Nettoie les lignes en attente des formateurs retirés…
      prisma.formateurEmargement.deleteMany({
        where: {
          slot: { trainingSessionId: id },
          userId: { notIn: uniqueIds },
          status: "en_attente",
        },
      }),
      // …et efface le PIN de leurs lignes déjà enregistrées (absent/validé)
      // afin qu'un formateur retiré ne puisse plus signer par code PIN.
      prisma.formateurEmargement.updateMany({
        where: {
          slot: { trainingSessionId: id },
          userId: { notIn: uniqueIds },
        },
        data: { validationCode: null, codeSentAt: null },
      }),
      ...activePinOps,
      // Les groupes dont le référent est retiré de la session perdent leur référent
      prisma.trainingGroup.updateMany({
        where: { trainingSessionId: id, formateurId: { notIn: uniqueIds } },
        data: { formateurId: null },
      }),
    ]);
  }

  static async listAssignableFormateurs(organismeId: string) {
    const members = await prisma.member.findMany({
      where: { organizationId: organismeId },
      select: {
        user: { select: USER_SUMMARY },
      },
      orderBy: { user: { lastName: "asc" } },
    });
    return members.map((m) => m.user);
  }
}
