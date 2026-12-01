// ============================================================
// inbound.ts — processa mensagens recebidas pelo agente.
// Ordem inviolável: persistir → opt-out determinístico →
// debounce 12s → handler (pipeline ou fila de aprovação).
// ============================================================

import { detectarOptOut, registrarOptOutGlobal } from './optout.js'
import { logEvento } from './eventos.js'
import { log } from '../logger.js'

const DEBOUNCE_MS = 12_000

type ReplyHandler = (ctx: {
  agenteId: number
  leadId: number
  telefone: string
  textoAgrupado: string
}) => Promise<void>

// Handler registrado pelo pipeline (PR3). Default: só marca 'respondeu'.
let replyHandler: ReplyHandler = async ({ agenteId, leadId, textoAgrupado }) => {
  await logEvento({ agente_id: agenteId, agente_lead_id: leadId, tipo: 'resposta_sem_handler', payload: { chars: textoAgrupado.length } })
}

export function setReplyHandler(fn: ReplyHandler) { replyHandler = fn }

// Debounce por (agente, telefone): burst de N msgs → 1 processamento
const buffers = new Map<string, { textos: string[]; leadId: number; timer: ReturnType<typeof setTimeout> | null }>()

function debounce(agenteId: number, leadId: number, telefone: string, texto: string) {
  const key = `${agenteId}:${telefone}`
  const buf = buffers.get(key) || { textos: [] as string[], leadId, timer: null }
  buf.textos.push(texto)
  if (buf.timer) clearTimeout(buf.timer)
  buf.timer = setTimeout(() => {
    buffers.delete(key)
    replyHandler({ agenteId, leadId, telefone, textoAgrupado: buf.textos.join('\n') })
      .catch(err => log.error({ err }, `reply handler agente ${agenteId}`))
  }, DEBOUNCE_MS)
  buffers.set(key, buf)
}

function extrairTexto(msg: any): string | null {
  const m = msg?.message
  if (!m) return null
  return m.conversation
    || m.extendedTextMessage?.text
    || m.ephemeralMessage?.message?.conversation
    || m.ephemeralMessage?.message?.extendedTextMessage?.text
    || null
}

export async function processInbound(agenteId: number, msgs: any[]): Promise<void> {
  const { supabase } = await import('../supabase.js')

  for (const msg of msgs) {
    const remoteJid = msg?.key?.remoteJid || ''
    if (msg?.key?.fromMe) continue
    if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@g.us')) continue
    if (!remoteJid.endsWith('@s.whatsapp.net')) continue

    const telefone = remoteJid.split('@')[0]
    const texto = extrairTexto(msg)
    if (!telefone || !texto) continue

    // 1. Persistir inbound
    const { data: lead } = await supabase
      .from('agente_leads').select('*')
      .eq('agente_id', agenteId).eq('telefone_normalizado', telefone).single()

    await supabase.from('whatsapp_messages').insert({
      numero: telefone, vendedor_id: null, agente_id: agenteId,
      cliente_id: null, direcao: 'in', mensagem: texto, tipo: 'text',
    })

    // 2. OPT-OUT determinístico — ANTES de qualquer LLM (regra 2)
    const { optOut, gatilho } = detectarOptOut(texto)
    if (optOut) {
      const agora = new Date().toISOString()
      // 2a. confirmação curta ANTES de blacklar (senão canSend barra ela mesma)
      if (lead) {
        const { data: conf } = await supabase.from('agente_rascunhos').upsert({
          agente_id: agenteId, agente_lead_id: lead.id,
          tipo: 'resposta', passo: 999,
          mensagem: 'Entendido! Você foi removido(a) da nossa lista e não receberá mais contato. Obrigado.',
          status: 'aprovado', aprovado_em: agora,
        }, { onConflict: 'agente_id,agente_lead_id,tipo,passo' }).select('id').single()
        if (conf?.id) {
          const { enviarRascunho } = await import('./send.js')
          await enviarRascunho(conf.id).catch(() => {})
        }
      }
      // 2b. blacklist global + cancela cadência — nunca mais contata
      await registrarOptOutGlobal({
        telefone, cnpj_basico: lead?.cnpj_basico, origem: 'opt_out',
        mensagem_gatilho: gatilho, agente_id: agenteId,
      })
      if (lead) {
        await supabase.from('agente_leads')
          .update({ status: 'opt_out', proximo_toque_em: null, ultimo_evento_em: agora, updated_at: agora })
          .eq('id', lead.id)
        await supabase.from('agente_rascunhos')
          .update({ status: 'rejeitado', motivo_rejeicao: 'opt_out' })
          .eq('agente_lead_id', lead.id).eq('status', 'pendente')
      }
      await logEvento({ agente_id: agenteId, agente_lead_id: lead?.id, tipo: 'opt_out', payload: { gatilho } })
      continue // nunca processa como resposta normal
    }

    // 3. Sem lead na fila (mensagem espontânea) → só audita
    if (!lead) {
      await logEvento({ agente_id: agenteId, tipo: 'inbound_sem_lead', payload: { telefone: telefone.slice(0, 4) + '***' } })
      continue
    }

    // 4. Lead respondeu → marca + debounce
    if (['contatado', 'aprovacao_pendente', 'respondeu'].includes(lead.status)) {
      await supabase.from('agente_leads')
        .update({ status: 'respondeu', ultimo_evento_em: new Date().toISOString() })
        .eq('id', lead.id)
    }
    await logEvento({ agente_id: agenteId, agente_lead_id: lead.id, tipo: 'inbound', payload: { chars: texto.length } })
    debounce(agenteId, lead.id, telefone, texto)
  }
}
