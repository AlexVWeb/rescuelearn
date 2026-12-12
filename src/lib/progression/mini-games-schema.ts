import { z } from "zod";

// Schémas Zod, constantes, brouillons admin et conversion IA pour les mini-jeux.

export const MINI_GAME_KINDS = ["ORDERING", "MATCHING", "BUCKET_SORT"] as const;
export type MiniGameKind = (typeof MINI_GAME_KINDS)[number];

export const MINI_GAME_LABELS: Record<MiniGameKind, string> = {
  ORDERING: "Chrono-Procédure",
  MATCHING: "Duos Secouristes",
  BUCKET_SORT: "Trieur Réflexe",
};

export const DEFAULT_TARGET_SEC: Record<MiniGameKind, number> = {
  ORDERING: 20,
  MATCHING: 25,
  BUCKET_SORT: 30,
};

export const SPEED_BONUS_XP = 5;

const text = z
  .string()
  .trim()
  .min(1, "Texte requis")
  .max(200, "200 caractères maximum");

const normalized = (value: string) => value.trim().toLowerCase();
const allDistinct = (values: string[]) =>
  new Set(values.map(normalized)).size === values.length;

const common = {
  prompt: z.string().trim().min(1, "Consigne requise").max(300),
  explanation: z.string().trim().max(1000).optional(),
  targetSec: z.number().int().min(5).max(300).optional(),
};

const orderingSchema = z
  .object({
    kind: z.literal("ORDERING"),
    ...common,
    steps: z.array(text).min(4, "4 étapes minimum").max(6, "6 étapes maximum"),
    intruder: z
      .object({
        text,
        explanation: z
          .string()
          .trim()
          .min(1, "Explication de l'intrus requise")
          .max(500),
      })
      .optional(),
  })
  .refine(
    (c) => allDistinct([...c.steps, ...(c.intruder ? [c.intruder.text] : [])]),
    { message: "Chaque étape (et l'intrus) doit être unique", path: ["steps"] }
  );

const matchingSchema = z
  .object({
    kind: z.literal("MATCHING"),
    ...common,
    pairs: z
      .array(z.object({ left: text, right: text }))
      .min(4, "4 paires minimum")
      .max(5, "5 paires maximum"),
  })
  .refine(
    (c) =>
      allDistinct(c.pairs.map((p) => p.left)) &&
      allDistinct(c.pairs.map((p) => p.right)),
    {
      message: "Chaque élément d'une colonne doit être unique",
      path: ["pairs"],
    }
  );

const bucketSortSchema = z
  .object({
    kind: z.literal("BUCKET_SORT"),
    ...common,
    buckets: z
      .array(z.object({ id: z.string().min(1).max(20), label: text }))
      .min(2, "2 catégories minimum")
      .max(3, "3 catégories maximum"),
    cards: z
      .array(
        z.object({
          text,
          bucketId: z.string().min(1),
          explanation: z.string().trim().max(500).optional(),
        })
      )
      .min(6, "6 cartes minimum")
      .max(12, "12 cartes maximum"),
  })
  .refine(
    (c) =>
      allDistinct(c.buckets.map((b) => b.id)) &&
      allDistinct(c.buckets.map((b) => b.label)),
    { message: "Catégories en double", path: ["buckets"] }
  )
  .refine((c) => allDistinct(c.cards.map((card) => card.text)), {
    message: "Cartes en double",
    path: ["cards"],
  })
  .refine(
    (c) =>
      c.cards.every((card) => c.buckets.some((b) => b.id === card.bucketId)),
    { message: "Chaque carte doit avoir une catégorie", path: ["cards"] }
  )
  .refine(
    (c) =>
      c.buckets.every((b) => c.cards.some((card) => card.bucketId === b.id)),
    {
      message: "Chaque catégorie doit contenir au moins une carte",
      path: ["buckets"],
    }
  );

export const miniGameConfigSchema = z.discriminatedUnion("kind", [
  orderingSchema,
  matchingSchema,
  bucketSortSchema,
]);

export type MiniGameConfig = z.infer<typeof miniGameConfigSchema>;

export function parseMiniGameConfig(value: unknown): MiniGameConfig | null {
  const result = miniGameConfigSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function targetSecOf(config: MiniGameConfig): number {
  return config.targetSec ?? DEFAULT_TARGET_SEC[config.kind];
}

// Brouillon de départ pour le builder admin (volontairement invalide : à remplir)
export function emptyMiniGameConfig(kind: MiniGameKind): MiniGameConfig {
  switch (kind) {
    case "ORDERING":
      return { kind, prompt: "", steps: ["", "", "", ""] };
    case "MATCHING":
      return {
        kind,
        prompt: "",
        pairs: Array.from({ length: 4 }, () => ({ left: "", right: "" })),
      };
    case "BUCKET_SORT":
      return {
        kind,
        prompt: "",
        buckets: [
          { id: "b0", label: "" },
          { id: "b1", label: "" },
        ],
        cards: Array.from({ length: 6 }, (_, i) => ({
          text: "",
          bucketId: i % 2 ? "b1" : "b0",
        })),
      };
  }
}

// Premier problème lisible, pour l'admin
export function miniGameConfigIssue(config: unknown): string | null {
  const res = miniGameConfigSchema.safeParse(config);
  return res.success
    ? null
    : (res.error.issues[0]?.message ?? "Configuration invalide");
}

// Forme plate renvoyée par Gemini (pas d'union dans ses schémas)
export type AiMiniGame = {
  kind?: string;
  prompt?: string;
  explanation?: string;
  steps?: string[];
  intruderText?: string;
  intruderExplanation?: string;
  pairs?: { left?: string; right?: string }[];
  buckets?: string[];
  cards?: { text?: string; bucketIndex?: number; explanation?: string }[];
};

const filled = (value?: string) => (value?.trim() ? value.trim() : undefined);

export function fromAiMiniGame(
  raw: AiMiniGame | undefined
): MiniGameConfig | null {
  if (!raw) return null;
  const explanation = filled(raw.explanation);
  const base = {
    prompt: raw.prompt ?? "",
    ...(explanation ? { explanation } : {}),
  };

  switch (raw.kind) {
    case "ORDERING": {
      const intruderText = filled(raw.intruderText);
      const intruderExplanation = filled(raw.intruderExplanation);
      return parseMiniGameConfig({
        kind: "ORDERING",
        ...base,
        steps: raw.steps ?? [],
        ...(intruderText && intruderExplanation
          ? {
              intruder: {
                text: intruderText,
                explanation: intruderExplanation,
              },
            }
          : {}),
      });
    }
    case "MATCHING":
      return parseMiniGameConfig({
        kind: "MATCHING",
        ...base,
        pairs: (raw.pairs ?? []).map((p) => ({
          left: p.left ?? "",
          right: p.right ?? "",
        })),
      });
    case "BUCKET_SORT":
      return parseMiniGameConfig({
        kind: "BUCKET_SORT",
        ...base,
        buckets: (raw.buckets ?? []).map((label, i) => ({
          id: `b${i}`,
          label,
        })),
        cards: (raw.cards ?? []).map((c) => {
          const cardExplanation = filled(c.explanation);
          return {
            text: c.text ?? "",
            bucketId: `b${c.bucketIndex ?? -1}`,
            ...(cardExplanation ? { explanation: cardExplanation } : {}),
          };
        }),
      });
    default:
      return null;
  }
}
