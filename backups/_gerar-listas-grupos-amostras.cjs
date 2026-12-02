// Investigação SOMENTE LEITURA — gera as 4 listas de aprovação em backups/.
// Não executa UPDATE/INSERT/DELETE no banco. As consultas Omie já foram feitas em
// backups/_omie-status-consulta-investigacao.json (StatusPedido, somente leitura).
const fs = require('fs')
const path = require('path')
require('../backend/node_modules/dotenv').config({ path: path.join(__dirname, '../backend/.env') })
const { createClient } = require('../backend/node_modules/@supabase/supabase-js')

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const dir = __dirname
const geradoEm = new Date().toISOString()

const readJson = n => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))
const writeJson = (n, o) => fs.writeFileSync(path.join(dir, n), JSON.stringify(o, null, 2))
const writeMd = (n, s) => fs.writeFileSync(path.join(dir, n), s)
const digits = v => String(v || '').replace(/\D/g, '')
const norm = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const keyCliente = c => digits(c?.cnpj || c?.cpf) || norm(c?.razao_social) || String(c?.empresa_funil_id || c?.id || '')
const esc = v => String(v ?? '—').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
const date10 = v => v ? String(v).slice(0, 10) : null
const dt16 = v => v ? String(v).slice(0, 16).replace('T', ' ') : null
const num = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
function horaBrt(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour12: false })
}
function dataHoraBrt(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', hour12: false })
}
function table(headers, rows) {
  return [
    '| ' + headers.join(' | ') + ' |',
    '| ' + headers.map(() => '---').join(' | ') + ' |',
    ...rows.map(r => '| ' + r.map(esc).join(' | ') + ' |')
  ].join('\n')
}
async function fetchAll(t) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const r = await sb.from(t).select('*').range(from, from + 999)
    if (r.error) {
      if (/does not exist/i.test(r.error.message)) return []
      throw new Error(`${t}: ${r.error.message}`)
    }
    out.push(...(r.data || []))
    if (!r.data || r.data.length < 1000) break
  }
  return out
}
function cardResumo(c, vend) {
  if (!c) return null
  return {
    id: c.id,
    etapa: c.etapa,
    ciclo: c.ciclo_numero || 1,
    empresaFunilId: c.empresa_funil_id || null,
    origemCicloId: c.origem_ciclo_id || null,
    vendedorId: c.vendedor_id || null,
    vendedor: vend.get(c.vendedor_id) || (c.vendedor_id ? `ID ${c.vendedor_id}` : 'Sem vendedor'),
    statusAmostra: c.status_amostra || null,
    resultadoAmostra: c.resultado_amostra || null,
    dataPerda: date10(c.data_perda),
    motivoPerda: c.motivo_perda || null,
    etapaAnterior: c.etapa_anterior || null,
    arquivadoDuplicata: c.arquivado_duplicata === true,
    cardPrincipalId: c.card_principal_id || null,
    criadoEm: c.created_at || null,
    atualizadoEm: c.atualizado_em || c.updated_at || null,
  }
}
function itemRows(itens) {
  return itens.map(i => ({
    produto: i.nome_produto,
    sku: i.sku || null,
    quantidade: Number(i.quantidade || 0),
    unidade: i.unidade || 'kg',
    preco: Number(i.preco || 0),
    zeradoOuAusente: false,
  }))
}
function resumoItens(it) {
  if (!it.length) return '⚠️ SEM ITENS / ZERADO'
  return it.map(i => `${i.produto} — ${num(i.quantidade)} ${i.unidade || 'kg'}`).join('<br>')
}
function pedidoResumo(p, itens, omieMap) {
  if (!p) return null
  const its = itemRows(itens.filter(i => i.pedido_id === p.id))
  const raw = p.omie_codigo ? omieMap[String(p.omie_codigo)]?.resposta || null : null
  return {
    id: p.id,
    numero: p.numero,
    clienteIdAtual: p.cliente_id,
    statusCrm: p.status,
    tipo: p.tipo,
    tipoFrete: p.tipo_frete || null,
    omieCodigo: p.omie_codigo || null,
    omieNumero: p.omie_numero || null,
    omieStatusCrm: p.omie_status || null,
    omieEtapaCrm: p.omie_etapa || null,
    dataCriacao: p.data_criacao,
    canceladoEm: p.cancelado_em || null,
    itens: its,
    totalQuantidade: its.reduce((a, x) => a + x.quantidade, 0),
    semItens: its.length === 0,
    omieBruto: raw ? {
      codigo_pedido: raw.codigo_pedido ?? null,
      numero_pedido: raw.numero_pedido ?? null,
      etapa: raw.etapa ?? null,
      cancelada: raw.cancelada ?? null,
      faturada: raw.faturada ?? null,
      valor_total_pedido: raw.valor_total_pedido ?? null,
      ListaNfe: raw.ListaNfe || [],
    } : null,
  }
}
function omieCurto(p) {
  if (!p) return '—'
  if (!p.omieCodigo) return 'sem Omie'
  const r = p.omieBruto
  if (!r) return `CRM ${p.omieStatusCrm || '—'}`
  return `etapa ${r.etapa || '—'}; cancelada=${r.cancelada || '—'}; faturada=${r.faturada || '—'}`
}
function pedidoCurto(p) {
  if (!p) return '—'
  return `${p.numero} (id ${p.id}; CRM ${p.statusCrm}; frete ${p.tipoFrete || '—'}; Omie ${p.omieNumero || p.omieCodigo || '—'})`
}

;(async () => {
  const [clientes, pedidos, itensPedido, historico, interacoes, vendedores, tarefas, propostas] = await Promise.all([
    'clientes', 'pedidos', 'itens_pedido', 'historico_etapas', 'interacoes', 'vendedores', 'tarefas', 'propostas'
  ].map(fetchAll))
  const vend = new Map(vendedores.map(v => [Number(v.id), v.nome]))
  const byId = new Map(clientes.map(c => [Number(c.id), c]))
  const omieMap = readJson('_omie-status-consulta-investigacao.json').resultados || {}
  const rel7 = readJson('item7-relatorio-2026-12-01T02-03-05.json')
  const backup7 = readJson('backup-item7-2026-12-01T02-03-05.json')
  const varredura7 = readJson('item7-varredura-duplicados.json')

  const gruposPorChave = new Map()
  for (const c of clientes) {
    const k = keyCliente(c)
    if (!gruposPorChave.has(k)) gruposPorChave.set(k, [])
    gruposPorChave.get(k).push(c)
  }
  const familia = c => (gruposPorChave.get(keyCliente(c)) || []).slice().sort((a, b) => Number(a.id) - Number(b.id))
  const bonificacoesDe = id => pedidos.filter(p => p.cliente_id === id && p.tipo === 'bonificacao').sort((a, b) => Number(b.id) - Number(a.id))
  const cardComercialAtual = c => familia(c)
    .filter(x => ['proposta', 'negociacao'].includes(x.etapa) && x.arquivado_duplicata !== true)
    .sort((a, b) => (Number(b.ciclo_numero || 1) - Number(a.ciclo_numero || 1)) || (Number(b.id) - Number(a.id)))[0] || null

  // ─────────────────────────────────────────────
  // GRUPO 1 — amostra dentro de card comercial
  // ─────────────────────────────────────────────
  const casosMerge = rel7
    .filter(x => x.saiu?.etapa === 'amostra')
    .map(x => ({ clienteNome: x.cliente, origem: 'item7-relatorio', cardAmostraId: Number(x.saiu.id), cardComercialMergeId: Number(x.ficou.id) }))
  // L. A. Souza foi processado na primeira execução interrompida do item 7 e não entrou no relatório final.
  casosMerge.push({ clienteNome: 'L. A. DE A. SOUZA - COMERCIO DE ACAI', origem: 'item7-primeira-execucao', cardAmostraId: 24532, cardComercialMergeId: 24565 })

  const grupo1 = casosMerge.map(cs => {
    const antigo = byId.get(cs.cardAmostraId)
    const alvoMerge = byId.get(cs.cardComercialMergeId)
    if (!antigo || !alvoMerge) return { erro: 'card não encontrado', entrada: cs }
    const fam = familia(alvoMerge)
    const atualComercial = cardComercialAtual(alvoMerge)
    const bonAlvo = bonificacoesDe(alvoMerge.id)
    const migradosBackup = backup7.pedidos.filter(p => Number(p.cliente_id) === Number(antigo.id) && p.tipo === 'bonificacao').map(p => Number(p.id))
    const grupoVarredura = varredura7.find(g => (g.cards || []).some(x => Number(x.id) === Number(antigo.id)) && (g.cards || []).some(x => Number(x.id) === Number(alvoMerge.id)))
    const varAmostra = grupoVarredura?.cards?.find(x => Number(x.id) === Number(antigo.id)) || null
    const varComercial = grupoVarredura?.cards?.find(x => Number(x.id) === Number(alvoMerge.id)) || null
    const comRawAtivo = bonAlvo.find(p => omieMap[String(p.omie_codigo)]?.resposta?.cancelada === 'N')
    const omieAtivoCrm = bonAlvo.find(p => ['faturar', 'faturado', 'coletado', 'entregue'].includes(p.omie_status))
    const migradoAtual = bonAlvo.find(p => migradosBackup.includes(Number(p.id)))
    const principal = comRawAtivo || omieAtivoCrm || migradoAtual || bonAlvo[0] || null
    const pRes = pedidoResumo(principal, itensPedido, omieMap)
    const outros = bonAlvo.filter(p => !principal || p.id !== principal.id).map(p => pedidoResumo(p, itensPedido, omieMap))
    const cruzado = alvoMerge.etapa === 'perdido'
    const tipoCaso = cruzado ? 'cruzado_grupo3_card_comercial_foi_encerrado_depois' : 'ativo_direto_em_proposta_ou_negociacao'
    const histAmostra = historico
      .filter(h => Number(h.cliente_id) === Number(antigo.id) && h.etapa === 'amostra')
      .sort((a, b) => String(b.data || b.created_at || '').localeCompare(String(a.data || a.created_at || '')))[0] || null
    const segundosPedidoParaCardComercial = principal?.data_criacao && alvoMerge.created_at
      ? Math.round((Date.parse(alvoMerge.created_at) - Date.parse(principal.data_criacao)) / 1000)
      : null
    const evidenciaTemporal = {
      movimentoCardAntigoParaAmostra: histAmostra ? { etapaAnterior: histAmostra.etapa_anterior || null, dataMovimento: histAmostra.data || null, gravadoEm: histAmostra.created_at || null } : null,
      pedidoDataCriacao: principal?.data_criacao || null,
      cardComercialCreatedAt: alvoMerge.created_at || null,
      segundosPedidoParaCardComercial,
      leitura: segundosPedidoParaCardComercial != null && segundosPedidoParaCardComercial >= 0
        ? 'o timestamp do pedido é anterior/igual à criação do card comercial paralelo, compatível com o fluxo normal: pedido nasce no card arrastado para Amostra e o card de Proposta é criado logo depois'
        : 'o pedido foi criado depois que o card comercial paralelo já existia; pode ter nascido diretamente no vínculo comercial',
    }
    const migracaoBackupDireta = principal ? migradosBackup.includes(Number(principal.id)) : false
    const migracaoInferidaLA = Number(antigo.id) === 24532 && Number(varAmostra?.pedidos || 0) > 0 && Number(varComercial?.pedidos || 0) === 0
    const comprovacaoMigracao = migracaoBackupDireta
      ? 'backup_direto_item7'
      : migracaoInferidaLA
        ? 'varredura_item7_alta_confianca_primeira_execucao'
        : Number(varComercial?.pedidos || 0) > 0
          ? 'pedido_principal_ja_estava_no_comercial_antes_do_item7'
          : 'sem_comprovacao_direta'
    const observacaoVinculo = migracaoBackupDireta
      ? 'O pedido principal consta no backup pré-item7 vinculado ao card de amostra antigo; portanto a migração pelo item 7 está comprovada.'
      : migracaoInferidaLA
        ? 'A varredura pré-item7 mostra o card de amostra com 1 pedido e o card comercial com 0; hoje esse pedido está no card comercial. Embora a primeira execução não tenha gravado a linha do pedido no backup, a migração pelo item7 é inferida com alta confiança.'
        : Number(varComercial?.pedidos || 0) > 0
          ? 'A varredura pré-item7 já mostrava 1 pedido no card comercial; portanto o pedido principal já estava nesse vínculo antes do item7. O item7 migrou os pedidos que ainda estavam no card de amostra.'
          : 'O pedido principal não consta como migrado no backup do item7; ele já estava/foi criado no vínculo comercial. O encerramento do card de amostra pelo item7 ainda é comprovado.'
    return {
      cliente: alvoMerge.razao_social,
      nomeFantasia: alvoMerge.nome_fantasia || null,
      documento: alvoMerge.cnpj || alvoMerge.cpf || null,
      vendedor: vend.get(alvoMerge.vendedor_id) || `ID ${alvoMerge.vendedor_id}`,
      tipoCaso,
      origemMapeamento: cs.origem,
      cardComercialAtual: cardResumo(atualComercial, vend),
      cardQueRecebeuPedidoNoMerge: cardResumo(alvoMerge, vend),
      pedidoAmostraPrincipal: pRes,
      pedidoMigradoPeloItem7: migracaoBackupDireta || migracaoInferidaLA,
      comprovacaoMigracao,
      contagemNaVarreduraAntesDoItem7: grupoVarredura ? {
        pedidosNoCardAmostra: Number(varAmostra?.pedidos || 0),
        pedidosNoCardComercial: Number(varComercial?.pedidos || 0),
        tarefasNoCardAmostra: Number(varAmostra?.tarefas || 0),
        tarefasNoCardComercial: Number(varComercial?.tarefas || 0),
      } : null,
      evidenciaTemporal,
      idsPedidosMigradosComprovadosNoBackup: migradosBackup,
      outrosPedidosBonificacaoNoMesmoCard: outros,
      cardAmostraAntigoEncerrado: cardResumo(antigo, vend),
      familiaCards: fam.map(x => cardResumo(x, vend)),
      leituraOperacional: cruzado
        ? 'O pedido permanece vinculado ao card comercial C2 que Bernardo encerrado depois; já existe C3 em Proposta criado automaticamente. Cruzar obrigatoriamente com o Grupo 3.'
        : 'O pedido de amostra está hoje vinculado ao card comercial ativo; o card de amostra original está perdido por duplicidade.',
      observacaoVinculo,
    }
  }).sort((a, b) => String(a.cliente).localeCompare(String(b.cliente)))

  const g1Diretos = grupo1.filter(x => x.tipoCaso === 'ativo_direto_em_proposta_ou_negociacao')
  const g1Cruzados = grupo1.filter(x => x.tipoCaso !== 'ativo_direto_em_proposta_ou_negociacao')

  const causaAnalise = {
    veredito: 'A causa principal e comprovada da migração em massa foi o script do item 7 (_item7-corrigir-v2.cjs), que reparentou TODOS os pedidos do card duplicado para o card comercial sobrevivente antes de encerrar o card de amostra como perdido. O fluxo criarNovoCiclo não move pedidos; ele só cria o novo card. Entretanto, a arquitetura de card paralelo + seleção manual/fluxo comercial de bonificação explica o caso excepcional do pedido Max 13094, que já estava no card comercial antes do item7.',
    evidencias: [
      'backend/scripts/_item7-corrigir-v2.cjs:39 executa UPDATE pedidos SET cliente_id=<card que fica> WHERE cliente_id=<card que sai>, sem filtrar tipo=bonificacao nem avaliar se a amostra ainda está pendente.',
      'backend/scripts/_item7-corrigir-v2.cjs:43-44 encerra o card que sai como etapa=perdido, motivo “Duplicado — encerrado em 30/11”.',
      'backups/backup-item7-2026-12-01T02-03-05.json mostra os pedidos antes da correção vinculados aos cards de amostra (ex.: PED-288852 cliente_id 23779; PED-566073 cliente_id 24577); o banco atual mostra os mesmos pedidos nos cards comerciais 23781/24578.',
      'backups/item7-varredura-duplicados.json mostra o estado antes da correção: L. A. tinha 1 pedido no card de amostra 24532 e 0 no card comercial 24565; hoje PED-566475 está em 24565. Para Max, a mesma varredura já mostrava 1 pedido no card comercial 23963 e 2 no card de amostra 23957 — por isso o 13094 é exceção anterior ao item7, enquanto PED-146273/PED-896485 foram migrados.',
      'A execução do item7 foi em 2026-12-01T02:02/02:03Z, ou seja, 30/11 às 23:02/23:03 em horário de Brasília. O motivo diz “30/11”, mas data_perda saiu como 2026-12-01 por causa do fuso/hora do banco.',
      'frontend/src/hooks/useFunilActions.ts:657-690 (criarNovoCiclo) apenas insere card novo e registra histórico; não há UPDATE/revínculo de pedidos. Portanto criarNovoCiclo não é a causa mecânica da migração de pedidos existentes.',
      'frontend/src/hooks/useFunilActions.ts:337-348 cria automaticamente card em Proposta quando uma amostra é iniciada; frontend/src/components/FunilModals.tsx:399-413 grava o pedido no draggedItem.cliente.id antes de confirmar a Amostra. As datas confirmam esse desenho nos casos migrados: Paletuba PED-288852 em 21/10 17:21:28 e card 23781 criado 1s depois; Amor Gelado PED-412540 em 13/11 00:06:52 e card 24227 criado 1s depois; Moura PED-566073 em 23/11 15:09:26 e card 24578 criado 2s depois.',
      'Quando já existem dois cards com o mesmo nome, PedidosView/proposta de bonificação permitem mirar o card comercial. Isso explica a exceção Max: o card 23963 foi criado em 28/10 18:24 e o PED-990396/13094 só em 29/10 13:19; a varredura pré-item7 já o contava no card comercial. Não há evidência de que criarNovoCiclo tenha movido esse pedido.',
      'Commit db5ecb8 é de 01/12/2026 11:57:36-03:00, horas DEPOIS do item7; portanto não causou a migração. Ele ajustou coexistência/trava e selo depois do ocorrido.',
      'A mudança D3 (commit eb44d43, 01/12/2026 15:04:58-03:00) também é posterior e trata Leads/Prospecção; não há relação temporal nem funcional com os pedidos de amostra migrados.',
      'As 12 exceções do item7 por pedidos sem itens permaneceram em cards de Amostra e são justamente os casos VISITA/zerados do Grupo 2 — evidência adicional de que o item7 foi o divisor de águas.'
    ],
    linhaDoTempo: [
      { quando: '30/11/2026 23:02-23:03 BRT', evento: 'item7 migra pedidos e encerra cards duplicados', evidencia: 'backups/item7-relatorio-2026-12-01T02-03-05.json e backup-item7' },
      { quando: '01/12/2026 11:57 BRT', evento: 'commit db5ecb8 (trava/coexistência de amostra)', evidencia: 'git show db5ecb8' },
      { quando: '01/12/2026 15:04 BRT', evento: 'commit eb44d43/D3 Leads', evidencia: 'git show eb44d43' },
      { quando: '01/12/2026 18:02-18:08 BRT', evento: 'Bernardo encerra cards com motivo Ajuste; novos ciclos C+1 são criados automaticamente', evidencia: 'interações [PERDA_REGISTRADA]' },
    ],
    testeHipoteses: [
      { hipotese: '(a) merge do item 7', veredito: 'CAUSA PRINCIPAL COMPROVADA', evidencia: 'UPDATE irrestrito de pedidos no script + backup pré-execução + estado atual divergente' },
      { hipotese: '(b) fluxo pronto para novo ciclo / criarNovoCiclo', veredito: 'CONDIÇÃO ESTRUTURAL, NÃO A MIGRAÇÃO', evidencia: 'criarNovoCiclo não atualiza pedidos; a criação de cards paralelos em Proposta e a regra de novo ciclo após perda aumentaram a coexistência/confusão. Exceção Max nasceu nesse ambiente.' },
      { hipotese: '(c) ajuste da trava db5ecb8', veredito: 'DESCARTADO COMO CAUSA', evidencia: 'commit em 01/12 11:57 BRT, cerca de 13h depois do item7; não pode ter causado a migração da madrugada' },
      { hipotese: '(d) mudança D3 de Leads', veredito: 'DESCARTADO', evidencia: 'commit em 01/12 15:04 BRT, posterior, e escopo Leads/Prospecção sem relação com pedidos de amostra' },
    ]
  }

  const grupo1Json = {
    geradoEm,
    escopo: 'Cards comerciais com pedido de amostra pendente + card de amostra anterior encerrado como duplicado/perdido em 01/12. Inclui os 7 casos que depois foram encerrados por Bernardo porque o usuário citou Amor Gelado/C3 e porque eles fazem parte do mesmo universo causal.',
    contagens: {
      totalUniverso: grupo1.length,
      ativosDiretosEmProposta: g1Diretos.length,
      cruzadosComGrupo3: g1Cruzados.length,
      pedidosPrincipaisSemItens: grupo1.filter(x => x.pedidoAmostraPrincipal?.semItens).length,
      pedidosPrincipaisComOmieAtivo: grupo1.filter(x => x.pedidoAmostraPrincipal?.omieBruto?.cancelada === 'N').length,
    },
    criteriosExclusao: 'SORVETERIA KI-SABOR VARGEM GRANDE (24334) não entrou: embora tenha bonificação antiga e perda em 01/12, o card encerrado pelo item7 era Prospecção, não Amostra. Os demais cards legados em Proposta com bonificação não têm card de amostra anterior encerrado como duplicado em 01/12.',
    casos: grupo1,
    causaAnalise,
  }
  writeJson('grupo1-amostras-em-proposta.json', grupo1Json)

  const g1Rows = grupo1.map(x => [
    x.cliente,
    x.vendedor,
    x.cardComercialAtual ? `${x.cardComercialAtual.id} / ${x.cardComercialAtual.etapa} / C${x.cardComercialAtual.ciclo}` : '—',
    x.cardQueRecebeuPedidoNoMerge ? `${x.cardQueRecebeuPedidoNoMerge.id} / ${x.cardQueRecebeuPedidoNoMerge.etapa} / C${x.cardQueRecebeuPedidoNoMerge.ciclo}` : '—',
    pedidoCurto(x.pedidoAmostraPrincipal),
    omieCurto(x.pedidoAmostraPrincipal),
    x.pedidoAmostraPrincipal?.semItens ? '⚠️ zerado' : resumoItens(x.pedidoAmostraPrincipal?.itens || []),
    x.cardAmostraAntigoEncerrado ? `${x.cardAmostraAntigoEncerrado.id} / C${x.cardAmostraAntigoEncerrado.ciclo} / ${x.cardAmostraAntigoEncerrado.dataPerda} / ${x.cardAmostraAntigoEncerrado.motivoPerda}` : '—',
    x.tipoCaso === 'ativo_direto_em_proposta_ou_negociacao' ? 'ativo direto' : 'cruza Grupo 3'
  ])
  let md1 = `# Grupo 1 — Amostras dentro de cards de Proposta/Negociação\n\n` +
    `Gerado em: ${geradoEm}\n\n` +
    `## Resumo executivo\n\n` +
    `- **${grupo1.length} casos** no universo mapeado.\n` +
    `- **${g1Diretos.length}** ainda estão com o pedido vinculado diretamente ao card comercial ativo.\n` +
    `- **${g1Cruzados.length}** pertencem ao mesmo problema, mas o card comercial C2 foi encerrado depois por Bernardo; já existe um C3 em Proposta. Esses precisam ser tratados junto com o Grupo 3.\n` +
    `- **${grupo1Json.contagens.pedidosPrincipaisSemItens}** pedido principal está zerado/sem itens.\n\n` +
    `> **Importante:** “card comercial atual” é o card de Proposta que existe hoje. “card que recebeu o pedido no merge” é o card ao qual o pedido está vinculado no banco agora. Nos 7 casos cruzados eles são diferentes — essa diferença é parte do problema.\n\n` +
    `## Lista completa para aprovação\n\n` +
    table(['Cliente', 'Vendedor', 'Card comercial atual', 'Pedido vinculado ao card', 'Pedido de amostra principal', 'Omie real/bruto', 'Itens', 'Card amostra antigo encerrado', 'Situação'], g1Rows) +
    `\n\n## Detalhes dos itens e observações por caso\n\n`
  for (const x of grupo1) {
    md1 += `\n### ${x.cliente}\n\n` +
      `- **Vendedor:** ${x.vendedor}\n` +
      `- **Card comercial atual:** ${x.cardComercialAtual ? `#${x.cardComercialAtual.id}, ${x.cardComercialAtual.etapa}, ciclo ${x.cardComercialAtual.ciclo}` : 'não encontrado'}\n` +
      `- **Card que detém o pedido hoje:** #${x.cardQueRecebeuPedidoNoMerge.id}, ${x.cardQueRecebeuPedidoNoMerge.etapa}, ciclo ${x.cardQueRecebeuPedidoNoMerge.ciclo}\n` +
      `- **Pedido principal:** ${pedidoCurto(x.pedidoAmostraPrincipal)}\n` +
      `- **Status real Omie:** ${omieCurto(x.pedidoAmostraPrincipal)}\n` +
      `- **Itens:** ${resumoItens(x.pedidoAmostraPrincipal?.itens || [])}\n` +
      `- **Card antigo de amostra:** #${x.cardAmostraAntigoEncerrado.id}, ciclo ${x.cardAmostraAntigoEncerrado.ciclo}, perda ${x.cardAmostraAntigoEncerrado.dataPerda}, motivo “${x.cardAmostraAntigoEncerrado.motivoPerda}”\n` +
      `- **status_amostra:** card que detém o pedido hoje = ${x.cardQueRecebeuPedidoNoMerge.statusAmostra || '—'}; card antigo de amostra = ${x.cardAmostraAntigoEncerrado.statusAmostra || '—'}; resultado_amostra = ${x.cardAmostraAntigoEncerrado.resultadoAmostra || '—'}\n` +
      `- **Comprovação do vínculo:** ${x.observacaoVinculo}\n` +
      (x.contagemNaVarreduraAntesDoItem7 ? `- **Contagem antes do item7:** amostra com ${x.contagemNaVarreduraAntesDoItem7.pedidosNoCardAmostra} pedido(s); comercial com ${x.contagemNaVarreduraAntesDoItem7.pedidosNoCardComercial} pedido(s)\n` : '') +
      (x.evidenciaTemporal ? `- **Linha do tempo do par:** amostra em ${x.evidenciaTemporal.movimentoCardAntigoParaAmostra?.dataMovimento || 'sem histórico'}; pedido em ${x.evidenciaTemporal.pedidoDataCriacao || '—'}; card comercial criado em ${x.evidenciaTemporal.cardComercialCreatedAt || '—'} (${x.evidenciaTemporal.leitura})\n` : '') +
      (x.outrosPedidosBonificacaoNoMesmoCard.length ? `- **Outros pedidos de bonificação no mesmo card:** ${x.outrosPedidosBonificacaoNoMesmoCard.map(p => pedidoCurto(p)).join('; ')}\n` : '') +
      `- **Leitura operacional:** ${x.leituraOperacional}\n`
  }
  md1 += `\n## Veredito da causa (com evidências)\n\n` + causaAnalise.evidencias.map(e => `- ${e}`).join('\n') +
    `\n\n### Teste das hipóteses levantadas\n\n` +
    table(['Hipótese', 'Veredito', 'Evidência'], causaAnalise.testeHipoteses.map(x => [x.hipotese, x.veredito, x.evidencia])) +
    `\n\n**Veredito final:** ${causaAnalise.veredito}\n`
  writeMd('grupo1-amostras-em-proposta.md', md1)

  // ─────────────────────────────────────────────
  // GRUPO 2 — amostras de visita lançadas como CIF / cards ainda em Amostra
  // ─────────────────────────────────────────────
  const cardsAmostra = clientes.filter(c => c.etapa === 'amostra').sort((a, b) => Number(a.id) - Number(b.id))
  const g2RowsAll = cardsAmostra.map(c => {
    const pp = bonificacoesDe(c.id)
    const p = pp[0] || null
    const pr = pedidoResumo(p, itensPedido, omieMap)
    const raw = pr?.omieBruto
    const realCancel = raw?.cancelada === 'S'
    const realAtivo = raw?.cancelada === 'N'
    const crmCancel = pr && (pr.statusCrm === 'cancelado' || pr.omieStatusCrm === 'cancelado')
    let categoria
    if (realAtivo) categoria = 'ativo_omie_nao_mexer'
    else if (pr?.tipoFrete === 'VISITA') categoria = 'ja_visita_sem_omie'
    else if (realCancel && pr?.tipoFrete === 'CIF') categoria = 'corrigir_confirmado_cif_cancelado_omie'
    else if (crmCancel && pr?.tipoFrete === 'CIF') categoria = 'candidato_cif_sem_omie_revisar'
    else if (crmCancel) categoria = 'fora_escopo_fob_ou_outro_revisar'
    else categoria = 'outro_revisar'
    return {
      cliente: c.razao_social,
      nomeFantasia: c.nome_fantasia || null,
      vendedor: vend.get(c.vendedor_id) || (c.vendedor_id ? `ID ${c.vendedor_id}` : 'Sem vendedor'),
      card: cardResumo(c, vend),
      pedido: pr,
      todosPedidosBonificacao: pp.map(x => pedidoResumo(x, itensPedido, omieMap)),
      categoria,
      statusRealOmieBruto: raw || null,
      mudancaProposta: categoria === 'corrigir_confirmado_cif_cancelado_omie'
        ? 'tipo_frete CIF → VISITA; card passa a exibir “Aguardando resultado”; não reenviar ao Omie'
        : categoria === 'candidato_cif_sem_omie_revisar'
          ? 'se o vendedor confirmar entrega em visita: tipo_frete CIF → VISITA; sem confirmação, não aplicar'
          : categoria === 'ja_visita_sem_omie'
            ? 'não mudar frete (já é VISITA); corrigir itens zerados antes/na regularização'
            : categoria === 'ativo_omie_nao_mexer'
              ? 'não mexer'
              : 'fora do escopo CIF→Visita; revisar manualmente',
    }
  })
  const g2Confirmados = g2RowsAll.filter(x => x.categoria === 'corrigir_confirmado_cif_cancelado_omie')
  const g2CandidatosSemOmie = g2RowsAll.filter(x => x.categoria === 'candidato_cif_sem_omie_revisar')
  const g2FobRevisar = g2RowsAll.filter(x => x.categoria === 'fora_escopo_fob_ou_outro_revisar')
  const g2JaVisita = g2RowsAll.filter(x => x.categoria === 'ja_visita_sem_omie')
  const g2Ativos = g2RowsAll.filter(x => x.categoria === 'ativo_omie_nao_mexer')
  // Ativos de Grupo 1 explicitamente pedidos pelo usuário (Max e L. A.); entram só na seção "não mexer".
  const ativosG1 = grupo1
    .map(x => ({ caso: x, p: x.pedidoAmostraPrincipal }))
    .filter(x => x.p?.omieBruto?.cancelada === 'N')
    .map(x => ({
      cliente: x.caso.cliente,
      vendedor: x.caso.vendedor,
      card: x.caso.cardComercialAtual,
      pedido: x.p,
      categoria: 'ativo_omie_nao_mexer_contexto_grupo1',
      statusRealOmieBruto: x.p.omieBruto,
      mudancaProposta: 'não mexer no pedido/Omie; tratar somente o vínculo do card no Grupo 1',
    }))

  const grupo2Json = {
    geradoEm,
    escopo: 'Todos os 48 cards atualmente em etapa Amostra com pedido de bonificação, classificados por status real no Omie e tipo_frete. StatusPedido foi consultado somente leitura na DMS; respostas brutas estão no JSON.',
    contagens: {
      cardsEmAmostraAvaliados: g2RowsAll.length,
      corrigirConfirmadosCifCanceladoOmie: g2Confirmados.length,
      candidatosCifSemOmieRevisar: g2CandidatosSemOmie.length,
      fobOuOutrosCanceladosRevisar: g2FobRevisar.length,
      jaVisitaSemOmie: g2JaVisita.length,
      ativosOmieNaoMexerCardsAmostra: g2Ativos.length,
      ativosOmieNaoMexerContextoGrupo1: ativosG1.length,
      pedidosVisitaZerados: g2JaVisita.filter(x => x.pedido?.semItens).length,
    },
    observacaoStatus: 'Não existe um enum status_amostra “aguardando_resultado” no banco. A tela mostra “Aguardando resultado” quando status_amostra=liberada e tipo_frete=VISITA. Portanto a mudança funcional proposta é CIF→VISITA; o texto do card muda pela regra de exibição.',
    correcaoConfirmada: g2Confirmados,
    candidatosSemOmieRevisar: g2CandidatosSemOmie,
    foraEscopoFobOuOutrosRevisar: g2FobRevisar,
    jaVisitaSemOmie: g2JaVisita,
    ativosNaoMexer: [...g2Ativos, ...ativosG1],
    arquivoBrutoOmie: 'backups/_omie-status-consulta-investigacao.json',
  }
  writeJson('grupo2-amostras-visita-cif.json', grupo2Json)

  const rowG2 = x => [
    x.cliente,
    x.vendedor,
    x.card?.id,
    x.pedido?.numero || '—',
    x.pedido?.omieNumero || x.pedido?.omieCodigo || 'sem Omie',
    omieCurto(x.pedido),
    x.pedido?.tipoFrete || '—',
    x.card?.statusAmostra || '—',
    x.pedido?.semItens ? '⚠️ zerado' : resumoItens(x.pedido?.itens || []),
    x.mudancaProposta,
  ]
  let md2 = `# Grupo 2 — Amostras entregues em visita lançadas como CIF\n\n` +
    `Gerado em: ${geradoEm}\n\n` +
    `## Resumo executivo\n\n` +
    `- **${g2Confirmados.length} casos confirmados** de CIF cancelado no Omie — todos do Gabriel, sequência Omie 12951–12967.\n` +
    `- **${g2CandidatosSemOmie.length} candidatos CIF sem pedido no Omie** — precisam de confirmação do vendedor antes de virar Visita.\n` +
    `- **${g2FobRevisar.length} cancelados em FOB/outro frete** — não entram automaticamente na correção CIF→Visita.\n` +
    `- **${g2JaVisita.length} já estão como VISITA** — todos estão com pedido **zerado/sem itens**; não mudar frete, mas corrigir itens.\n` +
    `- **${g2Ativos.length + ativosG1.length} ativos no Omie na seção “não mexer”** (incluindo Max e L. A. do Grupo 1).\n\n` +
    `> Nota técnica: não existe \`status_amostra='aguardando_resultado'\` no banco. O card exibe **Aguardando resultado** quando \`status_amostra='liberada'\` e o frete é **VISITA**. Por isso a correção funcional é o frete, não uma troca direta do enum.\n\n` +
    `## 1) Correção confirmada — CIF cancelado no Omie\n\n` +
    table(['Cliente', 'Vendedor', 'Card', 'Pedido', 'Nº Omie', 'Status real Omie (bruto)', 'Entrega atual', 'status_amostra atual', 'Itens', 'O que vai mudar'], g2Confirmados.map(rowG2)) +
    `\n\n## 2) Candidatos CIF sem Omie — revisar/confirmar antes de aprovar\n\n` +
    table(['Cliente', 'Vendedor', 'Card', 'Pedido', 'Nº Omie', 'Status real Omie (bruto)', 'Entrega atual', 'status_amostra atual', 'Itens', 'O que vai mudar'], g2CandidatosSemOmie.map(rowG2)) +
    `\n\n## 3) Ativos no Omie — NÃO MEXER\n\n` +
    table(['Cliente', 'Vendedor', 'Card', 'Pedido', 'Nº Omie', 'Status real Omie (bruto)', 'Entrega atual', 'status_amostra atual', 'Itens', 'Decisão'], [...g2Ativos, ...ativosG1].map(rowG2)) +
    `\n\n## 4) Já estão como VISITA — não mudar frete, mas todos estão zerados\n\n` +
    table(['Cliente', 'Vendedor', 'Card', 'Pedido', 'Nº Omie', 'Status real Omie (bruto)', 'Entrega atual', 'status_amostra atual', 'Itens', 'Decisão'], g2JaVisita.map(rowG2)) +
    `\n\n## 5) FOB/outros cancelados — fora do escopo automático, revisar\n\n` +
    table(['Cliente', 'Vendedor', 'Card', 'Pedido', 'Nº Omie', 'Status real Omie (bruto)', 'Entrega atual', 'status_amostra atual', 'Itens', 'Decisão'], g2FobRevisar.map(rowG2)) +
    `\n\n## Status brutos consultados\n\nAs respostas completas do StatusPedido estão em \`backups/_omie-status-consulta-investigacao.json\`. Padrão observado: pedidos cancelados mantêm \`etapa='20'\`, mas vêm com \`cancelada='S'\`; ativos em Faturar vêm \`etapa='20', cancelada='N'\`; Faturado \`etapa='60'\`; Entregue \`etapa='80'\`.\n`
  writeMd('grupo2-amostras-visita-cif.md', md2)

  // ─────────────────────────────────────────────
  // GRUPO 3 — cards encerrados por Bernardo em 01/12
  // ─────────────────────────────────────────────
  const idsCrossG3 = new Set(grupo1.filter(x => x.tipoCaso !== 'ativo_direto_em_proposta_ou_negociacao').map(x => Number(x.cardQueRecebeuPedidoNoMerge.id)))
  const notasBernardo = interacoes
    .filter(i => i.tipo === 'nota' && /\[PERDA_REGISTRADA\]/.test(i.descricao || '') && /Marcado por: Bernardo Nery/.test(i.descricao || '') && String(i.created_at).startsWith('2026-12-01'))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
  const grupo3 = notasBernardo.map(n => {
    const c = byId.get(Number(n.cliente_id))
    const bon = c ? bonificacoesDe(c.id).map(p => pedidoResumo(p, itensPedido, omieMap)) : []
    const novo = clientes.find(x => Number(x.origem_ciclo_id) === Number(n.cliente_id)) || null
    const obs = (String(n.descricao || '').match(/Observação: ([\s\S]*?) \| Marcado por:/) || [])[1] || ''
    const crossG1 = idsCrossG3.has(Number(n.cliente_id))
    const pendenteAmostra = bon.length > 0 && !c?.resultado_amostra
    const classificacao = crossG1 ? 'amostra_pendente_grupo1' : pendenteAmostra ? 'amostra_embutida_legado' : 'sem_amostra'
    const temEntregaConcluida = bon.some(p => p.statusCrm !== 'cancelado' && ['entregue', 'faturado', 'coletado'].includes(p.omieStatusCrm || ''))
    const todosCancelados = bon.length > 0 && bon.every(p => p.statusCrm === 'cancelado' || p.omieStatusCrm === 'cancelado')
    const situacaoLogisticaAmostra = !pendenteAmostra
      ? null
      : crossG1
        ? 'pendente_visita_grupo1'
        : temEntregaConcluida
          ? 'entregue_ou_faturada_sem_resultado'
          : todosCancelados
            ? 'cancelada_ou_nao_entregue_sem_resultado'
            : 'situacao_logistica_incerta'
    const acao = crossG1
      ? 'Era amostra pendente do Grupo 1: reconstituir card/trilha de Amostra e manter/ajustar o novo ciclo de Proposta já criado; não tratar como perda comercial.'
      : pendenteAmostra && situacaoLogisticaAmostra === 'entregue_ou_faturada_sem_resultado'
        ? 'Amostra legada já entregue/faturada, mas sem resultado registrado: reconstituir/registrar a trilha de Amostra como aguardando resultado e manter/ajustar o novo ciclo de Proposta.'
        : pendenteAmostra && situacaoLogisticaAmostra === 'cancelada_ou_nao_entregue_sem_resultado'
          ? 'Amostra legada consta cancelada/sem entrega confirmada: não presumir entrega; restaurar o card comercial e decidir com o vendedor se deve existir nova tentativa de amostra.'
          : pendenteAmostra
            ? 'Há pedido de amostra sem resultado: reconstituir trilha de Amostra + novo ciclo de Proposta; revisar se o ciclo automático criado será aproveitado.'
            : 'Não era amostra: restaurar o card para a etapa anterior e revisar/neutralizar o novo ciclo de Proposta criado automaticamente.'
    return {
      cliente: c?.razao_social || `cliente ${n.cliente_id}`,
      cardId: Number(n.cliente_id),
      card: cardResumo(c, vend),
      etapaAnterior: (String(n.assunto).match(/\((.*?)\)/) || [])[1] || c?.etapa_anterior || null,
      horaEncerramentoUtc: String(n.created_at).slice(11, 19),
      horaEncerramentoBrt: horaBrt(n.created_at),
      dataHoraBrt: dataHoraBrt(n.created_at),
      motivoDigitado: obs,
      categoriaPerda: c?.categoria_perda || null,
      eraAmostra: pendenteAmostra,
      classificacao,
      situacaoLogisticaAmostra,
      cruzamento: crossG1 ? 'Grupo 1' : pendenteAmostra ? 'amostra legada embutida no card comercial (não é um dos 20 do item7)' : 'nenhum',
      pedidosBonificacao: bon,
      novoCicloCriado: cardResumo(novo, vend),
      oQueVaiAcontecer: acao,
    }
  })
  const g3ComAmostra = grupo3.filter(x => x.eraAmostra)
  const g3SemAmostra = grupo3.filter(x => !x.eraAmostra)
  const grupo3Json = {
    geradoEm,
    escopo: 'Todos os encerramentos de 01/12/2026 com nota [PERDA_REGISTRADA] e “Marcado por: Bernardo Nery”. Não inclui os encerramentos automáticos do item7, que não têm essa nota.',
    contagens: {
      total: grupo3.length,
      comPedidoAmostraSemResultado: g3ComAmostra.length,
      semAmostra: g3SemAmostra.length,
      cruzadosGrupo1: grupo3.filter(x => x.cruzamento === 'Grupo 1').length,
      amostrasLegadasEmbutidas: grupo3.filter(x => x.classificacao === 'amostra_embutida_legado').length,
      amostrasLegadasEntreguesSemResultado: grupo3.filter(x => x.situacaoLogisticaAmostra === 'entregue_ou_faturada_sem_resultado').length,
      amostrasLegadasCanceladasOuNaoEntregues: grupo3.filter(x => x.situacaoLogisticaAmostra === 'cancelada_ou_nao_entregue_sem_resultado').length,
      semNovoCicloCriado: grupo3.filter(x => !x.novoCicloCriado).length,
    },
    observacaoHora: 'As horas brutas do banco estão em UTC; a coluna BRT converte para America/Sao_Paulo (UTC-3).',
    casos: grupo3,
  }
  writeJson('grupo3-cards-encerrados-0112.json', grupo3Json)
  const rowG3 = x => [
    x.cliente,
    x.cardId,
    x.etapaAnterior,
    `${x.horaEncerramentoBrt} BRT\n(${x.horaEncerramentoUtc} UTC)`,
    x.card?.ciclo,
    x.eraAmostra ? `sim — ${x.cruzamento}` : 'não',
    x.pedidosBonificacao.length ? x.pedidosBonificacao.map(p => `${p.numero}: ${p.statusCrm}/${p.omieStatusCrm || 'sem Omie'}/${p.tipoFrete}${p.semItens ? ' ⚠️zerado' : ''}`).join('<br>') : '—',
    x.novoCicloCriado ? `${x.novoCicloCriado.id} / ${x.novoCicloCriado.etapa} / C${x.novoCicloCriado.ciclo}` : 'não criado',
    x.oQueVaiAcontecer,
  ]
  const g3AmostraRows = g3ComAmostra.flatMap(x => x.pedidosBonificacao.map(p => [
    x.cliente,
    x.cardId,
    x.card?.statusAmostra || '—',
    x.card?.resultadoAmostra || '—',
    p.numero,
    p.tipoFrete || '—',
    p.omieNumero || p.omieCodigo || 'sem Omie',
    omieCurto(p),
    p.semItens ? '⚠️ zerado' : resumoItens(p.itens || []),
    x.situacaoLogisticaAmostra || '—',
    x.cruzamento,
  ]))
  const md3 = `# Grupo 3 — Cards encerrados por Bernardo Nery em 01/12/2026\n\n` +
    `Gerado em: ${geradoEm}\n\n` +
    `## Resumo executivo\n\n` +
    `- **${grupo3.length} cards** têm nota de perda registrada por Bernardo em 01/12.\n` +
    `- **${g3ComAmostra.length}** têm pedido de amostra sem resultado.\n` +
    `- **${grupo3.filter(x => x.cruzamento === 'Grupo 1').length}** são cruzamento direto com o Grupo 1 (amostras migradas pelo item7).\n` +
    `- **${grupo3.filter(x => x.classificacao === 'amostra_embutida_legado').length}** são amostras legadas embutidas em cards comerciais.\n` +
    `- Dessas legadas, **${grupo3.filter(x => x.situacaoLogisticaAmostra === 'entregue_ou_faturada_sem_resultado').length}** têm entrega/faturamento concluído sem resultado registrado e **${grupo3.filter(x => x.situacaoLogisticaAmostra === 'cancelada_ou_nao_entregue_sem_resultado').length}** estão canceladas/sem entrega confirmada — não devem receber o mesmo tratamento cego.\n` +
    `- **${g3SemAmostra.length}** não têm amostra identificada e devem apenas voltar à etapa anterior, se o encerramento foi engano.\n\n` +
    `> As horas abaixo estão em horário de Brasília; entre parênteses está o valor UTC bruto do banco.\n\n` +
    table(['Cliente', 'Card encerrado', 'Etapa anterior', 'Hora', 'Ciclo', 'Era amostra?', 'Pedido(s) de amostra', 'Novo ciclo automático', 'O que vai acontecer'], grupo3.map(rowG3)) +
    `\n\n## Detalhamento das amostras entre os encerrados\n\n` +
    `Esta é a parte operacional para a futura reconstituição da trilha de Amostra: status atual, Omie e itens.\n\n` +
    table(['Cliente', 'Card', 'status_amostra', 'resultado_amostra', 'Pedido', 'Frete', 'Omie', 'Situação Omie no CRM', 'Itens', 'Situação logística da amostra', 'Cruzamento'], g3AmostraRows) +
    `\n\n## Observações de leitura\n\n` +
    `- Os cards com pedidos **VISITA/pendente** e ciclo C2 (La Bamba, Malta, Magia Gelada, Prestígio, Amazzon Easy, Tekoa, Amor Gelado) são os 7 cruzamentos com o Grupo 1.\n` +
    `- Muitos cards legados têm \`status_amostra='liberada'\` ou pedido de bonificação entregue/cancelado, mas estavam em Proposta. Isso é o modelo antigo de amostra embutida; por isso foram marcados como “amostra embutida legado”.\n` +
    `- O card **24116** é um cadastro de teste em nome do próprio Bernardo, motivo “teste”, e **não gerou novo ciclo**; mesmo assim está listado porque a nota foi registrada por Bernardo.\n`
  writeMd('grupo3-cards-encerrados-0112.md', md3)

  // ─────────────────────────────────────────────
  // GRUPO 4 — duplicados que escaparam da trava
  // ─────────────────────────────────────────────
  function detalheDuplicado(ids, principalSugeridoId, motivoPrincipal, observacao) {
    const cards = ids.map(id => {
      const c = byId.get(Number(id))
      if (!c) return null
      const pp = pedidos.filter(p => p.cliente_id === c.id)
      return {
        ...cardResumo(c, vend),
        cliente: c.razao_social,
        nomeFantasia: c.nome_fantasia,
        cnpj: c.cnpj,
        cpf: c.cpf,
        omieCodigo: c.omie_codigo || null,
        telefone: c.contato_celular || c.contato_telefone || null,
        endereco: [c.endereco_rua, c.endereco_numero, c.endereco_bairro, c.endereco_cidade, c.endereco_estado, c.endereco_cep].filter(Boolean).join(', ') || null,
        pedidos: pp.map(p => pedidoResumo(p, itensPedido, omieMap)),
        totalPedidos: pp.length,
        totalPropostas: propostas.filter(p => p.cliente_id === c.id).length,
        totalTarefas: tarefas.filter(t => t.cliente_id === c.id).length,
        totalInteracoes: interacoes.filter(i => i.cliente_id === c.id).length,
        historico: historico.filter(h => h.cliente_id === c.id).map(h => ({ etapa: h.etapa, etapaAnterior: h.etapa_anterior, data: h.data, createdAt: h.created_at, observacao: h.observacao })),
      }
    }).filter(Boolean)
    return { cards, principalSugeridoId, motivoPrincipal, observacao }
  }
  const liga = detalheDuplicado(
    [24557, 24341, 23928, 23771, 22461],
    24557,
    'Parece o principal operacional: é o CNPJ matriz (/0001-67), tem tarefas e está ligado ao histórico comercial real da mesma unidade (23771 com pedido/proposta). Os cards ativos compartilham o mesmo endereço e o mesmo omie_codigo 9730185405, o que fortalece a duplicidade real. Mas há evidência contrária: o card legado 22461 foi arquivado apontando card_principal_id=24341; por isso a consolidação precisa de aprovação explícita.',
    '24557 (C2) e 24341 (C3) estão simultaneamente abertos em Proposta. Usam CNPJs de filiais diferentes, mas têm a mesma razão social/fantasia, mesmo endereço operacional e mesmo código Omie. 23928 e 23771 são os ciclos perdidos que explicam a numeração.'
  )
  const casa = detalheDuplicado(
    [22266, 22268, 22267, 25044],
    22266,
    'Entre os dois cards em Leads, 22266 parece principal apenas SE a decisão comercial for consolidar a empresa em um único card: é CNPJ matriz (/0001-61), mais antigo e sem vínculos operacionais relevantes. Atenção: os endereços de /0001-61 e /0003-23 são diferentes; ao contrário da Liga, não há prova de mesma unidade física/código Omie. Pode ser duplicidade comercial de carteira, não necessariamente a mesma filial.',
    'Os dois cards em Leads são 22266 e 22268. Há ainda uma terceira filial /0002-42: 22267 foi encerrado por engano em 01/12 (Grupo 3) e gerou 25044 em Proposta. Isso precisa ser considerado antes de mesclar/arquivar qualquer card.'
  )
  const grupo4Json = {
    geradoEm,
    escopo: 'Duplicados explicitamente apontados que escaparam da trava por usarem CNPJs de filiais diferentes ou identidade normalizada divergente.',
    ligaComercio: liga,
    casaDaPanificacao: casa,
  }
  writeJson('grupo4-duplicados-trava.json', grupo4Json)
  const rowG4 = x => [
    x.cliente,
    x.id,
    x.etapa,
    `C${x.ciclo}`,
    x.cnpj || x.cpf || '—',
    `ef ${x.empresaFunilId || '—'}; origem ${x.origemCicloId || '—'}; principal ${x.cardPrincipalId || '—'}; arquivado ${x.arquivadoDuplicata ? 'sim' : 'não'}`,
    x.vendedor,
    `${x.endereco || '—'}<br>Omie ${x.omieCodigo || '—'}; tel ${x.telefone || '—'}`,
    `${x.totalPedidos} pedido(s); ${x.totalPropostas} proposta(s); ${x.totalTarefas} tarefa(s); ${x.totalInteracoes} interação(ões)`,
    x.pedidos.map(p => `${p.numero}/${p.tipo}/${p.statusCrm}/${p.omieNumero || 'sem Omie'}`).join('<br>') || '—'
  ]
  const md4 = `# Grupo 4 — Duplicados que escaparam da trava\n\n` +
    `Gerado em: ${geradoEm}\n\n` +
    `## Liga Comércio — dois cards abertos em Proposta\n\n` +
    `**Principal provável:** **24557**. Motivo: ${liga.motivoPrincipal}\n\n` +
    `${liga.observacao}\n\n` +
    table(['Cliente', 'ID', 'Etapa', 'Ciclo', 'CNPJ/CPF', 'Vínculos/ciclo', 'Vendedor', 'Endereço/Omie/telefone', 'Contagem de vínculos', 'Pedidos'], liga.cards.map(rowG4)) +
    `\n\n## Casa da Panificação — dois cards em Leads\n\n` +
    `**Principal provável:** **22266**. Motivo: ${casa.motivoPrincipal}\n\n` +
    `${casa.observacao}\n\n` +
    table(['Cliente', 'ID', 'Etapa', 'Ciclo', 'CNPJ/CPF', 'Vínculos/ciclo', 'Vendedor', 'Endereço/Omie/telefone', 'Contagem de vínculos', 'Pedidos'], casa.cards.map(rowG4)) +
    `\n\n## Por que passaram pela trava\n\n` +
    `A trava atual está em \`frontend/src/utils/funil-logic.ts:323-331\`. O defeito prático é a ordem das checagens: quando **os dois cards têm documento**, a função retorna já na comparação de CNPJ/CPF (linhas 326-328) e **não chega a comparar omie_codigo nem razão social**. Assim, filiais com CNPJ diferente escapam mesmo quando têm o mesmo código Omie/endereço — caso claro da Liga. Além disso, cards antigos foram criados antes da regularização de \`empresa_funil_id\`; então a mesma empresa ficou espalhada em famílias distintas. Na Casa da Panificação, os endereços indicam filiais físicas possivelmente distintas, então a consolidação é uma decisão comercial, não uma certeza técnica. Nenhuma alteração foi feita — isto é apenas a lista para decisão de merge/arquivamento.\n`
  writeMd('grupo4-duplicados-trava.md', md4)

  const resumo = {
    geradoEm,
    arquivos: [
      'backups/grupo1-amostras-em-proposta.md/json',
      'backups/grupo2-amostras-visita-cif.md/json',
      'backups/grupo3-cards-encerrados-0112.md/json',
      'backups/grupo4-duplicados-trava.md/json',
    ],
    contagens: {
      grupo1: grupo1Json.contagens,
      grupo2: grupo2Json.contagens,
      grupo3: grupo3Json.contagens,
      grupo4: { ligaCardsDetalhados: liga.cards.length, casaCardsDetalhados: casa.cards.length },
    }
  }
  console.log(JSON.stringify(resumo, null, 2))
})().catch(e => {
  console.error(e)
  process.exit(1)
})
