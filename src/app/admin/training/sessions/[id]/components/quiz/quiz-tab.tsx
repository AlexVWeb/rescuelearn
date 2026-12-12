"use client";

import dayjs from "dayjs";
import {
  AlertTriangle,
  BarChart3,
  Loader2,
  Play,
  Plus,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TrainingGroup } from "@/app/admin/training/types";
import {
  QUIZ_PURPOSE_LABELS,
  type SessionQuizData,
} from "@/lib/training/quiz-schemas";
import { useSessionQuizTab } from "./hooks/use-session-quiz-tab";
import { LaunchQuizDialog } from "./launch-quiz-dialog";
import { LiveCockpit } from "./live-cockpit";
import { QuizReportDialog } from "./quiz-report-dialog";

interface QuizTabProps {
  sessionId: string;
  sessionType: string;
  sessionStatus: string;
  groups: TrainingGroup[];
  currentUserId: string | null;
  canAnimate: boolean;
  initialData: SessionQuizData;
}

export function QuizTab({
  sessionId,
  sessionType,
  sessionStatus,
  groups,
  currentUserId,
  canAnimate,
  initialData,
}: QuizTabProps) {
  const isClosed = sessionStatus === "terminée" || sessionStatus === "annulée";
  const allowLaunch = canAnimate && !isClosed;

  const tab = useSessionQuizTab({ groups, currentUserId, initialData });
  const { groupStats } = initialData;

  return (
    <div className="space-y-6">
      {tab.isLoadingSelectedActive ? (
        <Card>
          <CardContent className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement du cockpit temps réel…
          </CardContent>
        </Card>
      ) : tab.activeSnapshot && tab.activeSnapshot.status !== "FINISHED" ? (
        <LiveCockpit
          key={tab.activeSnapshot.id}
          initialSnapshot={tab.activeSnapshot}
          canAnimate={allowLaunch}
          canCloseActive={canAnimate}
          onSessionFinished={tab.handleFinished}
          onSessionDeleted={tab.handleDeleted}
        />
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Quiz multijoueur en session</CardTitle>
            <CardDescription>
              Positionnement initial, révisions intermédiaires et bilans en
              direct. Les stagiaires rejoignent en 1 clic depuis leur portail
              /espace et leurs résultats alimentent la traçabilité pédagogique.
            </CardDescription>
          </div>
          {allowLaunch && (
            <Button
              type="button"
              onClick={() => tab.setLaunchOpen(true)}
              className="shrink-0"
            >
              <Plus className="mr-2 h-4 w-4" />
              Lancer un quiz
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {groupStats.finishedCount > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="bg-muted/30 rounded-lg border p-3">
                <p className="text-muted-foreground text-xs">
                  Moyenne Positionnement
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {groupStats.positioningAveragePercent !== null
                    ? `${groupStats.positioningAveragePercent}%`
                    : "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg border p-3">
                <p className="text-muted-foreground text-xs">
                  Moyenne Révision / Bilan
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {groupStats.latestRevisionOrEvalAveragePercent !== null
                    ? `${groupStats.latestRevisionOrEvalAveragePercent}%`
                    : "—"}
                </p>
              </div>
              <div className="bg-muted/30 rounded-lg border p-3">
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Progression moyenne
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {groupStats.averageProgressionDelta !== null
                    ? `${groupStats.averageProgressionDelta >= 0 ? "+" : ""}${groupStats.averageProgressionDelta} pts`
                    : "—"}
                </p>
              </div>
            </div>
          )}

          {groupStats.weakestTopics.some((t) => t.accuracyPercent < 70) && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                Notions à consolider sur cette session
              </p>
              <div className="flex flex-wrap gap-2">
                {groupStats.weakestTopics
                  .filter((t) => t.accuracyPercent < 70)
                  .map((t) => (
                    <Badge
                      key={t.topicId}
                      variant="outline"
                      className="gap-1.5"
                    >
                      <span>
                        {t.chapter} · {t.title}
                      </span>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                        {t.accuracyPercent}%
                      </span>
                    </Badge>
                  ))}
              </div>
            </div>
          )}

          {tab.otherActiveSessions.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">
                Autres quiz en cours sur cette session
              </h4>
              <ul className="divide-y rounded-lg border">
                {tab.otherActiveSessions.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3"
                  >
                    <div>
                      <p className="font-medium">{s.label || s.quizTitle}</p>
                      <p className="text-muted-foreground text-xs">
                        {s.groupName ? `Groupe ${s.groupName} · ` : ""}
                        {s.participantCount} participant(s)
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => tab.openCockpit(s.id)}
                    >
                      <Play className="mr-1.5 h-3.5 w-3.5" />
                      Ouvrir le cockpit
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-sm font-semibold">
              Historique des quiz ({tab.finishedSessions.length})
            </h4>
            {tab.finishedSessions.length === 0 ? (
              <p className="text-muted-foreground bg-muted/20 rounded-lg border border-dashed py-8 text-center text-sm">
                Aucun quiz terminé pour le moment. Lancez un quiz de
                positionnement initial pour évaluer le niveau de départ du
                groupe.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {tab.finishedSessions.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-col justify-between gap-3 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {s.label || s.quizTitle}
                        </span>
                        {s.purpose && (
                          <Badge variant="outline" className="text-xs">
                            {QUIZ_PURPOSE_LABELS[s.purpose]}
                          </Badge>
                        )}
                        {s.groupName && (
                          <Badge variant="secondary" className="text-xs">
                            {s.groupName}
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {s.quizTitle} · {s.questionCount} questions ·{" "}
                        {s.participantCount} participant(s)
                        {s.finishedAt
                          ? ` · ${dayjs(s.finishedAt).format("DD/MM/YYYY HH:mm")}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                      {s.averageAccuracyPercent !== null && (
                        <Badge
                          variant={
                            s.averageAccuracyPercent >= s.passingScore
                              ? "success"
                              : "warning"
                          }
                          className="tabular-nums"
                        >
                          Moy. {s.averageAccuracyPercent}%
                        </Badge>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => tab.setReportQuizId(s.id)}
                      >
                        <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                        Bilan détaillé
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <LaunchQuizDialog
        open={tab.launchOpen}
        onOpenChange={tab.setLaunchOpen}
        trainingSessionId={sessionId}
        sessionType={sessionType}
        groups={groups}
        defaultGroupId={tab.defaultGroupId}
        hasExistingQuizzes={initialData.sessions.length > 0}
        onCreated={tab.handleCreated}
      />

      <QuizReportDialog
        quizSessionId={tab.reportQuizId}
        onClose={() => tab.setReportQuizId(null)}
      />
    </div>
  );
}
