"use server";

import { prisma } from "@/lib/prisma";
import { requireOrganisme } from "@/lib/context";
import { logger } from "@/lib/logger";
import {
  assertNotRateLimited,
  registerFailure,
  RateLimitError,
} from "@/lib/rate-limit";
import {
  generatePracticeScenarioIdeasWithAi,
  parseEvaluationReportWithAi,
  structurePracticeScenarioWithAi,
  type GeneratedPracticeScenario,
  type ParsedEvaluationDraft,
} from "@/lib/gemini";
import { getAiErrorMessage } from "@/lib/gemini/errors";
import {
  findMissingTechniquesForGroup,
  generateScenarioIdeasInputSchema,
  parseEvaluationReportInputSchema,
  parseSectionResults,
  structureScenarioInputSchema,
  type PracticeEvaluationItem,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";
import {
  PRACTICE_EVALUATION_STATUS,
  type PracticeRole,
} from "@/lib/training/practice-grids";

const AI_MAX_CALLS_PER_HOUR = 40;
const AI_WINDOW_SECONDS = 3600;

async function consumeAiRateLimit(organismeId: string) {
  const rule = {
    key: `practice-ai:${organismeId}`,
    max: AI_MAX_CALLS_PER_HOUR,
    windowSeconds: AI_WINDOW_SECONDS,
  };
  await assertNotRateLimited(rule);
  await registerFailure(rule);
}

export async function generatePracticeScenarioIdeasAction(
  rawInput: unknown
): Promise<
  | { success: true; scenarios: GeneratedPracticeScenario[] }
  | { success: false; error: string }
> {
  try {
    const user = await requireOrganisme();
    const input = generateScenarioIdeasInputSchema.parse(rawInput);

    const session = await prisma.trainingSession.findFirst({
      where: { id: input.sessionId, organismeId: user.organismeId },
      include: {
        practiceScenarios: { select: { theme: true } },
        inscriptions: {
          where: input.groupId ? { groupId: input.groupId } : undefined,
          select: {
            id: true,
            practiceFollowUp: true,
            practiceEvaluations: true,
          },
        },
      },
    });
    if (!session) {
      return { success: false, error: "Session introuvable" };
    }

    await consumeAiRateLimit(user.organismeId);

    const existingThemes = session.practiceScenarios.map((s) => s.theme);

    let missingTechniqueIds: string[] = [];
    if (input.targetMissingTechniques) {
      const inscriptionIds = session.inscriptions.map((i) => i.id);
      const followUps: TraineePracticeFollowUpItem[] = session.inscriptions
        .map((i) => i.practiceFollowUp)
        .filter((f): f is NonNullable<typeof f> => Boolean(f))
        .map((f) => ({
          id: f.id,
          inscriptionId: f.inscriptionId,
          attendedAllPhases: f.attendedAllPhases,
          performedAllWorkshops: f.performedAllWorkshops,
          participatedInScenario: f.participatedInScenario,
          primaryScenarioTheme: f.primaryScenarioTheme,
          certificateDelivered: f.certificateDelivered,
          workshopTechniqueIds: f.workshopTechniqueIds,
          allTechniquesValidated: f.allTechniquesValidated,
          fiseObservations: f.fiseObservations,
          updatedAt: f.updatedAt.toISOString(),
        }));

      const evaluations: PracticeEvaluationItem[] =
        session.inscriptions.flatMap((i) =>
          i.practiceEvaluations.map((ev) => ({
            id: ev.id,
            scenarioId: ev.scenarioId,
            inscriptionId: ev.inscriptionId,
            evaluatorId: ev.evaluatorId,
            evaluatorName: null,
            role: (ev.role as PracticeRole | null) ?? null,
            status: PRACTICE_EVALUATION_STATUS.BROUILLON,
            sectionResults: parseSectionResults(ev.sectionResults),
            validatedTechniqueIds: ev.validatedTechniqueIds,
            globalObservation: ev.globalObservation,
            evaluatedAt: ev.evaluatedAt ? ev.evaluatedAt.toISOString() : null,
            updatedAt: ev.updatedAt.toISOString(),
          }))
        );

      missingTechniqueIds = findMissingTechniquesForGroup({
        sessionType: session.type,
        inscriptionIds,
        evaluations,
        followUps,
      });
    }

    const levelFilter =
      session.type === "PSE1" || session.type === "PSE2" ? session.type : "PSC";
    const referencielTopics = await prisma.referencielTopic.findMany({
      where: { levels: { has: levelFilter } },
      select: { title: true, chapter: true },
      take: 25,
      orderBy: { order: "asc" },
    });

    const scenarios = await generatePracticeScenarioIdeasWithAi({
      sessionType: session.type,
      topic: input.topic,
      environment: input.environment,
      count: input.count,
      existingThemes,
      missingTechniqueIds,
      referencielTopics,
    });

    return { success: true, scenarios };
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { success: false, error: error.message };
    }
    logger.error("Erreur génération idées mise en situation IA", error);
    return { success: false, error: getAiErrorMessage(error) };
  }
}

export async function structurePracticeScenarioAction(
  rawInput: unknown
): Promise<
  | { success: true; scenario: GeneratedPracticeScenario }
  | { success: false; error: string }
> {
  try {
    const user = await requireOrganisme();
    const input = structureScenarioInputSchema.parse(rawInput);

    const session = await prisma.trainingSession.findFirst({
      where: { id: input.sessionId, organismeId: user.organismeId },
      select: { id: true, type: true },
    });
    if (!session) {
      return { success: false, error: "Session introuvable" };
    }

    await consumeAiRateLimit(user.organismeId);

    const scenario = await structurePracticeScenarioWithAi({
      sessionType: session.type,
      rawText: input.rawText,
    });

    return { success: true, scenario };
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { success: false, error: error.message };
    }
    logger.error("Erreur structuration mise en situation IA", error);
    return { success: false, error: getAiErrorMessage(error) };
  }
}

export async function parseEvaluationReportAction(
  rawInput: unknown
): Promise<
  | { success: true; draft: ParsedEvaluationDraft }
  | { success: false; error: string }
> {
  try {
    const user = await requireOrganisme();
    const input = parseEvaluationReportInputSchema.parse(rawInput);

    const scenario = await prisma.practiceScenario.findFirst({
      where: {
        id: input.scenarioId,
        trainingSessionId: input.sessionId,
        trainingSession: { organismeId: user.organismeId },
      },
      include: { trainingSession: { select: { type: true } } },
    });
    if (!scenario) {
      return { success: false, error: "Mise en situation introuvable" };
    }

    await consumeAiRateLimit(user.organismeId);

    const draft = await parseEvaluationReportWithAi({
      sessionType: scenario.trainingSession.type,
      scenarioTitle: scenario.title,
      scenarioTheme: scenario.theme,
      scenarioDescription: scenario.description,
      targetTechniqueIds: scenario.targetTechniqueIds,
      reportText: input.reportText,
    });

    return { success: true, draft };
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { success: false, error: error.message };
    }
    logger.error("Erreur analyse compte-rendu mise en situation IA", error);
    return { success: false, error: getAiErrorMessage(error) };
  }
}
