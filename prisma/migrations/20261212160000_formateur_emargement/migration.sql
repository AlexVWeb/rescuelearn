-- CreateTable
CREATE TABLE "FormateurEmargement" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'en_attente',
    "validationCode" TEXT,
    "codeSentAt" TIMESTAMP(3),
    "validatedAt" TIMESTAMP(3),
    "signedVia" TEXT,
    "signedById" TEXT,
    "formateurName" TEXT,
    "slotId" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormateurEmargement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FormateurEmargement_slotId_idx" ON "FormateurEmargement"("slotId");

-- CreateIndex
CREATE INDEX "FormateurEmargement_userId_idx" ON "FormateurEmargement"("userId");

-- CreateIndex
CREATE INDEX "FormateurEmargement_signedById_idx" ON "FormateurEmargement"("signedById");

-- CreateIndex
CREATE INDEX "FormateurEmargement_validationCode_idx" ON "FormateurEmargement"("validationCode");

-- CreateIndex
CREATE UNIQUE INDEX "FormateurEmargement_userId_slotId_key" ON "FormateurEmargement"("userId", "slotId");

-- AddForeignKey
ALTER TABLE "FormateurEmargement" ADD CONSTRAINT "FormateurEmargement_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormateurEmargement" ADD CONSTRAINT "FormateurEmargement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormateurEmargement" ADD CONSTRAINT "FormateurEmargement_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ==========================================
-- SUPABASE REALTIME & MULTI-TENANT RLS
-- ==========================================
-- Isolation stricte par organisme via la fonction realtime_can_read_emargement("slotId")
-- (JWT signe par /api/realtime/token avec organisme_id et is_super_admin).
-- Le role `anon` reste totalement bloque (deny-all + privileges revoques).

ALTER TABLE public."FormateurEmargement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."FormateurEmargement" REPLICA IDENTITY FULL;

REVOKE ALL ON TABLE public."FormateurEmargement" FROM PUBLIC;
REVOKE ALL ON TABLE public."FormateurEmargement" FROM anon;
GRANT SELECT ON TABLE public."FormateurEmargement" TO authenticated;

DROP POLICY IF EXISTS "realtime_authenticated_read_formateur_emargement" ON public."FormateurEmargement";
CREATE POLICY "realtime_authenticated_read_formateur_emargement"
  ON public."FormateurEmargement"
  FOR SELECT
  TO authenticated
  USING (public.realtime_can_read_emargement("slotId"));

-- Ajout idempotent de la table a la publication supabase_realtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public."FormateurEmargement";
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
