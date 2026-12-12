"use client";

import React from "react";
import {
  Eye,
  FileDown,
  Grid3X3,
  Magnet,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

export type ZoomLevel = 0.5 | 0.75 | 1 | 1.25;
export type PreviewMode = "variables" | "sample";

const ZOOM_OPTIONS: readonly { value: ZoomLevel; label: string }[] = [
  { value: 0.5, label: "50%" },
  { value: 0.75, label: "75%" },
  { value: 1, label: "100%" },
  { value: 1.25, label: "125%" },
];

export interface BuilderToolbarProps {
  zoom: ZoomLevel;
  onZoomChange: (zoom: ZoomLevel) => void;
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
  snapToGuides: boolean;
  onToggleSnapToGuides: () => void;
  previewMode: PreviewMode;
  onPreviewModeChange: (mode: PreviewMode) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isDirty: boolean;
  isSaving?: boolean;
  hasValidationBlocker?: boolean;
  warningCount?: number;
  onSave: () => void;
  onReset?: () => void;
  onPreviewPdf?: () => void;
}

export function BuilderToolbar({
  zoom,
  onZoomChange,
  snapToGrid,
  onToggleSnapToGrid,
  snapToGuides,
  onToggleSnapToGuides,
  previewMode,
  onPreviewModeChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isDirty,
  isSaving = false,
  hasValidationBlocker = false,
  warningCount = 0,
  onSave,
  onReset,
  onPreviewPdf,
}: BuilderToolbarProps) {
  return (
    <div
      data-testid="builder-toolbar"
      className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Annuler"
          title="Annuler (Ctrl+Z)"
        >
          <Undo2 className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Rétablir"
          title="Rétablir (Ctrl+Shift+Z)"
        >
          <Redo2 className="size-4" />
        </Button>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <Select
          value={String(zoom)}
          onValueChange={(val) => onZoomChange(Number(val) as ZoomLevel)}
        >
          <SelectTrigger size="sm" className="w-24" aria-label="Niveau de zoom">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ZOOM_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={String(opt.value)}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggleSnapToGrid}
          aria-pressed={snapToGrid}
          className={cn(
            snapToGrid
              ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 border"
              : "text-muted-foreground"
          )}
          title="Afficher la grille millimétrée et activer l'aimantation (1 mm)"
        >
          <Grid3X3 className="size-4" />
          <span className="hidden sm:inline">Grille</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onToggleSnapToGuides}
          aria-pressed={snapToGuides}
          className={cn(
            snapToGuides
              ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 border"
              : "text-muted-foreground"
          )}
          title="Afficher les repères (centre, marges) et l'alignement magnétique entre blocs"
        >
          <Magnet className="size-4" />
          <span className="hidden sm:inline">Repères</span>
        </Button>

        <Button
          type="button"
          variant={previewMode === "sample" ? "secondary" : "ghost"}
          size="sm"
          onClick={() =>
            onPreviewModeChange(
              previewMode === "sample" ? "variables" : "sample"
            )
          }
          aria-pressed={previewMode === "sample"}
          title="Basculer entre les jetons {{variable}} et un exemple concret"
        >
          <Eye className="size-4" />
          <span className="hidden md:inline">
            {previewMode === "sample" ? "Données exemple" : "Variables"}
          </span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!hasValidationBlocker && warningCount > 0 ? (
          <Badge variant="outline" data-testid="contract-toolbar-warning">
            {warningCount} élément{warningCount > 1 ? "s" : ""} recommandé
            {warningCount > 1 ? "s" : ""} manquant{warningCount > 1 ? "s" : ""}
          </Badge>
        ) : null}

        {isDirty ? (
          <Badge variant="warning" data-testid="unsaved-badge">
            Modifications non enregistrées
          </Badge>
        ) : null}

        {onPreviewPdf ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPreviewPdf}
          >
            <FileDown className="size-4" />
            Aperçu PDF
          </Button>
        ) : null}

        {onReset ? (
          <Button type="button" variant="outline" size="sm" onClick={onReset}>
            <RotateCcw className="size-4" />
            Réinitialiser
          </Button>
        ) : null}

        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={!isDirty || isSaving || hasValidationBlocker}
        >
          <Save className="size-4" />
          {isSaving ? "Enregistrement..." : "Enregistrer"}
        </Button>
      </div>
    </div>
  );
}
