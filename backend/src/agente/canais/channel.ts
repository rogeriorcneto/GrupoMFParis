// ============================================================
// Channel — interface única de saída por canal (REGRA 1 multicanal).
// Nada fora de um adaptador toca socket/SMTP/telefonia.
// ============================================================

import type { AgenteIA, AgenteLead, AgenteRascunho } from '../types.js'

export type Canal = 'whatsapp' | 'email' | 'voz'

export interface ChannelStatus {
  conectado: boolean
  identidade?: string      // número WA, remetente email, etc
  saudavel: boolean
}

export interface SendResult { ok: boolean; erro?: string }

export interface Channel {
  readonly canal: Canal
  /** true se o adaptador realmente envia (stubs retornam false → rascunho fica 'canal_indisponivel') */
  readonly implementado: boolean
  status(agente: AgenteIA): ChannelStatus
  /** Envio real. Só chamado depois de canSend + rascunho aprovado. */
  send(agente: AgenteIA, lead: AgenteLead, rascunho: AgenteRascunho): Promise<SendResult>
}
