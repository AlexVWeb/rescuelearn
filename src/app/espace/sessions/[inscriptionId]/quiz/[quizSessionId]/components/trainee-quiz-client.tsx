"use client";

import Link from "next/link";
import { ArrowLeft, Loader2, Wifi } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  QUIZ_PURPOSE_LABELS,
  type TraineeQuizLiveSnapshot,
} from "@/lib/training/quiz-schemas";
import { useTraineeQuizLive } from "../hooks/use-trainee-quiz-live";
import { TraineeQuestionView } from "./trainee-question-view";
import { TraineeSummaryView } from "./trainee-summary-view";

interface TraineeQuizClientProps {
  inscriptionId: string;
  initialSnapshot: TraineeQuizLiveSnapshot;
}

export function TraineeQuizClient({
  inscriptionId,
  initialSnapshot,
}: TraineeQuizClientProps) {
  const {
    snapshot,
    remainingSeconds,
    selectedOptionId,
    submitting,
    currentQuestionIndex,
    currentQuestion,
    currentAnswer,
    handleSelectOption,
  } = useTraineeQuizLive({ inscriptionId, initialSnapshot });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/espace/sessions/${inscriptionId}`}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          Ma formation
        </Link>

        <div className="flex items-center gap-2">
          {snapshot.purpose && (
            <Badge variant="outline" className="text-xs">
              {QUIZ_PURPOSE_LABELS[snapshot.purpose]}
            </Badge>
          )}
          <Badge variant="secondary" className="gap-1 text-xs">
            <Wifi className="h-3 w-3" />
            {snapshot.participant.nickname}
          </Badge>
        </div>
      </div>

      {snapshot.phase === "LOBBY" && (
        <Card>
          <CardContent className="space-y-4 p-8 text-center">
            <Loader2 className="text-primary mx-auto h-10 w-10 animate-spin" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold">
                {snapshot.label || snapshot.quizTitle}
              </h1>
              <p className="text-muted-foreground text-sm">
                Vous êtes connecté en tant que{" "}
                <strong className="text-foreground">
                  {snapshot.participant.nickname}
                </strong>
                .
              </p>
            </div>
            <p className="text-muted-foreground text-sm">
              Le quiz démarrera automatiquement dès que votre formateur le
              lancera. Gardez cette page ouverte.
            </p>
          </CardContent>
        </Card>
      )}

      {(snapshot.phase === "QUESTION_OPEN" ||
        snapshot.phase === "QUESTION_PAUSED" ||
        snapshot.phase === "QUESTION_REVEAL") &&
        currentQuestion && (
          <TraineeQuestionView
            question={currentQuestion}
            questionIndex={currentQuestionIndex}
            totalQuestions={snapshot.questions.length}
            phase={snapshot.phase}
            difficulty={snapshot.difficulty}
            timePerQuestion={snapshot.timePerQuestion}
            remainingSeconds={remainingSeconds}
            myAnswer={currentAnswer}
            selectedOptionId={selectedOptionId}
            submitting={submitting}
            reveal={snapshot.revealsByQuestionId[currentQuestion.id] ?? null}
            onSelectOption={handleSelectOption}
          />
        )}

      {snapshot.phase === "FINISHED" && (
        <TraineeSummaryView inscriptionId={inscriptionId} snapshot={snapshot} />
      )}
    </div>
  );
}
