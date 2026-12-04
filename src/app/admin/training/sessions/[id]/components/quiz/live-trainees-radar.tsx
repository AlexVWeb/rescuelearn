"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  WifiOff,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LiveTraineeRadarItem } from "@/lib/training/quiz-analytics";

type RadarFilter = "all" | "waiting" | "wrong" | "offline";

interface LiveTraineesRadarProps {
  items: LiveTraineeRadarItem[];
  isLobby: boolean;
  filterOptionId?: number | null;
}

export function LiveTraineesRadar({
  items,
  isLobby,
  filterOptionId = null,
}: LiveTraineesRadarProps) {
  const [filter, setFilter] = useState<RadarFilter>("all");

  const counts = useMemo(() => {
    let joined = 0;
    let answered = 0;
    let wrong = 0;
    let offline = 0;
    for (const item of items) {
      if (item.participantId) joined++;
      if (item.status === "answered") {
        answered++;
        if (item.currentAnswer && !item.currentAnswer.isCorrect) wrong++;
      }
      if (item.status === "disconnected" || item.status === "not_joined") {
        offline++;
      }
    }
    return { joined, answered, wrong, offline };
  }, [items]);

  const attentionList = useMemo(
    () => items.filter((i) => i.needsAttention),
    [items]
  );

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (
        filterOptionId !== null &&
        item.currentAnswer?.optionId !== filterOptionId
      ) {
        return false;
      }
      if (filter === "waiting") {
        return item.status === "thinking" || item.status === "disconnected";
      }
      if (filter === "wrong") {
        return item.currentAnswer !== null && !item.currentAnswer.isCorrect;
      }
      if (filter === "offline") {
        return item.status === "disconnected" || item.status === "not_joined";
      }
      return true;
    });
  }, [items, filter, filterOptionId]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            Radar stagiaires ({counts.joined}/{items.length})
          </CardTitle>
          {!isLobby && (
            <Badge variant="secondary" className="tabular-nums">
              {counts.answered} répondu{counts.answered > 1 ? "s" : ""}
            </Badge>
          )}
        </div>

        {/* Filtres rapides */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `Tous (${items.length})`],
              ["waiting", "En attente"],
              ["wrong", `Erreurs (${counts.wrong})`],
              ["offline", `Hors-ligne (${counts.offline})`],
            ] as [RadarFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                filter === key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
          {visibleItems.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-xs">
              Aucun stagiaire dans ce filtre.
            </p>
          ) : (
            visibleItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      item.status === "answered" || item.status === "thinking"
                        ? "bg-emerald-500"
                        : item.status === "disconnected"
                          ? "bg-amber-500"
                          : "bg-slate-300"
                    }`}
                    title={item.status}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.displayName}</p>
                    {item.accuracyPercent !== null && (
                      <p className="text-muted-foreground text-xs tabular-nums">
                        Cumul : {item.correctCount}/{item.answeredCount} (
                        {item.accuracyPercent}%)
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-xs">
                  {item.status === "answered" && item.currentAnswer ? (
                    <Badge
                      variant={
                        item.currentAnswer.isCorrect ? "success" : "destructive"
                      }
                      className="gap-1 font-mono"
                    >
                      {item.currentAnswer.isCorrect ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {item.currentAnswer.letter ?? "?"} ·{" "}
                      {(item.currentAnswer.responseTime / 1000).toFixed(1)}s
                    </Badge>
                  ) : item.status === "thinking" ? (
                    <Badge variant="outline" className="gap-1">
                      <Clock className="h-3 w-3" />
                      {isLobby ? "Prêt" : "Réfléchit…"}
                    </Badge>
                  ) : item.status === "disconnected" ? (
                    <Badge variant="warning" className="gap-1">
                      <WifiOff className="h-3 w-3" />
                      En veille
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      Non rejoint
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Alertes automatiques d'accompagnement individuel */}
        {attentionList.length > 0 && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              Stagiaires à accompagner ({attentionList.length})
            </p>
            <div className="space-y-1 text-xs">
              {attentionList.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between"
                >
                  <span className="font-medium">{item.displayName}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {item.accuracyPercent ?? 0}%
                    {item.consecutiveWrong >= 2
                      ? ` · ${item.consecutiveWrong} erreurs de suite`
                      : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
