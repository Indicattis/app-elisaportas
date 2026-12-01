ALTER TABLE public.processo_etapas ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'primario';
ALTER TABLE public.processo_etapas DROP CONSTRAINT IF EXISTS processo_etapas_tipo_check;
ALTER TABLE public.processo_etapas ADD CONSTRAINT processo_etapas_tipo_check CHECK (tipo IN ('primario','suporte','gerencial'));