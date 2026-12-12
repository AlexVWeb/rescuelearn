"use client";

import React from "react";
import {
  SIGNATURE_ROLES,
  SIGNATURE_ROLE_LABELS,
  type CanvasBlock,
  type SignatureRole,
  type VariableScope,
} from "@/lib/document-builder";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  NumberInput,
  OptionalColorField,
  VariableInsertPopover,
} from "./inspector-fields-common";

type SignatureBlock = Extract<CanvasBlock, { type: "signature" }>;

export function BlockSignatureFields({
  block,
  disabled,
  allowedScopes,
  onUpdate,
}: {
  block: SignatureBlock;
  disabled: boolean;
  allowedScopes: readonly VariableScope[];
  onUpdate: (patch: Partial<CanvasBlock>) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-1">
        <Label htmlFor="sig-role" className="text-xs">
          Rôle métier
        </Label>
        <Select
          value={block.role ?? "formateur"}
          disabled={disabled}
          onValueChange={(val) => onUpdate({ role: val as SignatureRole })}
        >
          <SelectTrigger id="sig-role" size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SIGNATURE_ROLES.map((role) => (
              <SelectItem key={role} value={role}>
                {SIGNATURE_ROLE_LABELS[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="sig-label" className="text-xs">
            Libellé
          </Label>
          <VariableInsertPopover
            allowedScopes={allowedScopes}
            disabled={disabled}
            onInsert={(token) =>
              onUpdate({
                label: `${block.label}${token}`.slice(0, 200),
              })
            }
          />
        </div>
        <Textarea
          id="sig-label"
          rows={2}
          disabled={disabled}
          value={block.label}
          maxLength={200}
          onChange={(event) => onUpdate({ label: event.target.value })}
          className="text-xs"
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="sig-meta" className="text-xs">
          Afficher métadonnées
        </Label>
        <Switch
          id="sig-meta"
          checked={block.showMetadata}
          disabled={disabled}
          onCheckedChange={(showMetadata) => onUpdate({ showMetadata })}
        />
      </div>
      <NumberInput
        id="sig-font-size"
        label="Taille texte (pt)"
        value={block.fontSize}
        min={7}
        max={16}
        step={0.5}
        disabled={disabled}
        onCommit={(fontSize) => onUpdate({ fontSize })}
      />
      <OptionalColorField
        id="sig-color"
        label="Couleur du texte"
        value={block.color}
        fallback="#111827"
        disabled={disabled}
        onChange={(color) => onUpdate({ color })}
      />
      <OptionalColorField
        id="sig-bg-color"
        label="Fond opaque (masquer le dessous)"
        value={block.backgroundColor}
        fallback="#ffffff"
        disabled={disabled}
        onChange={(backgroundColor) => onUpdate({ backgroundColor })}
      />
    </div>
  );
}
