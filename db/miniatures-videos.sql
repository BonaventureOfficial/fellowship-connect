-- Miniatures des vidéos et Réels : colonne + modification réservée à l'auteur.
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS thumbnail_url text;

DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'videos_thumbnail_url_media') THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_thumbnail_url_media
      CHECK (thumbnail_url IS NULL OR thumbnail_url ~ '^https://media\.livingfellowship2026\.com/media/') NOT VALID;
  END IF;
END
$do$;

CREATE OR REPLACE FUNCTION public.set_my_video_thumbnail(p_id uuid, p_url text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $func$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Connexion requise';
  END IF;
  IF p_url IS NOT NULL AND p_url !~ '^https://media\.livingfellowship2026\.com/media/' THEN
    RAISE EXCEPTION 'Adresse de miniature invalide';
  END IF;
  UPDATE public.videos SET thumbnail_url = p_url WHERE id = p_id AND user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vidéo introuvable ou non autorisée';
  END IF;
END
$func$;

REVOKE ALL ON FUNCTION public.set_my_video_thumbnail(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_video_thumbnail(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
