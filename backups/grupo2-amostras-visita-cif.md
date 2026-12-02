# Grupo 2 — Amostras entregues em visita lançadas como CIF

Gerado em: 2026-12-01T22:14:25.946Z

## Resumo executivo

- **17 casos confirmados** de CIF cancelado no Omie — todos do Gabriel, sequência Omie 12951–12967.
- **5 candidatos CIF sem pedido no Omie** — precisam de confirmação do vendedor antes de virar Visita.
- **9 cancelados em FOB/outro frete** — não entram automaticamente na correção CIF→Visita.
- **12 já estão como VISITA** — todos estão com pedido **zerado/sem itens**; não mudar frete, mas corrigir itens.
- **7 ativos no Omie na seção “não mexer”** (incluindo Max e L. A. do Grupo 1).

> Nota técnica: não existe `status_amostra='aguardando_resultado'` no banco. O card exibe **Aguardando resultado** quando `status_amostra='liberada'` e o frete é **VISITA**. Por isso a correção funcional é o frete, não uma troca direta do enum.

## 1) Correção confirmada — CIF cancelado no Omie

| Cliente | Vendedor | Card | Pedido | Nº Omie | Status real Omie (bruto) | Entrega atual | status_amostra atual | Itens | O que vai mudar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| KIBEMBOM SORVETERIA LTDA | Gabriel Vieira | 23679 | PED-979603 | 000000000012967 | etapa 20; cancelada=S; faturada=N | CIF | liberada | LEITE EM PO INTEGRAL HORIZONTE 1KG — 1 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 1 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| FRUMAR SORVETES LTDA | Gabriel Vieira | 23682 | PED-877981 | 000000000012966 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 20 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 3 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| COCO DO BEM LTDA | Gabriel Vieira | 23688 | PED-865985 | 000000000012965 | etapa 20; cancelada=S; faturada=N | CIF | liberada | LEITE EM PO INTEGRAL HORIZONTE 1KG — 1 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 1 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| IRMAOS GARBELOTTO LTDA | Gabriel Vieira | 23690 | PED-853979 | 000000000012964 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 25 kg<br>OKEY LAC ACAI 1KG — 2 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| PARATI LANCHONETE E SORVETERIA LTDA | Gabriel Vieira | 23691 | PED-841977 | 000000000012963 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 4 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 1 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| SORVETES SABOROSOS LTDA | Gabriel Vieira | 23692 | PED-829977 | 000000000012962 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 2 kg<br>OKEY LAC ACAI 1KG — 2 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| F. C. BONVECHIO | Gabriel Vieira | 23695 | PED-819001 | 000000000012961 | etapa 20; cancelada=S; faturada=N | CIF | liberada | LEITE EM PO INTEGRAL HORIZONTE 1KG — 1 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 4 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| J.DOS S.BITENCOURT SORVETERIA | Gabriel Vieira | 23698 | PED-810918 | 000000000012960 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC PRO 1 kG - AMOSTRA — 2 kg<br>OKEY LAC CREAM 1KG - AMOSTRA — 2 kg<br>OKEY LAC ACAI 1KG — 1 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| ICE WORLD ACAI LTDA | Gabriel Vieira | 23701 | PED-801479 | 000000000012959 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 5 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 1 kg<br>OKEY LAC ACAI 1KG — 5 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| L VEIGA SORVETERIA LTDA | Gabriel Vieira | 23702 | PED-792052 | 000000000012958 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 2 kg<br>OKEY LAC ACAI 1KG — 2 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| KELLO MAIS SORVETES LTDA | Gabriel Vieira | 23703 | PED-783966 | 000000000012957 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 25 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| ICE POWER ACAI LTDA | Gabriel Vieira | 23704 | PED-775983 | 000000000012956 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC ACAI 1KG — 2 kg<br>OKEY LAC CREAM 1KG - AMOSTRA — 2 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| GRUPO OH DELICIA LTDA | Gabriel Vieira | 23705 | PED-680984 | 000000000012955 | etapa 20; cancelada=S; faturada=N | CIF | liberada | MALTODEXTRINA 25KG — 5 kg<br>OKEY LAC CREAM 1KG - AMOSTRA — 5 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 5 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| D. S. MIZOGUCHI SORVETERIA | Gabriel Vieira | 23707 | PED-585805 | 000000000012951 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC PRO 1 kG - AMOSTRA — 2 kg<br>OKEY LAC CREAM 1KG - AMOSTRA — 2 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| MB COMERCIO, DISTRIBUICAO E LOGISTICA LTDA | Gabriel Vieira | 23710 | PED-666973 | 000000000012954 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC ACAI 1KG — 4 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| 46.376.898 CHRISTIAM FERNANDO DINIZ LOPES | Gabriel Vieira | 23712 | PED-656977 | 000000000012953 | etapa 20; cancelada=S; faturada=N | CIF | liberada | LEITE EM PO INTEGRAL HORIZONTE 1KG — 3 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 3 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |
| ASTURIAS DO GUARUJA SORVETES LTDA | Gabriel Vieira | 23716 | PED-610990 | 000000000012952 | etapa 20; cancelada=S; faturada=N | CIF | liberada | OKEY LAC CREAM 1KG - AMOSTRA — 4 kg | tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie |

## 2) Candidatos CIF sem Omie — revisar/confirmar antes de aprovar

| Cliente | Vendedor | Card | Pedido | Nº Omie | Status real Omie (bruto) | Entrega atual | status_amostra atual | Itens | O que vai mudar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R M GARCIA REPRESENTACOES LTDA | Rafael | 22708 | PED-112981 | sem Omie | sem Omie | CIF | liberada | COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 4 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 5 kg<br>OKEY LAC ACAI 1KG — 20 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 4 kg<br>ACHOCOLATADO CHOCOMINAS PREMIUM 200G — 4 kg<br>OKEY LAC PANIFICACAO 1KG — 20 kg | se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar |
| JACKSON DE SOUSA SILVA | Rafael | 22709 | PED-407475 | sem Omie | sem Omie | CIF | liberada | COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 5 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 6 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 5 kg<br>ACHOCOLATADO CHOCOMINAS PREMIUM 200G — 5 kg<br>OKEY LAC PANIFICACAO 1KG — 10 kg | se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar |
| JEFERSON FREITAS DE MELO  | Rafael | 22710 | PED-630814 | sem Omie | sem Omie | CIF | liberada | COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 5 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 6 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 5 kg<br>ACHOCOLATADO CHOCOMINAS PREMIUM 200G — 5 kg<br>OKEY LAC PANIFICACAO 1KG — 10 kg | se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar |
| MSD COMERCIO DE ALIMENTOS LTDA | Sem vendedor | 23336 | PED-522176 | sem Omie | sem Omie | CIF | liberada | OKEY LAC PRO 1 kG - AMOSTRA — 1 kg<br>OKEY LAC CREAM 1KG - AMOSTRA — 1 kg<br>OKEY LAC ACAI 1KG — 1 kg | se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar |
| ROCA DISTRIBUIDORA DE PRODUTOS ALIMENTICIOS LTDA | Sem vendedor | 23341 | PED-810089 | sem Omie | sem Omie | CIF | liberada | OKEY LAC ACAI 1KG — 1 kg | se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar |

## 3) Ativos no Omie — NÃO MEXER

| Cliente | Vendedor | Card | Pedido | Nº Omie | Status real Omie (bruto) | Entrega atual | status_amostra atual | Itens | Decisão |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| COMERCIAL DE ALIMENTOS JSMC LTDA | Antônio Ferreira | 22727 | PED-735324 | 000000000012097 | etapa 80; cancelada=N; faturada=S | FOB | entregue | CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 2 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 2 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 2 kg<br>ACHOCOLATADO CHOCOMINAS PREMIUM 200G — 2 kg | não mexer |
| MERCADO SOBRAL LTDA | Antônio Ferreira | 22728 | PED-056604 | 000000000012098 | etapa 80; cancelada=N; faturada=S | CIF | entregue | COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg | não mexer |
| INDUSTRIA E COMERCIO DE PRODUTOS ALIMENTICIOS GELONI LTDA | Bernardo Nery | 23399 | PED-511038 | 000000000012605 | etapa 80; cancelada=N; faturada=S | CIF | entregue | LEITE EM PO DESNATADO HORIZONTE 25KG — 2 kg | não mexer |
| TASSY SORVETES E ALIMENTOS LTDA | Gabriel Vieira | 23505 | PED-916444 | 000000000012974 | etapa 60; cancelada=N; faturada=S | CIF | faturado | OKEY LAC PRO 1 kG - AMOSTRA — 2 kg<br>AMOSTRA - GLUCOSE EM PÓ 1KG — 1 kg | não mexer |
| SORVETERIA MR LTDA | Gabriel Vieira | 23728 | PED-834654 | 000000000013006 | etapa 20; cancelada=N; faturada=N | CIF | liberada | LEITE EM PO INTEGRAL HORIZONTE 1KG — 1 kg<br>LEITE EM PO DESNATADO HORIZONTE 25KG — 1 kg<br>SORO DE LEITE EM PO HORIZONTE 25KG — 1 kg | não mexer |
| L. A. DE A. SOUZA - COMERCIO DE ACAI | Gabriel Vieira | 24565 | PED-566475 | 000000000013297 | etapa 20; cancelada=N; faturada=N | CIF | — | OKEY LAC CREAM 25KG — 25 kg | não mexer no pedido/Omie; tratar somente o vínculo do card no Grupo 1 |
| MAX COMERCIO E DISTRIBUIDORA DE ACAI LTDA | Gabriel Vieira | 23963 | PED-990396 | 000000000013094 | etapa 20; cancelada=N; faturada=N | CIF | — | AMOSTRA - OKEY LAC ACAI 50G — 1 kg | não mexer no pedido/Omie; tratar somente o vínculo do card no Grupo 1 |

## 4) Já estão como VISITA — não mudar frete, mas todos estão zerados

| Cliente | Vendedor | Card | Pedido | Nº Omie | Status real Omie (bruto) | Entrega atual | status_amostra atual | Itens | Decisão |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSA FABRICA DE GELADOS COMESTIVEIS LTDA | Wiliam Rodrigues | 24183 | PED-378329 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| SORVETERIA SOL KARIOKA LTDA. | Wiliam Rodrigues | 24185 | PED-503664 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| SORVETECO II SORVETERIA LTDA | Wiliam Rodrigues | 24186 | PED-034401 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| MEXICANDO SORVETERIA LTDA | Wiliam Rodrigues | 24187 | PED-404335 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| SORVETERIA PAINEIRAS LTDA | Wiliam Rodrigues | 24189 | PED-486266 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| SPESSE RODRIGUES SORVETERIA LTDA | Wiliam Rodrigues | 24582 | PED-795565 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| ACAI DO FORTE LTDA | Wiliam Rodrigues | 24612 | PED-586378 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| G. L. SORVETERIA LTDA | Wiliam Rodrigues | 24613 | PED-640696 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| ICE RIO SORVETES LTDA | Wiliam Rodrigues | 24614 | PED-740916 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| J A O PORTO LTDA | Wiliam Rodrigues | 24617 | PED-169252 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| PICOLES KISABOR INDUSTRIA E COMERCIO LTDA | Wiliam Rodrigues | 24618 | PED-483521 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |
| ACAI DA SERRA INDUSTRIA E COMERCIO DE SORVETE LTDA | Wiliam Rodrigues | 24619 | PED-564173 | sem Omie | sem Omie | VISITA | liberada | ⚠️ zerado | não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização |

## 5) FOB/outros cancelados — fora do escopo automático, revisar

| Cliente | Vendedor | Card | Pedido | Nº Omie | Status real Omie (bruto) | Entrega atual | status_amostra atual | Itens | Decisão |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FAUSTINIANO JONAS CARDOSO LOPES | Antônio Ferreira | 22685 | PED-341708 | sem Omie | sem Omie | FOB | liberada | LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>OKEY LAC ACAI 1KG — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| HIPER MERCADO CORACAO LTDA | Antônio Ferreira | 22686 | PED-998619 | sem Omie | sem Omie | FOB | liberada | LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| COMERCIAL DE ALIMENTOS UNIAO - MERCFRUT LTDA | Antônio Ferreira | 22687 | PED-460634 | sem Omie | sem Omie | FOB | liberada | CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| ADELZI ALVES DA SILVA NUNES | Antônio Ferreira | 22699 | PED-953117 | sem Omie | sem Omie | FOB | liberada | COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>LEITE EM PO INTEGRAL HORIZONTE 25KG — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| RITA ALINE SOUZA LIMA LTDA | Antônio Ferreira | 22700 | PED-542420 | sem Omie | sem Omie | FOB | liberada | LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| MACIA ALENCAR SOUSA | Antônio Ferreira | 22701 | PED-176442 | sem Omie | sem Omie | FOB | liberada | LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| JOSE MENDES FILHO DE PRESIDENTE DUTRA | Antônio Ferreira | 22702 | PED-049351 | sem Omie | sem Omie | FOB | liberada | LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg<br>COMPOSTO LACTEO C/ MALTODEXTRINA SABOR LEITE 200G — 1 kg<br>CAFE ALMOFADA GRAO DE MINAS EXTRA FORTE 250G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| MARENDA & HAUER LTDA | Bernardo Nery | 23237 | PED-994012 | 000000000012292 | etapa 20; cancelada=S; faturada=N | FOB | liberada | OKEY LAC CREAM PLUS 25KG — 1 kg<br>LEITE EM PO INTEGRAL HORIZONTE 200G — 1 kg | fora do escopo CIF→Visita; revisar manualmente |
| ARITA SORVETES & ACAI LTDA | Glayvson Timoteo | 23426 | PED-835583 | sem Omie | sem Omie | FOB | solicitada | LEITE EM PÓ INTEGRAL IMPORTADO 25KG — 1 kg | fora do escopo CIF→Visita; revisar manualmente |

## Status brutos consultados

As respostas completas do StatusPedido estão em `backups/_omie-status-consulta-investigacao.json`. Padrão observado: pedidos cancelados mantêm `etapa='20'`, mas vêm com `cancelada='S'`; ativos em Faturar vêm `etapa='20', cancelada='N'`; Faturado `etapa='60'`; Entregue `etapa='80'`.
