"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  Ambulance,
  Edit2,
  Map,
  Plus,
  Route,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  createProgressionSectorAction,
  deleteProgressionSectorAction,
  updateProgressionSectorAction,
  updateTreeVisualSettingsAction,
} from "@/app/actions/progression-admin-actions";
import { ProgressionIcon } from "@/components/progression/ProgressionIcon";
import {
  ROAD_STYLE_OPTIONS,
  SCENERY_OPTIONS,
  SECTOR_THEME_OPTIONS,
  VEHICLE_STYLE_OPTIONS,
  parseProgressionIcon,
  parseRoadStyle,
  parseSectorScenery,
  parseSectorTheme,
  parseVehicleStyle,
  type RoadStyle,
  type VehicleStyle,
} from "@/lib/progression/path-config";
import { cn } from "@/lib/utils";
import { SectorFormDialog, type SectorFormValues } from "./SectorFormDialog";

export interface AdminSector {
  id: string;
  title: string;
  subtitle: string | null;
  theme: string;
  icon: string;
  sceneryKind: string;
  order: number;
}

interface PathCustomizationPanelProps {
  treeId: string;
  level: string;
  roadStyle: string;
  showScenery: boolean;
  showVehicle: boolean;
  vehicleStyle: string;
  sectors: AdminSector[];
  nodeCountBySector: Record<string, number>;
  onChanged: () => Promise<void>;
}

export function PathCustomizationPanel({
  treeId,
  level,
  roadStyle,
  showScenery,
  showVehicle,
  vehicleStyle,
  sectors,
  nodeCountBySector,
  onChanged,
}: PathCustomizationPanelProps) {
  const [sectorDialogOpen, setSectorDialogOpen] = useState(false);
  const [editingSector, setEditingSector] = useState<AdminSector | null>(null);
  const [deletingSector, setDeletingSector] = useState<AdminSector | null>(
    null
  );
  const [isSavingSector, setIsSavingSector] = useState(false);
  const [isSavingVisual, setIsSavingVisual] = useState(false);

  const currentRoadStyle = parseRoadStyle(roadStyle);
  const currentVehicleStyle = parseVehicleStyle(vehicleStyle, level);

  const saveVisualSettings = async (next: {
    roadStyle: RoadStyle;
    showScenery: boolean;
    showVehicle: boolean;
    vehicleStyle: VehicleStyle;
  }) => {
    setIsSavingVisual(true);
    try {
      const res = await updateTreeVisualSettingsAction(treeId, next);
      if (res.success) {
        toast.success("Apparence du chemin enregistrée.");
        await onChanged();
      } else {
        toast.error(res.error || "Erreur lors de la sauvegarde.");
      }
    } finally {
      setIsSavingVisual(false);
    }
  };

  const handleSaveSector = async (values: SectorFormValues) => {
    setIsSavingSector(true);
    try {
      const res = editingSector
        ? await updateProgressionSectorAction(editingSector.id, values)
        : await createProgressionSectorAction({ treeId, ...values });

      if (res.success) {
        toast.success(
          editingSector ? "Secteur mis à jour." : "Secteur créé avec succès."
        );
        setSectorDialogOpen(false);
        setEditingSector(null);
        await onChanged();
      } else {
        toast.error(res.error || "Erreur lors de l'enregistrement.");
      }
    } finally {
      setIsSavingSector(false);
    }
  };

  const handleDeleteSector = async () => {
    if (!deletingSector) return;
    setIsSavingSector(true);
    try {
      const res = await deleteProgressionSectorAction(deletingSector.id);
      if (res.success) {
        toast.success("Secteur supprimé.");
        setDeletingSector(null);
        await onChanged();
      } else {
        toast.error(res.error || "Erreur lors de la suppression.");
      }
    } finally {
      setIsSavingSector(false);
    }
  };

  const themeBadgeFor = (theme: string) =>
    SECTOR_THEME_OPTIONS.find((t) => t.value === parseSectorTheme(theme))
      ?.badgeClass ?? "bg-sky-100 text-sky-800 border-sky-200";

  const sceneryLabelFor = (kind: string) =>
    SCENERY_OPTIONS.find((s) => s.value === parseSectorScenery(kind))?.label ??
    "Varié";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      {/* Section 1 : Style de route et options d'habillage */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">
              Route & habillage du parcours
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <Checkbox
                checked={showScenery}
                disabled={isSavingVisual}
                onCheckedChange={(checked) =>
                  saveVisualSettings({
                    roadStyle: currentRoadStyle,
                    showScenery: Boolean(checked),
                    showVehicle,
                    vehicleStyle: currentVehicleStyle,
                  })
                }
              />
              <span>Décors en bord de route</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <Checkbox
                checked={showVehicle}
                disabled={isSavingVisual}
                onCheckedChange={(checked) =>
                  saveVisualSettings({
                    roadStyle: currentRoadStyle,
                    showScenery,
                    showVehicle: Boolean(checked),
                    vehicleStyle: currentVehicleStyle,
                  })
                }
              />
              <span>Afficher Rescuy</span>
            </label>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ROAD_STYLE_OPTIONS.map((opt) => {
            const active = currentRoadStyle === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={isSavingVisual}
                onClick={() =>
                  saveVisualSettings({
                    roadStyle: opt.value,
                    showScenery,
                    showVehicle,
                    vehicleStyle: currentVehicleStyle,
                  })
                }
                className={cn(
                  "flex flex-col items-start rounded-xl border bg-white p-2.5 text-left transition-all",
                  active
                    ? "border-blue-600 ring-1 ring-blue-500"
                    : "border-slate-200 hover:border-slate-300"
                )}
              >
                <span className="text-xs font-bold text-slate-900">
                  {opt.label}
                </span>
                <span className="mt-0.5 text-[11px] leading-snug text-slate-500">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sélecteur de compagnon Rescuy : Bonhomme solo ou Ambulance équipe */}
        {showVehicle && (
          <div className="space-y-1.5 pt-1">
            <p className="text-xs font-semibold text-slate-600">
              Apparence de Rescuy sur ce parcours
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {VEHICLE_STYLE_OPTIONS.map((opt) => {
                const active = currentVehicleStyle === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isSavingVisual}
                    onClick={() =>
                      saveVisualSettings({
                        roadStyle: currentRoadStyle,
                        showScenery,
                        showVehicle,
                        vehicleStyle: opt.value,
                      })
                    }
                    className={cn(
                      "flex items-center gap-3 rounded-xl border bg-white p-2.5 text-left transition-all",
                      active
                        ? "border-blue-600 ring-1 ring-blue-500"
                        : "border-slate-200 hover:border-slate-300"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {opt.value === "ambulance" ? (
                        <Ambulance className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <UserRound className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-slate-900">
                        {opt.label}
                      </span>
                      <span className="block text-[11px] leading-snug text-slate-500">
                        {opt.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Section 2 : Secteurs thématiques administrables */}
      <div className="space-y-3 border-t border-slate-200/80 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Map className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Secteurs du parcours
              </h3>
              <p className="text-xs text-slate-500">
                Créez vos secteurs (ex. Alerte, Protection, Gestes d'urgences,
                Transport...) puis assignez-les aux étapes ci-dessous.
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingSector(null);
              setSectorDialogOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Nouveau secteur
          </Button>
        </div>

        {sectors.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-xs text-slate-500">
            Aucun secteur défini pour ce niveau. Ajoutez un secteur pour
            regrouper visuellement vos étapes sur le chemin joueur.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sectors.map((sector) => {
              const count = nodeCountBySector[sector.id] ?? 0;
              return (
                <div
                  key={sector.id}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-2xs",
                    themeBadgeFor(sector.theme)
                  )}
                >
                  <ProgressionIcon
                    icon={parseProgressionIcon(sector.icon)}
                    className="h-3.5 w-3.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="font-bold">{sector.title}</span>
                    <span className="ml-1.5 opacity-75">
                      ({count} étape{count > 1 ? "s" : ""} ·{" "}
                      {sceneryLabelFor(sector.sceneryKind)})
                    </span>
                  </div>
                  <div className="ml-1 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSector(sector);
                        setSectorDialogOpen(true);
                      }}
                      className="rounded p-1 hover:bg-black/10"
                      aria-label={`Modifier le secteur ${sector.title}`}
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingSector(sector)}
                      className="rounded p-1 hover:bg-red-500/15 hover:text-red-700"
                      aria-label={`Supprimer le secteur ${sector.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SectorFormDialog
        open={sectorDialogOpen}
        onOpenChange={(open) => {
          setSectorDialogOpen(open);
          if (!open) setEditingSector(null);
        }}
        initialValues={
          editingSector
            ? {
                title: editingSector.title,
                subtitle: editingSector.subtitle ?? "",
                theme: parseSectorTheme(editingSector.theme),
                icon: parseProgressionIcon(editingSector.icon) ?? "shield",
                sceneryKind: parseSectorScenery(editingSector.sceneryKind),
              }
            : null
        }
        isSubmitting={isSavingSector}
        onSubmit={handleSaveSector}
      />

      <AlertDialog
        open={Boolean(deletingSector)}
        onOpenChange={(open) => {
          if (!open) setDeletingSector(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce secteur ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le secteur « {deletingSector?.title} » sera supprimé. Les étapes
              associées seront conservées et passeront simplement sans secteur.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSector}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
