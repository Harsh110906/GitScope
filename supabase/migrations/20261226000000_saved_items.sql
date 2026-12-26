-- Projects, ideas and repository reports saved by signed-in users.
-- Safe to run more than once. Each user can only reach their own rows.
CREATE TABLE IF NOT EXISTS public.saved_items (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('project', 'idea', 'report')),
  item_id TEXT NOT NULL CHECK (char_length(item_id) BETWEEN 1 AND 200),
  data JSONB CHECK (data IS NULL OR octet_length(data::text) <= 500000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, kind, item_id)
);

ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.saved_items FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_items TO authenticated;

DROP POLICY IF EXISTS "Read own saved items" ON public.saved_items;
CREATE POLICY "Read own saved items" ON public.saved_items
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Add own saved items" ON public.saved_items;
CREATE POLICY "Add own saved items" ON public.saved_items
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Remove own saved items" ON public.saved_items;
CREATE POLICY "Remove own saved items" ON public.saved_items
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
