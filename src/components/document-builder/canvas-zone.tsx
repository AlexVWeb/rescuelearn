"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  clampRectToBounds,
  mmToPx,
  snapToGrid as snapValueToGrid,
  type CanvasBlock,
  type DimensionsMm,
  type DocumentTheme,
  type RectMm,
  type SnapGuide,
  type TemplateVariableValues,
} from "@/lib/document-builder";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CanvasBlockItem } from "./canvas-block-item";
import type {
  BuilderAsset,
  BuilderSelection,
  BuilderZoneKey,
  ResizeHandleDirection,
} from "./types";

export interface DragInteraction {
  kind: "move";
  zone: BuilderZoneKey;
  block: CanvasBlock;
  startClientX: number;
  startClientY: number;
  currentX: number;
  currentY: number;
  bounds: DimensionsMm;
  otherRects: RectMm[];
  guides: SnapGuide[];
}

export interface ResizeInteraction {
  kind: "resize";
  zone: BuilderZoneKey;
  block: CanvasBlock;
  direction: ResizeHandleDirection;
  startClientX: number;
  startClientY: number;
  currentRect: RectMm;
  bounds: DimensionsMm;
}

export type PointerInteraction = DragInteraction | ResizeInteraction;

export function computeResizedRect(
  start: RectMm,
  direction: ResizeHandleDirection,
  dxMm: number,
  dyMm: number,
  bounds: DimensionsMm,
  useGrid: boolean
): RectMm {
  let x = start.x;
  let y = start.y;
  let width = start.width;
  let height = start.height;

  if (direction.includes("e")) width = start.width + dxMm;
  if (direction.includes("s")) height = start.height + dyMm;
  if (direction.includes("w")) {
    const maxRight = start.x + start.width;
    const nextX = Math.max(0, Math.min(start.x + dxMm, maxRight - 1));
    width = maxRight - nextX;
    x = nextX;
  }
  if (direction.includes("n")) {
    const maxBottom = start.y + start.height;
    const nextY = Math.max(0, Math.min(start.y + dyMm, maxBottom - 0.5));
    height = maxBottom - nextY;
    y = nextY;
  }

  if (useGrid) {
    x = snapValueToGrid(x, 1);
    y = snapValueToGrid(y, 1);
    width = snapValueToGrid(width, 1);
    height = snapValueToGrid(height, 1);
  }

  return clampRectToBounds({ x, y, width, height }, bounds, 0.5);
}

export interface DroppableZoneProps {
  zone: BuilderZoneKey;
  label: string;
  heightPx: number;
  widthMm: number;
  /** Décalage vertical (mm) par rapport au haut de la page (utilisé par le calque overlay). */
  offsetYmm?: number;
  className?: string;
  showGrid: boolean;
  showGuides: boolean;
  blocks: CanvasBlock[];
  theme: DocumentTheme;
  zoom: number;
  readOnly: boolean;
  readOnlyMessage?: string;
  onUnlockZone?: () => void;
  selection: BuilderSelection | null;
  previewSamples: boolean;
  variableValues: TemplateVariableValues;
  logoBase64?: string | null;
  assetsMap: Record<string, BuilderAsset>;
  interaction: PointerInteraction | null;
  onSelectBlock: (selection: BuilderSelection) => void;
  onStartDrag: (
    event: React.PointerEvent,
    zone: BuilderZoneKey,
    block: CanvasBlock,
    allBlocks: CanvasBlock[]
  ) => void;
  onStartResize: (
    event: React.PointerEvent,
    zone: BuilderZoneKey,
    block: CanvasBlock
  ) => (direction: ResizeHandleDirection) => void;
}

export function DroppableZone({
  zone,
  label,
  heightPx,
  widthMm,
  offsetYmm = 0,
  className,
  showGrid,
  showGuides,
  blocks,
  theme,
  zoom,
  readOnly,
  readOnlyMessage,
  onUnlockZone,
  selection,
  previewSamples,
  variableValues,
  logoBase64,
  assetsMap,
  interaction,
  onSelectBlock,
  onStartDrag,
  onStartResize,
}: DroppableZoneProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `zone:${zone}`,
    disabled: readOnly,
  });

  const activeGuides =
    interaction?.kind === "move" && interaction.zone === zone
      ? interaction.guides
      : [];

  const minorGridPx = mmToPx(5, zoom);
  const majorGridPx = mmToPx(10, zoom);
  const marginMm = zone === "page" ? 20 : 12;
  const marginPx = mmToPx(marginMm, zoom);
  const centerPx = mmToPx(widthMm / 2, zoom);

  return (
    <div
      ref={setNodeRef}
      data-testid={`canvas-zone-${zone}`}
      data-readonly={readOnly ? "true" : "false"}
      className={cn(
        "relative w-full overflow-hidden border-b border-dashed border-slate-300 transition-colors",
        zone === "footer" && "border-t border-b-0",
        (zone === "page" || zone === "overlay") && "border-b-0",
        zone === "overlay" && "overflow-visible",
        isOver &&
          !readOnly &&
          "bg-blue-50/40 ring-2 ring-blue-500/40 ring-inset",
        className
      )}
      style={{ height: `${heightPx}px` }}
    >
      {showGrid && !readOnly ? (
        <div
          data-testid={`canvas-grid-${zone}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage: [
              "linear-gradient(to right, rgba(100, 116, 139, 0.24) 1px, transparent 1px)",
              "linear-gradient(to bottom, rgba(100, 116, 139, 0.24) 1px, transparent 1px)",
              "linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
              "linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
            ].join(", "),
            backgroundSize: [
              `${majorGridPx}px ${majorGridPx}px`,
              `${majorGridPx}px ${majorGridPx}px`,
              `${minorGridPx}px ${minorGridPx}px`,
              `${minorGridPx}px ${minorGridPx}px`,
            ].join(", "),
          }}
        />
      ) : null}

      {showGuides && !readOnly ? (
        <div
          data-testid={`canvas-guides-${zone}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1]"
        >
          <div
            className="absolute top-0 bottom-0 border-l border-dashed border-sky-500/45"
            style={{ left: `${centerPx}px` }}
          />
          <div
            className="absolute top-0 bottom-0 border-l border-dashed border-sky-400/35"
            style={{ left: `${marginPx}px` }}
          />
          <div
            className="absolute top-0 bottom-0 border-l border-dashed border-sky-400/35"
            style={{ right: `${marginPx}px` }}
          />
        </div>
      ) : null}

      <span className="pointer-events-none absolute top-1 left-1.5 z-10 rounded bg-slate-100/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
        {label}
      </span>

      {blocks.map((block) => {
        const isMoving =
          interaction?.kind === "move" &&
          interaction.zone === zone &&
          interaction.block.id === block.id;
        const isResizing =
          interaction?.kind === "resize" &&
          interaction.zone === zone &&
          interaction.block.id === block.id;

        const effectiveBlock: CanvasBlock = isMoving
          ? { ...block, x: interaction.currentX, y: interaction.currentY }
          : isResizing
            ? { ...block, ...interaction.currentRect }
            : block;

        return (
          <CanvasBlockItem
            key={block.id}
            block={effectiveBlock}
            theme={theme}
            zoom={zoom}
            readOnly={readOnly}
            offsetYmm={offsetYmm}
            isSelected={
              selection?.zone === zone && selection.blockId === block.id
            }
            previewSamples={previewSamples}
            variableValues={variableValues}
            logoBase64={logoBase64}
            assetsMap={assetsMap}
            onSelect={(blockId) => onSelectBlock({ zone, blockId })}
            onStartDrag={(ev, blk) => onStartDrag(ev, zone, blk, blocks)}
            onStartResize={(ev, blk, dir) => onStartResize(ev, zone, blk)(dir)}
          />
        );
      })}

      {activeGuides.map((guide, index) => (
        <div
          key={`${guide.axis}-${guide.positionMm}-${index}`}
          className="pointer-events-none absolute z-40 bg-blue-500"
          style={
            guide.axis === "x"
              ? {
                  left: `${mmToPx(guide.positionMm, zoom)}px`,
                  top: 0,
                  bottom: 0,
                  width: "1px",
                }
              : {
                  top: `${mmToPx(guide.positionMm - offsetYmm, zoom)}px`,
                  left: 0,
                  right: 0,
                  height: "1px",
                }
          }
        />
      ))}

      {readOnly ? (
        <div
          data-testid={`zone-readonly-overlay-${zone}`}
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-slate-900/5 px-4 text-center backdrop-blur-[0.5px]"
        >
          <p className="rounded bg-white/90 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs">
            {readOnlyMessage ?? "Zone héritée de la charte partagée"}
          </p>
          {onUnlockZone ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 text-xs"
              onClick={(event) => {
                event.stopPropagation();
                onUnlockZone();
              }}
            >
              Personnaliser cette zone
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
