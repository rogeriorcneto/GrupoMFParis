-- Item B.2/B.3: rastreabilidade de cancelamento de envio ao Omie
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cancelado_por TEXT;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cancelado_em TIMESTAMPTZ;

-- Item C.6b: status "recusado" para pedidos recusados na aprovação
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_status_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_status_check CHECK (status IN ('rascunho','enviado','confirmado','cancelado','cancelamento_solicitado','recusado'));
