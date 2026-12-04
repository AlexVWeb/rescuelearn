"use client";

import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TrainingGroup } from "@/app/admin/training/types";
import {
  QUIZ_DIFFICULTY_LABELS,
  QUIZ_PACING_MODE,
  QUIZ_PURPOSE_LABELS,
  QUIZ_SESSION_PURPOSE,
  type HostQuizLiveSnapshot,
  type QuizDifficultyValue,
  type QuizPacingModeValue,
  type QuizSessionPurposeValue,
} from "@/lib/training/quiz-schemas";
import { useLaunchQuizForm } from "./hooks/use-launch-quiz-form";

interface LaunchQuizDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trainingSessionId: string;
  sessionType: string;
  groups: TrainingGroup[];
  defaultGroupId: string | null;
  hasExistingQuizzes: boolean;
  onCreated: (snapshot: HostQuizLiveSnapshot) => void;
}

export function LaunchQuizDialog({
  open,
  onOpenChange,
  trainingSessionId,
  sessionType,
  groups,
  defaultGroupId,
  hasExistingQuizzes,
  onCreated,
}: LaunchQuizDialogProps) {
  const form = useLaunchQuizForm({
    open,
    trainingSessionId,
    defaultGroupId,
    hasExistingQuizzes,
    onOpenChange,
    onCreated,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lancer un quiz en direct</DialogTitle>
          <DialogDescription>
            Les stagiaires connectés à leur Espace Stagiaire verront apparaître
            un bouton pour rejoindre en 1 clic sans créer de pseudo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label>Objectif pédagogique</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                Object.values(QUIZ_SESSION_PURPOSE) as QuizSessionPurposeValue[]
              ).map((value) => {
                const active = form.purpose === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => form.handlePurposeChange(value)}
                    className={`rounded-lg border p-3 text-left text-sm transition-colors ${
                      active
                        ? "border-primary bg-primary/5 ring-primary/30 font-semibold ring-1"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    {QUIZ_PURPOSE_LABELS[value]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="quiz-label">Libellé (optionnel)</Label>
              <Input
                id="quiz-label"
                placeholder="ex. Positionnement J1 matin"
                value={form.label}
                onChange={(e) => form.setLabel(e.target.value)}
                maxLength={120}
              />
            </div>

            {groups.length > 0 && (
              <div className="space-y-1.5">
                <Label>Public cible</Label>
                <Select value={form.groupId} onValueChange={form.setGroupId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Toute la session</SelectItem>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        Groupe : {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Choisir un quiz ({form.filteredCatalog.length})</Label>
              {form.hasMatchingQuizzes && (
                <button
                  type="button"
                  onClick={() => form.setShowAllLevels((v) => !v)}
                  className="text-primary text-xs font-medium hover:underline"
                >
                  {form.showAllLevels
                    ? `Filtrer sur ${sessionType}`
                    : "Voir tous les niveaux"}
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="text-muted-foreground absolute top-2.5 left-3 h-4 w-4" />
              <Input
                placeholder="Rechercher par titre ou référentiel…"
                value={form.search}
                onChange={(e) => form.setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border p-2">
              {form.loadingCatalog ? (
                <div className="text-muted-foreground flex items-center justify-center gap-2 py-8 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Chargement des quiz…
                </div>
              ) : form.filteredCatalog.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  Aucun quiz publié ne correspond à ce filtre.
                </p>
              ) : (
                form.filteredCatalog.map((item) => {
                  const selected = form.selectedQuizId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => form.setSelectedQuizId(item.id)}
                      className={`flex w-full items-start justify-between gap-3 rounded-md border p-3 text-left transition-colors ${
                        selected
                          ? "border-primary bg-primary/5 ring-primary/30 ring-1"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold">
                            {item.title}
                          </span>
                          {item.matchesSessionType && (
                            <Badge variant="secondary" className="text-xs">
                              <Sparkles className="mr-1 h-3 w-3" />
                              {sessionType}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground text-xs">
                          {item.questionCount} questions ·{" "}
                          {item.timePerQuestion}s/question · seuil{" "}
                          {item.passingScore}%
                          {item.referencielTitle
                            ? ` · ${item.referencielTitle}`
                            : ""}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-lg border">
            <button
              type="button"
              onClick={() => form.setAdvancedOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium"
            >
              <span>Options d&apos;animation</span>
              {form.advancedOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {form.advancedOpen && (
              <div className="space-y-4 border-t p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Chronomètre &amp; correction</Label>
                    <Select
                      value={form.difficulty}
                      onValueChange={(v) =>
                        form.setDifficulty(v as QuizDifficultyValue)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.entries(QUIZ_DIFFICULTY_LABELS) as [
                            QuizDifficultyValue,
                            string,
                          ][]
                        ).map(([val, lbl]) => (
                          <SelectItem key={val} value={val}>
                            {lbl}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Rythme d&apos;avancement</Label>
                    <Select
                      value={form.pacingMode}
                      onValueChange={(v) =>
                        form.setPacingMode(v as QuizPacingModeValue)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={QUIZ_PACING_MODE.HOST_CONTROLLED}>
                          Piloté par le formateur (recommandé)
                        </SelectItem>
                        <SelectItem value={QUIZ_PACING_MODE.AUTO}>
                          Automatique
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox
                      checked={form.showLeaderboard}
                      onCheckedChange={(c) =>
                        form.setShowLeaderboard(c === true)
                      }
                    />
                    <span>Afficher le classement final aux stagiaires</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox
                      checked={form.anonymousProjection}
                      onCheckedChange={(c) =>
                        form.setAnonymousProjection(c === true)
                      }
                    />
                    <span>
                      Vue projection salle anonymisée (masquer les noms)
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Annuler
          </Button>
          <Button
            type="button"
            disabled={!form.selectedQuizId || form.submitting}
            onClick={form.handleSubmit}
          >
            {form.submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Play className="mr-2 h-4 w-4" />
            )}
            Ouvrir le salon
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
