"use client";

import React, { useState } from "react";
import {
  FONT_FAMILIES,
  HEX_COLOR_REGEX,
  MAX_ZONE_HEIGHT_MM,
  PAGE_ORIENTATIONS,
  type DocumentFontFamily,
  type DocumentTheme,
  type PageOrientation,
} from "@/lib/document-builder";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { NumberInput } from "./inspector-fields-common";
import { FONT_FAMILY_LABELS, type BuilderDraft } from "./types";
import type { InheritField } from "./use-builder-state";

function HexColorField({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (hex: string) => void;
}) {
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const displayValue = editingValue ?? value;
  const isInvalid = !HEX_COLOR_REGEX.test(displayValue);

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} sélecteur`}
          value={HEX_COLOR_REGEX.test(value) ? value : "#1d4ed8"}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="h-8 w-10 shrink-0 cursor-pointer rounded border bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <Input
          id={id}
          value={displayValue}
          disabled={disabled}
          aria-invalid={isInvalid}
          maxLength={7}
          className="h-8 font-mono text-xs"
          onFocus={() => setEditingValue(value)}
          onChange={(event) => {
            const next = event.target.value;
            setEditingValue(next);
            if (HEX_COLOR_REGEX.test(next)) {
              onChange(next);
            }
          }}
          onBlur={() => setEditingValue(null)}
        />
      </div>
    </div>
  );
}

export interface ThemeInspectorProps {
  draft: BuilderDraft;
  onUpdateTheme: (patch: Partial<DocumentTheme>) => void;
  onUpdateZoneHeight: (zone: "header" | "footer", heightMm: number) => void;
  onSetInheritFlag: (field: InheritField, value: boolean) => void;
  onSetOrientation: (orientation: PageOrientation) => void;
}

export function ThemeInspector({
  draft,
  onUpdateTheme,
  onUpdateZoneHeight,
  onSetInheritFlag,
  onSetOrientation,
}: ThemeInspectorProps) {
  const isOverride = draft.kind === "chrome-override";
  const themeLocked = isOverride && draft.inheritTheme;

  return (
    <aside
      data-testid="theme-inspector"
      className="bg-card flex flex-col gap-3 rounded-lg border p-3"
    >
      <div>
        <h2 className="text-sm font-semibold">Thème &amp; Mise en page</h2>
        <p className="text-muted-foreground text-xs">
          Sélectionnez un bloc sur le canvas pour le configurer.
        </p>
      </div>

      {isOverride ? (
        <>
          <Separator />
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold">
              Héritage de la charte partagée
            </h3>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="inherit-theme" className="text-xs font-normal">
                Hériter le thème
              </Label>
              <Switch
                id="inherit-theme"
                checked={draft.inheritTheme}
                onCheckedChange={(checked) =>
                  onSetInheritFlag("inheritTheme", checked)
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="inherit-header" className="text-xs font-normal">
                Hériter l&apos;en-tête
              </Label>
              <Switch
                id="inherit-header"
                checked={draft.inheritHeader}
                onCheckedChange={(checked) =>
                  onSetInheritFlag("inheritHeader", checked)
                }
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="inherit-footer" className="text-xs font-normal">
                Hériter le pied de page
              </Label>
              <Switch
                id="inherit-footer"
                checked={draft.inheritFooter}
                onCheckedChange={(checked) =>
                  onSetInheritFlag("inheritFooter", checked)
                }
              />
            </div>
          </div>
        </>
      ) : null}

      <Separator />

      <div className="flex flex-col gap-2.5">
        <h3 className="text-xs font-semibold">Charte graphique</h3>

        <HexColorField
          id="theme-primary-color"
          label="Couleur principale"
          value={draft.theme.primaryColor}
          disabled={themeLocked}
          onChange={(primaryColor) => onUpdateTheme({ primaryColor })}
        />
        <HexColorField
          id="theme-secondary-color"
          label="Couleur secondaire"
          value={draft.theme.secondaryColor}
          disabled={themeLocked}
          onChange={(secondaryColor) => onUpdateTheme({ secondaryColor })}
        />
        <HexColorField
          id="theme-text-color"
          label="Couleur du texte"
          value={draft.theme.textColor}
          disabled={themeLocked}
          onChange={(textColor) => onUpdateTheme({ textColor })}
        />

        <div className="flex flex-col gap-1">
          <Label htmlFor="theme-font-family" className="text-xs">
            Police PDF
          </Label>
          <Select
            value={draft.theme.fontFamily}
            disabled={themeLocked}
            onValueChange={(value) =>
              onUpdateTheme({ fontFamily: value as DocumentFontFamily })
            }
          >
            <SelectTrigger id="theme-font-family" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FONT_FAMILIES.map((font) => (
                <SelectItem key={font} value={font}>
                  {FONT_FAMILY_LABELS[font]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />

      {draft.kind !== "full-page" ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-semibold">Dimensions des zones (mm)</h3>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              id="header-height-mm"
              label="En-tête (mm)"
              value={draft.header.heightMm}
              min={0}
              max={MAX_ZONE_HEIGHT_MM}
              step={1}
              disabled={isOverride && draft.inheritHeader}
              labelClassName="text-xs"
              inputClassName="h-8 text-xs"
              onCommit={(val) => onUpdateZoneHeight("header", val)}
            />
            <NumberInput
              id="footer-height-mm"
              label="Pied de page (mm)"
              value={draft.footer.heightMm}
              min={0}
              max={MAX_ZONE_HEIGHT_MM}
              step={1}
              disabled={isOverride && draft.inheritFooter}
              labelClassName="text-xs"
              inputClassName="h-8 text-xs"
              onCommit={(val) => onUpdateZoneHeight("footer", val)}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="page-orientation" className="text-xs font-semibold">
            Orientation de la page
          </Label>
          <Select
            value={draft.orientation}
            onValueChange={(val) => onSetOrientation(val as PageOrientation)}
          >
            <SelectTrigger id="page-orientation" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_ORIENTATIONS.map((orient) => (
                <SelectItem key={orient} value={orient}>
                  {orient === "portrait" ? "Portrait (A4)" : "Paysage (A4)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </aside>
  );
}
