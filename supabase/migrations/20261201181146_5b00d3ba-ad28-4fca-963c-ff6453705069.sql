CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND coalesce(ativo, true) = true)
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.create_storage_policies(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.concluir_ordem_administrativa(uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.concluir_ordem_administrativa(uuid, text, integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.gerar_numero_ordem(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gerar_numero_ordem(text) TO authenticated, service_role;

DO $$
DECLARE r record; q text; w text; trivial text := '^\(*\s*(true|auth\.uid\(\) IS NOT NULL|auth\.role\(\) = ''authenticated''::text)\s*\)*$';
  is_auth boolean; sql text;
BEGIN
  FOR r IN SELECT * FROM pg_policies WHERE schemaname IN ('public','storage') LOOP
    is_auth := r.roles = ARRAY['authenticated']::name[];
    q := r.qual; w := r.with_check;
    IF q IS NOT NULL THEN
      q := regexp_replace(q, '\(?auth\.uid\(\) IS NOT NULL\)?', 'public.is_staff()', 'g');
      q := regexp_replace(q, '\(?auth\.role\(\) = ''authenticated''::text\)?', 'public.is_staff()', 'g');
      IF is_auth AND q ~* '^\(*\s*true\s*\)*$' THEN q := 'public.is_staff()'; END IF;
      IF is_auth AND r.schemaname = 'storage' AND q !~ 'is_staff|auth\.uid\(\)' THEN q := '(' || q || ') AND public.is_staff()'; END IF;
    END IF;
    IF w IS NOT NULL THEN
      w := regexp_replace(w, '\(?auth\.uid\(\) IS NOT NULL\)?', 'public.is_staff()', 'g');
      w := regexp_replace(w, '\(?auth\.role\(\) = ''authenticated''::text\)?', 'public.is_staff()', 'g');
      IF is_auth AND w ~* '^\(*\s*true\s*\)*$' THEN w := 'public.is_staff()'; END IF;
      IF is_auth AND r.schemaname = 'storage' AND w !~ 'is_staff|auth\.uid\(\)' THEN w := '(' || w || ') AND public.is_staff()'; END IF;
    END IF;
    IF q IS DISTINCT FROM r.qual OR w IS DISTINCT FROM r.with_check THEN
      sql := format('ALTER POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
      IF q IS NOT NULL THEN sql := sql || ' USING (' || q || ')'; END IF;
      IF w IS NOT NULL THEN sql := sql || ' WITH CHECK (' || w || ')'; END IF;
      EXECUTE sql;
    END IF;
  END LOOP;
END $$;