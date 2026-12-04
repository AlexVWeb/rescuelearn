"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QuestionReferenceLink } from "@/components/question-reference-link";
import type { HostQuizQuestionView } from "@/lib/training/quiz-schemas";
import type { QuestionLiveStats } from "@/lib/training/quiz-analytics";

interface LiveQuestionPanelProps {
  question: HostQuizQuestionView;
  questionIndex: number;
  totalQuestions: number;
  stats: QuestionLiveStats;
  totalParticipants: number;
  selectedOptionId: number | null;
  onSelectOption: (optionId: number | null) => void;
}

export function LiveQuestionPanel({
  question,
  questionIndex,
  totalQuestions,
  stats,
  totalParticipants,
  selectedOptionId,
  onSelectOption,
}: LiveQuestionPanelProps) {
  const [explanationOpen, setExplanationOpen] = useState(true);

  const accuracyTone =
    stats.accuracyPercent === null
      ? "secondary"
      : stats.accuracyPercent >= 80
        ? "success"
        : stats.accuracyPercent >= 60
          ? "warning"
          : "destructive";

  return (
    <Card className="h-full">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono">
              Question {questionIndex + 1} / {totalQuestions}
            </Badge>
            {question.topic && (
              <Badge variant="secondary" className="text-xs">
                {question.topic.chapter} · {question.topic.title}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline" className="gap-1">
              <Users className="h-3.5 w-3.5" />
              {stats.answeredCount} / {totalParticipants} réponses
            </Badge>
            {stats.avgResponseTimeMs !== null && (
              <Badge variant="outline" className="gap-1">
                <Clock className="h-3.5 w-3.5" />
                Moy. {(stats.avgResponseTimeMs / 1000).toFixed(1)}s
              </Badge>
            )}
            <Badge variant={accuracyTone}>
              {stats.accuracyPercent !== null
                ? `Réussite ${stats.accuracyPercent}%`
                : "En attente"}
            </Badge>
          </div>
        </div>

        <CardTitle className="text-lg leading-snug">{question.text}</CardTitle>

        {stats.needsReview && (
          <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Taux de réussite inférieur à 60% — notion à reprendre à l&apos;oral
            lors du débriefing.
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Histogramme temps réel cliquable A / B / C / D */}
        <div className="space-y-2.5">
          {stats.distribution.map((item) => {
            const isSelected = selectedOptionId === item.optionId;
            return (
              <button
                key={item.optionId}
                type="button"
                onClick={() =>
                  onSelectOption(isSelected ? null : item.optionId)
                }
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  item.isCorrect
                    ? "border-emerald-500/50 bg-emerald-500/5"
                    : "border-border bg-card hover:bg-muted/30"
                } ${isSelected ? "ring-primary ring-2" : ""}`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                        item.isCorrect
                          ? "bg-emerald-600 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.letter}
                    </span>
                    <span>{item.text}</span>
                    {item.isCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
                    {item.count} ({item.percent}%)
                  </span>
                </div>

                {/* Barre de répartition */}
                <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                  <div
                    className={`h-full transition-all duration-300 ${
                      item.isCorrect ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>

                {/* Drill-down nominatif au clic sur l'option */}
                {isSelected && (
                  <div className="mt-2.5 border-t pt-2 text-xs">
                    {item.responders.length === 0 ? (
                      <span className="text-muted-foreground">
                        Aucun stagiaire n&apos;a choisi cette option.
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {item.responders.map((r) => (
                          <Badge
                            key={r.participantId}
                            variant={item.isCorrect ? "secondary" : "outline"}
                            className="font-normal"
                          >
                            {r.displayName} ·{" "}
                            {(r.responseTime / 1000).toFixed(1)}s
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Explication pédagogique & Référence Référentiel */}
        {(question.explanation || question.reference) && (
          <div className="bg-muted/30 rounded-lg border">
            <button
              type="button"
              onClick={() => setExplanationOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold"
            >
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                Repère pédagogique &amp; Référentiel
              </span>
              {explanationOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {explanationOpen && (
              <div className="space-y-2 border-t px-3 py-2.5 text-sm">
                {question.explanation && (
                  <p className="text-muted-foreground leading-relaxed">
                    {question.explanation}
                  </p>
                )}
                {question.reference && (
                  <QuestionReferenceLink reference={question.reference} />
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
