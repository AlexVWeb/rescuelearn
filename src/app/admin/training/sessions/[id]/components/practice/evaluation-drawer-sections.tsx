"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  PracticeSectionDefinition,
  PseTechniqueItem,
} from "@/lib/training/practice-grids";
import type {
  ExpectedCriteriaMap,
  PracticeSectionResultsMap,
} from "@/lib/training/practice-schemas";

interface EvaluationSectionsListProps {
  sections: readonly PracticeSectionDefinition[];
  sectionResults: PracticeSectionResultsMap;
  expectedCriteria: ExpectedCriteriaMap | null;
  inferredAttendance: boolean | null;
  isClosed: boolean;
  onUpdateSection: (
    sectionId: string,
    patch: Partial<PracticeSectionResultsMap[string]>
  ) => void;
  onToggleSubItem: (sectionId: string, subId: string, checked: boolean) => void;
  onSetAllPassed: () => void;
}

export function EvaluationSectionsList({
  sections,
  sectionResults,
  expectedCriteria,
  inferredAttendance,
  isClosed,
  onUpdateSection,
  onToggleSubItem,
  onSetAllPassed,
}: EvaluationSectionsListProps) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          Critères et observations par section
        </h3>
        {!isClosed && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={onSetAllPassed}
          >
            Tout cocher Oui
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {sections.map((sec) => {
          const res = sectionResults[sec.id] ?? {
            passed: null,
            subItems: {},
            comment: "",
          };
          const expectedHint = expectedCriteria?.[sec.id];
          return (
            <div key={sec.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{sec.title}</p>
                  {sec.autoFromEmargement && (
                    <p className="text-muted-foreground text-[11px]">
                      Déduit de l&apos;émargement :{" "}
                      {inferredAttendance === true
                        ? "Présent sur tous les créneaux"
                        : inferredAttendance === false
                          ? "Absence constatée"
                          : "Émargement en cours"}
                    </p>
                  )}
                  {expectedHint && (
                    <p className="text-muted-foreground text-xs italic">
                      Attendu : {expectedHint}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isClosed}
                    variant={res.passed === true ? "default" : "outline"}
                    className={cn(
                      "h-8 px-3 text-xs",
                      res.passed === true &&
                        "bg-emerald-600 text-white hover:bg-emerald-700"
                    )}
                    onClick={() =>
                      onUpdateSection(sec.id, {
                        passed: res.passed === true ? null : true,
                      })
                    }
                  >
                    <Check className="mr-1 h-3.5 w-3.5" />
                    Oui
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isClosed}
                    variant={res.passed === false ? "destructive" : "outline"}
                    className="h-8 px-3 text-xs"
                    onClick={() =>
                      onUpdateSection(sec.id, {
                        passed: res.passed === false ? null : false,
                      })
                    }
                  >
                    <X className="mr-1 h-3.5 w-3.5" />
                    Non
                  </Button>
                </div>
              </div>

              {sec.items.length > 0 && (
                <div className="grid gap-1 pl-1">
                  {sec.items.map((item) => (
                    <label
                      key={item.id}
                      className="text-muted-foreground flex cursor-pointer items-center gap-2 text-xs"
                    >
                      <Checkbox
                        checked={Boolean(res.subItems?.[item.id])}
                        disabled={isClosed}
                        onCheckedChange={(v) =>
                          onToggleSubItem(sec.id, item.id, v === true)
                        }
                      />
                      <span>{item.label.replace(/^-\s*/, "")}</span>
                    </label>
                  ))}
                </div>
              )}

              <Input
                value={res.comment}
                disabled={isClosed}
                onChange={(e) =>
                  onUpdateSection(sec.id, { comment: e.target.value })
                }
                placeholder={`Observation — ${sec.shortTitle}…`}
                className="h-8 text-xs"
              />
            </div>
          );
        })}
      </div>
    </>
  );
}

interface EvaluationPseTechniquesProps {
  sessionType: string;
  allTechniques: readonly PseTechniqueItem[];
  targetTechniqueIds: readonly string[];
  validatedTechniqueIds: readonly string[];
  isClosed: boolean;
  onToggleTechnique: (id: string) => void;
  onValidateAllTargeted: (ids: string[]) => void;
}

export function EvaluationPseTechniques({
  sessionType,
  allTechniques,
  targetTechniqueIds,
  validatedTechniqueIds,
  isClosed,
  onToggleTechnique,
  onValidateAllTargeted,
}: EvaluationPseTechniquesProps) {
  const [techSearch, setTechSearch] = useState("");
  const [showAllTechs, setShowAllTechs] = useState(
    targetTechniqueIds.length === 0
  );

  const targetedTechs = useMemo(() => {
    const targetSet = new Set(targetTechniqueIds);
    return allTechniques.filter((t) => targetSet.has(t.id));
  }, [allTechniques, targetTechniqueIds]);

  const extraFilteredTechs = useMemo(() => {
    const targetSet = new Set(targetTechniqueIds);
    const q = techSearch.trim().toLowerCase();
    return allTechniques.filter((t) => {
      if (targetSet.has(t.id)) return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [allTechniques, targetTechniqueIds, techSearch]);

  return (
    <div className="space-y-2.5 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">
            Techniques {sessionType} validées sur ce cas concret
          </h3>
          <p className="text-muted-foreground text-xs">
            Les techniques cochées ajoutent automatiquement une croix dans la
            grille FISE Page 2.
          </p>
        </div>
        <Badge variant="secondary">
          {validatedTechniqueIds.length} cochée
          {validatedTechniqueIds.length > 1 ? "s" : ""}
        </Badge>
      </div>

      {targetedTechs.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              Techniques prévues par ce scénario
            </span>
            {!isClosed && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 text-xs"
                onClick={() =>
                  onValidateAllTargeted(targetedTechs.map((t) => t.id))
                }
              >
                Toutes valider
              </Button>
            )}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {targetedTechs.map((tech) => (
              <label
                key={tech.id}
                className="hover:bg-muted/40 flex cursor-pointer items-start gap-2 rounded border p-2 text-xs"
              >
                <Checkbox
                  checked={validatedTechniqueIds.includes(tech.id)}
                  disabled={isClosed}
                  onCheckedChange={() => onToggleTechnique(tech.id)}
                  className="mt-0.5"
                />
                <span>{tech.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => setShowAllTechs((v) => !v)}
        >
          {showAllTechs
            ? "Masquer les autres techniques"
            : `Ajouter d'autres techniques ${sessionType}`}
        </Button>
      </div>

      {showAllTechs && (
        <div className="space-y-2 pt-1">
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5" />
            <Input
              value={techSearch}
              onChange={(e) => setTechSearch(e.target.value)}
              placeholder="Filtrer une technique…"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="grid max-h-48 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
            {extraFilteredTechs.map((tech) => (
              <label
                key={tech.id}
                className="hover:bg-muted/40 flex cursor-pointer items-start gap-2 rounded p-1.5 text-xs"
              >
                <Checkbox
                  checked={validatedTechniqueIds.includes(tech.id)}
                  disabled={isClosed}
                  onCheckedChange={() => onToggleTechnique(tech.id)}
                  className="mt-0.5"
                />
                <span>{tech.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
