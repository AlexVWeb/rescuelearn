import { describe, it, expect } from "vitest";
import {
  parseMiniGameConfig,
  miniGameConfigSchema,
  targetSecOf,
  buildPlayerGame,
  gradeMiniGame,
  localIdFor,
  speedBonusXp,
  SPEED_BONUS_XP,
  emptyMiniGameConfig,
  miniGameConfigIssue,
  fromAiMiniGame,
  type MiniGameConfig,
  type IdFor,
} from "./mini-games";

export const ordering: MiniGameConfig = {
  kind: "ORDERING",
  prompt: "Remets dans l'ordre la conduite à tenir",
  steps: ["Protéger", "Alerter", "Compressions", "DAE"],
  intruder: {
    text: "Donner à boire",
    explanation: "Jamais de boisson à une victime traumatisée.",
  },
};

export const matching: MiniGameConfig = {
  kind: "MATCHING",
  prompt: "Relie chaque signe à sa détresse",
  pairs: [
    { left: "Cyanose", right: "Respiratoire" },
    { left: "Pâleur, pouls rapide", right: "Circulatoire" },
    { left: "Pupilles asymétriques", right: "Neurologique" },
    { left: "Sueurs, marbrures", right: "Choc" },
  ],
};

export const sorting: MiniGameConfig = {
  kind: "BUCKET_SORT",
  prompt: "Plaie grave ou plaie simple ?",
  buckets: [
    { id: "b0", label: "Plaie grave" },
    { id: "b1", label: "Plaie simple" },
  ],
  cards: [
    { text: "Plaie à l'abdomen", bucketId: "b0" },
    { text: "Écorchure au genou", bucketId: "b1" },
    { text: "Plaie avec corps étranger", bucketId: "b0" },
    { text: "Petite coupure au doigt", bucketId: "b1" },
    { text: "Morsure de chien au visage", bucketId: "b0" },
    {
      text: "Égratignure superficielle",
      bucketId: "b1",
      explanation: "Nettoyer, protéger.",
    },
  ],
};

describe("miniGameConfigSchema", () => {
  it.each([ordering, matching, sorting])("accepts a valid $kind", (config) => {
    expect(parseMiniGameConfig(config)).toEqual(config);
  });

  it("rejects fewer than 4 steps", () => {
    expect(
      parseMiniGameConfig({ ...ordering, steps: ["A", "B", "C"] })
    ).toBeNull();
  });

  it("rejects an intruder that duplicates a step", () => {
    expect(
      parseMiniGameConfig({
        ...ordering,
        intruder: { text: "alerter", explanation: "x" },
      })
    ).toBeNull();
  });

  it("rejects duplicated right-hand values", () => {
    const pairs = matching.kind === "MATCHING" ? [...matching.pairs] : [];
    pairs[1] = { left: "Autre", right: "Respiratoire" };
    expect(parseMiniGameConfig({ ...matching, pairs })).toBeNull();
  });

  it("rejects a card pointing to an unknown bucket", () => {
    const cards = sorting.kind === "BUCKET_SORT" ? [...sorting.cards] : [];
    cards[0] = { text: "Plaie à l'abdomen", bucketId: "nope" };
    expect(parseMiniGameConfig({ ...sorting, cards })).toBeNull();
  });

  it("rejects a bucket without any card", () => {
    const cards =
      sorting.kind === "BUCKET_SORT"
        ? sorting.cards.map((c) => ({ ...c, bucketId: "b0" }))
        : [];
    expect(parseMiniGameConfig({ ...sorting, cards })).toBeNull();
  });

  it("returns French issue messages for the admin form", () => {
    const res = miniGameConfigSchema.safeParse({ ...ordering, steps: ["A"] });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0].message).toBe("4 étapes minimum");
  });

  it("uses the default target time per kind", () => {
    expect(targetSecOf(ordering)).toBe(20);
    expect(targetSecOf({ ...matching, targetSec: 12 })).toBe(12);
  });

  it("starts admin drafts invalid with a readable issue", () => {
    expect(miniGameConfigIssue(emptyMiniGameConfig("ORDERING"))).toBe(
      "Consigne requise"
    );
    expect(miniGameConfigIssue(emptyMiniGameConfig("MATCHING"))).toBe(
      "Consigne requise"
    );
    expect(miniGameConfigIssue(emptyMiniGameConfig("BUCKET_SORT"))).toBe(
      "Consigne requise"
    );
    expect(miniGameConfigIssue(ordering)).toBeNull();
  });
});

const idFor: IdFor = localIdFor("seed");

function textsOf(items: { id: string; text: string }[]) {
  return items.map((i) => i.text);
}

describe("buildPlayerGame", () => {
  it("never exposes the solution", () => {
    for (const config of [ordering, matching, sorting]) {
      const json = JSON.stringify(buildPlayerGame(config, idFor));
      expect(json).not.toContain("bucketId");
      expect(json).not.toContain("explanation");
      expect(json).not.toContain("Jamais de boisson");
    }
  });

  it("mixes the intruder with the steps and shuffles them", () => {
    const game = buildPlayerGame(ordering, idFor);
    if (game.kind !== "ORDERING") throw new Error();
    expect(game.hasIntruder).toBe(true);
    expect(textsOf(game.items).sort()).toEqual(
      ["Protéger", "Alerter", "Compressions", "DAE", "Donner à boire"].sort()
    );
  });

  it("is deterministic for the same idFor", () => {
    expect(buildPlayerGame(matching, idFor)).toEqual(
      buildPlayerGame(matching, idFor)
    );
  });
});

describe("gradeMiniGame — ORDERING", () => {
  const game = buildPlayerGame(ordering, idFor);
  if (game.kind !== "ORDERING") throw new Error();
  const idOf = (t: string) => game.items.find((i) => i.text === t)!.id;
  const correctOrder = ["Protéger", "Alerter", "Compressions", "DAE"].map(idOf);

  it("accepts the right order with the intruder excluded", () => {
    const res = gradeMiniGame(
      ordering,
      {
        kind: "ORDERING",
        order: correctOrder,
        excludedId: idOf("Donner à boire"),
      },
      idFor
    );
    expect(res).toMatchObject({ valid: true, isCorrect: true });
    if (res.valid && res.solution.kind === "ORDERING") {
      expect(res.solution.order).toEqual(correctOrder);
      expect(res.solution.intruderId).toBe(idOf("Donner à boire"));
    }
  });

  it("fails when a real step is excluded", () => {
    const order = [...correctOrder.slice(1), idOf("Donner à boire")];
    const res = gradeMiniGame(
      ordering,
      { kind: "ORDERING", order, excludedId: correctOrder[0] },
      idFor
    );
    expect(res).toMatchObject({ valid: true, isCorrect: false });
  });

  it("fails on a wrong order", () => {
    const order = [correctOrder[1], correctOrder[0], ...correctOrder.slice(2)];
    const res = gradeMiniGame(
      ordering,
      { kind: "ORDERING", order, excludedId: idOf("Donner à boire") },
      idFor
    );
    expect(res).toMatchObject({ valid: true, isCorrect: false });
  });

  it.each([
    ["missing exclusion", { order: correctOrder }],
    ["incomplete order", { order: correctOrder.slice(1), excludedId: "x" }],
    [
      "unknown id",
      { order: [...correctOrder.slice(1), "zzz"], excludedId: correctOrder[0] },
    ],
    [
      "duplicated id",
      {
        order: [correctOrder[0], ...correctOrder.slice(0, 3)],
        excludedId: correctOrder[3],
      },
    ],
  ])("rejects %s", (_, partial) => {
    expect(
      gradeMiniGame(ordering, { kind: "ORDERING", ...partial }, idFor)
    ).toEqual({ valid: false });
  });

  it("rejects an answer built for another attempt", () => {
    const other = localIdFor("other-attempt");
    expect(
      gradeMiniGame(
        ordering,
        {
          kind: "ORDERING",
          order: correctOrder,
          excludedId: idOf("Donner à boire"),
        },
        other
      )
    ).toEqual({ valid: false });
  });

  it("rejects an exclusion when there is no intruder", () => {
    const noIntruder = { ...ordering, intruder: undefined };
    expect(
      gradeMiniGame(
        noIntruder,
        {
          kind: "ORDERING",
          order: correctOrder.slice(1),
          excludedId: correctOrder[0],
        },
        idFor
      )
    ).toEqual({ valid: false });
  });
});

describe("gradeMiniGame — MATCHING", () => {
  const game = buildPlayerGame(matching, idFor);
  if (game.kind !== "MATCHING" || matching.kind !== "MATCHING")
    throw new Error();
  const left = (t: string) => game.left.find((i) => i.text === t)!.id;
  const right = (t: string) => game.right.find((i) => i.text === t)!.id;
  const goodPairs = matching.pairs.map(
    (p) => [left(p.left), right(p.right)] as [string, string]
  );

  it("accepts all correct pairs in any order", () => {
    const res = gradeMiniGame(
      matching,
      { kind: "MATCHING", pairs: [...goodPairs].reverse() },
      idFor
    );
    expect(res).toMatchObject({ valid: true, isCorrect: true });
  });

  it("fails with two swapped pairs", () => {
    const pairs = goodPairs.map((p) => [...p] as [string, string]);
    [pairs[0][1], pairs[1][1]] = [pairs[1][1], pairs[0][1]];
    expect(
      gradeMiniGame(matching, { kind: "MATCHING", pairs }, idFor)
    ).toMatchObject({
      valid: true,
      isCorrect: false,
    });
  });

  it("rejects an incomplete or duplicated matching", () => {
    expect(
      gradeMiniGame(
        matching,
        { kind: "MATCHING", pairs: goodPairs.slice(1) },
        idFor
      )
    ).toEqual({ valid: false });
    const dup = [...goodPairs.slice(1), goodPairs[1]];
    expect(
      gradeMiniGame(matching, { kind: "MATCHING", pairs: dup }, idFor)
    ).toEqual({
      valid: false,
    });
  });
});

describe("gradeMiniGame — BUCKET_SORT", () => {
  const game = buildPlayerGame(sorting, idFor);
  if (game.kind !== "BUCKET_SORT" || sorting.kind !== "BUCKET_SORT")
    throw new Error();
  const card = (t: string) => game.cards.find((c) => c.text === t)!.id;
  const good = sorting.cards.map((c) => ({
    cardId: card(c.text),
    bucketId: c.bucketId,
  }));

  it("accepts a correct sort and returns card explanations", () => {
    const res = gradeMiniGame(
      sorting,
      { kind: "BUCKET_SORT", placements: good },
      idFor
    );
    expect(res).toMatchObject({ valid: true, isCorrect: true });
    if (res.valid && res.solution.kind === "BUCKET_SORT") {
      expect(
        res.solution.cardExplanations[card("Égratignure superficielle")]
      ).toBe("Nettoyer, protéger.");
    }
  });

  it("fails when one card is misplaced", () => {
    const placements = good.map((p, i) =>
      i === 0 ? { ...p, bucketId: "b1" } : p
    );
    expect(
      gradeMiniGame(sorting, { kind: "BUCKET_SORT", placements }, idFor)
    ).toMatchObject({
      valid: true,
      isCorrect: false,
    });
  });

  it("rejects an unknown bucket or a missing card", () => {
    const unknown = good.map((p, i) =>
      i === 0 ? { ...p, bucketId: "zz" } : p
    );
    expect(
      gradeMiniGame(
        sorting,
        { kind: "BUCKET_SORT", placements: unknown },
        idFor
      )
    ).toEqual({
      valid: false,
    });
    expect(
      gradeMiniGame(
        sorting,
        { kind: "BUCKET_SORT", placements: good.slice(1) },
        idFor
      )
    ).toEqual({ valid: false });
  });
});

it("rejects an answer of another kind", () => {
  expect(
    gradeMiniGame(ordering, { kind: "MATCHING", pairs: [] }, idFor)
  ).toEqual({
    valid: false,
  });
});

describe("speedBonusXp", () => {
  it("rewards only correct games under the target time", () => {
    expect(
      speedBonusXp([
        { isCorrect: true, durationMs: 10_000, targetSec: 20 },
        { isCorrect: true, durationMs: 25_000, targetSec: 20 },
        { isCorrect: false, durationMs: 5_000, targetSec: 20 },
        { isCorrect: true, durationMs: null, targetSec: 20 },
      ])
    ).toBe(SPEED_BONUS_XP);
  });
});

describe("fromAiMiniGame", () => {
  it("builds a bucket sort from labels and bucket indexes", () => {
    const config = fromAiMiniGame({
      kind: "BUCKET_SORT",
      prompt: "Grave ou simple ?",
      buckets: ["Grave", "Simple"],
      cards: [
        { text: "a", bucketIndex: 0 },
        { text: "b", bucketIndex: 1 },
        { text: "c", bucketIndex: 0 },
        { text: "d", bucketIndex: 1 },
        { text: "e", bucketIndex: 0 },
        { text: "f", bucketIndex: 1, explanation: "ok" },
      ],
    });
    expect(config?.kind).toBe("BUCKET_SORT");
    if (config?.kind === "BUCKET_SORT") {
      expect(config.buckets).toEqual([
        { id: "b0", label: "Grave" },
        { id: "b1", label: "Simple" },
      ]);
      expect(config.cards[5]).toEqual({
        text: "f",
        bucketId: "b1",
        explanation: "ok",
      });
    }
  });

  it("keeps the intruder only when it has an explanation", () => {
    const base = { kind: "ORDERING", prompt: "p", steps: ["a", "b", "c", "d"] };
    const withoutExpl = fromAiMiniGame({ ...base, intruderText: "x" });
    expect(withoutExpl).not.toBeNull();
    expect(
      withoutExpl?.kind === "ORDERING" && withoutExpl.intruder
    ).toBeUndefined();
    expect(
      fromAiMiniGame({ ...base, intruderText: "x", intruderExplanation: "y" })
    ).toMatchObject({ intruder: { text: "x", explanation: "y" } });
  });

  it("builds a matching game from AI output", () => {
    const config = fromAiMiniGame({
      kind: "MATCHING",
      prompt: "Relie",
      pairs: [
        { left: "A", right: "1" },
        { left: "B", right: "2" },
        { left: "C", right: "3" },
        { left: "D", right: "4" },
      ],
    });
    expect(config?.kind).toBe("MATCHING");
  });

  it("returns null for an invalid or unknown game", () => {
    expect(
      fromAiMiniGame({ kind: "MATCHING", prompt: "p", pairs: [] })
    ).toBeNull();
    expect(fromAiMiniGame({ kind: "QUIZ" })).toBeNull();
    expect(fromAiMiniGame(undefined)).toBeNull();
  });
});
