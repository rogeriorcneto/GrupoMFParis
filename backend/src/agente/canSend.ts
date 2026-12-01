// ============================================================
// canSend — REGRA 1: ponto único de decisão de envio, por canal.
// Ordem inviolável das verificações:
//   0. kill switch (pausado)
//   0.5 modo teste → fora de numeros_permitidos = bloqueio
//   1. blacklist global (telefone OU cnpj_basico OU e-mail)
//   2. opt-out do lead (status)
//   3. janela de horário comercial (America/Sao_Paulo)
//   4. teto diário do canal (warm-up no WhatsApp)
//   5. intervalo mínimo entre envios
//   6. status do canal (sessão WA / stub não implementado)
// ============================================================

import type { AgenteIA, AgenteLead, CanalNome, CanSendResult } from './types.js'
import { estaNaBlacklist } from './optout.js'
import { logEvento } from './eventos.js'
import { channel } from './canais/index.js'

export const INTERVALO_MIN_MS = 45_000        // 45s mínimo entre envios
export const DELAY_MIN_MS = 45_000            // delay aleatório p/ humanizar
export const DELAY_MAX_MS = 180_000

const TZ = 'America/Sao_Paulo'

function agoraSP(): { hora: number; minuto: number; diaSemana: number } {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(new Date())
  const get = (t: string) => partes.find(p => p.type === t)?.value || ''
  const mapDia: Record<string, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, 'sáb': 6, sab: 6 }
  return {
    hora: Number(get('hour')) % 24,
    minuto: Number(get('minute')),
    diaSemana: mapDia[get('weekday').toLowerCase()] ?? new Date().getDay(),
  }
}

// Teto efetivo com warm-up do WhatsApp: começa em 10, sobe `incremento`/dia.
// Para canais com teto_por_canal definido, o teto do canal vence.
export function tetoEfetivo(agente: AgenteIA, canal: CanalNome = 'whatsapp', agora = new Date()): number {
  const tetoCanal = agente.teto_por_canal?.[canal]
  if (canal !== 'whatsapp') return tetoCanal ?? 0
  const base = tetoCanal ?? agente.limite_diario
  if (!agente.aquecimento_inicio_em) return base
  const inicio = new Date(agente.aquecimento_inicio_em)
  const dias = Math.max(0, Math.floor((agora.getTime() - inicio.getTime()) / 86_400_000))
  return Math.min(base, 10 + agente.aquecimento_incremento * dias)
}

function dentroDaJanela(agente: AgenteIA): { ok: boolean; agora: string } {
  const { hora, minuto, diaSemana } = agoraSP()
  const agora = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`
  if (!agente.dias_semana.includes(diaSemana)) return { ok: false, agora }
  return { ok: agora >= agente.horario_inicio && agora <= agente.horario_fim, agora }
}

async function enviosHoje(agenteId: number, canal: CanalNome): Promise<number> {
  const { supabase } = await import('../supabase.js')
  const inicioDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
  const { count } = await supabase
    .from('agente_rascunhos')
    .select('id', { count: 'exact', head: true })
    .eq('agente_id', agenteId)
    .eq('status', 'enviado')
    .eq('canal', canal)
    .gte('enviado_em', `${inicioDia}T00:00:00`)
  return count || 0
}

function mascarar(tel: string): string {
  return tel ? tel.slice(0, 4) + '***' : ''
}

export async function canSend(
  agente: AgenteIA,
  lead: AgenteLead,
  canal: CanalNome = 'whatsapp',
  opts?: { sessaoConectada?: boolean }
): Promise<CanSendResult> {
  const negar = async (motivo: string, detalhes?: Record<string, any>): Promise<CanSendResult> => {
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, tipo: 'canSend_bloqueio', payload: { canal, motivo, ...detalhes } })
    return { permitido: false, motivo, detalhes }
  }

  // 0. KILL SWITCH — pausa global do agente (bloqueia imediatamente)
  if (agente.pausado) {
    return negar('agente_pausado')
  }

  // 0.5 MODO TESTE — só envia para numeros_permitidos (AJUSTE 3)
  if (agente.modo_teste) {
    const permitido = (agente.numeros_permitidos || []).includes(lead.telefone_normalizado)
    if (!permitido) {
      return negar('modo_teste_numero_nao_permitido', { telefone: mascarar(lead.telefone_normalizado) })
    }
  }

  // 1. Blacklist global — telefone OU cnpj_basico OU e-mail (cross-canal)
  if (await estaNaBlacklist(lead.telefone_normalizado, lead.cnpj_basico, lead.email)) {
    return negar('blacklist_global', { telefone: mascarar(lead.telefone_normalizado) })
  }

  // 2. Opt-out do próprio lead
  if (lead.status === 'opt_out' || lead.status === 'descartado') {
    return negar('lead_opt_out', { status: lead.status })
  }

  // 3. Janela de horário comercial
  const janela = dentroDaJanela(agente)
  if (!janela.ok) {
    return negar('fora_da_janela', { agora_sp: janela.agora, inicio: agente.horario_inicio, fim: agente.horario_fim })
  }

  // 4. Teto diário do canal (com warm-up no WhatsApp)
  const enviados = await enviosHoje(agente.id, canal)
  const teto = tetoEfetivo(agente, canal)
  if (enviados >= teto) {
    return negar('teto_diario', { canal, enviados, teto, limite_final: canal === 'whatsapp' ? agente.limite_diario : teto })
  }

  // 5. Intervalo mínimo desde último envio
  if (agente.ultimo_envio_em) {
    const desde = Date.now() - new Date(agente.ultimo_envio_em).getTime()
    if (desde < INTERVALO_MIN_MS) {
      return negar('intervalo_minimo', { desde_ms: desde, minimo_ms: INTERVALO_MIN_MS })
    }
  }

  // 6. Status do canal
  const ch = channel(canal)
  if (!ch || !ch.implementado) {
    return negar('canal_indisponivel', { canal })
  }
  if (canal === 'whatsapp' && opts?.sessaoConectada === false) {
    return negar('sessao_desconectada')
  }

  return { permitido: true, motivo: null }
}

// Delay aleatório humanizado entre envios (usado pelo worker)
export function delayAleatorio(): number {
  return DELAY_MIN_MS + Math.floor(Math.random() * (DELAY_MAX_MS - DELAY_MIN_MS))
}
