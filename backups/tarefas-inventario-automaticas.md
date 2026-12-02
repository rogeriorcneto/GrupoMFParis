# Inventário exaustivo — criação automática de tarefas no CRM Grupo MF Paris

**Data do inventário:** 2026-12-02  
**Natureza:** análise **read-only** de código, migrations, scripts e dados. **Nenhum registro ou arquivo do CRM foi alterado.**  
**Banco consultado:** `backend/.env` → projeto Supabase `jwdbcjvdqxuhadttdfmt` com service role. Credenciais não foram copiadas para este relatório.  
**Janela quantitativa:** `tarefas.created_at >= 2026-10-02T00:00:00Z` — 1.335 linhas.  
**Arquivos de apoio:** `backups/tarefas-inventario-automaticas.json`, `backups/regras-automacao-atual.json`, `backups/tarefas-60d-grupos.json`.

---

## 1. Resumo executivo

Há **5 famílias realmente importantes** para um futuro desligamento master:

1. **Cadastro inicial de cliente** — cria `Incluir produtos de interesse do cliente` e `Completar cadastro` tanto no frontend quanto no backend.
2. **Motor de regras de automação do funil** — cria tarefas ao mudar etapa e ao concluir tarefa. Hoje **somente a regra 15 está ativa**, mas todas as outras continuam cadastradas e podem ser reativadas.
3. **Sync logístico do Omie** — a cada 3 minutos cria `Coletar satisfação: {cliente}` quando pedido vira entregue.
4. **Fluxos semi-automáticos de “Retorno”** — não são automações autônomas, mas criam tarefas sem clicar em “Nova tarefa” quando o usuário registra atividade ou conclui uma tarefa. É o maior volume da base: **759 em 60 dias**.
5. **Criações pontuais/históricas e restores** — grande parte das tarefas antigas veio de scripts, migrações e restaurações que preservaram `created_at`; elas não representam necessariamente motores ainda ativos.

Além disso existem pontos menores/borderline: botão de satisfação no funil, roteiros de missão, IA conversacional, Motor de IA de prospecção, redistribuição de carteira e construtor de automações.

### Achado crítico sobre os dados

`created_at` **não é confiável como data de inserção no banco atual**. O script de restauração preservou IDs e `created_at` históricos (`backend/scripts/_step2_restore.cjs:192-197,259-269`). Portanto:

- tarefas com `created_at` em 04/11, 05/11 etc. são, em grande parte, **registros históricos restaurados**;
- para evidenciar criação já no ambiente atual, o melhor marcador encontrado é **id > 10187**, porque a carga restaurada terminava em `10187`.

Nos ids `10188+` há 44 linhas, com esta decomposição:

| classe live/evidência atual | quantidade |
|---|---:|
| `Retorno:` semi-automático | 21 |
| cadastro inicial (`Incluir produtos` + `Completar cadastro`) | 8 |
| `Coletar satisfação:` Omie/logística ou lookalike | 7 |
| regra 23 `Ligar para fechar` | 3 |
| `Cobrar resposta proposta` regras 15/22 | 3 |
| `Coletar satisfação —` botão/regra | 2 |

Exemplos live incontestáveis:

- tarefas WhatsApp `10189/10191/10193` foram concluídas e, 2–3 segundos depois, nasceram `10197/10198/10201` com `origem_automacao_id=23`;
- `10204` nasceu com `origem_automacao_id=22`;
- `10230/10231` nasceram com `origem_automacao_id=15`;
- `10219–10224` nasceram como `Coletar satisfação:` automáticas pelo sync logístico Omie em 01/12.

---

## 2. Contagens da janela de 60 dias

> Leitura: “total/pendente” conta linhas existentes hoje com `created_at` na janela, inclusive registros restaurados. Não é uma contagem limpa de execuções do ambiente atual.

| grupo de título | total | pend. | interpretação |
|---|---:|---:|---|
| `Retorno: {assunto}` | 759 | 383 | semi-automático operacional; não é automação autônoma |
| `Incluir produtos de interesse do cliente` | 79 | 79 | cadastro inicial; 75 vieram de script one-off |
| `Completar cadastro` | 79 | 78 | cadastro inicial; 75 vieram de script one-off |
| `Coletar satisfação — {cliente}` | 60 | 48 | mistura regra 7/17 + botão/manual lookalike |
| `Cobrar resposta proposta — {cliente}` | 56 | 31 | mistura regra 15 + regra 22 |
| `Preparar proposta — {cliente}` | 52 | 37 | regra 3/13 histórica/restaurada |
| `Follow-up proposta — {cliente}` | 52 | 40 | regra 4/14 histórica/restaurada |
| `Acompanhar logística — {cliente}` | 49 | 31 | regra 6/16 histórica/restaurada |
| `Preparar proposta comercial — {cliente}` | 47 | 38 | regra 8/18 histórica/restaurada |
| `Coletar satisfação: {cliente}` | 38 | 25 | sync Omie + lookalikes antigas/manuais |
| `Entrar em Contato` | 23 | 13 | regra 10 histórica/restaurada |
| `Avaliar 2ª tentativa amostra — {cliente}` | 11 | 2 | regra 9/19 histórica/restaurada |
| `Cobrar resultado amostra — {cliente}` | 10 | 8 | regra 2/12 histórica/restaurada |
| `Follow-up amostra — {cliente}` | 10 | 9 | regra 1/11 histórica/restaurada |
| `Ligar para fechar — {cliente}` | 3 | 3 | regra 23, evidência live em 30/11 |
| visitas de missão (`tipo=visita`/`missao_id`) | 3 | 0 | roteiros de missão |
| `Reunião quente: {lead}` | 0 | 0 | Motor IA sem evidência na janela |

Não houve ocorrências na janela de `Enviar amostra —`, `Follow-up pós-ligação amostra —`, `Cobrar fechamento —` ou `Tentar reconquista —`.

---

## 3. Inventário por ponto de criação

### P01 — Cadastro inicial de cliente no frontend — **ativo**

**Código principal**

- `frontend/src/lib/database.ts:1286-1315` — `criarTarefasAutomaticasNovosClientes` / `criarTarefasAutomaticasNovoCliente`.
- `frontend/src/utils/tarefaFluxo.ts:264-318` — `montarTarefasIniciaisCliente`.

**Cria**

1. `Incluir produtos de interesse do cliente` — prazo +5 dias, tipo `ligacao`, prioridade média, objetivo relacionamento, `origem='automatica'`, `criado_por='Automação'`.
2. `Completar cadastro` — prazo +15 dias, somente se houver campos obrigatórios faltantes.

Os títulos e os campos obrigatórios podem ser parametrizados em `store:parametros_listas`.

**Onde dispara**

- cadastro manual: `frontend/src/hooks/useClienteForm.ts:298-314`;
- importação de negócios CSV: `frontend/src/components/AppRouter.tsx:529-536`;
- importação de clientes CSV: `frontend/src/components/AppRouter.tsx:636-648`;
- lead Receita Federal individual: `frontend/src/components/views/BaseLeadsView.tsx:245-258`;
- lead Receita Federal em lote: `frontend/src/components/views/BaseLeadsView.tsx:497-511`;
- redistribuição de carteira sem tarefa aberta: `frontend/src/lib/database.ts:1446-1450`.

**Dedupe/controle**

- não cria para `novoCiclo`, duplicata arquivada ou cliente sem vendedor;
- o frontend verifica se já existe tarefa pendente com o mesmo título para o cliente (`database.ts:1301-1304`).

**Contagem**

79 ocorrências de cada título na janela, mas **75 de cada vieram do script one-off** de 26/11. Somente 4 pares são orgânicos/live recentes.

---

### P02 — Cadastro inicial de cliente no backend — **ativo**

**Código principal:** `backend/src/database.ts:732-801`.

Cria os mesmos dois títulos do P01. **Importante:** a versão backend **não faz dedupe**; chamar duas vezes insere duas vezes.

**Disparadores**

- IA `createCliente`: `backend/src/ai-functions.ts:714-730`;
- cadastro conversacional no bot WhatsApp: `backend/src/handlers/clientes.ts:209-225`;
- importação Google Maps `POST /api/maps/importar`: `backend/src/index.ts:2614` e `2648-2691`;
- sync manual Omie → CRM: `backend/src/omie/sync.ts:227-247`, rota `backend/src/routes/omie.ts:444-457`.

**Classificação**

- IA e bot são ações explícitas do usuário, mas a tarefa nasce automaticamente após o cadastro;
- sync Omie pull é disparado manualmente pela rota, mas a criação das tarefas acontece em massa sem nova confirmação individual.

---

### P03 — Regras de automação por mudança de etapa — **motor ativo**

**Motor:** `frontend/src/lib/database.ts:2456-2531`  
**Chamada:** `frontend/src/hooks/useFunilActions.ts:317-333`, após mover card no funil.

A cada mudança de etapa o frontend busca `regras_automacao` com `ativa=true`, `gatilho='mudanca_etapa'` e `condicoes.etapaDestino` compatível. Substitui `{cliente}`, calcula `diasPrazo`, grava:

- `origem='automatica'`;
- `origem_automacao_id=id da regra`;
- `criado_por='Automação'`;
- hora padrão da regra ou `10:00`.

Há dedupe por **mesmo cliente + mesmo título pendente** (`database.ts:2498-2505`).

**Configuração/seed**

- seed da interface: `frontend/src/components/views/ConfiguracaoTarefasView.tsx:152-279`;
- seed automático se a tabela estiver vazia: `:358-381`;
- ativação/edição/exclusão: `:410-445`;
- migration seed original: `supabase_migrations/20250112_automacao_tarefas_mensagens.sql:116-133`.

**Estado atual da tabela**

De 23 regras, **somente a id 15 está ativa**:

- `15 — Cobrar resposta proposta`, `mudanca_etapa`, destino `negociacao`, título `Cobrar resposta proposta — {cliente}`, +7 dias.

Todas as demais estão inativas, mas continuam cadastradas. Há duplicatas lógicas:

- 1/11 follow-up amostra;
- 2/12 cobrar resultado amostra;
- 3/13 preparar proposta;
- 4/14 follow-up proposta;
- 5/15 cobrar resposta proposta;
- 6/16 acompanhar logística;
- 7/17 coletar satisfação;
- 8/18 preparar proposta comercial;
- 9/19 avaliar segunda tentativa.

**Nuance forense importante**

O backup de 31/10 (`backend/backup-supabase-20261031/tables/regras_automacao.json`) tinha **21/22/23 ativas**, enquanto o banco atual tem **somente 15 ativa**. Os `updated_at` atuais continuam antigos, então não datam essas mudanças. Logo:

- “inativa hoje” não significa “nunca esteve ativa”;
- a tabela foi restaurada e depois alterada em momento não determinado;
- as contagens históricas de novembro não provam que as regras correspondentes ainda estejam ativas.

---

### P04 — Regras de automação por tarefa concluída — **motor ativo**

**Motor:** `frontend/src/lib/database.ts:2546-2639`  
**Chamada:** `frontend/src/components/AppRouter.tsx:837-856`, após uma tarefa ser concluída.

Filtra regras com `gatilho='tarefa_concluida'` por:

- `tarefaEspecifica` exata;
- `tipoTarefaConcluida`;
- `etapaCliente`.

Também usa dedupe por mesmo título pendente.

**Evidência live forte**

- `10189` (`Retorno`, WhatsApp, Juliana) concluída em 30/11 14:58:02 → `10197` (`Ligar para fechar`) criada em 14:58:05, `origem_automacao_id=23`;
- `10191` concluída 14:58:26 → `10198` criada 14:58:29, id 23;
- `10193` concluída 17:32:40 → `10201` criada 17:32:42, id 23;
- `10204` tem `origem_automacao_id=22`.

Atualmente as regras 21/22/23 estão inativas, mas essas linhas provam que **chegaram a disparar no ambiente atual**.

**Ambiguidade estrutural**

`Cobrar resposta proposta — {cliente}` pode nascer de dois gatilhos diferentes:

- regra 15: card entra em `negociacao`, +7d;
- regra 22: tarefa tipo `reuniao` concluída com cliente em `proposta`, +5d.

Sem `origem_automacao_id`, não há como separar pelo título.

---

### P05 — Próximo passo “Retorno” ao concluir tarefa — **ativo, semi-automático**

**Construção:** `frontend/src/utils/tarefaFluxo.ts:236-262`  
**Fluxo na tela de Tarefas:** `frontend/src/components/AppRouter.tsx:758-789`  
**Fluxo na ficha do cliente:** `frontend/src/components/ClientePanel.tsx:1227-1245`

Quando uma tarefa é concluída e **não há outra tarefa aberta** para o cliente, o sistema exige um próximo passo. Ao salvar, cria:

`Retorno: {canal} - {cliente}`

com data/canal/objetivo escolhidos pelo usuário. A linha recebe `origem='manual'` e `criado_por` do usuário, mesmo sendo criada pelo fluxo.

**Por que importa**

- é o maior grupo da base: **759 linhas / 383 pendentes em 60 dias**;
- não deve ser tratado como “automação solta”, porque o usuário escolheu o próximo passo;
- mas tecnicamente é criação sem clicar em “Nova tarefa”.

---

### P06 — “Retorno” ao registrar atividade na ficha — **ativo, semi-automático**

`frontend/src/components/ClientePanel.tsx:1078-1098`

Ao registrar uma atividade que não seja nota, a ficha cria automaticamente:

`Retorno: {labelAtividade} - {cliente}`

com prazo/hora do painel e `origem='manual'`.

Isso se mistura ao grupo de 759 linhas e impede atribuir todas à conclusão de tarefas.

---

### P07 — Botão/bloqueio “Coletar satisfação” no funil — **ativo**

**Criação:** `frontend/src/App.tsx:769-782`  
**Botão no bloqueio do funil:** `frontend/src/components/views/FunilView.tsx:1336-1349`

Ao clicar no bloqueio, o sistema procura uma pendente exata; se não houver, cria:

`Coletar satisfação — {cliente}`

com:

- tipo `ligacao`;
- objetivo `pos_venda`;
- prioridade alta;
- data de hoje;
- `origem='automatica'`;
- `criado_por='Automação'`.

**Ambiguidade**

Esse é o mesmo título da regra 7/17, mas a regra usava tipo `email`, prioridade média e prazo +30 dias. Portanto o grupo de 60 linhas mistura pelo menos duas fontes.

---

### P08 — Sync logístico Omie — **ativo, scheduled**

**Criação:** `backend/src/omie/sync-logistics.ts:324-347`  
**Agendamento:** `backend/src/index.ts:2963-2970` — a cada 3 minutos.

Quando um pedido de venda, não amostra, vira `entregue`, o backend cria:

`Coletar satisfação: {cliente}`

com:

- tipo `ligacao`;
- objetivo `pos_venda`;
- prioridade alta;
- prazo +7 dias;
- `origem='automatica'`;
- `criado_por='Automação'`.

Há dedupe por cliente com título `ilike 'Coletar satisfação:%'` em `pendente/em_andamento`.

**Contagem e evidência**

- 38 linhas na janela, 25 pendentes;
- as linhas live automáticas `10219–10224` foram criadas em 01/12;
- parte das linhas antigas tem tipo `follow_up`, `origem` nula/manual e não pode ser atribuída com segurança ao sync atual.

---

### P09 — Construtor de automações + fila `automacao_eventos` — **motor ativo, hoje inerte**

**Execução de ações:** `backend/src/cron.ts:119-149`  
**Avaliação:** `backend/src/cron.ts:177-208`  
**Scheduler:** `backend/src/index.ts:2954-2960` — a cada 5 minutos.  
**Triggers/fila:** `supabase/migrations/20261104000003_automacoes_ponte.sql:7-45`.

Se uma automação do construtor tiver ação `criar_tarefa`, o cron cria tarefa arbitrária (`cron.ts:138-149`).

**Estado medido no banco**

- tabela `automacoes`: **0 linhas**;
- `automacao_eventos`: **483 eventos**, sendo 470 `mudanca_etapa` e 13 `tarefa_concluida`;
- **todos** estão `processado=false`.

Interpretação: os triggers estão enfileirando, mas `avaliarAutomacoes` retorna imediatamente quando não há automação ativa (`cron.ts:179-180`), então a fila não é consumida nem marcada. Hoje essa ponte **não cria tarefas**, mas continuará acumulando eventos.

---

### P10 — Motor de IA de prospecção — **código presente, agente inativo**

**Criação:** `backend/src/agente/pipeline/index.ts:214-228`  
**Worker:** `backend/src/agente/worker.ts:22,325-330` — polling de 30s por agente.  
**Boot:** `backend/src/index.ts:2933-2944`.

Quando a intenção é `agendar` ou `lead_quente`, insere:

`Reunião quente: {lead}`

com tipo `reuniao`, prioridade alta, data de hoje e **`vendedor_id=1` hardcoded**. Não grava `origem` nem `criado_por`.

**Estado atual**

- 1 agente (`Luna`), `ativo=false`;
- 0 leads do agente;
- 0 tarefas `Reunião quente` na janela.

Gap relacionado: `converterLeadEmCliente` (`pipeline/index.ts:251-267`) cria cliente mas **não** chama as tarefas iniciais.

---

### P11 — IA conversacional `createTarefa` — **borderline**

`backend/src/ai-functions.ts:839-858`

A IA cria tarefa com título/data/tipo/prioridade pedidos pelo usuário. Apesar de criada pela IA, grava:

- `origem='manual'`;
- `criado_por` = usuário.

Há 5 atividades `[IA] Criou tarefa` em 20/10. Atividade é evidência histórica do comando, não prova de que a tarefa ainda exista.

---

### P12 — IA conversacional `createCliente` — **borderline**

`backend/src/ai-functions.ts:714-730`

Após cadastrar cliente pela IA, chama P02. Hoje isso criaria `Incluir produtos`/`Completar cadastro`.

Foram encontradas 2 atividades `[IA] Cadastrou cliente` em 20/10, mas esses cadastros antigos não têm o par inicial porque a automação de cadastro foi introduzida posteriormente, no fim de novembro.

---

### P13 — Roteiro de missão — **ação em massa iniciada pelo usuário**

`backend/src/routes/missoes.ts:1395-1427`

`POST /api/missoes/:id/roteiro` insere tarefas tipo `visita` com `missao_id`, `dia_missao` e `ordem`.

Não é scheduler nem automação autônoma: o usuário monta o roteiro. Foram encontradas 3 linhas na janela, todas concluídas (`missao_id` 9/10/11).

---

### P14 — Redistribuição de carteira — **ativo, condicional**

`frontend/src/lib/database.ts:1435-1450`

Ao mover empresa para vendedor:

1. transfere tarefas pendentes existentes;
2. se não houver nenhuma pendente, chama P01 e cria as tarefas iniciais.

Cliente em banco, sem vendedor, não gera tarefa.

---

### P15 — Novo ciclo / legado de clones — **parcialmente desativado**

`frontend/src/hooks/useFunilActions.ts:10-20` mostra que `copiarHistoricoETarefas` hoje é **no-op**. O comentário oficial diz que tarefas/notas/histórico permanecem no ciclo original.

A criação automática de cards de novo ciclo continua existindo em:

- amostra → card em proposta: `useFunilActions.ts:337-348`;
- perda em negociação → novo ciclo: `:350-361`;
- follow-up finalizado → próximo ciclo: `:363-376`;
- perda manual: `:545-552`;
- criação explícita de novo ciclo: `:657-690`.

O commit `5f5fc95` de 24/11/2026 desativou a clonagem/migração de tarefas/etapas. Antes disso, havia transferência/duplicação de pendências entre ciclos. Isso explica parte dos clones históricos e das tarefas que parecem “nascer” em cards novos, mas **não é um gerador ativo hoje**.

---

### P16 — Script one-off dos 75 clientes — **já executado, não recorrente**

`backend/scripts/_aplicar-tarefas-75-clientes.cjs:34-153`

Inseriu em massa:

- 75 × `Incluir produtos de interesse do cliente`;
- 75 × `Completar cadastro`.

As linhas aparecem em 26/11 às 02:43. O script usa `backend/.env.new` nas linhas 5–15; ele não deve ser tratado como fluxo operacional atual.

---

### P17 — Restores e scripts históricos — **relevância forense**

- `backend/scripts/_exec-lote-geral-completo.ts:251-275` restaurou 95 tarefas do Glayvson preservando IDs/`created_at`.
- `backend/scripts/_step2_restore.cjs:131-175` escolheu backups de clientes/tarefas/regras.
- `:192-197` desabilitou triggers e truncou/recarregou tabelas.
- `:259-269` inseriu os registros preservando colunas.
- `:288-297` aplicou trava de `created_at` depois da carga.

Consequências:

1. tarefas antigas podem reaparecer como se fossem novas;
2. `created_at` não mede a data de entrada no banco atual;
3. o estado atual das regras é uma mistura de backup + alterações posteriores não datadas;
4. contagens por título não distinguem execução orgânica de restauração.

---

### P18 — Importação manual CSV de tarefas — **não é automação, mas explica lotes**

- parser/upload: `frontend/src/components/views/TarefasView.tsx:871-1085` e botão `:1534-1542`;
- batch insert: `frontend/src/components/AppRouter.tsx:871-876`.

O usuário escolhe um arquivo; não é um gerador autônomo. Ainda assim, tecnicamente cria muitas tarefas sem clicar individualmente em “Nova tarefa”.

---

## 4. O que existe no banco além do código

### Regras atuais

Arquivo completo: `backups/regras-automacao-atual.json`.

Resumo:

- **ativa:** somente id 15;
- **inativas:** ids 1–14 e 16–23;
- regras 21/22/23 estavam ativas no backup de 31/10 e há evidência de disparo de 22/23 em 30/11;
- `updated_at` não é confiável para datar as mudanças porque permaneceu em junho/setembro.

### Triggers/funções SQL

Busca nas migrations não encontrou trigger ou função SQL que insira diretamente em `tarefas`.

O que existe:

- `trg_evento_etapa` em `clientes` — enfileira `mudanca_etapa` em `automacao_eventos`;
- `trg_evento_tarefa` em `tarefas` — enfileira `tarefa_concluida` em `automacao_eventos`;
- triggers de `updated_at`;
- triggers de proteção/imutabilidade de `created_at`.

Ou seja: **não há criação direta de tarefa por trigger SQL conhecida**; a ponte SQL só alimenta o construtor P09.

### Netlify

`netlify/functions/` contém apenas `gemini-edge.js`, `gemini.js` e `tts-edge.js`; nenhuma referência a `tarefas`.

### Cérebro Paris

Não há criação de tarefas; é leitura/agregação.

---

## 5. Principais ambiguidades e riscos de dupla contagem

1. **“Origem Manual” não é prova de manual.**  
   `Retorno` e IA gravam `origem='manual'` por design. Registros antigos têm `origem=null` porque os metadados foram disciplinados tarde.

2. **`Coletar satisfação —` tem duas fontes.**  
   Regra 7/17 (`email`, +30d) e botão do funil (`ligacao`, hoje, alta).

3. **`Coletar satisfação:` também tem mistura.**  
   O sync Omie usa esse formato, mas há lookalikes antigas/manuais tipo `follow_up`/origem manual.

4. **`Cobrar resposta proposta` tem duas regras.**  
   Regra 15 por mudança de etapa e regra 22 por conclusão de reunião.

5. **Regras duplicadas no cadastro.**  
   ids 1–9 e 11–19 são pares com mesmo título. O dedupe reduz duplicação simultânea, mas reativação aumenta risco operacional e de ambiguidade.

6. **Backend não dedupedupa cadastro inicial.**  
   A versão backend sempre insere; frontend verifica pendente equivalente.

7. **Fila `automacao_eventos` não é tarefa.**  
   Ela é apenas insumo do construtor; hoje está inerte.

---

## 6. Conclusão operacional para o futuro desligamento master

Para desligar de fato a criação automática, não basta desativar uma tela ou apagar tarefas. Os pontos que precisam ser tratados em conjunto são:

1. `regras_automacao` — hoje desligar a id 15; se a intenção for impedir reativação, tratar também as 22 inativas/duplicadas.
2. cadastro inicial frontend + backend — inclusive importações, bot WhatsApp, IA, Google Maps, Omie pull e redistribuição.
3. sync logístico Omie — satisfação com dois-pontos.
4. construtor `automacoes` + triggers/fila — hoje inerte, mas pronto para criar tarefas se configurado.
5. Motor de IA — hoje inativo, mas com código de criação `Reunião quente`.
6. decidir explicitamente se os fluxos semi-automáticos `Retorno` devem permanecer; eles são processo operacional, não automação autônoma.
7. separar limpeza de dados históricos/restaurados da desativação de motores; apagar ou concluir tarefas antigas não desliga os pontos de criação.

Este relatório é apenas inventário. **Nada foi desligado, atualizado, inserido ou excluído.**
