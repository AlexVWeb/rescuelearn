"use client";

import { Card, CardContent } from "@/components/ui/card";
import type { HostQuizLiveSnapshot } from "@/lib/training/quiz-schemas";
import { useLiveCockpitController } from "./hooks/use-live-cockpit-controller";
import { LiveCockpitToolbar } from "./live-cockpit-toolbar";
import { LiveQuestionPanel } from "./live-question-panel";
import { LiveTraineesRadar } from "./live-trainees-radar";
import { LiveMatrixPanel } from "./live-matrix-panel";

interface LiveCockpitProps {
  initialSnapshot: HostQuizLiveSnapshot;
  canAnimate: boolean;
  /** Permet de clôturer/annuler un quiz actif même après fermeture de la session. */
  canCloseActive?: boolean;
  onSessionFinished: () => void;
  onSessionDeleted: () => void;
}

export function LiveCockpit({
  initialSnapshot,
  canAnimate,
  canCloseActive = canAnimate,
  onSessionFinished,
  onSessionDeleted,
}: LiveCockpitProps) {
  const ctrl = useLiveCockpitController({
    initialSnapshot,
    canAnimate,
    canCloseActive,
    onSessionFinished,
    onSessionDeleted,
  });

  const { snapshot } = ctrl;

  return (
    <div className="space-y-4">
      <LiveCockpitToolbar
        snapshot={snapshot}
        realtimeMode={ctrl.realtimeMode}
        remainingSeconds={ctrl.remainingSeconds}
        busyAction={ctrl.busyAction}
        copiedCode={ctrl.copiedCode}
        isLastQuestion={ctrl.isLastQuestion}
        projectUrl={ctrl.projectUrl}
        canAnimate={canAnimate}
        canCloseActive={canCloseActive}
        onCopyCode={ctrl.handleCopyCode}
        onStart={ctrl.handleStart}
        onDeleteLobby={ctrl.handleDeleteLobby}
        onPause={ctrl.handlePause}
        onResume={ctrl.handleResume}
        onReveal={ctrl.handleReveal}
        onNext={ctrl.handleNext}
        onFinish={ctrl.handleFinish}
      />

      {snapshot.phase === "LOBBY" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="space-y-4 p-6">
              <h4 className="text-base font-semibold">
                Salle d&apos;attente — Connexion en 1 clic active
              </h4>
              <p className="text-muted-foreground text-sm">
                Une bannière <strong>« Quiz en direct »</strong> est maintenant
                visible en haut de l&apos;Espace Stagiaire (<code>/espace</code>
                ) de chaque participant concerné. Ils rejoignent sans saisir de
                pseudo.
              </p>
              <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                <div>
                  <p className="text-muted-foreground text-xs uppercase">
                    Stagiaires prêts
                  </p>
                  <p className="text-2xl font-bold tabular-nums">
                    {snapshot.participants.length} /{" "}
                    {snapshot.targetTrainees.length}
                  </p>
                </div>
                <p className="text-muted-foreground max-w-sm text-xs">
                  Vous pouvez démarrer à tout moment : un stagiaire en retard ou
                  dont le téléphone se met en veille pourra rejoindre en cours
                  de partie.
                </p>
              </div>
            </CardContent>
          </Card>

          <LiveTraineesRadar items={ctrl.radarItems} isLobby />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {ctrl.currentQuestion && ctrl.questionStats ? (
              <LiveQuestionPanel
                question={ctrl.currentQuestion}
                questionIndex={ctrl.currentQuestionIndex}
                totalQuestions={snapshot.questions.length}
                stats={ctrl.questionStats}
                totalParticipants={snapshot.participants.length}
                selectedOptionId={ctrl.selectedOptionId}
                onSelectOption={ctrl.handleSelectOption}
              />
            ) : (
              <Card>
                <CardContent className="py-10 text-center text-sm">
                  Ce quiz est terminé. Consultez la matrice ci-dessous ou ouvrez
                  le bilan détaillé.
                </CardContent>
              </Card>
            )}
          </div>

          <LiveTraineesRadar
            items={ctrl.radarItems}
            isLobby={false}
            filterOptionId={ctrl.selectedOptionId}
          />
        </div>
      )}

      <LiveMatrixPanel
        questions={snapshot.questions}
        participants={snapshot.participants}
        currentQuestionId={snapshot.currentQuestionId}
        passingScore={snapshot.passingScore}
        activityLog={ctrl.activityLog}
      />
    </div>
  );
}
