"use client";

import React from "react";
import {
  IMAGE_FITS,
  OVERLAY_PAGE_TARGETS,
  TEXT_ALIGNS,
  type CanvasBlock,
  type DocumentTextAlign,
  type ImageFit,
  type OverlayPageTarget,
  type VariableScope,
} from "@/lib/document-builder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BlockSignatureFields } from "./block-signature-fields";
import { BlockTextFields } from "./block-text-fields";
import { NumberInput, OptionalColorField } from "./inspector-fields-common";

export { NumberInput };

const PAGE_TARGET_LABELS: Record<OverlayPageTarget, string> = {
  last: "Dernière page uniquement",
  first: "Première page uniquement",
  all: "Toutes les pages",
};

function PageTargetField({
  value,
  disabled,
  onChange,
}: {
  value?: OverlayPageTarget;
  disabled: boolean;
  onChange: (pageTarget: OverlayPageTarget) => void;
}) {
  return (
    <div
      className="flex flex-col gap-1 border-t pt-2.5"
      data-testid="overlay-page-target-field"
    >
      <Label htmlFor="block-page-target" className="text-xs">
        Afficher sur (multi-pages)
      </Label>
      <Select
        value={value ?? "all"}
        disabled={disabled}
        onValueChange={(val) => onChange(val as OverlayPageTarget)}
      >
        <SelectTrigger id="block-page-target" size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OVERLAY_PAGE_TARGETS.map((target) => (
            <SelectItem key={target} value={target}>
              {PAGE_TARGET_LABELS[target]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function BlockTypeFields({
  block,
  disabled,
  showPageTarget = false,
  allowedScopes,
  onUpdate,
}: {
  block: CanvasBlock;
  disabled: boolean;
  showPageTarget?: boolean;
  allowedScopes: readonly VariableScope[];
  onUpdate: (patch: Partial<CanvasBlock>) => void;
}) {
  const pageTargetSection = showPageTarget ? (
    <PageTargetField
      value={block.pageTarget}
      disabled={disabled}
      onChange={(pageTarget) => onUpdate({ pageTarget })}
    />
  ) : null;

  if (block.type === "heading" || block.type === "text") {
    return (
      <div className="flex flex-col gap-2.5">
        <BlockTextFields
          block={block}
          disabled={disabled}
          allowedScopes={allowedScopes}
          onUpdate={onUpdate}
        />
        {pageTargetSection}
      </div>
    );
  }

  if (block.type === "logo" || block.type === "image") {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <Label htmlFor="block-image-fit" className="text-xs">
            Ajustement
          </Label>
          <Select
            value={block.fit}
            disabled={disabled}
            onValueChange={(val) => onUpdate({ fit: val as ImageFit })}
          >
            <SelectTrigger id="block-image-fit" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IMAGE_FITS.map((fit) => (
                <SelectItem key={fit} value={fit}>
                  {fit === "contain" ? "Contenir" : "Couvrir"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <NumberInput
          id="block-opacity"
          label="Opacité (0 à 1)"
          value={block.opacity}
          min={0}
          max={1}
          step={0.1}
          disabled={disabled}
          onCommit={(opacity) =>
            onUpdate({ opacity: Math.max(0, Math.min(1, opacity)) })
          }
        />
        {pageTargetSection}
      </div>
    );
  }

  if (block.type === "divider") {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <Label htmlFor="divider-orient" className="text-xs">
            Orientation
          </Label>
          <Select
            value={block.orientation}
            disabled={disabled}
            onValueChange={(val) =>
              onUpdate({ orientation: val as "horizontal" | "vertical" })
            }
          >
            <SelectTrigger id="divider-orient" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="horizontal">Horizontale</SelectItem>
              <SelectItem value="vertical">Verticale</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <NumberInput
          id="divider-thickness"
          label="Épaisseur (mm)"
          value={block.thickness}
          min={0.1}
          max={5}
          step={0.1}
          disabled={disabled}
          onCommit={(thickness) => onUpdate({ thickness })}
        />
        <OptionalColorField
          id="divider-color"
          label="Couleur"
          value={block.color}
          fallback="#64748b"
          disabled={disabled}
          onChange={(color) => onUpdate({ color })}
        />
        {pageTargetSection}
      </div>
    );
  }

  if (block.type === "box") {
    return (
      <div className="flex flex-col gap-2.5">
        <OptionalColorField
          id="box-bg-color"
          label="Fond"
          value={block.backgroundColor}
          fallback="#f8fafc"
          disabled={disabled}
          onChange={(backgroundColor) => onUpdate({ backgroundColor })}
        />
        <OptionalColorField
          id="box-border-color"
          label="Bordure"
          value={block.borderColor}
          fallback="#1d4ed8"
          disabled={disabled}
          onChange={(borderColor) => onUpdate({ borderColor })}
        />
        <div className="grid grid-cols-2 gap-2">
          <NumberInput
            id="box-border-width"
            label="Épaisseur (mm)"
            value={block.borderWidth}
            min={0}
            max={5}
            step={0.1}
            disabled={disabled}
            onCommit={(borderWidth) => onUpdate({ borderWidth })}
          />
          <NumberInput
            id="box-radius"
            label="Arrondi (mm)"
            value={block.borderRadius}
            min={0}
            max={20}
            step={0.5}
            disabled={disabled}
            onCommit={(borderRadius) => onUpdate({ borderRadius })}
          />
        </div>
        {pageTargetSection}
      </div>
    );
  }

  if (block.type === "signature") {
    return (
      <div className="flex flex-col gap-2.5">
        <BlockSignatureFields
          block={block}
          disabled={disabled}
          allowedScopes={allowedScopes}
          onUpdate={onUpdate}
        />
        {pageTargetSection}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-1">
        <Label htmlFor="page-num-format" className="text-xs">
          Format
        </Label>
        <Input
          id="page-num-format"
          disabled={disabled}
          value={block.format}
          maxLength={80}
          onChange={(event) => onUpdate({ format: event.target.value })}
          className="h-8 text-xs"
        />
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-6 px-2 font-mono text-[10px]"
            onClick={() => onUpdate({ format: `${block.format}{{page}}` })}
          >
            + {"{{page}}"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-6 px-2 font-mono text-[10px]"
            onClick={() =>
              onUpdate({ format: `${block.format}{{totalPages}}` })
            }
          >
            + {"{{totalPages}}"}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          id="page-num-size"
          label="Taille (pt)"
          value={block.fontSize}
          min={6}
          max={16}
          step={0.5}
          disabled={disabled}
          onCommit={(fontSize) => onUpdate({ fontSize })}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor="page-num-align" className="text-[11px]">
            Alignement
          </Label>
          <Select
            value={block.align}
            disabled={disabled}
            onValueChange={(val) =>
              onUpdate({ align: val as DocumentTextAlign })
            }
          >
            <SelectTrigger
              id="page-num-align"
              size="sm"
              className="h-7 w-full text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TEXT_ALIGNS.map((a) => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <OptionalColorField
        id="page-num-color"
        label="Couleur"
        value={block.color}
        fallback="#64748b"
        disabled={disabled}
        onChange={(color) => onUpdate({ color })}
      />
      {pageTargetSection}
    </div>
  );
}
