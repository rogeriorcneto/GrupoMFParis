# Grupo 4 — Duplicados que escaparam da trava

Gerado em: 2026-12-01T22:14:25.946Z

## Liga Comércio — dois cards abertos em Proposta

**Principal provável:** **24557**. Motivo: Parece o principal operacional: é o CNPJ matriz (/0001-67), tem tarefas e está ligado ao histórico comercial real da mesma unidade (23771 com pedido/proposta). Os cards ativos compartilham o mesmo endereço e o mesmo omie_codigo 9730185405, o que fortalece a duplicidade real. Mas há evidência contrária: o card legado 22461 foi arquivado apontando card_principal_id=24341; por isso a consolidação precisa de aprovação explícita.

24557 (C2) e 24341 (C3) estão simultaneamente abertos em Proposta. Usam CNPJs de filiais diferentes, mas têm a mesma razão social/fantasia, mesmo endereço operacional e mesmo código Omie. 23928 e 23771 são os ciclos perdidos que explicam a numeração.

| Cliente | ID | Etapa | Ciclo | CNPJ/CPF | Vínculos/ciclo | Vendedor | Endereço/Omie/telefone | Contagem de vínculos | Pedidos |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | 24557 | proposta | C2 | 28.157.298/0001-67 | ef 23771; origem 23771; principal —; arquivado não | Gabriel Vieira | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190<br>Omie 9730185405; tel (11) 98453-3041 | 0 pedido(s); 0 proposta(s); 2 tarefa(s); 1 interação(ões) | — |
| LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | 24341 | proposta | C3 | 28157298000248 | ef 23928; origem 23928; principal —; arquivado não | Gabriel Vieira | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190<br>Omie 9730185405; tel (11) 98453-3041 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 0 interação(ões) | — |
| LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | 23928 | perdido | C2 | 28157298000248 | ef 23928; origem —; principal —; arquivado não | Gabriel Vieira | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190<br>Omie 9730185405; tel (11) 98453-3041 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 0 interação(ões) | — |
| LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | 23771 | perdido | C1 | 28.157.298/0001-67 | ef 23771; origem —; principal —; arquivado não | Gabriel Vieira | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190<br>Omie 9730185405; tel (11) 98453-3041 | 1 pedido(s); 1 proposta(s); 0 tarefa(s); 9 interação(ões) | PED-992496/venda/cancelado/000000000013055 |
| Liga Comercio de Produtos Para Sorvetes Ltda | 22461 | prospecção | C1 | 28157298000248 | ef 22461; origem —; principal 24341; arquivado sim | Gabriel Vieira | Rua Bueno Brandão, 163, Jardim São José, Guarulhos, SP, 07143030<br>Omie —; tel +55 11947177796 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 0 interação(ões) | — |

## Casa da Panificação — dois cards em Leads

**Principal provável:** **22266**. Motivo: Entre os dois cards em Leads, 22266 parece principal apenas SE a decisão comercial for consolidar a empresa em um único card: é CNPJ matriz (/0001-61), mais antigo e sem vínculos operacionais relevantes. Atenção: os endereços de /0001-61 e /0003-23 são diferentes; ao contrário da Liga, não há prova de mesma unidade física/código Omie. Pode ser duplicidade comercial de carteira, não necessariamente a mesma filial.

Os dois cards em Leads são 22266 e 22268. Há ainda uma terceira filial /0002-42: 22267 foi encerrado por engano em 01/12 (Grupo 3) e gerou 25044 em Proposta. Isso precisa ser considerado antes de mesclar/arquivar qualquer card.

| Cliente | ID | Etapa | Ciclo | CNPJ/CPF | Vínculos/ciclo | Vendedor | Endereço/Omie/telefone | Contagem de vínculos | Pedidos |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | 22266 | lead | C1 | 03.838.986/0001-61 | ef 22266; origem —; principal —; arquivado não | Sem vendedor | ANACLETO BUSATO, SN, SERTAO DO MARUIM, SAO JOSE, SC, 88122-022<br>Omie —; tel (48) 99912-8312 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 1 interação(ões) | — |
| CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | 22268 | lead | C1 | 03.838.986/0003-23 | ef 22268; origem —; principal —; arquivado não | Sem vendedor | SC 401, 4850, SACO GRANDE, FLORIANOPOLIS, SC, 88032-005<br>Omie —; tel (48) 99912-8312 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 1 interação(ões) | — |
| CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | 22267 | perdido | C1 | 03.838.986/0002-42 | ef 22267; origem —; principal —; arquivado não | Sem vendedor | ALEIXO ALVES DE SOUZA, 102, BARREIROS, SAO JOSE, SC, 88110-060<br>Omie 9713435754; tel (48) 99912-8312 | 1 pedido(s); 0 proposta(s); 0 tarefa(s); 3 interação(ões) | PED-394793/bonificacao/cancelado/000000000012499 |
| CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | 25044 | proposta | C3 | 03.838.986/0002-42 | ef 22267; origem 22267; principal —; arquivado não | Sem vendedor | ALEIXO ALVES DE SOUZA, 102, BARREIROS, SAO JOSE, SC, 88110-060<br>Omie 9713435754; tel (48) 99912-8312 | 0 pedido(s); 0 proposta(s); 0 tarefa(s); 0 interação(ões) | — |

## Por que passaram pela trava

A trava atual está em `frontend/src/utils/funil-logic.ts:323-331`. O defeito prático é a ordem das checagens: quando **os dois cards têm documento**, a função retorna já na comparação de CNPJ/CPF (linhas 326-328) e **não chega a comparar omie_codigo nem razão social**. Assim, filiais com CNPJ diferente escapam mesmo quando têm o mesmo código Omie/endereço — caso claro da Liga. Além disso, cards antigos foram criados antes da regularização de `empresa_funil_id`; então a mesma empresa ficou espalhada em famílias distintas. Na Casa da Panificação, os endereços indicam filiais físicas possivelmente distintas, então a consolidação é uma decisão comercial, não uma certeza técnica. Nenhuma alteração foi feita — isto é apenas a lista para decisão de merge/arquivamento.
