// ============================================================
// send.ts — ÚNICO ponto de envio do Motor de IA (REGRA 1).
// Exige: rascunho aprovado/editado + canSend permitido.
// Roteia pelo adaptador do canal — nenhum outro módulo toca
// socket/SMTP/telefonia.
// ============================================================

import { canSend } from './canSend.js'
import { getAgenteStatus } from './sessions.js'
import { channel } from './canais/index.js'
import { logEvento } from './eventos.js'
import type { AgenteIA, AgenteLead, CanalNome, CanSendResult } from './types.js'
import { log } from '../logger.js'

async function persistirSaida(agente: AgenteIA, lead: AgenteLead, mensagem: string) {
  const { supabase } = await import('../supabase.js')
  await supabase.from('whatsapp_messages').insert({
    numero: lead.telefone_normalizado,
    vendedor_id: null,
    agente_id: agente.id,
    direcao: 'out',
    mensagem,
    tipo: 'text',
  })
  await supabase.from('agentes_ia').update({ ultimo_envio_em: new Date().toISOString() }).eq('id', agente.id)
}

/**
 * Envia um rascunho APROVADO. Caminho feliz completo:
 *   rascunho (aprovado|editado) → canSend → adaptador.send → persist.
 * Retorna o resultado sem lançar para o chamador poder reportar na API.
 */
export async function enviarRascunho(rascunhoId: number): Promise<{
  ok: boolean; erro?: string; canSend?: CanSendResult
}> {
  const { supabase } = await import('../supabase.js')

  const { data: rasc } = await supabase
    .from('agente_rascunhos').select('*').eq('id', rascunhoId).single()
  if (!rasc) return { ok: false, erro: 'Rascunho não encontrado' }
  if (rasc.status === 'canal_indisponivel') {
    return { ok: false, erro: 'Canal não implementado — rascunho não é enviável' }
  }
  if (!['aprovado', 'editado'].includes(rasc.status)) {
    return { ok: false, erro: `Rascunho não aprovado (status: ${rasc.status})` }
  }

  const canal: CanalNome = rasc.canal || 'whatsapp'
  const ch = channel(canal)
  if (!ch || !ch.implementado) {
    return { ok: false, erro: `Canal ${canal} não implementado` }
  }

  const [{ data: agente }, { data: lead }] = await Promise.all([
    supabase.from('agentes_ia').select('*').eq('id', rasc.agente_id).single(),
    supabase.from('agente_leads').select('*').eq('id', rasc.agente_lead_id).single(),
  ])
  if (!agente || !lead) return { ok: false, erro: 'Agente ou lead não encontrado' }

  const gate = await canSend(agente as AgenteIA, lead as AgenteLead, canal, {
    sessaoConectada: canal === 'whatsapp' ? getAgenteStatus(agente.id).conectado : undefined,
  })
  if (!gate.permitido) {
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_bloqueado', payload: { canal, motivo: gate.motivo } })
    return { ok: false, erro: gate.motivo || 'Bloqueado', canSend: gate }
  }

  const res = await ch.send(agente as AgenteIA, lead as AgenteLead, rasc)
  if (!res.ok) {
    log.error({ e: res.erro }, `Falha envio agente ${agente.id} → lead ${lead.id} (${canal})`)
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_erro', payload: { canal, erro: res.erro } })
    return { ok: false, erro: res.erro || 'Falha ao enviar mensagem' }
  }

  const texto = rasc.status === 'editado' && rasc.mensagem_editada ? rasc.mensagem_editada : rasc.mensagem
  const agora = new Date().toISOString()
  await supabase.from('agente_rascunhos')
    .update({ status: 'enviado', enviado_em: agora }).eq('id', rasc.id)
  await supabase.from('agente_leads')
    .update({ status: 'contatado', ultimo_evento_em: agora, updated_at: agora }).eq('id', lead.id)
  await persistirSaida(agente, lead as AgenteLead, texto)
  await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_ok', payload: { canal, tipo: rasc.tipo } })

  return { ok: true, canSend: gate }
}
