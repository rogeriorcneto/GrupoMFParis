// ============================================================
// worker.ts — loop do agente. Em co-piloto, PRODUZ rascunhos;
// nunca envia (envio só via send.ts após aprovação humana).
// Claim via RPC FOR UPDATE SKIP LOCKED (regra 6 — idempotência).
// ============================================================

import { log } from '../logger.js'
import { logEvento } from './eventos.js'
import { checkNumberAgente, getAgenteStatus } from './sessions.js'
import { calcularRecompras, type RecompraCliente } from './recompra.js'
import type { AgenteIA, AgenteLead } from './types.js'

// Gerador de rascunho injetado pelo pipeline (PR3)
type DraftGenerator = (
  agente: AgenteIA,
  lead: AgenteLead,
  opcoes?: { tipo?: 'abertura' | 'followup'; passo?: number },
) => Promise<any>
let draftGenerator: DraftGenerator = async () => {}
export function setDraftGenerator(fn: DraftGenerator) { draftGenerator = fn }

const POLL_MS = 30_000
const BATCH_VALIDACAO = 30
const BATCH_RASCUNHO = 10
const ENRICH_DELAY_MS = 2_000      // throttle consulta onWhatsApp
const timers = new Map<number, ReturnType<typeof setInterval>>()

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function claimLeads(agenteId: number, status: string, limit: number): Promise<AgenteLead[]> {
  const { supabase } = await import('../supabase.js')
  const { data, error } = await supabase.rpc('claim_agente_leads', {
    p_agente_id: agenteId, p_status: status, p_limit: limit,
  })
  if (error) { log.error({ error }, `claim agente ${agenteId}`); return [] }
  return (data || []) as AgenteLead[]
}

// ── Enriquecimento: valida WhatsApp sem enviar nada ──────────
async function processarEnriquecimento(agente: AgenteIA): Promise<number> {
  const { supabase } = await import('../supabase.js')
  const leads = await claimLeads(agente.id, 'novo', BATCH_VALIDACAO)
  let processados = 0

  for (const lead of leads) {
    const r = await checkNumberAgente(agente.id, lead.telefone_normalizado)
    const agora = new Date().toISOString()
    await supabase.from('agente_leads').update({
      whatsapp_valido: r.exists,
      status: r.exists ? 'validado' : 'sem_whatsapp',
      claimed_em: null, updated_at: agora,
    }).eq('id', lead.id)
    if (lead.cnpj_basico) {
      await supabase.from('leads_rf')
        .update({ whatsapp_valido: r.exists, ultima_validacao_em: agora })
        .eq('cnpj_basico', lead.cnpj_basico)
    }
    processados++
    await sleep(ENRICH_DELAY_MS + Math.random() * 1500) // throttle humanizado
  }
  return processados
}

// ── Prospecção: valida + produz rascunho de abertura ─────────
async function processarProspeccao(agente: AgenteIA): Promise<number> {
  const { supabase } = await import('../supabase.js')

  // leads novos → valida WhatsApp primeiro
  const novos = await claimLeads(agente.id, 'novo', BATCH_VALIDACAO)
  for (const lead of novos) {
    const r = await checkNumberAgente(agente.id, lead.telefone_normalizado)
    await supabase.from('agente_leads').update({
      whatsapp_valido: r.exists,
      status: r.exists ? 'validado' : 'sem_whatsapp',
      claimed_em: null, updated_at: new Date().toISOString(),
    }).eq('id', lead.id)
    await sleep(ENRICH_DELAY_MS)
  }

  // leads validados → gera rascunho de abertura (modo co-piloto)
  const validados = await claimLeads(agente.id, 'validado', BATCH_RASCUNHO)
  for (const lead of validados) {
    try {
      await draftGenerator(agente, lead)   // cria agente_rascunhos pendente
      await supabase.from('agente_leads').update({
        status: 'aprovacao_pendente', claimed_em: null,
        updated_at: new Date().toISOString(),
      }).eq('id', lead.id)
    } catch (e) {
      log.error({ e }, `draft gen falhou lead ${lead.id}`)
      await supabase.from('agente_leads')
        .update({ claimed_em: null }).eq('id', lead.id) // devolve à fila
    }
  }
  return novos.length + validados.length
}

// ── Recompra: clientes recorrentes com janela proporcional ao ciclo ──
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

function telefoneRecompra(rec: RecompraCliente): string | null {
  // rec.whatsapp já pode conter fallback do contato_telefone no helper; testa os dois por segurança
  for (const raw of [rec.whatsapp, rec.contato_telefone]) {
    const tel = normalizarTelefoneRecompra(raw)
    if (tel) return tel
  }
  return null
}

async function upsertLeadRecompra(agente: AgenteIA, rec: RecompraCliente): Promise<AgenteLead | null> {
  const { supabase } = await import('../supabase.js')
  const telefone = telefoneRecompra(rec)
  if (!telefone) return null
  const { data, error } = await supabase.from('agente_leads').upsert({
    agente_id: agente.id,
    cliente_id: rec.cliente_id,
    telefone_normalizado: telefone,
    socio_nome: rec.contato_nome || null,
    razao_social: rec.razao_social || null,
    nome_fantasia: rec.nome_fantasia || null,
    municipio: rec.cidade || null,
    uf: rec.uf || null,
    whatsapp_valido: true,
    status: 'validado',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'agente_id,telefone_normalizado' }).select('*').single()
  if (error) {
    log.error({ error }, `upsert lead recompra cliente ${rec.cliente_id}`)
    return null
  }
  return data as AgenteLead
}

async function processarRetentativasRecompra(agente: AgenteIA, budget: number): Promise<number> {
  const { supabase } = await import('../supabase.js')
  const intervaloMs = Math.max(1, Number(agente.recompra_intervalo_dias ?? 4)) * 86400000
  const tentativasMax = Math.max(1, Number(agente.recompra_tentativas_max ?? 2))
  const { data: leads, error } = await supabase.from('agente_leads')
    .select('*')
    .eq('agente_id', agente.id)
    .eq('status', 'contatado')
    .not('cliente_id', 'is', null)
    .order('ultimo_evento_em', { ascending: true })
    .limit(100) // examina uma janela maior, mas só executa no máximo `budget` ações por tick
  if (error) {
    log.error({ error }, `retentativas recompra agente ${agente.id}`)
    return 0
  }

  let processados = 0
  for (const lead of (leads || []) as AgenteLead[]) {
    if (processados >= budget) break

    // Se já existe rascunho aguardando decisão/envio, não cria outra cobrança.
    const { data: abertos } = await supabase.from('agente_rascunhos')
      .select('id')
      .eq('agente_lead_id', lead.id)
      .in('status', ['pendente', 'aprovado', 'editado'])
      .limit(1)
    if ((abertos || []).length) continue

    const { data: ultimo } = await supabase.from('agente_rascunhos')
      .select('id, enviado_em')
      .eq('agente_lead_id', lead.id)
      .eq('status', 'enviado')
      .order('enviado_em', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (!ultimo?.enviado_em) continue
    if (Date.now() - new Date(ultimo.enviado_em).getTime() < intervaloMs) continue

    const tentativasAtuais = Math.max(1, Number(lead.tentativas || 0))
    if (tentativasAtuais >= tentativasMax) {
      const agora = new Date().toISOString()
      await supabase.from('agente_leads').update({
        status: 'humano', ultimo_evento_em: agora, updated_at: agora,
      }).eq('id', lead.id)
      const { data: cliente } = await supabase.from('clientes')
        .select('vendedor_id, razao_social, nome_fantasia')
        .eq('id', lead.cliente_id).maybeSingle()
      await logEvento({
        agente_id: agente.id,
        agente_lead_id: lead.id,
        tipo: 'recompra_sem_resposta',
        payload: {
          vendedor_id: cliente?.vendedor_id || null,
          cliente_id: lead.cliente_id,
          cliente: cliente?.nome_fantasia || cliente?.razao_social || lead.razao_social || lead.nome_fantasia,
          tentativas: tentativasAtuais,
          aviso: `Cliente sem resposta após ${tentativasAtuais} tentativa(s) de recompra; vendedor deve assumir o contato.`,
        },
      })
      processados++
      continue
    }

    const proximaTentativa = tentativasAtuais + 1
    try {
      await draftGenerator(agente, lead, { tipo: 'followup', passo: proximaTentativa })
      const agora = new Date().toISOString()
      await supabase.from('agente_leads').update({
        status: 'aprovacao_pendente',
        tentativas: proximaTentativa,
        ultimo_evento_em: agora,
        updated_at: agora,
      }).eq('id', lead.id)
      await logEvento({
        agente_id: agente.id,
        agente_lead_id: lead.id,
        tipo: 'recompra_retentativa_criada',
        payload: { tentativa: proximaTentativa, max: tentativasMax },
      })
      processados++
      await sleep(ENRICH_DELAY_MS + Math.random() * 1000)
    } catch (e) {
      log.error({ e }, `retentativa recompra falhou lead ${lead.id}`)
    }
  }
  return processados
}

async function processarNovasRecompras(agente: AgenteIA, budget: number): Promise<number> {
  const { supabase } = await import('../supabase.js')
  const recorrencias = await calcularRecompras()
  const fator = Number(agente.recompra_fator ?? 0.15)
  const elegiveis = recorrencias.filter(r => {
    if (!r.ciclo_medio_dias || r.confianca === 'insuficiente' || r.dias_para_proxima === null) return false
    const janela = Math.max(1, Math.round(r.ciclo_medio_dias * fator))
    return r.dias_para_proxima <= janela
  })
  if (!elegiveis.length) return 0

  const clienteIds = elegiveis.map(r => r.cliente_id)
  const { data: leadsExistentes, error } = await supabase.from('agente_leads')
    .select('id, cliente_id, recompra_ciclo_ref')
    .eq('agente_id', agente.id)
    .in('cliente_id', clienteIds)
  if (error) {
    log.error({ error }, `consulta leads recompra agente ${agente.id}`)
    return 0
  }
  const cicloRefPorCliente = new Map<number, string | null>()
  for (const l of leadsExistentes || []) {
    cicloRefPorCliente.set(Number((l as any).cliente_id), (l as any).recompra_ciclo_ref || null)
  }

  const pendentes = elegiveis.filter(r => cicloRefPorCliente.get(r.cliente_id) !== r.ultima_compra)
  let processados = 0
  for (const rec of pendentes.slice(0, budget)) {
    if (!telefoneRecompra(rec)) continue
    const lead = await upsertLeadRecompra(agente, rec)
    if (!lead) continue
    try {
      await draftGenerator(agente, lead) // rascunho pendente na fila do gerente; nunca envia direto
      const agora = new Date().toISOString()
      await supabase.from('agente_leads').update({
        status: 'aprovacao_pendente',
        recompra_ciclo_ref: rec.ultima_compra,
        tentativas: Math.max(1, Number(lead.tentativas || 0)),
        ultimo_evento_em: agora,
        updated_at: agora,
      }).eq('id', lead.id)
      await logEvento({
        agente_id: agente.id,
        agente_lead_id: lead.id,
        tipo: 'recompra_abordagem_criada',
        payload: {
          cliente_id: rec.cliente_id,
          ciclo_medio_dias: rec.ciclo_medio_dias,
          ultima_compra: rec.ultima_compra,
          proxima_prevista: rec.proxima_prevista,
          dias_para_proxima: rec.dias_para_proxima,
        },
      })
      processados++
      await sleep(ENRICH_DELAY_MS + Math.random() * 1000) // throttle humanizado, como prospecção
    } catch (e) {
      log.error({ e }, `draft recompra falhou cliente ${rec.cliente_id}`)
      // sem recompra_ciclo_ref: poderá tentar de novo no próximo tick
    }
  }
  return processados
}

export async function processarRecompra(agente: AgenteIA): Promise<number> {
  const budget = BATCH_RASCUNHO
  const retentativas = await processarRetentativasRecompra(agente, budget)
  const novas = retentativas < budget
    ? await processarNovasRecompras(agente, budget - retentativas)
    : 0
  return retentativas + novas
}

async function tick(agenteId: number) {
  const { supabase } = await import('../supabase.js')
  const { data: agente } = await supabase.from('agentes_ia').select('*').eq('id', agenteId).single()
  if (!agente || !agente.ativo) { stopWorker(agenteId); return }
  if (!getAgenteStatus(agenteId).conectado) return // sem sessão, nada a fazer

  const n = agente.objetivo === 'enriquecer_base'
    ? await processarEnriquecimento(agente as AgenteIA)
    : agente.objetivo === 'recompra'
      ? await processarRecompra(agente as AgenteIA)
      : await processarProspeccao(agente as AgenteIA)

  if (n > 0) {
    await logEvento({ agente_id: agenteId, tipo: 'worker_tick', payload: { processados: n } })
  }
}

export function startWorker(agenteId: number) {
  stopWorker(agenteId)
  timers.set(agenteId, setInterval(() => {
    tick(agenteId).catch(err => log.error({ err }, `tick agente ${agenteId}`))
  }, POLL_MS))
  log.info(`⚙️ Worker do agente ${agenteId} iniciado`)
}

export function stopWorker(agenteId: number) {
  const t = timers.get(agenteId)
  if (t) { clearInterval(t); timers.delete(agenteId) }
}

export function stopAllWorkers() {
  for (const [id] of timers) stopWorker(id)
}
