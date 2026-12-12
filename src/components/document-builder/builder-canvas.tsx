"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import {
  computeSnapPosition,
  getPageDimensions,
  mmToPx,
  pxToMm,
  roundMm,
  type CanvasBlock,
  type DimensionsMm,
  type RectMm,
  type TemplateVariableValues,
} from "@/lib/document-builder";
import {
  DroppableZone,
  computeResizedRect,
  type PointerInteraction,
} from "./canvas-zone";
import {
  FONT_FAMILY_CSS,
  type BuilderAsset,
  type BuilderDraft,
  type BuilderSelection,
  type BuilderZoneKey,
  type DocumentBuilderMode,
  type ResizeHandleDirection,
} from "./types";

export interface BuilderCanvasProps {
  mode: DocumentBuilderMode;
  draft: BuilderDraft;
  zoom: number;
  snapToGrid: boolean;
  snapToGuides: boolean;
  previewSamples: boolean;
  variableValues: TemplateVariableValues;
  logoBase64?: string | null;
  assets: BuilderAsset[];
  selection: BuilderSelection | null;
  bodyPreviewLabel?: string;
  backgroundPreviewUrl?: string | null;
  isLoadingBackground?: boolean;
  onSelectBlock: (selection: BuilderSelection) => void;
  onClearSelection: () => void;
  onMoveBlock: (
    zone: BuilderZoneKey,
    blockId: string,
    x: number,
    y: number
  ) => void;
  onResizeBlock: (zone: BuilderZoneKey, blockId: string, rect: RectMm) => void;
  onDisableInheritance?: (field: "inheritHeader" | "inheritFooter") => void;
}

export function BuilderCanvas({
  mode,
  draft,
  zoom,
  snapToGrid,
  snapToGuides,
  previewSamples,
  variableValues,
  logoBase64,
  assets,
  selection,
  bodyPreviewLabel = "Corps réglementaire du document (verrouillé en V1)",
  backgroundPreviewUrl,
  isLoadingBackground = false,
  onSelectBlock,
  onClearSelection,
  onMoveBlock,
  onResizeBlock,
  onDisableInheritance,
}: BuilderCanvasProps) {
  const [interaction, setInteraction] = useState<PointerInteraction | null>(
    null
  );

  const assetsMap = useMemo(() => {
    const map: Record<string, BuilderAsset> = {};
    for (const asset of assets) {
      map[asset.id] = asset;
    }
    return map;
  }, [assets]);

  const pageDims: DimensionsMm = getPageDimensions(draft.orientation);

  const pageWidthPx = mmToPx(pageDims.widthMm, zoom);
  const pageHeightPx = mmToPx(pageDims.heightMm, zoom);

  const getZoneDims = (zone: BuilderZoneKey): DimensionsMm => {
    if (draft.kind === "full-page" || zone === "overlay") return pageDims;
    const h = zone === "header" ? draft.header.heightMm : draft.footer.heightMm;
    return { widthMm: pageDims.widthMm, heightMm: Math.max(0.5, h) };
  };

  const handleStartDrag = (
    event: React.PointerEvent,
    zone: BuilderZoneKey,
    block: CanvasBlock,
    allBlocks: CanvasBlock[]
  ) => {
    if (event.button !== 0) return;
    setInteraction({
      kind: "move",
      zone,
      block,
      startClientX: event.clientX,
      startClientY: event.clientY,
      currentX: block.x,
      currentY: block.y,
      bounds: getZoneDims(zone),
      otherRects: allBlocks
        .filter((b) => b.id !== block.id)
        .map((b) => ({ x: b.x, y: b.y, width: b.width, height: b.height })),
      guides: [],
    });
  };

  const handleStartResize =
    (event: React.PointerEvent, zone: BuilderZoneKey, block: CanvasBlock) =>
    (direction: ResizeHandleDirection) => {
      if (event.button !== 0) return;
      setInteraction({
        kind: "resize",
        zone,
        block,
        direction,
        startClientX: event.clientX,
        startClientY: event.clientY,
        currentRect: {
          x: block.x,
          y: block.y,
          width: block.width,
          height: block.height,
        },
        bounds: getZoneDims(zone),
      });
    };

  useEffect(() => {
    if (!interaction) return;

    const handlePointerMove = (event: PointerEvent) => {
      const dxMm = pxToMm(event.clientX - interaction.startClientX, zoom);
      const dyMm = pxToMm(event.clientY - interaction.startClientY, zoom);

      if (interaction.kind === "move") {
        const snapped = computeSnapPosition(
          {
            x: roundMm(interaction.block.x + dxMm),
            y: roundMm(interaction.block.y + dyMm),
            width: interaction.block.width,
            height: interaction.block.height,
          },
          interaction.otherRects,
          interaction.bounds,
          { gridMm: 1, thresholdMm: 2, snapToGrid, snapToGuides }
        );
        setInteraction((prev) =>
          prev?.kind === "move"
            ? {
                ...prev,
                currentX: snapped.x,
                currentY: snapped.y,
                guides: snapped.guides,
              }
            : prev
        );
      } else {
        const nextRect = computeResizedRect(
          {
            x: interaction.block.x,
            y: interaction.block.y,
            width: interaction.block.width,
            height: interaction.block.height,
          },
          interaction.direction,
          dxMm,
          dyMm,
          interaction.bounds,
          snapToGrid
        );
        setInteraction((prev) =>
          prev?.kind === "resize" ? { ...prev, currentRect: nextRect } : prev
        );
      }
    };

    const handlePointerUp = () => {
      if (interaction.kind === "move") {
        if (
          interaction.currentX !== interaction.block.x ||
          interaction.currentY !== interaction.block.y
        ) {
          onMoveBlock(
            interaction.zone,
            interaction.block.id,
            interaction.currentX,
            interaction.currentY
          );
        }
      } else {
        const { x, y, width, height } = interaction.currentRect;
        if (
          x !== interaction.block.x ||
          y !== interaction.block.y ||
          width !== interaction.block.width ||
          height !== interaction.block.height
        ) {
          onResizeBlock(interaction.zone, interaction.block.id, {
            x,
            y,
            width,
            height,
          });
        }
      }
      setInteraction(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [interaction, onMoveBlock, onResizeBlock, snapToGrid, snapToGuides, zoom]);

  const sharedZoneProps = {
    widthMm: pageDims.widthMm,
    showGrid: snapToGrid,
    showGuides: snapToGuides,
    theme: draft.theme,
    zoom,
    selection,
    previewSamples,
    variableValues,
    logoBase64,
    assetsMap,
    interaction,
    onSelectBlock,
    onStartDrag: handleStartDrag,
    onStartResize: handleStartResize,
  };

  return (
    <div
      data-testid="builder-canvas-viewport"
      onClick={onClearSelection}
      className="bg-muted/40 flex min-h-[540px] flex-1 items-start justify-center overflow-auto rounded-lg border p-6"
    >
      <div
        data-testid="builder-a4-paper"
        className="relative flex shrink-0 flex-col bg-white shadow-md ring-1 ring-slate-200"
        style={{
          width: `${pageWidthPx}px`,
          height: `${pageHeightPx}px`,
          fontFamily: FONT_FAMILY_CSS[draft.theme.fontFamily],
        }}
      >
        {mode === "chrome" && draft.kind !== "full-page" ? (
          <>
            {draft.kind === "chrome-override" && backgroundPreviewUrl ? (
              // eslint-disable-next-line nextjs/no-img-element
              <img
                src={backgroundPreviewUrl}
                alt="Fond réglementaire verrouillé"
                data-testid="regulatory-background-image"
                draggable={false}
                className="pointer-events-none absolute inset-0 z-0 size-full object-fill opacity-55 grayscale-[25%] select-none"
              />
            ) : null}

            <DroppableZone
              {...sharedZoneProps}
              zone="header"
              label={`En-tête (${draft.header.heightMm} mm)`}
              heightPx={mmToPx(draft.header.heightMm, zoom)}
              className="z-10 bg-white/85"
              blocks={draft.header.blocks}
              readOnly={draft.kind === "chrome-override" && draft.inheritHeader}
              readOnlyMessage="En-tête hérité de la charte partagée"
              onUnlockZone={
                draft.kind === "chrome-override" &&
                draft.inheritHeader &&
                onDisableInheritance
                  ? () => onDisableInheritance("inheritHeader")
                  : undefined
              }
            />

            {draft.kind === "chrome-override" ? (
              <div className="relative z-10 flex flex-1 flex-col">
                <div className="pointer-events-none absolute top-1.5 right-2 z-20 flex items-center gap-1 rounded-full border border-slate-300/80 bg-white/90 px-2 py-0.5 text-[10px] font-medium text-slate-600 shadow-xs select-none">
                  {isLoadingBackground ? (
                    <>
                      <Loader2 className="size-3 animate-spin" />
                      <span>Rendu du fond…</span>
                    </>
                  ) : (
                    <>
                      <Lock className="size-3" />
                      <span>Fond réglementaire verrouillé</span>
                    </>
                  )}
                </div>
                <DroppableZone
                  {...sharedZoneProps}
                  zone="overlay"
                  label="Calque libre (au-dessus du fond)"
                  heightPx={mmToPx(
                    Math.max(
                      10,
                      pageDims.heightMm -
                        draft.header.heightMm -
                        draft.footer.heightMm
                    ),
                    zoom
                  )}
                  offsetYmm={draft.header.heightMm}
                  className={
                    backgroundPreviewUrl
                      ? "flex-1 bg-transparent"
                      : "flex-1 bg-slate-50/60"
                  }
                  blocks={draft.overlay}
                  readOnly={false}
                />
              </div>
            ) : (
              <div
                data-testid="locked-business-body"
                className="pointer-events-none relative flex flex-1 flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(45deg,#f8fafc,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)] px-6 text-center select-none"
              >
                <div className="flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-xs">
                  <Lock className="size-3.5" />
                  <span>{bodyPreviewLabel}</span>
                </div>
                <p className="max-w-sm text-[11px] text-slate-500">
                  Les tableaux et champs métier de ce document sont gérés
                  automatiquement et restent protégés.
                </p>
              </div>
            )}

            <DroppableZone
              {...sharedZoneProps}
              zone="footer"
              label={`Pied de page (${draft.footer.heightMm} mm)`}
              heightPx={mmToPx(draft.footer.heightMm, zoom)}
              className="z-10 bg-white/85"
              blocks={draft.footer.blocks}
              readOnly={draft.kind === "chrome-override" && draft.inheritFooter}
              readOnlyMessage="Pied de page hérité de la charte partagée"
              onUnlockZone={
                draft.kind === "chrome-override" &&
                draft.inheritFooter &&
                onDisableInheritance
                  ? () => onDisableInheritance("inheritFooter")
                  : undefined
              }
            />
          </>
        ) : draft.kind === "full-page" ? (
          <DroppableZone
            {...sharedZoneProps}
            zone="page"
            label={`Page complète (${pageDims.widthMm} × ${pageDims.heightMm} mm)`}
            heightPx={pageHeightPx}
            blocks={draft.blocks}
            readOnly={false}
          />
        ) : null}
      </div>
    </div>
  );
}
