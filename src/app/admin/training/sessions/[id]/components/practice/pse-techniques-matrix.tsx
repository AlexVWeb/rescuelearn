"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Search } from "lucide-react";
import { logger } from "@/lib/logger";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toggleTraineeWorkshopTechnique } from "../../../../actions";
import type { Inscription } from "../../../../types";
import {
  getTechniqueSectionsForPseLevel,
  getTechniquesForPseLevel,
  PRACTICE_ROLE,
  type PseLevel,
} from "@/lib/training/practice-grids";
import type {
  PracticeEvaluationItem,
  TraineePracticeFollowUpItem,
} from "@/lib/training/practice-schemas";

interface PseTechniquesMatrixProps {
  level: PseLevel;
  isClosed: boolean;
  inscriptions: Inscription[];
  evaluations: PracticeEvaluationItem[];
  followUps: TraineePracticeFollowUpItem[];
  onFollowUpChange: (followUp: TraineePracticeFollowUpItem) => void;
}

export function PseTechniquesMatrix({
  level,
  isClosed,
  inscriptions,
  evaluations,
  followUps,
  onFollowUpChange,
}: PseTechniquesMatrixProps) {
  const sections = useMemo(
    () => getTechniqueSectionsForPseLevel(level),
    [level]
  );
  const allTechniques = useMemo(() => getTechniquesForPseLevel(level), [level]);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("ALL");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());

  const followUpByIns = useMemo(
    () => new Map(followUps.map((f) => [f.inscriptionId, f])),
    [followUps]
  );

  // Techniques validées via cas concrets (par inscription)
  const scenarioValidatedByIns = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const ev of evaluations) {
      if (ev.role === PRACTICE_ROLE.VICTIME) continue;
      let set = map.get(ev.inscriptionId);
      if (!set) {
        set = new Set();
        map.set(ev.inscriptionId, set);
      }
      for (const id of ev.validatedTechniqueIds) {
        set.add(id);
      }
    }
    return map;
  }, [evaluations]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sections
      .filter((s) => categoryId === "ALL" || s.id === categoryId)
      .map((s) => ({
        ...s,
        techniques: s.techniques.filter((t) => {
          if (q && !t.label.toLowerCase().includes(q)) return false;
          if (onlyMissing && inscriptions.length > 0) {
            const everyValidated = inscriptions.every((ins) => {
              const fromScenario = scenarioValidatedByIns
                .get(ins.id)
                ?.has(t.id);
              const fromWorkshop = followUpByIns
                .get(ins.id)
                ?.workshopTechniqueIds.includes(t.id);
              return Boolean(fromScenario || fromWorkshop);
            });
            if (everyValidated) return false;
          }
          return true;
        }),
      }))
      .filter((s) => s.techniques.length > 0);
  }, [
    sections,
    categoryId,
    query,
    onlyMissing,
    inscriptions,
    scenarioValidatedByIns,
    followUpByIns,
  ]);

  async function handleToggle(
    inscriptionId: string,
    techniqueId: string,
    nextValidated: boolean
  ) {
    if (isClosed) return;
    const key = `${inscriptionId}:${techniqueId}`;
    setPendingKeys((prev) => new Set(prev).add(key));
    try {
      const updated = await toggleTraineeWorkshopTechnique(
        inscriptionId,
        techniqueId,
        nextValidated
      );
      onFollowUpChange(updated);
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible de mettre à jour la technique"
      );
    } finally {
      setPendingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une technique…"
              className="pl-8"
            />
          </div>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Toutes les catégories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Toutes les catégories</SelectItem>
              {sections.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title.replace(/\s*:$/, "")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant={onlyMissing ? "default" : "outline"}
            size="sm"
            onClick={() => setOnlyMissing((v) => !v)}
          >
            Manquantes uniquement
          </Button>
        </div>
        <div className="text-muted-foreground flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-sm bg-emerald-600" />
            Cas concret
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-sm bg-sky-600" />
            Atelier (clic)
          </span>
        </div>
      </div>

      {inscriptions.length === 0 ? (
        <p className="text-muted-foreground bg-muted/20 rounded-lg border border-dashed py-8 text-center text-sm">
          Aucun stagiaire dans cette sélection.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted/40 border-b">
                <th className="bg-muted/40 sticky left-0 z-10 min-w-[260px] px-3 py-2 text-left font-medium">
                  Technique {level} ({allTechniques.length})
                </th>
                {inscriptions.map((ins) => {
                  const firstName = ins.trainee?.firstName ?? "";
                  const lastName = ins.trainee?.lastName ?? "";
                  const scenarioSet = scenarioValidatedByIns.get(ins.id);
                  const workshopSet = new Set(
                    followUpByIns.get(ins.id)?.workshopTechniqueIds ?? []
                  );
                  const totalValidated = allTechniques.filter(
                    (t) => scenarioSet?.has(t.id) || workshopSet.has(t.id)
                  ).length;
                  return (
                    <th
                      key={ins.id}
                      className="min-w-[92px] border-l px-2 py-2 text-center font-medium"
                    >
                      <div className="truncate text-xs font-semibold">
                        {firstName}
                      </div>
                      <div className="text-muted-foreground truncate text-[11px]">
                        {lastName}
                      </div>
                      <Badge
                        variant={
                          totalValidated === allTechniques.length
                            ? "default"
                            : "secondary"
                        }
                        className="mt-1 px-1.5 py-0 text-[10px]"
                      >
                        {totalValidated}/{allTechniques.length}
                      </Badge>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filteredSections.map((section) => (
                <SectionRows
                  key={section.id}
                  section={section}
                  inscriptions={inscriptions}
                  scenarioValidatedByIns={scenarioValidatedByIns}
                  followUpByIns={followUpByIns}
                  pendingKeys={pendingKeys}
                  isClosed={isClosed}
                  onToggle={handleToggle}
                />
              ))}
              {filteredSections.length === 0 && (
                <tr>
                  <td
                    colSpan={inscriptions.length + 1}
                    className="text-muted-foreground py-8 text-center text-sm"
                  >
                    Aucune technique ne correspond à ce filtre.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SectionRows({
  section,
  inscriptions,
  scenarioValidatedByIns,
  followUpByIns,
  pendingKeys,
  isClosed,
  onToggle,
}: {
  section: {
    id: string;
    title: string;
    techniques: readonly { id: string; label: string }[];
  };
  inscriptions: Inscription[];
  scenarioValidatedByIns: Map<string, Set<string>>;
  followUpByIns: Map<string, TraineePracticeFollowUpItem>;
  pendingKeys: Set<string>;
  isClosed: boolean;
  onToggle: (inscriptionId: string, techniqueId: string, next: boolean) => void;
}) {
  return (
    <>
      <tr className="bg-muted/25 border-b">
        <td
          colSpan={inscriptions.length + 1}
          className="px-3 py-1.5 text-xs font-semibold tracking-wide uppercase"
        >
          {section.title.replace(/\s*:$/, "")}
        </td>
      </tr>
      {section.techniques.map((tech) => (
        <tr key={tech.id} className="hover:bg-muted/20 border-b">
          <td className="bg-background sticky left-0 z-10 px-3 py-1.5 text-xs">
            {tech.label}
          </td>
          {inscriptions.map((ins) => {
            const fromScenario = Boolean(
              scenarioValidatedByIns.get(ins.id)?.has(tech.id)
            );
            const fromWorkshop = Boolean(
              followUpByIns.get(ins.id)?.workshopTechniqueIds.includes(tech.id)
            );
            const pending = pendingKeys.has(`${ins.id}:${tech.id}`);
            return (
              <td key={ins.id} className="border-l p-1 text-center">
                <button
                  type="button"
                  disabled={isClosed || pending}
                  onClick={() => onToggle(ins.id, tech.id, !fromWorkshop)}
                  title={
                    fromScenario && fromWorkshop
                      ? "Validée en cas concret et en atelier (cliquer pour retirer l'atelier)"
                      : fromScenario
                        ? "Validée en cas concret (cliquer pour marquer aussi en atelier)"
                        : fromWorkshop
                          ? "Validée en atelier (cliquer pour retirer)"
                          : "Cliquer pour valider en atelier d'apprentissage"
                  }
                  className={cn(
                    "mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition-colors",
                    fromScenario
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : fromWorkshop
                        ? "border-sky-600 bg-sky-600 text-white"
                        : "border-border hover:border-foreground/40 text-transparent",
                    pending && "opacity-50"
                  )}
                  aria-label={`${tech.label} pour ${ins.trainee?.firstName ?? ""} ${ins.trainee?.lastName ?? ""}`}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
