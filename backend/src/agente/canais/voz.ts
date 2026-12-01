// Adaptador Voz — STUB (depende de aprovação e provedor na Fase 7).

import type { Channel, ChannelStatus, SendResult } from './channel.js'
import type { AgenteIA, AgenteLead, AgenteRascunho } from '../types.js'

export const vozChannel: Channel = {
  canal: 'voz',
  implementado: false,

  status(): ChannelStatus {
    return { conectado: false, identidade: undefined, saudavel: true }
  },

  async send(_agente: AgenteIA, _lead: AgenteLead, _rascunho: AgenteRascunho): Promise<SendResult> {
    return { ok: false, erro: 'Canal voz não implementado (Fase 7)' }
  },
}
