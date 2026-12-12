"use client";

import { CheckCircle2, Clock, Pause, Timer, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { QuestionReferenceLink } from "@/components/question-reference-link";
import type {
  QuizAnswerRecordView,
  QuizDifficultyValue,
  QuizLivePhase,
  TraineeQuestionRevealView,
  TraineeQuizQuestionView,
} from "@/lib/training/quiz-schemas";

interface TraineeQuestionViewProps {
  question: TraineeQuizQuestionView;
  questionIndex: number;
  totalQuestions: number;
  phase: QuizLivePhase;
  difficulty: QuizDifficultyValue;
  timePerQuestion: number;
  remainingSeconds: number | null;
  myAnswer: QuizAnswerRecordView | null;
  selectedOptionId: number | null;
  submitting: boolean;
  reveal: TraineeQuestionRevealView | null;
  onSelectOption: (optionId: number) => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function TraineeQuestionView({
  question,
  questionIndex,
  totalQuestions,
  phase,
  difficulty,
  timePerQuestion,
  remainingSeconds,
  myAnswer,
  selectedOptionId,
  submitting,
  reveal,
  onSelectOption,
}: TraineeQuestionViewProps) {
  const isPaused = phase === "QUESTION_PAUSED";
  const isRevealed = phase === "QUESTION_REVEAL" && reveal !== null;
  const hasAnswered = myAnswer !== null || selectedOptionId !== null;
  const timedOut =
    difficulty !== "easy" && remainingSeconds !== null && remainingSeconds <= 0;
  const disabled =
    submitting ||
    hasAnswered ||
    isPaused ||
    phase !== "QUESTION_OPEN" ||
    timedOut;

  const pickedOptionId = myAnswer?.optionId ?? selectedOptionId;

  return (
    <div className="space-y-4">
      {/* Carte question + timer */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline" className="font-mono">
              Question {questionIndex + 1} / {totalQuestions}
            </Badge>
            {isPaused ? (
              <Badge variant="warning" className="gap-1">
                <Pause className="h-3.5 w-3.5" />
                En pause
              </Badge>
            ) : remainingSeconds !== null ? (
              <Badge
                variant={remainingSeconds <= 5 ? "destructive" : "secondary"}
                className="gap-1 font-mono tabular-nums"
              >
                <Timer className="h-3.5 w-3.5" />
                {remainingSeconds}s
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1">
                <Clock className="h-3.5 w-3.5" />
                Sans chrono
              </Badge>
            )}
          </div>

          {remainingSeconds !== null && (
            <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                className={`h-full transition-all duration-300 ${
                  remainingSeconds <= 5 ? "bg-destructive" : "bg-primary"
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, (remainingSeconds / Math.max(1, timePerQuestion)) * 100))}%`,
                }}
              />
            </div>
          )}

          {question.topic && (
            <p className="text-muted-foreground text-xs font-medium">
              {question.topic.chapter} · {question.topic.title}
            </p>
          )}

          <h2 className="text-lg leading-snug font-bold sm:text-xl">
            {question.text}
          </h2>
        </CardContent>
      </Card>

      {/* Options tactiles mobile-first */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {question.options.map((option, idx) => {
          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
          const isPicked = pickedOptionId === option.id;
          const isCorrectOption =
            isRevealed && reveal.correctOptionId === option.id;
          const isWrongPick = isRevealed && isPicked && !isCorrectOption;

          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectOption(option.id)}
              className={`flex min-h-[68px] w-full items-center gap-3 rounded-xl border-2 p-4 text-left text-base font-medium transition-all focus-visible:ring-2 focus-visible:outline-none ${
                isCorrectOption
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                  : isWrongPick
                    ? "border-red-500 bg-red-500/10 text-red-950 dark:text-red-100"
                    : isPicked
                      ? "border-primary bg-primary/10 ring-primary/30 ring-2"
                      : "bg-card hover:border-primary/50 hover:bg-muted/40 border-border"
              } ${
                disabled && !isPicked && !isCorrectOption ? "opacity-60" : ""
              }`}
            >
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  isCorrectOption
                    ? "bg-emerald-600 text-white"
                    : isWrongPick
                      ? "bg-red-600 text-white"
                      : isPicked
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                }`}
              >
                {letter}
              </span>
              <span className="flex-1 leading-snug">{option.text}</span>
              {isCorrectOption && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              )}
              {isWrongPick && (
                <XCircle className="h-5 w-5 shrink-0 text-red-600" />
              )}
            </button>
          );
        })}
      </div>

      {/* Retour d'état & Explication après révélation */}
      <div aria-live="polite">
        {isPaused && (
          <Card className="border-amber-500/40 bg-amber-500/10">
            <CardContent className="p-4 text-center text-sm font-medium">
              Le formateur a mis le chronomètre en pause.
            </CardContent>
          </Card>
        )}

        {!isPaused && hasAnswered && !isRevealed && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 text-center text-sm font-medium">
              {difficulty === "hard"
                ? "Réponse enregistrée. La correction sera disponible à la fin du quiz."
                : "Réponse enregistrée ! En attente de la correction du formateur…"}
            </CardContent>
          </Card>
        )}

        {isRevealed && (
          <Card
            className={
              myAnswer?.isCorrect
                ? "border-emerald-500/40 bg-emerald-500/5"
                : "border-red-500/30 bg-red-500/5"
            }
          >
            <CardContent className="space-y-2.5 p-4">
              <p className="font-semibold">
                {!myAnswer
                  ? "Temps écoulé — aucune réponse enregistrée."
                  : myAnswer.isCorrect
                    ? "Bonne réponse !"
                    : "Réponse incorrecte."}
              </p>
              {reveal.explanation && (
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {reveal.explanation}
                </p>
              )}
              {reveal.reference && (
                <QuestionReferenceLink reference={reveal.reference} />
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
