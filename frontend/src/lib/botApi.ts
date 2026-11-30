import { supabase } from './supabase'

const BOT_URL = (import.meta as any).env?.VITE_BOT_URL || 'http://localhost:3002'

/** Fetch with Supabase auth token attached */
const SESSION_TIMEOUT_MS = 15_000

/** Fetch with Supabase auth token attached */
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  // getSession pode pendurar no iOS quando tenta refresh contra auth indisponível —
  // timeout evita spinner infinito silencioso em todos os botões que chamam a API.
  const sessionP = supabase.auth.getSession()
  const timeoutP = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('AUTH_SESSION_TIMEOUT')), SESSION_TIMEOUT_MS)
  )
  const { data: { session } } = await Promise.race([sessionP, timeoutP])
  const token = session?.access_token
  if (!token) {
    throw new Error('Não autenticado')
  }
  const res = await fetch(url, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(60_000),
    headers: {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) {
    if (res.status === 401) throw new Error('AUTH_EXPIRED')
    if (res.status === 403) throw new Error('FORBIDDEN')
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `HTTP ${res.status}`)
  }
  return res
}

/** Send a WhatsApp message via backend */
export async function sendWhatsApp(number: string, text: string, clienteId?: number, vendedorNome?: string, vendedorId?: number): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number, text, clienteId, vendedorNome, vendedorId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão com o bot' }
  }
}

/** Fetch WhatsApp message history (isolado por vendedorId dono do card/sessão) */
export async function fetchWhatsAppMessages(params: { numero?: string; clienteId?: number; vendedorId?: number; limit?: number }): Promise<any[]> {
  try {
    const query = new URLSearchParams()
    if (params.clienteId) query.set('clienteId', String(params.clienteId))
    else if (params.numero) query.set('numero', params.numero)
    if (params.vendedorId) query.set('vendedorId', String(params.vendedorId))
    if (params.limit) query.set('limit', String(params.limit))
    const res = await authFetch(`${BOT_URL}/api/whatsapp/messages?${query.toString()}`)
    return await res.json()
  } catch {
    return []
  }
}

/** Fetch WhatsApp chat messages from in-memory Baileys cache (real-time + history) */
export async function fetchWhatsAppChatMessages(params: { jid?: string; numero?: string; clienteId?: number; limit?: number }): Promise<any[]> {
  try {
    const query = new URLSearchParams()
    if (params.jid) query.set('jid', params.jid)
    else if (params.numero) query.set('numero', params.numero)
    if (params.clienteId) query.set('clienteId', String(params.clienteId))
    if (params.limit) query.set('limit', String(params.limit))
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/chat-messages?${query.toString()}`)
    return await res.json()
  } catch {
    return []
  }
}

/** Fetch AI context data (WhatsApp msgs, calls, products, tasks) */
export interface AIContextData {
  whatsappMessages: { numero: string; mensagem: string; direcao: string; created_at: string }[]
  callRecordings: { id: number; cliente_id: number | null; numero_telefone: string; duracao_segundos: number; notas: string | null; tipo_chamada: string; transcricao: string | null; created_at: string }[]
  produtos: { nome: string; sku: string; categoria: string; preco: number; unidade: string; estoque: number | null; ativo: boolean; omie_codigo: string | null }[]
  tarefas: { titulo: string; descricao: string; prioridade: string; status: string; data_vencimento: string | null; created_at: string }[]
}

export async function fetchAIContextData(): Promise<AIContextData> {
  try {
    const res = await authFetch(`${BOT_URL}/api/ai/data`)
    return await res.json()
  } catch {
    return { whatsappMessages: [], callRecordings: [], produtos: [], tarefas: [] }
  }
}

/** Transcribe a call recording via Gemini AI */
export async function transcribeCallRecording(callId: number): Promise<{ success: boolean; transcription?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/ai/transcribe/${callId}`, { method: 'POST' })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export interface UserEmailStatusInfo {
  connected: boolean
  email?: string
  displayName?: string
  smtpHost?: string
  smtpPort?: number
  imapHost?: string
  imapPort?: number
  unreadCount: number
  outboxCount: number
  error?: string
}

export interface UserEmailSignature {
  enabled: boolean
  text: string
  fields: {
    nome?: string
    cargo?: string
    empresa?: string
    telefone?: string
    email?: string
    site?: string
    endereco?: string
  }
  image?: { filename: string; contentBase64: string; contentType?: string }
  updatedAt?: string
}

export interface UserMailItem {
  id: string
  uid?: number
  folder: 'inbox' | 'sent' | 'outbox'
  from: string
  fromEmail: string
  to: string
  cc?: string
  subject: string
  date: string
  snippet: string
  bodyText?: string
  bodyHtml?: string
  unread: boolean
  status?: 'queued' | 'sending' | 'failed' | 'draft' | 'sent'
  error?: string
  messageId?: string
  hasAttachments?: boolean
  attachments?: { filename: string; contentBase64: string; contentType?: string; part?: string; size?: number }[]
}

export async function inferUserEmailServers(email: string): Promise<{
  smtpHost: string; smtpPort: number; smtpSecure: boolean; imapHost: string; imapPort: number; imapSecure: boolean
}> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/infer-servers?email=${encodeURIComponent(email)}`)
    return await res.json()
  } catch {
    return { smtpHost: '', smtpPort: 465, smtpSecure: true, imapHost: '', imapPort: 993, imapSecure: true }
  }
}

export async function getUserEmailStatus(force = false): Promise<UserEmailStatusInfo> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/status${force ? '?force=1' : ''}`)
    return await res.json()
  } catch {
    return { connected: false, unreadCount: 0, outboxCount: 0 }
  }
}

export async function connectUserEmailAccount(payload: {
  email: string
  displayName?: string
  password: string
  smtpHost?: string
  smtpPort?: number
  smtpSecure?: boolean
  imapHost?: string
  imapPort?: number
  imapSecure?: boolean
}): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function disconnectUserEmailAccount(): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/disconnect`, { method: 'POST' })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function getUserEmailSignature(): Promise<{ success: boolean; signature?: UserEmailSignature | null; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/signature`)
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function saveUserEmailSignature(signature: UserEmailSignature): Promise<{ success: boolean; signature?: UserEmailSignature; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/signature`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(signature),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function fetchUserFolderEmails(params: {
  folder: 'inbox' | 'sent' | 'outbox'
  search?: string
  clienteEmail?: string
  limit?: number
}): Promise<{ success: boolean; items: UserMailItem[]; unreadCount?: number; error?: string }> {
  try {
    const q = new URLSearchParams({ folder: params.folder })
    if (params.search) q.set('search', params.search)
    if (params.clienteEmail) q.set('clienteEmail', params.clienteEmail)
    if (params.limit) q.set('limit', String(params.limit))
    const res = await authFetch(`${BOT_URL}/api/email/user/messages?${q.toString()}`)
    return await res.json()
  } catch (err: any) {
    return { success: false, items: [], error: err?.message || 'Erro de conexão' }
  }
}

export async function fetchUserEmailDetail(params: {
  id: string
  uid?: number
  folder: 'inbox' | 'sent' | 'outbox'
}): Promise<{ success: boolean; item?: UserMailItem; error?: string }> {
  try {
    const q = new URLSearchParams({ id: params.id, folder: params.folder })
    if (params.uid) q.set('uid', String(params.uid))
    const res = await authFetch(`${BOT_URL}/api/email/user/message-detail?${q.toString()}`)
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function saveUserEmailOutbox(payload: {
  id?: string
  to: string
  cc?: string
  subject: string
  body: string
  attachments?: { filename: string; contentBase64: string; contentType?: string }[]
}): Promise<{ success: boolean; item?: UserMailItem; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/outbox`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function deleteUserEmailOutbox(id: string): Promise<{ success: boolean }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/outbox/${encodeURIComponent(id)}`, { method: 'DELETE' })
    return await res.json()
  } catch {
    return { success: false }
  }
}

export async function sendUserPersonalEmailApi(payload: {
  outboxId?: string
  to: string
  cc?: string
  subject: string
  body: string
  inReplyTo?: string
  clienteId?: number
  attachments?: { filename: string; contentBase64: string; contentType?: string }[]
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/user/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Send an email via backend */
export async function sendEmailViaBot(to: string, subject: string, body: string, clienteId?: number, vendedorNome?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, body, clienteId, vendedorNome }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão com o bot' }
  }
}

export interface InboxEmailItem {
  id: string
  subject: string
  from: string
  to: string
  date: string
  snippet: string
  bodyText: string
  unread: boolean
}

/** Fetch inbox emails related to a client email */
export async function fetchEmailInbox(clienteEmail: string, limit = 30): Promise<{ success: boolean; data?: InboxEmailItem[]; error?: string }> {
  try {
    const query = new URLSearchParams({ clienteEmail, limit: String(limit) })
    const res = await authFetch(`${BOT_URL}/api/email/inbox?${query.toString()}`)
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão com inbox de email' }
  }
}

// ─── Per-User WhatsApp (cada vendedor conecta seu próprio WA) ───

export interface UserWAStatus {
  connected: boolean
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  number: string | null
  uptime: number
  vendedorId: number
}

/** Get the logged user's WhatsApp connection status */
export async function getUserWhatsAppStatus(): Promise<UserWAStatus> {
  const res = await authFetch(`${BOT_URL}/api/whatsapp/user/status`)
  return await res.json()
}

/** Get the logged user's WhatsApp QR code (if available) */
export async function getUserWhatsAppQR(): Promise<{ qr: string | null; status: string; number?: string }> {
  const res = await authFetch(`${BOT_URL}/api/whatsapp/user/qr`)
  return await res.json()
}

/** Connect the logged user's WhatsApp */
export async function connectUserWhatsApp(): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/connect`, { method: 'POST' })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao conectar' }
  }
}

/** Disconnect the logged user's WhatsApp */
export async function disconnectUserWhatsApp(): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/disconnect`, { method: 'POST' })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao desconectar' }
  }
}

/** Verifica se um número existe no WhatsApp */
export async function checkWhatsAppNumber(
  number: string
): Promise<{ exists: boolean; jid?: string; number?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/check-number`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number }),
    })
    return await res.json()
  } catch (err: any) {
    return { exists: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Validar todos os contatos do CRM no WhatsApp (em lote) */
export async function validateWhatsAppContacts(): Promise<{
  total: number; valid: number; invalid: number; errors: number;
  details: Array<{ clienteId: number; nome: string; number: string; valid: boolean; jid?: string }>
}> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/validate-contacts`, {
      method: 'POST',
    })
    return await res.json()
  } catch (err: any) {
    throw new Error(err?.message || 'Erro de conexão')
  }
}

/** Send a WhatsApp message via the logged user's own WhatsApp session */
export async function sendUserWhatsApp(
  number: string, text: string, clienteId?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number, text, clienteId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Fetch WhatsApp contacts from the logged user's session */
export interface WAContactItem {
  jid: string
  name: string
  number: string
  notify?: string
  lastMsgTimestamp?: number
  unreadCount?: number
}

export async function getUserWhatsAppContacts(): Promise<WAContactItem[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/contacts`)
    return await res.json()
  } catch {
    return []
  }
}

/** Send audio via the logged user's WhatsApp */
export async function sendUserWhatsAppAudio(
  number: string, audioBase64: string, mimetype?: string, clienteId?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/send-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number, audioBase64, mimetype, clienteId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Send image via the logged user's WhatsApp */
export async function sendUserWhatsAppImage(
  number: string, imageBase64: string, mimetype?: string, caption?: string, clienteId?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/send-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number, imageBase64, mimetype, caption, clienteId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Send document/file via the logged user's WhatsApp */
export async function sendUserWhatsAppDocument(
  number: string, fileBase64: string, fileName: string, mimetype?: string, caption?: string, clienteId?: number
): Promise<{ success: boolean; mediaUrl?: string; messageId?: string; fileName?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/send-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number, fileBase64, fileName, mimetype, caption, clienteId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Busca (e auto-provisiona via conta mestre se necessário) o canal Wavoip do vendedor logado */
export async function getUserWavoipToken(): Promise<string> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/wavoip-token`)
    const json = await res.json()
    return String(json?.token || '')
  } catch {
    return ''
  }
}

export async function getUserWavoipInfo(): Promise<{ token: string; masterConfigured: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/wavoip-token`)
    const json = await res.json()
    return {
      token: String(json?.token || ''),
      masterConfigured: !!json?.masterConfigured,
      error: json?.error,
    }
  } catch (err: any) {
    return { token: '', masterConfigured: false, error: err?.message }
  }
}

/** Conecta a conta mestre da empresa na Wavoip uma única vez (só Gestor) */
export async function connectMasterWavoipAccount(params: { email: string; password: string }): Promise<{ success: boolean; attachedSessions?: number; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/wavoip-master`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Salva (ou limpa) o token Wavoip do usuário logado */
export async function saveUserWavoipToken(token: string): Promise<{ success: boolean; token?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/wavoip-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

let _wavoipInitPromise: Promise<any> | null = null
let _wavoipListenerBound = false

/** Inicializa o Webphone Wavoip silenciosamente e sincroniza APENAS o token do usuário logado */
export async function syncWavoipWebphone(token: string, isDark = false): Promise<any | null> {
  try {
    const mod = await import('@wavoip/wavoip-webphone')
    const webphone = mod.default
    if (!_wavoipInitPromise) {
      _wavoipInitPromise = webphone.render()
    }
    const api = await _wavoipInitPromise
    if (!api) return null

    api.settings.setShowWidgetButton(false)
    api.theme.set(isDark ? 'dark' : 'light')

    if (!_wavoipListenerBound) {
      _wavoipListenerBound = true
      api.on('offer:received', () => {
        try { api.widget.open() } catch { /* ignore */ }
      })
    }

    // Garante isolamento por usuário: remove qualquer token diferente e ativa só o do usuário atual (sem persistir em localStorage compartilhado)
    const clean = token.trim()
    const current = api.device.get() || []
    for (const d of current) {
      if (d?.token && d.token !== clean) {
        try { api.device.remove(d.token) } catch { /* ignore */ }
      }
    }
    if (clean) {
      if (!current.some((d: any) => d?.token === clean)) {
        api.device.add(clean, false)
      }
      api.device.enable(clean)
    }
    return api
  } catch {
    return null
  }
}

/** Inicia chamada de voz WhatsApp pelo navegador via Wavoip */
export async function iniciarLigacaoWhatsAppWavoip(params: {
  token: string
  numero: string
  displayName?: string
  isDark?: boolean
}): Promise<{ success: boolean; error?: string }> {
  const digits = String(params.numero || '').replace(/\D/g, '')
  if (digits.length < 8) return { success: false, error: 'Número de telefone inválido.' }
  const to = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`
  const api = await syncWavoipWebphone(params.token, params.isDark)
  if (!api) return { success: false, error: 'Não foi possível carregar o discador Wavoip.' }

  api.widget.open()
  api.call.setInput(to)
  const res = await api.call.start(to, {
    fromTokens: [params.token.trim()],
    displayName: params.displayName,
  })
  if (res?.err) {
    const devReason = res.err.devices?.[0]?.reason
    return { success: false, error: devReason ? `${res.err.message} (${devReason})` : res.err.message }
  }
  return { success: true }
}

/** Query CRM AI from vendedor's WhatsApp chat panel */
export async function queryWhatsAppAI(
  message: string, history?: { role: string; content: string }[]
): Promise<{ success: boolean; reply?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

export async function suggestSalesMessage(params: {
  canal: 'email' | 'whatsapp' | 'texto'
  text?: string
  instruction?: string
  clienteNome?: string
  empresaNome?: string
  vendedorNome?: string
}): Promise<{ success: boolean; suggestion?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/ai/suggest-message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao gerar sugestão da IA' }
  }
}

/** Get all user WhatsApp sessions (gerente only) */
export async function getAllUserWhatsAppSessions(): Promise<UserWAStatus[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/whatsapp/user/sessions`)
    return await res.json()
  } catch {
    return []
  }
}

// ── Vendedor Histórico (gerente) ──

export interface VendedorHistoricoItem {
  id: number
  tipo: string
  descricao: string
  vendedorNome: string
  timestamp: string
}

export async function fetchVendedorHistorico(vendedorId: number, limit = 200): Promise<{ vendedor: { id: number; nome: string }; atividades: VendedorHistoricoItem[] }> {
  const res = await authFetch(`${BOT_URL}/api/vendedor/${vendedorId}/historico?limit=${limit}`)
  if (!res.ok) throw new Error('Erro ao buscar histórico')
  return await res.json()
}

/** Atualiza email (login) e/ou senha de um vendedor. Somente gerente. */
export async function updateVendedorCredentials(
  vendedorId: number,
  updates: { email?: string; senha?: string }
): Promise<{ success: boolean; error?: string }> {
  const res = await authFetch(`${BOT_URL}/api/vendedores/${vendedorId}/credentials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error || 'Erro ao atualizar credenciais')
  return data
}

export async function fetchAllVendedoresHistorico(limit = 500): Promise<{ atividades: VendedorHistoricoItem[] }> {
  const res = await authFetch(`${BOT_URL}/api/vendedores/historico?limit=${limit}`)
  if (!res.ok) throw new Error('Erro ao buscar histórico geral')
  return await res.json()
}

// ─── Omie Pedido Integration ───

export interface OmieApprovalResult {
  success: boolean
  pedido_aprovado: boolean
  omie: {
    success: boolean
    pending?: boolean
    error?: string
    omie_codigo?: string
  }
}

/** Aprovar pedido e enviar automaticamente ao Omie */
export async function aprovarPedidoComOmie(pedidoId: number, tabela?: 'A' | 'B'): Promise<OmieApprovalResult> {
  const res = await authFetch(`${BOT_URL}/api/pedidos/${pedidoId}/aprovar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: tabela ? JSON.stringify({ tabela }) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || `Erro ao aprovar pedido (${res.status})`)
  return data
}

/** Enviar pedido manualmente ao Omie (já aprovado) */
export async function enviarPedidoOmie(pedidoId: number): Promise<{ success: boolean; omie?: any; error?: string }> {
  const res = await authFetch(`${BOT_URL}/api/pedidos/${pedidoId}/enviar-omie`, { method: 'POST', headers: { 'Content-Type': 'application/json' } })
  return await res.json()
}

/** Consultar status do pedido no Omie */
export async function consultarStatusOmie(pedidoId: number): Promise<{ success: boolean; status?: any; error?: string }> {
  const res = await authFetch(`${BOT_URL}/api/pedidos/${pedidoId}/status-omie`)
  return await res.json()
}

/** Sincronizar um cliente do CRM para o Omie (cadastro/upsert automático) */
export async function sincronizarClienteOmie(clienteId: number): Promise<{ success: boolean; omieCodigo?: string; error?: string }> {
  const res = await authFetch(`${BOT_URL}/api/omie/sync/cliente/${clienteId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' } })
  return await res.json()
}

/** Cancelar pedido no CRM e no Omie */
export async function cancelarPedidoOmie(pedidoId: number, motivo?: string): Promise<{ success: boolean; omie?: any; error?: string }> {
  const res = await authFetch(`${BOT_URL}/api/pedidos/${pedidoId}/cancelar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo: motivo || 'Cancelado pelo usuário' }),
  })
  return await res.json()
}

// ─── Bulk Dispatch (disparo em massa) ───

export interface BulkTarget {
  clienteId: number
  to: string
}

export interface BulkStatus {
  batchId: string
  canal: 'email' | 'whatsapp'
  total: number
  sent: number
  failed: number
  errors: Array<{ clienteId: number; to: string; error: string }>
  status: 'running' | 'done' | 'cancelled'
  startedAt: string
  finishedAt?: string
}

/** Start a bulk email/whatsapp dispatch */
export async function startBulkSend(params: {
  canal: 'email' | 'whatsapp'
  subject?: string
  body?: string
  templateId?: number
  targets: BulkTarget[]
  vendedorNome: string
  delayMs?: number
}): Promise<{ success: boolean; batchId?: string; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/bulk/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro de conexão' }
  }
}

/** Poll batch status */
export async function getBulkStatus(batchId: string): Promise<BulkStatus | null> {
  try {
    const res = await authFetch(`${BOT_URL}/api/bulk/status/${batchId}`)
    return await res.json()
  } catch {
    return null
  }
}

/** Get all batch history */
export async function getBulkBatches(): Promise<BulkStatus[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/bulk/batches`)
    return await res.json()
  } catch {
    return []
  }
}

/** Cancel a running batch */
export async function cancelBulkBatch(batchId: string): Promise<{ success: boolean }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/bulk/cancel/${batchId}`, { method: 'POST' })
    return await res.json()
  } catch {
    return { success: false }
  }
}

/** Get bot URL for direct use */
export { BOT_URL }

// ─── Google Maps Prospecção ───

export interface GooglePlace {
  place_id: string
  name: string
  vicinity?: string
  formatted_address?: string
  geometry: {
    location: { lat: number; lng: number }
  }
  rating?: number
  user_ratings_total?: number
  types?: string[]
  business_status?: string
  formatted_phone_number?: string
  international_phone_number?: string
  website?: string
}

export interface ProspecaoSearchResult {
  results: GooglePlace[]
  next_page_token?: string
  status: string
}

/** Buscar empresas no Google Maps (Places API) */
export async function buscarEmpresasGoogleMaps(
  query: string,
  location?: { lat: number; lng: number },
  radius?: number,
  tipo?: string
): Promise<ProspecaoSearchResult & { error?: string }> {
  try {
    const params = new URLSearchParams()
    params.set('query', query)
    if (location) {
      params.set('location', `${location.lat},${location.lng}`)
      params.set('radius', String(radius || 5000))
    }
    if (tipo) params.set('type', tipo)

    const res = await authFetch(`${BOT_URL}/api/maps/buscar?${params.toString()}`)
    return await res.json()
  } catch (err: any) {
    return { results: [], status: 'ERROR', error: err.message }
  }
}

/** Obter detalhes completos de um lugar */
export async function obterDetalhesLugar(placeId: string): Promise<GooglePlace & { error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/maps/detalhes?placeId=${encodeURIComponent(placeId)}`)
    return await res.json()
  } catch (err: any) {
    return { place_id: placeId, name: '', geometry: { location: { lat: 0, lng: 0 } }, error: err.message }
  }
}

/** Importar lugar como lead no CRM */
export async function importarLugarComoLead(
  place: GooglePlace,
  vendedorId?: number
): Promise<{ success: boolean; clienteId?: number; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/maps/importar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ place, vendedorId }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

/** Busca dados de CNPJ via backend (proxy server-side para evitar CORS) */
export async function fetchCnpjViaBackend(cnpj: string): Promise<any | null> {
  const digits = cnpj.replace(/\D/g, '')
  if (digits.length !== 14) return null
  try {
    const res = await authFetch(`${BOT_URL}/api/cnpj/${digits}`)
    return await res.json()
  } catch {
    return null
  }
}

/** Generic JSON store no backend — fallback para tabelas ainda não migradas */
export async function storeList(collection: string): Promise<any[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/store/${collection}`)
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch { return [] }
}

export async function storeInsert(collection: string, payload: any): Promise<any | null> {
  try {
    const res = await authFetch(`${BOT_URL}/api/store/${collection}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    })
    const data = await res.json()
    return res.ok ? data : null
  } catch { return null }
}

export async function storeUpdate(collection: string, id: string | number, payload: any): Promise<any | null> {
  try {
    const res = await authFetch(`${BOT_URL}/api/store/${collection}/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    })
    const data = await res.json()
    return res.ok ? data : null
  } catch { return null }
}

export async function storeDelete(collection: string, id: string | number): Promise<boolean> {
  try {
    const res = await authFetch(`${BOT_URL}/api/store/${collection}/${id}`, { method: 'DELETE' })
    return res.ok
  } catch { return false }
}

/** Envia um batimento de tempo de tela (1 minuto ativo) */
export async function sendTempoTelaBeat(
  vendedorId: number,
  inicio: string,
  fim: string,
  duracaoSegundos: number
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/tempo-tela/beat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendedorId, inicio, fim, duracaoSegundos }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao enviar batimento' }
  }
}

export interface TempoTelaRelatorioItem {
  vendedorId: number
  nome: string
  totalSegundos: number
}

export interface TempoTelaRelatorioResponse {
  periodo: { dataInicio: string; dataFim: string }
  relatorio: TempoTelaRelatorioItem[]
}

/** Busca relatório de tempo de tela (gerente) */
export async function fetchTempoTelaRelatorio(
  dataInicio: string,
  dataFim: string
): Promise<TempoTelaRelatorioResponse & { error?: string }> {
  try {
    const res = await authFetch(
      `${BOT_URL}/api/tempo-tela/relatorio?dataInicio=${encodeURIComponent(dataInicio)}&dataFim=${encodeURIComponent(dataFim)}`
    )
    return await res.json()
  } catch (err: any) {
    return { periodo: { dataInicio, dataFim }, relatorio: [], error: err?.message || 'Erro ao buscar relatório' }
  }
}

export function dispararAuditoriaIA(payload: {
  tipo: 'tarefa' | 'cadastro'
  tarefaId?: number
  clienteId?: number
  campo?: string
  justificativa?: string
}): void {
  authFetch(`${BOT_URL}/api/ia/auditar-registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {})
}

export async function fetchAuditoriaIARegistros(): Promise<import('../utils/iaAuditoria').RegistroAuditoriaIA[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/ia/auditoria`)
    if (!res.ok) return []
    const json = await res.json()
    return Array.isArray(json?.registros) ? json.registros : []
  } catch {
    return []
  }
}

export async function executarRodadaAuditoriaIA(): Promise<{ auditados: number; registros: import('../utils/iaAuditoria').RegistroAuditoriaIA[] }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/ia/auditar-rodada`, { method: 'POST' })
    if (!res.ok) return { auditados: 0, registros: [] }
    const json = await res.json()
    return { auditados: json?.auditados || 0, registros: Array.isArray(json?.registros) ? json.registros : [] }
  } catch {
    return { auditados: 0, registros: [] }
  }
}

export interface RoleplayMsg { role: 'user' | 'assistant'; content: string; ts: number }
export interface RoleplaySession {
  id: string
  modulo: string
  perfilId: string
  msgs: RoleplayMsg[]
  duracao: number
  nota: number | null
  feedback: string
  createdAt: string
}

/** Salva uma sessão de roleplay no backend */
export async function saveRoleplaySession(
  vendedorId: number,
  sessao: RoleplaySession,
  perfilNome?: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const feedbackParsed = (() => {
      try { return JSON.parse(sessao.feedback) } catch { return sessao.feedback }
    })()
    const res = await authFetch(`${BOT_URL}/api/roleplay/sessao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vendedorId,
        modulo: sessao.modulo,
        perfilId: sessao.perfilId,
        perfilNome: perfilNome || sessao.perfilId,
        mensagens: sessao.msgs,
        duracaoSegundos: sessao.duracao,
        nota: sessao.nota,
        feedback: feedbackParsed,
      }),
    })
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao salvar sessão' }
  }
}

/** Busca histórico de roleplay do vendedor */
export async function fetchRoleplayHistory(
  vendedorId: number
): Promise<{ sessoes: any[]; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/roleplay/historico?vendedorId=${encodeURIComponent(vendedorId)}`)
    return await res.json()
  } catch (err: any) {
    return { sessoes: [], error: err?.message || 'Erro ao buscar histórico' }
  }
}

/** Busca histórico de roleplay de todos os vendedores (gerente) */
export async function fetchRoleplayHistoryGerente(): Promise<{ sessoes: any[]; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/roleplay/historico/gerente`)
    return await res.json()
  } catch (err: any) {
    return { sessoes: [], error: err?.message || 'Erro ao buscar histórico' }
  }
}

// ─── Checagem global de CNPJ (backend vê todos os clientes, ignora RLS) ───

export interface CnpjCheckResult {
  cnpj: string
  exists: boolean
  outroVendedor?: boolean
  vendedorNome?: string
  razaoSocial?: string
  etapa?: string
  clienteId?: number
}

/** Checa se CNPJs já existem em clientes de QUALQUER vendedor (sem vazar dados alheios) */
export async function checkCnpjsGlobais(cnpjs: string[]): Promise<CnpjCheckResult[]> {
  try {
    const res = await authFetch(`${BOT_URL}/api/clientes/check-cnpj`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cnpjs }),
    })
    const body = await res.json()
    return body?.success ? body.data : []
  } catch {
    return []
  }
}

// ─── Documentos fiscais do pedido (Omie) ───

export interface PedidoDocumentos {
  pedidoId: number
  omieCodigo: number
  omieNumero?: string
  pdfPedido: string | null
  nfe: {
    nIdNfe: number
    numero: string
    serie: string
    chave: string
    valor: number | null
    emissao: string | null
    pdfDanfe: string | null
    linkPortal: string | null
    temXml: boolean
  } | null
}

/** Busca documentos do pedido no Omie: PDF do pedido + NF-e (DANFE/XML/chave) */
export async function fetchPedidoDocumentosOmie(pedidoId: number): Promise<{ success: boolean; data?: PedidoDocumentos; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/omie/pedidos/${pedidoId}/documentos`)
    return await res.json()
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao buscar documentos do pedido' }
  }
}

/** Baixa o XML da NF-e do pedido como arquivo */
export async function downloadXmlNfePedido(pedidoId: number): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await authFetch(`${BOT_URL}/api/omie/pedidos/${pedidoId}/documentos/xml`)
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      return { success: false, error: body?.error || `Erro ${res.status} ao baixar XML` }
    }
    const blob = await res.blob()
    const disp = res.headers.get('Content-Disposition') || ''
    const match = /filename="?([^";]+)"?/.exec(disp)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = match?.[1] || `nfe-pedido-${pedidoId}.xml`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erro ao baixar XML da NF-e' }
  }
}
