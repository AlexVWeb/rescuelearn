"use client";

import React from "react";
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Lock,
  Trash2,
} from "lucide-react";
import {
  clampRectToBounds,
  roundMm,
  type CanvasBlock,
  type DimensionsMm,
  type RectMm,
  type VariableScope,
} from "@/lib/document-builder";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { BlockTypeFields, NumberInput } from "./block-type-fields";
import type { ZOrderDirection } from "./use-builder-state";

export interface BlockInspectorProps {
  block: CanvasBlock;
  zoneBounds: DimensionsMm;
  readOnly?: boolean;
  showPageTarget?: boolean;
  allowedScopes: readonly VariableScope[];
  onUpdate: (patch: Partial<CanvasBlock>) => void;
  onResize: (rect: RectMm) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onReorderZ: (direction: ZOrderDirection) => void;
}

export function BlockInspector({
  block,
  zoneBounds,
  readOnly = false,
  showPageTarget = false,
  allowedScopes,
  onUpdate,
  onResize,
  onDelete,
  onDuplicate,
  onReorderZ,
}: BlockInspectorProps) {
  const isLocked = block.locked === true;
  const disabled = isLocked || readOnly;

  const commitGeometry = (patch: Partial<RectMm>) => {
    const clamped = clampRectToBounds(
      {
        x: patch.x ?? block.x,
        y: patch.y ?? block.y,
        width: patch.width ?? block.width,
        height: patch.height ?? block.height,
      },
      zoneBounds,
      0.5
    );
    onResize(clamped);
  };

  return (
    <aside
      data-testid="block-inspector"
      className="bg-card flex flex-col gap-3 rounded-lg border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold capitalize">
          Bloc : {block.type}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            disabled={readOnly}
            onClick={onDuplicate}
            aria-label="Dupliquer le bloc"
            title="Dupliquer"
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-destructive hover:text-destructive size-7"
            disabled={disabled}
            onClick={onDelete}
            aria-label="Supprimer le bloc"
            title="Supprimer"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {isLocked ? (
        <Alert data-testid="locked-block-notice" className="py-2">
          <Lock className="size-4" />
          <AlertDescription className="text-xs">
            Ce bloc est verrouillé et ne peut pas être modifié ou supprimé.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="block-visible" className="text-xs">
          Visible sur le PDF
        </Label>
        <Switch
          id="block-visible"
          checked={block.visible}
          disabled={disabled}
          onCheckedChange={(visible) => onUpdate({ visible })}
        />
      </div>

      <Separator />

      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          id="block-x"
          label="X (mm)"
          value={block.x}
          min={0}
          max={zoneBounds.widthMm}
          disabled={disabled}
          onCommit={(x) => commitGeometry({ x })}
        />
        <NumberInput
          id="block-y"
          label="Y (mm)"
          value={block.y}
          min={0}
          max={zoneBounds.heightMm}
          disabled={disabled}
          onCommit={(y) => commitGeometry({ y })}
        />
        <NumberInput
          id="block-width"
          label="Largeur (mm)"
          value={block.width}
          min={1}
          max={zoneBounds.widthMm}
          disabled={disabled}
          onCommit={(width) => commitGeometry({ width })}
        />
        <NumberInput
          id="block-height"
          label="Hauteur (mm)"
          value={block.height}
          min={0.5}
          max={zoneBounds.heightMm}
          disabled={disabled}
          onCommit={(height) => commitGeometry({ height })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-[11px]">
          Alignement dans la zone &amp; Ordre Z
        </span>
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Aligner à gauche"
            onClick={() => commitGeometry({ x: 0 })}
          >
            <AlignHorizontalJustifyStart className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Centrer horizontalement"
            onClick={() =>
              commitGeometry({
                x: roundMm((zoneBounds.widthMm - block.width) / 2),
              })
            }
          >
            <AlignHorizontalJustifyCenter className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Aligner à droite"
            onClick={() =>
              commitGeometry({ x: roundMm(zoneBounds.widthMm - block.width) })
            }
          >
            <AlignHorizontalJustifyEnd className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Aligner en haut"
            onClick={() => commitGeometry({ y: 0 })}
          >
            <AlignVerticalJustifyStart className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Centrer verticalement"
            onClick={() =>
              commitGeometry({
                y: roundMm((zoneBounds.heightMm - block.height) / 2),
              })
            }
          >
            <AlignVerticalJustifyCenter className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Aligner en bas"
            onClick={() =>
              commitGeometry({ y: roundMm(zoneBounds.heightMm - block.height) })
            }
          >
            <AlignVerticalJustifyEnd className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Premier plan"
            onClick={() => onReorderZ("front")}
          >
            <ArrowUpToLine className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Avancer"
            onClick={() => onReorderZ("forward")}
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Reculer"
            onClick={() => onReorderZ("backward")}
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={disabled}
            title="Arrière-plan"
            onClick={() => onReorderZ("back")}
          >
            <ArrowDownToLine className="size-3.5" />
          </Button>
        </div>
      </div>

      <Separator />

      <BlockTypeFields
        block={block}
        disabled={disabled}
        showPageTarget={showPageTarget}
        allowedScopes={allowedScopes}
        onUpdate={onUpdate}
      />
    </aside>
  );
}
