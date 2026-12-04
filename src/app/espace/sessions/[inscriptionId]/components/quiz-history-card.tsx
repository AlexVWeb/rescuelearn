import Link from "next/link";
import dayjs from "dayjs";
import { ChevronRight, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  QUIZ_PURPOSE_LABELS,
  type PortalQuizHistoryItem,
} from "@/lib/training/quiz-schemas";

interface QuizHistoryCardProps {
  inscriptionId: string;
  items: PortalQuizHistoryItem[];
}

export function QuizHistoryCard({
  inscriptionId,
  items,
}: QuizHistoryCardProps) {
  if (items.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-4 w-4" aria-hidden="true" />
          Mes quiz de la session
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/espace/sessions/${inscriptionId}/quiz/${item.id}`}
                className="hover:bg-muted/40 flex items-center justify-between gap-3 p-3 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-medium">
                    {item.label || item.quizTitle}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {item.purpose ? QUIZ_PURPOSE_LABELS[item.purpose] : "Quiz"}
                    {item.finishedAt
                      ? ` · ${dayjs(item.finishedAt).format("DD/MM HH:mm")}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant={item.passed ? "success" : "secondary"}
                    className="tabular-nums"
                  >
                    {item.correctCount}/{item.totalQuestions} (
                    {item.accuracyPercent}%)
                  </Badge>
                  <ChevronRight className="text-muted-foreground h-4 w-4" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
