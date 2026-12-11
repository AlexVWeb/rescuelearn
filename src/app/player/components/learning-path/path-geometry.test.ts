import { describe, it, expect } from "vitest";
import {
  PATH_AMPLITUDE_X,
  PATH_CENTER_X,
  PATH_TOP_PADDING,
  PATH_TOP_PADDING_COMPACT,
  PATH_VIEWBOX_WIDTH,
  buildBezierSegment,
  computeLearningPathLayout,
  computeNormalizedWaveX,
  joinSegmentsPath,
  sampleCubicBezier,
} from "./path-geometry";
import type { LevelNode, NodeSectorInfo } from "./types";

const SECTOR_PROTECTION: NodeSectorInfo = {
  id: "sec-prot",
  title: "Protection",
  subtitle: "Sécuriser la zone",
  theme: "sky",
  icon: "shield",
  sceneryKind: "cones",
};

const SECTOR_URGENCE: NodeSectorInfo = {
  id: "sec-urg",
  title: "Gestes d'urgences",
  subtitle: "Agir face aux détresses",
  theme: "rose",
  icon: "heart",
  sceneryKind: "cross",
};

const SECTOR_TRANSPORT: NodeSectorInfo = {
  id: "sec-trans",
  title: "Transport (relevage / brancardage)",
  subtitle: "Évacuer en sécurité",
  theme: "indigo",
  icon: "ambulance",
  sceneryKind: "none",
};

function makeLevels(
  count: number,
  completedCount = 0,
  sectorForIndex?: (idx: number) => NodeSectorInfo | null
): LevelNode[] {
  return Array.from({ length: count }, (_, idx) => {
    const status =
      idx < completedCount
        ? "completed"
        : idx === completedCount
          ? "current"
          : "locked";
    return {
      id: `node-${idx + 1}`,
      title: `Étape ${idx + 1}`,
      subtitle: `Niveau ${idx + 1}`,
      description: `Description de l'étape ${idx + 1}`,
      type: idx % 3 === 0 ? "quiz" : idx % 3 === 1 ? "snv" : "card",
      status,
      xpReward: 25 + idx * 5,
      themeColor: "from-blue-400 to-blue-500 border-blue-600",
      sector: sectorForIndex ? sectorForIndex(idx) : null,
    };
  });
}

describe("path-geometry", () => {
  describe("computeNormalizedWaveX", () => {
    it("centers single node and anchors start/end nodes for longer paths", () => {
      expect(computeNormalizedWaveX(0, 1)).toBe(0);
      expect(computeNormalizedWaveX(0, 6)).toBe(0);
      expect(computeNormalizedWaveX(5, 6)).toBe(0);
    });

    it("produces a gentle S-bend even for 2-node paths", () => {
      const first = computeNormalizedWaveX(0, 2);
      const second = computeNormalizedWaveX(1, 2);
      expect(first).toBeLessThan(0);
      expect(second).toBeGreaterThan(0);
      expect(first).toBe(-second);
    });

    it("keeps intermediate offsets bounded within [-0.94, 0.94] and non-linear", () => {
      const values = Array.from({ length: 10 }, (_, i) =>
        computeNormalizedWaveX(i, 12)
      );
      for (const v of values) {
        expect(v).toBeGreaterThanOrEqual(-0.94);
        expect(v).toBeLessThanOrEqual(0.94);
      }
      expect(values.some((v) => v > 0.5)).toBe(true);
      expect(values.some((v) => v < -0.5)).toBe(true);
    });
  });

  describe("buildBezierSegment & sampleCubicBezier", () => {
    it("builds a smooth C1 vertical-tangent cubic Bezier curve", () => {
      const seg = buildBezierSegment(
        { x: 200, y: 100 },
        { x: 440, y: 280 },
        0,
        "active"
      );

      expect(seg.cp1.x).toBe(200);
      expect(seg.cp2.x).toBe(440);
      expect(seg.cp1.y).toBeGreaterThan(100);
      expect(seg.cp2.y).toBeLessThan(280);
      expect(seg.d).toContain("M 200 100 C");

      const start = sampleCubicBezier(seg, 0);
      const mid = sampleCubicBezier(seg, 0.5);
      const end = sampleCubicBezier(seg, 1);

      expect(start.x).toBe(200);
      expect(start.y).toBe(100);
      expect(end.x).toBe(440);
      expect(end.y).toBe(280);
      expect(mid.x).toBe(320);
      expect(mid.y).toBe(190);
      expect(Number.isFinite(mid.angleDeg)).toBe(true);
    });

    it("clamps sampling t outside [0, 1] and joins empty/non-empty segments", () => {
      const seg = buildBezierSegment(
        { x: 100, y: 50 },
        { x: 300, y: 250 },
        0,
        "completed"
      );
      expect(sampleCubicBezier(seg, -2).x).toBe(100);
      expect(sampleCubicBezier(seg, 3).x).toBe(300);

      expect(joinSegmentsPath([])).toBe("");
      expect(joinSegmentsPath([seg])).toContain("M 100 50 C");
    });
  });

  describe("computeLearningPathLayout", () => {
    it("returns an empty layout when there are no levels", () => {
      const layout = computeLearningPathLayout([]);
      expect(layout.nodes).toEqual([]);
      expect(layout.segments).toEqual([]);
      expect(layout.fullPathD).toBe("");
      expect(layout.completedPathD).toBe("");
      expect(layout.vehicle).toBeNull();
      expect(layout.currentNodeIndex).toBe(-1);
    });

    it("renders no hardcoded sector banners when no sectors are assigned", () => {
      const layout = computeLearningPathLayout(makeLevels(4, 1));
      expect(layout.sectors).toEqual([]);
      expect(layout.nodes[0].y).toBe(PATH_TOP_PADDING_COMPACT);
      expect(layout.vehicle?.targetNodeIndex).toBe(1);
    });

    it("groups contiguous administrable sectors, custom scenery, and keeps banners collision-free", () => {
      const levels = makeLevels(8, 3, (idx) => {
        if (idx < 3) return SECTOR_PROTECTION;
        if (idx < 6) return SECTOR_URGENCE;
        return SECTOR_TRANSPORT;
      });
      const layout = computeLearningPathLayout(levels);

      expect(layout.viewBoxWidth).toBe(PATH_VIEWBOX_WIDTH);
      expect(layout.nodes).toHaveLength(8);
      expect(layout.nodes[0].y).toBe(PATH_TOP_PADDING);
      expect(layout.segments).toHaveLength(7);
      expect(layout.sectors).toHaveLength(3);

      expect(layout.sectors[0]).toMatchObject({
        title: "Protection",
        theme: "sky",
        icon: "shield",
        completedCount: 3,
        totalCount: 3,
      });
      expect(layout.sectors[1]).toMatchObject({
        title: "Gestes d'urgences",
        theme: "rose",
        icon: "heart",
        completedCount: 0,
        totalCount: 3,
      });
      expect(layout.sectors[2]).toMatchObject({
        title: "Transport (relevage / brancardage)",
        theme: "indigo",
        icon: "ambulance",
        completedCount: 0,
        totalCount: 2,
      });

      // Le secteur Transport a sceneryKind === "none" -> 6 décors au lieu de 8
      // Et chaque secteur varie les illustrations sans répéter 2 fois de suite la même
      expect(layout.scenery).toHaveLength(6);
      expect(layout.scenery[0].kind).toBe("cones");
      expect(layout.scenery[1].kind).toBe("triangle");
      expect(layout.scenery[2].kind).toBe("beacon");
      expect(layout.scenery[3].kind).toBe("cross");
      expect(layout.scenery[4].kind).toBe("medkit");
      expect(layout.scenery[5].kind).toBe("cpr");

      // Le dernier nœud est l'épreuve finale
      expect(layout.nodes[7].isBoss).toBe(true);
      expect(layout.nodes[0].isBoss).toBe(false);

      // États des segments : 0->1 (completed), 1->2 (completed), 2->3 (active), 3->4+ (locked)
      expect(layout.segments[0].state).toBe("completed");
      expect(layout.segments[1].state).toBe("completed");
      expect(layout.segments[2].state).toBe("active");
      expect(layout.segments[3].state).toBe("locked");
      expect(layout.completedPathD).not.toBe("");

      // Tous les nœuds restent dans les limites et leurs libellés hors de la route
      for (const n of layout.nodes) {
        expect(n.x).toBeGreaterThanOrEqual(PATH_CENTER_X - PATH_AMPLITUDE_X);
        expect(n.x).toBeLessThanOrEqual(PATH_CENTER_X + PATH_AMPLITUDE_X);
        expect(n.xPercent).toBeGreaterThan(20);
        expect(n.xPercent).toBeLessThan(80);
        if (n.isBoss) {
          expect(n.labelSide).toBe("bottom");
        } else {
          expect(["left", "right"]).toContain(n.labelSide);
        }
      }

      // Les bannières de secteur gardent un dégagement suffisant au-dessus du premier nœud
      for (const sector of layout.sectors) {
        const firstNode = layout.nodes[sector.startNodeIndex];
        expect(firstNode.y - sector.y).toBeGreaterThanOrEqual(100);
        if (sector.startNodeIndex > 0) {
          const prevNode = layout.nodes[sector.startNodeIndex - 1];
          expect(sector.y - prevNode.y).toBeGreaterThanOrEqual(150);
        }
      }

      // Quand l'étape courante ouvre un nouveau secteur (index 3), Rescuy stationne à côté
      expect(layout.currentNodeIndex).toBe(3);
      expect(layout.vehicle?.y).toBeCloseTo(layout.nodes[3].y - 6, 1);
    });

    it("lets individual nodes override or disable their roadside picto", () => {
      const levels = makeLevels(3, 1, () => SECTOR_PROTECTION);
      levels[0].sceneryKind = "medkit";
      levels[1].sceneryKind = "none";
      levels[2].sceneryKind = "stretcher";

      const layout = computeLearningPathLayout(levels);
      expect(layout.scenery).toHaveLength(2);
      expect(layout.scenery[0].kind).toBe("medkit");
      expect(layout.scenery[1].kind).toBe("stretcher");
    });
  });
});
