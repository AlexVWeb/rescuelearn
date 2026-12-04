"use server";

import { prisma } from "@/lib/prisma";
import { requireOrganisme } from "@/lib/context";
import { SESSION_STATUS } from "../types";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_SOURCE,
  getValidTechniqueIdsForSessionType,
} from "@/lib/training/practice-grids";
import {
  createPracticeScenarioSchema,
  updatePracticeScenarioSchema,
  upsertPracticeEvaluationSchema,
  upsertTraineeFollowUpSchema,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type SessionPracticeData,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";
import {
  USER_NAME_SELECT,
  sanitizeSectionResults,
  sanitizeTechniqueIds,
  serializeEvaluation,
  serializeFollowUp,
  serializeScenario,
} from "./practice-serializers";

const CLOSED_ERROR = "Impossible de modifier une session clôturée";

function isSessionClosed(status: string) {
  return (
    status === SESSION_STATUS.TERMINEE || status === SESSION_STATUS.ANNULEE
  );
}

async function getEditableSession(sessionId: string) {
  const user = await requireOrganisme();
  const session = await prisma.trainingSession.findFirst({
    where: { id: sessionId, organismeId: user.organismeId },
    select: {
      id: true,
      type: true,
      status: true,
      organismeId: true,
      groups: { select: { id: true } },
    },
  });
  if (!session) throw new Error("Session introuvable");
  if (isSessionClosed(session.status)) throw new Error(CLOSED_ERROR);
  return { user, session };
}

export async function getSessionPracticeData(
  sessionId: string
): Promise<SessionPracticeData> {
  const user = await requireOrganisme();
  const session = await prisma.trainingSession.findFirst({
    where: { id: sessionId, organismeId: user.organismeId },
    select: { id: true },
  });
  if (!session) throw new Error("Session introuvable");

  const [scenarios, evaluations, followUps] = await Promise.all([
    prisma.practiceScenario.findMany({
      where: { trainingSessionId: sessionId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      include: { createdBy: { select: USER_NAME_SELECT } },
    }),
    prisma.practiceEvaluation.findMany({
      where: { scenario: { trainingSessionId: sessionId } },
      orderBy: { createdAt: "asc" },
      include: { evaluator: { select: USER_NAME_SELECT } },
    }),
    prisma.traineePracticeFollowUp.findMany({
      where: { inscription: { trainingSessionId: sessionId } },
    }),
  ]);

  return {
    scenarios: scenarios.map(serializeScenario),
    evaluations: evaluations.map(serializeEvaluation),
    followUps: followUps.map(serializeFollowUp),
  };
}

export async function createPracticeScenario(
  sessionId: string,
  rawInput: unknown
): Promise<PracticeScenarioItem> {
  const { user, session } = await getEditableSession(sessionId);
  const input = createPracticeScenarioSchema.parse(rawInput);

  if (
    input.groupId &&
    !session.groups.some((group) => group.id === input.groupId)
  ) {
    throw new Error("Groupe introuvable pour cette session");
  }

  const last = await prisma.practiceScenario.findFirst({
    where: { trainingSessionId: sessionId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const targetTechniqueIds = sanitizeTechniqueIds(
    input.targetTechniqueIds ?? [],
    session.type
  );

  const created = await prisma.practiceScenario.create({
    data: {
      trainingSessionId: sessionId,
      createdById: user.id,
      groupId: input.groupId ?? null,
      position: last ? last.position + 1 : 0,
      title: input.title,
      theme: input.theme,
      description: input.description ?? null,
      expectedCriteria: input.expectedCriteria ?? undefined,
      targetTechniqueIds,
      source: input.source ?? PRACTICE_SOURCE.MANUAL,
    },
    include: { createdBy: { select: USER_NAME_SELECT } },
  });

  return serializeScenario(created);
}

export async function updatePracticeScenario(
  scenarioId: string,
  rawInput: unknown
): Promise<PracticeScenarioItem> {
  const user = await requireOrganisme();
  const existing = await prisma.practiceScenario.findUnique({
    where: { id: scenarioId },
    include: {
      trainingSession: {
        select: {
          id: true,
          type: true,
          status: true,
          organismeId: true,
          groups: { select: { id: true } },
        },
      },
    },
  });
  if (!existing || existing.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Mise en situation introuvable");
  }
  if (isSessionClosed(existing.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }

  const input = updatePracticeScenarioSchema.parse(rawInput);
  if (
    input.groupId &&
    !existing.trainingSession.groups.some((g) => g.id === input.groupId)
  ) {
    throw new Error("Groupe introuvable pour cette session");
  }

  const updated = await prisma.practiceScenario.update({
    where: { id: scenarioId },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.theme !== undefined && { theme: input.theme }),
      ...(input.description !== undefined && {
        description: input.description,
      }),
      ...(input.groupId !== undefined && { groupId: input.groupId }),
      ...(input.position !== undefined && { position: input.position }),
      ...(input.expectedCriteria !== undefined && {
        expectedCriteria: input.expectedCriteria ?? {},
      }),
      ...(input.targetTechniqueIds !== undefined && {
        targetTechniqueIds: sanitizeTechniqueIds(
          input.targetTechniqueIds,
          existing.trainingSession.type
        ),
      }),
    },
    include: { createdBy: { select: USER_NAME_SELECT } },
  });

  return serializeScenario(updated);
}

export async function deletePracticeScenario(
  scenarioId: string
): Promise<void> {
  const user = await requireOrganisme();
  const existing = await prisma.practiceScenario.findUnique({
    where: { id: scenarioId },
    include: {
      trainingSession: { select: { organismeId: true, status: true } },
    },
  });
  if (!existing || existing.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Mise en situation introuvable");
  }
  if (isSessionClosed(existing.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }

  await prisma.practiceScenario.delete({ where: { id: scenarioId } });
}

export async function upsertPracticeEvaluation(
  rawInput: unknown
): Promise<PracticeEvaluationItem> {
  const user = await requireOrganisme();
  const input = upsertPracticeEvaluationSchema.parse(rawInput);

  const [scenario, inscription] = await Promise.all([
    prisma.practiceScenario.findUnique({
      where: { id: input.scenarioId },
      include: {
        trainingSession: {
          select: { id: true, type: true, status: true, organismeId: true },
        },
      },
    }),
    prisma.inscription.findUnique({
      where: { id: input.inscriptionId },
      select: { id: true, trainingSessionId: true },
    }),
  ]);

  if (!scenario || scenario.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Mise en situation introuvable");
  }
  if (isSessionClosed(scenario.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }
  if (
    !inscription ||
    inscription.trainingSessionId !== scenario.trainingSession.id
  ) {
    throw new Error("Stagiaire introuvable dans cette session");
  }

  const evaluatorId = input.evaluatorId ?? user.id;
  if (evaluatorId !== user.id) {
    const member = await prisma.member.findFirst({
      where: {
        organizationId: user.organismeId,
        userId: evaluatorId,
      },
      select: { userId: true },
    });
    if (!member) {
      throw new Error("Formateur évaluateur invalide pour cet organisme");
    }
  }

  const cleanSections = sanitizeSectionResults(
    input.sectionResults,
    scenario.trainingSession.type
  );
  const cleanTechs = sanitizeTechniqueIds(
    input.validatedTechniqueIds ?? [],
    scenario.trainingSession.type
  );
  const status = input.status ?? PRACTICE_EVALUATION_STATUS.BROUILLON;

  const saved = await prisma.practiceEvaluation.upsert({
    where: {
      scenarioId_inscriptionId: {
        scenarioId: input.scenarioId,
        inscriptionId: input.inscriptionId,
      },
    },
    create: {
      scenarioId: input.scenarioId,
      inscriptionId: input.inscriptionId,
      evaluatorId,
      role: input.role ?? null,
      status,
      sectionResults: cleanSections,
      validatedTechniqueIds: cleanTechs,
      globalObservation: input.globalObservation ?? null,
      evaluatedAt:
        status === PRACTICE_EVALUATION_STATUS.BROUILLON ? null : new Date(),
    },
    update: {
      evaluatorId,
      role: input.role !== undefined ? input.role : undefined,
      status,
      sectionResults: cleanSections,
      validatedTechniqueIds: cleanTechs,
      globalObservation:
        input.globalObservation !== undefined
          ? input.globalObservation
          : undefined,
      evaluatedAt:
        status === PRACTICE_EVALUATION_STATUS.BROUILLON ? null : new Date(),
    },
    include: { evaluator: { select: USER_NAME_SELECT } },
  });

  return serializeEvaluation(saved);
}

export async function deletePracticeEvaluation(
  scenarioId: string,
  inscriptionId: string
): Promise<void> {
  const user = await requireOrganisme();
  const scenario = await prisma.practiceScenario.findUnique({
    where: { id: scenarioId },
    include: {
      trainingSession: { select: { organismeId: true, status: true } },
    },
  });
  if (!scenario || scenario.trainingSession.organismeId !== user.organismeId) {
    throw new Error("Mise en situation introuvable");
  }
  if (isSessionClosed(scenario.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }

  await prisma.practiceEvaluation.deleteMany({
    where: { scenarioId, inscriptionId },
  });
}

export async function upsertTraineeFollowUp(
  rawInput: unknown
): Promise<TraineePracticeFollowUpItem> {
  const user = await requireOrganisme();
  const input = upsertTraineeFollowUpSchema.parse(rawInput);

  const inscription = await prisma.inscription.findUnique({
    where: { id: input.inscriptionId },
    include: {
      trainingSession: {
        select: { type: true, status: true, organismeId: true },
      },
    },
  });

  if (
    !inscription ||
    inscription.trainingSession.organismeId !== user.organismeId
  ) {
    throw new Error("Inscription introuvable");
  }
  if (isSessionClosed(inscription.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }

  const workshopTechniqueIds =
    input.workshopTechniqueIds !== undefined
      ? sanitizeTechniqueIds(
          input.workshopTechniqueIds,
          inscription.trainingSession.type
        )
      : undefined;

  const saved = await prisma.traineePracticeFollowUp.upsert({
    where: { inscriptionId: input.inscriptionId },
    create: {
      inscriptionId: input.inscriptionId,
      attendedAllPhases: input.attendedAllPhases ?? null,
      performedAllWorkshops: input.performedAllWorkshops ?? null,
      participatedInScenario: input.participatedInScenario ?? null,
      primaryScenarioTheme: input.primaryScenarioTheme ?? null,
      certificateDelivered: input.certificateDelivered ?? null,
      workshopTechniqueIds: workshopTechniqueIds ?? [],
      allTechniquesValidated: input.allTechniquesValidated ?? null,
      fiseObservations: input.fiseObservations ?? null,
      updatedById: user.id,
    },
    update: {
      ...(input.attendedAllPhases !== undefined && {
        attendedAllPhases: input.attendedAllPhases,
      }),
      ...(input.performedAllWorkshops !== undefined && {
        performedAllWorkshops: input.performedAllWorkshops,
      }),
      ...(input.participatedInScenario !== undefined && {
        participatedInScenario: input.participatedInScenario,
      }),
      ...(input.primaryScenarioTheme !== undefined && {
        primaryScenarioTheme: input.primaryScenarioTheme,
      }),
      ...(input.certificateDelivered !== undefined && {
        certificateDelivered: input.certificateDelivered,
      }),
      ...(workshopTechniqueIds !== undefined && { workshopTechniqueIds }),
      ...(input.allTechniquesValidated !== undefined && {
        allTechniquesValidated: input.allTechniquesValidated,
      }),
      ...(input.fiseObservations !== undefined && {
        fiseObservations: input.fiseObservations,
      }),
      updatedById: user.id,
    },
  });

  return serializeFollowUp(saved);
}

export async function toggleTraineeWorkshopTechnique(
  inscriptionId: string,
  techniqueId: string,
  validated: boolean
): Promise<TraineePracticeFollowUpItem> {
  const user = await requireOrganisme();
  const inscription = await prisma.inscription.findUnique({
    where: { id: inscriptionId },
    include: {
      trainingSession: {
        select: { type: true, status: true, organismeId: true },
      },
      practiceFollowUp: true,
    },
  });

  if (
    !inscription ||
    inscription.trainingSession.organismeId !== user.organismeId
  ) {
    throw new Error("Inscription introuvable");
  }
  if (isSessionClosed(inscription.trainingSession.status)) {
    throw new Error(CLOSED_ERROR);
  }

  const validIds = getValidTechniqueIdsForSessionType(
    inscription.trainingSession.type
  );
  if (!validIds.has(techniqueId)) {
    throw new Error("Technique invalide pour ce niveau de formation");
  }

  const current = new Set(
    inscription.practiceFollowUp?.workshopTechniqueIds ?? []
  );
  if (validated) current.add(techniqueId);
  else current.delete(techniqueId);

  const saved = await prisma.traineePracticeFollowUp.upsert({
    where: { inscriptionId },
    create: {
      inscriptionId,
      workshopTechniqueIds: [...current],
      updatedById: user.id,
    },
    update: {
      workshopTechniqueIds: [...current],
      updatedById: user.id,
    },
  });

  return serializeFollowUp(saved);
}
