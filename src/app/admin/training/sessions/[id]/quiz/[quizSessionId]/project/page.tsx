import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/site";
import {
  requireQuizSessionForHost,
  serializeHostLiveSnapshot,
} from "@/app/admin/training/actions/quiz-auth";
import { ProjectionView } from "../../../components/quiz/projection-view";

export const dynamic = "force-dynamic";

export default async function QuizProjectionPage({
  params,
}: {
  params: Promise<{ id: string; quizSessionId: string }>;
}) {
  const { id, quizSessionId } = await params;

  let snapshot;
  try {
    const { quizSession } = await requireQuizSessionForHost(quizSessionId);
    if (quizSession.trainingSessionId !== id) notFound();
    snapshot = serializeHostLiveSnapshot(quizSession);
  } catch {
    notFound();
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || SITE_URL).replace(
    /\/$/,
    ""
  );
  const portalUrl = `${baseUrl}/espace`;

  return <ProjectionView initialSnapshot={snapshot} portalUrl={portalUrl} />;
}
