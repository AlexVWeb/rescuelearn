-- CreateEnum
CREATE TYPE "QuizSessionPurpose" AS ENUM ('POSITIONING', 'REVISION', 'EVALUATION');

-- CreateEnum
CREATE TYPE "QuizPacingMode" AS ENUM ('HOST_CONTROLLED', 'AUTO');

-- AlterTable
ALTER TABLE "QuizSession"
  ADD COLUMN "purpose" "QuizSessionPurpose",
  ADD COLUMN "label" TEXT,
  ADD COLUMN "groupId" TEXT,
  ADD COLUMN "pacingMode" "QuizPacingMode" NOT NULL DEFAULT 'AUTO',
  ADD COLUMN "currentQuestionRevealedAt" TIMESTAMP(3),
  ADD COLUMN "pausedAt" TIMESTAMP(3),
  ADD COLUMN "pausedRemainingMs" INTEGER,
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "finishedAt" TIMESTAMP(3),
  ADD COLUMN "showLeaderboardToTrainees" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "anonymousProjection" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "QuizSession_trainingSessionId_createdAt_idx" ON "QuizSession"("trainingSessionId", "createdAt");
CREATE INDEX "QuizSession_hostId_idx" ON "QuizSession"("hostId");
CREATE INDEX "QuizSession_groupId_idx" ON "QuizSession"("groupId");
CREATE INDEX "QuizSession_status_updatedAt_idx" ON "QuizSession"("status", "updatedAt");

CREATE UNIQUE INDEX "QuizParticipant_sessionId_traineeId_key" ON "QuizParticipant"("sessionId", "traineeId");
CREATE INDEX "QuizParticipant_traineeId_idx" ON "QuizParticipant"("traineeId");

CREATE INDEX "QuizAnswer_questionId_idx" ON "QuizAnswer"("questionId");

-- AddForeignKey
ALTER TABLE "QuizSession"
  ADD CONSTRAINT "QuizSession_groupId_fkey"
  FOREIGN KEY ("groupId") REFERENCES "TrainingGroup"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- ==========================================
-- SUPABASE REALTIME & MULTI-TENANT RLS
-- ==========================================
-- Isolation stricte par organisme via le JWT signe par /api/realtime/token
-- (claims: role=authenticated, organisme_id, is_super_admin).
-- Le role `anon` reste totalement bloque (deny-all + privileges revoques).

ALTER TABLE public."QuizSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."QuizParticipant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."QuizAnswer" ENABLE ROW LEVEL SECURITY;

ALTER TABLE public."QuizSession" REPLICA IDENTITY FULL;
ALTER TABLE public."QuizParticipant" REPLICA IDENTITY FULL;
ALTER TABLE public."QuizAnswer" REPLICA IDENTITY FULL;

CREATE OR REPLACE FUNCTION public.realtime_can_read_quiz_session(p_session_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public."QuizSession" qs
    JOIN public."TrainingSession" ts ON ts."id" = qs."trainingSessionId"
    WHERE qs."id" = p_session_id
      AND (
        coalesce((current_setting('request.jwt.claims', true)::jsonb ->> 'is_super_admin')::boolean, false)
        OR ts."organismeId" = (current_setting('request.jwt.claims', true)::jsonb ->> 'organisme_id')
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.realtime_can_read_quiz_participant(p_participant_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public."QuizParticipant" qp
    WHERE qp."id" = p_participant_id
      AND public.realtime_can_read_quiz_session(qp."sessionId")
  );
$$;

REVOKE ALL ON FUNCTION public.realtime_can_read_quiz_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.realtime_can_read_quiz_participant(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.realtime_can_read_quiz_session(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.realtime_can_read_quiz_participant(text) TO authenticated;

DROP POLICY IF EXISTS "realtime_authenticated_read_quiz_session" ON public."QuizSession";
CREATE POLICY "realtime_authenticated_read_quiz_session"
  ON public."QuizSession"
  FOR SELECT
  TO authenticated
  USING (public.realtime_can_read_quiz_session("id"));

DROP POLICY IF EXISTS "realtime_authenticated_read_quiz_participant" ON public."QuizParticipant";
CREATE POLICY "realtime_authenticated_read_quiz_participant"
  ON public."QuizParticipant"
  FOR SELECT
  TO authenticated
  USING (public.realtime_can_read_quiz_session("sessionId"));

DROP POLICY IF EXISTS "realtime_authenticated_read_quiz_answer" ON public."QuizAnswer";
CREATE POLICY "realtime_authenticated_read_quiz_answer"
  ON public."QuizAnswer"
  FOR SELECT
  TO authenticated
  USING (public.realtime_can_read_quiz_participant("participantId"));

-- Ajout idempotent des tables a la publication supabase_realtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public."QuizSession";
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public."QuizParticipant";
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public."QuizAnswer";
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
