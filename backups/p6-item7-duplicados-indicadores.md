# P6 — Os 26 duplicados “Perdido” entram nos indicadores?

Gerado em: 2026-12-01T15:10:44.327Z

## Resposta

**Sim, entram.** Os 26 cards do relatório final estão hoje com:

- `etapa='perdido'`
- `motivo_perda='Duplicado — encerrado em 30/11'`
- `categoria_perda=null`
- `arquivado_duplicata=false`
- `data_perda=2026-12-01`

A deduplicação encerrou assim em `backend/scripts/_item7-corrigir-v2.cjs:43-49`. Como não marcou `arquivado_duplicata=true`, os indicadores não têm regra para excluí-los.

**Achado adicional:** o banco tem **27** cards com esse mesmo motivo, não só 26. O card extra é processado na primeira execução interrompida das 02:02 e ficou fora do relatório final porque a segunda execução o pulou por já estar perdido.

## Onde o código decide

| Arquivo:linha | Regra | Efeito |
| --- | --- | --- |
| frontend/src/utils/relatoriosFase2.ts:296 | `clientesRaw.filter(c => !c.arquivadoDuplicata)` | somente duplicatas arquivadas saem da consolidação; estes 26 não saem |
| frontend/src/components/views/RelatoriosView.tsx:822 | `clientesProp.filter(c => !c.arquivadoDuplicata && ids.has(c.id))` | mantém os 26 nos cards visíveis |
| frontend/src/components/views/RelatoriosView.tsx:909-921 | `filter(c => c.etapa === 'perdido'); categoriaPerda \|\| 'outro'` | conta como perda e classifica em Outro |
| frontend/src/utils/relatoriosFase2.ts:889-895 | `c.etapa !== 'perdido' ... dataPerda dentro da janela` | inclui em Perdidas (período) |
| frontend/src/utils/relatoriosFase2.ts:899-904 | `empresasPerdidasNoPeriodo entra no denominador da taxa de conversão` | impacta conversão por empresa única |
| frontend/src/components/views/DashboardView.tsx:181,704-709 | `fc.filter(c => c.etapa === 'perdido')` | dashboard clássico também conta, sem excluir motivo de duplicidade |
| backend/src/ai-functions.ts:1124-1131 | `clientes.filter(c => c.etapa === 'perdido' ...)` | relatório de IA/backend também conta |

## Impacto prático

- **Perdas / motivos de perda:** contam como cards perdidos; como `categoria_perda` está nula, entram em **Outro**.
- **Perdidas no período:** contam quando o período inclui **01/12/2026**.
- **Conversão do período:** entram no denominador `ganhas ÷ (ganhas + perdidas)`, mas agrupados por empresa única. São **27 documentos distintos** incluindo o extra, então podem representar até +27 empresas perdidas no denominador.
- **Dashboard clássico:** também não exclui motivo de duplicidade; porém o recorte de período é feito antes por `dataEntradaEtapa`/`ultimaInteracao`, não por `dataPerda`.
- **Relatório de IA/backend:** conta diretamente `etapa='perdido'` e agrupa categoria nula como **Outro**.

## Estado atual dos 26 do relatório final

| Cliente | CNPJ/CPF | Card encerrado | Etapa atual | Motivo | Categoria | Data perda | Arquivado duplicata? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SORVETERIA MOURA LTDA | 18.967.018/0001-22 | 24577 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| LEITETEM SORVETERIA LTDA | 52.024.046/0001-44 | 24278 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| ICELEX SORVETES E PICOLES LTDA | 12.561.772/0001-81 | 24370 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| SORVETERIA ASPUMEL LTDA | 38.596.154/0001-60 | 24367 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| AMOR GELADO FABRICA DE PICOLE E SORVETES LTDA | 39.922.108/0001-77 | 24226 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| MAIS SABOR DE ACAI SORVETERIA LTDA | 19.836.140/0001-22 | 24274 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| WINICIUS COMERCIO DE ALIMENTOS LTDA | 67.532.434/0001-03 | 24276 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| SORVETERIA Q DELICIA GELADA LTDA | 02.998.688/0001-76 | 24272 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| CARAMUJO DISTRIBUIDORA DE EMBALAGENS LTDA | 37.989.605/0001-67 | 24270 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| REINALDO PEREIRA DA SILVA | 24.347.626/0001-37 | 24282 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| J M SORVETERIA LTDA | 07.669.115/0001-12 | 24280 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| MALTA COMERCIO DE SORVETES LTDA | 61.520.002/0001-04 | 24230 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| AMAZZON EASY COMERCIO DE ALIMENTOS, IMPORTACAO E EXPORTACAO LTDA | 31.093.609/0001-86 | 24239 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| SORVETES PRESTIGIO LTDA | 11.519.358/0001-41 | 24237 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| LA BAMBA INDUSTRIA DE SORVETES LTDA | 34.084.938/0001-59 | 24228 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| TEKOA ACAI E SORVETE LTDA | 49.851.198/0001-06 | 24241 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| MAGIA GELADA SORVETERIA LTDA | 20.862.180/0001-28 | 24232 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| MAX COMERCIO E DISTRIBUIDORA DE ACAI LTDA | 68.798.287/0001-80 | 23957 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| PALETUBA INDUSTRIA E COMERCIO DE SORVETES LTDA | 33.630.303/0001-47 | 23779 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| 60.842.398 DARLAN HUMBERTO GONCALVES SOUSA | 60.842.398/0001-35 | 23609 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| 54.625.527 LUAN VIEIRA MOREIRA DOS SANTOS | 54.625.527/0001-30 | 23605 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| TATIANE CRISTINA MARCELINO | 11.433.721/0001-01 | 23276 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| CAMPOS COMERCIO DE PRODUTOS ALIMENTICIOS LTDA | 28.246.853/0001-27 | 22553 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| INDUSTRIA E COMERCIO DE SORVETES E PICOLES LTDA | 02.687.843/0001-33 | 23880 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| SORVETERIA KI-SABOR VARGEM GRANDE LTDA | 52.891.836/0001-27 | 23353 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |
| SORVETERIA SIMOES LTDA | 32.416.636/0001-05 | 23639 | perdido | Duplicado — encerrado em 30/11 | Outro (nula) | 2026-12-01 | não |

## Extra com o mesmo motivo, fora do relatório final

| Cliente | CNPJ/CPF | Card encerrado | Etapa atual | Motivo | Data perda | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| L. A. DE A. SOUZA - COMERCIO DE ACAI | 21.993.460/0001-38 | 24532 | perdido | Duplicado — encerrado em 30/11 | 2026-12-01 | Não está no relatório final de 26 porque foi processado na primeira execução interrompida das 02:02; consta no backup backup-item7-2026-12-01T02-02-10.json e foi pulado na segunda execução por já estar perdido. |
