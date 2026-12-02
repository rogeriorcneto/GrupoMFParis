# Item 0 — Pedidos sem itens: lista para aprovação

> **Importante:** esta é uma lista para aprovação. **Nada foi gravado no banco** durante esta investigação.

## Resumo executivo

- Base atual consultada: **864 pedidos** e **1.378 linhas** em `itens_pedido`.
- Pedidos com **zero itens**: **14**
  - **12 bonificacao/amostras** — o CRM grava o tipo como `bonificacao`; não há tipo `amostra` nesses registros.
  - **2 vendas** — reportadas separadamente.
- Recuperado com confiança alta: **1 pedido**
- Com fonte parcial/indícios, mas **não aptos** para restauração automática: **10 pedidos**
- Sem nenhuma fonte localizável: **3 pedidos**
- Recuperação via Omie: **0** — nenhum dos 14 afetados possui `omie_codigo`/`omie_numero`.

---

## 1) Varredura completa — todos os pedidos com zero itens

| Pedido | Cliente | Vendedor | Tipo | Status atual | Criado em | Total original no backup 27/11 | Kg total inferido* |
|---|---|---|---|---|---|---:|---:|
| PED-378329 | CASARAO DO ACAI | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:36 | R$ 0,60 | 6 kg |
| PED-503664 | SORVETERIA KARIOKA | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:38 | R$ 0,40 | 4 kg |
| PED-586378 | ACAI DO FORTE | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:39 | R$ 0,40 | 4 kg |
| PED-640696 | GUI GUI SORVETE ARTESANAL | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:40 | R$ 0,50 | 5 kg |
| PED-740916 | ICE RIO SORVETES | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:42 | R$ 0,40 | 4 kg |
| PED-795565 | VALLU MIX | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:43 | R$ 0,70 | 7 kg |
| PED-169252 | PICOLE E SORVETE PINGO DOCE | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:49 | R$ 0,30 | 3 kg |
| **PED-483521** | **PICOLES KISABOR** | Wiliam Rodrigues | bonificacao | confirmado | **27/11/2026 08:54** | **R$ 0,60** | **6 kg** |
| PED-564173 | ACAI BRASIL | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 08:56 | R$ 0,10 | 1 kg |
| PED-034401 | SORVETECO II SORVETERIA LTDA | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 09:03 | R$ 0,10 | 1 kg |
| PED-404335 | MEXICANDO SORVETERIA | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 09:26 | R$ 0,50 | 5 kg |
| PED-486266 | SORVETERIA PAINEIRAS LTDA | Wiliam Rodrigues | bonificacao | confirmado | 27/11/2026 09:44 | R$ 1,00 | 10 kg |
| PED-165193 | MILLENIUM ACAI | Wiliam Rodrigues | **venda** | cancelado | 27/11/2026 11:36 | R$ 4.417,50 | — |
| PED-476434 | MALLIBU ACAI E CAFE | Wiliam Rodrigues | **venda** | cancelado | 27/11/2026 11:57 | R$ 2.111,00 | — |

\* Para amostras, o sistema usava preço simbólico de R$ 0,10/kg. Assim, o total original preservado no backup indica apenas o **total de kg somado entre todos os itens**, não a divisão por produto.

---

## 2) Pronto para aprovação/restauração

### PED-165193 — MILLENIUM ACAI

- Vendedor: Wiliam Rodrigues
- Criado/enviado: 27/11/2026 11:36
- Status atual: cancelado
- Fonte: **histórico CRM — pedido refeito `PED-946919` (id 1125) em 30/11**
- Confiança: **ALTA — reconciliação exata de valor e contexto**
- Evidência: o pedido refeito tem mesmo grupo de cliente, mesmo vendedor, observação equivalente e **total idêntico** ao original.

| Produto para restaurar | Quantidade | Preço unit. | SKU atual | Subtotal |
|---|---:|---:|---|---:|
| LEITE EM PÓ INTEGRAL IMPORTADO 25KG | 125 kg | R$ 27,34 | 1230031 | R$ 3.417,50 |
| GLUCOSE EM PO 25KG | 125 kg | R$ 8,00 | 1230048 | R$ 1.000,00 |
| **Total** |  |  |  | **R$ 4.417,50** |

**Recomendação:** este é o único caso que eu consideraria restaurar sem nova confirmação humana, porque a soma fecha exatamente com o total original.

---

## 3) Fonte parcial ou indícios — NÃO restaurar automaticamente

Estes casos têm alguma pista de produto, mas **não têm evidência suficiente da quantidade por item**. As pistas abaixo servem para confirmação com o Wiliam/gerente.

### PED-476434 — MALLIBU ACAI E CAFE

- Tipo: venda | Status atual: cancelado | Total original: **R$ 2.111,00**
- Observação original: “ENVIAR JUNTO COM O OUTRO PEDIDO DELES”
- Fonte/indício: pedido posterior `PED-376462` (id 1126) e histórico da Mallibu.
- Produto provável: **OKEY LAC ACAI 1KG — provavelmente 100 kg**
- Problema: no pedido posterior, 100 kg × R$ 19,50 = **R$ 1.950,00**, mas o original era **R$ 2.111,00**. Há **R$ 161,00** sem explicação documental.
- Decisão: **não restaurar sem confirmação**.

### PED-483521 — PICOLES KISABOR

- Total/kg inferido: **6 kg somados**
- Fonte: tarefa CRM 10178 de 26/11.
- Texto: “usa alibra 267 / paga 410 / **deixei pro e cream** / conclusão: produto nao homologado”
- Produtos prováveis: **OKEY LAC PRO** e **OKEY LAC CREAM**
- Pendência: a divisão dos 6 kg não está documentada. **Não é seguro assumir 3 kg + 3 kg sem confirmação.**

### Demais amostras com indícios

| Pedido | Cliente | Kg total | Produtos/indícios | Fonte |
|---|---|---:|---|---|
| PED-378329 | CASARAO DO ACAI | 6 kg | OKEY LAC CREAM; OKEY LAC ACAI; DUMONTE | Nota de 10/11: “deixei cream acai e dumonte” |
| PED-503664 | SORVETERIA KARIOKA | 4 kg | LPI; CREAM/PRO (texto ambíguo); DUMONTE; GLUCOSE | Nota de 10/11 |
| PED-740916 | ICE RIO SORVETES | 4 kg | OKEY LAC CREAM PLUS 25KG; GLUCOSE EM PO 25KG | `produtos_interesse` do card |
| PED-795565 | VALLU MIX | 7 kg | OKEY LAC CREAM PLUS 25KG; GLUCOSE EM PO 25KG; MALTODEXTRINA 25KG; LEITE EM PO INTEGRAL HORIZONTE 25KG | `produtos_interesse` do card |
| PED-169252 | PINGO DOCE | 3 kg | LEITE EM PO INTEGRAL HORIZONTE 25KG; GLUCOSE EM PO 25KG | `produtos_interesse` do card |
| PED-034401 | SORVETECO II | 1 kg | LPI; CREAM/PRO (ambíguo); OKEY LAC ACAI; DUMONTE | Nota de 10/11 |
| PED-404335 | MEXICANDO | 5 kg | LPI; OKEY LAC CREAM; OKEY LAC PRO; OKEY LAC ACAI; DUMONTE | Nota de 10/11 |
| PED-486266 | PAINEIRAS | 10 kg | LPI; CREAM; PRO; ACAI; DUMONTE; GLUCOSE | Nota de 10/11 |

---

## 4) Sem nenhuma fonte localizada

Não encontrei backup, histórico CRM utilizável nem Omie para estes pedidos. A única informação objetiva é o total de kg inferido pelo total simbólico de amostra.

| Pedido | Cliente | Vendedor | Data | Status atual | Kg total inferido |
|---|---|---|---|---|---:|
| PED-586378 | ACAI DO FORTE | Wiliam Rodrigues | 27/11/2026 08:39 | confirmado | 4 kg |
| PED-640696 | GUI GUI SORVETE ARTESANAL | Wiliam Rodrigues | 27/11/2026 08:40 | confirmado | 5 kg |
| PED-564173 | ACAI BRASIL | Wiliam Rodrigues | 27/11/2026 08:56 | confirmado | 1 kg |

---

## 5) Resultado por fonte de recuperação

### a) Backups anteriores a 30/11 — 0 pedidos recuperados com itens

- `backend/backups/item20-2026-11-27T15-26-56-852Z/` tem `pedidos.json` e `clientes.json`, mas **não tem `itens_pedido.json`**.
- `backend/backups/pre-itens-fix-2026-11-29T23-31-12-421Z/itens_pedido.json` já mostra os 14 pedidos com zero itens em 29/11.
- `backend/backups/pre-sku-dms-fix-2026-11-30T14-58-01-793Z/itens_pedido.json` confirma que continuavam com zero itens imediatamente antes da correção de SKU.
- O backup em storage `backup-2026-11-28.json.gz` já era posterior à migração e também não contém esses itens.

### b) Histórico do CRM — 1 completo + 10 parciais/indícios

- **PED-165193**: recuperação forte por pedido refeito com total idêntico.
- **PED-476434 + 9 amostras**: apenas indícios/produtos prováveis, sem quantidade confiável por item.

### c) Omie DMS — 0

Nenhum dos 14 afetados possui `omie_codigo`/`omie_numero`. Portanto não havia `codigo_pedido` para `ConsultarPedido`. As 12 amostras eram `VISITA` e ficaram pendentes; as 2 vendas ainda aguardavam aprovação e depois foram recusadas/canceladas. Nenhuma chamada de escrita foi feita.

---

## 6) Causa raiz

**Conclusão:** a causa sistêmica foi a **reconstrução/migração do banco em 27/11**, que restaurou pedidos novos com uma tabela de itens antiga. Não foi causada pela atualização de SKU dos 1.260 itens, nem pelas varreduras de 30/11, nem especificamente pela correção do `PED-385604`. Ressalva de perícia: como o backup de 27/11 omitiu justamente `itens_pedido`, não é possível provar individualmente cada insert original; mas, se os itens existiam — e o fluxo exigia/selecionava itens — essa migração garantidamente não os transportou.

### Evidências

1. `backend/scripts/_backup_item20.cjs:9-29` — o backup de 27/11 gravou somente clientes e pedidos; **não gravou `itens_pedido`**.
2. `backend/backups/item20-2026-11-27T15-26-56-852Z/pedidos.json` — contém pedidos até id 1124, inclusive os 14 afetados e seus totais originais.
3. `backend/scripts/_step2_restore.cjs:106-107` — a restauração usou `clientes.json` e `pedidos.json` atuais de 27/11.
4. `backend/scripts/_step2_restore.cjs:136-138,155-164` — para `itens_pedido`, a restauração usou o backup antigo `pre-fase1-tarefas-cadastro-20261125`. Resultado: pedidos de 26–27/11 foram restaurados, mas seus itens não.
5. `supabase/migrations/20261129000001_restore_pedidos_missoes_foreign_keys.sql:1-3` — a própria migration fala em “FKs essenciais perdidas na reconstrução do banco de 27/11/2026”.
6. `backend/scripts/_recuperar-itens-omie-pos-migracao.ts:29-35,57-78` — houve recuperação posterior via Omie somente para pedidos 1100–1124 com `omie_codigo`; os 14 afetados não tinham código Omie.
7. Os backups de 29/11 e 30/11 já mostram os itens ausentes **antes** da correção de SKU e das varreduras.

### Agravante

`backend/scripts/_restore_pedidos_itens_20261129.cjs:22-24` zerou `total_valor` das 12 amostras em 29/11. Isso **não apagou os itens** — eles já estavam ausentes — mas removeu do banco atual uma evidência útil. O total original foi preservado no backup `item20` e por isso aparece nesta lista.

### Proteção já implementada depois do incidente

- `supabase/migrations/20261129000002_pedidos_integridade_atomica.sql:38-40`: impede criar pedido sem itens.
- `supabase/migrations/20261129000002_pedidos_integridade_atomica.sql:77-89`: pedido e itens são inseridos na mesma RPC transacional.
- `supabase/migrations/20261129000002_pedidos_integridade_atomica.sql:189-232`: trigger bloqueia pedido enviado/confirmado sem itens ou com total divergente.
- `frontend/src/lib/database.ts:1654-1679`: criação atual usa `insert_pedido_atomico_v2`.
- `backend/src/index.ts:2044-2117`: edição atual usa `update_pedido_itens_atomico_v2`; o delete/reinsert fica dentro da função transacional.

---

## 7) Recomendação para aprovação

1. **Aprovar restauração imediata apenas do PED-165193**, cuja reconciliação é exata.
2. **Não restaurar automaticamente** os demais. Confirmar com Wiliam as quantidades por produto usando as pistas da seção 3.
3. Para o **PED-483521/Kisabor**: a pista é **OKEY LAC PRO + OKEY LAC CREAM**, com **6 kg somados**. A divisão — por exemplo 3 kg + 3 kg — **não está documentada** e precisa de confirmação antes de gravar.
