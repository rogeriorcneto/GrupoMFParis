-- Item C.11 (lote 30/11): edição de proposta na mesma proposta (mesmo número).
-- A versão anterior é arquivada em propostas_versoes antes do update e aparece na aba "Anteriores".
ALTER TABLE propostas ADD COLUMN IF NOT EXISTS tipo text DEFAULT 'venda';
CREATE TABLE IF NOT EXISTS propostas_versoes (
  id bigint generated always as identity primary key,
  proposta_id bigint not null,
  numero text not null,
  cliente_id bigint not null,
  vendedor_nome text,
  itens jsonb not null default '[]'::jsonb,
  observacoes text,
  frete text,
  pagamento text,
  tipo text,
  total_valor numeric,
  versao_criada_em timestamptz,
  editado_por text,
  arquivado_em timestamptz not null default now()
);

-- RLS igual à tabela propostas (sem isso o frontend é bloqueado)
CREATE POLICY crm_full_access_propostas_versoes ON propostas_versoes FOR ALL TO authenticated, anon USING (true) WITH CHECK (true);
