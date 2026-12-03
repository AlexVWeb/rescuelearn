-- CreateTable
CREATE TABLE "OrganismeDocumentTemplate" (
    "id" TEXT NOT NULL,
    "organismeId" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "layout" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "OrganismeDocumentTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrganismeTemplateAsset" (
    "id" TEXT NOT NULL,
    "organismeId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrganismeTemplateAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrganismeDocumentTemplate_organismeId_templateKey_key" ON "OrganismeDocumentTemplate"("organismeId", "templateKey");
CREATE INDEX "OrganismeDocumentTemplate_organismeId_idx" ON "OrganismeDocumentTemplate"("organismeId");
CREATE INDEX "OrganismeTemplateAsset_organismeId_idx" ON "OrganismeTemplateAsset"("organismeId");

-- AddForeignKey
ALTER TABLE "OrganismeDocumentTemplate" ADD CONSTRAINT "OrganismeDocumentTemplate_organismeId_fkey" FOREIGN KEY ("organismeId") REFERENCES "Organisme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrganismeDocumentTemplate" ADD CONSTRAINT "OrganismeDocumentTemplate_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrganismeTemplateAsset" ADD CONSTRAINT "OrganismeTemplateAsset_organismeId_fkey" FOREIGN KEY ("organismeId") REFERENCES "Organisme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS
ALTER TABLE "OrganismeDocumentTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganismeTemplateAsset" ENABLE ROW LEVEL SECURITY;
