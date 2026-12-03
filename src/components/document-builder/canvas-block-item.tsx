"use client";

import React from "react";
import { EyeOff, ImageOff, Lock, PenTool } from "lucide-react";
import {
  interpolateTemplateText,
  mmToPx,
  ptToMm,
  type CanvasBlock,
  type DocumentTheme,
  type TemplateVariableValues,
} from "@/lib/document-builder";
import { cn } from "@/lib/utils";
import {
  FONT_FAMILY_CSS,
  type BuilderAsset,
  type ResizeHandleDirection,
} from "./types";

const RESIZE_HANDLES: readonly {
  dir: ResizeHandleDirection;
  className: string;
}[] = [
  { dir: "nw", className: "-top-1 -left-1 cursor-nwse-resize" },
  { dir: "n", className: "-top-1 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { dir: "ne", className: "-top-1 -right-1 cursor-nesw-resize" },
  { dir: "e", className: "top-1/2 -right-1 -translate-y-1/2 cursor-ew-resize" },
  { dir: "se", className: "-right-1 -bottom-1 cursor-nwse-resize" },
  {
    dir: "s",
    className: "-bottom-1 left-1/2 -translate-x-1/2 cursor-ns-resize",
  },
  { dir: "sw", className: "-bottom-1 -left-1 cursor-nesw-resize" },
  { dir: "w", className: "top-1/2 -left-1 -translate-y-1/2 cursor-ew-resize" },
];

export interface CanvasBlockItemProps {
  block: CanvasBlock;
  theme: DocumentTheme;
  zoom: number;
  isSelected: boolean;
  readOnly?: boolean;
  /** Décalage vertical (mm) soustrait à `block.y` lorsque la zone commence sous l'en-tête. */
  offsetYmm?: number;
  previewSamples: boolean;
  variableValues: TemplateVariableValues;
  logoBase64?: string | null;
  assetsMap: Record<string, BuilderAsset>;
  onSelect: (blockId: string) => void;
  onStartDrag: (event: React.PointerEvent, block: CanvasBlock) => void;
  onStartResize: (
    event: React.PointerEvent,
    block: CanvasBlock,
    direction: ResizeHandleDirection
  ) => void;
}

function formatPreviewPageNumber(
  format: string,
  previewSamples: boolean
): string {
  if (!previewSamples) return format;
  return format
    .replace(/\{\{\s*page\s*\}\}/g, "1")
    .replace(/\{\{\s*totalPages\s*\}\}/g, "2");
}

function BlockVisualContent({
  block,
  theme,
  zoom,
  previewSamples,
  variableValues,
  logoBase64,
  assetsMap,
}: {
  block: CanvasBlock;
  theme: DocumentTheme;
  zoom: number;
  previewSamples: boolean;
  variableValues: TemplateVariableValues;
  logoBase64?: string | null;
  assetsMap: Record<string, BuilderAsset>;
}) {
  const fontFamily = FONT_FAMILY_CSS[theme.fontFamily];

  switch (block.type) {
    case "logo": {
      if (!logoBase64) {
        return (
          <div className="bg-muted/60 text-muted-foreground flex size-full flex-col items-center justify-center gap-0.5 border border-dashed px-1 text-center text-[10px]">
            <ImageOff className="size-3.5 shrink-0" />
            <span className="truncate">Logo organisme</span>
          </div>
        );
      }
      return (
        // eslint-disable-next-line nextjs/no-img-element
        <img
          src={logoBase64}
          alt="Logo organisme"
          draggable={false}
          className="size-full select-none"
          style={{ objectFit: block.fit, opacity: block.opacity }}
        />
      );
    }

    case "image": {
      const asset = assetsMap[block.assetId];
      if (!asset?.dataUrl) {
        return (
          <div className="bg-muted/60 text-muted-foreground flex size-full flex-col items-center justify-center gap-0.5 border border-dashed px-1 text-center text-[10px]">
            <ImageOff className="size-3.5 shrink-0" />
            <span className="truncate">
              {asset ? asset.label : "Image introuvable"}
            </span>
          </div>
        );
      }
      return (
        // eslint-disable-next-line nextjs/no-img-element
        <img
          src={asset.dataUrl}
          alt={asset.label}
          draggable={false}
          className="size-full select-none"
          style={{ objectFit: block.fit, opacity: block.opacity }}
        />
      );
    }

    case "heading":
    case "text": {
      const displayContent = previewSamples
        ? interpolateTemplateText(block.content, variableValues)
        : block.content;
      const fontSizePx = mmToPx(ptToMm(block.fontSize), zoom);
      const paddingPx = mmToPx(block.padding, zoom);
      const borderWidthPx =
        block.borderWidth > 0
          ? Math.max(1, mmToPx(block.borderWidth, zoom))
          : 0;

      return (
        <div
          className="size-full overflow-hidden break-words whitespace-pre-wrap"
          style={{
            fontFamily,
            fontSize: `${fontSizePx}px`,
            fontWeight: block.fontWeight,
            fontStyle: block.italic ? "italic" : "normal",
            textDecoration: block.underline ? "underline" : "none",
            textAlign: block.align,
            lineHeight: block.type === "text" ? block.lineHeight : 1.2,
            color: block.color ?? theme.textColor,
            backgroundColor: block.backgroundColor ?? "transparent",
            borderColor:
              borderWidthPx > 0
                ? (block.borderColor ?? theme.secondaryColor)
                : undefined,
            borderWidth: borderWidthPx > 0 ? `${borderWidthPx}px` : undefined,
            borderStyle: borderWidthPx > 0 ? "solid" : undefined,
            padding: `${paddingPx}px`,
          }}
        >
          {displayContent}
        </div>
      );
    }

    case "divider": {
      const color = block.color ?? theme.secondaryColor;
      const thicknessPx = Math.max(1, mmToPx(block.thickness, zoom));
      return (
        <div className="flex size-full items-center justify-center">
          <div
            style={
              block.orientation === "horizontal"
                ? {
                    width: "100%",
                    height: `${thicknessPx}px`,
                    backgroundColor: color,
                  }
                : {
                    width: `${thicknessPx}px`,
                    height: "100%",
                    backgroundColor: color,
                  }
            }
          />
        </div>
      );
    }

    case "box": {
      const borderWidthPx =
        block.borderWidth > 0
          ? Math.max(1, mmToPx(block.borderWidth, zoom))
          : 0;
      return (
        <div
          className="size-full"
          style={{
            backgroundColor: block.backgroundColor ?? "transparent",
            borderColor:
              borderWidthPx > 0
                ? (block.borderColor ?? theme.primaryColor)
                : undefined,
            borderWidth: borderWidthPx > 0 ? `${borderWidthPx}px` : undefined,
            borderStyle: borderWidthPx > 0 ? "solid" : undefined,
            borderRadius: `${mmToPx(block.borderRadius, zoom)}px`,
          }}
        />
      );
    }

    case "signature": {
      const fontSizePx = mmToPx(ptToMm(block.fontSize), zoom);
      const displayLabel = previewSamples
        ? interpolateTemplateText(block.label, variableValues)
        : block.label;
      return (
        <div
          className="flex size-full flex-col justify-between overflow-hidden rounded border border-dashed p-1.5"
          style={{
            fontFamily,
            fontSize: `${fontSizePx}px`,
            color: block.color ?? theme.textColor,
            backgroundColor: block.backgroundColor ?? "transparent",
            borderColor: theme.secondaryColor,
          }}
        >
          <div className="flex items-start gap-1 font-medium">
            <PenTool className="mt-0.5 size-3 shrink-0 opacity-70" />
            <span className="break-words whitespace-pre-wrap">
              {displayLabel}
            </span>
          </div>
          {block.showMetadata ? (
            <div className="text-muted-foreground truncate text-[10px]">
              Signé numériquement • Date &amp; réf.
            </div>
          ) : null}
        </div>
      );
    }

    case "page-number": {
      const fontSizePx = mmToPx(ptToMm(block.fontSize), zoom);
      return (
        <div
          className="flex size-full items-center overflow-hidden"
          style={{
            fontFamily,
            fontSize: `${fontSizePx}px`,
            justifyContent:
              block.align === "center"
                ? "center"
                : block.align === "right"
                  ? "flex-end"
                  : "flex-start",
            color: block.color ?? theme.secondaryColor,
          }}
        >
          {formatPreviewPageNumber(block.format, previewSamples)}
        </div>
      );
    }
  }
}

export function CanvasBlockItem({
  block,
  theme,
  zoom,
  isSelected,
  readOnly = false,
  offsetYmm = 0,
  previewSamples,
  variableValues,
  logoBase64,
  assetsMap,
  onSelect,
  onStartDrag,
  onStartResize,
}: CanvasBlockItemProps) {
  const isHidden = block.visible === false;
  const isLocked = block.locked === true;
  const canEdit = !isLocked && !readOnly;

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid={`canvas-block-${block.id}`}
      data-block-type={block.type}
      data-locked={isLocked ? "true" : "false"}
      data-hidden={isHidden ? "true" : "false"}
      aria-label={`Bloc ${block.type}`}
      aria-selected={isSelected}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(block.id);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
          onSelect(block.id);
        }
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
        onSelect(block.id);
        if (canEdit) {
          onStartDrag(event, block);
        }
      }}
      className={cn(
        "group absolute outline-none select-none",
        canEdit ? "cursor-move" : "cursor-pointer",
        isHidden && "border border-dashed border-amber-500/80 opacity-40",
        isSelected
          ? "ring-2 ring-blue-600 ring-offset-1"
          : "hover:ring-1 hover:ring-blue-400/70"
      )}
      style={{
        left: `${mmToPx(block.x, zoom)}px`,
        top: `${mmToPx(block.y - offsetYmm, zoom)}px`,
        width: `${mmToPx(block.width, zoom)}px`,
        height: `${mmToPx(block.height, zoom)}px`,
        zIndex: block.zIndex,
      }}
    >
      <BlockVisualContent
        block={block}
        theme={theme}
        zoom={zoom}
        previewSamples={previewSamples}
        variableValues={variableValues}
        logoBase64={logoBase64}
        assetsMap={assetsMap}
      />

      {(isLocked || isHidden) && (
        <div className="pointer-events-none absolute -top-2.5 right-0 flex items-center gap-0.5">
          {isHidden ? (
            <span
              data-testid={`block-hidden-badge-${block.id}`}
              className="inline-flex items-center rounded bg-amber-600 px-1 py-0.5 text-[9px] font-medium text-white shadow-xs"
              title="Bloc masqué (non rendu dans le PDF)"
            >
              <EyeOff className="size-2.5" />
            </span>
          ) : null}
          {isLocked ? (
            <span
              data-testid={`block-locked-badge-${block.id}`}
              className="inline-flex items-center rounded bg-slate-800 px-1 py-0.5 text-[9px] font-medium text-white shadow-xs"
              title="Bloc verrouillé"
            >
              <Lock className="size-2.5" />
            </span>
          ) : null}
        </div>
      )}

      {isSelected && canEdit
        ? RESIZE_HANDLES.map((handle) => (
            <div
              key={handle.dir}
              data-testid={`resize-handle-${handle.dir}`}
              onPointerDown={(event) => {
                event.stopPropagation();
                onStartResize(event, block, handle.dir);
              }}
              className={cn(
                "absolute z-30 size-2 rounded-xs border border-blue-600 bg-white shadow-xs",
                handle.className
              )}
            />
          ))
        : null}
    </div>
  );
}
