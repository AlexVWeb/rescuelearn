"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { logger } from "@/lib/logger";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { upsertTraineeFollowUp } from "../../../../actions";
import type { Inscription, Slot } from "../../../../types";
import { isPseSessionType } from "@/lib/training/practice-grids";
import {
  resolvePscFiseData,
  resolvePseFiseData,
  type PracticeEvaluationItem,
  type PracticeScenarioItem,
  type TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";

type TriStateValue = "auto" | "true" | "false";

function toTriState(val: boolean | null | undefined): TriStateValue {
  if (val === true) return "true";
  if (val === false) return "false";
  return "auto";
}

function fromTriState(val: TriStateValue): boolean | null {
  if (val === "true") return true;
  if (val === "false") return false;
  return null;
}

interface FiseFollowUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionType: string;
  isClosed: boolean;
  inscription: Inscription;
  slots: Slot[];
  scenariosById: ReadonlyMap<string, PracticeScenarioItem>;
  evaluations: PracticeEvaluationItem[];
  followUp: TraineePracticeFollowUpItem | null;
  onSaved: (followUp: TraineePracticeFollowUpItem) => void;
}

export function FiseFollowUpDialog({
  open,
  onOpenChange,
  sessionType,
  isClosed,
  inscription,
  slots,
  scenariosById,
  evaluations,
  followUp,
  onSaved,
}: FiseFollowUpDialogProps) {
  const isPse = isPseSessionType(sessionType);
  const traineeName =
    `${inscription.trainee?.firstName ?? ""} ${inscription.trainee?.lastName ?? ""}`.trim() ||
    "Stagiaire";

  const [attended, setAttended] = useState<TriStateValue>(() =>
    toTriState(followUp?.attendedAllPhases)
  );
  const [workshops, setWorkshops] = useState<TriStateValue>(() =>
    toTriState(followUp?.performedAllWorkshops)
  );
  const [participated, setParticipated] = useState<TriStateValue>(() =>
    toTriState(followUp?.participatedInScenario)
  );
  const [certificate, setCertificate] = useState<TriStateValue>(() =>
    toTriState(followUp?.certificateDelivered)
  );
  const [allTechs, setAllTechs] = useState<TriStateValue>(() =>
    toTriState(followUp?.allTechniquesValidated)
  );
  const [primaryTheme, setPrimaryTheme] = useState(
    followUp?.primaryScenarioTheme ?? ""
  );
  const [observations, setObservations] = useState(
    followUp?.fiseObservations ?? ""
  );
  const [saving, setSaving] = useState(false);

  const pscPreview = !isPse
    ? resolvePscFiseData({
        emargements: inscription.emargements,
        slotIds: slots.map((s) => s.id),
        attestationResult: inscription.attestationResult,
        evaluations,
        scenariosById,
        followUp: {
          id: followUp?.id ?? "",
          inscriptionId: inscription.id,
          attendedAllPhases: fromTriState(attended),
          performedAllWorkshops: fromTriState(workshops),
          participatedInScenario: fromTriState(participated),
          primaryScenarioTheme: primaryTheme.trim() || null,
          certificateDelivered: fromTriState(certificate),
          workshopTechniqueIds: followUp?.workshopTechniqueIds ?? [],
          allTechniquesValidated: null,
          fiseObservations: observations.trim() || null,
          updatedAt: "",
        },
      })
    : null;

  const psePreview = isPse
    ? resolvePseFiseData({
        level: sessionType,
        evaluations,
        followUp: {
          id: followUp?.id ?? "",
          inscriptionId: inscription.id,
          attendedAllPhases: null,
          performedAllWorkshops: null,
          participatedInScenario: null,
          primaryScenarioTheme: null,
          certificateDelivered: null,
          workshopTechniqueIds: followUp?.workshopTechniqueIds ?? [],
          allTechniquesValidated: fromTriState(allTechs),
          fiseObservations: observations.trim() || null,
          updatedAt: "",
        },
      })
    : null;

  async function handleSave() {
    if (isClosed) return;
    setSaving(true);
    try {
      const saved = await upsertTraineeFollowUp({
        inscriptionId: inscription.id,
        ...(isPse
          ? { allTechniquesValidated: fromTriState(allTechs) }
          : {
              attendedAllPhases: fromTriState(attended),
              performedAllWorkshops: fromTriState(workshops),
              participatedInScenario: fromTriState(participated),
              primaryScenarioTheme: primaryTheme.trim() || null,
              certificateDelivered: fromTriState(certificate),
            }),
        fiseObservations: observations.trim() || null,
      });
      onSaved(saved);
      toast.success("Suivi FISE enregistré");
      onOpenChange(false);
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer le suivi FISE"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Synthèse FISE — {traineeName}</DialogTitle>
          <DialogDescription>
            Ces éléments pré-remplissent automatiquement la FISE PDF du
            stagiaire. En mode « Automatique », les valeurs sont déduites de
            l&apos;émargement et des mises en situation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {!isPse && pscPreview && (
            <>
              <div className="grid gap-3">
                <TriStateField
                  id="fise-attended"
                  label="A participé à toutes les phases de la formation"
                  value={attended}
                  onChange={setAttended}
                  autoHint={
                    pscPreview.attendedAllPhases === true
                      ? "Auto : OUI"
                      : pscPreview.attendedAllPhases === false
                        ? "Auto : NON"
                        : "Auto : vide"
                  }
                  disabled={isClosed}
                />
                <TriStateField
                  id="fise-workshops"
                  label="A réalisé tous les gestes lors des ateliers pratiques"
                  value={workshops}
                  onChange={setWorkshops}
                  autoHint="Non défini"
                  disabled={isClosed}
                />
                <TriStateField
                  id="fise-scenario"
                  label="A participé au moins une fois comme sauveteur à une mise en situation"
                  value={participated}
                  onChange={setParticipated}
                  autoHint={
                    pscPreview.participatedInScenario === true
                      ? "Auto : OUI"
                      : "Auto : vide"
                  }
                  disabled={isClosed}
                />
                <TriStateField
                  id="fise-cert"
                  label="Certificat de compétences délivré"
                  value={certificate}
                  onChange={setCertificate}
                  autoHint={
                    pscPreview.certificateDelivered === true
                      ? "Auto : OUI"
                      : pscPreview.certificateDelivered === false
                        ? "Auto : NON"
                        : "Auto : vide"
                  }
                  disabled={isClosed}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fise-theme">
                  Thème de mise en situation (FISE)
                </Label>
                <Input
                  id="fise-theme"
                  value={primaryTheme}
                  onChange={(e) => setPrimaryTheme(e.target.value)}
                  placeholder={
                    pscPreview.scenarioTheme ||
                    "Rempli automatiquement depuis les mises en situation"
                  }
                  disabled={isClosed}
                />
                {!primaryTheme && pscPreview.scenarioTheme && (
                  <p className="text-muted-foreground text-xs">
                    Valeur automatique actuelle : {pscPreview.scenarioTheme}
                  </p>
                )}
              </div>
            </>
          )}

          {isPse && psePreview && (
            <div className="space-y-3">
              <div className="bg-muted/40 flex items-center justify-between rounded-lg border p-3 text-sm">
                <span>Techniques validées (ateliers + cas concrets)</span>
                <Badge
                  variant={
                    psePreview.validatedCount === psePreview.totalCount
                      ? "default"
                      : "secondary"
                  }
                >
                  {psePreview.validatedCount} / {psePreview.totalCount}
                </Badge>
              </div>

              <TriStateField
                id="fise-pse-all"
                label="Chaque technique a été réalisée correctement au moins 1 fois"
                value={allTechs}
                onChange={setAllTechs}
                autoHint={
                  psePreview.allTechniquesValidated === true
                    ? "Auto : OUI"
                    : "Auto : non coché"
                }
                disabled={isClosed}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fise-observations">Observations (FISE)</Label>
            <Textarea
              id="fise-observations"
              rows={4}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Observations générales imprimées dans l'encadré Observations de la FISE…"
              disabled={isClosed}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
          {!isClosed && (
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enregistrer
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TriStateField({
  id,
  label,
  value,
  onChange,
  autoHint,
  disabled,
}: {
  id: string;
  label: string;
  value: TriStateValue;
  onChange: (value: TriStateValue) => void;
  autoHint: string;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
      <Label htmlFor={id} className="text-sm leading-snug font-normal">
        {label}
      </Label>
      <Select
        value={value}
        onValueChange={(v) => onChange(v as TriStateValue)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="h-8 w-full shrink-0 sm:w-[165px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="auto">Automatique ({autoHint})</SelectItem>
          <SelectItem value="true">OUI</SelectItem>
          <SelectItem value="false">NON</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
