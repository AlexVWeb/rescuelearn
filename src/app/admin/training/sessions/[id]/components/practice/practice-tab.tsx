"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Grid3X3, Plus, Table2, Users } from "lucide-react";
import { logger } from "@/lib/logger";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  deletePracticeScenario,
  upsertTraineeFollowUp,
} from "../../../../actions";
import type {
  Inscription,
  SessionFormateurUser,
  Slot,
  TrainingGroup,
} from "../../../../types";
import { isPseSessionType } from "@/lib/training/practice-grids";
import {
  findMissingTechniquesForGroup,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type SessionPracticeData,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";
import { PracticeMatrixTable } from "./practice-matrix-table";
import { PseTechniquesMatrix } from "./pse-techniques-matrix";
import { ScenarioDialog } from "./scenario-dialog";
import { EvaluationDrawer } from "./evaluation-drawer";
import { FiseFollowUpDialog } from "./fise-followup-dialog";

interface PracticeTabProps {
  sessionId: string;
  sessionType: string;
  sessionStatus: string;
  slots: Slot[];
  groups: TrainingGroup[];
  inscriptions: Inscription[];
  formateurs: SessionFormateurUser[];
  currentUserId: string | null;
  initialData: SessionPracticeData;
}

export function PracticeTab({
  sessionId,
  sessionType,
  sessionStatus,
  slots,
  groups,
  inscriptions,
  formateurs,
  currentUserId,
  initialData,
}: PracticeTabProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const isClosed = sessionStatus === "terminée" || sessionStatus === "annulée";
  const isPse = isPseSessionType(sessionType);

  const myGroup = useMemo(
    () =>
      currentUserId
        ? (groups.find((g) => g.formateurId === currentUserId) ?? null)
        : null,
    [groups, currentUserId]
  );

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    myGroup ? myGroup.id : "ALL"
  );
  const [viewMode, setViewMode] = useState<"scenarios" | "techniques">(
    "scenarios"
  );

  const [scenarios, setScenarios] = useState<PracticeScenarioItem[]>(
    initialData.scenarios
  );
  const [evaluations, setEvaluations] = useState<PracticeEvaluationItem[]>(
    initialData.evaluations
  );
  const [followUps, setFollowUps] = useState<TraineePracticeFollowUpItem[]>(
    initialData.followUps
  );

  // Dialogs & Drawers
  const [scenarioDialogOpen, setScenarioDialogOpen] = useState(false);
  const [editingScenario, setEditingScenario] =
    useState<PracticeScenarioItem | null>(null);
  const [deletingScenario, setDeletingScenario] =
    useState<PracticeScenarioItem | null>(null);
  const [activeEval, setActiveEval] = useState<{
    scenarioId: string;
    inscriptionId: string;
  } | null>(null);
  const [followUpInscription, setFollowUpInscription] =
    useState<Inscription | null>(null);

  const visibleInscriptions = useMemo(() => {
    if (selectedGroupId === "ALL") return inscriptions;
    return inscriptions.filter((i) => i.groupId === selectedGroupId);
  }, [inscriptions, selectedGroupId]);

  const visibleScenarios = useMemo(() => {
    if (selectedGroupId === "ALL") return scenarios;
    return scenarios.filter(
      (s) => s.groupId === null || s.groupId === selectedGroupId
    );
  }, [scenarios, selectedGroupId]);

  const allScenariosById = useMemo(
    () => new Map(scenarios.map((s) => [s.id, s])),
    [scenarios]
  );

  const evaluationsByKey = useMemo(
    () =>
      new Map(
        evaluations.map((ev) => [`${ev.scenarioId}:${ev.inscriptionId}`, ev])
      ),
    [evaluations]
  );

  const followUpsByInscription = useMemo(
    () => new Map(followUps.map((f) => [f.inscriptionId, f])),
    [followUps]
  );

  const missingTechniqueIds = useMemo(
    () =>
      findMissingTechniquesForGroup({
        sessionType,
        inscriptionIds: visibleInscriptions.map((i) => i.id),
        evaluations,
        followUps,
      }),
    [sessionType, visibleInscriptions, evaluations, followUps]
  );

  function handleScenarioSaved(saved: PracticeScenarioItem, isEdit: boolean) {
    setScenarios((prev) =>
      isEdit
        ? prev.map((s) => (s.id === saved.id ? saved : s))
        : [...prev, saved]
    );
    startRefresh(() => router.refresh());
  }

  async function confirmDeleteScenario() {
    if (!deletingScenario) return;
    const target = deletingScenario;
    setDeletingScenario(null);
    try {
      await deletePracticeScenario(target.id);
      setScenarios((prev) => prev.filter((s) => s.id !== target.id));
      setEvaluations((prev) => prev.filter((e) => e.scenarioId !== target.id));
      toast.success("Mise en situation supprimée");
      startRefresh(() => router.refresh());
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible de supprimer la mise en situation"
      );
    }
  }

  function handleEvaluationSaved(saved: PracticeEvaluationItem) {
    setEvaluations((prev) => {
      const idx = prev.findIndex(
        (e) =>
          e.scenarioId === saved.scenarioId &&
          e.inscriptionId === saved.inscriptionId
      );
      if (idx === -1) return [...prev, saved];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
    startRefresh(() => router.refresh());
  }

  function handleEvaluationDeleted(scenarioId: string, inscriptionId: string) {
    setEvaluations((prev) =>
      prev.filter(
        (e) =>
          !(e.scenarioId === scenarioId && e.inscriptionId === inscriptionId)
      )
    );
    startRefresh(() => router.refresh());
  }

  function handleFollowUpSaved(saved: TraineePracticeFollowUpItem) {
    setFollowUps((prev) => {
      const idx = prev.findIndex(
        (f) => f.inscriptionId === saved.inscriptionId
      );
      if (idx === -1) return [...prev, saved];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
    startRefresh(() => router.refresh());
  }

  async function handleTogglePscWorkshops(
    inscriptionId: string,
    nextValue: boolean
  ) {
    try {
      const saved = await upsertTraineeFollowUp({
        inscriptionId,
        performedAllWorkshops: nextValue,
      });
      handleFollowUpSaved(saved);
    } catch (error) {
      logger.error(error);
      toast.error("Impossible de mettre à jour le suivi des ateliers");
    }
  }

  const activeScenario = activeEval
    ? (allScenariosById.get(activeEval.scenarioId) ?? null)
    : null;

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Mises en situation ({sessionType})</CardTitle>
            <CardDescription>
              Ajoutez vos mises en situation, évaluez chaque stagiaire en direct
              avec vos observations par section et remplissez automatiquement
              les fiches {isPse ? "FISE PSE" : "FISE et d'évaluation formative"}
              .
            </CardDescription>
          </div>
          {!isClosed && (
            <Button
              type="button"
              onClick={() => {
                setEditingScenario(null);
                setScenarioDialogOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nouvelle mise en situation
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {groups.length > 0 && (
              <Select
                value={selectedGroupId}
                onValueChange={setSelectedGroupId}
              >
                <SelectTrigger className="h-9 w-[220px]">
                  <Users className="mr-1.5 h-4 w-4 shrink-0 opacity-70" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    Toute la session ({inscriptions.length})
                  </SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                      {myGroup?.id === g.id ? " (Mon groupe)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {isPse && (
              <div className="bg-muted inline-flex rounded-lg p-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "scenarios" ? "secondary" : "ghost"}
                  className="h-8 text-xs"
                  onClick={() => setViewMode("scenarios")}
                >
                  <Table2 className="mr-1.5 h-3.5 w-3.5" />
                  Mises en situation ({visibleScenarios.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "techniques" ? "secondary" : "ghost"}
                  className="h-8 text-xs"
                  onClick={() => setViewMode("techniques")}
                >
                  <Grid3X3 className="mr-1.5 h-3.5 w-3.5" />
                  Grille techniques FISE
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {isPse && viewMode === "techniques" ? (
          <PseTechniquesMatrix
            level={sessionType}
            isClosed={isClosed}
            inscriptions={visibleInscriptions}
            evaluations={evaluations}
            followUps={followUps}
            onFollowUpChange={handleFollowUpSaved}
          />
        ) : scenarios.length === 0 ? (
          <div className="bg-muted/20 flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center">
            <p className="text-sm font-medium">
              Aucune mise en situation enregistrée pour cette session.
            </p>
            <p className="text-muted-foreground max-w-md text-xs">
              Créez votre première colonne à partir d&apos;un texte libre, de la
              bibliothèque pédagogique intégrée ou du générateur d&apos;idées
              IA.
            </p>
            {!isClosed && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingScenario(null);
                  setScenarioDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Ajouter une mise en situation
              </Button>
            )}
          </div>
        ) : (
          <PracticeMatrixTable
            sessionType={sessionType}
            isClosed={isClosed}
            slots={slots}
            groups={groups}
            inscriptions={visibleInscriptions}
            scenarios={visibleScenarios}
            allScenariosById={allScenariosById}
            evaluations={evaluations}
            evaluationsByKey={evaluationsByKey}
            followUpsByInscription={followUpsByInscription}
            onAddScenario={() => {
              setEditingScenario(null);
              setScenarioDialogOpen(true);
            }}
            onEditScenario={(scenario) => {
              setEditingScenario(scenario);
              setScenarioDialogOpen(true);
            }}
            onDeleteScenario={setDeletingScenario}
            onOpenEvaluation={(scenario, inscriptionId) =>
              setActiveEval({ scenarioId: scenario.id, inscriptionId })
            }
            onOpenFollowUp={setFollowUpInscription}
            onTogglePscWorkshops={handleTogglePscWorkshops}
          />
        )}
      </CardContent>

      {scenarioDialogOpen && (
        <ScenarioDialog
          key={editingScenario?.id ?? "new"}
          open={scenarioDialogOpen}
          onOpenChange={setScenarioDialogOpen}
          sessionId={sessionId}
          sessionType={sessionType}
          groups={groups}
          defaultGroupId={selectedGroupId === "ALL" ? null : selectedGroupId}
          existingThemes={scenarios.map((s) => s.theme)}
          missingTechniqueIds={missingTechniqueIds}
          editingScenario={editingScenario}
          onSaved={handleScenarioSaved}
        />
      )}

      {activeScenario && activeEval && (
        <EvaluationDrawer
          open
          onOpenChange={(open) => {
            if (!open) setActiveEval(null);
          }}
          sessionId={sessionId}
          sessionType={sessionType}
          isClosed={isClosed}
          slots={slots}
          scenario={activeScenario}
          inscriptions={visibleInscriptions}
          activeInscriptionId={activeEval.inscriptionId}
          onSelectInscription={(inscriptionId) =>
            setActiveEval({ scenarioId: activeScenario.id, inscriptionId })
          }
          evaluationsByKey={evaluationsByKey}
          formateurs={formateurs}
          currentUserId={currentUserId}
          onSaved={handleEvaluationSaved}
          onDeleted={handleEvaluationDeleted}
        />
      )}

      {followUpInscription && (
        <FiseFollowUpDialog
          key={followUpInscription.id}
          open
          onOpenChange={(open) => {
            if (!open) setFollowUpInscription(null);
          }}
          sessionType={sessionType}
          isClosed={isClosed}
          inscription={followUpInscription}
          slots={slots}
          scenariosById={allScenariosById}
          evaluations={evaluations.filter(
            (e) => e.inscriptionId === followUpInscription.id
          )}
          followUp={followUpsByInscription.get(followUpInscription.id) ?? null}
          onSaved={handleFollowUpSaved}
        />
      )}

      <AlertDialog
        open={Boolean(deletingScenario)}
        onOpenChange={(open) => {
          if (!open) setDeletingScenario(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer la mise en situation ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              La mise en situation « {deletingScenario?.title} » ainsi que
              toutes les évaluations associées seront définitivement supprimées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteScenario}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
