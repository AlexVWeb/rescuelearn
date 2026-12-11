-- AlterTable
ALTER TABLE "ProgressionAttemptAnswer" ADD COLUMN "durationMs" INTEGER;

-- CreateTable
CREATE TABLE "ProgressionGameRun" (
    "attemptId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgressionGameRun_pkey" PRIMARY KEY ("attemptId","exerciseId")
);

-- CreateIndex
CREATE INDEX "ProgressionGameRun_exerciseId_idx" ON "ProgressionGameRun"("exerciseId");

-- AddForeignKey
ALTER TABLE "ProgressionGameRun" ADD CONSTRAINT "ProgressionGameRun_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "ProgressionAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionGameRun" ADD CONSTRAINT "ProgressionGameRun_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ProgressionNodeExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS deny-all comme les autres tables public (cf. 20261006170000_enable_rls_all_public_tables).
ALTER TABLE "ProgressionGameRun" ENABLE ROW LEVEL SECURITY;
