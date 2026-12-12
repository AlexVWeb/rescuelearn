import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getTraineeQuestionReveal,
  getTraineeQuizSnapshot,
  joinTrainingQuizAction,
  submitTrainingQuizAnswer,
} from "./quiz-actions";

const mockRequireTrainee = vi.hoisted(() => vi.fn());
const mockGetTraineeInscription = vi.hoisted(() => vi.fn());
const mockIsModuleActive = vi.hoisted(() => vi.fn());
const mockTouchTrainee = vi.hoisted(() => vi.fn());

const mockPrisma = vi.hoisted(() => ({
  quizSession: { findFirst: vi.fn() },
  quizParticipant: {
    upsert: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  quizAnswer: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/trainee-session", () => ({
  requireTrainee: mockRequireTrainee,
  getTraineeInscription: mockGetTraineeInscription,
}));
vi.mock("@/lib/organisme-modules/service", () => ({
  isModuleActive: mockIsModuleActive,
}));
vi.mock("@/lib/retention-service", () => ({
  RetentionService: { touchTrainee: mockTouchTrainee },
}));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

function makeInscription(overrides: Record<string, unknown> = {}) {
  return {
    id: "ins1",
    traineeId: "tr1",
    trainingSessionId: "ts1",
    status: "inscrit",
    groupId: "g1",
    trainee: { id: "tr1", firstName: "Marie", lastName: "Dupont" },
    trainingSession: { id: "ts1", organismeId: "org1", status: "en_cours" },
    ...overrides,
  };
}

function makeQuizSession(overrides: Record<string, unknown> = {}) {
  return {
    id: "qs1",
    code: "AB12",
    trainingSessionId: "ts1",
    status: "IN_PROGRESS",
    difficulty: "medium",
    pacingMode: "HOST_CONTROLLED",
    purpose: "POSITIONING",
    label: "Pos J1",
    groupId: null,
    currentQuestionId: 101,
    currentQuestionStartedAt: new Date(Date.now() - 4000),
    currentQuestionRevealedAt: null,
    pausedAt: null,
    pausedRemainingMs: null,
    showLeaderboardToTrainees: true,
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
          explanation: "Explication secrète",
          options: [
            { id: 1, text: "Opt A" },
            { id: 2, text: "Opt B" },
          ],
          topic: null,
        },
      ],
    },
    participants: [
      {
        id: "p1",
        nickname: "Marie D.",
        traineeId: "tr1",
        score: 0,
        answers: [],
      },
    ],
    ...overrides,
  };
}

describe("espace/quiz-actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const ins = makeInscription();
    mockRequireTrainee.mockResolvedValue(ins);
    mockGetTraineeInscription.mockResolvedValue(ins);
    mockIsModuleActive.mockResolvedValue(true);
    mockTouchTrainee.mockResolvedValue({});
  });

  it("refuse un stagiaire d'un autre groupe quand le quiz cible un TrainingGroup", async () => {
    mockPrisma.quizSession.findFirst.mockResolvedValue(
      makeQuizSession({ groupId: "g2" })
    );

    const res = await joinTrainingQuizAction("ins1", "qs1");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/autre groupe/i);
  });

  it("crée le participant en 1 clic sans pseudo et ne divulgue jamais la bonne réponse avant révélation", async () => {
    mockPrisma.quizSession.findFirst
      .mockResolvedValueOnce(makeQuizSession({ participants: [] }))
      .mockResolvedValueOnce(makeQuizSession());
    mockPrisma.quizParticipant.upsert.mockResolvedValue({
      id: "p1",
      nickname: "Marie D.",
    });

    const res = await joinTrainingQuizAction("ins1", "qs1");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.participant.nickname).toBe("Marie D.");
      expect(res.data.revealsByQuestionId).toEqual({});
      expect("correctAnswer" in res.data.questions[0]).toBe(false);
      // Le code du salon ne doit jamais être exposé au stagiaire
      expect("code" in res.data).toBe(false);
    }
  });

  it("réessaie avec un suffixe en cas de collision P2002 entre deux homonymes simultanés", async () => {
    mockPrisma.quizSession.findFirst
      .mockResolvedValueOnce(makeQuizSession({ participants: [] }))
      .mockResolvedValueOnce(
        makeQuizSession({
          participants: [
            {
              id: "p-other",
              nickname: "Marie D.",
              traineeId: "tr-other",
              score: 0,
              answers: [],
            },
            {
              id: "p2",
              nickname: "Marie Du.",
              traineeId: "tr1",
              score: 0,
              answers: [],
            },
          ],
        })
      );

    mockPrisma.quizParticipant.upsert
      .mockRejectedValueOnce({ code: "P2002" })
      .mockResolvedValueOnce({ id: "p2", nickname: "Marie Du." });
    mockPrisma.quizParticipant.findUnique.mockResolvedValueOnce(null);
    mockPrisma.quizParticipant.findMany.mockResolvedValueOnce([
      { nickname: "Marie D." },
    ]);

    const res = await joinTrainingQuizAction("ins1", "qs1");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.participant.nickname).toBe("Marie Du.");
    }
    expect(mockPrisma.quizParticipant.upsert).toHaveBeenCalledTimes(2);
  });

  it("enregistre une réponse valide et retient la correction jusqu'à révélation en mode HOST_CONTROLLED", async () => {
    mockPrisma.quizSession.findFirst.mockResolvedValue(makeQuizSession());
    mockPrisma.$transaction.mockResolvedValue([
      {
        id: "a1",
        questionId: 101,
        optionId: 2,
        isCorrect: true,
        responseTime: 4000,
        answeredAt: new Date("2026-12-04T09:05:00Z"),
      },
      {},
    ]);

    const res = await submitTrainingQuizAnswer({
      inscriptionId: "ins1",
      quizSessionId: "qs1",
      questionId: 101,
      optionId: 2,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.answer.isCorrect).toBe(true);
      expect(res.points).toBeGreaterThanOrEqual(500);
      expect(res.reveal).toBeNull();
    }
  });

  it("refuse une double réponse sur la même question", async () => {
    mockPrisma.quizSession.findFirst.mockResolvedValue(
      makeQuizSession({
        participants: [
          {
            id: "p1",
            nickname: "Marie D.",
            traineeId: "tr1",
            score: 800,
            answers: [
              {
                id: "a1",
                participantId: "p1",
                questionId: 101,
                optionId: 2,
                isCorrect: true,
                responseTime: 3000,
                answeredAt: new Date(),
              },
            ],
          },
        ],
      })
    );

    const res = await submitTrainingQuizAnswer({
      inscriptionId: "ins1",
      quizSessionId: "qs1",
      questionId: 101,
      optionId: 1,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/déjà répondu/i);
  });

  it("expose la correction uniquement après révélation (et bloque en mode hard avant FINISHED)", async () => {
    mockPrisma.quizSession.findFirst.mockResolvedValue(
      makeQuizSession({ currentQuestionRevealedAt: new Date() })
    );
    const okReveal = await getTraineeQuestionReveal("ins1", "qs1", 101);
    expect(okReveal.ok).toBe(true);
    if (okReveal.ok) {
      expect(okReveal.reveal.correctOptionId).toBe(2);
      expect(okReveal.reveal.explanation).toBe("Explication secrète");
    }

    mockPrisma.quizSession.findFirst.mockResolvedValue(
      makeQuizSession({
        difficulty: "hard",
        currentQuestionRevealedAt: new Date(),
      })
    );
    const blockedHard = await getTraineeQuestionReveal("ins1", "qs1", 101);
    expect(blockedHard.ok).toBe(false);
  });

  it("retourne les révélations et le classement en FINISHED si autorisé", async () => {
    mockPrisma.quizSession.findFirst.mockResolvedValue(
      makeQuizSession({
        status: "FINISHED",
        currentQuestionId: null,
        showLeaderboardToTrainees: true,
      })
    );
    const snap = await getTraineeQuizSnapshot("ins1", "qs1");
    expect(snap.ok).toBe(true);
    if (snap.ok) {
      expect(snap.data.revealsByQuestionId[101]?.correctOptionId).toBe(2);
      expect(snap.data.leaderboard).toHaveLength(1);
    }
  });
});
