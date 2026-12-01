// ============================================================
// Rotas do Motor de IA — gerente only (requireGerente em tudo)
// ============================================================

import { Router } from 'express'
import { supabase } from '../supabase.js'
import { log } from '../logger.js'
import { requireAuth, requireGerente } from '../middleware/auth.js'
import { connectAgenteSession, disconnectAgenteSession, getAgenteStatus, getAgenteQR, checkNumberAgente } from '../agente/sessions.js'
import { startWorker, stopWorker } from '../agente/worker.js'
import { enviarRascunho } from '../agente/send.js'
import { criarRascunho, draftGeneratorCallback } from '../agente/pipeline/index.js'
import { calcularRecompras } from '../agente/recompra.js'
import { compilarRegra } from '../agente/autonomia.js'
import { validarConfigAgente } from '../agente/config.js'
import { channel, CANAIS_VALIDOS } from '../agente/canais/index.js'
import { formatBrazilianPhone } from '../whatsapp-multi.js'
import { getVendedorByAuthId } from '../database.js'

export const motorIaRouter = Router()
motorIaRouter.use(requireAuth, requireGerente)

async function vendedorIdDoReq(req: any): Promise<number | null> {
  try {
    const v = await getVendedorByAuthId(req.userId)
    return v?.id ?? null
  } catch { return null }
}

// ── CRUD de agentes ──────────────────────────────────────────
motorIaRouter.get('/agentes', async (_req, res) => {
  const { data, error } = await supabase.from('agentes_ia').select('*').order('id')
  if (error) return res.status(400).json({ success: false, error: error.message })
  const comStatus = (data || []).map(a => ({ ...a, sessao: getAgenteStatus(a.id) }))
  res.json({ success: true, data: comStatus })
})

motorIaRouter.post('/agentes', async (req: any, res) => {
  const b = req.body || {}
  if (!b.nome) return res.status(400).json({ success: false, error: 'nome é obrigatório' })
  // Defaults seguros: modo_teste LIGADO, revisar_tudo em tudo
  const novo: any = {
    nome: b.nome,
    persona: b.persona || '',
    objetivo: b.objetivo || 'agendar_reuniao',
    prompt_personalidade: b.prompt_personalidade || '',
    segmentos_alvo: b.segmentos_alvo || [],
    limite_diario: b.limite_diario || 20,
    horario_inicio: b.horario_inicio || '08:00',
    horario_fim: b.horario_fim || '18:00',
    dias_semana: b.dias_semana || [1, 2, 3, 4, 5],
    auto_responder: !!b.auto_responder,
    ativo: false,
    aquecimento_inicio_em: new Date().toISOString(),
    modo_teste: true,
    numeros_permitidos: b.numeros_permitidos || [],
    whatsapp_primeiro_toque: false,
    autonomia: b.autonomia || undefined,
    canais_ordem: b.canais_ordem || undefined,
    teto_por_canal: b.teto_por_canal || undefined,
    limiar_similaridade: b.limiar_similaridade || undefined,
  }
  for (const k of Object.keys(novo)) if (novo[k] === undefined) delete novo[k]
  const problemas = validarConfigAgente(novo)
  const fatais = problemas.filter(p => p.includes('exige modo_teste'))
  if (fatais.length) return res.status(400).json({ success: false, error: fatais.join('; ') })
  const { data, error } = await supabase.from('agentes_ia').insert(novo).select().single()
  if (error) return res.status(400).json({ success: false, error: error.message })
  await supabase.from('agentes_ia').update({ whatsapp_session_key: `agente_${data.id}` }).eq('id', data.id)
  // Registra canais do agente (whatsapp real, email/voz stubs offline)
  await supabase.from('agente_canais').upsert(
    CANAIS_VALIDOS.map(canal => ({ agente_id: data.id, canal, status: 'offline' })),
    { onConflict: 'agente_id,canal' },
  )
  res.json({ success: true, data })
})

motorIaRouter.put('/agentes/:id', async (req: any, res) => {
  const id = Number(req.params.id)
  const b = req.body || {}
  const permitidos = [
    'nome', 'persona', 'objetivo', 'prompt_personalidade', 'segmentos_alvo',
    'limite_diario', 'horario_inicio', 'horario_fim', 'dias_semana',
    'auto_responder', 'ativo', 'pausado',
    // Fase 2
    'autonomia', 'canais_ordem', 'whatsapp_primeiro_toque', 'teto_por_canal',
    'regras_escalonamento', 'ab_alocacao', 'modo_teste', 'numeros_permitidos',
    'limiar_similaridade',
    // Recompra
    'recompra_fator', 'recompra_tentativas_max', 'recompra_intervalo_dias',
  ]
  const upd: any = { updated_at: new Date().toISOString() }
  for (const k of permitidos) if (k in b) upd[k] = b[k]

  // Validação de invariantes: merge com config atual antes de validar
  const { data: atual } = await supabase.from('agentes_ia').select('modo_teste, whatsapp_primeiro_toque, numeros_permitidos, limiar_similaridade').eq('id', id).single()
  const merged = { ...(atual || {}), ...upd }
  const problemas = validarConfigAgente(merged)
  const fatais = problemas.filter(p => p.includes('exige modo_teste'))
  if (fatais.length) return res.status(400).json({ success: false, error: fatais.join('; ') })

  const { data, error } = await supabase.from('agentes_ia').update(upd).eq('id', id).select().single()
  if (error) return res.status(400).json({ success: false, error: error.message })
  if ('ativo' in b) b.ativo ? startWorker(id) : stopWorker(id)
  res.json({ success: true, data })
})

// ── Estado dos canais do agente (barra de segurança) ─────────
motorIaRouter.get('/agentes/:id/canais', async (req: any, res) => {
  const id = Number(req.params.id)
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const [{ data: canais }, { data: enviados }] = await Promise.all([
    supabase.from('agente_canais').select('*').eq('agente_id', id),
    supabase.from('agente_rascunhos').select('canal').eq('agente_id', id).eq('status', 'enviado').gte('enviado_em', `${hoje}T00:00:00`),
  ])
  const por_canal = CANAIS_VALIDOS.map(canal => {
    const row = (canais || []).find((c: any) => c.canal === canal)
    const ch = channel(canal)
    return {
      canal,
      implementado: ch?.implementado === true,
      status: canal === 'whatsapp' ? (getAgenteStatus(id).conectado ? 'online' : 'offline') : (row?.status || 'offline'),
      saudavel: row?.saudavel ?? true,
      enviados_hoje: (enviados || []).filter((e: any) => e.canal === canal).length,
    }
  })
  res.json({ success: true, data: por_canal })
})

// ── Regras de escalonamento: compilar texto → condição ───────
// A UI mostra "isto significa: ..." e o gerente confirma antes de ativar.
motorIaRouter.post('/regras/compilar', async (req: any, res) => {
  const texto = String(req.body?.texto || '')
  const cond = compilarRegra(texto)
  res.json({ success: true, compilou: cond !== null, condicao: cond })
})

// ── Sessão WhatsApp do agente ────────────────────────────────
motorIaRouter.post('/agentes/:id/conectar', async (req: any, res) => {
  const id = Number(req.params.id)
  try {
    await connectAgenteSession(id)
    res.json({ success: true, sessao: getAgenteStatus(id) })
  } catch (e: any) { res.status(500).json({ success: false, error: e.message }) }
})

motorIaRouter.get('/agentes/:id/qr', async (req: any, res) => {
  const id = Number(req.params.id)
  res.json({ success: true, qr: getAgenteQR(id), sessao: getAgenteStatus(id) })
})

motorIaRouter.post('/agentes/:id/desconectar', async (req: any, res) => {
  const id = Number(req.params.id)
  await disconnectAgenteSession(id)
  res.json({ success: true })
})

// ── Fila de leads ────────────────────────────────────────────
motorIaRouter.get('/agentes/:id/leads', async (req: any, res) => {
  const id = Number(req.params.id)
  const status = req.query.status as string | undefined
  let q = supabase.from('agente_leads').select('*', { count: 'exact' })
    .eq('agente_id', id).order('id', { ascending: false }).limit(500)
  if (status) q = q.eq('status', status)
  const { data, count, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data, total: count })
})

// Importar leads do leads_rf → fila do agente (filtro por segmento/UF)
motorIaRouter.post('/agentes/:id/importar-leads', async (req: any, res) => {
  const id = Number(req.params.id)
  const { segmento, uf, limite = 500 } = req.body || {}
  let q = supabase.from('leads_rf')
    .select('cnpj_basico, telefone, socio_nome, razao_social, nome_fantasia, segmento, municipio, estado_sigla')
    .not('telefone', 'is', null)
    .eq('whatsapp_valido', null) // só os ainda não validados
    .limit(Math.min(Number(limite), 5000))
  if (segmento) q = q.ilike('segmento', `%${segmento}%`)
  if (uf) q = q.eq('estado_sigla', uf)

  const { data: leads, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })

  const rows = (leads || [])
    .map(l => ({
      agente_id: id,
      cnpj_basico: l.cnpj_basico,
      telefone_normalizado: formatBrazilianPhone(l.telefone || ''),
      socio_nome: l.socio_nome, razao_social: l.razao_social,
      nome_fantasia: l.nome_fantasia, segmento: l.segmento,
      municipio: l.municipio, uf: l.estado_sigla,
    }))
    .filter(l => l.telefone_normalizado && l.telefone_normalizado.length >= 10)

  const { error: insErr } = await supabase.from('agente_leads')
    .upsert(rows, { onConflict: 'agente_id,telefone_normalizado', ignoreDuplicates: true })
  if (insErr) return res.status(400).json({ success: false, error: insErr.message })
  res.json({ success: true, importados: rows.length, encontrados: leads?.length || 0 })
})

// ── Fila de aprovação (rascunhos) ────────────────────────────
motorIaRouter.get('/rascunhos', async (req: any, res) => {
  const status = (req.query.status as string) || 'pendente'
  const { data, error } = await supabase.from('agente_rascunhos')
    .select('*, agente_leads(socio_nome, razao_social, nome_fantasia, telefone_normalizado), agentes_ia(nome)')
    .eq('status', status).order('created_at', { ascending: false }).limit(200)
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data })
})

motorIaRouter.post('/rascunhos/:id/aprovar', async (req: any, res) => {
  const id = Number(req.params.id)
  const { mensagem_editada } = req.body || {}
  const { data: rasc } = await supabase.from('agente_rascunhos').select('status, mensagem, canal').eq('id', id).single()
  if (!rasc) return res.status(404).json({ success: false, error: 'Rascunho não encontrado' })
  // AJUSTE 2: rascunho de canal stub NUNCA é aprovável
  if (rasc.status === 'canal_indisponivel' || !channel(rasc.canal || 'whatsapp')?.implementado) {
    return res.status(400).json({ success: false, error: `Canal ${rasc.canal} não implementado — rascunho não é aprovável` })
  }
  const status = mensagem_editada ? 'editado' : 'aprovado'
  const upd: any = { status, aprovado_em: new Date().toISOString(), editado_por: await vendedorIdDoReq(req) }
  if (mensagem_editada) {
    upd.mensagem_editada = mensagem_editada
    // DIFF original vs editado — alimenta melhoria do agente (spec UX 4)
    upd.diff_edicao = { original: rasc.mensagem, editado: mensagem_editada }
  }
  await supabase.from('agente_rascunhos').update(upd).eq('id', id)
  const r = await enviarRascunho(id)
  res.json({ success: r.ok, erro: r.erro, canSend: r.canSend })
})

// Aprovação em lote: só rascunhos 'pendente' de canais implementados
// que passaram no validador (criarRascunho só persiste aprovados).
// Nunca escalonamentos (esses são leads, não rascunhos).
motorIaRouter.post('/rascunhos/aprovar-lote', async (req: any, res) => {
  const ids: number[] = (req.body?.ids || []).map(Number).filter(Number.isFinite).slice(0, 100)
  if (!ids.length) return res.status(400).json({ success: false, error: 'ids vazio' })
  const { data: rascunhos } = await supabase.from('agente_rascunhos')
    .select('id, status, canal').in('id', ids)
  const aprovaveis = (rascunhos || []).filter(r =>
    r.status === 'pendente' && channel(r.canal || 'whatsapp')?.implementado)
  const resultados: { id: number; ok: boolean; erro?: string }[] = []
  for (const r of aprovaveis) {
    await supabase.from('agente_rascunhos')
      .update({ status: 'aprovado', aprovado_em: new Date().toISOString(), editado_por: await vendedorIdDoReq(req) })
      .eq('id', r.id)
    const env = await enviarRascunho(r.id)
    resultados.push({ id: r.id, ok: env.ok, erro: env.erro })
  }
  res.json({
    success: true,
    aprovados: resultados.filter(r => r.ok).length,
    pulados: ids.length - aprovaveis.length,
    resultados,
  })
})

motorIaRouter.post('/rascunhos/:id/rejeitar', async (req: any, res) => {
  const id = Number(req.params.id)
  await supabase.from('agente_rascunhos')
    .update({ status: 'rejeitado', motivo_rejeicao: req.body?.motivo || '', editado_por: await vendedorIdDoReq(req) })
    .eq('id', id)
  res.json({ success: true })
})

// ── Takeover humano ──────────────────────────────────────────
motorIaRouter.post('/leads/:leadId/takeover', async (req: any, res) => {
  const leadId = Number(req.params.leadId)
  await supabase.from('agente_leads')
    .update({ status: 'humano', ultimo_evento_em: new Date().toISOString() }).eq('id', leadId)
  res.json({ success: true })
})

// ── Stats do dia (cockpit) ───────────────────────────────────
motorIaRouter.get('/stats', async (_req, res) => {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const [enviados, respostas, reunioes, optouts, custo] = await Promise.all([
    supabase.from('agente_rascunhos').select('id', { count: 'exact', head: true }).eq('status', 'enviado').gte('enviado_em', `${hoje}T00:00:00`),
    supabase.from('agente_leads').select('id', { count: 'exact', head: true }).eq('status', 'respondeu').gte('ultimo_evento_em', `${hoje}T00:00:00`),
    supabase.from('agente_leads').select('id', { count: 'exact', head: true }).in('status', ['reuniao', 'humano']).gte('ultimo_evento_em', `${hoje}T00:00:00`),
    supabase.from('optouts_globais').select('id', { count: 'exact', head: true }).gte('created_at', `${hoje}T00:00:00`),
    supabase.from('agente_eventos').select('tokens_in, tokens_out').gte('created_at', `${hoje}T00:00:00`),
  ])
  const tk = (custo.data || []).reduce((a, e) => a + (e.tokens_in || 0) + (e.tokens_out || 0), 0)
  res.json({
    success: true,
    data: {
      enviados_hoje: enviados.count || 0,
      respostas_hoje: respostas.count || 0,
      reunioes_hoje: reunioes.count || 0,
      optouts_hoje: optouts.count || 0,
      tokens_hoje: tk,
    },
  })
})

// ── Conversa ao vivo de um lead ──────────────────────────────
motorIaRouter.get('/leads/:leadId/conversa', async (req: any, res) => {
  const { data: lead } = await supabase.from('agente_leads').select('*').eq('id', req.params.leadId).single()
  if (!lead) return res.status(404).json({ success: false, error: 'Lead não encontrado' })
  const { data: msgs } = await supabase.from('whatsapp_messages')
    .select('*').eq('agente_id', lead.agente_id).eq('numero', lead.telefone_normalizado)
    .order('created_at', { ascending: true }).limit(100)
  res.json({ success: true, data: { lead, mensagens: msgs || [] } })
})

// ── Mente do Agente: eventos (timeline + pensamentos) ────────
motorIaRouter.get('/agentes/:id/eventos', async (req: any, res) => {
  const id = Number(req.params.id)
  const { lead_id, tipo, limit = 300 } = req.query
  let q = supabase.from('agente_eventos').select('*')
    .eq('agente_id', id).order('created_at', { ascending: false })
    .limit(Math.min(Number(limit), 500))
  if (lead_id) q = q.eq('agente_lead_id', Number(lead_id))
  if (tipo) q = q.eq('tipo', tipo)
  const { data, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data: (data || []).reverse() })
})

// Painel de decisão de um lead: estado, custo, últimos eventos
motorIaRouter.get('/leads/:leadId/decisao', async (req: any, res) => {
  const leadId = Number(req.params.leadId)
  const { data: lead } = await supabase.from('agente_leads').select('*').eq('id', leadId).single()
  if (!lead) return res.status(404).json({ success: false, error: 'Lead não encontrado' })
  const [{ data: eventos }, { data: rascunho }] = await Promise.all([
    supabase.from('agente_eventos').select('*').eq('agente_lead_id', leadId).order('created_at', { ascending: false }).limit(50),
    supabase.from('agente_rascunhos').select('*').eq('agente_lead_id', leadId).eq('status', 'pendente').limit(1).maybeSingle(),
  ])
  const tokens = (eventos || []).reduce((a, e) => a + (e.tokens_in || 0) + (e.tokens_out || 0), 0)
  const ultimaClass = (eventos || []).find(e => e.tipo === 'classificacao')
  res.json({
    success: true,
    data: { lead, eventos: eventos || [], rascunhoPendente: rascunho, tokens_total: tokens, ultima_intencao: ultimaClass?.payload || null },
  })
})

// ── Simulador (spec Fase 2): gera N aberturas SEM persistir
//    nem enviar — mostra similaridade entre elas + custo ──────
motorIaRouter.post('/simulador/aberturas', async (req: any, res) => {
  const agenteId = Number(req.body?.agente_id)
  const leadIds: number[] = (req.body?.lead_ids || []).map(Number).filter(Number.isFinite).slice(0, 10)
  if (!agenteId || leadIds.length === 0) {
    return res.status(400).json({ success: false, error: 'agente_id e lead_ids (máx 10) são obrigatórios' })
  }
  const [{ data: agente }, { data: leads }] = await Promise.all([
    supabase.from('agentes_ia').select('*').eq('id', agenteId).single(),
    supabase.from('agente_leads').select('*').in('id', leadIds),
  ])
  if (!agente) return res.status(404).json({ success: false, error: 'Agente não encontrado' })

  const { jaccard } = await import('../agente/variacao.js')
  const resultados: any[] = []
  for (const lead of leads || []) {
    const r = await criarRascunho({ agente, lead, tipo: 'abertura', simular: true })
    resultados.push({
      lead_id: lead.id,
      lead_nome: lead.razao_social || lead.nome_fantasia || lead.telefone_normalizado,
      ok: r.ok, erro: r.erro,
      mensagem: r.mensagem || null,
      variacao: r.variacao || null,
      tokens: r.tokens || 0,
    })
  }
  // Matriz de similaridade entre as aberturas geradas
  const msgs = resultados.filter(r => r.mensagem).map(r => ({ lead_id: r.lead_id, mensagem: r.mensagem }))
  const pares: any[] = []
  for (let i = 0; i < msgs.length; i++) {
    for (let j = i + 1; j < msgs.length; j++) {
      pares.push({ a: msgs[i].lead_id, b: msgs[j].lead_id, similaridade: Number(jaccard(msgs[i].mensagem, msgs[j].mensagem).toFixed(3)) })
    }
  }
  const simMax = pares.length ? Math.max(...pares.map(p => p.similaridade)) : 0
  res.json({
    success: true,
    data: {
      resultados, pares,
      similaridade_max: simMax,
      limiar: agente.limiar_similaridade ?? 0.6,
      abaixo_do_limiar: simMax <= (agente.limiar_similaridade ?? 0.6),
      tokens_total: resultados.reduce((a, r) => a + (r.tokens || 0), 0),
    },
  })
})

// ── Conformidade (mínima, somente leitura) — opt-outs com
//    gatilho, data e canal de origem ─────────────────────────
motorIaRouter.get('/conformidade/optouts', async (req: any, res) => {
  const { data, error } = await supabase.from('optouts_globais')
    .select('id, telefone_normalizado, cnpj_basico, email, canal, origem, mensagem_gatilho, agente_id, created_at')
    .order('created_at', { ascending: false }).limit(500)
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data })
})

// ── Segmentos distintos da base RF (multi-select do agente) ──
motorIaRouter.get('/segmentos', async (_req, res) => {
  const { data, error } = await supabase.rpc('motor_segmentos_distintos')
  if (!error && data) return res.json({ success: true, data })
  // fallback sem RPC: distinct simples
  const r = await supabase.from('leads_rf').select('segmento').not('segmento', 'is', null).limit(5000)
  const counts = new Map<string, number>()
  for (const row of r.data || []) counts.set(row.segmento, (counts.get(row.segmento) || 0) + 1)
  res.json({ success: true, data: [...counts.entries()].map(([segmento, n]) => ({ segmento, n })).sort((a, b) => b.n - a.n) })
})

// ── Telefones dos vendedores do CRM (p/ numeros_permitidos) ──
motorIaRouter.get('/numeros-crm', async (_req, res) => {
  const { data, error } = await supabase.from('vendedores')
    .select('id, nome, telefone, cargo').not('telefone', 'is', null)
  if (error) return res.status(400).json({ success: false, error: error.message })
  const lista = (data || []).map((v: any) => ({
    id: v.id, nome: v.nome, cargo: v.cargo,
    telefone_original: v.telefone,
    telefone_normalizado: formatBrazilianPhone(v.telefone || ''),
  })).filter((v: any) => v.telefone_normalizado && v.telefone_normalizado.length >= 12)
  res.json({ success: true, data: lista })
})

// ── Validador de números: formato + se já existe em lead ─────
motorIaRouter.post('/validar-numeros', async (req: any, res) => {
  const numeros: string[] = (req.body?.numeros || []).slice(0, 50)
  const out: {
    original: string; normalizado: string; formato_valido: boolean
    conflito_lead?: boolean; lead_nome?: string | null; conflito_base_rf?: boolean
  }[] = numeros.map(raw => {
    const digits = String(raw).replace(/\D/g, '')
    const norm = formatBrazilianPhone(digits)
    return {
      original: raw,
      normalizado: norm,
      formato_valido: !!norm && norm.length >= 12 && norm.length <= 13,
    }
  })
  // verifica se algum já existe como lead na fila ou na base RF
  const candidatos = out.filter(o => o.formato_valido).map(o => o.normalizado)
  if (candidatos.length) {
    const { data: emLeads } = await supabase.from('agente_leads')
      .select('telefone_normalizado, razao_social').in('telefone_normalizado', candidatos)
    const achados = new Map((emLeads || []).map((l: any) => [l.telefone_normalizado, l.razao_social]))
    for (const o of out) {
      if (achados.has(o.normalizado)) {
        o.conflito_lead = true
        o.lead_nome = achados.get(o.normalizado)
      }
    }
    // base RF: compara pelos últimos 11 dígitos (DDD+numero)
    const { data: rf } = await supabase.from('leads_rf')
      .select('telefone, razao_social')
      .in('telefone', candidatos.map(c => c.slice(-11)))
      .limit(20)
    const rfAchados = new Set((rf || []).map((l: any) => String(l.telefone || '').replace(/\D/g, '')))
    for (const o of out) {
      if (!o.conflito_lead && rfAchados.has(o.normalizado.slice(-11))) {
        o.conflito_base_rf = true
      }
    }
  }
  res.json({ success: true, data: out })
})

// ── Persona com IA: sugere/melhora o prompt de personalidade ─
motorIaRouter.post('/persona/sugerir', async (req: any, res) => {
  const { prompt_atual, objetivo, nome } = req.body || {}
  try {
    const { callGeminiJson } = await import('../gemini.js')
    const { json } = await callGeminiJson({
      system: `Você é um especialista em escrever a personalidade de agentes virtuais de WhatsApp do Grupo MF Paris (distribuidora de ingredientes e produtos Okey Lac para sorveterias, laticínios e padarias).
Regras invioláveis que a personalidade NUNCA pode violar:
- O agente se identifica como assistente virtual na primeira mensagem (nunca finge ser humano)
- Tom de WhatsApp: curto, natural, brasileiro — nunca e-mail formal
- Não promete preço/prazo/condição fora da base aprovada
Escreva em pt-BR, máx 4 frases, em 2ª pessoa ("você é..."). JSON: {"sugestao": "texto", "mudancas": "o que mudou e por quê, 1 frase"}`,
      prompt: prompt_atual
        ? `Melhore esta personalidade mantendo a essência:\n"${prompt_atual}"\nObjetivo do agente: ${objetivo || 'agendar_reuniao'}`
        : `Crie uma personalidade para um agente chamado ${nome || 'Luna'}, objetivo: ${objetivo || 'agendar_reuniao'}`,
      temperature: 0.8,
    })
    res.json({ success: true, sugestao: json?.sugestao || null, mudancas: json?.mudancas || null })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message })
  }
})


// ─── Recorrência de compra — motor de recompra ───────────────
// GET /recompras — clientes com 1+ vendas confirmadas, ciclo e contagem regressiva
motorIaRouter.get('/recompras', async (_req, res) => {
  try {
    const recompras = await calcularRecompras()
    res.json({ success: true, recompras })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message })
  }
})

function normalizarTelefoneRecompra(raw?: string | null): string | null {
  let d = String(raw || '').replace(/\D/g, '')
  if (!d) return null
  if (d.startsWith('0') && !d.startsWith('00')) d = d.slice(1)

  let local = d
  if (d.startsWith('55')) {
    if (d.length < 12 || d.length > 13) return null
    local = d.slice(2)
  }
  if (![10, 11].includes(local.length)) return null
  const ddd = Number(local.slice(0, 2))
  const numero = local.slice(2)
  if (ddd < 11 || ddd > 99 || ![8, 9].includes(numero.length)) return null
  return `55${local}`
}

function telefoneValidoDoCliente(cliente: any): string | null {
  for (const raw of [cliente.whatsapp, cliente.contato_telefone]) {
    const tel = normalizarTelefoneRecompra(raw)
    if (tel) return tel
  }
  return null
}

// POST /recompra/contatar — transforma um cliente recorrente em lead do agente
// e gera APENAS rascunho para a fila de decisões (nunca envia direto).
motorIaRouter.post('/recompra/contatar', async (req: any, res) => {
  const clienteId = Number(req.body?.cliente_id)
  const agenteId = Number(req.body?.agente_id)
  if (!Number.isFinite(clienteId) || !Number.isFinite(agenteId)) {
    return res.status(400).json({ success: false, error: 'cliente_id e agente_id são obrigatórios' })
  }

  const [{ data: cliente, error: errC }, { data: agente, error: errA }] = await Promise.all([
    supabase.from('clientes')
      .select('id, whatsapp, contato_telefone, contato_nome, razao_social, nome_fantasia, endereco_cidade, endereco_estado')
      .eq('id', clienteId).maybeSingle(),
    supabase.from('agentes_ia').select('*').eq('id', agenteId).maybeSingle(),
  ])
  if (errC) return res.status(400).json({ success: false, error: errC.message })
  if (errA) return res.status(400).json({ success: false, error: errA.message })
  if (!cliente) return res.status(404).json({ success: false, error: 'Cliente não encontrado' })
  if (!agente) return res.status(404).json({ success: false, error: 'Agente não encontrado' })

  const telefone = telefoneValidoDoCliente(cliente)
  if (!telefone) {
    return res.status(400).json({ success: false, error: 'Cliente sem telefone válido: informe WhatsApp ou telefone com DDD e número' })
  }

  const agora = new Date().toISOString()
  const leadRow = {
    agente_id: agenteId,
    cliente_id: clienteId,
    telefone_normalizado: telefone,
    socio_nome: cliente.contato_nome || null,
    razao_social: cliente.razao_social || null,
    nome_fantasia: cliente.nome_fantasia || null,
    municipio: cliente.endereco_cidade || null,
    uf: cliente.endereco_estado || null,
    whatsapp_valido: true,
    status: 'validado',
    updated_at: agora,
  }

  const { data: lead, error: errLead } = await supabase.from('agente_leads')
    .upsert(leadRow, { onConflict: 'agente_id,telefone_normalizado' })
    .select('*').single()
  if (errLead || !lead) {
    return res.status(400).json({ success: false, error: errLead?.message || 'Falha ao criar lead de recompra' })
  }

  try {
    const r = await draftGeneratorCallback(agente as any, lead as any)
    const recs = await calcularRecompras([clienteId]).catch(() => [])
    await supabase.from('agente_leads').update({
      status: 'aprovacao_pendente',
      tentativas: Math.max(1, Number((lead as any).tentativas || 0)),
      recompra_ciclo_ref: recs[0]?.ultima_compra || (lead as any).recompra_ciclo_ref || null,
      ultimo_evento_em: agora,
      updated_at: new Date().toISOString(),
    }).eq('id', lead.id)

    return res.json({
      success: true,
      lead_id: lead.id,
      rascunho: { id: r.rascunhoId, mensagem: r.mensagem },
    })
  } catch (e: any) {
    return res.status(500).json({
      success: false,
      error: `Lead criado/atualizado, mas falhou ao gerar rascunho: ${e.message}`,
      lead_id: lead.id,
    })
  }
})
