// Registro de canais — único lugar que mapeia canal → adaptador.

import type { Canal, Channel } from './channel.js'
import { whatsappChannel } from './whatsapp.js'
import { emailChannel } from './email.js'
import { vozChannel } from './voz.js'

const CANAIS: Record<Canal, Channel> = {
  whatsapp: whatsappChannel,
  email: emailChannel,
  voz: vozChannel,
}

export function channel(canal: string): Channel | undefined {
  return CANAIS[canal as Canal]
}

export const CANAIS_VALIDOS: Canal[] = ['whatsapp', 'email', 'voz']

export type { Canal, Channel }
export * from './channel.js'
