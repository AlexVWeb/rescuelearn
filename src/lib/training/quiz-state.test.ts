import { describe, it, expect } from "vitest";
import {
  canPerformHostAction,
  computeRemainingMs,
  computeResumedStartedAt,
  computeSpeedPoints,
  deriveQuizPhase,
  evaluateResponseTiming,
} from "./quiz-state";

describe("quiz-state", () => {
  describe("deriveQuizPhase", () => {
    it("retourne LOBBY, QUESTION_OPEN, QUESTION_PAUSED, QUESTION_REVEAL et FINISHED", () => {
      expect(
        deriveQuizPhase({
          status: "LOBBY",
          currentQuestionId: null,
          currentQuestionRevealedAt: null,
          pausedAt: null,
        })
      ).toBe("LOBBY");

      expect(
        deriveQuizPhase({
          status: "IN_PROGRESS",
          currentQuestionId: 1,
          currentQuestionRevealedAt: null,
          pausedAt: null,
        })
      ).toBe("QUESTION_OPEN");

      expect(
        deriveQuizPhase({
          status: "IN_PROGRESS",
          currentQuestionId: 1,
          currentQuestionRevealedAt: null,
          pausedAt: new Date("2026-12-04T10:00:10Z"),
        })
      ).toBe("QUESTION_PAUSED");

      expect(
        deriveQuizPhase({
          status: "IN_PROGRESS",
          currentQuestionId: 1,
          currentQuestionRevealedAt: new Date("2026-12-04T10:00:25Z"),
          pausedAt: null,
        })
      ).toBe("QUESTION_REVEAL");

      expect(
        deriveQuizPhase({
          status: "FINISHED",
          currentQuestionId: null,
          currentQuestionRevealedAt: null,
          pausedAt: null,
        })
      ).toBe("FINISHED");
    });
  });

  describe("computeRemainingMs", () => {
    it("retourne null en mode easy (sans chrono)", () => {
      expect(
        computeRemainingMs({
          difficulty: "easy",
          timePerQuestion: 30,
          currentQuestionStartedAt: new Date("2026-12-04T10:00:00Z"),
          pausedAt: null,
          pausedRemainingMs: null,
          nowMs: new Date("2026-12-04T10:00:10Z").getTime(),
        })
      ).toBeNull();
    });

    it("calcule le temps restant en cours et ne descend pas sous 0", () => {
      const start = new Date("2026-12-04T10:00:00Z");
      expect(
        computeRemainingMs({
          difficulty: "medium",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          pausedAt: null,
          pausedRemainingMs: null,
          nowMs: start.getTime() + 12_500,
        })
      ).toBe(17_500);

      expect(
        computeRemainingMs({
          difficulty: "medium",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          pausedAt: null,
          pausedRemainingMs: null,
          nowMs: start.getTime() + 45_000,
        })
      ).toBe(0);
    });

    it("fige le temps restant lorsque la question est en pause", () => {
      const start = new Date("2026-12-04T10:00:00Z");
      const pausedAt = new Date("2026-12-04T10:00:10Z");
      expect(
        computeRemainingMs({
          difficulty: "medium",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          pausedAt,
          pausedRemainingMs: 19_000,
          nowMs: start.getTime() + 99_000,
        })
      ).toBe(19_000);
    });
  });

  describe("evaluateResponseTiming", () => {
    it("autorise une période de grâce de 2s et refuse au-delà", () => {
      const start = new Date("2026-12-04T10:00:00Z");
      expect(
        evaluateResponseTiming({
          difficulty: "medium",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          nowMs: start.getTime() + 31_500,
        })
      ).toEqual({ responseTimeMs: 31_500, isTimeout: false });

      expect(
        evaluateResponseTiming({
          difficulty: "medium",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          nowMs: start.getTime() + 33_000,
        })
      ).toEqual({ responseTimeMs: 33_000, isTimeout: true });
    });

    it("n'expire jamais en mode easy", () => {
      const start = new Date("2026-12-04T10:00:00Z");
      expect(
        evaluateResponseTiming({
          difficulty: "easy",
          timePerQuestion: 30,
          currentQuestionStartedAt: start,
          nowMs: start.getTime() + 120_000,
        })
      ).toEqual({ responseTimeMs: 120_000, isTimeout: false });
    });
  });

  describe("computeSpeedPoints", () => {
    it("donne 0 si incorrect, 500 fixe en easy, et 500-1000 en medium/hard", () => {
      expect(
        computeSpeedPoints({
          isCorrect: false,
          difficulty: "medium",
          timePerQuestion: 30,
          responseTimeMs: 2000,
        })
      ).toBe(0);
      expect(
        computeSpeedPoints({
          isCorrect: true,
          difficulty: "easy",
          timePerQuestion: 30,
          responseTimeMs: 1000,
        })
      ).toBe(500);
      expect(
        computeSpeedPoints({
          isCorrect: true,
          difficulty: "medium",
          timePerQuestion: 30,
          responseTimeMs: 0,
        })
      ).toBe(1000);
      expect(
        computeSpeedPoints({
          isCorrect: true,
          difficulty: "medium",
          timePerQuestion: 30,
          responseTimeMs: 15_000,
        })
      ).toBe(750);
    });
  });

  describe("computeResumedStartedAt", () => {
    it("recale startedAt pour restaurer exactement le temps restant après pause", () => {
      const nowMs = new Date("2026-12-04T10:05:00Z").getTime();
      const resumed = computeResumedStartedAt({
        timePerQuestion: 30,
        pausedRemainingMs: 12_000,
        nowMs,
      });
      expect(resumed.getTime()).toBe(nowMs - 18_000);
    });
  });

  describe("canPerformHostAction", () => {
    it("contrôle les transitions valides par phase", () => {
      expect(canPerformHostAction("LOBBY", "start")).toBe(true);
      expect(canPerformHostAction("LOBBY", "reveal")).toBe(false);
      expect(canPerformHostAction("QUESTION_OPEN", "pause")).toBe(true);
      expect(canPerformHostAction("QUESTION_OPEN", "resume")).toBe(false);
      expect(canPerformHostAction("QUESTION_PAUSED", "resume")).toBe(true);
      expect(canPerformHostAction("QUESTION_PAUSED", "reveal")).toBe(true);
      expect(canPerformHostAction("QUESTION_REVEAL", "next")).toBe(true);
      expect(canPerformHostAction("FINISHED", "finish")).toBe(false);
    });
  });
});
