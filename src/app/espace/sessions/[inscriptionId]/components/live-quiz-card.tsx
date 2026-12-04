import Link from "next/link";
import { Play, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  QUIZ_PURPOSE_LABELS,
  type ActivePortalQuizView,
} from "@/lib/training/quiz-schemas";
import { ACTION_BUTTON_CLASS, ActionShell } from "./action-shell";

interface LiveQuizCardProps {
  inscriptionId: string;
  quiz: ActivePortalQuizView;
  /** En carte principale (ActionShell) ou en carte secondaire si émargement ouvert. */
  variant?: "primary" | "secondary";
}

export function LiveQuizCard({
  inscriptionId,
  quiz,
  variant = "primary",
}: LiveQuizCardProps) {
  const href = `/espace/sessions/${inscriptionId}/quiz/${quiz.id}`;
  const title = quiz.label || quiz.quizTitle;
  const purposeLabel = quiz.purpose
    ? QUIZ_PURPOSE_LABELS[quiz.purpose]
    : "Quiz";
  const ctaLabel = quiz.alreadyJoined
    ? "Reprendre le quiz"
    : "Rejoindre le quiz en 1 clic";

  if (variant === "secondary") {
    return (
      <Card className="border-primary/40 bg-primary/[0.03]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-primary flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Radio className="h-3.5 w-3.5 motion-safe:animate-pulse" />
              Quiz en direct · {purposeLabel}
            </p>
            <p className="font-semibold">{title}</p>
            <p className="text-muted-foreground text-xs">
              {quiz.questionCount} questions · Votre profil stagiaire est
              reconnu automatiquement.
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link href={href}>
              <Play className="mr-2 h-4 w-4" aria-hidden="true" />
              {ctaLabel}
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <ActionShell
      eyebrow={`Quiz en direct · ${purposeLabel}`}
      title={title}
      description={
        quiz.status === "LOBBY"
          ? `${quiz.questionCount} questions · Le formateur ouvre le salon. Rejoignez sans créer de pseudo.`
          : `${quiz.questionCount} questions · Le quiz est en cours.`
      }
    >
      <Button asChild className={ACTION_BUTTON_CLASS}>
        <Link href={href}>
          <Play className="h-4 w-4" aria-hidden="true" />
          {ctaLabel}
        </Link>
      </Button>
    </ActionShell>
  );
}
