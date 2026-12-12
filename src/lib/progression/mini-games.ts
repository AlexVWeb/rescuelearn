import { z } from "zod";
import {
  SPEED_BONUS_XP,
  targetSecOf,
  type MiniGameConfig,
} from "./mini-games-schema";

// Mini-jeux de progression : schémas, vue joueur sans solution, correction et
// bonus de vitesse. Module pur, partagé par le serveur, le player et l'admin.
export * from "./mini-games-schema";

// --- Vue joueur -----------------------------------------------------------

export type PlayerItem = { id: string; text: string };

export type PlayerMiniGame =
  | {
      kind: "ORDERING";
      prompt: string;
      targetSec: number;
      items: PlayerItem[];
      hasIntruder: boolean;
    }
  | {
      kind: "MATCHING";
      prompt: string;
      targetSec: number;
      left: PlayerItem[];
      right: PlayerItem[];
    }
  | {
      kind: "BUCKET_SORT";
      prompt: string;
      targetSec: number;
      buckets: { id: string; label: string }[];
      cards: PlayerItem[];
    };

export type MiniGameRole = "step" | "left" | "right" | "card";

/**
 * Fabrique l'id opaque d'un élément. Le texte en fait partie : si l'admin
 * modifie le jeu pendant une tentative, les anciens ids ne valent plus rien.
 */
export type IdFor = (role: MiniGameRole, index: number, text: string) => string;

// Trier par id opaque revient à mélanger, de façon reproductible
function shuffledById(items: PlayerItem[]): PlayerItem[] {
  return [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function orderingIds(
  config: Extract<MiniGameConfig, { kind: "ORDERING" }>,
  idFor: IdFor
) {
  const steps = config.steps.map((t, i) => ({
    id: idFor("step", i, t),
    text: t,
  }));
  const intruder = config.intruder
    ? {
        id: idFor("step", config.steps.length, config.intruder.text),
        text: config.intruder.text,
      }
    : null;
  return { steps, intruder };
}

function matchingIds(
  config: Extract<MiniGameConfig, { kind: "MATCHING" }>,
  idFor: IdFor
) {
  return {
    left: config.pairs.map((p, i) => ({
      id: idFor("left", i, p.left),
      text: p.left,
    })),
    right: config.pairs.map((p, i) => ({
      id: idFor("right", i, p.right),
      text: p.right,
    })),
  };
}

function cardIds(
  config: Extract<MiniGameConfig, { kind: "BUCKET_SORT" }>,
  idFor: IdFor
) {
  return config.cards.map((c, i) => ({
    id: idFor("card", i, c.text),
    text: c.text,
  }));
}

export function buildPlayerGame(
  config: MiniGameConfig,
  idFor: IdFor
): PlayerMiniGame {
  const base = { prompt: config.prompt, targetSec: targetSecOf(config) };
  switch (config.kind) {
    case "ORDERING": {
      const { steps, intruder } = orderingIds(config, idFor);
      return {
        kind: "ORDERING",
        ...base,
        items: shuffledById(intruder ? [...steps, intruder] : steps),
        hasIntruder: intruder !== null,
      };
    }
    case "MATCHING": {
      const { left, right } = matchingIds(config, idFor);
      return {
        kind: "MATCHING",
        ...base,
        left: shuffledById(left),
        right: shuffledById(right),
      };
    }
    case "BUCKET_SORT":
      return {
        kind: "BUCKET_SORT",
        ...base,
        buckets: config.buckets.map((b) => ({ id: b.id, label: b.label })),
        cards: shuffledById(cardIds(config, idFor)),
      };
  }
}

// --- Réponses et correction -----------------------------------------------

const answerId = z.string().min(1).max(64);

export const miniGameAnswerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("ORDERING"),
    order: z.array(answerId).max(7),
    excludedId: answerId.optional(),
  }),
  z.object({
    kind: z.literal("MATCHING"),
    pairs: z.array(z.tuple([answerId, answerId])).max(5),
  }),
  z.object({
    kind: z.literal("BUCKET_SORT"),
    placements: z
      .array(
        z.object({ cardId: answerId, bucketId: z.string().min(1).max(20) })
      )
      .max(12),
  }),
]);

export type MiniGameAnswer = z.infer<typeof miniGameAnswerSchema>;

export type MiniGameSolution =
  | {
      kind: "ORDERING";
      order: string[];
      intruderId: string | null;
      intruderExplanation: string | null;
      explanation: string | null;
    }
  | { kind: "MATCHING"; pairs: [string, string][]; explanation: string | null }
  | {
      kind: "BUCKET_SORT";
      placements: { cardId: string; bucketId: string }[];
      cardExplanations: Record<string, string>;
      explanation: string | null;
    };

export type MiniGameGrade =
  | { valid: false }
  | { valid: true; isCorrect: boolean; solution: MiniGameSolution };

const INVALID: MiniGameGrade = { valid: false };

// Chaque id une seule fois, tous connus
function isPermutationOf(
  ids: string[],
  allowed: Set<string>,
  expectedLength: number
) {
  return (
    ids.length === expectedLength &&
    new Set(ids).size === ids.length &&
    ids.every((id) => allowed.has(id))
  );
}

export function gradeMiniGame(
  config: MiniGameConfig,
  answer: MiniGameAnswer,
  idFor: IdFor
): MiniGameGrade {
  const explanation = config.explanation || null;

  if (config.kind === "ORDERING" && answer.kind === "ORDERING") {
    const { steps, intruder } = orderingIds(config, idFor);
    const all = new Set(
      [...steps, ...(intruder ? [intruder] : [])].map((s) => s.id)
    );
    const excluded = answer.excludedId ?? null;
    if ((intruder === null) !== (excluded === null)) return INVALID;
    if (excluded !== null && !all.has(excluded)) return INVALID;
    const remaining = new Set([...all].filter((id) => id !== excluded));
    if (!isPermutationOf(answer.order, remaining, remaining.size))
      return INVALID;

    const correctOrder = steps.map((s) => s.id);
    return {
      valid: true,
      isCorrect:
        excluded === (intruder?.id ?? null) &&
        answer.order.every((id, i) => id === correctOrder[i]),
      solution: {
        kind: "ORDERING",
        order: correctOrder,
        intruderId: intruder?.id ?? null,
        intruderExplanation: config.intruder?.explanation ?? null,
        explanation,
      },
    };
  }

  if (config.kind === "MATCHING" && answer.kind === "MATCHING") {
    const { left, right } = matchingIds(config, idFor);
    const leftIds = left.map((l) => l.id);
    const rightIds = right.map((r) => r.id);
    const n = config.pairs.length;
    if (
      !isPermutationOf(
        answer.pairs.map((p) => p[0]),
        new Set(leftIds),
        n
      ) ||
      !isPermutationOf(
        answer.pairs.map((p) => p[1]),
        new Set(rightIds),
        n
      )
    ) {
      return INVALID;
    }
    return {
      valid: true,
      isCorrect: answer.pairs.every(
        ([l, r]) => leftIds.indexOf(l) === rightIds.indexOf(r)
      ),
      solution: {
        kind: "MATCHING",
        pairs: leftIds.map((id, i) => [id, rightIds[i]] as [string, string]),
        explanation,
      },
    };
  }

  if (config.kind === "BUCKET_SORT" && answer.kind === "BUCKET_SORT") {
    const ids = cardIds(config, idFor).map((c) => c.id);
    const bucketIds = new Set(config.buckets.map((b) => b.id));
    if (
      !isPermutationOf(
        answer.placements.map((p) => p.cardId),
        new Set(ids),
        ids.length
      ) ||
      !answer.placements.every((p) => bucketIds.has(p.bucketId))
    ) {
      return INVALID;
    }
    const cardExplanations: Record<string, string> = {};
    config.cards.forEach((c, i) => {
      if (c.explanation) cardExplanations[ids[i]] = c.explanation;
    });
    return {
      valid: true,
      isCorrect: answer.placements.every(
        (p) => config.cards[ids.indexOf(p.cardId)].bucketId === p.bucketId
      ),
      solution: {
        kind: "BUCKET_SORT",
        placements: config.cards.map((c, i) => ({
          cardId: ids[i],
          bucketId: c.bucketId,
        })),
        cardExplanations,
        explanation,
      },
    };
  }

  return INVALID;
}

// --- Bonus de vitesse -----------------------------------------------------

export function earnsSpeedBonus(
  isCorrect: boolean,
  durationMs: number | null,
  targetSec: number
): boolean {
  return isCorrect && durationMs !== null && durationMs <= targetSec * 1000;
}

export function speedBonusXp(
  games: { isCorrect: boolean; durationMs: number | null; targetSec: number }[]
): number {
  return (
    games.filter((g) => earnsSpeedBonus(g.isCorrect, g.durationMs, g.targetSec))
      .length * SPEED_BONUS_XP
  );
}

// --- Ids locaux (aperçu admin, tests) -------------------------------------

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, "0");
}

// Pas de secret : à n'utiliser que là où la solution est déjà connue (aperçu)
export function localIdFor(salt: string): IdFor {
  return (role, index, text) => fnv1a(`${salt}|${role}|${index}|${text}`);
}
