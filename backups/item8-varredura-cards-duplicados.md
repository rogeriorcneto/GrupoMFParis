# Item 8 — Varredura de cards duplicados abertos no funil comercial

Gerado em: 02/12/2026, 11:09 BRT / 2026-12-02T14:09:02.531Z

**Nenhuma alteração foi feita no banco.** Esta é somente uma lista para aprovação.

## Resumo executivo

- **27 clientes/grupos de empresa** com mais de um card aberto em etapas comerciais.
- **60 cards abertos comerciais** envolvidos.
- Etapas comerciais consideradas: **Leads, Prospecção, Proposta e Negociação**.
- Coexistências permitidas ignoradas: **Follow-up** ou **Amostra** junto de Proposta/Negociação.
- Casos conhecidos ainda visíveis: **Liga Comércio** marcado como “já em correção”; **Casa da Panificação** marcado como caso conhecido/indeciso e **não consolidar**.

## Critério usado

1. **Aberto comercial:** etapa `lead`, `prospecção`, `proposta` ou `negociacao`, com `arquivado_duplicata` diferente de true (false ou null).
2. **Encerrado/não comercial:** `perdido`, `arquivado`, `inativo`, `amostra_perdida` não contam. `follow_up` e `amostra` foram excluídos da violação por regra de coexistência permitida.
3. **Mesma empresa:** uni cards por `empresa_funil_id` e também pela **raiz do CNPJ** (8 primeiros dígitos). A raiz foi necessária porque Liga/Casa têm famílias `empresa_funil_id` separadas e CNPJs completos de filiais diferentes. CPF exato foi testado como fallback quando não há CNPJ, mas **não acrescentou nenhum caso** nesta execução.
4. **Atenção:** raiz de CNPJ agrupa filiais da mesma pessoa jurídica. Quando há filiais/endereços diferentes, a linha é uma **candidata à revisão**, não uma ordem de consolidação. Sensibilidade do critério nesta base: só `empresa_funil_id` = **1** grupo; só CNPJ completo = **1**; só raiz de CNPJ = **27**. Os 27 abaixo usam a união por família/ciclo + raiz legal justamente para não omitir filiais dos casos conhecidos. Nome/endereço/Omie **não** foram usados como chave de agrupamento; há **224** cards sem CNPJ de 14 dígitos, que só entram se já estiverem ligados por `empresa_funil_id`.
5. No banco, as etapas encontradas foram: `prospecção` (754), `proposta` (579), `arquivado` (328), `follow_up` (314), `lead` (311), `perdido` (257), `negociacao` (94), `amostra_perdida` (63), `amostra` (48), `inativo` (4). Não há etapa `ganho` nesta base; o encerramento aparece principalmente como `perdido`, `arquivado`, `inativo` ou `arquivado_duplicata=true`.
6. “Notas” são `interacoes.tipo='nota'`; o total de interações já inclui notas.

## Contagem por tipo de violação

| Tipo de violação | Grupos |
| --- | --- |
| 2×Leads | 2 |
| 2×Leads + Proposta | 1 |
| 2×Proposta | 3 |
| 2×Prospecção | 11 |
| 3×Proposta | 1 |
| 3×Prospecção | 2 |
| 3×Prospecção + Proposta | 1 |
| Lead + Proposta | 1 |
| Lead + Prospecção | 1 |
| Prospecção + Proposta | 4 |

## Lista agrupada por tipo


## 2×Leads

### 1. EVANDO AVELAR DUARTE

- **CNPJ raiz:** 42845347 | **CNPJs nos cards:** 42.845.347/0001-85, 42.845.347/0002-66
- **Vendedor(es):** Sem vendedor/Banco
- **Principal provável:** **18407** (confiança média) — Maior histórico operacional entre os cards abertos (score 20; próximo 7). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 42845347 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18407, 18408).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9506046928).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18407 | EVANDO AVELAR DUARTE | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 42.845.347/0001-85 | 18407 | 0/3/0/0 | 0/2 | RUA PROFESSOR HERCULINO FRANCA, 54, CENTRO, Sete Lagoas, MG, 35700023 | 9506046928 | — |
| 18408 | EVANDO AVELAR DUARTE | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 42.845.347/0002-66 | 18408 | 0/1/0/0 | 0/2 | AVENIDA BERNARDO CANDIDO MASCARENHAS, 105, JARDIM EUROPA, Sete Lagoas, MG, 35701047 | — | — |

### 2. SORVETACA SORVETERIA LTDA

- **CNPJ raiz:** 54855725 | **CNPJs nos cards:** 54.855.725/0001-90, 54.855.725/0003-52
- **Nomes diferentes nos cards:** SORVETACA SORVETERIA LTDA - ME / SORVETACA SORVETERIA LTDA
- **Vendedor(es):** Sem vendedor/Banco
- **Principal provável:** **18555** (confiança alta) — Maior histórico operacional entre os cards abertos (score 92; próximo 27). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 54855725 (filiais /0001, /0003); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18395, 18555).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18395 | SORVETACA SORVETERIA LTDA - ME | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 54.855.725/0001-90 | 18395 | 0/5/0/0 | 0/2 | AVENIDA CLARA NUNES, 550, RENASCENCA, Belo Horizonte, MG, 31130680 | — | — |
| 18555 | SORVETACA SORVETERIA LTDA | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 54.855.725/0003-52 | 18555 | 0/18/0/0 | 0/2 | RUA BELMIRO BRAGA, 729, CAICARA ADELAIDE, Belo Horizonte, MG, 30720520 | — | — |


## 2×Leads + Proposta

### 3. CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA

- **CNPJ raiz:** 03838986 | **CNPJs nos cards:** 03.838.986/0001-61, 03.838.986/0003-23, 03.838.986/0002-42
- **Vendedor(es):** Sem vendedor/Banco
- **Status conhecido:** caso conhecido — Casa da Panificação (22266/22268); NÃO consolidar, usuário indeciso
- **Principal provável:** **22266** (confiança baixa) — Empate operacional entre 22266/22268 com score 4; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 03838986 (filiais /0001, /0002, /0003); não presumir automaticamente mesma unidade física.
- 3 famílias/ciclos distintos de empresa_funil_id (22266, 22268, 22267).
- 3 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9713435754).
- Relação com correções já mapeadas: Grupo 3 — novo ciclo criado em 01/12.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22266 | CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | lead | C1 | 15/07/2026, 16:49 BRT | Sem vendedor/Banco | 03.838.986/0001-61 | 22266 | 1/0/0/1 | 0/2 | ANACLETO BUSATO, SN, SERTAO DO MARUIM, SAO JOSE, SC, 88122-022 | — | — |
| 22268 | CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | lead | C1 | 15/07/2026, 17:02 BRT | Sem vendedor/Banco | 03.838.986/0003-23 | 22268 | 1/0/0/1 | 0/2 | SC 401, 4850, SACO GRANDE, FLORIANOPOLIS, SC, 88032-005 | — | — |
| 25044 | CASA DA PANIFICACAO COMERCIO DE PRODUTOS PARA PANIFICACAO LTDA | proposta | C3 | 01/12/2026, 18:06 BRT | Sem vendedor/Banco | 03.838.986/0002-42 | 22267 | 0/0/0/0 | 0/0 | ALEIXO ALVES DE SOUZA, 102, BARREIROS, SAO JOSE, SC, 88110-060 | 9713435754 | Grupo 3 — novo ciclo criado em 01/12 |


## 2×Proposta

### 4. COMERCIO DE MIX E ACAI DO VALLE LTDA

- **CNPJ raiz:** 36951535 | **CNPJs nos cards:** 36.951.535/0003-57, 36.951.535/0001-95
- **Vendedor(es):** Sem vendedor/Banco, Eridiane Couto
- **Principal provável:** **24513** (confiança média) — Maior histórico operacional entre os cards abertos (score 12; próximo 8). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 36951535 (filiais /0001, /0003); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22271, 22881).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Códigos Omie distintos (9635226607, 9535718506), compatível com filiais/unidades diferentes.
- Vendedores/titularidade diferentes: Sem vendedor/Banco, Eridiane Couto.
- Também há card(s) aberto(s) fora das etapas comerciais e NÃO contado(s) como violação: 22881 em follow_up.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 24287 | COMERCIO DE MIX E ACAI DO VALLE LTDA | proposta | C2 | 17/11/2026, 17:37 BRT | Sem vendedor/Banco | 36.951.535/0003-57 | 22271 | 2/0/0/2 | 0/1 | RUA DURVAL BARBOSA DA CUNHA, 0, PIRANGA, Juazeiro, BA, 48900094 | 9635226607 | — |
| 24513 | COMERCIO DE MIX E ACAI DO VALLE LTDA | proposta | C2 | 20/11/2026, 03:35 BRT | Eridiane Couto | 36.951.535/0001-95 | 22881 | 2/1/0/2 | 0/0 | GIUSEPPE MUCCINI, 410 A, PIRANGA, JUAZEIRO, BA, 48900-150 | 9535718506 | — |

Cards abertos ignorados pela exceção de coexistência: **22881** (follow_up, C1).

### 5. INDUSTRIA DE SORVETES E PICOLES AMOR NO PALITO LTDA

- **CNPJ raiz:** 28207146 | **CNPJs nos cards:** 28.207.146/0001-21
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **indeterminado** — Empate de histórico/score (3) entre 25018/25020; não há evidência suficiente para apontar principal.
- Mesmo CNPJ completo nos cards abertos — duplicidade forte.
- Mesma família empresa_funil_id 23282.
- Endereço operacional igual/normalizado entre os cards abertos.
- Mesmo código Omie 9492677402 em mais de um card — indício forte de mesma unidade.
- Também há card(s) aberto(s) fora das etapas comerciais e NÃO contado(s) como violação: 23282 em follow_up.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 25018 | INDUSTRIA DE SORVETES E PICOLES AMOR NO PALITO LTDA | proposta | C2 | 01/12/2026, 14:37 BRT | Izidório dos Santos | 28.207.146/0001-21 | 23282 | 0/0/0/0 | 0/0 | VANESSA CARDOSO DE LIRA, 421, IPANEMA, GUANAMBI, BA, 46430-000 | 9492677402 | — |
| 25020 | INDUSTRIA DE SORVETES E PICOLES AMOR NO PALITO LTDA | proposta | C3 | 01/12/2026, 14:38 BRT | Izidório dos Santos | 28.207.146/0001-21 | 23282 | 0/0/0/0 | 0/0 | VANESSA CARDOSO DE LIRA, 421, IPANEMA, GUANAMBI, BA, 46430-000 | 9492677402 | — |

Cards abertos ignorados pela exceção de coexistência: **23282** (follow_up, C1).

### 6. LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA

- **CNPJ raiz:** 28157298 | **CNPJs nos cards:** 28.157.298/0002-48, 28.157.298/0001-67
- **Vendedor(es):** Gabriel Vieira
- **Status conhecido:** já em correção — Liga Comércio (24557/24341)
- **Principal provável:** **24557** (confiança média) — Maior histórico operacional entre os cards abertos (score 15; próximo 4). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 28157298 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (23928, 23771).
- Endereço operacional igual/normalizado entre os cards abertos.
- Mesmo código Omie 9730185405 em mais de um card — indício forte de mesma unidade.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 24341 | LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | proposta | C3 | 17/11/2026, 17:37 BRT | Gabriel Vieira | 28.157.298/0002-48 | 23928 | 0/0/0/0 | 0/1 | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190 | 9730185405 | — |
| 24557 | LIGA COMERCIO DE PRODUTOS PARA SORVETES LTDA | proposta | C2 | 20/11/2026, 03:35 BRT | Gabriel Vieira | 28.157.298/0001-67 | 23771 | 1/2/0/1 | 0/0 | Avenida Vila Matias, 26, Jardim Santa Rita, Guarulhos, SP, 07143-190 | 9730185405 | — |


## 2×Prospecção

### 7. ACAI DA JUJU LTDA

- **CNPJ raiz:** 37620489 | **CNPJs nos cards:** 37.620.489/0001-04, 37.620.489/0001-01
- **Nomes diferentes nos cards:** ACAI DA JUJU LTDA / ARTHUR FELIPE SANTOS DE ASSIS 06131585636
- **Vendedor(es):** Eridiane Couto
- **Principal provável:** **22425** (confiança média) — Maior histórico operacional entre os cards abertos (score 11; próximo 1). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 37620489, mas sem filial diferente clara; verificar erro cadastral de dígito verificador.
- Mesmo sufixo de filial /0001 aparece com dígitos verificadores diferentes; provável inconsistência/typo de CNPJ, não evidência de filiais distintas.
- 2 famílias/ciclos distintos de empresa_funil_id (22425, 22582).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9217970421).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22425 | ACAI DA JUJU LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 37.620.489/0001-04 | 22425 | 1/1/0/1 | 0/1 | RUA ESTACIO DE SA, 36, VERA CRUZ, Sarzedo, MG, 32450000 | 9217970421 | — |
| 22582 | ARTHUR FELIPE SANTOS DE ASSIS 06131585636 | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 37.620.489/0001-01 | 22582 | 0/0/0/0 | 0/1 | RUA RUA MARIA LUIZA, 389, BRASILIA, Sarzedo, MG, 32450000 | — | — |

### 8. COMERCIO E INDUSTRIA EMES LTDA

- **CNPJ raiz:** 25710856 | **CNPJs nos cards:** 25.710.856/0002-62, 25.710.856/0001-81
- **Vendedor(es):** Wiliam Rodrigues
- **Principal provável:** **18714** (confiança baixa) — Maior histórico operacional entre os cards abertos (score 9; próximo 6). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 25710856 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18709, 18714).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9499251525).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18709 | COMERCIO E INDUSTRIA EMES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 25.710.856/0002-62 | 18709 | 0/1/0/0 | 0/1 | RUA JOSE XAVIER DE MORAES, 0, LAJINHA, Tabuleiro, MG, 36165000 | — | — |
| 18714 | COMERCIO E INDUSTRIA EMES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 25.710.856/0001-81 | 18714 | 0/1/0/0 | 0/1 | RUA PREF ORLANDO ALVIM GONCALVES, 44, SAO JOSE, Tabuleiro, MG, 36165000 | 9499251525 | — |

### 9. DISPAN ALIMENTOS LTDA

- **CNPJ raiz:** 06266584 | **CNPJs nos cards:** 06.266.584/0002-09, 06.266.584/0001-28
- **Vendedor(es):** Eridiane Couto
- **Principal provável:** **22292** (confiança média) — Maior histórico operacional entre os cards abertos (score 28; próximo 6). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 06266584 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22292, 22509).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9354430586).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22292 | DISPAN ALIMENTOS LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 06.266.584/0002-09 | 22292 | 2/4/0/0 | 0/1 | RUA DOS CRAVOS, 117, CHACARA DA AMIZADE, Álvares Machado, SP, 19160000 | 9354430586 | — |
| 22509 | DISPAN ALIMENTOS LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 06.266.584/0001-28 | 22509 | 0/1/0/0 | 0/1 | Avenida Manoel Goulart, 1885, Vila Santa Helena, Presidente Prudente, SP, 19015241 | — | — |

### 10. E. S. DA SILVA - DISTRIBUIDOR DE EMBALAGENS E FRIOS

- **CNPJ raiz:** 07005316 | **CNPJs nos cards:** 07.005.316/0002-04, 07.005.316/0001-15
- **Vendedor(es):** Wiliam Rodrigues
- **Principal provável:** **22536** (confiança alta) — Maior histórico operacional entre os cards abertos (score 74; próximo 8). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 07005316 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22366, 22536).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Códigos Omie distintos (9487729360, 9268097853), compatível com filiais/unidades diferentes.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22366 | E. S. DA SILVA - DISTRIBUIDOR DE EMBALAGENS E FRIOS | prospecção | C1 | 17/07/2026, 11:20 BRT | Wiliam Rodrigues | 07.005.316/0002-04 | 22366 | 2/0/0/2 | 0/1 | RUA TENENTE CORONEL CARDOSO, 524, CENTRO, Campos dos Goytacazes, RJ, 28010802 | 9487729360 | — |
| 22536 | E. S. DA SILVA - DISTRIBUIDOR DE EMBALAGENS E FRIOS | prospecção | C1 | 17/07/2026, 11:20 BRT | Wiliam Rodrigues | 07.005.316/0001-15 | 22536 | 8/11/0/8 | 0/0 | Avenida Carlos Alberto Chebabe, 545, Parque Guarus, Campos dos Goytacazes, RJ, 28070272 | 9268097853 | — |

### 11. FABRICA DE LATICINIOS MONTE AZUL LTDA

- **CNPJ raiz:** 28811123 | **CNPJs nos cards:** 28.811.123/0005-55, 28.811.123/0001-21
- **Vendedor(es):** Wiliam Rodrigues
- **Principal provável:** **18728** (confiança baixa) — Empate operacional entre 18685/18728 com score 6; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 28811123 (filiais /0001, /0005); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18685, 18728).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18685 | FABRICA DE LATICINIOS MONTE AZUL LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 28.811.123/0005-55 | 18685 | 0/1/0/0 | 0/1 | RUA JOSE CORDEIRO, 97, BAIRRO SAO SEBASTIAO, Bom Jesus do Norte, ES, 29460000 | — | — |
| 18728 | FABRICA DE LATICINIOS MONTE AZUL LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 28.811.123/0001-21 | 18728 | 0/1/0/0 | 0/1 | Rodovia Rj 230 Km 40, Usina Santa Isabel, Bom Jesus do Itabapoana, RJ, 28360000 | — | — |

### 12. FRUTAL SORVETES EIRELI

- **CNPJ raiz:** 25405605 | **CNPJs nos cards:** 25.405.605/0002-74, 25.405.605/0001-93
- **Nomes diferentes nos cards:** FRUTAL SORVETES EIRELI / FRUTAL SORVETES LTDA
- **Vendedor(es):** Wiliam Rodrigues, Eridiane Couto
- **Principal provável:** **18726** (confiança média) — Maior histórico operacional entre os cards abertos (score 12; próximo 1). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 25405605 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18726, 22534).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9315338269).
- Vendedores/titularidade diferentes: Wiliam Rodrigues, Eridiane Couto.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18726 | FRUTAL SORVETES EIRELI | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 25.405.605/0002-74 | 18726 | 2/1/0/1 | 0/0 | Avenida América Central, 11, Praia do Siqueira, Cabo Frio, RJ, 28911060 | 9315338269 | — |
| 22534 | FRUTAL SORVETES LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 25.405.605/0001-93 | 22534 | 0/0/0/0 | 0/1 | Avenida América Central, 2000, Praia do Siqueira, Cabo Frio, RJ, 28911060 | — | — |

### 13. JOAO BATISTA SANTOS DA SILVA ME CPF 618070106-78

- **CNPJ raiz:** 21638960 | **CNPJs nos cards:** 21.638.960/0002-32, 21.638.960/0001-51
- **Nomes diferentes nos cards:** SORVETERIA DOCE SABOR / JOAO BATISTA SANTOS DA SILVA ME CPF 618070106-78
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **23073** (confiança baixa) — Empate operacional entre 23071/23073 com score 1; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 21638960 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (23071, 23073).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23071 | SORVETERIA DOCE SABOR | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 21.638.960/0002-32 | 23071 | 0/0/0/0 | 0/1 | AVENIDA GETULIO VARGAS 147, CENTRO, VARZEA DA PALMA, MG, 39260-000 | — | — |
| 23073 | JOAO BATISTA SANTOS DA SILVA ME CPF 618070106-78 | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 21.638.960/0001-51 | 23073 | 0/0/0/0 | 0/1 | RUA DR ANTONIO G P COELHO 1572, CENTRO, VARZEA DA PALMA, MG, 39260-000 | — | — |

### 14. MGF DISTRIBUIDORA LTDA

- **CNPJ raiz:** 36356538 | **CNPJs nos cards:** 36.356.538/0003-42, 36.356.538/0001-80
- **Nomes diferentes nos cards:** TRILHAS DE GOIAS / MGF DISTRIBUIDORA LTDA
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **23216** (confiança baixa) — Empate operacional entre 23148/23216 com score 1; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 36356538 (filiais /0001, /0003); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (23148, 23216).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23148 | TRILHAS DE GOIAS | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 36.356.538/0003-42 | 23148 | 0/0/0/0 | 0/1 | RUA DO BONFIM 27, CENTRO, PIRENOPOLIS, GO, 72980-000 | — | — |
| 23216 | MGF DISTRIBUIDORA LTDA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 36.356.538/0001-80 | 23216 | 0/0/0/0 | 0/1 | QUADRA QUADRA 32 LOTE 18, PARQUE ESPLANADA III, VALPARAISO DE GOIAS, GO, 72876-332 | — | — |

### 15. NECTAR INDUSTRIA E COMERCIO DE SORVETES LTDA

- **CNPJ raiz:** 04654942 | **CNPJs nos cards:** 04.654.942/0002-25, 04.654.942/0001-44
- **Nomes diferentes nos cards:** SORVETES NECTAR MAUA / NECTAR INDUSTRIA E COMERCIO DE SORVETES LTDA
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **23209** (confiança média) — Maior histórico operacional entre os cards abertos (score 11; próximo 1). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 04654942 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (23203, 23209).
- Endereço operacional igual/normalizado entre os cards abertos.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23203 | SORVETES NECTAR MAUA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 04.654.942/0002-25 | 23203 | 0/0/0/0 | 0/1 | AVENIDA FEDERAL 315 QUADRA03                  LOTE  07, VILA SAO JORGE, ANAPOLIS, GO, 75044-155 | — | — |
| 23209 | NECTAR INDUSTRIA E COMERCIO DE SORVETES LTDA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 04.654.942/0001-44 | 23209 | 0/0/1/0 | 0/6 | AVENIDA FEDERAL 315 QUADRA03                  LOTE  07, VILA SAO JORGE, ANAPOLIS, GO, 75044-155 | — | — |

### 16. SORVETERIA SABORES DO NORTES LTDA

- **CNPJ raiz:** 44362133 | **CNPJs nos cards:** 44.362.133/0001-83, 44.362.133/0002-64
- **Vendedor(es):** Wiliam Rodrigues
- **Principal provável:** **18661** (confiança média) — Maior histórico operacional entre os cards abertos (score 28; próximo 6). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 44362133 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18659, 18661).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18659 | SORVETERIA SABORES DO NORTES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 44.362.133/0001-83 | 18659 | 0/1/0/0 | 0/1 | AVENIDA BEIRA MAR, 1350, PRAIA DO MORRO, Guarapari, ES, 29216010 | — | — |
| 18661 | SORVETERIA SABORES DO NORTES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 44.362.133/0002-64 | 18661 | 1/5/0/1 | 0/1 | AVENIDA BEIRA MAR, 2053, PRAIA DO MORRO, Guarapari, ES, 29216010 | — | — |

### 17. SORVETES SABORIZZE

- **CNPJ raiz:** 07081687 | **CNPJs nos cards:** 07.081.687/0001-86, 07.081.687/0002-67
- **Nomes diferentes nos cards:** SORVETES SABORIZZE / UILMA RIBEIRO DOS SANTOS SORVETES SABORIZZE
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **23156** (confiança baixa) — Empate operacional entre 23156/23213 com score 1; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 07081687 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (23156, 23213).
- 2 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23156 | SORVETES SABORIZZE | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 07.081.687/0001-86 | 23156 | 0/0/0/0 | 0/1 | DISTRITO INDUSTRIAL DE LUZIANIA SN QUADRA24                        MODULOS 6/7/18 E 19, DISTRITO INDUSTRIAL DE LUZIANIA (DIAL), LUZIANIA, GO, 72832-000 | — | — |
| 23213 | UILMA RIBEIRO DOS SANTOS SORVETES SABORIZZE | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 07.081.687/0002-67 | 23213 | 0/0/0/0 | 0/1 | RUA DR JOAO TEIXEIRA S/N QUADRA50                  LOTE  09A, CENTRO, LUZIANIA, GO, 72800-440 | — | — |


## 3×Proposta

### 18. OESA COMERCIO E REPRESENTACOES S/A

- **CNPJ raiz:** 81611931 | **CNPJs nos cards:** 81.611.931/0040-34, 81.611.931/0029-29, 81.611.931/0009-85
- **Nomes diferentes nos cards:** OESA COMERCIO E REPRESENTACOES S/A / OESA COMERCIO E REPRESENTACOES S/A - CD
- **Vendedor(es):** Flavia Batista, Sem vendedor/Banco
- **Principal provável:** **24317** (confiança média) — Maior histórico operacional entre os cards abertos (score 16; próximo 3). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 81611931 (filiais /0009, /0029, /0040); não presumir automaticamente mesma unidade física.
- 3 famílias/ciclos distintos de empresa_funil_id (23625, 23626, 18814).
- 3 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9654827501).
- Vendedores/titularidade diferentes: Flavia Batista, Sem vendedor/Banco.
- Também há card(s) aberto(s) fora das etapas comerciais e NÃO contado(s) como violação: 23625 em follow_up.
- Relação com correções já mapeadas: Grupo 3 — novo ciclo criado em 01/12.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 24317 | OESA COMERCIO E REPRESENTACOES S/A | proposta | C2 | 17/11/2026, 17:37 BRT | Flavia Batista | 81.611.931/0040-34 | 23625 | 1/2/0/1 | 0/1 | ROD BR 040, SN, KENNEDY, CONTAGEM, MG, 32145-900 | 9654827501 | — |
| 24318 | OESA COMERCIO E REPRESENTACOES S/A - CD | proposta | C2 | 17/11/2026, 17:37 BRT | Flavia Batista | 81.611.931/0029-29 | 23626 | 1/0/0/1 | 0/1 | V MANOEL JACINTO COELHO JUNIOR, 981, FAZENDA DA TAPERA, CONTAGEM, MG, 32150-245 | — | — |
| 25017 | OESA COMERCIO E REPRESENTACOES S/A | proposta | C2 | 01/12/2026, 13:58 BRT | Sem vendedor/Banco | 81.611.931/0009-85 | 18814 | 0/0/0/0 | 0/0 | SEBASTIAO LARA, SN, VENDAVAL, BIGUACU, SC, 88164-160 | — | Grupo 3 — novo ciclo criado em 01/12 |

Cards abertos ignorados pela exceção de coexistência: **23625** (follow_up, C1).


## 3×Prospecção

### 19. SORVETERIA ROCON - INDUSTRIA E COMERCIO DE SORVETES LTDA

- **CNPJ raiz:** 32470064 | **CNPJs nos cards:** 32.470.064/0003-04, 32.470.064/0005-76, 32.470.064/0004-95
- **Vendedor(es):** Wiliam Rodrigues
- **Principal provável:** **indeterminado** — Empate de histórico/score (6) entre 18644/18658/18720; não há evidência suficiente para apontar principal.
- CNPJs completos distintos sob a mesma raiz 32470064 (filiais /0003, /0004, /0005); não presumir automaticamente mesma unidade física.
- 3 famílias/ciclos distintos de empresa_funil_id (18644, 18658, 18720).
- 3 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18644 | SORVETERIA ROCON - INDUSTRIA E COMERCIO DE SORVETES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 32.470.064/0003-04 | 18644 | 0/1/0/0 | 0/1 | AVENIDA SANTA LEOPOLDINA, 1701, PRAIA DE ITAPARICA, Vila Velha, ES, 29102040 | — | — |
| 18658 | SORVETERIA ROCON - INDUSTRIA E COMERCIO DE SORVETES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 32.470.064/0005-76 | 18658 | 0/1/0/0 | 0/1 | AVENIDA SANTA LEOPOLDINA, 280, PRAIA DE ITAPARICA, Vila Velha, ES, 29102040 | — | — |
| 18720 | SORVETERIA ROCON - INDUSTRIA E COMERCIO DE SORVETES LTDA | prospecção | C1 | 14/07/2026, 10:13 BRT | Wiliam Rodrigues | 32.470.064/0004-95 | 18720 | 0/1/0/0 | 0/1 | AVENIDA VITORIA REGIA, 1170, JARDIM COLORADO, Vila Velha, ES, 29104590 | — | — |

### 20. SORVETERIA VILELA

- **CNPJ raiz:** 02199795 | **CNPJs nos cards:** 02.199.795/0001-34, 02.199.795/0004-87, 02.199.795/0008-00
- **Nomes diferentes nos cards:** SORVETERIA VILELA / EDMAR VILELA LTDA
- **Vendedor(es):** Izidório dos Santos
- **Principal provável:** **23137** (confiança baixa) — Empate operacional entre 23137/23204/23227 com score 1; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 02199795 (filiais /0001, /0004, /0008); não presumir automaticamente mesma unidade física.
- 3 famílias/ciclos distintos de empresa_funil_id (23137, 23204, 23227).
- 3 endereços distintos entre os cards abertos; ver tabela.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 23137 | SORVETERIA VILELA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 02.199.795/0001-34 | 23137 | 0/0/0/0 | 0/1 | AVENIDA INDUSTRIAL 221, CENTRO, CERES, GO, 76300-164 | — | — |
| 23204 | SORVETERIA VILELA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 02.199.795/0004-87 | 23204 | 0/0/0/0 | 0/1 | AVENIDA 07 SN QUADRA19                  LOTE  05                  GALPAO01, SETOR ALDEIA DO VALE, CERES, GO, 76300-000 | — | — |
| 23227 | EDMAR VILELA LTDA | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 02.199.795/0008-00 | 23227 | 0/0/0/0 | 0/1 | AVENIDA INDUSTRIAL 227, CENTRO, CERES, GO, 76300-000 | — | — |


## 3×Prospecção + Proposta

### 21. COMERCIO E INDUSTRIA DE SORVETES ESKIMO LTDA

- **CNPJ raiz:** 75503821 | **CNPJs nos cards:** 75.503.821/0001-40, 75.503.821/0004-92, 75.503.821/0055-32, 75.503.821/0102-93
- **Nomes diferentes nos cards:** COMERCIO E INDUSTRIA DE SORVETES ESKIMO LTDA / ESKIMO - LOJA DE FABRICA PIRAPORA/MG / ESKIMO - ATACADAO LUZIANIA/GO / ESKIMO - ATACADAO MONTES CLAROS/M
- **Vendedor(es):** Eridiane Couto, Izidório dos Santos
- **Principal provável:** **22779** (confiança baixa) — Empate operacional entre 22779/23093/23228 com score 1; desempate fraco por ser CNPJ matriz (/0001). Não é consolidação automática.
- CNPJs completos distintos sob a mesma raiz 75503821 (filiais /0001, /0004, /0055, /0102); não presumir automaticamente mesma unidade física.
- 4 famílias/ciclos distintos de empresa_funil_id (22779, 23093, 23228, 23080).
- 4 endereços distintos entre os cards abertos; ver tabela.
- Vendedores/titularidade diferentes: Eridiane Couto, Izidório dos Santos.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22779 | COMERCIO E INDUSTRIA DE SORVETES ESKIMO LTDA | prospecção | C1 | 30/07/2026, 11:29 BRT | Eridiane Couto | 75.503.821/0001-40 | 22779 | 0/0/0/0 | 0/1 | BR 101, 0, Poco Tres, Içara, SC, 88820000 | — | — |
| 23093 | ESKIMO - LOJA DE FABRICA PIRAPORA/MG | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 75.503.821/0004-92 | 23093 | 0/0/0/0 | 0/1 | AVENIDA PIO XII 1141, SANTOS DUMONT, PIRAPORA, MG, 39274-156 | — | — |
| 23228 | ESKIMO - ATACADAO LUZIANIA/GO | prospecção | C1 | 18/08/2026, 09:24 BRT | Izidório dos Santos | 75.503.821/0055-32 | 23228 | 0/0/0/0 | 0/1 | AVENIDA ALFREDO NASSER SN QUADRA62                  LOTE  01 02 03 E 04, SETOR MANDU II, LUZIANIA, GO, 72814-510 | — | — |
| 24419 | ESKIMO - ATACADAO MONTES CLAROS/M | proposta | C2 | 19/11/2026, 02:40 BRT | Izidório dos Santos | 75.503.821/0102-93 | 23080 | 0/0/0/0 | 0/0 | AVENIDA DEPUTADO ESTEVES RODRIGUES 707, MELO, MONTES CLAROS, MG, 39401-851 | — | — |


## Lead + Proposta

### 22. NIBERNA SORVETES LTDA

- **CNPJ raiz:** 27546592 | **CNPJs nos cards:** 27.546.592/0001-06, 27.546.592/0004-40
- **Vendedor(es):** Sem vendedor/Banco
- **Principal provável:** **18491** (confiança alta) — Maior histórico operacional entre os cards abertos (score 100; próximo 0). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 27546592 (filiais /0001, /0004); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18491, 18412).
- Endereço operacional igual/normalizado entre os cards abertos.
- Somente um card tem código Omie (2071047720).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18491 | NIBERNA SORVETES LTDA | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 27.546.592/0001-06 | 18491 | 0/19/0/0 | 0/2 | Rua Cássia, 26, Prado, Belo Horizonte, MG, 30411140 | 2071047720 | — |
| 24568 | NIBERNA SORVETES LTDA | proposta | C2 | 23/11/2026, 11:12 BRT | Sem vendedor/Banco | 27.546.592/0004-40 | 18412 | 0/0/0/0 | 0/0 | Rua Cássia, 26, Prado, Belo Horizonte, MG, 30411140 | — | — |


## Lead + Prospecção

### 23. CJT INDUSTRIA E COMERCIO DE GELADOS COMESTIVEIS LTDA.

- **CNPJ raiz:** 01783782 | **CNPJs nos cards:** 01.783.782/0001-45, 01.783.782/0001-44
- **Nomes diferentes nos cards:** CJT INDUSTRIA E COMERCIO DE GELADOS COMESTIVEIS LTDA. / FRUPARÁ FOOD SERVICE
- **Vendedor(es):** Sem vendedor/Banco, Eridiane Couto
- **Principal provável:** **18493** (confiança média) — Maior histórico operacional entre os cards abertos (score 15; próximo 1). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 01783782, mas sem filial diferente clara; verificar erro cadastral de dígito verificador.
- Mesmo sufixo de filial /0001 aparece com dígitos verificadores diferentes; provável inconsistência/typo de CNPJ, não evidência de filiais distintas.
- 2 famílias/ciclos distintos de empresa_funil_id (18493, 22491).
- Endereço operacional igual/normalizado entre os cards abertos.
- Somente um card tem código Omie (9435184901).
- Vendedores/titularidade diferentes: Sem vendedor/Banco, Eridiane Couto.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18493 | CJT INDUSTRIA E COMERCIO DE GELADOS COMESTIVEIS LTDA. | lead | C1 | 21/06/2026, 12:24 BRT | Sem vendedor/Banco | 01.783.782/0001-45 | 18493 | 3/1/0/3 | 0/1 | AVENIDA ELIAS ANTONIO ISSA, 415, LETICIA, Belo Horizonte, MG, 31570010 | 9435184901 | — |
| 22491 | FRUPARÁ FOOD SERVICE | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 01.783.782/0001-44 | 22491 | 0/0/0/0 | 0/1 | Avenida Elias Antônio Issa, 415, Letícia, Belo Horizonte, MG, 31570010 | — | — |


## Prospecção + Proposta

### 24. ALLPAN - COMERCIO DE PRODUTOS ALIMENTICIOS LTDA

- **CNPJ raiz:** 13786111 | **CNPJs nos cards:** 13.786.111/0003-89, 13.786.111/0001-17
- **Vendedor(es):** Sem vendedor/Banco, Eridiane Couto
- **Principal provável:** **18779** (confiança alta) — Maior histórico operacional entre os cards abertos (score 58; próximo 11). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 13786111 (filiais /0001, /0003); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (18779, 22634).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Códigos Omie distintos (9698368150, 9290005821), compatível com filiais/unidades diferentes.
- Vendedores/titularidade diferentes: Sem vendedor/Banco, Eridiane Couto.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18779 | ALLPAN - COMERCIO DE PRODUTOS ALIMENTICIOS LTDA | proposta | C1 | 15/07/2026, 09:45 BRT | Sem vendedor/Banco | 13.786.111/0003-89 | 18779 | 1/0/1/1 | 0/3 | RACTICLIFF, 723, PRATINHA, SAO JOAO DA BOA VISTA, SP, 13873-010 | 9698368150 | — |
| 22634 | ALLPAN - COMERCIO DE PRODUTOS ALIMENTICIOS LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 13.786.111/0001-17 | 22634 | 1/1/0/1 | 0/1 | Avenida Dolores Martins Rubinho, 660, Distrito Industrial, São João da Boa Vista, SP, 13877757 | 9290005821 | — |

### 25. MINAS FRUIT FOOD SERVICE LTDA

- **CNPJ raiz:** 39448671 | **CNPJs nos cards:** 39.448.671/0001-55, 39.448.671/0002-36
- **Vendedor(es):** Eridiane Couto, Wiliam Rodrigues
- **Principal provável:** **23425** (confiança média) — Maior histórico operacional entre os cards abertos (score 21; próximo 9). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 39448671 (filiais /0001, /0002); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22321, 23425).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9590422403).
- Vendedores/titularidade diferentes: Eridiane Couto, Wiliam Rodrigues.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22321 | MINAS FRUIT FOOD SERVICE LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 39.448.671/0001-55 | 22321 | 0/1/0/0 | 0/1 | RUA VICENTE BATISTA DE BARROS, 99, CENTRO, Tarumirim, MG, 35140000 | 9590422403 | — |
| 23425 | MINAS FRUIT FOOD SERVICE LTDA | proposta | C1 | 23/09/2026, 10:16 BRT | Wiliam Rodrigues | 39.448.671/0002-36 | 23425 | 2/2/1/2 | 0/2 | PADRE JOAO PINA DO AMARAL, 191, CENTRO, ENGENHEIRO CALDAS, MG, 35130-000 | — | — |

### 26. MIRA DISTRIBUIDORA DE PRODUTOS ALIMENTICIOS LTDA

- **CNPJ raiz:** 49709520 | **CNPJs nos cards:** 49.709.520/0001-67, 49.709.520/0004-00
- **Vendedor(es):** Eridiane Couto, Sem vendedor/Banco
- **Principal provável:** **22659** (confiança média) — Maior histórico operacional entre os cards abertos (score 15; próximo 6). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 49709520 (filiais /0001, /0004); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22350, 22659).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9698368557).
- Vendedores/titularidade diferentes: Eridiane Couto, Sem vendedor/Banco.

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22350 | MIRA DISTRIBUIDORA DE PRODUTOS ALIMENTICIOS LTDA | prospecção | C1 | 17/07/2026, 11:20 BRT | Eridiane Couto | 49.709.520/0001-67 | 22350 | 0/1/0/0 | 0/1 | Avenida Brasília, 910, Vila Zanetti, São João da Boa Vista, SP, 13870590 | — | — |
| 22659 | MIRA DISTRIBUIDORA DE PRODUTOS ALIMENTICIOS LTDA | proposta | C1 | 20/07/2026, 15:33 BRT | Sem vendedor/Banco | 49.709.520/0004-00 | 22659 | 2/0/1/2 | 0/3 | DOUTOR HUGO FORTES, 940, PARQUE INDUSTRIAL LAGOINHA, RIBEIRAO PRETO, SP, 14095-260 | 9698368557 | — |

### 27. VEP ALIMENTOS LTDA

- **CNPJ raiz:** 18606234 | **CNPJs nos cards:** 18.606.234/0001-42, 18.606.234/0004-95
- **Vendedor(es):** Eridiane Couto
- **Principal provável:** **22879** (confiança alta) — Maior histórico operacional entre os cards abertos (score 113; próximo 3). Score: pedidos não cancelados 50, pedidos cancelados 5, propostas 10, tarefas 5, interações 2, histórico de etapas 1, Omie 3.
- CNPJs completos distintos sob a mesma raiz 18606234 (filiais /0001, /0004); não presumir automaticamente mesma unidade física.
- 2 famílias/ciclos distintos de empresa_funil_id (22879, 22878).
- 2 endereços distintos entre os cards abertos; ver tabela.
- Somente um card tem código Omie (9696776143).

| Card | Nome no card | Etapa | Ciclo | Criado em | Vendedor | CNPJ | Empresa funil | Histórico I/T/P/N | +Prop/Hist | Endereço | Omie | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22879 | VEP ALIMENTOS LTDA | prospecção | C1 | 14/08/2026, 15:58 BRT | Eridiane Couto | 18.606.234/0001-42 | 22879 | 9/19/0/9 | 0/0 | ELIAS FERES GERAISSATI, 60, ALVINOPOLIS, SAO BERNARDO DO CAMPO, SP, 09891-190 | — | — |
| 24512 | VEP ALIMENTOS LTDA | proposta | C2 | 20/11/2026, 03:35 BRT | Eridiane Couto | 18.606.234/0004-95 | 22878 | 0/0/0/0 | 0/0 | MAX MANGELS SENIOR, 1024, PLANALTO, SAO BERNARDO DO CAMPO, SP, 09895-510 | 9696776143 | — |

## Leitura operacional resumida

- **Duplicidade forte:** mesmo CNPJ completo ou mesmo Omie/endereço. Ex.: Amor no Palito (25018/25020) e Liga (24557/24341).
- **Filiais da mesma pessoa jurídica:** a maioria dos grupos tem CNPJs completos/endereços diferentes. Eles entram porque a raiz legal é a mesma, mas a decisão pode ser manter cards separados por unidade, desde que não concorram na mesma etapa comercial da mesma carteira.
- **Correções em andamento:** cards marcados como Grupo 1/Grupo 3 refletem o estado atual durante a correção; reexecutar a varredura depois da estabilização.
