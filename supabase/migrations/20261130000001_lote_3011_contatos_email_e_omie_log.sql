-- Lote 30/11 — Item B: e-mails dos contatos fixos + Item F.17: log de empresas Omie
ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS contato_compras_email text;
ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS contato_financeiro_email text;

CREATE TABLE IF NOT EXISTS public.omie_empresa_log (
  id bigint generated always as identity primary key,
  criado_em timestamptz default now(),
  autor text,
  acao text,
  detalhes jsonb,
  ordem_empresas jsonb
);
ALTER TABLE public.omie_empresa_log ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'omie_empresa_log' AND policyname = 'service_all') THEN
    CREATE POLICY service_all ON public.omie_empresa_log FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
