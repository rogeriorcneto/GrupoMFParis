-- Item 6: nome customizado da etapa de faturamento do Omie (DMS) por pedido.
-- Fonte: ListarEtapasFaturamento (cCodigo -> cDescricao). O CRM traduz pelo NOME,
-- com fallback por codigo, conforme tabela aprovada pelo usuario.
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS omie_etapa_nome TEXT;
