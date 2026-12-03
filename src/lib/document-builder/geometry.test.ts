import { describe, expect, it } from "vitest";
import {
  A4_LANDSCAPE,
  A4_PORTRAIT,
  clampRectToBounds,
  computeSnapPosition,
  getPageDimensions,
  mmToPt,
  mmToPx,
  ptToMm,
  pxToMm,
  roundMm,
  snapToGrid,
} from "./geometry";

describe("document-builder geometry", () => {
  it("retourne les dimensions A4 portrait et paysage exactes", () => {
    expect(getPageDimensions("portrait")).toEqual(A4_PORTRAIT);
    expect(getPageDimensions("landscape")).toEqual(A4_LANDSCAPE);
  });

  it("convertit fidèlement mm <-> pt et mm <-> px", () => {
    expect(mmToPt(25.4)).toBeCloseTo(72, 5);
    expect(ptToMm(72)).toBeCloseTo(25.4, 5);
    expect(mmToPx(25.4, 1)).toBeCloseTo(96, 5);
    expect(mmToPx(25.4, 0.5)).toBeCloseTo(48, 5);
    expect(pxToMm(96, 1)).toBeCloseTo(25.4, 5);
    expect(pxToMm(96, 0)).toBe(0);
  });

  it("arrondit et aimante sur la grille", () => {
    expect(roundMm(12.345, 1)).toBe(12.3);
    expect(snapToGrid(12.6, 2)).toBe(12);
    expect(snapToGrid(13.1, 2)).toBe(14);
    expect(snapToGrid(12.3, 0)).toBe(12.3);
  });

  it("contraint un rectangle dans les bornes de sa zone", () => {
    const bounds = { widthMm: 210, heightMm: 30 };

    expect(
      clampRectToBounds({ x: -10, y: -5, width: 50, height: 10 }, bounds)
    ).toEqual({ x: 0, y: 0, width: 50, height: 10 });

    expect(
      clampRectToBounds({ x: 190, y: 25, width: 50, height: 15 }, bounds)
    ).toEqual({ x: 160, y: 15, width: 50, height: 15 });

    expect(
      clampRectToBounds({ x: 0, y: 0, width: 1, height: 1 }, bounds, 4)
    ).toEqual({ x: 0, y: 0, width: 4, height: 4 });
  });

  it("aimante sur le centre de la page et sur les bords des autres blocs", () => {
    const bounds = { widthMm: 210, heightMm: 297 };
    const other = [{ x: 20, y: 40, width: 50, height: 20 }];

    // Centre X de la page = 105 mm : bloc de largeur 40 placé à x=84 (centre=104) -> snap à x=85
    const centerSnap = computeSnapPosition(
      { x: 84, y: 100.3, width: 40, height: 20 },
      other,
      bounds,
      { gridMm: 1, thresholdMm: 2 }
    );
    expect(centerSnap.x).toBe(85);
    expect(centerSnap.y).toBe(100);
    expect(centerSnap.guides).toContainEqual({ axis: "x", positionMm: 105 });

    // Alignement bord gauche sur `other` (x=20) et bord haut (y=40)
    const blockSnap = computeSnapPosition(
      { x: 21.4, y: 38.7, width: 30, height: 15 },
      other,
      bounds,
      { gridMm: 1, thresholdMm: 2 }
    );
    expect(blockSnap.x).toBe(20);
    expect(blockSnap.y).toBe(40);
    expect(blockSnap.guides).toEqual([
      { axis: "x", positionMm: 20 },
      { axis: "y", positionMm: 40 },
    ]);
  });

  it("respecte la désactivation des guides et de la grille", () => {
    const bounds = { widthMm: 210, heightMm: 100 };

    const gridOnly = computeSnapPosition(
      { x: 12.6, y: 14.2, width: 20, height: 10 },
      [],
      bounds,
      { snapToGuides: false, snapToGrid: true, gridMm: 2 }
    );
    expect(gridOnly).toEqual({ x: 12, y: 14, guides: [] });

    const free = computeSnapPosition(
      { x: 12.6, y: 14.2, width: 20, height: 10 },
      [],
      bounds,
      { snapToGuides: false, snapToGrid: false }
    );
    expect(free).toEqual({ x: 12.6, y: 14.2, guides: [] });

    // Guides actifs mais hors seuil sur X -> repli grille sur X
    const fallbackGrid = computeSnapPosition(
      { x: 31.6, y: 20.4, width: 20, height: 10 },
      [],
      bounds,
      { snapToGuides: true, snapToGrid: true, gridMm: 2, thresholdMm: 1 }
    );
    expect(fallbackGrid).toEqual({ x: 32, y: 20, guides: [] });
  });
});
