import { describe, it, expect } from "vitest";
import {
  buildProjectionViewModel,
  buildQuizMatrixViewModel,
  buildQuizReportCsv,
  buildTraineeSummaryViewModel,
  escapeCsvCell,
} from "./quiz-view-models";
import type {
  HostQuizLiveSnapshot,
  TraineeQuizLiveSnapshot,
} from "./quiz-schemas";

function makeHostSnapshot(): HostQuizLiveSnapshot {
  return {
    id: "qs1",
    code: "AB12",
    trainingSessionId: "ts1",
    trainingSessionTitle: "PSC Lyon",
    quizId: 10,
    quizTitle: "PSC Bases",
    passingScore: 70,
    timePerQuestion: 30,
    status: "FINISHED",
    phase: "FINISHED",
    purpose: "REVISION",
    label: "Révision",
    groupId: null,
    groupName: null,
    difficulty: "medium",
    pacingMode: "HOST_CONTROLLED",
    currentQuestionId: null,
    currentQuestionStartedAt: null,
    currentQuestionRevealedAt: null,
    pausedAt: null,
    pausedRemainingMs: null,
    startedAt: "2026-12-04T09:00:00Z",
    finishedAt: "2026-12-04T09:10:00Z",
    createdAt: "2026-12-04T08:55:00Z",
    showLeaderboardToTrainees: true,
    anonymousProjection: true,
    serverNow: "2026-12-04T09:10:00Z",
    targetTrainees: [],
    questions: [
      {
        id: 1,
        text: "Question 1",
        correctAnswer: "A",
        correctOptionId: 11,
        explanation: "Exp 1",
        reference: null,
        topic: { id: "t1", chapter: "Alerte", title: "Numéros" },
        options: [
          { id: 11, text: "15" },
          { id: 12, text: "999" },
        ],
      },
      {
        id: 2,
        text: "Question 2",
        correctAnswer: "B",
        correctOptionId: 22,
        explanation: "Exp 2",
        reference: null,
        topic: null,
        options: [
          { id: 21, text: "Non" },
          { id: 22, text: "Oui" },
        ],
      },
    ],
    participants: [
      {
        id: "p2",
        nickname: "Lucas B.",
        traineeId: "tr2",
        traineeFullName: 'Lucas; "Bernard"',
        score: 600,
        joinedAt: "2026-12-04T09:00:00Z",
        answers: [
          {
            id: "a1",
            participantId: "p2",
            questionId: 1,
            optionId: 11,
            isCorrect: true,
            responseTime: 4000,
            answeredAt: "2026-12-04T09:01:00Z",
          },
          {
            id: "a2",
            participantId: "p2",
            questionId: 2,
            optionId: 21,
            isCorrect: false,
            responseTime: 6000,
            answeredAt: "2026-12-04T09:02:00Z",
          },
        ],
      },
      {
        id: "p1",
        nickname: "Alice M.",
        traineeId: "tr1",
        traineeFullName: "Alice Martin",
        score: 1800,
        joinedAt: "2026-12-04T09:00:00Z",
        answers: [
          {
            id: "a3",
            participantId: "p1",
            questionId: 1,
            optionId: 11,
            isCorrect: true,
            responseTime: 2000,
            answeredAt: "2026-12-04T09:01:00Z",
          },
          {
            id: "a4",
            participantId: "p1",
            questionId: 2,
            optionId: 22,
            isCorrect: true,
            responseTime: 2000,
            answeredAt: "2026-12-04T09:02:00Z",
          },
        ],
      },
    ],
  };
}

describe("quiz-view-models", () => {
  it("construit la matrice triée alphabétiquement avec taux par question", () => {
    const snap = makeHostSnapshot();
    const matrix = buildQuizMatrixViewModel({
      questions: snap.questions,
      participants: snap.participants,
      currentQuestionId: null,
      passingScore: snap.passingScore,
    });

    expect(matrix.rows[0]).toMatchObject({
      displayName: "Alice Martin",
      accuracyPercent: 100,
      passed: true,
      avgResponseLabel: "2.0s",
    });
    expect(matrix.rows[1]).toMatchObject({
      accuracyPercent: 50,
      passed: false,
      avgResponseLabel: "5.0s",
    });
    expect(matrix.questionAccuracyPercents).toEqual([100, 50]);
  });

  it("calcule le podium et le taux collectif pour la vue projection", () => {
    const vm = buildProjectionViewModel(makeHostSnapshot());
    expect(vm.collectiveAccuracy).toBe(75);
    expect(vm.podium.map((p) => p.nickname)).toEqual(["Alice M.", "Lucas B."]);
  });

  it("génère un CSV correctement échappé", () => {
    expect(escapeCsvCell('A; "B"')).toBe('"A; ""B"""');
    const csv = buildQuizReportCsv(makeHostSnapshot());
    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "Stagiaire;Score (%);Bonnes réponses;Total questions;Seuil atteint;Q1;Q2"
    );
    expect(lines[1]).toContain('"Lucas; ""Bernard""";50;1;2;Non;Juste;Faux');
  });

  it("construit le bilan individuel stagiaire et liste les notions à revoir", () => {
    const snap: TraineeQuizLiveSnapshot = {
      id: "qs1",
      trainingSessionId: "ts1",
      quizTitle: "PSC Bases",
      passingScore: 70,
      timePerQuestion: 30,
      status: "FINISHED",
      phase: "FINISHED",
      purpose: "POSITIONING",
      label: null,
      difficulty: "medium",
      pacingMode: "HOST_CONTROLLED",
      currentQuestionId: null,
      currentQuestionStartedAt: null,
      currentQuestionRevealedAt: null,
      pausedAt: null,
      pausedRemainingMs: null,
      showLeaderboardToTrainees: false,
      serverNow: "2026-12-04T09:10:00Z",
      participant: { id: "p1", nickname: "Alice M.", score: 800 },
      questions: [
        {
          id: 1,
          text: "Q1",
          topic: { id: "t1", chapter: "Alerte", title: "Numéros" },
          options: [
            { id: 11, text: "15" },
            { id: 12, text: "999" },
          ],
        },
        {
          id: 2,
          text: "Q2",
          topic: { id: "t2", chapter: "Hémorragie", title: "Compression" },
          options: [
            { id: 21, text: "Non" },
            { id: 22, text: "Oui" },
          ],
        },
      ],
      myAnswers: [
        {
          id: "a1",
          participantId: "p1",
          questionId: 1,
          optionId: 11,
          isCorrect: true,
          responseTime: 2000,
          answeredAt: "2026-12-04T09:01:00Z",
        },
      ],
      revealsByQuestionId: {
        1: {
          questionId: 1,
          correctOptionId: 11,
          explanation: "Bien",
          reference: null,
        },
        2: {
          questionId: 2,
          correctOptionId: 22,
          explanation: "Comprimer",
          reference: null,
        },
      },
      leaderboard: [],
    };

    const vm = buildTraineeSummaryViewModel(snap);
    expect(vm.accuracyPercent).toBe(50);
    expect(vm.passed).toBe(false);
    expect(vm.weakTopics).toEqual([
      { id: "t2", chapter: "Hémorragie", title: "Compression" },
    ]);
    expect(vm.questionRows[1]).toMatchObject({
      pickedText: "Non répondu",
      correctText: "Oui",
      isCorrect: false,
    });
  });
});
