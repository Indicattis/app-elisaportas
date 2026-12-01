CREATE TABLE public.processo_subetapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subprocesso_id uuid NOT NULL REFERENCES public.processo_etapas(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  ordem integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_processo_subetapas_sub ON public.processo_subetapas(subprocesso_id, ordem);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.processo_subetapas TO authenticated;
GRANT ALL ON public.processo_subetapas TO service_role;
ALTER TABLE public.processo_subetapas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff gerencia subetapas" ON public.processo_subetapas FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE OR REPLACE FUNCTION public.processo_subetapas_touch() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER trg_processo_subetapas_updated BEFORE UPDATE ON public.processo_subetapas
  FOR EACH ROW EXECUTE FUNCTION public.processo_subetapas_touch();