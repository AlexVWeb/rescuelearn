-- Durcissement RLS multi-tenant pour public."Emargement"
--
-- Remplace l'ancienne policy permissive `USING (true)` par un contrôle strict
-- sur le claim JWT `organisme_id` (ou `is_super_admin = true`) émis par
-- `/api/realtime/token`. Empêche toute lecture inter-organismes des lignes
-- d'émargement (y compris `validationCode`) via Supabase REST ou Realtime.

CREATE OR REPLACE FUNCTION public.realtime_can_read_emargement(p_slot_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public."Slot" s
    JOIN public."TrainingSession" ts ON ts."id" = s."trainingSessionId"
    WHERE s."id" = p_slot_id
      AND (
        coalesce((current_setting('request.jwt.claims', true)::jsonb ->> 'is_super_admin')::boolean, false)
        OR ts."organismeId" = (current_setting('request.jwt.claims', true)::jsonb ->> 'organisme_id')
      )
  );
$$;

REVOKE ALL ON FUNCTION public.realtime_can_read_emargement(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.realtime_can_read_emargement(text) TO authenticated;

ALTER TABLE public."Emargement" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Activer Realtime public sur Emargement" ON public."Emargement";
DROP POLICY IF EXISTS "realtime_authenticated_read_emargement" ON public."Emargement";

CREATE POLICY "realtime_authenticated_read_emargement"
  ON public."Emargement"
  FOR SELECT
  TO authenticated
  USING (public.realtime_can_read_emargement("slotId"));
