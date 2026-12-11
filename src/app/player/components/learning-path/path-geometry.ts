import type {
  CubicBezierSegment,
  LearningPathLayout,
  LevelNode,
  PathNodeLayout,
  Point2D,
  SceneryKind,
  SceneryPropLayout,
  SectorBannerLayout,
  SectorSceneryKind,
  SectorTheme,
  VehiclePose,
} from "./types";

export const PATH_VIEWBOX_WIDTH = 820;
export const PATH_CENTER_X = PATH_VIEWBOX_WIDTH / 2;
export const PATH_AMPLITUDE_X = 195;
export const PATH_TOP_PADDING = 152;
export const PATH_TOP_PADDING_COMPACT = 82;
export const PATH_BOTTOM_PADDING = 156;
export const PATH_STEP_Y = 178;
export const PATH_SECTOR_GAP = 148;
export const PATH_SECTOR_BANNER_OFFSET_Y = 114;

const SCENERY_CYCLE: SceneryKind[] = [
  "station",
  "trees",
  "cones",
  "medkit",
  "radio",
  "cpr",
  "triangle",
  "psebag",
  "oxygen",
  "stretcher",
  "oximeter",
  "tent",
  "hydrant",
  "bavu",
  "blanket",
  "beacon",
  "clouds",
];

// Chaque ambiance de secteur pioche dans une famille variée de 4 illustrations
// pour éviter toute répétition visuelle d'une étape à l'autre.
const SCENERY_THEMATIC_PACKS: Record<
  Exclude<SectorSceneryKind, "auto" | "none">,
  SceneryKind[]
> = {
  cones: ["cones", "triangle", "beacon", "hydrant"],
  station: ["station", "radio", "tent", "psebag"],
  cross: ["cross", "medkit", "cpr", "tourniquet"],
  trees: ["trees", "clouds", "tent", "blanket"],
  hydrant: ["hydrant", "cones", "station", "burn"],
  clouds: ["clouds", "oximeter", "radio", "oxygen"],
};

const FLIPPABLE_SCENERY = new Set<SceneryKind>([
  "trees",
  "cones",
  "clouds",
  "stretcher",
  "splint",
  "pls",
  "bavu",
]);

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcule le décalage horizontal normalisé [-1, 1] pour un nœud donné,
 * afin de produire une courbe en S organique quel que soit le nombre d'étapes.
 */
export function computeNormalizedWaveX(index: number, total: number): number {
  if (total <= 1) return 0;
  if (total === 2) {
    return index === 0 ? -0.48 : 0.48;
  }
  if (index === 0) return 0;
  if (index === total - 1) return 0;

  // Onde harmonique douce évitant les zigzags mécaniques
  const raw = Math.sin(index * 1.18) * 0.9 + Math.sin(index * 0.52) * 0.14;
  return Math.max(-0.94, Math.min(0.94, raw));
}

/**
 * Construit un segment de courbe de Bézier cubique C1-continu entre deux nœuds.
 */
export function buildBezierSegment(
  from: Point2D,
  to: Point2D,
  index: number,
  state: CubicBezierSegment["state"]
): CubicBezierSegment {
  const dy = to.y - from.y;
  const handleOffset = roundCoord(dy * 0.52);

  const cp1: Point2D = {
    x: roundCoord(from.x),
    y: roundCoord(from.y + handleOffset),
  };
  const cp2: Point2D = {
    x: roundCoord(to.x),
    y: roundCoord(to.y - handleOffset),
  };

  const d = `M ${roundCoord(from.x)} ${roundCoord(from.y)} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${roundCoord(to.x)} ${roundCoord(to.y)}`;

  return { index, from, cp1, cp2, to, d, state };
}

/**
 * Évalue la position (x, y) et l'angle tangentiel en degrés à t ∈ [0, 1]
 * sur une courbe de Bézier cubique.
 */
export function sampleCubicBezier(
  segment: Pick<CubicBezierSegment, "from" | "cp1" | "cp2" | "to">,
  t: number
): { x: number; y: number; angleDeg: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const inv = 1 - clamped;

  const x =
    inv ** 3 * segment.from.x +
    3 * inv ** 2 * clamped * segment.cp1.x +
    3 * inv * clamped ** 2 * segment.cp2.x +
    clamped ** 3 * segment.to.x;

  const y =
    inv ** 3 * segment.from.y +
    3 * inv ** 2 * clamped * segment.cp1.y +
    3 * inv * clamped ** 2 * segment.cp2.y +
    clamped ** 3 * segment.to.y;

  const dx =
    3 * inv ** 2 * (segment.cp1.x - segment.from.x) +
    6 * inv * clamped * (segment.cp2.x - segment.cp1.x) +
    3 * clamped ** 2 * (segment.to.x - segment.cp2.x);

  const dy =
    3 * inv ** 2 * (segment.cp1.y - segment.from.y) +
    6 * inv * clamped * (segment.cp2.y - segment.cp1.y) +
    3 * clamped ** 2 * (segment.to.y - segment.cp2.y);

  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  return {
    x: roundCoord(x),
    y: roundCoord(y),
    angleDeg: roundCoord(angleDeg),
  };
}

/**
 * Assemble une chaîne SVG `d` continue à partir d'une liste de segments adjacents.
 */
export function joinSegmentsPath(segments: CubicBezierSegment[]): string {
  if (segments.length === 0) return "";
  const first = segments[0];
  const commands = [
    `M ${roundCoord(first.from.x)} ${roundCoord(first.from.y)}`,
  ];
  for (const seg of segments) {
    commands.push(
      `C ${seg.cp1.x} ${seg.cp1.y}, ${seg.cp2.x} ${seg.cp2.y}, ${roundCoord(seg.to.x)} ${roundCoord(seg.to.y)}`
    );
  }
  return commands.join(" ");
}

function resolveSceneryKindForNode(
  node: LevelNode,
  globalIndex: number,
  indexInSector: number
): SceneryKind | null {
  // Priorité 1 : picto explicitement choisi sur l'étape (ex. DAE sur DSA, brancard...)
  if (node.sceneryKind === "none") return null;
  if (node.sceneryKind) {
    return node.sceneryKind;
  }

  // Priorité 2 : ambiance variée du secteur (ou cycle complet si aucun secteur)
  const configured = node.sector?.sceneryKind;
  if (configured === "none") return null;
  if (configured && configured !== "auto") {
    const pack = SCENERY_THEMATIC_PACKS[configured];
    return pack[indexInSector % pack.length];
  }
  return SCENERY_CYCLE[globalIndex % SCENERY_CYCLE.length];
}

/**
 * Calcule toute la géométrie du chemin sinueux : positions des nœuds,
 * courbes Bézier, secteurs administrés, décors en espace négatif et position de Rescuy.
 */
export function computeLearningPathLayout(
  levels: LevelNode[]
): LearningPathLayout {
  if (levels.length === 0) {
    return {
      viewBoxWidth: PATH_VIEWBOX_WIDTH,
      totalHeight: 0,
      nodes: [],
      segments: [],
      fullPathD: "",
      completedPathD: "",
      sectors: [],
      scenery: [],
      vehicle: null,
      currentNodeIndex: -1,
    };
  }

  const nodes: PathNodeLayout[] = [];
  const sectors: SectorBannerLayout[] = [];
  const firstHasSector = Boolean(levels[0]?.sector);
  let cursorY = firstHasSector ? PATH_TOP_PADDING : PATH_TOP_PADDING_COMPACT;

  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    const currentSector = level.sector ?? null;
    const prevSectorId = i > 0 ? (levels[i - 1].sector?.id ?? null) : null;
    const isNewSectorBanner =
      currentSector !== null && currentSector.id !== prevSectorId;

    if (isNewSectorBanner) {
      if (i > 0) {
        cursorY += PATH_SECTOR_GAP;
      }

      // Regroupe tous les nœuds contigus appartenant à ce secteur
      let endNodeIndex = i;
      while (
        endNodeIndex + 1 < levels.length &&
        levels[endNodeIndex + 1].sector?.id === currentSector.id
      ) {
        endNodeIndex++;
      }

      const slice = levels.slice(i, endNodeIndex + 1);
      sectors.push({
        id: `${currentSector.id}-${i}`,
        index: sectors.length,
        title: currentSector.title,
        subtitle: currentSector.subtitle,
        theme: currentSector.theme,
        icon: currentSector.icon,
        y: roundCoord(cursorY - PATH_SECTOR_BANNER_OFFSET_Y),
        startNodeIndex: i,
        endNodeIndex,
        completedCount: slice.filter((n) => n.status === "completed").length,
        totalCount: slice.length,
      });
    }

    const activeSectorIdx =
      currentSector !== null ? Math.max(0, sectors.length - 1) : -1;

    const wave = computeNormalizedWaveX(i, levels.length);
    const x = roundCoord(PATH_CENTER_X + wave * PATH_AMPLITUDE_X);
    const y = roundCoord(cursorY);
    const xPercent = roundCoord((x / PATH_VIEWBOX_WIDTH) * 100);
    const isBoss = levels.length >= 3 && i === levels.length - 1;
    const isEndOfSector =
      currentSector !== null &&
      i + 1 < levels.length &&
      levels[i + 1].sector?.id !== currentSector.id;
    const isMilestone = !isBoss && isEndOfSector;

    // La route arrive par le haut (12h) et repart par le bas (6h) :
    // placer le libellé à 3h ou 9h évite tout chevauchement avec le tracé.
    const labelSide: PathNodeLayout["labelSide"] = isBoss
      ? "bottom"
      : wave > 0.1
        ? "left"
        : "right";

    let popoverSide: PathNodeLayout["popoverSide"] = "center";
    if (wave > 0.2) popoverSide = "left";
    else if (wave < -0.2) popoverSide = "right";

    nodes.push({
      node: level,
      index: i,
      x,
      y,
      xPercent,
      isMilestone,
      isBoss,
      sectorIndex: activeSectorIdx,
      labelSide,
      popoverSide,
    });

    cursorY += PATH_STEP_Y;
  }

  const totalHeight = roundCoord(
    nodes[nodes.length - 1].y + PATH_BOTTOM_PADDING
  );

  // Segments de route entre nœuds consécutifs
  const segments: CubicBezierSegment[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const fromNode = nodes[i];
    const toNode = nodes[i + 1];
    let state: CubicBezierSegment["state"] = "locked";
    if (
      fromNode.node.status === "completed" &&
      toNode.node.status === "completed"
    ) {
      state = "completed";
    } else if (
      fromNode.node.status === "completed" &&
      toNode.node.status === "current"
    ) {
      state = "active";
    }

    segments.push(
      buildBezierSegment(
        { x: fromNode.x, y: fromNode.y },
        { x: toNode.x, y: toNode.y },
        i,
        state
      )
    );
  }

  const fullPathD = joinSegmentsPath(segments);
  const illuminatedSegments = segments.filter(
    (seg) => seg.state === "completed" || seg.state === "active"
  );
  const completedPathD = joinSegmentsPath(illuminatedSegments);

  // Décors vectoriels variés sur le flanc opposé au libellé et loin de la route
  const scenery: SceneryPropLayout[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const nodeLayout = nodes[i];
    const sectorBanner =
      nodeLayout.sectorIndex >= 0 ? sectors[nodeLayout.sectorIndex] : null;
    const indexInSector = sectorBanner ? i - sectorBanner.startNodeIndex : i;

    const kind = resolveSceneryKindForNode(nodeLayout.node, i, indexInSector);
    if (!kind) continue;

    const sectorTheme: SectorTheme = nodeLayout.node.sector?.theme ?? "sky";
    const onLeftSide =
      nodeLayout.labelSide === "right"
        ? true
        : nodeLayout.labelSide === "left"
          ? false
          : i % 2 === 0;

    const jitter = ((i * 37) % 28) - 14;
    const x = roundCoord(
      onLeftSide ? 84 + jitter : PATH_VIEWBOX_WIDTH - 84 + jitter
    );
    const y = roundCoord(nodeLayout.y + (i % 2 === 0 ? -14 : 18));

    scenery.push({
      id: `scenery-${i}`,
      kind,
      x,
      xPercent: roundCoord((x / PATH_VIEWBOX_WIDTH) * 100),
      y,
      side: onLeftSide ? "left" : "right",
      scale: roundCoord(0.86 + ((i * 19) % 24) / 100),
      flipX: FLIPPABLE_SCENERY.has(kind) && i % 2 === 1,
      parallaxSpeed: i % 2 === 0 ? 18 : -14,
      sectorTheme,
    });
  }

  // Position de l'ambulance Rescuy sur l'étape active (ou la dernière si tout est fini)
  const activeIdx = levels.findIndex((n) => n.status === "current");
  const lastCompletedIdx = levels.reduce(
    (acc, n, idx) => (n.status === "completed" ? idx : acc),
    -1
  );
  const targetNodeIndex =
    activeIdx >= 0 ? activeIdx : lastCompletedIdx >= 0 ? lastCompletedIdx : 0;

  const targetNode = nodes[targetNodeIndex];
  const hasBannerBeforeTarget = sectors.some(
    (s) => s.startNodeIndex === targetNodeIndex
  );
  const vehicle = computeVehiclePose(
    segments,
    targetNode,
    targetNodeIndex,
    hasBannerBeforeTarget
  );

  return {
    viewBoxWidth: PATH_VIEWBOX_WIDTH,
    totalHeight,
    nodes,
    segments,
    fullPathD,
    completedPathD,
    sectors,
    scenery,
    vehicle,
    currentNodeIndex: targetNodeIndex,
  };
}

function computeVehiclePose(
  segments: CubicBezierSegment[],
  targetNode: PathNodeLayout,
  targetNodeIndex: number,
  hasBannerBeforeTarget: boolean
): VehiclePose {
  // Sur un tronçon sans bannière intermédiaire, Rescuy roule au milieu de la courbe.
  // Si le tronçon traverse une bannière de secteur ou au tout début du parcours,
  // Rescuy stationne à côté du nœud (côté opposé au libellé) sans jamais toucher la bannière.
  if (
    targetNodeIndex > 0 &&
    !hasBannerBeforeTarget &&
    segments[targetNodeIndex - 1]
  ) {
    const incoming = segments[targetNodeIndex - 1];
    const sample = sampleCubicBezier(incoming, 0.5);
    const facingLeft = incoming.to.x < incoming.from.x - 12;
    return {
      x: sample.x,
      y: sample.y,
      xPercent: roundCoord((sample.x / PATH_VIEWBOX_WIDTH) * 100),
      angleDeg: roundCoord(
        Math.max(-14, Math.min(14, (sample.angleDeg - 90) * 0.25))
      ),
      facingLeft,
      targetNodeIndex,
    };
  }

  const placeOnLeft = targetNode.labelSide === "right";
  const offsetX = placeOnLeft ? -112 : 112;
  const x = roundCoord(
    Math.max(76, Math.min(PATH_VIEWBOX_WIDTH - 76, targetNode.x + offsetX))
  );
  const y = roundCoord(targetNode.y - 6);

  return {
    x,
    y,
    xPercent: roundCoord((x / PATH_VIEWBOX_WIDTH) * 100),
    angleDeg: placeOnLeft ? 4 : -4,
    facingLeft: !placeOnLeft,
    targetNodeIndex,
  };
}
