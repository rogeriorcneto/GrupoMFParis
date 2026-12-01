-- Item 15: Cancelamentos — motivo obrigatório do vendedor, recusa do gerente com motivo
-- e restauração da situação anterior à solicitação.

-- Pedidos (venda/bonificação)
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS motivo_solicitacao_cancelamento TEXT;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS motivo_recusa_cancelamento TEXT;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS status_anterior_cancelamento TEXT;

-- Amostras (fluxo via clientes.status_amostra)
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS motivo_solicitacao_cancelamento_amostra TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS motivo_recusa_cancelamento_amostra TEXT;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS status_amostra_anterior_cancelamento TEXT;
