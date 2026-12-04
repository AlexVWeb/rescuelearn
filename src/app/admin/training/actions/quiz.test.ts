import { describe, it, expect, vi, beforeEach } from "vitest";
import { canAnimateTrainingSession } from "./quiz-auth";
import {
  createTrainingQuizSession,
  deleteTrainingQuizSession,
  finishTrainingQuizSession,
  nextTrainingQuizQuestion,
  pauseTrainingQuizQuestion,
  revealTrainingQuizQuestion,
  startTrainingQuizSession,
} from "./quiz";

const mockRequireOrganisme = vi.hoisted(() => vi.fn());
const mockIsModuleActive = vi.hoisted(() => vi.fn());
const mockRevalidatePath = vi.hoisted(() => vi.fn());

const mockPrisma = vi.hoisted(() => ({
  trainingSession: { findFirst: vi.fn() },
  inscription: { findMany: vi.fn() },
  quiz: { findMany: vi.fn(), findFirst: vi.fn() },
  quizSession: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/context", () => ({ requireOrganisme: mockRequireOrganisme }));
vi.mock("@/lib/organisme-modules/service", () => ({
  isModuleActive: mockIsModuleActive,
}));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

function makeLoadedQuizSession(overrides: Record<string, unknown> = {}) {
  return {
    id: "qs1",
    code: "AB12",
    quizId: 10,
    status: "LOBBY",
    difficulty: "medium",
    currentQuestionId: null,
    currentQuestionStartedAt: null,
    currentQuestionRevealedAt: null,
    pausedAt: null,
    pausedRemainingMs: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date("2026-12-04T09:00:00Z"),
    updatedAt: new Date("2026-12-04T09:00:00Z"),
    hostId: "u1",
    trainingSessionId: "ts1",
    purpose: "POSITIONING",
    label: "Pos J1",
    groupId: null,
    group: null,
    pacingMode: "HOST_CONTROLLED",
    showLeaderboardToTrainees: false,
    anonymousProjection: true,
    trainingSession: {
      id: "ts1",
      title: "PSC Lyon",
      status: "en_cours",
      organismeId: "org1",
      formateurId: "u1",
      formateurs: [{ userId: "u2" }],
      inscriptions: [
        {
          id: "ins1",
          traineeId: "tr1",
          status: "inscrit",
          groupId: null,
          accessTokenHash: "hash1",
          trainee: { firstName: "Marie", lastName: "Dupont" },
        },
      ],
    },
    quiz: {
      id: 10,
      title: "PSC Bases",
      passingScore: 70,
      timePerQuestion: 30,
      referenciel: null,
      questions: [
        {
          id: 101,
          text: "Question 1",
          correctAnswer: "B",
          explanation: "Explication 1",
          options: [
            { id: 1, text: "Opt A" },
            { id: 2, text: "Opt B" },
          ],
          topic: null,
        },
        {
          id: 102,
          text: "Question 2",
          correctAnswer: "A",
          explanation: null,
          options: [
            { id: 3, text: "Opt A" },
            { id: 4, text: "Opt B" },
          ],
          topic: null,
        },
      ],
    },
    participants: [],
    ...overrides,
  };
}

describe("admin/training/actions/quiz", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireOrganisme.mockResolvedValue({
      id: "u1",
      organismeId: "org1",
      roles: ["FORMATEUR"],
    });
    mockIsModuleActive.mockResolvedValue(true);
  });

  describe("canAnimateTrainingSession (co-animation)", () => {
    const session = {
      formateurId: "owner1",
      formateurs: [{ userId: "co1" }],
    };

    it("autorise le propriétaire, les co-formateurs assignés et les admins organisme", () => {
      expect(
        canAnimateTrainingSession(
          { id: "owner1", roles: ["FORMATEUR"] },
          session
        )
      ).toBe(true);
      expect(
        canAnimateTrainingSession({ id: "co1", roles: ["FORMATEUR"] }, session)
      ).toBe(true);
      expect(
        canAnimateTrainingSession(
          { id: "other", roles: ["ADMIN_ORGANISME"] },
          session
        )
      ).toBe(true);
      expect(
        canAnimateTrainingSession(
          { id: "other", roles: ["SUPER_ADMIN"] },
          session
        )
      ).toBe(true);
    });

    it("refuse un formateur de l'organisme non rattaché à la session", () => {
      expect(
        canAnimateTrainingSession(
          { id: "stranger", roles: ["FORMATEUR"] },
          session
        )
      ).toBe(false);
    });
  });

  describe("createTrainingQuizSession", () => {
    it("refuse la création si le module quiz est désactivé", async () => {
      mockIsModuleActive.mockResolvedValue(false);
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "ts1",
        title: "PSC",
        type: "PSC",
        status: "en_cours",
        organismeId: "org1",
        formateurId: "u1",
        formateurs: [],
        groups: [],
      });

      await expect(
        createTrainingQuizSession("ts1", { quizId: 10, purpose: "POSITIONING" })
      ).rejects.toThrow(/module Quiz multijoueur n'est pas activé/i);
    });

    it("refuse un formateur non rattaché à la session", async () => {
      mockRequireOrganisme.mockResolvedValue({
        id: "other-trainer",
        organismeId: "org1",
        roles: ["FORMATEUR"],
      });
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "ts1",
        title: "PSC",
        type: "PSC",
        status: "en_cours",
        organismeId: "org1",
        formateurId: "u1",
        formateurs: [{ userId: "u2" }],
        groups: [],
      });

      await expect(
        createTrainingQuizSession("ts1", { quizId: 10, purpose: "POSITIONING" })
      ).rejects.toThrow(/formateurs rattachés/i);
    });

    it("refuse si un quiz est déjà actif sur le même périmètre", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "ts1",
        title: "PSC",
        type: "PSC",
        status: "en_cours",
        organismeId: "org1",
        formateurId: "u1",
        formateurs: [],
        groups: [],
      });
      mockPrisma.quizSession.findFirst.mockResolvedValue({ id: "active-1" });

      await expect(
        createTrainingQuizSession("ts1", { quizId: 10, purpose: "REVISION" })
      ).rejects.toThrow(/déjà actif/i);
    });

    it("crée la session de quiz avec un code unique et renvoie le snapshot hôte", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "ts1",
        title: "PSC",
        type: "PSC",
        status: "en_cours",
        organismeId: "org1",
        formateurId: "u1",
        formateurs: [],
        groups: [],
      });
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(makeLoadedQuizSession());
      mockPrisma.quiz.findFirst.mockResolvedValue({
        id: 10,
        _count: { questions: 2 },
      });
      mockPrisma.quizSession.findUnique.mockResolvedValue(null);
      mockPrisma.quizSession.create.mockResolvedValue({ id: "qs1" });

      const snap = await createTrainingQuizSession("ts1", {
        quizId: 10,
        purpose: "POSITIONING",
        label: "Pos J1",
      });

      expect(snap.id).toBe("qs1");
      expect(snap.phase).toBe("LOBBY");
      expect(snap.targetTrainees).toHaveLength(1);
      expect(snap.questions[0].correctOptionId).toBe(2);
    });
  });

  describe("transitions live (start / pause / reveal / next / delete)", () => {
    it("permet au co-formateur u2 de démarrer, mettre en pause, révéler et passer à la suite", async () => {
      mockRequireOrganisme.mockResolvedValue({
        id: "u2",
        organismeId: "org1",
        roles: ["FORMATEUR"],
      });

      // Start
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(makeLoadedQuizSession({ status: "LOBBY" }))
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            currentQuestionStartedAt: new Date(),
          })
        );
      mockPrisma.quizSession.updateMany.mockResolvedValue({ count: 1 });

      const started = await startTrainingQuizSession("qs1");
      expect(started.phase).toBe("QUESTION_OPEN");
      expect(started.currentQuestionId).toBe(101);

      // Pause
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            currentQuestionStartedAt: new Date(Date.now() - 5000),
          })
        )
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            pausedAt: new Date(),
            pausedRemainingMs: 25000,
          })
        );
      const paused = await pauseTrainingQuizQuestion("qs1");
      expect(paused.phase).toBe("QUESTION_PAUSED");

      // Reveal
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            pausedAt: new Date(),
          })
        )
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            currentQuestionRevealedAt: new Date(),
          })
        );
      const revealed = await revealTrainingQuizQuestion("qs1");
      expect(revealed.phase).toBe("QUESTION_REVEAL");

      // Next -> FINISHED sur dernière question
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 102,
            currentQuestionRevealedAt: new Date(),
          })
        )
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "FINISHED",
            currentQuestionId: null,
            finishedAt: new Date(),
          })
        );
      const finished = await nextTrainingQuizQuestion("qs1");
      expect(finished.phase).toBe("FINISHED");
    });

    it("conditionne nextTrainingQuizQuestion sur currentQuestionId attendu (anti double-saut)", async () => {
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
          })
        )
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 102,
          })
        );
      mockPrisma.quizSession.updateMany.mockResolvedValue({ count: 0 });

      const snap = await nextTrainingQuizQuestion("qs1");
      expect(mockPrisma.quizSession.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: "qs1",
            status: "IN_PROGRESS",
            currentQuestionId: 101,
          },
        })
      );
      expect(snap.currentQuestionId).toBe(102);
    });

    it("autorise finish et delete LOBBY même si la session de formation est déjà clôturée", async () => {
      const closedTs = {
        ...makeLoadedQuizSession().trainingSession,
        status: "terminée",
      };
      mockPrisma.quizSession.findFirst
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "IN_PROGRESS",
            currentQuestionId: 101,
            trainingSession: closedTs,
          })
        )
        .mockResolvedValueOnce(
          makeLoadedQuizSession({
            status: "FINISHED",
            currentQuestionId: null,
            trainingSession: closedTs,
          })
        );
      mockPrisma.quizSession.updateMany.mockResolvedValue({ count: 1 });

      const res = await finishTrainingQuizSession("qs1");
      expect(res.status).toBe("FINISHED");

      mockPrisma.quizSession.findFirst.mockResolvedValueOnce(
        makeLoadedQuizSession({ status: "LOBBY", trainingSession: closedTs })
      );
      mockPrisma.quizSession.delete.mockResolvedValue({});
      await expect(deleteTrainingQuizSession("qs1")).resolves.toEqual({
        deleted: true,
      });
    });

    it("interdit la suppression d'un quiz terminé pour préserver la traçabilité pédagogique", async () => {
      mockPrisma.quizSession.findFirst.mockResolvedValue(
        makeLoadedQuizSession({ status: "FINISHED" })
      );

      await expect(deleteTrainingQuizSession("qs1")).rejects.toThrow(
        /traçabilité pédagogique/i
      );
      expect(mockPrisma.quizSession.delete).not.toHaveBeenCalled();
    });
  });
});
