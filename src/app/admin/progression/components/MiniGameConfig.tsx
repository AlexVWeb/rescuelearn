"use client";

import { useState } from "react";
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
  DEFAULT_TARGET_SEC,
  MINI_GAME_KINDS,
  MINI_GAME_LABELS,
  emptyMiniGameConfig,
  miniGameConfigIssue,
  type MiniGameConfig,
  type MiniGameKind,
} from "@/lib/progression/mini-games";
import {
  BucketSortFields,
  MatchingFields,
  OrderingFields,
} from "./MiniGameFields";
import { MiniGamePreviewDialog } from "./MiniGamePreviewDialog";

function hasContent(config: MiniGameConfig): boolean {
  if (config.prompt.trim() || config.explanation?.trim()) return true;
  switch (config.kind) {
    case "ORDERING":
      return (
        config.steps.some((s) => s.trim().length > 0) ||
        Boolean(config.intruder?.text.trim())
      );
    case "MATCHING":
      return config.pairs.some(
        (p) => p.left.trim().length > 0 || p.right.trim().length > 0
      );
    case "BUCKET_SORT":
      return (
        config.buckets.some((b) => b.label.trim().length > 0) ||
        config.cards.some((c) => c.text.trim().length > 0)
      );
  }
}

export function MiniGameConfigForm({
  config,
  onChange,
}: {
  config: MiniGameConfig;
  onChange: (c: MiniGameConfig) => void;
}) {
  const [pendingKind, setPendingKind] = useState<MiniGameKind | null>(null);
  const issue = miniGameConfigIssue(config);

  const handleKindChange = (value: string) => {
    const nextKind = value as MiniGameKind;
    if (nextKind === config.kind) return;
    if (hasContent(config)) {
      setPendingKind(nextKind);
    } else {
      onChange(emptyMiniGameConfig(nextKind));
    }
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <div className="grid gap-2">
          <Label>Type de mini-jeu</Label>
          <Select value={config.kind} onValueChange={handleKindChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MINI_GAME_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {MINI_GAME_LABELS[kind]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label>Temps cible (s)</Label>
          <Input
            type="number"
            min={5}
            max={300}
            value={config.targetSec ?? ""}
            placeholder={String(DEFAULT_TARGET_SEC[config.kind])}
            onChange={(e) =>
              onChange({
                ...config,
                targetSec: e.target.value
                  ? Math.round(Number(e.target.value))
                  : undefined,
              })
            }
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label>Consigne</Label>
        <Input
          value={config.prompt}
          onChange={(e) => onChange({ ...config, prompt: e.target.value })}
          placeholder="Ex: Remets dans l'ordre la conduite à tenir..."
        />
      </div>

      {config.kind === "ORDERING" && (
        <OrderingFields config={config} onChange={onChange} />
      )}
      {config.kind === "MATCHING" && (
        <MatchingFields config={config} onChange={onChange} />
      )}
      {config.kind === "BUCKET_SORT" && (
        <BucketSortFields config={config} onChange={onChange} />
      )}

      <div className="grid gap-2">
        <Label>Explication générale (optionnel)</Label>
        <Textarea
          value={config.explanation ?? ""}
          onChange={(e) =>
            onChange({
              ...config,
              explanation: e.target.value || undefined,
            })
          }
          placeholder="Affichée après la validation du joueur..."
          rows={2}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {issue ? (
          <p className="text-destructive text-xs font-medium">{issue}</p>
        ) : (
          <span className="text-xs font-medium text-emerald-600">
            Configuration valide
          </span>
        )}
        <MiniGamePreviewDialog config={config} disabled={issue !== null} />
      </div>

      <AlertDialog
        open={pendingKind !== null}
        onOpenChange={(open) => !open && setPendingKind(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Changer de mini-jeu ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le contenu déjà saisi pour ce mini-jeu sera remplacé par un
              brouillon vide.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingKind) onChange(emptyMiniGameConfig(pendingKind));
                setPendingKind(null);
              }}
            >
              Remplacer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
