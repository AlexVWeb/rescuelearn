import { describe, it, expect } from "vitest";
import {
  buildLiveTraineeRadar,
  buildTraineeDisplayNickname,
  computeQuestionLiveStats,
  computeSessionPedagogicalAnalytics,
  resolveCorrectOptionId,
} from "./quiz-analytics";
import type {
  HostQuizQuestionView,
  QuizParticipantView,
  SessionTargetTrainee,
} from "./quiz-schemas";

describe("quiz-analytics", () => {
  describe("buildTraineeDisplayNickname", () => {
    it("génère Prénom I. et résout les homonymes sans collision", () => {
      expect(
        buildTraineeDisplayNickname(
          { firstName: "Marie", lastName: "Dupont" },
          []
        )
      ).toBe("Marie D.");

      expect(
        buildTraineeDisplayNickname(
          { firstName: "Marie", lastName: "Durand" },
          ["Marie D."]
        )
      ).toBe("Marie Du.");

      // Ne jamais exposer le nom complet en secours (RGPD)
      expect(
        buildTraineeDisplayNickname(
          { firstName: "Marie", lastName: "Dupont" },
          ["Marie D.", "Marie Du."]
        )
      ).toBe("Marie D. #2");

      expect(
        buildTraineeDisplayNickname({ firstName: null, lastName: null }, [])
      ).toBe("Stagiaire");
    });
  });

  describe("resolveCorrectOptionId", () => {
    it("mappe la lettre A-D vers l'id d'option correspondant", () => {
      const options = [{ id: 10 }, { id: 20 }, { id: 30 }, { id: 40 }];
      expect(resolveCorrectOptionId(options, "A")).toBe(10);
      expect(resolveCorrectOptionId(options, "C")).toBe(30);
      expect(resolveCorrectOptionId(options, "Z")).toBeNull();
    });
  });

  describe("computeQuestionLiveStats", () => {
    const question: HostQuizQuestionView = {
      id: 101,
      text: "Que faire devant une hémorragie externe ?",
      correctAnswer: "B",
      correctOptionId: 2,
      explanation: "Comprimer directement.",
      reference: null,
      topic: { id: "t1", chapter: "Hémorragies", title: "Compression directe" },
      options: [
        { id: 1, text: "Attendre" },
        { id: 2, text: "Comprimer directement" },
        { id: 3, text: "Garrot systématique" },
        { id: 4, text: "Désinfecter" },
      ],
    };

    const participants: QuizParticipantView[] = [
      {
        id: "p1",
        nickname: "Alice M.",
        traineeId: "tr1",
        traineeFullName: "Alice Martin",
        score: 900,
        joinedAt: "2026-12-04T09:00:00Z",
        answers: [
          {
            id: "a1",
            participantId: "p1",
            questionId: 101,
            optionId: 2,
            isCorrect: true,
            responseTime: 3000,
            answeredAt: "2026-12-04T09:01:03Z",
          },
        ],
      },
      {
        id: "p2",
        nickname: "Lucas B.",
        traineeId: "tr2",
        traineeFullName: "Lucas Bernard",
        score: 0,
        joinedAt: "2026-12-04T09:00:05Z",
        answers: [
          {
            id: "a2",
            participantId: "p2",
            questionId: 101,
            optionId: 3,
            isCorrect: false,
            responseTime: 5000,
            answeredAt: "2026-12-04T09:01:05Z",
          },
        ],
      },
    ];

    it("calcule la distribution A/B/C/D, le taux de réussite et l'alerte < 60%", () => {
      const stats = computeQuestionLiveStats(question, participants);
      expect(stats.answeredCount).toBe(2);
      expect(stats.correctCount).toBe(1);
      expect(stats.accuracyPercent).toBe(50);
      expect(stats.avgResponseTimeMs).toBe(4000);
      expect(stats.needsReview).toBe(true);
      expect(stats.distribution[1]).toMatchObject({
        letter: "B",
        isCorrect: true,
        count: 1,
        percent: 50,
      });
      expect(stats.distribution[2].responders[0].displayName).toBe(
        "Lucas Bernard"
      );
    });
  });

  describe("buildLiveTraineeRadar", () => {
    const questions: HostQuizQuestionView[] = [
      {
        id: 1,
        text: "Q1",
        correctAnswer: "A",
        correctOptionId: 11,
        explanation: null,
        reference: null,
        topic: null,
        options: [
          { id: 11, text: "A" },
          { id: 12, text: "B" },
        ],
      },
      {
        id: 2,
        text: "Q2",
        correctAnswer: "A",
        correctOptionId: 21,
        explanation: null,
        reference: null,
        topic: null,
        options: [
          { id: 21, text: "A" },
          { id: 22, text: "B" },
        ],
      },
    ];

    const targets: SessionTargetTrainee[] = [
      {
        inscriptionId: "i1",
        traineeId: "tr1",
        fullName: "Alice Martin",
        groupId: null,
        hasAccessLink: true,
      },
      {
        inscriptionId: "i2",
        traineeId: "tr2",
        fullName: "Lucas Bernard",
        groupId: null,
        hasAccessLink: true,
      },
      {
        inscriptionId: "i3",
        traineeId: "tr3",
        fullName: "Emma Laurent",
        groupId: null,
        hasAccessLink: false,
      },
    ];

    it("distingue answered, thinking, disconnected et not_joined et repère les erreurs consécutives", () => {
      const participants: QuizParticipantView[] = [
        {
          id: "p1",
          nickname: "Alice M.",
          traineeId: "tr1",
          traineeFullName: "Alice Martin",
          score: 0,
          joinedAt: "2026-12-04T09:00:00Z",
          answers: [
            {
              id: "a1",
              participantId: "p1",
              questionId: 1,
              optionId: 12,
              isCorrect: false,
              responseTime: 2000,
              answeredAt: "2026-12-04T09:01:00Z",
            },
            {
              id: "a2",
              participantId: "p1",
              questionId: 2,
              optionId: 22,
              isCorrect: false,
              responseTime: 3000,
              answeredAt: "2026-12-04T09:02:00Z",
            },
          ],
        },
        {
          id: "p2",
          nickname: "Lucas B.",
          traineeId: "tr2",
          traineeFullName: "Lucas Bernard",
          score: 800,
          joinedAt: "2026-12-04T09:00:00Z",
          answers: [
            {
              id: "a3",
              participantId: "p2",
              questionId: 1,
              optionId: 11,
              isCorrect: true,
              responseTime: 2500,
              answeredAt: "2026-12-04T09:01:00Z",
            },
          ],
        },
      ];

      const radar = buildLiveTraineeRadar({
        targetTrainees: targets,
        participants,
        onlineParticipantIds: new Set(["p1"]),
        questions,
        currentQuestionId: 2,
        passingScore: 70,
      });

      expect(radar[0]).toMatchObject({
        displayName: "Alice Martin",
        status: "answered",
        consecutiveWrong: 2,
        needsAttention: true,
        accuracyPercent: 0,
      });
      expect(radar[1]).toMatchObject({
        displayName: "Lucas Bernard",
        status: "disconnected",
        accuracyPercent: 100,
        needsAttention: false,
      });
      expect(radar[2]).toMatchObject({
        displayName: "Emma Laurent",
        status: "not_joined",
        hasAccessLink: false,
      });
    });
  });

  describe("computeSessionPedagogicalAnalytics", () => {
    it("calcule le delta Positionnement -> Révision/Évaluation et les thèmes fragiles", () => {
      const topicA = {
        id: "tA",
        chapter: "Alerte",
        title: "Numéros d'urgence",
      };
      const topicB = { id: "tB", chapter: "Arrêt cardiaque", title: "RCP" };

      const result = computeSessionPedagogicalAnalytics({
        inscriptions: [
          { id: "ins1", traineeId: "tr1" },
          { id: "ins2", traineeId: "tr2" },
        ],
        finishedQuizzes: [
          {
            id: "qs1",
            quizTitle: "PSC Bases",
            label: "Positionnement",
            purpose: "POSITIONING",
            finishedAt: "2026-12-04T09:30:00Z",
            passingScore: 70,
            questions: [
              { id: 1, topic: topicA },
              { id: 2, topic: topicB },
            ],
            participants: [
              {
                traineeId: "tr1",
                answers: [
                  { questionId: 1, isCorrect: true, responseTime: 2000 },
                  { questionId: 2, isCorrect: false, responseTime: 4000 },
                ],
              },
            ],
          },
          {
            id: "qs2",
            quizTitle: "PSC Bases",
            label: "Bilan",
            purpose: "EVALUATION",
            finishedAt: "2026-12-04T16:30:00Z",
            passingScore: 70,
            questions: [
              { id: 1, topic: topicA },
              { id: 2, topic: topicB },
            ],
            participants: [
              {
                traineeId: "tr1",
                answers: [
                  { questionId: 1, isCorrect: true, responseTime: 1800 },
                  { questionId: 2, isCorrect: true, responseTime: 2200 },
                ],
              },
              {
                traineeId: "tr2",
                answers: [
                  { questionId: 1, isCorrect: true, responseTime: 2500 },
                  { questionId: 2, isCorrect: false, responseTime: 3500 },
                ],
              },
            ],
          },
        ],
      });

      expect(result.byInscription.ins1).toMatchObject({
        positioningPercent: 50,
        latestRevisionOrEvalPercent: 100,
        progressionDelta: 50,
        overallAveragePercent: 75,
      });
      expect(result.byInscription.ins2).toMatchObject({
        positioningPercent: null,
        latestRevisionOrEvalPercent: 50,
        progressionDelta: null,
        overallAveragePercent: 50,
      });
      expect(result.groupStats).toMatchObject({
        finishedCount: 2,
        positioningAveragePercent: 50,
        latestRevisionOrEvalAveragePercent: 75,
        averageProgressionDelta: 50,
      });
      expect(result.groupStats.weakestTopics[0]).toMatchObject({
        topicId: "tB",
        accuracyPercent: 33,
      });
    });
  });
});
