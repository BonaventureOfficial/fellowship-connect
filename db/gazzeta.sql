-- Gazzeta: à appliquer uniquement sur la base personnelle de destination.
-- Lecture publique; publication réservée aux comptes dont le membre est « Vérifié ».

CREATE TABLE IF NOT EXISTS public.gazzeta_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('text', 'photo')),
  title text NOT NULL CHECK (length(btrim(title)) > 0),
  standfirst text NOT NULL DEFAULT '',
  body_html text NOT NULL DEFAULT '',
  image_url text,
  image_caption text NOT NULL DEFAULT '',
  author_name text NOT NULL DEFAULT '',
  author_avatar text,
  author_serial text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'photo' OR image_url IS NOT NULL)
);

GRANT SELECT ON public.gazzeta_articles TO anon;
GRANT SELECT, INSERT ON public.gazzeta_articles TO authenticated;
GRANT ALL ON public.gazzeta_articles TO service_role;

ALTER TABLE public.gazzeta_articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gazzeta est lisible par tous"
ON public.gazzeta_articles
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Les membres vérifiés publient leurs articles"
ON public.gazzeta_articles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1
    FROM public.members
    WHERE members.user_id = auth.uid()
      AND members.status = 'Vérifié'
  )
);

CREATE INDEX IF NOT EXISTS gazzeta_articles_created_at_idx
ON public.gazzeta_articles (created_at DESC);

COMMENT ON TABLE public.gazzeta_articles IS 'Articles texte et reportages photo Gazzeta; lecture publique et publication par membre vérifié.';
