-- Motor de IA — recompra: vínculo com clientes e parâmetros de cadência
ALTER TABLE agente_leads
  ADD COLUMN IF NOT EXISTS cliente_id BIGINT;

CREATE INDEX IF NOT EXISTS idx_agente_leads_cliente_id
  ON agente_leads(cliente_id);

ALTER TABLE agentes_ia
  ADD COLUMN IF NOT EXISTS recompra_fator NUMERIC NOT NULL DEFAULT 0.15,
  ADD COLUMN IF NOT EXISTS recompra_tentativas_max INT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS recompra_intervalo_dias INT NOT NULL DEFAULT 4;

ALTER TABLE agente_leads
  ADD COLUMN IF NOT EXISTS recompra_ciclo_ref DATE;
