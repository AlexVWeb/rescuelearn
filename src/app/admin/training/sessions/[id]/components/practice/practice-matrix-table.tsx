"use client";

import {
  Check,
  ClipboardCheck,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { Inscription, Slot, TrainingGroup } from "../../../../types";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_ROLE,
  PRACTICE_ROLE_LABELS,
  PRACTICE_SOURCE,
  getPracticeSectionsForSessionType,
  isPseSessionType,
} from "@/lib/training/practice-grids";
import {
  computeSectionScore,
  resolvePscFiseData,
  resolvePseFiseData,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";

interface PracticeMatrixTableProps {
  sessionType: string;
  isClosed: boolean;
  slots: Slot[];
  groups: TrainingGroup[];
  inscriptions: Inscription[];
  scenarios: PracticeScenarioItem[];
  allScenariosById: ReadonlyMap<string, PracticeScenarioItem>;
  evaluations: PracticeEvaluationItem[];
  evaluationsByKey: ReadonlyMap<string, PracticeEvaluationItem>;
  followUpsByInscription: ReadonlyMap<string, TraineePracticeFollowUpItem>;
  onAddScenario: () => void;
  onEditScenario: (scenario: PracticeScenarioItem) => void;
  onDeleteScenario: (scenario: PracticeScenarioItem) => void;
  onOpenEvaluation: (
    scenario: PracticeScenarioItem,
    inscriptionId: string
  ) => void;
  onOpenFollowUp: (inscription: Inscription) => void;
  onTogglePscWorkshops: (inscriptionId: string, nextValue: boolean) => void;
}

export function PracticeMatrixTable({
  sessionType,
  isClosed,
  slots,
  groups,
  inscriptions,
  scenarios,
  allScenariosById,
  evaluations,
  evaluationsByKey,
  followUpsByInscription,
  onAddScenario,
  onEditScenario,
  onDeleteScenario,
  onOpenEvaluation,
  onOpenFollowUp,
  onTogglePscWorkshops,
}: PracticeMatrixTableProps) {
  const isPse = isPseSessionType(sessionType);
  const sections = getPracticeSectionsForSessionType(sessionType);
  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const slotIds = slots.map((s) => s.id);

  if (inscriptions.length === 0) {
    return (
      <p className="text-muted-foreground bg-muted/20 rounded-lg border border-dashed py-10 text-center text-sm">
        Aucun stagiaire inscrit dans cette vue.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-muted/40 border-b">
            <th className="bg-muted/40 sticky left-0 z-10 min-w-[210px] px-3 py-2.5 text-left font-medium">
              Stagiaire ({inscriptions.length})
            </th>
            {!isPse && (
              <th className="min-w-[96px] border-l px-2 py-2.5 text-center text-xs font-medium">
                Ateliers
                <span className="text-muted-foreground block text-[10px] font-normal">
                  Gestes PSC
                </span>
              </th>
            )}
            {scenarios.map((scenario) => {
              const group = scenario.groupId
                ? groupsById.get(scenario.groupId)
                : null;
              return (
                <th
                  key={scenario.id}
                  className="max-w-[210px] min-w-[165px] border-l px-2.5 py-2 text-left align-top font-medium"
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="truncate text-xs font-semibold">
                          {scenario.title}
                        </span>
                        {scenario.source === PRACTICE_SOURCE.AI && (
                          <Sparkles
                            className="h-3 w-3 shrink-0 text-amber-500"
                            aria-label="Générée par IA"
                          />
                        )}
                      </div>
                      <p
                        className="text-muted-foreground line-clamp-1 text-[11px] font-normal"
                        title={scenario.theme}
                      >
                        {scenario.theme}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {group && (
                          <Badge
                            variant="outline"
                            className="px-1 py-0 text-[10px]"
                          >
                            {group.name}
                          </Badge>
                        )}
                        {scenario.createdByName && (
                          <span className="text-muted-foreground truncate text-[10px] font-normal">
                            {scenario.createdByName}
                          </span>
                        )}
                      </div>
                    </div>
                    {!isClosed && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            aria-label={`Actions sur ${scenario.title}`}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => onEditScenario(scenario)}
                          >
                            <Pencil className="mr-2 h-3.5 w-3.5" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => onDeleteScenario(scenario)}
                          >
                            <Trash2 className="mr-2 h-3.5 w-3.5" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </th>
              );
            })}
            {!isClosed && (
              <th className="min-w-[120px] border-l px-2 py-2 text-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={onAddScenario}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Ajouter
                </Button>
              </th>
            )}
            <th className="min-w-[140px] border-l px-3 py-2.5 text-center text-xs font-medium">
              Synthèse FISE
            </th>
          </tr>
        </thead>
        <tbody>
          {inscriptions.map((ins) => {
            const name =
              `${ins.trainee?.firstName ?? ""} ${ins.trainee?.lastName ?? ""}`.trim() ||
              "Stagiaire";
            const group = ins.groupId ? groupsById.get(ins.groupId) : null;
            const traineeEvals = evaluations.filter(
              (ev) => ev.inscriptionId === ins.id
            );
            const followUp = followUpsByInscription.get(ins.id) ?? null;

            const pscSummary = !isPse
              ? resolvePscFiseData({
                  emargements: ins.emargements,
                  slotIds,
                  attestationResult: ins.attestationResult,
                  evaluations: traineeEvals,
                  scenariosById: allScenariosById,
                  followUp,
                })
              : null;

            const pseSummary = isPse
              ? resolvePseFiseData({
                  level: sessionType,
                  evaluations: traineeEvals,
                  followUp,
                })
              : null;

            return (
              <tr key={ins.id} className="hover:bg-muted/20 border-b">
                <td className="bg-background sticky left-0 z-10 px-3 py-2.5">
                  <div className="font-medium">{name}</div>
                  {group && (
                    <span className="text-muted-foreground text-xs">
                      {group.name}
                    </span>
                  )}
                </td>

                {!isPse && pscSummary && (
                  <td className="border-l px-2 py-2 text-center">
                    <div className="flex justify-center">
                      <Checkbox
                        checked={pscSummary.performedAllWorkshops === true}
                        disabled={isClosed}
                        onCheckedChange={(checked) =>
                          onTogglePscWorkshops(ins.id, checked === true)
                        }
                        aria-label={`Gestes ateliers validés pour ${name}`}
                      />
                    </div>
                  </td>
                )}

                {scenarios.map((scenario) => {
                  const ev = evaluationsByKey.get(`${scenario.id}:${ins.id}`);
                  const score = ev
                    ? computeSectionScore(ev.sectionResults, sections)
                    : null;
                  const isVictim = ev?.role === PRACTICE_ROLE.VICTIME;

                  return (
                    <td
                      key={scenario.id}
                      className="border-l p-1.5 text-center align-middle"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenEvaluation(scenario, ins.id)}
                        className={cn(
                          "flex min-h-[44px] w-full flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1 text-xs transition-colors",
                          !ev &&
                            "text-muted-foreground hover:border-foreground/30 hover:bg-muted/40 border-dashed",
                          ev &&
                            isVictim &&
                            "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
                          ev &&
                            !isVictim &&
                            ev.status === PRACTICE_EVALUATION_STATUS.VALIDE &&
                            "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-300",
                          ev &&
                            !isVictim &&
                            ev.status === PRACTICE_EVALUATION_STATUS.A_REVOIR &&
                            "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/15 dark:text-amber-300",
                          ev &&
                            !isVictim &&
                            ev.status ===
                              PRACTICE_EVALUATION_STATUS.BROUILLON &&
                            "border-sky-500/40 bg-sky-500/10 text-sky-800 hover:bg-sky-500/15 dark:text-sky-300"
                        )}
                      >
                        {!ev ? (
                          <span className="text-[11px]">
                            {isClosed ? "—" : "+ Évaluer"}
                          </span>
                        ) : isVictim ? (
                          <span className="font-medium">Victime</span>
                        ) : (
                          <>
                            <span className="flex items-center gap-1 font-medium">
                              {ev.status ===
                                PRACTICE_EVALUATION_STATUS.VALIDE && (
                                <Check className="h-3 w-3" />
                              )}
                              {score && score.answeredCount > 0
                                ? `${score.passedCount}/${score.total}`
                                : "En cours"}
                            </span>
                            <span className="text-[10px] opacity-80">
                              {isPse && ev.role
                                ? PRACTICE_ROLE_LABELS[ev.role]
                                : ev.status ===
                                    PRACTICE_EVALUATION_STATUS.A_REVOIR
                                  ? "À revoir"
                                  : ev.status ===
                                      PRACTICE_EVALUATION_STATUS.VALIDE
                                    ? "Validée"
                                    : "Brouillon"}
                              {isPse && ev.validatedTechniqueIds.length > 0
                                ? ` · ${ev.validatedTechniqueIds.length} tech.`
                                : ""}
                            </span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}

                {!isClosed && <td className="border-l" />}

                <td className="border-l px-2 py-2 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => onOpenFollowUp(ins)}
                  >
                    <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                    {isPse && pseSummary ? (
                      <span>
                        {pseSummary.validatedCount}/{pseSummary.totalCount}
                      </span>
                    ) : pscSummary ? (
                      <span>
                        {
                          [
                            pscSummary.attendedAllPhases === true,
                            pscSummary.performedAllWorkshops === true,
                            pscSummary.participatedInScenario === true,
                          ].filter(Boolean).length
                        }
                        /3 FISE
                      </span>
                    ) : (
                      "FISE"
                    )}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
