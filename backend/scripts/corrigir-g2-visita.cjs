// Correção aprovada Grupo 2 — amostras entregues em visita.
// Não consulta nem reenvia nada ao Omie; atualiza somente Supabase (tipo_frete/status_amostra).
const fs = require('fs')
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { createClient } = require('@supabase/supabase-js')

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})
const root = path.join(__dirname, '..', '..')
const backupsDir = path.join(root, 'backups')
const fontePath = path.join(backupsDir, 'grupo2-amostras-visita-cif.json')
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupPath = path.join(backupsDir, `correcao-g2-pre-visita-${stamp}.json`)
const posPath = path.join(backupsDir, `correcao-g2-pos-visita-${stamp}.json`)

const uniq = xs => [...new Set(xs.map(Number))]
const byId = rows => new Map((rows || []).map(r => [Number(r.id), r]))
const sortPedidosComoFrontend = ps => [...ps].sort((a, b) => {
  const d = p => p.data_aprovacao || p.data_envio || p.data_criacao || ''
  return new Date(d(b)).getTime() - new Date(d(a)).getTime()
})
const textoExibicao = (card, frete) => {
  if (card?.etapa !== 'amostra') return null
  if (card?.status_amostra === 'liberada') {
    return String(frete || '').toUpperCase() === 'VISITA' ? 'Aguardando resultado' : 'Aguardando faturamento'
  }
  return `não simulado pela regra liberada (status_amostra=${card?.status_amostra || 'null'})`
}

async function selectIn(table, ids, select = '*') {
  const out = []
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100)
    const r = await sb.from(table).select(select).in('id', part)
    if (r.error) throw new Error(`${table}: ${r.error.message}`)
    out.push(...(r.data || []))
  }
  return out
}

async function selectPedidosBonificacaoPorCards(cardIds) {
  const out = []
  for (let i = 0; i < cardIds.length; i += 100) {
    const part = cardIds.slice(i, i + 100)
    const r = await sb.from('pedidos').select('*').in('cliente_id', part).eq('tipo', 'bonificacao')
    if (r.error) throw new Error(`pedidos por cards: ${r.error.message}`)
    out.push(...(r.data || []))
  }
  return out
}

async function selectItensPorPedidos(pedidoIdsParaItens) {
  const ids = uniq(pedidoIdsParaItens)
  const out = []
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100)
    const r = await sb.from('itens_pedido').select('*').in('pedido_id', part)
    if (r.error) throw new Error(`itens_pedido: ${r.error.message}`)
    out.push(...(r.data || []))
  }
  return out
}

;(async () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('backend/.env sem SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY')
  const fonte = JSON.parse(fs.readFileSync(fontePath, 'utf8'))
  const grupos = {
    confirmados: fonte.correcaoConfirmada || [],
    candidatosSemOmie: fonte.candidatosSemOmieRevisar || [],
    fobOutrosCancelados: fonte.foraEscopoFobOuOutrosRevisar || [],
  }
  if (grupos.confirmados.length !== 17 || grupos.candidatosSemOmie.length !== 5 || grupos.fobOutrosCancelados.length !== 9) {
    throw new Error(`Fonte fora do esperado: ${grupos.confirmados.length}+${grupos.candidatosSemOmie.length}+${grupos.fobOutrosCancelados.length}`)
  }
  const casos = [
    ...grupos.confirmados.map(x => ({ grupo: 'confirmado_cif_cancelado_omie', ...x })),
    ...grupos.candidatosSemOmie.map(x => ({ grupo: 'candidato_cif_sem_omie_aprovado', ...x })),
    ...grupos.fobOutrosCancelados.map(x => ({ grupo: 'fob_outro_cancelado_aprovado', ...x })),
  ]
  const cardIds = uniq(casos.map(x => x.card?.id))
  const pedidoIds = uniq(casos.map(x => x.pedido?.id))
  if (cardIds.length !== 31 || pedidoIds.length !== 31) throw new Error(`IDs inesperados: ${cardIds.length} cards / ${pedidoIds.length} pedidos`)

  const jaVisita = fonte.jaVisitaSemOmie || []
  const naoMexer = fonte.ativosNaoMexer || []
  const idsProibidos = new Set([...jaVisita, ...naoMexer].flatMap(x => [Number(x.card?.id), Number(x.pedido?.id)]).filter(Boolean))
  const overlap = [...cardIds, ...pedidoIds].filter(id => idsProibidos.has(Number(id)))
  if (overlap.length) throw new Error(`Sobreposição com não-mexer/já-VISITA: ${overlap.join(', ')}`)

  // 1) Verifica nos 12 cards já-VISITA o valor exato/casing persistido no banco.
  const idsPedidosJaVisita = uniq(jaVisita.map(x => x.pedido?.id).filter(Boolean))
  const pedidosJaVisita = await selectIn('pedidos', idsPedidosJaVisita)
  const valoresVisita = [...new Set(pedidosJaVisita.map(p => p.tipo_frete))]
  if (pedidosJaVisita.length !== idsPedidosJaVisita.length || valoresVisita.length !== 1) {
    throw new Error(`Não foi possível confirmar valor saudável VISITA. Valores: ${JSON.stringify(valoresVisita)}; linhas ${pedidosJaVisita.length}/${idsPedidosJaVisita.length}`)
  }
  const targetFrete = valoresVisita[0]
  if (targetFrete !== 'VISITA') throw new Error(`Valor VISITA saudável inesperado: ${JSON.stringify(targetFrete)}`)

  const [pedidosPre, clientesPre] = await Promise.all([
    selectIn('pedidos', pedidoIds),
    selectIn('clientes', cardIds),
  ])
  const pedPre = byId(pedidosPre)
  const cliPre = byId(clientesPre)
  if (pedidosPre.length !== 31 || clientesPre.length !== 31) {
    throw new Error(`Linhas ausentes antes da correção: pedidos ${pedidosPre.length}/31; clientes ${clientesPre.length}/31`)
  }

  const divergenciasEstruturais = []
  const resumoPre = casos.map(caso => {
    const p = pedPre.get(Number(caso.pedido.id))
    const c = cliPre.get(Number(caso.card.id))
    const problemas = []
    if (!p) problemas.push('pedido ausente')
    if (!c) problemas.push('card/cliente ausente')
    if (p && c && Number(p.cliente_id) !== Number(c.id)) problemas.push(`pedido vinculado ao cliente ${p.cliente_id}, não ao card ${c.id}`)
    if (p && p.tipo !== 'bonificacao') problemas.push(`tipo do pedido é ${p.tipo}`)
    if (c && c.etapa !== 'amostra') problemas.push(`etapa do card é ${c.etapa}`)
    if (p && p.status !== 'cancelado') problemas.push(`status do pedido é ${p.status}, esperado cancelado`)
    if (problemas.length) divergenciasEstruturais.push({ cardId: caso.card.id, pedidoId: caso.pedido.id, cliente: caso.cliente, problemas })
    return {
      grupo: caso.grupo,
      cliente: caso.cliente,
      cardId: Number(caso.card.id),
      pedidoId: Number(caso.pedido.id),
      numero: caso.pedido.numero,
      freteFonte: caso.pedido.tipoFrete,
      fretePre: p?.tipo_frete || null,
      statusPedidoPre: p?.status || null,
      statusAmostraFonte: caso.card.statusAmostra,
      statusAmostraPre: c?.status_amostra || null,
      etapaPre: c?.etapa || null,
    }
  })
  if (divergenciasEstruturais.length) {
    const falhaPath = path.join(backupsDir, `correcao-g2-abortada-divergencias-${stamp}.json`)
    fs.writeFileSync(falhaPath, JSON.stringify({ geradoEm: new Date().toISOString(), targetFrete, divergenciasEstruturais, resumoPre }, null, 2))
    throw new Error(`Abortado antes de atualizar por divergências estruturais. Relatório: ${falhaPath}`)
  }

  // 2) Backup completo antes da alteração: pedidos alvo, cards/clientes, itens e demais bonificações dos mesmos cards.
  const pedidosBonificacaoCardsPre = await selectPedidosBonificacaoPorCards(cardIds)
  const itensPre = await selectItensPorPedidos(pedidosBonificacaoCardsPre.map(p => p.id))
  const backup = {
    geradoEm: new Date().toISOString(),
    escopo: 'Backup pré-correção dos 31 casos aprovados do Grupo 2 (17 confirmados + 5 sem Omie + 9 FOB/outros).',
    fonteDaVerdade: 'backups/grupo2-amostras-visita-cif.json',
    valorFreteConfirmadoNos12JaVisita: targetFrete,
    casosFonte: casos.map(x => ({ grupo: x.grupo, cliente: x.cliente, cardId: x.card.id, pedidoId: x.pedido.id, numero: x.pedido.numero })),
    pedidosAlvoCompletos: pedidosPre,
    clientesCardsCompletos: clientesPre,
    todosPedidosBonificacaoDosCardsCompletos: pedidosBonificacaoCardsPre,
    itensPedidoCompletos: itensPre,
    resumoPre,
  }
  fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2))

  // 3) Updates aprovados. Não altera pedidos.status nem dados Omie.
  const updPed = await sb.from('pedidos').update({ tipo_frete: targetFrete }).in('id', pedidoIds).select('id,numero,cliente_id,status,tipo,tipo_frete,omie_numero')
  if (updPed.error) throw new Error(`update pedidos.tipo_frete: ${updPed.error.message}`)

  const clientesParaLiberar = clientesPre.filter(c => c.status_amostra !== 'liberada').map(c => Number(c.id))
  let updCli = { data: [], error: null }
  if (clientesParaLiberar.length) {
    updCli = await sb.from('clientes').update({ status_amostra: 'liberada' }).in('id', clientesParaLiberar).select('id,etapa,status_amostra')
    if (updCli.error) throw new Error(`update clientes.status_amostra: ${updCli.error.message}`)
  }

  // 4) Verificação pós-update.
  const [pedidosPos, clientesPos] = await Promise.all([
    selectIn('pedidos', pedidoIds),
    selectIn('clientes', cardIds),
  ])
  const pedidosBonificacaoCardsPos = await selectPedidosBonificacaoPorCards(cardIds)
  const pedPos = byId(pedidosPos)
  const cliPos = byId(clientesPos)
  const bonifPosPorCard = new Map()
  for (const p of pedidosBonificacaoCardsPos) {
    const k = Number(p.cliente_id)
    if (!bonifPosPorCard.has(k)) bonifPosPorCard.set(k, [])
    bonifPosPorCard.get(k).push(p)
  }
  const verificacao = casos.map(caso => {
    const preP = pedPre.get(Number(caso.pedido.id))
    const p = pedPos.get(Number(caso.pedido.id))
    const c = cliPos.get(Number(caso.card.id))
    const lista = sortPedidosComoFrontend(bonifPosPorCard.get(Number(caso.card.id)) || [])
    const latest = lista[0] || null
    const exibicao = textoExibicao(c, latest?.tipo_frete)
    return {
      grupo: caso.grupo,
      cliente: caso.cliente,
      cardId: Number(caso.card.id),
      pedidoId: Number(caso.pedido.id),
      numero: caso.pedido.numero,
      fretePre: preP?.tipo_frete || null,
      fretePos: p?.tipo_frete || null,
      freteOk: p?.tipo_frete === targetFrete,
      statusPedidoPre: preP?.status || null,
      statusPedidoPos: p?.status || null,
      statusPedidoInalterado: preP?.status === p?.status,
      statusPedidoContinuaCancelado: p?.status === 'cancelado',
      etapaPos: c?.etapa || null,
      etapaOk: c?.etapa === 'amostra',
      statusAmostraPre: cliPre.get(Number(caso.card.id))?.status_amostra || null,
      statusAmostraPos: c?.status_amostra || null,
      statusAmostraOk: c?.status_amostra === 'liberada',
      pedidoExibidoPeloCardId: latest?.id || null,
      pedidoExibidoEhOAlvo: Number(latest?.id) === Number(caso.pedido.id),
      freteExibidoPeloCard: latest?.tipo_frete || null,
      exibicaoSimulada: exibicao,
      exibicaoOk: exibicao === 'Aguardando resultado',
    }
  })
  const count = pred => verificacao.filter(pred).length
  const relatorio = {
    geradoEm: new Date().toISOString(),
    backupPreCorrecao: path.relative(root, backupPath).replace(/\\/g, '/'),
    valorFreteAplicado: targetFrete,
    totalCasos: verificacao.length,
    quantidades: {
      pedidosUpdateRetornados: (updPed.data || []).length,
      clientesComStatusAmostraAlterado: (updCli.data || []).length,
      idsClientesComStatusAmostraAlterado: clientesParaLiberar,
      freteVisitaOk: count(x => x.freteOk),
      statusPedidoInalterado: count(x => x.statusPedidoInalterado),
      statusPedidoContinuaCancelado: count(x => x.statusPedidoContinuaCancelado),
      cardsEtapaAmostra: count(x => x.etapaOk),
      statusAmostraLiberada: count(x => x.statusAmostraOk),
      pedidoExibidoEhOAlvo: count(x => x.pedidoExibidoEhOAlvo),
      exibicaoAguardandoResultado: count(x => x.exibicaoOk),
    },
    atualizacoesPedidos: updPed.data || [],
    atualizacoesClientes: updCli.data || [],
    verificacao,
    naoTocadosPorEscopo: {
      jaVisita12Cards: jaVisita.map(x => Number(x.card?.id)),
      naoMexer7Cards: naoMexer.map(x => Number(x.card?.id)),
    },
    observacao: 'Nenhuma chamada ao Omie foi feita; nenhum pedido foi reenviado; nenhum DELETE foi executado; nenhum commit git foi feito.',
  }
  fs.writeFileSync(posPath, JSON.stringify(relatorio, null, 2))
  console.log(JSON.stringify({
    backup: relatorio.backupPreCorrecao,
    pos: path.relative(root, posPath).replace(/\\/g, '/'),
    targetFrete,
    quantidades: relatorio.quantidades,
    divergentes: verificacao.filter(x => !x.freteOk || !x.statusPedidoInalterado || !x.statusPedidoContinuaCancelado || !x.etapaOk || !x.statusAmostraOk || !x.exibicaoOk),
  }, null, 2))
})().catch(err => {
  console.error(err.stack || err.message || err)
  process.exit(1)
})
