import { z } from "zod";

export const ROAD_STYLE_VALUES = [
  "asphalt",
  "trail",
  "neon",
  "minimal",
] as const;
export type RoadStyle = (typeof ROAD_STYLE_VALUES)[number];

export const VEHICLE_STYLE_VALUES = ["rescuer", "ambulance"] as const;
export type VehicleStyle = (typeof VEHICLE_STYLE_VALUES)[number];

export const SECTOR_THEME_VALUES = [
  "sky",
  "amber",
  "emerald",
  "indigo",
  "rose",
  "cyan",
] as const;
export type SectorTheme = (typeof SECTOR_THEME_VALUES)[number];

export const SCENERY_KIND_VALUES = [
  "auto",
  "station",
  "trees",
  "cones",
  "cross",
  "hydrant",
  "clouds",
  "none",
] as const;
export type SectorSceneryKind = (typeof SCENERY_KIND_VALUES)[number];

export const SCENERY_PICTO_VALUES = [
  // Secourisme solitaire (GQS, PSC, SST)
  "medkit",
  "cpr",
  "tourniquet",
  "bandage",
  "burn",
  "pls",
  "choking",
  "blanket",
  "gloves",
  "cross",
  // Secourisme en équipe (PSE1, PSE2)
  "oxygen",
  "bavu",
  "psebag",
  "oximeter",
  "collar",
  "splint",
  "spineboard",
  "stretcher",
  "tent",
  // Protection, Alerte & Environnement
  "radio",
  "triangle",
  "cones",
  "beacon",
  "station",
  "hydrant",
  "trees",
  "clouds",
] as const;
export type SceneryPictoKind = (typeof SCENERY_PICTO_VALUES)[number];

export type SceneryPictoCategory = "solo" | "team" | "environment";

export const NODE_SCENERY_VALUES = [...SCENERY_PICTO_VALUES, "none"] as const;
export type NodeSceneryKind = (typeof NODE_SCENERY_VALUES)[number];

export const PROGRESSION_ICON_VALUES = [
  "shield",
  "phone",
  "siren",
  "heart",
  "droplets",
  "wind",
  "ambulance",
  "activity",
  "stethoscope",
  "flame",
  "compass",
  "book",
  "trophy",
  "flag",
  "award",
  "help",
] as const;
export type ProgressionIconKey = (typeof PROGRESSION_ICON_VALUES)[number];

export const NODE_COLOR_VALUES = [
  "green",
  "blue",
  "amber",
  "purple",
  "rose",
  "cyan",
  "orange",
  "teal",
] as const;
export type NodeColorKey = (typeof NODE_COLOR_VALUES)[number];

export const roadStyleSchema = z.enum(ROAD_STYLE_VALUES);
export const vehicleStyleSchema = z.enum(VEHICLE_STYLE_VALUES);
export const sectorThemeSchema = z.enum(SECTOR_THEME_VALUES);
export const sectorScenerySchema = z.enum(SCENERY_KIND_VALUES);
export const nodeScenerySchema = z.enum(NODE_SCENERY_VALUES);
export const progressionIconSchema = z.enum(PROGRESSION_ICON_VALUES);
export const nodeColorSchema = z.enum(NODE_COLOR_VALUES);

export const VEHICLE_STYLE_OPTIONS: Array<{
  value: VehicleStyle;
  label: string;
  description: string;
}> = [
  {
    value: "rescuer",
    label: "Bonhomme Rescuy",
    description: "Secouriste solitaire à pied (idéal GQS, PSC, SST)",
  },
  {
    value: "ambulance",
    label: "Ambulance Rescuy",
    description: "Véhicule de secours en équipe (idéal PSE1, PSE2)",
  },
];

export const ROAD_STYLE_OPTIONS: Array<{
  value: RoadStyle;
  label: string;
  description: string;
}> = [
  {
    value: "asphalt",
    label: "Route d'intervention",
    description: "Chaussée classique avec bordures et pointillés centraux",
  },
  {
    value: "trail",
    label: "Sentier / Terrain",
    description: "Piste naturelle aux tons chauds pour les scénarios terrain",
  },
  {
    value: "neon",
    label: "Urbain lumineux",
    description:
      "Tracé contrasté avec lueur lumineuse façon intervention de nuit",
  },
  {
    value: "minimal",
    label: "Ligne épurée",
    description: "Ruban fin et moderne sans marquage routier",
  },
];

export const SECTOR_THEME_OPTIONS: Array<{
  value: SectorTheme;
  label: string;
  swatchClass: string;
  badgeClass: string;
}> = [
  {
    value: "sky",
    label: "Bleu ciel",
    swatchClass: "bg-sky-500",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
  },
  {
    value: "amber",
    label: "Ambre",
    swatchClass: "bg-amber-500",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
  },
  {
    value: "emerald",
    label: "Émeraude",
    swatchClass: "bg-emerald-500",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  {
    value: "indigo",
    label: "Indigo",
    swatchClass: "bg-indigo-500",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  {
    value: "rose",
    label: "Rouge secours",
    swatchClass: "bg-rose-500",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  {
    value: "cyan",
    label: "Cyan",
    swatchClass: "bg-cyan-500",
    badgeClass: "bg-cyan-100 text-cyan-800 border-cyan-200",
  },
];

export const SCENERY_OPTIONS: Array<{
  value: SectorSceneryKind;
  label: string;
}> = [
  { value: "auto", label: "Varié (tous les décors)" },
  { value: "cones", label: "Balisage & sécurité (cônes, triangle, balise…)" },
  { value: "station", label: "Poste & alerte (caserne, borne 112, tente…)" },
  { value: "cross", label: "Soins & urgence (croix, DAE, brancard, tente…)" },
  { value: "trees", label: "Nature & terrain (arbres, nuages, tente…)" },
  { value: "hydrant", label: "Urbain & incendie (borne, cônes, caserne…)" },
  {
    value: "clouds",
    label: "Ciel & surveillance (nuages, borne 112, arbres…)",
  },
  { value: "none", label: "Aucun décor" },
];

export const NODE_SCENERY_CATEGORIES: Array<{
  id: SceneryPictoCategory;
  label: string;
}> = [
  { id: "solo", label: "Secourisme solitaire (GQS, PSC, SST)" },
  { id: "team", label: "Secourisme en équipe (PSE1, PSE2)" },
  { id: "environment", label: "Protection, Alerte & Décor" },
];

export const NODE_SCENERY_OPTIONS: Array<{
  value: SceneryPictoKind;
  label: string;
  category: SceneryPictoCategory;
}> = [
  // Secourisme solitaire (GQS, PSC, SST)
  { value: "medkit", label: "Défibrillateur (DAE)", category: "solo" },
  { value: "cpr", label: "Massage cardiaque (RCP)", category: "solo" },
  { value: "tourniquet", label: "Garrot tourniquet", category: "solo" },
  { value: "bandage", label: "Pansement / Plaie", category: "solo" },
  { value: "burn", label: "Brûlure (arrosage)", category: "solo" },
  { value: "pls", label: "PLS", category: "solo" },
  { value: "choking", label: "Étouffement (OVA)", category: "solo" },
  { value: "blanket", label: "Couverture survie", category: "solo" },
  { value: "gloves", label: "Gants nitrile (EPI)", category: "solo" },
  { value: "cross", label: "Croix secours", category: "solo" },
  // Secourisme en équipe (PSE1, PSE2)
  { value: "oxygen", label: "Oxygène (O₂)", category: "team" },
  { value: "bavu", label: "Insufflateur (BAVU)", category: "team" },
  { value: "psebag", label: "Sac PSE", category: "team" },
  { value: "oximeter", label: "Oxymètre SpO₂", category: "team" },
  { value: "collar", label: "Collier cervical", category: "team" },
  { value: "splint", label: "Attelle / Trauma", category: "team" },
  { value: "spineboard", label: "Plan dur / Relevage", category: "team" },
  { value: "stretcher", label: "Brancard", category: "team" },
  { value: "tent", label: "Poste secours (tente)", category: "team" },
  // Protection, Alerte & Environnement
  { value: "radio", label: "Borne 112", category: "environment" },
  { value: "triangle", label: "Triangle danger", category: "environment" },
  { value: "cones", label: "Cônes balisage", category: "environment" },
  { value: "beacon", label: "Balise lumineuse", category: "environment" },
  { value: "station", label: "Caserne", category: "environment" },
  { value: "hydrant", label: "Borne incendie", category: "environment" },
  { value: "trees", label: "Arbres / Nature", category: "environment" },
  { value: "clouds", label: "Nuages", category: "environment" },
];

export const PROGRESSION_ICON_OPTIONS: Array<{
  value: ProgressionIconKey;
  label: string;
}> = [
  { value: "shield", label: "Protection" },
  { value: "phone", label: "Alerte / Appel" },
  { value: "siren", label: "Urgence / Sirène" },
  { value: "heart", label: "Gestes d'urgences / RCP" },
  { value: "droplets", label: "Hémorragies" },
  { value: "wind", label: "Voies aériennes" },
  { value: "ambulance", label: "Transport / Brancardage" },
  { value: "activity", label: "Malaise / Constantes" },
  { value: "stethoscope", label: "Bilan / Surveillance" },
  { value: "flame", label: "Brûlures / Incendie" },
  { value: "compass", label: "Terrain / Orientation" },
  { value: "book", label: "Connaissances / Cours" },
  { value: "flag", label: "Palier / Étape clé" },
  { value: "trophy", label: "Épreuve / Brevet" },
  { value: "award", label: "Validation / Diplôme" },
  { value: "help", label: "Quiz / Révision" },
];

export const NODE_COLOR_CLASSES: Record<NodeColorKey, string> = {
  green:
    "from-green-400 to-green-500 border-green-600 shadow-green-200 dark:from-green-500 dark:to-green-600 dark:border-green-800 dark:shadow-green-950/60",
  blue: "from-blue-400 to-blue-500 border-blue-600 shadow-blue-200 dark:from-blue-500 dark:to-blue-600 dark:border-blue-800 dark:shadow-blue-950/60",
  amber:
    "from-amber-400 to-amber-500 border-amber-600 shadow-amber-200 dark:from-amber-500 dark:to-amber-600 dark:border-amber-800 dark:shadow-amber-950/60",
  purple:
    "from-purple-400 to-purple-500 border-purple-600 shadow-purple-200 dark:from-purple-500 dark:to-purple-600 dark:border-purple-800 dark:shadow-purple-950/60",
  rose: "from-rose-400 to-rose-500 border-rose-600 shadow-rose-200 dark:from-rose-500 dark:to-rose-600 dark:border-rose-800 dark:shadow-rose-950/60",
  cyan: "from-cyan-400 to-cyan-500 border-cyan-600 shadow-cyan-200 dark:from-cyan-500 dark:to-cyan-600 dark:border-cyan-800 dark:shadow-cyan-950/60",
  orange:
    "from-orange-400 to-orange-500 border-orange-600 shadow-orange-200 dark:from-orange-500 dark:to-orange-600 dark:border-orange-800 dark:shadow-orange-950/60",
  teal: "from-teal-400 to-teal-500 border-teal-600 shadow-teal-200 dark:from-teal-500 dark:to-teal-600 dark:border-teal-800 dark:shadow-teal-950/60",
};

export const NODE_COLOR_OPTIONS: Array<{
  value: NodeColorKey;
  label: string;
  swatchClass: string;
}> = [
  { value: "green", label: "Vert", swatchClass: "bg-green-500" },
  { value: "blue", label: "Bleu", swatchClass: "bg-blue-500" },
  { value: "amber", label: "Ambre", swatchClass: "bg-amber-500" },
  { value: "orange", label: "Orange", swatchClass: "bg-orange-500" },
  { value: "rose", label: "Rouge", swatchClass: "bg-rose-500" },
  { value: "purple", label: "Violet", swatchClass: "bg-purple-500" },
  { value: "cyan", label: "Cyan", swatchClass: "bg-cyan-500" },
  { value: "teal", label: "Sarcelle", swatchClass: "bg-teal-500" },
];

export interface SectorPresetSuggestion {
  title: string;
  subtitle: string;
  theme: SectorTheme;
  icon: ProgressionIconKey;
  sceneryKind: SectorSceneryKind;
}

export const SECTOR_PRESET_SUGGESTIONS: SectorPresetSuggestion[] = [
  {
    title: "Protection",
    subtitle: "Sécuriser la zone et supprimer le danger",
    theme: "sky",
    icon: "shield",
    sceneryKind: "cones",
  },
  {
    title: "Alerte",
    subtitle: "Transmettre un message clair aux secours",
    theme: "amber",
    icon: "phone",
    sceneryKind: "station",
  },
  {
    title: "Gestes d'urgences",
    subtitle: "Agir face aux détresses vitales",
    theme: "rose",
    icon: "heart",
    sceneryKind: "cross",
  },
  {
    title: "Transport (relevage / brancardage)",
    subtitle: "Immobiliser, relever et évacuer en sécurité",
    theme: "indigo",
    icon: "ambulance",
    sceneryKind: "cones",
  },
  {
    title: "Bilan & Surveillance",
    subtitle: "Observer la victime et suivre ses constantes",
    theme: "cyan",
    icon: "stethoscope",
    sceneryKind: "clouds",
  },
  {
    title: "Maîtrise & Validation",
    subtitle: "Synthèse des réflexes et mise en pratique",
    theme: "emerald",
    icon: "award",
    sceneryKind: "trees",
  },
];

export function parseRoadStyle(value: string | null | undefined): RoadStyle {
  return (ROAD_STYLE_VALUES as readonly string[]).includes(value ?? "")
    ? (value as RoadStyle)
    : "asphalt";
}

export function defaultVehicleStyleForLevel(
  level: string | null | undefined
): VehicleStyle {
  return level === "PSE1" || level === "PSE2" ? "ambulance" : "rescuer";
}

export function parseVehicleStyle(
  value: string | null | undefined,
  level?: string | null
): VehicleStyle {
  return (VEHICLE_STYLE_VALUES as readonly string[]).includes(value ?? "")
    ? (value as VehicleStyle)
    : defaultVehicleStyleForLevel(level);
}

export function parseSectorTheme(
  value: string | null | undefined
): SectorTheme {
  return (SECTOR_THEME_VALUES as readonly string[]).includes(value ?? "")
    ? (value as SectorTheme)
    : "sky";
}

export function parseSectorScenery(
  value: string | null | undefined
): SectorSceneryKind {
  return (SCENERY_KIND_VALUES as readonly string[]).includes(value ?? "")
    ? (value as SectorSceneryKind)
    : "auto";
}

export function parseNodeScenery(
  value: string | null | undefined
): NodeSceneryKind | null {
  return (NODE_SCENERY_VALUES as readonly string[]).includes(value ?? "")
    ? (value as NodeSceneryKind)
    : null;
}

export function parseProgressionIcon(
  value: string | null | undefined
): ProgressionIconKey | null {
  return (PROGRESSION_ICON_VALUES as readonly string[]).includes(value ?? "")
    ? (value as ProgressionIconKey)
    : null;
}

export function parseNodeColor(
  value: string | null | undefined
): NodeColorKey | null {
  return (NODE_COLOR_VALUES as readonly string[]).includes(value ?? "")
    ? (value as NodeColorKey)
    : null;
}
