-- Item E (lote 30/11): campos de suporte à importação da carteira
-- data_primeira_venda: 1ª compra do cliente (planilha Omie)
-- produtos_homologados: jsonb [{sku,nome}] — produtos comprados antes de 19/11/2026 (a ficha deriva homologados de pedidos; estes entram por união)
-- lote_importacao: código de lote para reversão isolada ('CARTEIRA1911')
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS data_primeira_venda timestamptz;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS produtos_homologados jsonb DEFAULT '[]'::jsonb;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS lote_importacao text;
