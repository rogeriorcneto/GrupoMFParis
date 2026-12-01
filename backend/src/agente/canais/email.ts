// Adaptador E-mail — STUB da Fase 2 (SMTP real chega na Fase 5).
// implementado=false: rascunhos desse canal ficam 'canal_indisponivel',
// nunca são aprováveis nem enviáveis (AJUSTE 2 do plano).

import type { Channel, ChannelStatus, SendResult } from './channel.js'
import type { AgenteIA, AgenteLead, AgenteRascunho } from '../types.js'

export const emailChannel: Channel = {
  canal: 'email',
  implementado: false,

  status(): ChannelStatus {
    return { conectado: false, identidade: undefined, saudavel: true }
  },

  async send(_agente: AgenteIA, _lead: AgenteLead, _rascunho: AgenteRascunho): Promise<SendResult> {
    return { ok: false, erro: 'Canal e-mail não implementado (Fase 5)' }
  },
}
