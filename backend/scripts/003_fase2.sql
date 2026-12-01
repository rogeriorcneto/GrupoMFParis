-- ============================================================
-- Motor de IA — Fase 2: multicanal, autonomia, variação, modo teste
-- REVERSÃO: ver 003_fase2_rollback.sql
-- ============================================================

-- ── agentes_ia: dial de autonomia, política de canal, modo teste ──
ALTER TABLE agentes_ia
  ADD COLUMN IF NOT EXISTS autonomia JSONB NOT NULL DEFAULT '{
    "whatsapp": {"abertura":"revisar_tudo","resposta":"revisar_tudo","followup":"revisar_tudo"},
    "email":    {"abertura":"revisar_tudo","resposta":"revisar_tudo","followup":"revisar_tudo"},
    "voz":      {"abertura":"revisar_tudo","resposta":"revisar_tudo","followup":"revisar_tudo"}
  }',
  ADD COLUMN IF NOT EXISTS canais_ordem TEXT[] NOT NULL DEFAULT '{email,whatsapp}',
  ADD COLUMN IF NOT EXISTS whatsapp_primeiro_toque BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS teto_por_canal JSONB NOT NULL DEFAULT '{"whatsapp":20,"email":30,"voz":0}',
  ADD COLUMN IF NOT EXISTS regras_escalonamento JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS ab_alocacao TEXT NOT NULL DEFAULT 'off',
  ADD COLUMN IF NOT EXISTS modo_teste BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS numeros_permitidos TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS limiar_similaridade REAL NOT NULL DEFAULT 0.6;

-- ── agente_leads: canal email + posição na cadência ──────────────
ALTER TABLE agente_leads
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS email_valido BOOLEAN,
  ADD COLUMN IF NOT EXISTS passo_atual INT NOT NULL DEFAULT 0;

-- ── agente_rascunhos: canal + variação + diff de edição ──────────
ALTER TABLE agente_rascunhos
  ADD COLUMN IF NOT EXISTS canal TEXT NOT NULL DEFAULT 'whatsapp',
  ADD COLUMN IF NOT EXISTS angulo TEXT,
  ADD COLUMN IF NOT EXISTS variacao JSONB,
  ADD COLUMN IF NOT EXISTS diff_edicao JSONB;

-- Chave única inclui canal (AJUSTE 1): mesmo passo pode ter 1 rascunho
-- por canal sem colidir
ALTER TABLE agente_rascunhos
  DROP CONSTRAINT IF EXISTS agente_rascunhos_agente_id_agente_lead_id_tipo_passo_key;
ALTER TABLE agente_rascunhos
  ADD CONSTRAINT agente_rascunhos_unico
  UNIQUE (agente_id, agente_lead_id, tipo, passo, canal);

-- ── opt-outs cruzam canais: email + canal de origem ──────────────
ALTER TABLE optouts_globais
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS canal TEXT NOT NULL DEFAULT 'whatsapp';

-- ── agente_canais: estado/saúde por canal (config NUNCA guarda
-- credencial — só referência a segredo no backend) ────────────────
CREATE TABLE IF NOT EXISTS agente_canais (
  id BIGSERIAL PRIMARY KEY,
  agente_id INT NOT NULL REFERENCES agentes_ia(id) ON DELETE CASCADE,
  canal TEXT NOT NULL CHECK (canal IN ('whatsapp','email','voz')),
  status TEXT NOT NULL DEFAULT 'offline',
  teto INT,
  enviados_hoje INT NOT NULL DEFAULT 0,
  saudavel BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agente_id, canal)
);

ALTER TABLE agente_canais ENABLE ROW LEVEL SECURITY;
CREATE POLICY motor_gerente_canais ON agente_canais
  FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());

-- Realtime para o feed da UI
ALTER PUBLICATION supabase_realtime ADD TABLE agente_canais;
