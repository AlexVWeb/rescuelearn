import { describe, expect, it } from "vitest";
import {
  buildProgressionPrompt,
  findIncompleteExercise,
  toProgressionLesson,
} from "./progression";

const quiz = {
  type: "QUIZ_QUESTION",
  questionText: "Quelle est la première action ?",
  options: ["Protéger", "Alerter", "Secourir", "Attendre"],
  correctAnswer: 0,
};

describe("findIncompleteExercise", () => {
  it("accepte une leçon complète", () => {
    expect(
      findIncompleteExercise([
        { type: "MICRO_COURSE", courseContent: "# Cours" },
        quiz,
        { type: "FLASHCARD", flashcardInfo: "Notion clé" },
      ])
    ).toBeNull();
  });

  it("rejette un quiz sans options", () => {
    expect(findIncompleteExercise([{ ...quiz, options: [] }])).toMatch(
      /options manquantes/
    );
  });

  it("rejette un quiz avec une option vide", () => {
    expect(
      findIncompleteExercise([{ ...quiz, options: ["A", "B", "", "D"] }])
    ).toMatch(/options manquantes/);
  });

  it("rejette un quiz sans question ou avec une bonne réponse hors bornes", () => {
    expect(findIncompleteExercise([{ ...quiz, questionText: " " }])).toMatch(
      /question vide/
    );
    expect(findIncompleteExercise([{ ...quiz, correctAnswer: 4 }])).toMatch(
      /bonne réponse invalide/
    );
  });

  it("rejette un cours ou une fiche vide", () => {
    expect(findIncompleteExercise([{ type: "MICRO_COURSE" }])).toMatch(
      /cours vide/
    );
    expect(findIncompleteExercise([{ type: "FLASHCARD" }])).toMatch(
      /fiche vide/
    );
  });
});

describe("mini-games in node generation", () => {
  it("places valid mini-games right after the courses and drops invalid ones", () => {
    const lesson = toProgressionLesson({
      title: "t",
      description: "d",
      microCourses: [{ courseTitle: "c", courseContent: "# c" }],
      quizzes: [
        { questionText: "q", options: ["a", "b", "c", "d"], correctAnswer: 0 },
      ],
      miniGames: [
        { kind: "ORDERING", prompt: "p", steps: ["a", "b", "c", "d"] },
        { kind: "MATCHING", prompt: "p", pairs: [] },
      ],
    });
    expect(lesson.exercises.map((e) => e.type)).toEqual([
      "MICRO_COURSE",
      "MINI_GAME",
      "QUIZ_QUESTION",
    ]);
    expect(lesson.exercises[1].gameConfig?.kind).toBe("ORDERING");
  });

  it("describes mini-games in the prompt only when requested", () => {
    const base = { microCourseCount: 1, quizCount: 1, flashcardCount: 0 };
    expect(buildProgressionPrompt("Hémorragies", base)).not.toContain(
      "miniGames"
    );
    expect(
      buildProgressionPrompt("Hémorragies", { ...base, miniGameCount: 1 })
    ).toContain('"miniGames"');
  });
});
