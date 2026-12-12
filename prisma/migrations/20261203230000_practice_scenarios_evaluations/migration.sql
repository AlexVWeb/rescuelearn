-- CreateTable
CREATE TABLE "PracticeScenario" (
    "id" TEXT NOT NULL,
    "trainingSessionId" TEXT NOT NULL,
    "createdById" TEXT,
    "groupId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "theme" TEXT NOT NULL,
    "description" TEXT,
    "expectedCriteria" JSONB,
    "targetTechniqueIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeScenario_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PracticeEvaluation" (
    "id" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "evaluatorId" TEXT,
    "role" TEXT,
    "status" TEXT NOT NULL DEFAULT 'brouillon',
    "sectionResults" JSONB NOT NULL DEFAULT '{}',
    "validatedTechniqueIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "globalObservation" TEXT,
    "evaluatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeEvaluation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TraineePracticeFollowUp" (
    "id" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "attendedAllPhases" BOOLEAN,
    "performedAllWorkshops" BOOLEAN,
    "participatedInScenario" BOOLEAN,
    "primaryScenarioTheme" TEXT,
    "certificateDelivered" BOOLEAN,
    "workshopTechniqueIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allTechniquesValidated" BOOLEAN,
    "fiseObservations" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TraineePracticeFollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PracticeScenario_trainingSessionId_position_idx" ON "PracticeScenario"("trainingSessionId", "position");
CREATE INDEX "PracticeScenario_createdById_idx" ON "PracticeScenario"("createdById");
CREATE INDEX "PracticeScenario_groupId_idx" ON "PracticeScenario"("groupId");

CREATE UNIQUE INDEX "PracticeEvaluation_scenarioId_inscriptionId_key" ON "PracticeEvaluation"("scenarioId", "inscriptionId");
CREATE INDEX "PracticeEvaluation_inscriptionId_idx" ON "PracticeEvaluation"("inscriptionId");
CREATE INDEX "PracticeEvaluation_evaluatorId_idx" ON "PracticeEvaluation"("evaluatorId");

CREATE UNIQUE INDEX "TraineePracticeFollowUp_inscriptionId_key" ON "TraineePracticeFollowUp"("inscriptionId");
CREATE INDEX "TraineePracticeFollowUp_updatedById_idx" ON "TraineePracticeFollowUp"("updatedById");

-- AddForeignKey
ALTER TABLE "PracticeScenario" ADD CONSTRAINT "PracticeScenario_trainingSessionId_fkey" FOREIGN KEY ("trainingSessionId") REFERENCES "TrainingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PracticeScenario" ADD CONSTRAINT "PracticeScenario_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PracticeScenario" ADD CONSTRAINT "PracticeScenario_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "TrainingGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PracticeEvaluation" ADD CONSTRAINT "PracticeEvaluation_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "PracticeScenario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PracticeEvaluation" ADD CONSTRAINT "PracticeEvaluation_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "Inscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PracticeEvaluation" ADD CONSTRAINT "PracticeEvaluation_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TraineePracticeFollowUp" ADD CONSTRAINT "TraineePracticeFollowUp_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "Inscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TraineePracticeFollowUp" ADD CONSTRAINT "TraineePracticeFollowUp_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE "PracticeScenario" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PracticeEvaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TraineePracticeFollowUp" ENABLE ROW LEVEL SECURITY;
