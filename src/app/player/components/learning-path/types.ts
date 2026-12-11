import type {
  NodeSceneryKind,
  ProgressionIconKey,
  RoadStyle,
  SceneryPictoKind,
  SectorSceneryKind,
  SectorTheme,
  VehicleStyle,
} from "@/lib/progression/path-config";

export type {
  NodeSceneryKind,
  ProgressionIconKey,
  RoadStyle,
  SceneryPictoKind,
  SectorSceneryKind,
  SectorTheme,
  VehicleStyle,
};

export type LevelNodeType = "quiz" | "snv" | "card";

export type LevelNodeStatus = "completed" | "current" | "locked";

export interface NodeSectorInfo {
  id: string;
  title: string;
  subtitle: string;
  theme: SectorTheme;
  icon: ProgressionIconKey;
  sceneryKind: SectorSceneryKind;
}

export interface LevelNode {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  type: LevelNodeType;
  status: LevelNodeStatus;
  xpReward: number;
  themeColor: string;
  icon?: ProgressionIconKey | null;
  sceneryKind?: NodeSceneryKind | null;
  sector?: NodeSectorInfo | null;
}

export type SceneryKind = SceneryPictoKind;

export interface Point2D {
  x: number;
  y: number;
}

export interface CubicBezierSegment {
  index: number;
  from: Point2D;
  cp1: Point2D;
  cp2: Point2D;
  to: Point2D;
  d: string;
  state: "completed" | "active" | "locked";
}

export interface PathNodeLayout {
  node: LevelNode;
  index: number;
  x: number;
  y: number;
  xPercent: number;
  isMilestone: boolean;
  isBoss: boolean;
  sectorIndex: number;
  labelSide: "left" | "right" | "bottom";
  popoverSide: "left" | "right" | "center";
}

export interface SectorBannerLayout {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  theme: SectorTheme;
  icon: ProgressionIconKey;
  y: number;
  startNodeIndex: number;
  endNodeIndex: number;
  completedCount: number;
  totalCount: number;
}

export interface SceneryPropLayout {
  id: string;
  kind: SceneryKind;
  x: number;
  xPercent: number;
  y: number;
  side: "left" | "right";
  scale: number;
  flipX: boolean;
  parallaxSpeed: number;
  sectorTheme: SectorTheme;
}

export interface VehiclePose {
  x: number;
  y: number;
  xPercent: number;
  angleDeg: number;
  facingLeft: boolean;
  targetNodeIndex: number;
}

export interface LearningPathLayout {
  viewBoxWidth: number;
  totalHeight: number;
  nodes: PathNodeLayout[];
  segments: CubicBezierSegment[];
  fullPathD: string;
  completedPathD: string;
  sectors: SectorBannerLayout[];
  scenery: SceneryPropLayout[];
  vehicle: VehiclePose | null;
  currentNodeIndex: number;
}
