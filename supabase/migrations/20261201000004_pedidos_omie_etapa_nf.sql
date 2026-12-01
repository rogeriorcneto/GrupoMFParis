-- Item D.16/21 (lote 30/11): espelho do status Omie e NF por pedido para a nova aba Pedidos
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS omie_etapa text;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS omie_nota_fiscal text;
