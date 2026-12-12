"use client";

import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Underline,
} from "lucide-react";
import {
  TEXT_ALIGNS,
  type CanvasBlock,
  type VariableScope,
} from "@/lib/document-builder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  NumberInput,
  OptionalColorField,
  VariableInsertPopover,
} from "./inspector-fields-common";

type TextOrHeadingBlock = Extract<CanvasBlock, { type: "heading" | "text" }>;

export function BlockTextFields({
  block,
  disabled,
  allowedScopes,
  onUpdate,
}: {
  block: TextOrHeadingBlock;
  disabled: boolean;
  allowedScopes: readonly VariableScope[];
  onUpdate: (patch: Partial<CanvasBlock>) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="block-content" className="text-xs">
          Contenu
        </Label>
        <VariableInsertPopover
          allowedScopes={allowedScopes}
          disabled={disabled}
          onInsert={(token) =>
            onUpdate({ content: `${block.content}${token}` })
          }
        />
      </div>
      <Textarea
        id="block-content"
        rows={block.type === "heading" ? 2 : 4}
        disabled={disabled}
        value={block.content}
        onChange={(event) => onUpdate({ content: event.target.value })}
        className="text-xs"
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          id="block-font-size"
          label="Taille (pt)"
          value={block.fontSize}
          min={block.type === "heading" ? 8 : 6}
          max={block.type === "heading" ? 48 : 36}
          step={0.5}
          disabled={disabled}
          onCommit={(fontSize) => onUpdate({ fontSize })}
        />
        {block.type === "text" ? (
          <NumberInput
            id="block-line-height"
            label="Interligne"
            value={block.lineHeight}
            min={1}
            max={2.5}
            step={0.05}
            disabled={disabled}
            onCommit={(lineHeight) => onUpdate({ lineHeight })}
          />
        ) : (
          <NumberInput
            id="block-padding"
            label="Marge int. (mm)"
            value={block.padding}
            min={0}
            max={20}
            step={0.5}
            disabled={disabled}
            onCommit={(padding) => onUpdate({ padding })}
          />
        )}
      </div>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon"
          className="size-7"
          disabled={disabled}
          variant={block.fontWeight === "bold" ? "secondary" : "outline"}
          onClick={() =>
            onUpdate({
              fontWeight: block.fontWeight === "bold" ? "normal" : "bold",
            })
          }
          aria-label="Gras"
        >
          <Bold className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          className="size-7"
          disabled={disabled}
          variant={block.italic ? "secondary" : "outline"}
          onClick={() => onUpdate({ italic: !block.italic })}
          aria-label="Italique"
        >
          <Italic className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          className="size-7"
          disabled={disabled}
          variant={block.underline ? "secondary" : "outline"}
          onClick={() => onUpdate({ underline: !block.underline })}
          aria-label="Souligné"
        >
          <Underline className="size-3.5" />
        </Button>
        <Separator orientation="vertical" className="mx-1 h-5" />
        {TEXT_ALIGNS.map((align) => {
          const Icon =
            align === "left"
              ? AlignLeft
              : align === "center"
                ? AlignCenter
                : AlignRight;
          return (
            <Button
              key={align}
              type="button"
              size="icon"
              className="size-7"
              disabled={disabled}
              variant={block.align === align ? "secondary" : "outline"}
              onClick={() => onUpdate({ align })}
              aria-label={`Aligner ${align}`}
            >
              <Icon className="size-3.5" />
            </Button>
          );
        })}
      </div>
      <OptionalColorField
        id="block-text-color"
        label="Couleur texte"
        value={block.color}
        fallback="#111827"
        disabled={disabled}
        onChange={(color) => onUpdate({ color })}
      />
      <OptionalColorField
        id="block-bg-color"
        label="Couleur fond"
        value={block.backgroundColor}
        fallback="#ffffff"
        disabled={disabled}
        onChange={(backgroundColor) => onUpdate({ backgroundColor })}
      />
      <OptionalColorField
        id="block-border-color"
        label="Couleur bordure"
        value={block.borderColor}
        fallback="#64748b"
        disabled={disabled}
        onChange={(borderColor) => onUpdate({ borderColor })}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          id="block-border-width"
          label="Bordure (mm)"
          value={block.borderWidth}
          min={0}
          max={5}
          step={0.1}
          disabled={disabled}
          onCommit={(borderWidth) => onUpdate({ borderWidth })}
        />
        {block.type === "text" ? (
          <NumberInput
            id="block-text-padding"
            label="Marge int. (mm)"
            value={block.padding}
            min={0}
            max={20}
            step={0.5}
            disabled={disabled}
            onCommit={(padding) => onUpdate({ padding })}
          />
        ) : null}
      </div>
    </div>
  );
}
