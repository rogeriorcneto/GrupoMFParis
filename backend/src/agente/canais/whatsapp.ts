// Adaptador WhatsApp — embrulha a sessão dedicada do agente.
// É o ÚNICO canal implementado na Fase 2.

import type { Channel, ChannelStatus, SendResult } from './channel.js'
import { _getAgenteSock, getAgenteStatus } from '../sessions.js'
import type { AgenteIA, AgenteLead, AgenteRascunho } from '../types.js'

function jid(numero: string): string {
  return `${numero}@s.whatsapp.net`
}

export const whatsappChannel: Channel = {
  canal: 'whatsapp',
  implementado: true,

  status(agente: AgenteIA): ChannelStatus {
    const s = getAgenteStatus(agente.id)
    return { conectado: s.conectado, identidade: (s as any).numero, saudavel: s.conectado }
  },

  async send(agente: AgenteIA, lead: AgenteLead, rascunho: AgenteRascunho): Promise<SendResult> {
    const sock = _getAgenteSock(agente.id)
    if (!sock) return { ok: false, erro: 'Sessão do agente desconectada' }
    const texto = rascunho.status === 'editado' && rascunho.mensagem_editada
      ? rascunho.mensagem_editada : rascunho.mensagem
    try {
      const to = jid(lead.telefone_normalizado)
      await sock.sendPresenceUpdate('composing', to).catch(() => {})
      await new Promise(r => setTimeout(r, 1200 + Math.random() * 2000))
      await sock.sendMessage(to, { text: texto })
      await sock.sendPresenceUpdate('paused', to).catch(() => {})
      return { ok: true }
    } catch (e: any) {
      return { ok: false, erro: String(e?.message || e) }
    }
  },
}
