# Activation dans votre base personnelle

Les outils disponibles ne peuvent modifier que l’ancienne base Lovable Cloud, pas votre base personnelle. Aucun changement n’a été appliqué à votre base.

Dans votre base personnelle, ouvrez **SQL Editor**, puis **New query**. Collez le bloc ci-dessous et cliquez sur **Run**, une seule fois. Les articles et les membres doivent déjà exister. Ce bloc ne supprime aucune donnée.

Il ajoute les j’aime définitifs, les commentaires et réponses, les reposts et les vues uniques après trois secondes. Les écritures sont réservées aux membres vérifiés, y compris lorsqu’un utilisateur tente de contourner les boutons.

```sql
-- Destination personnelle uniquement. Préparation : non appliquée par les outils Lovable Cloud.
-- Prérequis : public.gazzeta_articles et public.members existent déjà.
CREATE OR REPLACE FUNCTION public.gazzeta_verified()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.members WHERE user_id = auth.uid() AND status = 'Vérifié'); $$;
REVOKE ALL ON FUNCTION public.gazzeta_verified() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gazzeta_verified() TO authenticated, service_role;

CREATE TABLE public.gazzeta_likes (
  article_id uuid NOT NULL REFERENCES public.gazzeta_articles(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, user_id)
);
GRANT SELECT, INSERT ON public.gazzeta_likes TO authenticated;
GRANT ALL ON public.gazzeta_likes TO service_role;
ALTER TABLE public.gazzeta_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Lire ses likes" ON public.gazzeta_likes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Like définitif membre vérifié" ON public.gazzeta_likes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.gazzeta_verified());

CREATE TABLE public.gazzeta_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.gazzeta_articles(id),
  user_id uuid NOT NULL,
  content text NOT NULL CHECK (length(btrim(content)) > 0),
  parent_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id, id),
  FOREIGN KEY (article_id, parent_id) REFERENCES public.gazzeta_comments(article_id, id)
);
GRANT SELECT ON public.gazzeta_comments TO anon, authenticated;
GRANT INSERT ON public.gazzeta_comments TO authenticated;
GRANT ALL ON public.gazzeta_comments TO service_role;
ALTER TABLE public.gazzeta_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Lecture des commentaires" ON public.gazzeta_comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Commenter et répondre membre vérifié" ON public.gazzeta_comments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.gazzeta_verified());
CREATE INDEX gazzeta_comments_article_date ON public.gazzeta_comments(article_id, created_at);

CREATE TABLE public.gazzeta_reposts (
  article_id uuid NOT NULL REFERENCES public.gazzeta_articles(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, user_id)
);
GRANT SELECT ON public.gazzeta_reposts TO anon, authenticated;
GRANT INSERT ON public.gazzeta_reposts TO authenticated;
GRANT ALL ON public.gazzeta_reposts TO service_role;
ALTER TABLE public.gazzeta_reposts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Lecture des reposts" ON public.gazzeta_reposts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Reposter membre vérifié" ON public.gazzeta_reposts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.gazzeta_verified());
CREATE INDEX gazzeta_reposts_date ON public.gazzeta_reposts(created_at DESC);

CREATE TABLE public.gazzeta_read_sessions (
  article_id uuid NOT NULL REFERENCES public.gazzeta_articles(id),
  user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (article_id, user_id)
);
GRANT ALL ON public.gazzeta_read_sessions TO service_role;
ALTER TABLE public.gazzeta_read_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.gazzeta_views (
  article_id uuid NOT NULL REFERENCES public.gazzeta_articles(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, user_id)
);
GRANT ALL ON public.gazzeta_views TO service_role;
ALTER TABLE public.gazzeta_views ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.begin_gazzeta_view(p_article_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.gazzeta_verified() THEN
    RAISE EXCEPTION 'Un compte vérifié est requis.' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.gazzeta_views WHERE article_id = p_article_id AND user_id = auth.uid()) THEN RETURN false; END IF;
  INSERT INTO public.gazzeta_read_sessions(article_id, user_id, started_at)
    VALUES (p_article_id, auth.uid(), clock_timestamp())
    ON CONFLICT (article_id, user_id) DO UPDATE SET started_at = clock_timestamp();
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.begin_gazzeta_view(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_gazzeta_view(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_gazzeta_view(p_article_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE inserted integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.gazzeta_verified() THEN
    RAISE EXCEPTION 'Un compte vérifié est requis.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.gazzeta_read_sessions WHERE article_id = p_article_id AND user_id = auth.uid()
    AND clock_timestamp() - started_at >= interval '3 seconds') THEN RETURN false; END IF;
  INSERT INTO public.gazzeta_views(article_id, user_id) VALUES (p_article_id, auth.uid()) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  RETURN inserted = 1;
END; $$;
REVOKE ALL ON FUNCTION public.record_gazzeta_view(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_gazzeta_view(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_gazzeta_activity(p_article_ids uuid[])
RETURNS TABLE(article_id uuid, likes bigint, comments bigint, reposts bigint, views bigint, liked boolean, reposted boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.id,
    (SELECT count(*) FROM public.gazzeta_likes l WHERE l.article_id = a.id),
    (SELECT count(*) FROM public.gazzeta_comments c WHERE c.article_id = a.id),
    (SELECT count(*) FROM public.gazzeta_reposts r WHERE r.article_id = a.id),
    (SELECT count(*) FROM public.gazzeta_views v WHERE v.article_id = a.id),
    EXISTS (SELECT 1 FROM public.gazzeta_likes l WHERE l.article_id = a.id AND l.user_id = auth.uid()),
    EXISTS (SELECT 1 FROM public.gazzeta_reposts r WHERE r.article_id = a.id AND r.user_id = auth.uid())
  FROM public.gazzeta_articles a WHERE a.id = ANY(p_article_ids);
$$;
REVOKE ALL ON FUNCTION public.get_gazzeta_activity(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gazzeta_activity(uuid[]) TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload schema';```

Après réussite, indiquez « activation réussie ». Si une erreur apparaît, transmettez son texte, sans clé ni mot de passe.
