"use client";

import {
  Check,
  Copy,
  Eye,
  Flag,
  Loader2,
  MonitorPlay,
  Pause,
  Play,
  SkipForward,
  Timer,
  Trash2,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  QUIZ_PURPOSE_LABELS,
  type HostQuizLiveSnapshot,
} from "@/lib/training/quiz-schemas";

interface LiveCockpitToolbarProps {
  snapshot: HostQuizLiveSnapshot;
  realtimeMode: "connecting" | "live" | "polling";
  remainingSeconds: number | null;
  busyAction: string | null;
  copiedCode: boolean;
  isLastQuestion: boolean;
  projectUrl: string;
  canAnimate: boolean;
  canCloseActive: boolean;
  onCopyCode: () => void;
  onStart: () => void;
  onDeleteLobby: () => void;
  onPause: () => void;
  onResume: () => void;
  onReveal: () => void;
  onNext: () => void;
  onFinish: () => void;
}

const PHASE_LABELS: Record<HostQuizLiveSnapshot["phase"], string> = {
  LOBBY: "Salon ouvert",
  QUESTION_OPEN: "En direct",
  QUESTION_PAUSED: "En pause",
  QUESTION_REVEAL: "Débriefing",
  FINISHED: "Terminé",
};

export function LiveCockpitToolbar({
  snapshot,
  realtimeMode,
  remainingSeconds,
  busyAction,
  copiedCode,
  isLastQuestion,
  projectUrl,
  canAnimate,
  canCloseActive,
  onCopyCode,
  onStart,
  onDeleteLobby,
  onPause,
  onResume,
  onReveal,
  onNext,
  onFinish,
}: LiveCockpitToolbarProps) {
  return (
    <Card className="border-primary/30 bg-primary/[0.02]">
      <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={snapshot.phase === "FINISHED" ? "secondary" : "default"}
              className="gap-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {PHASE_LABELS[snapshot.phase]}
            </Badge>
            {snapshot.purpose && (
              <Badge variant="outline">
                {QUIZ_PURPOSE_LABELS[snapshot.purpose]}
              </Badge>
            )}
            {snapshot.groupName && (
              <Badge variant="secondary">Groupe : {snapshot.groupName}</Badge>
            )}
            <Badge
              variant="outline"
              className="gap-1 text-xs font-normal"
              title={
                realtimeMode === "live"
                  ? "Temps réel actif"
                  : "Synchronisation automatique de secours (3s)"
              }
            >
              <Wifi className="h-3 w-3" />
              {realtimeMode === "live" ? "Live" : "Sync auto"}
            </Badge>
          </div>
          <h3 className="text-lg font-semibold">
            {snapshot.label || snapshot.quizTitle}
          </h3>
          <p className="text-muted-foreground text-xs">
            {snapshot.quizTitle} · Code{" "}
            <span className="font-mono font-semibold">{snapshot.code}</span> ·{" "}
            {snapshot.participants.length}/{snapshot.targetTrainees.length}{" "}
            stagiaires dans le salon
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {remainingSeconds !== null && (
            <Badge
              variant={remainingSeconds <= 5 ? "destructive" : "secondary"}
              className="gap-1 px-3 py-1.5 font-mono text-sm tabular-nums"
            >
              <Timer className="h-4 w-4" />
              {remainingSeconds}s
            </Badge>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCopyCode}
          >
            {copiedCode ? (
              <Check className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            {copiedCode ? "Copié" : snapshot.code}
          </Button>

          <Button type="button" variant="outline" size="sm" asChild>
            <a href={projectUrl} target="_blank" rel="noopener noreferrer">
              <MonitorPlay className="mr-1.5 h-3.5 w-3.5" />
              Mode Projection
            </a>
          </Button>

          {canAnimate && snapshot.phase === "LOBBY" && (
            <Button
              type="button"
              size="sm"
              disabled={busyAction !== null}
              onClick={onStart}
            >
              {busyAction === "start" ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-1.5 h-4 w-4" />
              )}
              Démarrer
            </Button>
          )}

          {canCloseActive && snapshot.phase === "LOBBY" && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busyAction !== null}
              onClick={onDeleteLobby}
              aria-label="Annuler le salon"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}

          {canAnimate && snapshot.phase === "QUESTION_OPEN" && (
            <>
              {snapshot.difficulty !== "easy" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={onPause}
                >
                  <Pause className="mr-1.5 h-3.5 w-3.5" />
                  Pause
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={busyAction !== null}
                onClick={onReveal}
              >
                {busyAction === "reveal" ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Eye className="mr-1.5 h-4 w-4" />
                )}
                Révéler correction
              </Button>
            </>
          )}

          {canAnimate && snapshot.phase === "QUESTION_PAUSED" && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busyAction !== null}
                onClick={onResume}
              >
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Reprendre
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction !== null}
                onClick={onReveal}
              >
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                Révéler
              </Button>
            </>
          )}

          {canAnimate && snapshot.phase === "QUESTION_REVEAL" && (
            <Button
              type="button"
              size="sm"
              disabled={busyAction !== null}
              onClick={onNext}
            >
              {busyAction === "next" ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : isLastQuestion ? (
                <Flag className="mr-1.5 h-4 w-4" />
              ) : (
                <SkipForward className="mr-1.5 h-4 w-4" />
              )}
              {isLastQuestion ? "Terminer le quiz" : "Question suivante"}
            </Button>
          )}

          {canCloseActive &&
            snapshot.phase !== "LOBBY" &&
            snapshot.phase !== "FINISHED" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busyAction !== null}
                onClick={onFinish}
              >
                Clôturer
              </Button>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
