"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Loader2, Sparkles, Trash2 } from "lucide-react";
import { logger } from "@/lib/logger";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  deletePracticeEvaluation,
  parseEvaluationReportAction,
  upsertPracticeEvaluation,
} from "../../../../actions";
import { formatFormateurName } from "../../../../lib/formateurs";
import type {
  Inscription,
  SessionFormateurUser,
  Slot,
} from "../../../../types";
import {
  PRACTICE_EVALUATION_STATUS,
  PRACTICE_EVALUATION_STATUS_LABELS,
  PRACTICE_ROLE,
  PRACTICE_ROLE_LABELS,
  getAvailableRolesForSessionType,
  getPracticeSectionsForSessionType,
  getTechniquesForPseLevel,
  isPseSessionType,
  type PracticeEvaluationStatus,
  type PracticeRole,
} from "@/lib/training/practice-grids";
import {
  inferAttendanceFromEmargements,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type PracticeSectionResultsMap,
} from "@/lib/training/practice-schemas";
import {
  EvaluationPseTechniques,
  EvaluationSectionsList,
} from "./evaluation-drawer-sections";

interface EvaluationDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  sessionType: string;
  isClosed: boolean;
  slots: Slot[];
  scenario: PracticeScenarioItem;
  inscriptions: Inscription[];
  activeInscriptionId: string;
  onSelectInscription: (inscriptionId: string) => void;
  evaluationsByKey: ReadonlyMap<string, PracticeEvaluationItem>;
  formateurs: SessionFormateurUser[];
  currentUserId: string | null;
  onSaved: (evaluation: PracticeEvaluationItem) => void;
  onDeleted: (scenarioId: string, inscriptionId: string) => void;
}

export function EvaluationDrawer({
  open,
  onOpenChange,
  sessionId,
  sessionType,
  isClosed,
  slots,
  scenario,
  inscriptions,
  activeInscriptionId,
  onSelectInscription,
  evaluationsByKey,
  formateurs,
  currentUserId,
  onSaved,
  onDeleted,
}: EvaluationDrawerProps) {
  const existing = evaluationsByKey.get(
    `${scenario.id}:${activeInscriptionId}`
  );
  const activeInscription = inscriptions.find(
    (i) => i.id === activeInscriptionId
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-hidden p-0 sm:max-w-2xl">
        {activeInscription && (
          <EvaluationDrawerBody
            key={`${scenario.id}:${activeInscription.id}:${existing?.updatedAt ?? "new"}`}
            sessionId={sessionId}
            sessionType={sessionType}
            isClosed={isClosed}
            slots={slots}
            scenario={scenario}
            inscriptions={inscriptions}
            activeInscription={activeInscription}
            existing={existing ?? null}
            evaluationsByKey={evaluationsByKey}
            formateurs={formateurs}
            currentUserId={currentUserId}
            onSelectInscription={onSelectInscription}
            onSaved={onSaved}
            onDeleted={onDeleted}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

interface EvaluationDrawerBodyProps {
  sessionId: string;
  sessionType: string;
  isClosed: boolean;
  slots: Slot[];
  scenario: PracticeScenarioItem;
  inscriptions: Inscription[];
  activeInscription: Inscription;
  existing: PracticeEvaluationItem | null;
  evaluationsByKey: ReadonlyMap<string, PracticeEvaluationItem>;
  formateurs: SessionFormateurUser[];
  currentUserId: string | null;
  onSelectInscription: (inscriptionId: string) => void;
  onSaved: (evaluation: PracticeEvaluationItem) => void;
  onDeleted: (scenarioId: string, inscriptionId: string) => void;
  onClose: () => void;
}

function EvaluationDrawerBody({
  sessionId,
  sessionType,
  isClosed,
  slots,
  scenario,
  inscriptions,
  activeInscription,
  existing,
  evaluationsByKey,
  formateurs,
  currentUserId,
  onSelectInscription,
  onSaved,
  onDeleted,
  onClose,
}: EvaluationDrawerBodyProps) {
  const isPse = isPseSessionType(sessionType);
  const sections = useMemo(
    () => getPracticeSectionsForSessionType(sessionType),
    [sessionType]
  );
  const roles = useMemo(
    () => getAvailableRolesForSessionType(sessionType),
    [sessionType]
  );
  const allPseTechs = useMemo(
    () => (isPse ? getTechniquesForPseLevel(sessionType) : []),
    [isPse, sessionType]
  );
  const inferredAttendance = useMemo(
    () =>
      inferAttendanceFromEmargements(
        activeInscription.emargements,
        slots.map((s) => s.id)
      ),
    [activeInscription.emargements, slots]
  );

  const [role, setRole] = useState<PracticeRole>(
    existing?.role ?? (isPse ? PRACTICE_ROLE.EQUIPIER : PRACTICE_ROLE.SAUVETEUR)
  );
  const [evaluatorId, setEvaluatorId] = useState<string>(
    existing?.evaluatorId ?? currentUserId ?? formateurs[0]?.id ?? ""
  );
  const [status, setStatus] = useState<PracticeEvaluationStatus>(
    existing?.status ?? PRACTICE_EVALUATION_STATUS.BROUILLON
  );
  const [sectionResults, setSectionResults] =
    useState<PracticeSectionResultsMap>(() => {
      const initial: PracticeSectionResultsMap = {};
      for (const sec of sections) {
        const stored = existing?.sectionResults[sec.id];
        initial[sec.id] = {
          passed:
            stored?.passed !== undefined
              ? stored.passed
              : sec.autoFromEmargement
                ? inferredAttendance
                : null,
          subItems: stored?.subItems ? { ...stored.subItems } : {},
          comment: stored?.comment ?? "",
        };
      }
      return initial;
    });

  const [validatedTechniqueIds, setValidatedTechniqueIds] = useState<string[]>(
    existing?.validatedTechniqueIds ?? []
  );
  const [globalObservation, setGlobalObservation] = useState(
    existing?.globalObservation ?? ""
  );
  const [reportText, setReportText] = useState("");
  const [parsingReport, setParsingReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const traineeName =
    `${activeInscription.trainee?.firstName ?? ""} ${activeInscription.trainee?.lastName ?? ""}`.trim() ||
    "Stagiaire";

  function updateSection(
    sectionId: string,
    patch: Partial<PracticeSectionResultsMap[string]>
  ) {
    setSectionResults((prev) => ({
      ...prev,
      [sectionId]: {
        passed: prev[sectionId]?.passed ?? null,
        subItems: prev[sectionId]?.subItems ?? {},
        comment: prev[sectionId]?.comment ?? "",
        ...patch,
      },
    }));
  }

  function toggleSubItem(sectionId: string, subId: string, checked: boolean) {
    setSectionResults((prev) => {
      const cur = prev[sectionId] ?? {
        passed: null,
        subItems: {},
        comment: "",
      };
      return {
        ...prev,
        [sectionId]: {
          ...cur,
          subItems: { ...(cur.subItems ?? {}), [subId]: checked },
        },
      };
    });
  }

  function toggleTechnique(id: string) {
    setValidatedTechniqueIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  }

  function setAllSectionsPassed() {
    setSectionResults((prev) => {
      const next: PracticeSectionResultsMap = {};
      for (const sec of sections) {
        const cur = prev[sec.id] ?? { passed: null, subItems: {}, comment: "" };
        next[sec.id] = { ...cur, passed: true };
      }
      return next;
    });
  }

  async function handleParseReport() {
    if (reportText.trim().length < 10) {
      toast.error("Saisissez au moins 10 caractères d'observations libres.");
      return;
    }
    setParsingReport(true);
    try {
      const res = await parseEvaluationReportAction({
        sessionId,
        scenarioId: scenario.id,
        reportText: reportText.trim(),
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setSectionResults((prev) => {
        const next = { ...prev };
        for (const [secId, aiVal] of Object.entries(res.draft.sectionResults)) {
          const cur = next[secId] ?? {
            passed: null,
            subItems: {},
            comment: "",
          };
          next[secId] = {
            ...cur,
            passed: aiVal.passed !== null ? aiVal.passed : cur.passed,
            comment: aiVal.comment || cur.comment,
          };
        }
        return next;
      });
      if (res.draft.validatedTechniqueIds.length > 0) {
        setValidatedTechniqueIds((prev) => [
          ...new Set([...prev, ...res.draft.validatedTechniqueIds]),
        ]);
      }
      if (res.draft.globalObservation) {
        setGlobalObservation(res.draft.globalObservation);
      }
      toast.success("Grille pré-remplie ! Vérifiez et enregistrez.");
    } catch (error) {
      logger.error(error);
      toast.error("Erreur lors de l'analyse du compte-rendu");
    } finally {
      setParsingReport(false);
    }
  }

  async function handleSave(
    nextStatus: PracticeEvaluationStatus,
    advanceNext = false
  ) {
    if (isClosed) return;
    setSaving(true);
    try {
      const saved = await upsertPracticeEvaluation({
        scenarioId: scenario.id,
        inscriptionId: activeInscription.id,
        evaluatorId: evaluatorId || null,
        role,
        status: nextStatus,
        sectionResults,
        validatedTechniqueIds: isPse ? validatedTechniqueIds : [],
        globalObservation: globalObservation.trim() || null,
      });
      setStatus(saved.status);
      onSaved(saved);
      toast.success(`Évaluation enregistrée pour ${traineeName}`);
      if (advanceNext) {
        const idx = inscriptions.findIndex(
          (i) => i.id === activeInscription.id
        );
        const next = inscriptions[idx + 1];
        if (next) onSelectInscription(next.id);
        else onClose();
      }
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer l'évaluation"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (isClosed || !existing) return;
    setDeleting(true);
    try {
      await deletePracticeEvaluation(scenario.id, activeInscription.id);
      onDeleted(scenario.id, activeInscription.id);
      toast.success("Évaluation supprimée");
      onClose();
    } catch (error) {
      logger.error(error);
      toast.error("Impossible de supprimer l'évaluation");
    } finally {
      setDeleting(false);
    }
  }

  const currentIdx = inscriptions.findIndex(
    (i) => i.id === activeInscription.id
  );
  const hasNext = currentIdx >= 0 && currentIdx < inscriptions.length - 1;

  return (
    <>
      <SheetHeader className="border-b px-5 py-4">
        <div className="flex items-start justify-between gap-2 pr-6">
          <div>
            <SheetTitle className="text-base">
              {scenario.title} — {traineeName}
            </SheetTitle>
            <SheetDescription className="text-xs">
              Thème fiche : {scenario.theme}
            </SheetDescription>
          </div>
          <Badge
            variant={
              status === PRACTICE_EVALUATION_STATUS.VALIDE
                ? "default"
                : status === PRACTICE_EVALUATION_STATUS.A_REVOIR
                  ? "destructive"
                  : "secondary"
            }
          >
            {PRACTICE_EVALUATION_STATUS_LABELS[status]}
          </Badge>
        </div>

        {inscriptions.length > 1 && (
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
            {inscriptions.map((ins) => {
              const ev = evaluationsByKey.get(`${scenario.id}:${ins.id}`);
              const isActive = ins.id === activeInscription.id;
              const label =
                `${ins.trainee?.firstName ?? ""} ${ins.trainee?.lastName?.[0] ?? ""}.`.trim();
              return (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => onSelectInscription(ins.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground border-primary font-medium"
                      : "hover:bg-muted"
                  )}
                >
                  <span>{label}</span>
                  {ev?.status === PRACTICE_EVALUATION_STATUS.VALIDE && (
                    <Check className="h-3 w-3" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {scenario.description && (
          <details className="bg-muted/30 rounded-lg border p-3 text-xs">
            <summary className="flex cursor-pointer items-center justify-between font-medium">
              <span>Rappel du scénario</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </summary>
            <p className="text-muted-foreground mt-2 leading-relaxed whitespace-pre-wrap">
              {scenario.description}
            </p>
          </details>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Rôle sur cette situation</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as PracticeRole)}
              disabled={isClosed}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r} value={r}>
                    {PRACTICE_ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Formateur évaluateur</Label>
            <Select
              value={evaluatorId}
              onValueChange={setEvaluatorId}
              disabled={isClosed}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Formateur…" />
              </SelectTrigger>
              <SelectContent>
                {formateurs.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {formatFormateurName(f)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {!isClosed && role !== PRACTICE_ROLE.VICTIME && (
          <details className="rounded-lg border border-dashed p-3">
            <summary className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Remplissage rapide depuis un texte libre (IA)
            </summary>
            <div className="mt-2.5 space-y-2">
              <Textarea
                rows={3}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder="Ex. : Bonne protection (couteau écarté), compression manuelle efficace mais a oublié de couvrir la victime pendant la surveillance et alerte trop brève."
                className="text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={parsingReport}
                onClick={handleParseReport}
              >
                {parsingReport ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                Pré-remplir la grille & observations
              </Button>
            </div>
          </details>
        )}

        {role === PRACTICE_ROLE.VICTIME ? (
          <div className="bg-muted/30 rounded-lg border p-4 text-sm">
            Ce stagiaire a joué le rôle de <strong>Victime</strong> sur cette
            mise en situation. Il ne sera pas comptabilisé comme évalué en tant
            que sauveteur sur la FISE.
          </div>
        ) : (
          <>
            <EvaluationSectionsList
              sections={sections}
              sectionResults={sectionResults}
              expectedCriteria={scenario.expectedCriteria}
              inferredAttendance={inferredAttendance}
              isClosed={isClosed}
              onUpdateSection={updateSection}
              onToggleSubItem={toggleSubItem}
              onSetAllPassed={setAllSectionsPassed}
            />

            {isPse && (
              <EvaluationPseTechniques
                sessionType={sessionType}
                allTechniques={allPseTechs}
                targetTechniqueIds={scenario.targetTechniqueIds}
                validatedTechniqueIds={validatedTechniqueIds}
                isClosed={isClosed}
                onToggleTechnique={toggleTechnique}
                onValidateAllTargeted={(ids) =>
                  setValidatedTechniqueIds((prev) => [
                    ...new Set([...prev, ...ids]),
                  ])
                }
              />
            )}
          </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="eval-global-obs" className="text-xs font-semibold">
            Observation globale de la mise en situation
          </Label>
          <Textarea
            id="eval-global-obs"
            rows={3}
            disabled={isClosed}
            value={globalObservation}
            onChange={(e) => setGlobalObservation(e.target.value)}
            placeholder="Synthèse générale du passage (reprise automatiquement dans les fiches PDF)…"
          />
        </div>
      </div>

      <div className="bg-background flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3">
        <div>
          {!isClosed && existing && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={deleting || saving}
              onClick={handleDelete}
            >
              {deleting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-1 h-4 w-4" />
              )}
              Effacer
            </Button>
          )}
        </div>
        {!isClosed && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => handleSave(PRACTICE_EVALUATION_STATUS.BROUILLON)}
            >
              Brouillon
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-amber-500/50 text-amber-700 hover:bg-amber-50 dark:text-amber-400"
              disabled={saving}
              onClick={() => handleSave(PRACTICE_EVALUATION_STATUS.A_REVOIR)}
            >
              À revoir
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() =>
                handleSave(PRACTICE_EVALUATION_STATUS.VALIDE, hasNext)
              }
            >
              {saving && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              {hasNext ? "Valider & suivant" : "Valider"}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
