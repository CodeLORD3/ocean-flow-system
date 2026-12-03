CREATE TABLE public.haccp_dokument_logg (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sokvag text NOT NULL UNIQUE,
  store_id text NOT NULL,
  filnamn text NOT NULL,
  version text,
  andrad_at timestamptz,
  borttagen_at timestamptz,
  notifierad_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.haccp_dokument_logg TO authenticated;
GRANT ALL ON public.haccp_dokument_logg TO service_role;
ALTER TABLE public.haccp_dokument_logg ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins kan läsa HACCP-dokumentlogg" ON public.haccp_dokument_logg FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'platform_admin')));

CREATE OR REPLACE FUNCTION public.haccp_dokument_lista()
RETURNS TABLE(sokvag text, version text, andrad_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, storage AS $$
  SELECT o.name, coalesce(o.metadata->>'eTag', o.metadata->>'size', '') || ':' || coalesce(o.metadata->>'size',''), coalesce(o.updated_at, o.created_at)
  FROM storage.objects o WHERE o.bucket_id = 'haccp-dokument' AND o.name LIKE '%/%' AND o.name NOT LIKE '%.emptyFolderPlaceholder'
$$;
REVOKE EXECUTE ON FUNCTION public.haccp_dokument_lista() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.haccp_dokument_lista() TO service_role;