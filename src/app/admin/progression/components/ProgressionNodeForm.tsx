"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProgressionIcon } from "@/components/progression/ProgressionIcon";
import { SceneryIllustration } from "@/app/player/components/learning-path/SceneryIllustrations";
import {
  NODE_COLOR_OPTIONS,
  NODE_SCENERY_CATEGORIES,
  NODE_SCENERY_OPTIONS,
  PROGRESSION_ICON_OPTIONS,
  type NodeColorKey,
  type NodeSceneryKind,
  type ProgressionIconKey,
  type SceneryPictoCategory,
} from "@/lib/progression/path-config";
import { cn } from "@/lib/utils";
import type { AdminSector } from "./PathCustomizationPanel";

export interface ProgressionNodeFormData {
  title: string;
  description: string;
  xpReward: number;
  sectorId: string | null;
  icon: ProgressionIconKey | null;
  color: NodeColorKey | null;
  sceneryKind: NodeSceneryKind | null;
}

interface ProgressionNodeFormProps {
  initialData?: ProgressionNodeFormData;
  sectors?: AdminSector[];
  onSubmit: (data: ProgressionNodeFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

const NO_SECTOR_VALUE = "__none__";

export function ProgressionNodeForm({
  initialData,
  sectors = [],
  onSubmit,
  onCancel,
  isLoading = false,
}: ProgressionNodeFormProps) {
  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [xpReward, setXpReward] = useState(initialData?.xpReward ?? 100);
  const [sectorId, setSectorId] = useState<string | null>(
    initialData?.sectorId ?? null
  );
  const [icon, setIcon] = useState<ProgressionIconKey | null>(
    initialData?.icon ?? null
  );
  const [color, setColor] = useState<NodeColorKey | null>(
    initialData?.color ?? null
  );
  const [sceneryKind, setSceneryKind] = useState<NodeSceneryKind | null>(
    initialData?.sceneryKind ?? null
  );
  const [pictoCategory, setPictoCategory] = useState<
    SceneryPictoCategory | "all"
  >(() => {
    const existing = NODE_SCENERY_OPTIONS.find(
      (opt) => opt.value === initialData?.sceneryKind
    );
    return existing?.category ?? "solo";
  });

  const visiblePictos =
    pictoCategory === "all"
      ? NODE_SCENERY_OPTIONS
      : NODE_SCENERY_OPTIONS.filter((opt) => opt.category === pictoCategory);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit({
      title,
      description,
      xpReward,
      sectorId,
      icon,
      color,
      sceneryKind,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="node-title">Titre de l'étape *</Label>
        <Input
          id="node-title"
          placeholder="Ex: Hémorragies Externes"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="node-description">
          Description / Objectif pédagogique
        </Label>
        <Textarea
          id="node-description"
          placeholder="Ex: Apprendre à compresser et alerter face à un saignement important."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isLoading}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="node-xp">Récompense XP</Label>
          <Input
            id="node-xp"
            type="number"
            min={0}
            value={xpReward}
            onChange={(e) => setXpReward(parseInt(e.target.value, 10) || 0)}
            disabled={isLoading}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="node-sector">Secteur du parcours</Label>
          <Select
            value={sectorId ?? NO_SECTOR_VALUE}
            onValueChange={(val) =>
              setSectorId(val === NO_SECTOR_VALUE ? null : val)
            }
            disabled={isLoading}
          >
            <SelectTrigger id="node-sector">
              <SelectValue placeholder="Aucun secteur" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SECTOR_VALUE}>Aucun secteur</SelectItem>
              {sectors.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Couleur du médaillon</Label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setColor(null)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
              color === null
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            Auto
          </button>
          {NODE_COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setColor(opt.value)}
              title={opt.label}
              aria-label={`Couleur ${opt.label}`}
              className={cn(
                "h-7 w-7 rounded-full border-2 transition-transform",
                opt.swatchClass,
                color === opt.value
                  ? "scale-110 border-slate-900 ring-2 ring-blue-400 ring-offset-1"
                  : "border-white opacity-75 hover:opacity-100"
              )}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Icône du médaillon</Label>
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9">
          <button
            type="button"
            onClick={() => setIcon(null)}
            className={cn(
              "flex h-9 items-center justify-center rounded-lg border text-[11px] font-bold transition-colors",
              icon === null
                ? "border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-500"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            Auto
          </button>
          {PROGRESSION_ICON_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setIcon(opt.value)}
              title={opt.label}
              aria-label={`Icône ${opt.label}`}
              className={cn(
                "flex h-9 items-center justify-center rounded-lg border transition-colors",
                icon === opt.value
                  ? "border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-500"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <ProgressionIcon icon={opt.value} className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Sélecteur visuel du picto de bord de route pour cette étape */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>Picto en bord de route (pour cette étape)</Label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSceneryKind(null)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                sceneryKind === null
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Auto (secteur)
            </button>
            <button
              type="button"
              onClick={() => setSceneryKind("none")}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                sceneryKind === "none"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Aucun
            </button>
          </div>
        </div>

        {/* Filtres par univers (solitaire / équipe / décor / tous) */}
        <div className="flex flex-wrap gap-1">
          {NODE_SCENERY_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setPictoCategory(cat.id)}
              className={cn(
                "rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors",
                pictoCategory === cat.id
                  ? "border-slate-800 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              )}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPictoCategory("all")}
            className={cn(
              "rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors",
              pictoCategory === "all"
                ? "border-slate-800 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            )}
          >
            Tous ({NODE_SCENERY_OPTIONS.length})
          </button>
        </div>

        <div className="grid max-h-[220px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {visiblePictos.map((opt) => {
            const active = sceneryKind === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSceneryKind(opt.value)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-all",
                  active
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-500"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden">
                  <div className="scale-[0.52] transform">
                    <SceneryIllustration kind={opt.value} />
                  </div>
                </div>
                <span className="line-clamp-1 text-[10px] font-semibold text-slate-700">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Annuler
        </Button>
        <Button type="submit" disabled={isLoading || !title.trim()}>
          {isLoading ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
