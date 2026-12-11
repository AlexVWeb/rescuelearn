"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  X,
  Heart,
  Check,
  AlertCircle,
  ArrowRight,
  RotateCw,
  Volume2,
  VolumeX,
  BookOpen,
  Zap,
} from "lucide-react";
import {
  answerExerciseAction,
  answerMiniGameAction,
  submitNodeCompletionAction,
} from "@/app/actions/progression-player-actions";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MarkdownContent } from "@/components/markdown-content";
import { PlaySessionExercise } from "@/types/progression";
import { VideoExercise } from "./video-exercise";
import { MiniGameExercise } from "./mini-game-exercise";
import type {
  MiniGameAnswer,
  MiniGameSolution,
} from "@/lib/progression/mini-games";
import { QuestionReferenceLink } from "@/components/question-reference-link";
import {
  openReferencielPdf,
  pageFromReference,
  type QuestionReference,
} from "@/lib/open-referenciel-pdf";
import { markNodeJustCompleted } from "@/app/player/components/learning-path/celebration";

interface PlaySessionClientProps {
  sessionData: {
    attemptId: string;
    nodeId: string;
    title: string;
    xpReward: number;
    hearts: number;
    exercises: PlaySessionExercise[];
  };
}

export default function PlaySessionClient({
  sessionData,
}: PlaySessionClientProps) {
  const { attemptId, title, exercises } = sessionData;
  const [currentIndex, setCurrentIndex] = useState(0);

  // Game states
  const [hearts, setHearts] = useState(sessionData.hearts);
  const [isFinished, setIsFinished] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [result, setResult] = useState<{
    xpGained: number;
    speedBonusXp: number;
    score: number;
    alreadyCompleted: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Exercise validation state
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(
    null
  );
  const [isAnswered, setIsAnswered] = useState(false);
  const [feedback, setFeedback] = useState<{
    correctAnswerIndex: number;
    explanation: string | null;
    reference: QuestionReference | null;
  } | null>(null);
  const [miniGameAnswer, setMiniGameAnswer] = useState<MiniGameAnswer | null>(
    null
  );
  const [miniGameResult, setMiniGameResult] = useState<{
    isCorrect: boolean;
    solution: MiniGameSolution;
    speedBonus: number;
  } | null>(null);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  // Vidéos validées par le serveur (visionnage complet)
  const [watchedVideoIds, setWatchedVideoIds] = useState(
    () =>
      new Set(exercises.filter((ex) => ex.video?.completed).map((ex) => ex.id))
  );

  const router = useRouter();

  const currentExercise = exercises[currentIndex];
  const isVideoPending =
    currentExercise?.type === "VIDEO" &&
    Boolean(currentExercise.video) &&
    !watchedVideoIds.has(currentExercise.id);
  const progressPercent =
    exercises.length > 0 ? (currentIndex / exercises.length) * 100 : 100;

  const playSound = (type: "correct" | "incorrect" | "success" | "click") => {
    if (!soundEnabled) return;
    try {
      const ctx = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      )();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "correct") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === "incorrect") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.frequency.setValueAtTime(110, ctx.currentTime + 0.1);
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === "success") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16); // G5
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.24); // C6
        osc.stop(ctx.currentTime + 0.45);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      }
    } catch {
      // Audio fallback
    }
  };

  const handleValidateAnswer = async () => {
    if (selectedOptionIdx === null || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await answerExerciseAction({
        attemptId,
        exerciseId: currentExercise.id,
        optionIndex: selectedOptionIdx,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || "Erreur de validation.");
        if (res.error === "Plus de vies disponibles.") setIsGameOver(true);
        return;
      }
      setIsAnswered(true);
      setFeedback({
        correctAnswerIndex: res.data.correctAnswerIndex,
        explanation: res.data.explanation,
        reference: res.data.reference,
      });
      setHearts(res.data.hearts);
      playSound(res.data.isCorrect ? "correct" : "incorrect");
      if (!res.data.isCorrect && res.data.hearts <= 0) setIsGameOver(true);
    } catch {
      toast.error("Une erreur inattendue est survenue.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleValidateMiniGame = async () => {
    if (!miniGameAnswer || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await answerMiniGameAction({
        attemptId,
        exerciseId: currentExercise.id,
        answer: miniGameAnswer,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || "Erreur de validation.");
        if (res.error === "Plus de vies disponibles.") setIsGameOver(true);
        return;
      }
      setIsAnswered(true);
      setMiniGameResult({
        isCorrect: res.data.isCorrect,
        solution: res.data.solution,
        speedBonus: res.data.speedBonus,
      });
      setHearts(res.data.hearts);
      playSound(res.data.isCorrect ? "correct" : "incorrect");
      if (!res.data.isCorrect) navigator.vibrate?.(80);
      if (!res.data.isCorrect && res.data.hearts <= 0) setIsGameOver(true);
    } catch {
      toast.error("Une erreur inattendue est survenue.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (isSubmitting) return;
    playSound("click");
    setSelectedOptionIdx(null);
    setIsAnswered(false);
    setFeedback(null);
    setMiniGameAnswer(null);
    setMiniGameResult(null);
    setIsCardFlipped(false);

    if (currentIndex + 1 < exercises.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Fin de leçon : le serveur calcule le score à partir des réponses notées
      setIsSubmitting(true);
      try {
        const res = await submitNodeCompletionAction(attemptId);
        if (res.success && res.data) {
          setResult({
            xpGained: res.data.xpGained,
            speedBonusXp: res.data.speedBonusXp ?? 0,
            score: res.data.score,
            alreadyCompleted: res.data.alreadyCompleted,
          });
          setIsFinished(true);
          playSound("success");
        } else {
          toast.error(res.error || "Erreur de validation.");
        }
      } catch {
        toast.error("Une erreur inattendue est survenue.");
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (isGameOver) {
    return (
      <div className="mx-auto flex min-h-[85vh] max-w-md flex-col items-center justify-center space-y-6 p-6 text-center">
        <div className="animate-bounce text-6xl">💔</div>
        <h2 className="text-2xl font-black text-red-600 dark:text-rose-400">
          Plus de vies !
        </h2>
        <p className="text-sm leading-relaxed text-gray-500 dark:text-slate-400">
          Ne vous découragez pas, le secourisme demande de l'entraînement.
          Révisez vos fiches et réessayez : une vie se recharge toutes les 4
          heures.
        </p>
        <Button
          className="w-full rounded-2xl bg-blue-600 py-6 font-bold text-white hover:bg-blue-700"
          onClick={() => router.push("/player/progresser")}
        >
          Retourner au parcours
        </Button>
      </div>
    );
  }

  if (isFinished && result) {
    return (
      <div className="animate-fade-in mx-auto flex min-h-[85vh] max-w-md flex-col items-center justify-center space-y-6 p-6 text-center">
        <div className="animate-bounce text-6xl">🎉</div>
        <div>
          <h2 className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
            Leçon complétée !
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            {title}
          </p>
        </div>
        <div className="flex w-full items-center justify-around rounded-2xl border border-amber-100 bg-amber-50 p-4 dark:border-amber-800/60 dark:bg-amber-950/40">
          <div className="text-center">
            {result.alreadyCompleted ? (
              <>
                <span className="block text-2xl font-black text-amber-600 dark:text-amber-300">
                  ✓
                </span>
                <span className="text-xs font-bold tracking-widest text-gray-500 uppercase dark:text-slate-400">
                  Bloc déjà validé
                </span>
              </>
            ) : (
              <>
                <span className="block text-2xl font-black text-amber-600 dark:text-amber-300">
                  +{result.xpGained}
                </span>
                <span className="text-xs font-bold tracking-widest text-gray-500 uppercase dark:text-slate-400">
                  XP gagnés
                </span>
                {result.speedBonusXp > 0 && (
                  <span className="mt-1 flex items-center justify-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <Zap className="h-3 w-3" aria-hidden /> dont +
                    {result.speedBonusXp} XP réflexe
                  </span>
                )}
              </>
            )}
          </div>
          <div className="h-8 w-px bg-amber-200 dark:bg-amber-800/60" />
          <div className="text-center">
            <span className="block text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {result.score}%
            </span>
            <span className="text-xs font-bold tracking-widest text-gray-500 uppercase dark:text-slate-400">
              Précision
            </span>
          </div>
        </div>
        <Button
          className="w-full rounded-2xl bg-emerald-600 py-6 font-bold text-white hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600"
          onClick={() => {
            if (!result.alreadyCompleted) {
              markNodeJustCompleted(sessionData.nodeId);
            }
            router.push("/player/progresser");
          }}
        >
          Continuer l'aventure
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[90vh] max-w-2xl flex-col justify-between px-4 py-6">
      {/* Top Header Session Bar */}
      <header className="flex items-center justify-between gap-4 border-b pb-4 dark:border-slate-800">
        <button
          onClick={() => router.push("/player/progresser")}
          className="rounded-lg p-1 text-gray-400 hover:text-gray-600 dark:text-slate-400 dark:hover:text-slate-200"
          aria-label="Quitter la leçon"
        >
          <X className="h-6 w-6" />
        </button>

        {/* Progress Bar */}
        <div className="h-3 flex-1 overflow-hidden rounded-full border border-gray-200/50 bg-gray-100 dark:border-slate-700 dark:bg-slate-800">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-300"
          />
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 font-bold text-red-500 dark:text-rose-400">
            <Heart className="h-5 w-5 fill-current" />
            <span className="text-sm">{hearts}</span>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="rounded-lg p-1 text-gray-400 hover:text-gray-600 dark:text-slate-400 dark:hover:text-slate-200"
            aria-label={soundEnabled ? "Couper le son" : "Activer le son"}
          >
            {soundEnabled ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <VolumeX className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      {/* Main interactive area */}
      <main className="my-8 flex flex-1 flex-col justify-center">
        {/* MICRO_COURSE TYPE */}
        {currentExercise.type === "MICRO_COURSE" && (
          <div className="animate-fade-in space-y-4">
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200">
              <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-black tracking-wider uppercase">
                Concept clé
              </span>
            </div>
            <h2 className="text-2xl font-black text-gray-900 dark:text-slate-100">
              {currentExercise.courseTitle}
            </h2>
            <div className="prose max-w-none rounded-3xl border bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <MarkdownContent content={currentExercise.courseContent || ""} />
            </div>
          </div>
        )}

        {/* QUIZ_QUESTION TYPE */}
        {currentExercise.type === "QUIZ_QUESTION" && (
          <div className="animate-fade-in space-y-6">
            <h3 className="text-xl leading-tight font-black text-gray-900 dark:text-slate-100">
              {currentExercise.question?.text}
            </h3>

            <div className="grid gap-3">
              {currentExercise.question?.options.map(
                (opt: { id?: string | number; text: string }, idx: number) => {
                  const isSelected = selectedOptionIdx === idx;
                  const isCorrectAnswer = idx === feedback?.correctAnswerIndex;

                  return (
                    <button
                      key={opt.id || idx}
                      disabled={isAnswered}
                      onClick={() => {
                        setSelectedOptionIdx(idx);
                        playSound("click");
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-2xl border-2 p-4 text-left text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-blue-400",
                        isSelected
                          ? "border-blue-500 bg-blue-50/50 text-blue-900 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-100"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500",
                        isAnswered &&
                          isCorrectAnswer &&
                          "border-green-500 bg-green-50 text-green-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200",
                        isAnswered &&
                          isSelected &&
                          !isCorrectAnswer &&
                          "border-red-500 bg-red-50 text-red-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200"
                      )}
                    >
                      <span>{opt.text}</span>
                      {isAnswered && isCorrectAnswer && (
                        <Check className="h-5 w-5 text-green-600 dark:text-emerald-400" />
                      )}
                      {isAnswered && isSelected && !isCorrectAnswer && (
                        <AlertCircle className="h-5 w-5 text-red-600 dark:text-rose-400" />
                      )}
                    </button>
                  );
                }
              )}
            </div>

            {/* Explanation box after submit */}
            {isAnswered && (feedback?.explanation || feedback?.reference) && (
              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs leading-relaxed text-blue-900 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-100">
                {feedback.explanation && (
                  <p>
                    <strong>💡 Explication :</strong>{" "}
                    <MarkdownContent
                      content={feedback.explanation}
                      inline
                      className="[&_strong]:font-extrabold"
                    />
                  </p>
                )}
                {feedback.reference && (
                  <QuestionReferenceLink
                    reference={feedback.reference}
                    className={cn("text-xs", feedback.explanation && "mt-3")}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* VIDEO TYPE */}
        {currentExercise.type === "VIDEO" && currentExercise.video && (
          <VideoExercise
            key={currentExercise.id}
            attemptId={attemptId}
            exerciseId={currentExercise.id}
            video={currentExercise.video}
            onCompleted={() => {
              playSound("correct");
              setWatchedVideoIds((prev) =>
                new Set(prev).add(currentExercise.id)
              );
            }}
          />
        )}

        {/* MINI_GAME TYPE */}
        {currentExercise.type === "MINI_GAME" && currentExercise.miniGame && (
          <div className="space-y-4">
            <MiniGameExercise
              key={currentExercise.id}
              attemptId={attemptId}
              exerciseId={currentExercise.id}
              game={currentExercise.miniGame}
              solution={miniGameResult?.solution ?? null}
              onAnswerChange={setMiniGameAnswer}
            />
            {miniGameResult && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-2xl p-3 text-sm font-black",
                  miniGameResult.isCorrect
                    ? "bg-green-50 text-green-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                    : "bg-red-50 text-red-800 dark:bg-rose-950/60 dark:text-rose-200"
                )}
              >
                {miniGameResult.isCorrect ? "Parfait !" : "Pas tout à fait…"}
                {miniGameResult.speedBonus > 0 && (
                  <span className="ml-auto flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Zap className="h-4 w-4" aria-hidden /> Réflexe ! +
                    {miniGameResult.speedBonus} XP
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* FLASHCARD TYPE */}
        {currentExercise.type === "FLASHCARD" && (
          <div className="animate-fade-in flex flex-col items-center justify-center space-y-6">
            <div
              className="h-72 w-full max-w-sm cursor-pointer [perspective:1000px]"
              onClick={() => {
                setIsCardFlipped(!isCardFlipped);
                playSound("click");
              }}
            >
              <div
                className={cn(
                  "relative h-full w-full rounded-3xl border-2 border-b-[8px] shadow-md transition-transform duration-500 [transform-style:preserve-3d] hover:shadow-lg",
                  isCardFlipped
                    ? "[transform:rotateY(180deg)] border-purple-500"
                    : "border-blue-500"
                )}
              >
                {/* Front Side */}
                <div className="absolute inset-0 flex h-full w-full flex-col justify-between rounded-2xl bg-white p-6 [backface-visibility:hidden] dark:bg-slate-900">
                  <span className="self-start rounded-full bg-blue-50 px-3 py-1 text-[10px] font-black tracking-widest text-blue-600 uppercase dark:bg-blue-950/80 dark:text-blue-300">
                    MÉMO : {currentExercise.flashcard?.theme}
                  </span>
                  <div className="py-4 text-center text-lg font-black text-gray-800 dark:text-slate-100">
                    Tapez pour révéler l'information...
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-gray-400 dark:text-slate-400">
                    <RotateCw className="animate-spin-slow h-4 w-4" /> Retourner
                  </div>
                </div>

                {/* Back Side */}
                <div className="absolute inset-0 flex h-full w-full [transform:rotateY(180deg)] flex-col justify-between rounded-2xl bg-purple-50 p-6 [backface-visibility:hidden] dark:bg-purple-950">
                  <span className="self-start rounded-full bg-purple-100 px-3 py-1 text-[10px] font-black tracking-widest text-purple-700 uppercase dark:bg-purple-900/80 dark:text-purple-200">
                    EXPLICATION
                  </span>
                  <div className="my-2 min-h-0 flex-1 overflow-y-auto px-1">
                    <div className="flex min-h-full flex-col justify-center">
                      <MarkdownContent
                        content={currentExercise.flashcard?.info || ""}
                        className="prose-card text-center text-sm leading-relaxed font-medium text-purple-950 dark:text-purple-100"
                      />
                    </div>
                  </div>
                  {currentExercise.flashcard?.pdfUrl ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        // Ne retourne pas la carte
                        e.stopPropagation();
                        openReferencielPdf(
                          currentExercise.flashcard!.pdfUrl!,
                          pageFromReference(
                            currentExercise.flashcard!.reference ?? ""
                          )
                        );
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1 text-center text-[10px] font-bold text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                    >
                      <BookOpen className="h-3 w-3" />
                      <span className="underline decoration-dotted">
                        Réf: {currentExercise.flashcard.reference}
                      </span>
                    </button>
                  ) : (
                    <div className="text-center text-[10px] font-bold text-purple-400 dark:text-purple-300">
                      Réf: {currentExercise.flashcard?.reference}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <p className="text-muted-foreground text-center text-xs">
              Mémorisez bien cette notion de secours puis passez à la suite.
            </p>
          </div>
        )}
      </main>

      {/* Action Footer Navigation */}
      <footer className="border-t pt-4 dark:border-slate-800">
        {currentExercise.type === "QUIZ_QUESTION" && !isAnswered ? (
          <Button
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-6 font-bold text-white hover:bg-blue-700"
            disabled={selectedOptionIdx === null || isSubmitting}
            onClick={handleValidateAnswer}
          >
            Valider la réponse
          </Button>
        ) : currentExercise.type === "MINI_GAME" && !isAnswered ? (
          <Button
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-6 font-bold text-white hover:bg-blue-700"
            disabled={!miniGameAnswer || isSubmitting}
            onClick={handleValidateMiniGame}
          >
            Valider
          </Button>
        ) : (
          <Button
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-6 font-bold text-white hover:bg-blue-700"
            disabled={isSubmitting || isVideoPending}
            title={
              isVideoPending
                ? "Regardez la vidéo jusqu'au bout pour continuer"
                : undefined
            }
            onClick={handleNext}
          >
            Continuer
            <ArrowRight className="h-5 w-5" />
          </Button>
        )}
      </footer>
    </div>
  );
}
