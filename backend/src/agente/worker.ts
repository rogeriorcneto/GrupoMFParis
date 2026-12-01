// ============================================================
// worker.ts — loop do agente. Em co-piloto, PRODUZ rascunhos;
// nunca envia (envio só via send.ts após aprovação humana).
// Claim via RPC FOR UPDATE SKIP LOCKED (regra 6 — idempotência).
// ============================================================

import { log } from '../logger.js'
import { logEvento } from './eventos.js'
import { checkNumberAgente, getAgenteStatus } from './sessions.js'
import type { AgenteIA, AgenteLead } from './types.js'

// Gerador de rascunho injetado pelo pipeline (PR3)
type DraftGenerator = (agente: AgenteIA, lead: AgenteLead) => Promise<void>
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

async function tick(agenteId: number) {
  const { supabase } = await import('../supabase.js')
  const { data: agente } = await supabase.from('agentes_ia').select('*').eq('id', agenteId).single()
  if (!agente || !agente.ativo) { stopWorker(agenteId); return }
  if (!getAgenteStatus(agenteId).conectado) return // sem sessão, nada a fazer

  const n = agente.objetivo === 'enriquecer_base'
    ? await processarEnriquecimento(agente as AgenteIA)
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
