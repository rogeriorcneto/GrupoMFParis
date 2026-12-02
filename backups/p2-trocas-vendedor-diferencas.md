# P2 — Trocas de vendedor não simuladas

Gerado em: 2026-12-01T15:10:44.327Z

## Reconciliação importante

A simulação aprovada tinha **82** trocas e a rodada completa registrou **105**. A diferença aritmética é **23**, mas ela não corresponde a uma lista direta de 23 linhas. A composição real é:

- **26 trocas executadas que não estavam na simulação** — todas com destino **Banco de Clientes**;
- **3 trocas que estavam na simulação**, mas já tinham sido feitas no piloto Ítalo/Samara e não foram repetidas na rodada completa;
- portanto: **26 - 3 = 23** de diferença líquida;
- no histórico do banco há **108 notas** de troca do lote (105 + 3).

## Por que as 26 não estavam na simulação

A simulação só registrava mudança se o titular da planilha **não fosse** “Banco de Clientes” (`backend/scripts/_item28-simulacao.cjs:101`). A execução compara o titular efetivo da planilha com o vendedor atual inclusive quando o destino é Banco de Clientes (`backend/scripts/_importar-carteira-completo.cjs:168-180`).

## As 26 trocas não simuladas

| Cliente | CNPJ/CPF | Vendedor anterior | Destino executado | Card provável | Explicação |
| --- | --- | --- | --- | --- | --- |
| SORVETES BOMLIE | 00.848.817/0001-14 | Eridiane Couto | Banco de Clientes | 22777 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| ACAI FRUTO DO PARA | 01.783.782/0001-45 | Flavia Batista | Banco de Clientes | 18493 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| SORVETES GAROTO | 04.647.466/0001-34 | Flavia Batista | Banco de Clientes | 24133 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| COLLOR FEST DISTRIBUIDORA | 08.268.657/0001-46 | Eridiane Couto | Banco de Clientes | 22584 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| DAMATTA FOODS | 08.333.474/0001-67 | Eridiane Couto | Banco de Clientes | 22608 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| VOX MERCEARIA | 09.523.519/0001-29 | Eridiane Couto | Banco de Clientes | 24470 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| CENTRAL MIX | 10.553.813/0001-62 | Eridiane Couto | Banco de Clientes | 22357 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| CAROL INDUSTRIA E COMERCIO DE SORVETES LTDA | 10.751.284/0001-01 | Eridiane Couto | Banco de Clientes | 22786 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| CRISTALIA SORVETES LTDA | 13.556.747/0001-72 | Rafael | Banco de Clientes | 22690 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| MR. ICE SORVETES | 15.124.974/0001-54 | Flavia Batista | Banco de Clientes | 18445 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| ATAKADAO DOS FRIOS | 21.136.237/0001-74 | Eridiane Couto | Banco de Clientes | 22315 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| FRUTATO COMERCIO DE SORVETES LTDA | 23.769.495/0001-13 | Eridiane Couto | Banco de Clientes | 22787 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| SW DISTRIBUIDORA | 28.661.079/0001-10 | Eridiane Couto | Banco de Clientes | 24013 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| BRUTUS ACAI | 28.744.127/0001-34 | Eridiane Couto | Banco de Clientes | 22610 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| MC DISTRIBUIDORA DE DESCARTAVEIS | 28.874.926/0001-25 | Flavia Batista | Banco de Clientes | 24150 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| ARMANDO PELISSER | 35.143.590/0001-96 | Eridiane Couto | Banco de Clientes | 22578 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| COMERCIO DE MIX E ACAI DO VALLE | 36.951.535/0003-57 | Eridiane Couto | Banco de Clientes | 24287 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| COTART CONFEITARIA | 39.428.152/0001-25 | Eridiane Couto | Banco de Clientes | 22359 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| DELIRIO SORVETES | 44.620.141/0001-82 | Eridiane Couto | Banco de Clientes | 22767 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| AÇAÍ DUBÃO | 49.707.999/0001-00 | Eridiane Couto | Banco de Clientes | 22393 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| ACAI FRUTA BRASILEIRA BH | 53.108.844/0001-17 | Eridiane Couto | Banco de Clientes | 22570 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| SORVETERIA  ÁGUA NA BOCA | 64.373.103/0001-80 | Eridiane Couto | Banco de Clientes | 24602 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| EMBALAGENS BRASIL LTDA | 66.430.737/0001-52 | Eridiane Couto | Banco de Clientes | 24012 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| KI-KAKAU | 66.632.175/0001-20 | Wiliam Rodrigues | Banco de Clientes | 18699 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| KELLY SORVETES | 81.727.448/0001-03 | Eridiane Couto | Banco de Clientes | 22785 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |
| SUN FOODS INDUSTRIA DE PRODUTOS ALIMENTICIOS LTDA | 54.420.351/0001-80 | Eridiane Couto | Banco de Clientes | 22413 | Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes. |

## As 3 compensações do piloto

| Cliente | CNPJ/CPF | Vendedor anterior | Destino | Card | Explicação |
| --- | --- | --- | --- | --- | --- |
| FRIOBOM | 12.464.051/0001-53 | Bernardo Nery | Ítalo Rodrigo | 24122 | Estava na simulação, mas já tinha sido executada no piloto de Ítalo/Samara antes da rodada completa; por isso não reaparece no relatório de 105 trocas da rodada completa. |
| SORVETE CARIOCA | 11.490.138/0001-32 | Wiliam Rodrigues | Samara Coelho | 18722 | Estava na simulação, mas já tinha sido executada no piloto de Ítalo/Samara antes da rodada completa; por isso não reaparece no relatório de 105 trocas da rodada completa. |
| BEIJO FRIO | 53.319.623/0001-98 | Wiliam Rodrigues | Samara Coelho | 24198 | Estava na simulação, mas já tinha sido executada no piloto de Ítalo/Samara antes da rodada completa; por isso não reaparece no relatório de 105 trocas da rodada completa. |

## Onde ficaram registradas

Não há tabela específica de transferências nesse fluxo. A importação atualiza `clientes.vendedor_id` e grava uma nota em `interacoes` com assunto **Troca de vendedor titular** e descrição `[LOTE:CARTEIRA1911] ...`.
