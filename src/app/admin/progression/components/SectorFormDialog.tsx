"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { ProgressionIcon } from "@/components/progression/ProgressionIcon";
import {
  PROGRESSION_ICON_OPTIONS,
  SCENERY_OPTIONS,
  SECTOR_PRESET_SUGGESTIONS,
  SECTOR_THEME_OPTIONS,
  type ProgressionIconKey,
  type SectorSceneryKind,
  type SectorTheme,
} from "@/lib/progression/path-config";
import { cn } from "@/lib/utils";

export interface SectorFormValues {
  title: string;
  subtitle: string;
  theme: SectorTheme;
  icon: ProgressionIconKey;
  sceneryKind: SectorSceneryKind;
}

interface SectorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValues?: SectorFormValues | null;
  isSubmitting: boolean;
  onSubmit: (values: SectorFormValues) => Promise<void>;
}

const DEFAULT_VALUES: SectorFormValues = {
  title: "",
  subtitle: "",
  theme: "sky",
  icon: "shield",
  sceneryKind: "auto",
};

function SectorFormInner({
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: {
  initialValues?: SectorFormValues | null;
  isSubmitting: boolean;
  onSubmit: (values: SectorFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const start = initialValues ?? DEFAULT_VALUES;
  const [title, setTitle] = useState(start.title);
  const [subtitle, setSubtitle] = useState(start.subtitle);
  const [theme, setTheme] = useState<SectorTheme>(start.theme);
  const [icon, setIcon] = useState<ProgressionIconKey>(start.icon);
  const [sceneryKind, setSceneryKind] = useState<SectorSceneryKind>(
    start.sceneryKind
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit({
      title: title.trim(),
      subtitle: subtitle.trim(),
      theme,
      icon,
      sceneryKind,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!initialValues && (
        <div className="space-y-1.5">
          <Label className="text-xs text-slate-500">
            Modèles rapides (cliquer pour pré-remplir)
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {SECTOR_PRESET_SUGGESTIONS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => {
                  setTitle(preset.title);
                  setSubtitle(preset.subtitle);
                  setTheme(preset.theme);
                  setIcon(preset.icon);
                  setSceneryKind(preset.sceneryKind);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                <ProgressionIcon icon={preset.icon} className="h-3.5 w-3.5" />
                <span>{preset.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="sector-title">Nom du secteur *</Label>
        <Input
          id="sector-title"
          placeholder="Ex: Transport (relevage / brancardage)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          required
          disabled={isSubmitting}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="sector-subtitle">Sous-titre (optionnel)</Label>
        <Input
          id="sector-subtitle"
          placeholder="Ex: Immobiliser, relever et évacuer en sécurité"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          maxLength={160}
          disabled={isSubmitting}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Couleur du secteur</Label>
          <div className="flex flex-wrap gap-2">
            {SECTOR_THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTheme(opt.value)}
                title={opt.label}
                aria-label={opt.label}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform",
                  opt.swatchClass,
                  theme === opt.value
                    ? "scale-110 border-slate-900 ring-2 ring-blue-400 ring-offset-1"
                    : "border-white opacity-75 hover:opacity-100"
                )}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="sector-scenery">Décor en bord de route</Label>
          <Select
            value={sceneryKind}
            onValueChange={(v) => setSceneryKind(v as SectorSceneryKind)}
            disabled={isSubmitting}
          >
            <SelectTrigger id="sector-scenery">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCENERY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Icône du secteur</Label>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
          {PROGRESSION_ICON_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setIcon(opt.value)}
              title={opt.label}
              aria-label={opt.label}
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

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Annuler
        </Button>
        <Button type="submit" disabled={isSubmitting || !title.trim()}>
          {isSubmitting ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

export function SectorFormDialog({
  open,
  onOpenChange,
  initialValues,
  isSubmitting,
  onSubmit,
}: SectorFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            {initialValues ? "Modifier le secteur" : "Nouveau secteur"}
          </DialogTitle>
          <DialogDescription>
            Regroupez vos étapes sous une bannière thématique personnalisée sur
            le parcours joueur.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <SectorFormInner
            key={initialValues ? initialValues.title : "new"}
            initialValues={initialValues}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
