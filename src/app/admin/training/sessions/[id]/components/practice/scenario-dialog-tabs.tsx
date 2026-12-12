"use client";

import { useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PRACTICE_CATEGORIES,
  PRACTICE_ENVIRONMENTS,
  filterPracticeLibrary,
  type PracticeCategory,
  type PracticeEnvironment,
  type PracticeLibraryIdea,
} from "@/lib/training/practice-library";
import type { GeneratedPracticeScenario } from "@/lib/gemini";

export function ScenarioLibraryTab({
  sessionType,
  existingThemes,
  missingTechniqueIds,
  saving,
  onCustomize,
  onAddDirect,
}: {
  sessionType: string;
  existingThemes: string[];
  missingTechniqueIds: string[];
  saving: boolean;
  onCustomize: (idea: PracticeLibraryIdea) => void;
  onAddDirect: (idea: PracticeLibraryIdea) => void;
}) {
  const [libCategory, setLibCategory] = useState<PracticeCategory | "ALL">(
    "ALL"
  );
  const [libEnv, setLibEnv] = useState<PracticeEnvironment | "ALL">("ALL");
  const [excludeUsed, setExcludeUsed] = useState(true);
  const missingSet = useMemo(
    () => new Set(missingTechniqueIds),
    [missingTechniqueIds]
  );

  const libraryIdeas = useMemo(
    () =>
      filterPracticeLibrary({
        sessionType,
        category: libCategory,
        environment: libEnv,
        excludeThemes: excludeUsed ? existingThemes : [],
        missingTechniqueIds,
      }),
    [
      sessionType,
      libCategory,
      libEnv,
      excludeUsed,
      existingThemes,
      missingTechniqueIds,
    ]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={libCategory}
          onValueChange={(v) => setLibCategory(v as PracticeCategory | "ALL")}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Catégorie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Toutes catégories</SelectItem>
            {PRACTICE_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={libEnv}
          onValueChange={(v) => setLibEnv(v as PracticeEnvironment | "ALL")}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Décor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous décors</SelectItem>
            {PRACTICE_ENVIRONMENTS.map((env) => (
              <SelectItem key={env} value={env}>
                {env}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs">
          <Checkbox
            checked={excludeUsed}
            onCheckedChange={(v) => setExcludeUsed(v === true)}
          />
          Masquer déjà utilisés
        </label>
      </div>

      <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
        {libraryIdeas.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
            Aucun scénario disponible pour ces filtres. Essayez le générateur IA
            !
          </p>
        ) : (
          libraryIdeas.map((idea) => {
            const coveredMissing = idea.targetTechniqueIds.filter((id) =>
              missingSet.has(id)
            ).length;
            return (
              <div key={idea.id} className="space-y-2 rounded-lg border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{idea.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {idea.theme}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="outline" className="text-[11px]">
                      {idea.category}
                    </Badge>
                    <Badge variant="secondary" className="text-[11px]">
                      {idea.environment}
                    </Badge>
                    {coveredMissing > 0 && (
                      <Badge className="text-[11px]">
                        +{coveredMissing} tech. manquante
                        {coveredMissing > 1 ? "s" : ""}
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {idea.description}
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onCustomize(idea)}
                  >
                    Personnaliser
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => onAddDirect(idea)}
                  >
                    Ajouter
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ScenarioAiGeneratorTab({
  sessionType,
  isPse,
  missingCount,
  aiTopic,
  setAiTopic,
  aiEnv,
  setAiEnv,
  aiTargetMissing,
  setAiTargetMissing,
  aiLoading,
  aiIdeas,
  saving,
  onGenerate,
  onCustomize,
  onAddDirect,
}: {
  sessionType: string;
  isPse: boolean;
  missingCount: number;
  aiTopic: string;
  setAiTopic: (v: string) => void;
  aiEnv: string;
  setAiEnv: (v: string) => void;
  aiTargetMissing: boolean;
  setAiTargetMissing: (v: boolean) => void;
  aiLoading: boolean;
  aiIdeas: GeneratedPracticeScenario[];
  saving: boolean;
  onGenerate: () => void;
  onCustomize: (idea: GeneratedPracticeScenario) => void;
  onAddDirect: (idea: GeneratedPracticeScenario) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ai-topic">Thématique souhaitée (optionnel)</Label>
          <Input
            id="ai-topic"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="Ex. : Malaise, Brûlure, Accident de vélo…"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-env">Environnement / décor</Label>
          <Select value={aiEnv} onValueChange={setAiEnv}>
            <SelectTrigger id="ai-env">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Varié / libre</SelectItem>
              {PRACTICE_ENVIRONMENTS.map((env) => (
                <SelectItem key={env} value={env}>
                  {env}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isPse && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={aiTargetMissing}
            onCheckedChange={(v) => setAiTargetMissing(v === true)}
          />
          Cibler prioritairement les techniques {sessionType} non encore
          validées ({missingCount} restantes)
        </label>
      )}

      <Button
        type="button"
        onClick={onGenerate}
        disabled={aiLoading}
        className="w-full"
      >
        {aiLoading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-2 h-4 w-4" />
        )}
        {aiLoading
          ? "Génération de 3 idées en cours…"
          : "Générer 3 idées de mises en situation"}
      </Button>

      {aiIdeas.length > 0 && (
        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {aiIdeas.map((idea, idx) => (
            <div
              key={`${idea.title}-${idx}`}
              className="space-y-2 rounded-lg border p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{idea.title}</p>
                  <p className="text-muted-foreground text-xs">
                    Thème : {idea.theme}
                  </p>
                </div>
                {idea.targetTechniqueIds.length > 0 && (
                  <Badge variant="secondary" className="shrink-0 text-xs">
                    {idea.targetTechniqueIds.length} tech.
                  </Badge>
                )}
              </div>
              <p className="text-sm">{idea.description}</p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onCustomize(idea)}
                >
                  Personnaliser
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={() => onAddDirect(idea)}
                >
                  Ajouter au tableau
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
