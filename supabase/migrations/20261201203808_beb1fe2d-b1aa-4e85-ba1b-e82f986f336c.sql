CREATE TABLE public.processo_subprocesso_colaboradores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subprocesso_id uuid NOT NULL REFERENCES public.processo_etapas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subprocesso_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.processo_subprocesso_colaboradores TO authenticated;
GRANT ALL ON public.processo_subprocesso_colaboradores TO service_role;
ALTER TABLE public.processo_subprocesso_colaboradores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff gerencia colaboradores de subprocessos" ON public.processo_subprocesso_colaboradores
FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());