DO $$
DECLARE r record; sql text;
BEGIN
  FOR r IN SELECT * FROM pg_policies WHERE schemaname='public' AND (tablename, policyname) IN (
    ('neo_correcoes','Allow delete access to neo_correcoes'),('neo_correcoes','Allow insert access to neo_correcoes'),
    ('neo_correcoes','Allow read access to neo_correcoes'),('neo_correcoes','Allow update access to neo_correcoes'),
    ('estoque_conferencia_itens','Usuarios autenticados podem deletar itens'),('estoque_conferencias','Usuarios autenticados podem deletar conferencias'),
    ('ordens_carregamento','Authenticated users can view ordens_carregamento'),('pintura_trocas_gas','Authenticated can read trocas gas'))
  LOOP
    sql := format('ALTER POLICY %I ON public.%I TO authenticated', r.policyname, r.tablename);
    IF r.qual IS NOT NULL THEN sql := sql || ' USING (public.is_staff())'; END IF;
    IF r.with_check IS NOT NULL THEN sql := sql || ' WITH CHECK (public.is_staff())'; END IF;
    EXECUTE sql;
  END LOOP;
END $$;