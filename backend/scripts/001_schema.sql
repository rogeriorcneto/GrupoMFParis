-- ============================================================
-- Motor de IA (AI SDR) — Fase 1 (Co-piloto)
-- Migration 001: schema das tabelas de agentes, fila, rascunhos,
-- opt-out global, eventos de auditoria + RLS gerente-only.
-- Aplicado em: Supabase zoeprrgkgdkukaxhcppb
-- ============================================================

-- ── Agente SDR virtual ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS agentes_ia (
  id BIGSERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  persona TEXT DEFAULT '',
  objetivo TEXT NOT NULL DEFAULT 'agendar_reuniao'
    CHECK (objetivo IN ('agendar_reuniao','qualificar','enriquecer_base')),
  prompt_personalidade TEXT DEFAULT '',
  segmentos_alvo TEXT[] DEFAULT '{}',
  limite_diario INT NOT NULL DEFAULT 20,
  -- warm-up: teto efetivo = min(limite_diario, 10 + incremento*dias_desde_inicio)
  aquecimento_inicio_em TIMESTAMPTZ,
  aquecimento_incremento INT NOT NULL DEFAULT 5,
  horario_inicio TIME NOT NULL DEFAULT '08:00',
  horario_fim TIME NOT NULL DEFAULT '18:00',
  dias_semana INT[] NOT NULL DEFAULT '{1,2,3,4,5}',
  auto_responder BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_session_key TEXT UNIQUE,     -- 'agente_<id>' — isolada de user_*
  ultimo_envio_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ── Fila de trabalho (espelho trabalhável do leads_rf) ───────
CREATE TABLE IF NOT EXISTS agente_leads (
  id BIGSERIAL PRIMARY KEY,
  agente_id BIGINT NOT NULL REFERENCES agentes_ia(id) ON DELETE CASCADE,
  cnpj_basico TEXT,
  telefone_normalizado TEXT NOT NULL,
  socio_nome TEXT,
  razao_social TEXT,
  nome_fantasia TEXT,
  segmento TEXT,
  municipio TEXT,
  uf TEXT,
  whatsapp_valido BOOLEAN,
  score_fit NUMERIC,
  status TEXT NOT NULL DEFAULT 'novo'
    CHECK (status IN ('novo','validado','sem_whatsapp','aprovacao_pendente',
                      'contatado','respondeu','qualificado','reuniao',
                      'humano','opt_out','descartado')),
  proximo_toque_em TIMESTAMPTZ,
  tentativas INT NOT NULL DEFAULT 0,
  claimed_em TIMESTAMPTZ,             -- lease de 10min p/ crash recovery
  ultimo_evento_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (agente_id, telefone_normalizado)
);
CREATE INDEX IF NOT EXISTS idx_agente_leads_fila
  ON agente_leads (agente_id, status, proximo_toque_em);
CREATE INDEX IF NOT EXISTS idx_agente_leads_tel
  ON agente_leads (telefone_normalizado);

-- ── Rascunhos (co-piloto: nada sai sem aprovação humana) ─────
CREATE TABLE IF NOT EXISTS agente_rascunhos (
  id BIGSERIAL PRIMARY KEY,
  agente_id BIGINT NOT NULL REFERENCES agentes_ia(id) ON DELETE CASCADE,
  agente_lead_id BIGINT NOT NULL REFERENCES agente_leads(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('abertura','resposta','followup')),
  passo INT NOT NULL DEFAULT 0,
  mensagem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','aprovado','editado','rejeitado','enviado')),
  mensagem_editada TEXT,
  editado_por INT REFERENCES vendedores(id),
  motivo_rejeicao TEXT,
  avaliacao_validador JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  aprovado_em TIMESTAMPTZ,
  enviado_em TIMESTAMPTZ,
  -- idempotência: 1 rascunho por (agente, lead, tipo, passo)
  UNIQUE (agente_id, agente_lead_id, tipo, passo)
);
CREATE INDEX IF NOT EXISTS idx_rascunhos_fila
  ON agente_rascunhos (agente_id, status);

-- ── Opt-out global (prioridade absoluta — regra 2) ───────────
CREATE TABLE IF NOT EXISTS optouts_globais (
  id BIGSERIAL PRIMARY KEY,
  telefone_normalizado TEXT NOT NULL UNIQUE,
  cnpj_basico TEXT,
  origem TEXT DEFAULT 'lead',
  mensagem_gatilho TEXT,
  agente_id BIGINT REFERENCES agentes_ia(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_optouts_cnpj ON optouts_globais (cnpj_basico);

-- ── Auditoria: decisões canSend, classificações, custo tokens ─
CREATE TABLE IF NOT EXISTS agente_eventos (
  id BIGSERIAL PRIMARY KEY,
  agente_id BIGINT REFERENCES agentes_ia(id),
  agente_lead_id BIGINT REFERENCES agente_leads(id),
  rascunho_id BIGINT REFERENCES agente_rascunhos(id),
  tipo TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  tokens_in INT DEFAULT 0,
  tokens_out INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_eventos_agente
  ON agente_eventos (agente_id, tipo, created_at);

-- ── Alterações em tabelas existentes ─────────────────────────
ALTER TABLE whatsapp_messages
  ADD COLUMN IF NOT EXISTS agente_id BIGINT REFERENCES agentes_ia(id);
ALTER TABLE leads_rf
  ADD COLUMN IF NOT EXISTS whatsapp_valido BOOLEAN;
ALTER TABLE leads_rf
  ADD COLUMN IF NOT EXISTS ultima_validacao_em TIMESTAMPTZ;
ALTER TABLE leads_rf
  ADD COLUMN IF NOT EXISTS score_fit NUMERIC;
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS origem_agente_id BIGINT REFERENCES agentes_ia(id);

-- ── Claim transacional da fila (regra 6 — idempotência) ──────
-- Lease de 10 min: se o worker morrer, o lead volta a ser elegível
CREATE OR REPLACE FUNCTION claim_agente_leads(p_agente_id BIGINT, p_status TEXT, p_limit INT)
RETURNS SETOF agente_leads
LANGUAGE sql AS $$
  UPDATE agente_leads
  SET claimed_em = now(), updated_at = now()
  WHERE id IN (
    SELECT id FROM agente_leads
    WHERE agente_id = p_agente_id
      AND status = p_status
      AND (proximo_toque_em IS NULL OR proximo_toque_em <= now())
      AND (claimed_em IS NULL OR claimed_em < now() - interval '10 minutes')
    ORDER BY proximo_toque_em NULLS FIRST, id
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
$$;

-- ── RLS: só gerente acessa o Motor de IA ─────────────────────
CREATE OR REPLACE FUNCTION motor_is_gerente()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM vendedores
    WHERE auth_id = auth.uid() AND cargo = 'gerente' AND ativo = true
  )
$$;

ALTER TABLE agentes_ia      ENABLE ROW LEVEL SECURITY;
ALTER TABLE agente_leads    ENABLE ROW LEVEL SECURITY;
ALTER TABLE agente_rascunhos ENABLE ROW LEVEL SECURITY;
ALTER TABLE optouts_globais ENABLE ROW LEVEL SECURITY;
ALTER TABLE agente_eventos  ENABLE ROW LEVEL SECURITY;

CREATE POLICY motor_gerente_agentes      ON agentes_ia      FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());
CREATE POLICY motor_gerente_leads        ON agente_leads    FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());
CREATE POLICY motor_gerente_rascunhos    ON agente_rascunhos FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());
CREATE POLICY motor_gerente_optouts      ON optouts_globais FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());
CREATE POLICY motor_gerente_eventos      ON agente_eventos  FOR ALL USING (motor_is_gerente()) WITH CHECK (motor_is_gerente());
