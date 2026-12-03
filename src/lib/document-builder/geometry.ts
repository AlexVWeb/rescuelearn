import type { PageOrientation } from "./schema";

// Géométrie A4 en millimètres, conversions d'unités et magnétisme du canvas.

export interface DimensionsMm {
  readonly widthMm: number;
  readonly heightMm: number;
}

export interface RectMm {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  axis: "x" | "y";
  positionMm: number;
}

export interface SnapOptions {
  gridMm?: number;
  thresholdMm?: number;
  snapToGrid?: boolean;
  snapToGuides?: boolean;
}

export const A4_PORTRAIT: DimensionsMm = { widthMm: 210, heightMm: 297 };
export const A4_LANDSCAPE: DimensionsMm = { widthMm: 297, heightMm: 210 };

export const PT_PER_MM = 72 / 25.4;
/** 96 DPI CSS standard : 1 pouce = 25,4 mm = 96 px */
export const DEFAULT_PX_PER_MM = 96 / 25.4;

export function getPageDimensions(orientation: PageOrientation): DimensionsMm {
  return orientation === "landscape" ? A4_LANDSCAPE : A4_PORTRAIT;
}

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export function mmToPx(mm: number, zoom = 1): number {
  return mm * DEFAULT_PX_PER_MM * zoom;
}

export function pxToMm(px: number, zoom = 1): number {
  if (zoom <= 0) return 0;
  return px / (DEFAULT_PX_PER_MM * zoom);
}

export function roundMm(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function snapToGrid(value: number, gridMm: number): number {
  if (gridMm <= 0) return value;
  return roundMm(Math.round(value / gridMm) * gridMm, 2);
}

/** Contraint un rectangle à rester entièrement dans les bornes de sa zone. */
export function clampRectToBounds(
  rect: RectMm,
  bounds: DimensionsMm,
  minSizeMm = 4
): RectMm {
  const safeMinW = Math.min(minSizeMm, bounds.widthMm);
  const safeMinH = Math.min(minSizeMm, bounds.heightMm);

  const width = Math.max(safeMinW, Math.min(rect.width, bounds.widthMm));
  const height = Math.max(safeMinH, Math.min(rect.height, bounds.heightMm));
  const x = Math.max(0, Math.min(rect.x, bounds.widthMm - width));
  const y = Math.max(0, Math.min(rect.y, bounds.heightMm - height));

  return {
    x: roundMm(x),
    y: roundMm(y),
    width: roundMm(width),
    height: roundMm(height),
  };
}

interface AxisSnapResult {
  position: number;
  guide: number | null;
}

function snapAxisToTargets(
  origin: number,
  size: number,
  targets: readonly number[],
  thresholdMm: number
): AxisSnapResult {
  const anchors = [
    { offset: 0, value: origin },
    { offset: size / 2, value: origin + size / 2 },
    { offset: size, value: origin + size },
  ];

  let bestDelta = thresholdMm + 1;
  let snappedOrigin = origin;
  let matchedGuide: number | null = null;

  for (const anchor of anchors) {
    for (const target of targets) {
      const delta = Math.abs(anchor.value - target);
      if (delta <= thresholdMm && delta < bestDelta) {
        bestDelta = delta;
        snappedOrigin = target - anchor.offset;
        matchedGuide = target;
      }
    }
  }

  return {
    position: roundMm(snappedOrigin),
    guide: matchedGuide !== null ? roundMm(matchedGuide) : null,
  };
}

/**
 * Calcule la position aimantée d'un bloc en déplacement :
 * 1) alignement sur les bords/centres des autres blocs et le centre de la zone,
 * 2) repli sur la grille magnétique si aucun guide n'accroche.
 */
export function computeSnapPosition(
  movingRect: RectMm,
  otherRects: readonly RectMm[],
  bounds: DimensionsMm,
  options: SnapOptions = {}
): { x: number; y: number; guides: SnapGuide[] } {
  const {
    gridMm = 1,
    thresholdMm = 2,
    snapToGrid: useGrid = true,
    snapToGuides: useGuides = true,
  } = options;

  const guides: SnapGuide[] = [];
  let nextX = movingRect.x;
  let nextY = movingRect.y;

  if (useGuides) {
    const xTargets: number[] = [0, bounds.widthMm / 2, bounds.widthMm];
    const yTargets: number[] = [0, bounds.heightMm / 2, bounds.heightMm];

    for (const rect of otherRects) {
      xTargets.push(rect.x, rect.x + rect.width / 2, rect.x + rect.width);
      yTargets.push(rect.y, rect.y + rect.height / 2, rect.y + rect.height);
    }

    const xSnap = snapAxisToTargets(
      movingRect.x,
      movingRect.width,
      xTargets,
      thresholdMm
    );
    if (xSnap.guide !== null) {
      nextX = xSnap.position;
      guides.push({ axis: "x", positionMm: xSnap.guide });
    } else if (useGrid) {
      nextX = snapToGrid(movingRect.x, gridMm);
    }

    const ySnap = snapAxisToTargets(
      movingRect.y,
      movingRect.height,
      yTargets,
      thresholdMm
    );
    if (ySnap.guide !== null) {
      nextY = ySnap.position;
      guides.push({ axis: "y", positionMm: ySnap.guide });
    } else if (useGrid) {
      nextY = snapToGrid(movingRect.y, gridMm);
    }
  } else if (useGrid) {
    nextX = snapToGrid(movingRect.x, gridMm);
    nextY = snapToGrid(movingRect.y, gridMm);
  }

  const clamped = clampRectToBounds(
    { ...movingRect, x: nextX, y: nextY },
    bounds,
    0.5
  );

  return { x: clamped.x, y: clamped.y, guides };
}
