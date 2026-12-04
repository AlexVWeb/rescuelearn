"use client";

import { useMemo, useState } from "react";
import { Check, Clock, Grid3X3, Radio, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  HostQuizQuestionView,
  QuizParticipantView,
} from "@/lib/training/quiz-schemas";
import { buildQuizMatrixViewModel } from "@/lib/training/quiz-view-models";
import type { LiveActivityEvent } from "./hooks/use-host-quiz-live";

interface LiveMatrixPanelProps {
  questions: HostQuizQuestionView[];
  participants: QuizParticipantView[];
  currentQuestionId: number | null;
  passingScore: number;
  activityLog: LiveActivityEvent[];
}

export function LiveMatrixPanel({
  questions,
  participants,
  currentQuestionId,
  passingScore,
  activityLog,
}: LiveMatrixPanelProps) {
  const [tab, setTab] = useState<"matrix" | "feed">("matrix");

  const matrix = useMemo(
    () =>
      buildQuizMatrixViewModel({
        questions,
        participants,
        currentQuestionId,
        passingScore,
      }),
    [questions, participants, currentQuestionId, passingScore]
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="text-base">Suivi détaillé en direct</CardTitle>
        <div className="bg-muted inline-flex rounded-lg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("matrix")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
              tab === "matrix"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Matrice Stagiaires × Questions
          </button>
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
              tab === "feed"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Flux ({activityLog.length})
          </button>
        </div>
      </CardHeader>

      <CardContent>
        {tab === "matrix" ? (
          matrix.rows.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              La matrice se remplira dès que les stagiaires rejoindront le quiz.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="sticky left-0 z-10 bg-inherit px-3 py-2 text-left font-semibold">
                      Stagiaire
                    </th>
                    <th className="px-2.5 py-2 text-center font-semibold">
                      Score
                    </th>
                    {questions.map((q, idx) => (
                      <th
                        key={q.id}
                        title={q.text}
                        className={`px-2 py-2 text-center font-mono font-semibold ${
                          q.id === currentQuestionId
                            ? "bg-primary/10 text-primary"
                            : ""
                        }`}
                      >
                        Q{idx + 1}
                      </th>
                    ))}
                    <th className="px-2.5 py-2 text-right font-semibold">
                      Moy.
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {matrix.rows.map((row) => (
                    <tr key={row.participantId} className="hover:bg-muted/30">
                      <td className="bg-background sticky left-0 px-3 py-2 font-medium whitespace-nowrap">
                        {row.displayName}
                      </td>
                      <td className="px-2.5 py-2 text-center tabular-nums">
                        {row.accuracyPercent !== null ? (
                          <Badge
                            variant={row.passed ? "success" : "warning"}
                            className="px-1.5 py-0 text-[11px]"
                          >
                            {row.accuracyPercent}%
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {row.cells.map((cell) => (
                        <td
                          key={cell.questionId}
                          className={`px-2 py-2 text-center ${
                            cell.isCurrent ? "bg-primary/5" : ""
                          }`}
                          title={cell.tooltip}
                        >
                          {cell.status === "correct" ? (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          ) : cell.status === "wrong" ? (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-500/15 text-red-700 dark:text-red-300">
                              <X className="h-3.5 w-3.5" />
                            </span>
                          ) : cell.status === "current" ? (
                            <Clock className="text-muted-foreground mx-auto h-3.5 w-3.5" />
                          ) : (
                            <span className="text-muted-foreground">·</span>
                          )}
                        </td>
                      ))}
                      <td className="text-muted-foreground px-2.5 py-2 text-right font-mono tabular-nums">
                        {row.avgResponseLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-muted/40 border-t font-medium">
                  <tr>
                    <td className="sticky left-0 bg-inherit px-3 py-2">
                      Réussite / question
                    </td>
                    <td />
                    {matrix.questionAccuracyPercents.map((pct, idx) => (
                      <td
                        key={questions[idx].id}
                        className={`px-2 py-2 text-center font-mono tabular-nums ${
                          pct !== null && pct < 60
                            ? "font-bold text-red-600 dark:text-red-400"
                            : "text-muted-foreground"
                        }`}
                      >
                        {pct !== null ? `${pct}%` : "—"}
                      </td>
                    ))}
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        ) : activityLog.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            Aucun événement enregistré pour le moment.
          </p>
        ) : (
          <ul className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
            {activityLog.map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5"
              >
                <span
                  className={
                    ev.tone === "success"
                      ? "text-emerald-700 dark:text-emerald-300"
                      : ev.tone === "error"
                        ? "text-red-700 dark:text-red-300"
                        : ""
                  }
                >
                  {ev.message}
                </span>
                <span className="text-muted-foreground shrink-0 font-mono">
                  {ev.at}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
