"use client";

import { useMemo, useState } from "react";
import { Eye, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MiniGameBoard } from "@/components/mini-games/mini-game-board";
import {
  buildPlayerGame,
  gradeMiniGame,
  localIdFor,
  type MiniGameAnswer,
  type MiniGameConfig,
  type MiniGameGrade,
} from "@/lib/progression/mini-games";

// Correction locale, aucune action serveur : la solution est déjà connue ici
export function MiniGamePreviewDialog({
  config,
  disabled,
}: {
  config: MiniGameConfig;
  disabled?: boolean;
}) {
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<MiniGameAnswer | null>(null);
  const [grade, setGrade] = useState<MiniGameGrade | null>(null);
  const idFor = useMemo(() => localIdFor(`preview-${round}`), [round]);
  const game = useMemo(() => buildPlayerGame(config, idFor), [config, idFor]);

  const replay = () => {
    setRound((r) => r + 1);
    setAnswer(null);
    setGrade(null);
  };

  return (
    <Dialog onOpenChange={(open) => open && replay()}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={disabled}>
          <Eye className="h-4 w-4" /> Aperçu joueur
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Aperçu joueur</DialogTitle>
        </DialogHeader>
        <MiniGameBoard
          key={round}
          game={game}
          solution={grade?.valid ? grade.solution : null}
          onAnswerChange={setAnswer}
        />
        {grade?.valid ? (
          <div className="flex items-center justify-between">
            <span className="text-sm font-black">
              {grade.isCorrect ? "✅ Réussi" : "❌ Raté"}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={replay}>
              <RotateCw className="h-4 w-4" /> Rejouer
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            disabled={!answer}
            onClick={() =>
              answer && setGrade(gradeMiniGame(config, answer, idFor))
            }
          >
            Valider
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
