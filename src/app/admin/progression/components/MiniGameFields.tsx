"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MiniGameConfig } from "@/lib/progression/mini-games";

export function OrderingFields({
  config,
  onChange,
}: {
  config: Extract<MiniGameConfig, { kind: "ORDERING" }>;
  onChange: (c: MiniGameConfig) => void;
}) {
  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= config.steps.length) return;
    const next = [...config.steps];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...config, steps: next });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Étapes (dans l&apos;ordre correct, 4 à 6)</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={config.steps.length >= 6}
            onClick={() =>
              onChange({ ...config, steps: [...config.steps, ""] })
            }
          >
            <Plus className="h-3.5 w-3.5" /> Étape
          </Button>
        </div>
        <div className="space-y-2">
          {config.steps.map((step, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className="text-muted-foreground w-5 text-center text-xs font-bold">
                {i + 1}.
              </span>
              <Input
                value={step}
                onChange={(e) =>
                  onChange({
                    ...config,
                    steps: config.steps.map((s, j) =>
                      j === i ? e.target.value : s
                    ),
                  })
                }
                placeholder={`Étape ${i + 1}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={i === 0}
                onClick={() => moveStep(i, -1)}
                aria-label="Monter l'étape"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={i === config.steps.length - 1}
                onClick={() => moveStep(i, 1)}
                aria-label="Descendre l'étape"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={config.steps.length <= 4}
                onClick={() =>
                  onChange({
                    ...config,
                    steps: config.steps.filter((_, j) => j !== i),
                  })
                }
                aria-label="Supprimer l'étape"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="ordering-intruder-switch">
            Ajouter un intrus (geste dangereux ou inutile)
          </Label>
          <Switch
            id="ordering-intruder-switch"
            checked={Boolean(config.intruder)}
            onCheckedChange={(checked) =>
              onChange({
                ...config,
                intruder: checked ? { text: "", explanation: "" } : undefined,
              })
            }
          />
        </div>
        {config.intruder && (
          <div className="grid gap-2 pt-2">
            <Input
              value={config.intruder.text}
              onChange={(e) =>
                onChange({
                  ...config,
                  intruder: { ...config.intruder!, text: e.target.value },
                })
              }
              placeholder="Geste à écarter"
            />
            <Textarea
              value={config.intruder.explanation}
              onChange={(e) =>
                onChange({
                  ...config,
                  intruder: {
                    ...config.intruder!,
                    explanation: e.target.value,
                  },
                })
              }
              placeholder="Pourquoi ce geste est-il dangereux ou inutile ?"
              rows={2}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function MatchingFields({
  config,
  onChange,
}: {
  config: Extract<MiniGameConfig, { kind: "MATCHING" }>;
  onChange: (c: MiniGameConfig) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Paires à relier (4 à 5)</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={config.pairs.length >= 5}
          onClick={() =>
            onChange({
              ...config,
              pairs: [...config.pairs, { left: "", right: "" }],
            })
          }
        >
          <Plus className="h-3.5 w-3.5" /> Paire
        </Button>
      </div>
      <div className="space-y-2">
        {config.pairs.map((pair, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <Input
              value={pair.left}
              onChange={(e) =>
                onChange({
                  ...config,
                  pairs: config.pairs.map((p, j) =>
                    j === i ? { ...p, left: e.target.value } : p
                  ),
                })
              }
              placeholder="Élément gauche"
            />
            <span className="text-muted-foreground text-xs font-bold">↔</span>
            <Input
              value={pair.right}
              onChange={(e) =>
                onChange({
                  ...config,
                  pairs: config.pairs.map((p, j) =>
                    j === i ? { ...p, right: e.target.value } : p
                  ),
                })
              }
              placeholder="Élément droit"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={config.pairs.length <= 4}
              onClick={() =>
                onChange({
                  ...config,
                  pairs: config.pairs.filter((_, j) => j !== i),
                })
              }
              aria-label="Supprimer la paire"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BucketSortFields({
  config,
  onChange,
}: {
  config: Extract<MiniGameConfig, { kind: "BUCKET_SORT" }>;
  onChange: (c: MiniGameConfig) => void;
}) {
  const removeBucket = (bucketId: string) => {
    const remaining = config.buckets.filter((b) => b.id !== bucketId);
    const fallbackId = remaining[0]?.id ?? "b0";
    onChange({
      ...config,
      buckets: remaining,
      cards: config.cards.map((c) =>
        c.bucketId === bucketId ? { ...c, bucketId: fallbackId } : c
      ),
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Catégories (2 à 3)</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={config.buckets.length >= 3}
            onClick={() => {
              const used = new Set(config.buckets.map((b) => b.id));
              const nextId =
                ["b0", "b1", "b2"].find((id) => !used.has(id)) ??
                `b${config.buckets.length}`;
              onChange({
                ...config,
                buckets: [...config.buckets, { id: nextId, label: "" }],
              });
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Catégorie
          </Button>
        </div>
        <div className="space-y-2">
          {config.buckets.map((bucket, i) => (
            <div key={bucket.id} className="flex items-center gap-1.5">
              <Input
                value={bucket.label}
                onChange={(e) =>
                  onChange({
                    ...config,
                    buckets: config.buckets.map((b, j) =>
                      j === i ? { ...b, label: e.target.value } : b
                    ),
                  })
                }
                placeholder={`Catégorie ${i + 1}`}
              />
              {config.buckets.length > 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeBucket(bucket.id)}
                  aria-label="Supprimer la catégorie"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Cartes à trier (6 à 12)</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={config.cards.length >= 12}
            onClick={() =>
              onChange({
                ...config,
                cards: [
                  ...config.cards,
                  { text: "", bucketId: config.buckets[0]?.id ?? "b0" },
                ],
              })
            }
          >
            <Plus className="h-3.5 w-3.5" /> Carte
          </Button>
        </div>
        <div className="space-y-2">
          {config.cards.map((card, i) => (
            <div
              key={i}
              className="grid gap-1.5 rounded-lg border p-2 sm:grid-cols-[1fr_140px_1fr_auto]"
            >
              <Input
                value={card.text}
                onChange={(e) =>
                  onChange({
                    ...config,
                    cards: config.cards.map((c, j) =>
                      j === i ? { ...c, text: e.target.value } : c
                    ),
                  })
                }
                placeholder={`Carte ${i + 1}`}
              />
              <Select
                value={card.bucketId}
                onValueChange={(bucketId) =>
                  onChange({
                    ...config,
                    cards: config.cards.map((c, j) =>
                      j === i ? { ...c, bucketId } : c
                    ),
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Catégorie" />
                </SelectTrigger>
                <SelectContent>
                  {config.buckets.map((b, bIdx) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.label.trim() || `Catégorie ${bIdx + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={card.explanation ?? ""}
                onChange={(e) =>
                  onChange({
                    ...config,
                    cards: config.cards.map((c, j) =>
                      j === i
                        ? { ...c, explanation: e.target.value || undefined }
                        : c
                    ),
                  })
                }
                placeholder="Explication (optionnel)"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={config.cards.length <= 6}
                onClick={() =>
                  onChange({
                    ...config,
                    cards: config.cards.filter((_, j) => j !== i),
                  })
                }
                aria-label="Supprimer la carte"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
