"use client";

import { Check, Download, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QUIZ_PURPOSE_LABELS } from "@/lib/training/quiz-schemas";
import { useQuizReport } from "./hooks/use-quiz-report";

interface QuizReportDialogProps {
  quizSessionId: string | null;
  onClose: () => void;
}

export function QuizReportDialog({
  quizSessionId,
  onClose,
}: QuizReportDialogProps) {
  const { snapshot, loading, matrix, questionStatsList, handleExportCsv } =
    useQuizReport({ quizSessionId, onClose });

  return (
    <Dialog open={quizSessionId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle>
                {snapshot
                  ? snapshot.label || snapshot.quizTitle
                  : "Rapport du quiz"}
              </DialogTitle>
              {snapshot && (
                <DialogDescription>
                  {snapshot.quizTitle}
                  {snapshot.purpose
                    ? ` · ${QUIZ_PURPOSE_LABELS[snapshot.purpose]}`
                    : ""}
                  {` · ${snapshot.participants.length} participant(s) · Seuil ${snapshot.passingScore}%`}
                </DialogDescription>
              )}
            </div>
            {snapshot && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
              >
                <Download className="mr-1.5 h-4 w-4" />
                Exporter CSV
              </Button>
            )}
          </div>
        </DialogHeader>

        {loading || !snapshot || !matrix ? (
          <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement du bilan…
          </div>
        ) : (
          <div className="space-y-6 py-2">
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">
                Résultats nominatifs ({matrix.rows.length})
              </h4>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">
                        Stagiaire
                      </th>
                      <th className="px-2.5 py-2 text-center font-semibold">
                        Score
                      </th>
                      {snapshot.questions.map((q, i) => (
                        <th
                          key={q.id}
                          className="px-2 py-2 text-center font-mono"
                          title={q.text}
                        >
                          Q{i + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {matrix.rows.map((row) => (
                      <tr key={row.participantId}>
                        <td className="px-3 py-2 font-medium whitespace-nowrap">
                          {row.displayName}
                        </td>
                        <td className="px-2.5 py-2 text-center tabular-nums">
                          <Badge variant={row.passed ? "success" : "warning"}>
                            {row.accuracyPercent !== null
                              ? `${row.accuracyPercent}%`
                              : "0%"}
                          </Badge>
                        </td>
                        {row.cells.map((cell) => (
                          <td
                            key={cell.questionId}
                            className="px-2 py-2 text-center"
                            title={cell.tooltip}
                          >
                            {cell.status === "correct" ? (
                              <Check className="mx-auto h-3.5 w-3.5 text-emerald-600" />
                            ) : cell.status === "wrong" ? (
                              <X className="mx-auto h-3.5 w-3.5 text-red-600" />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Analyse par question</h4>
              <div className="space-y-2">
                {questionStatsList.map(({ question, stats }, idx) => (
                  <div
                    key={question.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">
                        Q{idx + 1}. {question.text}
                      </p>
                      {question.topic && (
                        <p className="text-muted-foreground text-xs">
                          {question.topic.chapter} · {question.topic.title}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        stats.accuracyPercent === null
                          ? "secondary"
                          : stats.accuracyPercent >= 80
                            ? "success"
                            : stats.accuracyPercent >= 60
                              ? "warning"
                              : "destructive"
                      }
                      className="shrink-0 tabular-nums"
                    >
                      {stats.accuracyPercent !== null
                        ? `${stats.accuracyPercent}% (${stats.correctCount}/${stats.answeredCount})`
                        : "Aucune réponse"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
