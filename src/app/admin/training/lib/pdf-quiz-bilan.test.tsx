import { describe, it, expect } from "vitest";
import { renderQuizBilanPdfBuffer } from "./pdf-quiz-bilan";
import type { SessionQuizData } from "@/lib/training/quiz-schemas";
import type { Inscription } from "../types";

describe("pdf-quiz-bilan", () => {
  it("génère un buffer PDF valide pour le bilan pédagogique des quiz", async () => {
    const inscriptions: Inscription[] = [
      {
        id: "ins1",
        traineeId: "tr1",
        trainingSessionId: "ts1",
        status: "présent",
        trainee: {
          id: "tr1",
          firstName: "Marie",
          lastName: "Dupont",
          email: "marie@example.com",
          phone: null,
          dateOfBirth: null,
          address: null,
          organismeId: "org1",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ];

    const quizData: SessionQuizData = {
      activeSessionIds: [],
      sessions: [
        {
          id: "qs1",
          code: "AB12",
          quizId: 10,
          quizTitle: "PSC Bases",
          passingScore: 70,
          questionCount: 10,
          status: "FINISHED",
          phase: "FINISHED",
          purpose: "POSITIONING",
          label: "Pos J1",
          groupId: null,
          groupName: null,
          difficulty: "medium",
          pacingMode: "HOST_CONTROLLED",
          startedAt: "2026-12-04T09:00:00Z",
          finishedAt: "2026-12-04T09:15:00Z",
          createdAt: "2026-12-04T08:55:00Z",
          participantCount: 1,
          averageAccuracyPercent: 60,
          passRatePercent: 0,
        },
      ],
      byInscription: {
        ins1: {
          traineeId: "tr1",
          inscriptionId: "ins1",
          quizzes: [
            {
              quizSessionId: "qs1",
              quizTitle: "PSC Bases",
              label: "Pos J1",
              purpose: "POSITIONING",
              finishedAt: "2026-12-04T09:15:00Z",
              participated: true,
              answeredCount: 10,
              correctCount: 6,
              totalQuestions: 10,
              accuracyPercent: 60,
              passingScore: 70,
              passed: false,
              avgResponseTimeMs: 4200,
            },
          ],
          positioningPercent: 60,
          latestRevisionOrEvalPercent: null,
          progressionDelta: null,
          overallAveragePercent: 60,
          weakTopics: [],
        },
      },
      groupStats: {
        finishedCount: 1,
        positioningAveragePercent: 60,
        latestRevisionOrEvalAveragePercent: null,
        averageProgressionDelta: null,
        weakestTopics: [],
      },
    };

    const buffer = await renderQuizBilanPdfBuffer({
      session: {
        title: "PSC Lyon Décembre",
        type: "PSC",
        location: "Lyon",
        startDate: new Date("2026-12-04"),
      },
      inscriptions,
      quizData,
      headerLines: ["Organisme Test", "Lyon"],
      formateurName: "Jean Formateur",
    });

    expect(buffer.byteLength).toBeGreaterThan(500);
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
  });
});
