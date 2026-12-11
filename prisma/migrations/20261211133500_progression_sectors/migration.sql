-- AlterTable
ALTER TABLE "ProgressionTree"
    ADD COLUMN "roadStyle" TEXT NOT NULL DEFAULT 'asphalt',
    ADD COLUMN "showScenery" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "showVehicle" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "vehicleStyle" TEXT NOT NULL DEFAULT 'rescuer';

-- Par défaut, les niveaux en équipe (PSE1/PSE2) utilisent l'ambulance Rescuy
UPDATE "ProgressionTree"
SET "vehicleStyle" = 'ambulance'
WHERE "level" IN ('PSE1', 'PSE2');

-- CreateTable
CREATE TABLE "ProgressionSector" (
    "id" TEXT NOT NULL,
    "treeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "theme" TEXT NOT NULL DEFAULT 'sky',
    "icon" TEXT NOT NULL DEFAULT 'shield',
    "sceneryKind" TEXT NOT NULL DEFAULT 'auto',
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgressionSector_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "ProgressionNode"
    ADD COLUMN "sectorId" TEXT,
    ADD COLUMN "icon" TEXT,
    ADD COLUMN "color" TEXT,
    ADD COLUMN "sceneryKind" TEXT;

-- CreateIndex
CREATE INDEX "ProgressionSector_treeId_order_idx" ON "ProgressionSector"("treeId", "order");

-- CreateIndex
CREATE INDEX "ProgressionNode_sectorId_idx" ON "ProgressionNode"("sectorId");

-- AddForeignKey
ALTER TABLE "ProgressionSector" ADD CONSTRAINT "ProgressionSector_treeId_fkey" FOREIGN KEY ("treeId") REFERENCES "ProgressionTree"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressionNode" ADD CONSTRAINT "ProgressionNode_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "ProgressionSector"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS deny-all comme les autres tables public (cf. 20261006170000_enable_rls_all_public_tables).
ALTER TABLE "ProgressionSector" ENABLE ROW LEVEL SECURITY;
