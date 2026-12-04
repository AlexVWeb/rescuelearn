import { describe, it, expect } from "vitest";
import {
  buildQuizBilanFileName,
  buildQuizBilanViewModel,
} from "./pdf-quiz-bilan.model";
import type { SessionQuizData } from "@/lib/training/quiz-schemas";
import type { Inscription } from "../types";

describe("pdf-quiz-bilan.model", () => {
  it("normalise le nom du fichier PDF", () => {
    expect(buildQuizBilanFileName("PSC1 — Lyon (Matin)")).toBe(
      "bilan-quiz-psc1-lyon-matin.pdf"
    );
    expect(buildQuizBilanFileName("   ")).toBe("bilan-quiz-session.pdf");
  });

  it("construit le view-model trié chronologiquement avec KPIs et progression", () => {
    const inscriptions: Inscription[] = [
      {
        id: "ins1",
        traineeId: "tr1",
        trainingSessionId: "ts1",
        status: "présent",
        trainee: {
          id: "tr1",
          firstName: "Alice",
          lastName: "Martin",
          email: null,
          phone: null,
          dateOfBirth: null,
          address: null,
          organismeId: "org1",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      {
        id: "ins2",
        traineeId: "tr2",
        trainingSessionId: "ts1",
        status: "présent",
        trainee: {
          id: "tr2",
          firstName: "Lucas",
          lastName: "Bernard",
          email: null,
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
          id: "qs2",
          code: "CD34",
          quizId: 10,
          quizTitle: "PSC Bases",
          passingScore: 70,
          questionCount: 10,
          status: "FINISHED",
          phase: "FINISHED",
          purpose: "EVALUATION",
          label: "Bilan",
          groupId: null,
          groupName: null,
          difficulty: "medium",
          pacingMode: "HOST_CONTROLLED",
          startedAt: "2026-12-04T16:00:00Z",
          finishedAt: "2026-12-04T16:20:00Z",
          createdAt: "2026-12-04T15:55:00Z",
          participantCount: 1,
          averageAccuracyPercent: 90,
          passRatePercent: 100,
        },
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
          label: "Entrée",
          groupId: null,
          groupName: null,
          difficulty: "medium",
          pacingMode: "HOST_CONTROLLED",
          startedAt: "2026-12-04T09:00:00Z",
          finishedAt: "2026-12-04T09:15:00Z",
          createdAt: "2026-12-04T08:55:00Z",
          participantCount: 1,
          averageAccuracyPercent: 50,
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
              label: "Entrée",
              purpose: "POSITIONING",
              finishedAt: "2026-12-04T09:15:00Z",
              participated: true,
              answeredCount: 10,
              correctCount: 5,
              totalQuestions: 10,
              accuracyPercent: 50,
              passingScore: 70,
              passed: false,
              avgResponseTimeMs: 3000,
            },
            {
              quizSessionId: "qs2",
              quizTitle: "PSC Bases",
              label: "Bilan",
              purpose: "EVALUATION",
              finishedAt: "2026-12-04T16:20:00Z",
              participated: true,
              answeredCount: 10,
              correctCount: 9,
              totalQuestions: 10,
              accuracyPercent: 90,
              passingScore: 70,
              passed: true,
              avgResponseTimeMs: 2500,
            },
          ],
          positioningPercent: 50,
          latestRevisionOrEvalPercent: 90,
          progressionDelta: 40,
          overallAveragePercent: 70,
          weakTopics: [],
        },
      },
      groupStats: {
        finishedCount: 2,
        positioningAveragePercent: 50,
        latestRevisionOrEvalAveragePercent: 90,
        averageProgressionDelta: 40,
        weakestTopics: [],
      },
    };

    const vm = buildQuizBilanViewModel({
      session: {
        title: "PSC Lyon",
        type: "PSC",
        location: "Lyon",
        startDate: new Date("2026-12-04"),
        endDate: new Date("2026-12-05"),
      },
      inscriptions,
      quizData,
      formateurName: "Jean Formateur",
      now: new Date("2026-12-05T17:30:00"),
    });

    expect(vm.columns.map((c) => c.id)).toEqual(["qs1", "qs2"]);
    expect(vm.kpis).toEqual({
      finishedCount: "2",
      positioningAverage: "50%",
      revisionAverage: "90%",
      progressionAverage: "+40 pts",
    });
    expect(vm.rows[0]).toMatchObject({
      traineeName: "Alice Martin",
      cells: ["50% (5/10)", "90% (9/10)"],
      progressionLabel: "+40 pts",
    });
    expect(vm.rows[1]).toMatchObject({
      traineeName: "Lucas Bernard",
      cells: ["Non participé", "Non participé"],
      progressionLabel: "—",
    });
  });
});
