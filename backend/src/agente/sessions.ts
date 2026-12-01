// ============================================================
// Sessões WhatsApp dos agentes — REGRA 7 (isolamento total)
// Prefixo 'agente_<id>' no whatsapp_session — nunca 'user_*'.
// O socket NÃO é exportado diretamente: envios só via send.ts
// (que exige canSend). Este módulo expõe status, QR e onWhatsApp.
// ============================================================

import makeWASocket, {
  DisconnectReason,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
} from 'baileys'
import { Boom } from '@hapi/boom'
import pino from 'pino'
import * as QRCode from 'qrcode'
import { log } from '../logger.js'
import { useSupabaseAuthState } from '../whatsapp-session-store.js'
import { formatBrazilianPhone, resolveWhatsAppJid } from '../whatsapp-multi.js'
import { processInbound } from './inbound.js'

type WASock = ReturnType<typeof makeWASocket>

export interface AgenteSession {
  sock: WASock | null
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  qrDataUrl: string | null
  connectedNumber: string | null
  agenteId: number
  reconnectAttempts: number
  rawMessages: Map<string, any>
}

const sessions = new Map<number, AgenteSession>()
const reconnectTimers = new Map<number, ReturnType<typeof setTimeout>>()
const MAX_RECONNECT = 5
const baileysLogger = pino({ level: 'warn' })

// Acesso interno ao socket — SOMENTE send.ts deve usar esta função
export function _getAgenteSock(agenteId: number): WASock | null {
  const s = sessions.get(agenteId)
  return s && s.status === 'connected' ? s.sock : null
}

export function getAgenteStatus(agenteId: number) {
  const s = sessions.get(agenteId)
  return {
    conectado: s?.status === 'connected',
    status: s?.status || 'disconnected',
    numero: s?.connectedNumber || null,
  }
}

export function getAgenteQR(agenteId: number): string | null {
  return sessions.get(agenteId)?.qrDataUrl || null
}

export async function connectAgenteSession(agenteId: number, opts?: { fresh?: boolean }): Promise<AgenteSession> {
  const existing = sessions.get(agenteId)
  if (existing && ['connected', 'connecting', 'qr'].includes(existing.status)) return existing

  const session: AgenteSession = existing || {
    sock: null, status: 'connecting', qrDataUrl: null,
    connectedNumber: null, agenteId, reconnectAttempts: 0,
    rawMessages: new Map(),
  }
  session.status = 'connecting'
  sessions.set(agenteId, session)

  const { state, saveCreds, clearSession } = await useSupabaseAuthState(`agente_${agenteId}`, opts)
  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    version,
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, baileysLogger) },
    logger: baileysLogger,
    browser: ['MF Paris IA', 'Chrome', '127.0.0.1'],
    generateHighQualityLinkPreview: false,
    markOnlineOnConnect: false,
    connectTimeoutMs: 30_000,
    retryRequestDelayMs: 250,
    syncFullHistory: false,
    getMessage: async (key) => {
      const id = key?.id
      return id && session.rawMessages.has(id) ? session.rawMessages.get(id)?.message : undefined
    },
  })
  session.sock = sock

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update
    if (sessions.get(agenteId) !== session || session.sock !== sock) return

    if (qr) {
      session.status = 'qr'
      session.qrDataUrl = await QRCode.toDataURL(qr, { width: 300, margin: 2 })
      log.info(`📷 QR do agente ${agenteId} gerado`)
    }

    if (connection === 'close') {
      session.qrDataUrl = null
      const reason = (lastDisconnect?.error as Boom)?.output?.statusCode
      if (reason === DisconnectReason.loggedOut) {
        await clearSession().catch(() => {})
        session.status = 'disconnected'
        session.connectedNumber = null
        try { session.sock?.end(undefined) } catch { /* ignore */ }
        session.sock = null
        sessions.delete(agenteId)
        log.warn(`🚪 Agente ${agenteId} deslogado — novo QR necessário`)
      } else if (session.reconnectAttempts < MAX_RECONNECT) {
        session.reconnectAttempts++
        session.status = 'disconnected'
        session.sock = null
        if (!reconnectTimers.has(agenteId)) {
          const delay = Math.min(2000 * session.reconnectAttempts, 10_000)
          reconnectTimers.set(agenteId, setTimeout(() => {
            reconnectTimers.delete(agenteId)
            connectAgenteSession(agenteId).catch(err => log.error({ err }, `Reconexão agente ${agenteId}`))
          }, delay))
        }
      } else {
        session.status = 'disconnected'
        session.connectedNumber = null
        try { session.sock?.end(undefined) } catch { /* ignore */ }
        session.sock = null
        sessions.delete(agenteId)
      }
    }

    if (connection === 'open') {
      session.status = 'connected'
      session.qrDataUrl = null
      session.reconnectAttempts = 0
      session.connectedNumber = sock.user?.id?.split(':')[0]?.split('@')[0] || null
      await saveCreds().catch(() => {})
      log.info(`✅ Agente IA ${agenteId} conectado — ${session.connectedNumber}`)
    }
  })

  sock.ev.on('messages.upsert', async ({ messages: msgs, type }) => {
    if (sessions.get(agenteId) !== session || session.sock !== sock) return
    for (const m of msgs) {
      if (m.key?.id) session.rawMessages.set(m.key.id, m)
      if (session.rawMessages.size > 500) {
        const first = session.rawMessages.keys().next().value
        if (first) session.rawMessages.delete(first)
      }
    }
    if (type !== 'notify') return
    await processInbound(agenteId, msgs).catch(err => log.error({ err }, `inbound agente ${agenteId}`))
  })

  return session
}

export async function disconnectAgenteSession(agenteId: number): Promise<void> {
  const s = sessions.get(agenteId)
  if (s?.sock) { try { await s.sock.logout() } catch { /* ignore */ } try { s.sock.end(undefined) } catch { /* ignore */ } }
  const { clearSession } = await useSupabaseAuthState(`agente_${agenteId}`)
  await clearSession().catch(() => {})
  sessions.delete(agenteId)
}

// Verifica se número existe no WhatsApp — NÃO envia nada (enriquecer_base)
export async function checkNumberAgente(agenteId: number, rawNumber: string): Promise<{ exists: boolean; jid?: string; number?: string }> {
  const sock = _getAgenteSock(agenteId)
  if (!sock) return { exists: false }
  const r = await resolveWhatsAppJid(sock, formatBrazilianPhone(rawNumber))
  return r ? { exists: true, jid: r.jid, number: r.number } : { exists: false }
}

// Restaura sessões de agentes ativos (boot do backend)
export async function restoreAgenteSessions(): Promise<number[]> {
  const { supabase } = await import('../supabase.js')
  const { data } = await supabase.from('agentes_ia').select('id').eq('ativo', true)
  const restaurados: number[] = []
  for (const a of data || []) {
    try { await connectAgenteSession(a.id); restaurados.push(a.id) }
    catch (e) { log.error({ e }, `Falha ao restaurar agente ${a.id}`) }
  }
  return restaurados
}
