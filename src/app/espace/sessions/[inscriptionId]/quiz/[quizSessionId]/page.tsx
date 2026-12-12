import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getTraineeInscription, requireTrainee } from "@/lib/trainee-session";
import { joinTrainingQuizAction } from "@/app/espace/quiz-actions";
import { EspaceHeader } from "../../../../components/espace-header";
import { TraineeQuizClient } from "./components/trainee-quiz-client";

export const dynamic = "force-dynamic";

export default async function EspaceQuizSessionPage({
  params,
}: {
  params: Promise<{ inscriptionId: string; quizSessionId: string }>;
}) {
  const { inscriptionId, quizSessionId } = await params;
  const access = await requireTrainee();
  const inscription = await getTraineeInscription(access, inscriptionId);
  if (!inscription) notFound();

  const result = await joinTrainingQuizAction(inscription.id, quizSessionId);

  return (
    <>
      <EspaceHeader organisme={inscription.trainingSession.organisme} />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-12 sm:px-6 sm:pt-6">
        {result.ok ? (
          <TraineeQuizClient
            inscriptionId={inscription.id}
            initialSnapshot={result.data}
          />
        ) : (
          <Card>
            <CardContent className="space-y-4 p-6 text-center">
              <p className="text-base font-semibold">Quiz indisponible</p>
              <p className="text-muted-foreground text-sm">{result.error}</p>
              <Button asChild variant="outline">
                <Link href={`/espace/sessions/${inscription.id}`}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Retour à ma formation
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </>
  );
}
