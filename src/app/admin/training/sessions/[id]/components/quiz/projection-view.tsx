"use client";

import { useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Award, CheckCircle2, Pause, Timer, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  QUIZ_PURPOSE_LABELS,
  type HostQuizLiveSnapshot,
} from "@/lib/training/quiz-schemas";
import { buildProjectionViewModel } from "@/lib/training/quiz-view-models";
import { useHostQuizLive } from "./hooks/use-host-quiz-live";

interface ProjectionViewProps {
  initialSnapshot: HostQuizLiveSnapshot;
  portalUrl: string;
}

const OPTION_STYLES = [
  "border-rose-300 bg-rose-50/70 text-rose-950",
  "border-sky-300 bg-sky-50/70 text-sky-950",
  "border-amber-300 bg-amber-50/70 text-amber-950",
  "border-emerald-300 bg-emerald-50/70 text-emerald-950",
];

/**
 * Vue vidéoprojecteur plein écran purement déclarative (logique dans buildProjectionViewModel).
 */
export function ProjectionView({
  initialSnapshot,
  portalUrl,
}: ProjectionViewProps) {
  const { snapshot, remainingSeconds } = useHostQuizLive({ initialSnapshot });
  const vm = useMemo(() => buildProjectionViewModel(snapshot), [snapshot]);

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col justify-between p-8 md:p-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <div className="mb-1 flex items-center gap-2">
            {snapshot.purpose && (
              <Badge variant="outline" className="text-sm">
                {QUIZ_PURPOSE_LABELS[snapshot.purpose]}
              </Badge>
            )}
            {snapshot.groupName && (
              <Badge variant="secondary" className="text-sm">
                {snapshot.groupName}
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold md:text-3xl">
            {snapshot.label || snapshot.quizTitle}
          </h1>
          <p className="text-muted-foreground text-sm">
            {snapshot.trainingSessionTitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {remainingSeconds !== null && (
            <Badge
              variant={remainingSeconds <= 5 ? "destructive" : "default"}
              className="gap-2 px-4 py-2 font-mono text-2xl tabular-nums"
            >
              <Timer className="h-6 w-6" />
              {remainingSeconds}s
            </Badge>
          )}
          <Badge variant="secondary" className="gap-2 px-4 py-2 text-lg">
            <Users className="h-5 w-5" />
            {snapshot.phase === "LOBBY"
              ? `${snapshot.participants.length} / ${snapshot.targetTrainees.length} connectés`
              : vm.questionStats
                ? `${vm.questionStats.answeredCount} / ${snapshot.participants.length} réponses`
                : `${snapshot.participants.length} participants`}
          </Badge>
        </div>
      </header>

      <main className="mx-auto my-auto w-full max-w-5xl py-8">
        {snapshot.phase === "LOBBY" && (
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2">
            <div className="space-y-6">
              <h2 className="text-4xl font-extrabold tracking-tight">
                Rejoignez le quiz en 1 clic
              </h2>
              <p className="text-muted-foreground text-xl">
                Ouvrez votre <strong>Espace Stagiaire</strong> sur votre
                téléphone et cliquez sur <strong>« Rejoindre le quiz »</strong>.
              </p>
              {!snapshot.anonymousProjection &&
                snapshot.participants.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {snapshot.participants.map((p) => (
                      <Badge
                        key={p.id}
                        variant="secondary"
                        className="px-3 py-1.5 text-base"
                      >
                        {p.nickname}
                      </Badge>
                    ))}
                  </div>
                )}
            </div>

            <div className="flex flex-col items-center gap-4 rounded-2xl border bg-white p-8 text-slate-900 shadow-sm">
              <QRCodeSVG value={portalUrl} size={220} />
              <p className="text-center text-sm font-medium text-slate-600">
                Scannez pour ouvrir votre Espace Stagiaire
              </p>
            </div>
          </div>
        )}

        {(snapshot.phase === "QUESTION_OPEN" ||
          snapshot.phase === "QUESTION_PAUSED" ||
          snapshot.phase === "QUESTION_REVEAL") &&
          vm.currentQuestion &&
          vm.questionStats && (
            <div className="space-y-8">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="font-mono text-base">
                    Question {vm.currentQuestionIndex + 1} /{" "}
                    {snapshot.questions.length}
                  </Badge>
                  {snapshot.phase === "QUESTION_PAUSED" && (
                    <Badge variant="warning" className="gap-1.5 text-base">
                      <Pause className="h-4 w-4" />
                      En pause
                    </Badge>
                  )}
                </div>
                <h2 className="text-3xl leading-tight font-bold md:text-4xl">
                  {vm.currentQuestion.text}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {vm.questionStats.distribution.map((item, idx) => (
                  <div
                    key={item.optionId}
                    className={`rounded-2xl border-2 p-6 transition-all ${
                      vm.isRevealed
                        ? item.isCorrect
                          ? "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500"
                          : "border-muted bg-muted/30 opacity-65"
                        : OPTION_STYLES[idx % OPTION_STYLES.length]
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl font-extrabold">
                          {item.letter}.
                        </span>
                        <span className="text-xl font-semibold">
                          {item.text}
                        </span>
                      </div>
                      {vm.isRevealed && item.isCorrect && (
                        <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600" />
                      )}
                    </div>

                    {vm.isRevealed && (
                      <div className="mt-4 space-y-1">
                        <div className="flex justify-between text-sm font-semibold tabular-nums">
                          <span>{item.count} réponse(s)</span>
                          <span>{item.percent}%</span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-black/10">
                          <div
                            className={`h-full transition-all duration-500 ${
                              item.isCorrect ? "bg-emerald-600" : "bg-slate-500"
                            }`}
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {vm.isRevealed && vm.currentQuestion.explanation && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-lg text-emerald-950">
                  <strong>À retenir :</strong> {vm.currentQuestion.explanation}
                </div>
              )}
            </div>
          )}

        {snapshot.phase === "FINISHED" && (
          <div className="space-y-8 text-center">
            <div className="mx-auto inline-flex rounded-full bg-amber-100 p-5 text-amber-600">
              <Award className="h-14 w-14" />
            </div>
            <div className="space-y-2">
              <h2 className="text-4xl font-extrabold">Quiz terminé !</h2>
              {vm.collectiveAccuracy !== null && (
                <p className="text-muted-foreground text-2xl">
                  Taux de réussite collectif :{" "}
                  <strong className="text-foreground">
                    {vm.collectiveAccuracy}%
                  </strong>
                </p>
              )}
            </div>

            {vm.podium.length > 0 && (
              <div className="mx-auto max-w-lg space-y-3">
                {vm.podium.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border p-4 text-xl font-semibold"
                  >
                    <span>
                      #{idx + 1} · {p.nickname}
                    </span>
                    <span className="font-mono">{p.score} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="text-muted-foreground flex items-center justify-between border-t pt-4 text-xs">
        <span>RescueLearn — Mode Projection Salle</span>
        <span>Code salon : {snapshot.code}</span>
      </footer>
    </div>
  );
}
