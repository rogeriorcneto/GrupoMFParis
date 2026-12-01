# Item 6 — Unificação de status Omie (etapas por NOME) + backfill de NF — Relatório

Data: 2026-12-01

## Tabela aprovada (fonte: ListarEtapasFaturamento DMS, cadastro "Venda de Produto" cCodOperacao 11)
| Código | Nome customizado DMS | Label CRM |
|---|---|---|
| 10 | Pedidos | Análise Financeira |
| 20 | Faturar | Faturar |
| 50 | Separado no Estoque | Separado no Estoque |
| 60 | Faturado | Faturado |
| 70 | Coletado | Coletado |
| 80 | Entregue | Entregue |
| 00/90/99 | Proposta/cancelados (inativos) | Cancelado |

Tradução primária PELO NOME da etapa (se o nome customizado mudar no Omie, o CRM segue o nome);
código numérico é fallback para nomes desconhecidos.

## Backend
- `backend/src/omie/sync-logistics.ts`: sync agora consulta ListarEtapasFaturamento 1x por execução
  (cadastro Venda de Produto) e StatusPedido por pedido (fonte primária de etapa + ListaNfe).
  Grava `omie_etapa` (bruto), `omie_etapa_nome` (novo), `omie_status` canônico derivado do NOME
  (analise_financeiro/faturar/separado_no_estoque/faturado/coletado/entregue/cancelado) e
  `omie_nota_fiscal` de ListaNfe[0].numero_nfe.
- Migration: `supabase_migrations/010_pedidos_omie_etapa_nome.sql` (aplicada em produção).

## Backfill executado (read-only na Omie; update só em omie_nota_fiscal/omie_etapa_nome)
- Script: `backend/scripts/_d1-backfill-nf.cjs`
- Backup pré-execução: `backups/d1-pre-backfill-nf-2026-12-01T17-36-27-544Z.json` (607 linhas)
- Resultado: **395 NFs preenchidas** | 191 pedidos sem NF no Omie (ainda não faturados — correto) |
  21 erros (majoritariamente "pedido não cadastrado" — pedidos excluídos/cancelados no Omie) |
  **83 omie_etapa_nome preenchidos/corrigidos** (inclui correção dos valores errados gravados
  pela primeira execução interrompida — verificado 0 restantes)
- Validação read-only da lógica (`backend/scripts/_d1-validar-logica.cjs`):
  - Omie 13382 (PED-709784): etapa 20 "Faturar" → CRM exibe "Faturar" ✓
  - Omie 13380 (PED-361059): etapa 20 "Faturar" → CRM exibe "Faturar" ✓
  - Omie 13195 (PED-069353): etapa 60 "Faturado" → CRM exibe "Faturado" + NF 00013041 ✓

## Frontend — fonte única (`frontend/src/utils/omieStatus.ts`)
- Mapa numérico corrigido para a tabela aprovada + novo mapa por NOME (OMIE_ETAPA_NOME_TO_STATUS)
- Nova função central `getOmiePedidoDisplay(pedido)` — prioridade: omieEtapaNome → omieEtapa → omieStatus
- Pontos migrados: PedidosListaView (aba), FunilView (card — agora deriva do PEDIDO exibido,
  não mais de cliente.omieStatusLogistico), PedidosOmieView (ERP), ClientePanel (ficha)
- Mapas duplicados removidos: omieEtapaLabels/labelOmieEtapa (constants.ts, estavam mortos)
- CNPJ: máscara 00.000.000/0000-00 (formatCNPJ de utils/validators) aplicada em PedidosListaView,
  ClientesView (tabela + card) — ficha (ClientePanel) já usava

## Verificação
- tsc --noEmit: backend 0 erros, frontend 0 erros
- Estado final do banco: 609 pedidos com omie_codigo, 395 com NF preenchida
