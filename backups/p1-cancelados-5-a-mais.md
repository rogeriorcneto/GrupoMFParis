# P1 — Os 5 cancelados a mais no item 3

Gerado em: 2026-12-01T15:10:44.327Z

## Resposta curta

O selo/contagem de falhas do Omie era **114** porque usa: `status='confirmado' + sem omie_codigo + com omie_erro` (`frontend/src/components/views/AprovacaoView.tsx:194-195`). O cancelamento do item 3 usou um filtro mais amplo: `omie_erro IS NOT NULL AND status NOT IN ('cancelado','recusado')` (`backend/scripts/_item3-backup-e-cancelar.cjs:19`), sem exigir `omie_codigo IS NULL`.

Assim, entraram **5 pedidos que já tinham sido enviados ao Omie** e por isso tinham `omie_codigo`/`omie_numero`, mas que também tinham `omie_erro` com a mensagem “já foi enviado ao Omie”. A partição do backup confirma: **114 sem código Omie + 5 com código Omie = 119**. Não há nenhum outro tipo de diferença.

## Lista dos 5

| Pedido | ID | Cliente | Vendedor | Tipo | Valor | Kg | Código Omie | Nº Omie | Erro registrado | Por que entrou |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PED-079667 | 910 | SUMMERLAND INDUSTRIA E COMERCIO LTDA | Eridiane Couto | venda | R$ 2.117,75 | 125 | 9731794007 | 000000000013045 | Pedido 910 já foi enviado ao Omie (código: 9731794007) | Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas. |
| PED-508412 | 172 | PARAISO DOS SORVETES INDUSTRIA E COMERCIO DE ALIMENTOS LTDA | Wiliam Rodrigues | bonificacao | R$ 0,40 | 4 | 9682863403 | 000000000012005 | Pedido 172 já foi enviado ao Omie (código: 9682863403) | Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas. |
| PED-718132 | 171 | JOANA ELODIA DE MAGALHAES | Wiliam Rodrigues | bonificacao | R$ 0,50 | 5 | 9682429697 | 000000000011996 | Pedido 171 já foi enviado ao Omie (código: 9682429697) | Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas. |
| PED-830249 | 990 | BASTO MESQUITA DISTRIBUICAO E LOGISTICA LTDA | Bernardo Nery | venda | R$ 154.280,00 | 7.000 | 9735181879 | 000000000013170 | Pedido 990 já foi enviado ao Omie (código: 9735181879) | Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas. |
| PED-899463 | 176 | J D A ROCHA SERENA SORVETES | Wiliam Rodrigues | venda | R$ 5.012,50 | 250 | 9682863379 | 000000000012004 | Pedido 176 já foi enviado ao Omie (código: 9682863379) | Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas. |

## Observação

Os 5 não eram “falhas pendentes” no sentido do selo: o erro informa justamente que uma tentativa posterior esbarrou no fato de o pedido já ter sido enviado. Eles foram cancelados porque a query operacional do item 3 não repetiu a condição `omie_codigo IS NULL` do selo.

## Papel do _fix119.cjs

`backend/scripts/_fix119.cjs` não participou da escolha dos 119: ele apenas releu a lista já cancelada, gravou backup e corrigiria para `cancelado` quem ainda estivesse `recusado`. No backup dele os 119 já constam como cancelados; portanto ele não explica a diferença 119-vs-114. A diferença nasce no filtro do item 3.
