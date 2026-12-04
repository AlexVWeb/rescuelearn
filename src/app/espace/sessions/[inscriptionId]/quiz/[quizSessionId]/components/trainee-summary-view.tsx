"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, Award, CheckCircle2, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QuestionReferenceLink } from "@/components/question-reference-link";
import type { TraineeQuizLiveSnapshot } from "@/lib/training/quiz-schemas";
import { buildTraineeSummaryViewModel } from "@/lib/training/quiz-view-models";

interface TraineeSummaryViewProps {
  inscriptionId: string;
  snapshot: TraineeQuizLiveSnapshot;
}

export function TraineeSummaryView({
  inscriptionId,
  snapshot,
}: TraineeSummaryViewProps) {
  const vm = useMemo(() => buildTraineeSummaryViewModel(snapshot), [snapshot]);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <div className="bg-primary/10 text-primary mx-auto inline-flex rounded-full p-3.5">
            <Award className="h-9 w-9" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-bold">Quiz terminé !</h2>
            <p className="text-muted-foreground text-sm">
              {snapshot.label || snapshot.quizTitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="bg-muted/40 rounded-xl border px-5 py-3">
              <p className="text-muted-foreground text-xs">Votre score</p>
              <p className="text-3xl font-extrabold tabular-nums">
                {vm.accuracyPercent}%
              </p>
              <p className="text-muted-foreground text-xs">
                {vm.correct} / {vm.total} bonnes réponses
              </p>
            </div>
          </div>
          <div>
            <Badge variant={vm.passed ? "success" : "secondary"}>
              {vm.passed
                ? `Seuil atteint (${snapshot.passingScore}%)`
                : `Seuil indicatif : ${snapshot.passingScore}%`}
            </Badge>
          </div>

          {vm.weakTopics.length > 0 && (
            <div className="bg-muted/30 mx-auto max-w-lg rounded-lg border p-3 text-left">
              <p className="mb-1.5 text-xs font-semibold">Notions à revoir :</p>
              <div className="flex flex-wrap gap-1.5">
                {vm.weakTopics.map((t) => (
                  <Badge
                    key={t.id}
                    variant="outline"
                    className="text-xs font-normal"
                  >
                    {t.chapter} · {t.title}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2">
            <Button asChild>
              <Link href={`/espace/sessions/${inscriptionId}`}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Retour à ma formation
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {snapshot.showLeaderboardToTrainees &&
        snapshot.leaderboard.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4" />
                Classement du groupe
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {snapshot.leaderboard.map((row, idx) => (
                <div
                  key={row.participantId}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${
                    row.isMe ? "border-primary bg-primary/5 font-semibold" : ""
                  }`}
                >
                  <span>
                    #{idx + 1} · {row.nickname} {row.isMe ? "(vous)" : ""}
                  </span>
                  <span className="font-mono text-xs tabular-nums">
                    {row.correctCount}/{vm.total} · {row.score} pts
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Correction détaillée</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {vm.questionRows.map((row) => (
            <div key={row.id} className="space-y-1.5 rounded-lg border p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">
                  Q{row.index}. {row.text}
                </p>
                {row.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                )}
              </div>
              <p className="text-muted-foreground text-xs">
                Votre réponse :{" "}
                <strong className="text-foreground">{row.pickedText}</strong>
              </p>
              {row.correctText && !row.isCorrect && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Bonne réponse : <strong>{row.correctText}</strong>
                </p>
              )}
              {row.explanation && (
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {row.explanation}
                </p>
              )}
              {row.reference && (
                <QuestionReferenceLink
                  reference={row.reference}
                  className="pt-1 text-xs"
                />
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
