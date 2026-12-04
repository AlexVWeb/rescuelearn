"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BookOpen, Loader2, Sparkles, Wand2 } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createPracticeScenario,
  generatePracticeScenarioIdeasAction,
  structurePracticeScenarioAction,
  updatePracticeScenario,
} from "../../../../actions";
import type { TrainingGroup } from "../../../../types";
import {
  PRACTICE_SOURCE,
  getPracticeSectionsForSessionType,
  getTechniqueSectionsForPseLevel,
  isPseSessionType,
  type PracticeSource,
} from "@/lib/training/practice-grids";
import type {
  ExpectedCriteriaMap,
  PracticeScenarioItem,
} from "@/lib/training/practice-schemas";
import type { GeneratedPracticeScenario } from "@/lib/gemini";
import {
  ScenarioAiGeneratorTab,
  ScenarioLibraryTab,
} from "./scenario-dialog-tabs";

interface ScenarioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  sessionType: string;
  groups: TrainingGroup[];
  defaultGroupId: string | null;
  existingThemes: string[];
  missingTechniqueIds: string[];
  editingScenario: PracticeScenarioItem | null;
  onSaved: (scenario: PracticeScenarioItem, isEdit: boolean) => void;
}

export function ScenarioDialog({
  open,
  onOpenChange,
  sessionId,
  sessionType,
  groups,
  defaultGroupId,
  existingThemes,
  missingTechniqueIds,
  editingScenario,
  onSaved,
}: ScenarioDialogProps) {
  const isEdit = Boolean(editingScenario);
  const isPse = isPseSessionType(sessionType);
  const sections = useMemo(
    () =>
      getPracticeSectionsForSessionType(sessionType).filter(
        (s) => !s.autoFromEmargement
      ),
    [sessionType]
  );
  const pseSections = useMemo(
    () => (isPse ? getTechniqueSectionsForPseLevel(sessionType) : []),
    [isPse, sessionType]
  );

  const [activeTab, setActiveTab] = useState<"manual" | "library" | "ai">(
    "manual"
  );
  const [title, setTitle] = useState(editingScenario?.title ?? "");
  const [theme, setTheme] = useState(editingScenario?.theme ?? "");
  const [description, setDescription] = useState(
    editingScenario?.description ?? ""
  );
  const [groupId, setGroupId] = useState<string>(
    editingScenario?.groupId ?? defaultGroupId ?? "ALL"
  );
  const [expectedCriteria, setExpectedCriteria] = useState<ExpectedCriteriaMap>(
    editingScenario?.expectedCriteria ?? {}
  );
  const [targetTechniqueIds, setTargetTechniqueIds] = useState<string[]>(
    editingScenario?.targetTechniqueIds ?? []
  );
  const [source, setSource] = useState<PracticeSource>(
    editingScenario?.source ?? PRACTICE_SOURCE.MANUAL
  );
  const [saving, setSaving] = useState(false);
  const [structuring, setStructuring] = useState(false);

  const [aiTopic, setAiTopic] = useState("");
  const [aiEnv, setAiEnv] = useState("ALL");
  const [aiTargetMissing, setAiTargetMissing] = useState(isPse);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiIdeas, setAiIdeas] = useState<GeneratedPracticeScenario[]>([]);

  function applyDraftToForm(
    draft: {
      title: string;
      theme: string;
      description: string;
      expectedCriteria: ExpectedCriteriaMap;
      targetTechniqueIds: readonly string[];
    },
    nextSource: PracticeSource
  ) {
    setTitle(draft.title);
    setTheme(draft.theme);
    setDescription(draft.description);
    setExpectedCriteria({ ...draft.expectedCriteria });
    setTargetTechniqueIds([...draft.targetTechniqueIds]);
    setSource(nextSource);
    setActiveTab("manual");
  }

  async function handleStructureFromText() {
    const raw = description.trim() || theme.trim() || title.trim();
    if (raw.length < 10) {
      toast.error(
        "Décrivez d'abord votre situation en texte libre (au moins 10 caractères)."
      );
      return;
    }
    setStructuring(true);
    try {
      const res = await structurePracticeScenarioAction({
        sessionId,
        rawText: raw,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      applyDraftToForm(res.scenario, PRACTICE_SOURCE.AI);
      toast.success("Situation structurée et prête pour les fiches !");
    } catch (error) {
      logger.error(error);
      toast.error("Erreur lors de la structuration IA");
    } finally {
      setStructuring(false);
    }
  }

  async function handleGenerateIdeas() {
    setAiLoading(true);
    try {
      const res = await generatePracticeScenarioIdeasAction({
        sessionId,
        topic: aiTopic.trim() || undefined,
        environment: aiEnv === "ALL" ? undefined : aiEnv,
        count: 3,
        targetMissingTechniques: isPse && aiTargetMissing,
        groupId: groupId === "ALL" ? null : groupId,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setAiIdeas(res.scenarios);
    } catch (error) {
      logger.error(error);
      toast.error("Erreur lors de la génération d'idées");
    } finally {
      setAiLoading(false);
    }
  }

  async function saveScenarioPayload(payload: {
    title: string;
    theme: string;
    description: string | null;
    expectedCriteria: ExpectedCriteriaMap;
    targetTechniqueIds: readonly string[];
    source: PracticeSource;
  }) {
    setSaving(true);
    try {
      const cleanCriteria: ExpectedCriteriaMap = {};
      for (const [k, v] of Object.entries(payload.expectedCriteria)) {
        if (v.trim()) cleanCriteria[k] = v.trim();
      }
      const data = {
        title: payload.title.trim(),
        theme: payload.theme.trim(),
        description: payload.description?.trim() || null,
        groupId: groupId === "ALL" ? null : groupId,
        expectedCriteria:
          Object.keys(cleanCriteria).length > 0 ? cleanCriteria : null,
        targetTechniqueIds: [...payload.targetTechniqueIds],
        source: payload.source,
      };
      const saved = editingScenario
        ? await updatePracticeScenario(editingScenario.id, data)
        : await createPracticeScenario(sessionId, data);
      onSaved(saved, isEdit);
      toast.success(
        isEdit ? "Mise en situation mise à jour" : "Mise en situation ajoutée"
      );
      onOpenChange(false);
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer la mise en situation"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitManual() {
    if (!title.trim() || !theme.trim()) {
      toast.error(
        "Renseignez au minimum le titre et le thème de la situation."
      );
      return;
    }
    await saveScenarioPayload({
      title,
      theme,
      description,
      expectedCriteria,
      targetTechniqueIds,
      source,
    });
  }

  function toggleTechnique(id: string) {
    setTargetTechniqueIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit
              ? "Modifier la mise en situation"
              : "Nouvelle mise en situation"}
          </DialogTitle>
          <DialogDescription>
            Saisissez votre situation en texte libre, piochez dans la
            bibliothèque ou générez des idées adaptées au niveau {sessionType}.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={isEdit ? "manual" : activeTab}
          onValueChange={(v) => setActiveTab(v as "manual" | "library" | "ai")}
          className="space-y-4"
        >
          {!isEdit && (
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="manual">Texte libre</TabsTrigger>
              <TabsTrigger value="library">
                <BookOpen className="mr-1.5 h-4 w-4" />
                Bibliothèque
              </TabsTrigger>
              <TabsTrigger value="ai">
                <Sparkles className="mr-1.5 h-4 w-4" />
                Générateur IA
              </TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="manual" className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="scenario-desc">
                  Description / scénario en texte libre
                </Label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={structuring || saving}
                  onClick={handleStructureFromText}
                >
                  {structuring ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Structurer auto (IA)
                </Button>
              </div>
              <Textarea
                id="scenario-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex. : Dans un garage, la victime chute de son escabeau et se coupe profondément l'avant-bras avec une scie. Saignement abondant, proche paniqué à côté…"
              />
              <p className="text-muted-foreground text-xs">
                Astuce : écrivez votre cas concret puis cliquez sur « Structurer
                auto » pour remplir automatiquement le thème officiel, les
                attendus par section
                {isPse ? " et les techniques PSE ciblées" : ""}.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="scenario-title">Titre court (colonne) *</Label>
                <Input
                  id="scenario-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. : Coupure avant-bras garage"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scenario-theme">
                  Thème officiel (imprimé sur les fiches) *
                </Label>
                <Input
                  id="scenario-theme"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  placeholder="Ex. : Hémorragie externe — accident domestique"
                />
              </div>
            </div>

            {groups.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="scenario-group">
                  Visibilité dans la session
                </Label>
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger id="scenario-group">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">
                      Toute la session (partagée entre formateurs)
                    </SelectItem>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        Uniquement {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Points attendus par section (aide-mémoire formateur)
              </summary>
              <div className="mt-3 grid gap-2.5">
                {sections.map((section) => (
                  <div key={section.id} className="space-y-1">
                    <Label className="text-xs">{section.title}</Label>
                    <Input
                      value={expectedCriteria[section.id] ?? ""}
                      onChange={(e) =>
                        setExpectedCriteria((prev) => ({
                          ...prev,
                          [section.id]: e.target.value,
                        }))
                      }
                      placeholder="Attendus clés sur cette section…"
                      className="h-8 text-xs"
                    />
                  </div>
                ))}
              </div>
            </details>

            {isPse && (
              <details
                className="rounded-lg border p-3"
                open={targetTechniqueIds.length > 0}
              >
                <summary className="cursor-pointer text-sm font-medium">
                  Techniques {sessionType} ciblées ({targetTechniqueIds.length})
                </summary>
                <div className="mt-3 max-h-56 space-y-3 overflow-y-auto pr-1">
                  {pseSections.map((sec) => (
                    <div key={sec.id} className="space-y-1.5">
                      <p className="text-muted-foreground text-xs font-semibold uppercase">
                        {sec.title.replace(/\s*:$/, "")}
                      </p>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {sec.techniques.map((t) => (
                          <label
                            key={t.id}
                            className="hover:bg-muted/40 flex cursor-pointer items-start gap-2 rounded p-1 text-xs"
                          >
                            <Checkbox
                              checked={targetTechniqueIds.includes(t.id)}
                              onCheckedChange={() => toggleTechnique(t.id)}
                              className="mt-0.5"
                            />
                            <span>{t.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button onClick={handleSubmitManual} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEdit ? "Enregistrer" : "Ajouter au tableau"}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="library">
            <ScenarioLibraryTab
              sessionType={sessionType}
              existingThemes={existingThemes}
              missingTechniqueIds={missingTechniqueIds}
              saving={saving}
              onCustomize={(idea) =>
                applyDraftToForm(idea, PRACTICE_SOURCE.LIBRARY)
              }
              onAddDirect={(idea) =>
                saveScenarioPayload({
                  title: idea.title,
                  theme: idea.theme,
                  description: idea.description,
                  expectedCriteria: idea.expectedCriteria,
                  targetTechniqueIds: idea.targetTechniqueIds,
                  source: PRACTICE_SOURCE.LIBRARY,
                })
              }
            />
          </TabsContent>

          <TabsContent value="ai">
            <ScenarioAiGeneratorTab
              sessionType={sessionType}
              isPse={isPse}
              missingCount={missingTechniqueIds.length}
              aiTopic={aiTopic}
              setAiTopic={setAiTopic}
              aiEnv={aiEnv}
              setAiEnv={setAiEnv}
              aiTargetMissing={aiTargetMissing}
              setAiTargetMissing={setAiTargetMissing}
              aiLoading={aiLoading}
              aiIdeas={aiIdeas}
              saving={saving}
              onGenerate={handleGenerateIdeas}
              onCustomize={(idea) => applyDraftToForm(idea, PRACTICE_SOURCE.AI)}
              onAddDirect={(idea) =>
                saveScenarioPayload({
                  ...idea,
                  source: PRACTICE_SOURCE.AI,
                })
              }
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
