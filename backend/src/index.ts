import express from 'express'
import zlib from 'zlib'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from './middleware/rate-limit.js'
import { CONFIG } from './config.js'
import { connectWhatsApp, disconnectWhatsApp, getWhatsAppStatus, getQRDataUrl, sendWhatsAppMessage, forceResetWhatsApp } from './whatsapp.js'
import {
  connectUserWhatsApp, disconnectUserWhatsApp, getUserWhatsAppStatus,
  getUserQRDataUrl, sendUserWhatsAppMessage, getAllUserSessions,
  startSessionCleanup, checkWhatsAppSessionTable, formatBrazilianPhone, isPlaceholderPhone,
  getUserWhatsAppContacts, getUserWhatsAppChats, getUserWhatsAppChatMessages,
  sendUserWhatsAppAudio, sendUserWhatsAppImage, sendUserWhatsAppDocument, checkNumberOnWhatsApp,
  validateContactsOnWhatsApp, cacheMessage, getUserWhatsAppSession,
  restoreSavedUserSessions,
  getMasterWavoipJwt, saveMasterWavoipJwt, loginWavoipMasterAccount,
  ensureAndAttachSellerWavoip, attachWavoipBridgeToSession, attachWavoipAllConnectedSessions,
} from './whatsapp-multi.js'
import { initEmail, reloadEmail, getEmailStatus, sendEmail, sendTemplateEmail, testEmailConnection, fetchInboxEmails } from './email.js'
import {
  inferEmailServers,
  connectAndSaveUserEmail,
  disconnectUserEmail,
  getUserEmailStatus,
  listUserFolderEmails,
  readUserEmailDetail,
  saveUserDraftOrOutbox,
  deleteUserOutboxItem,
  sendUserPersonalEmail,
  getUserEmailSignature,
  saveUserEmailSignature,
} from './email-multi.js'
import { getActiveSessions } from './session.js'
import { loadConfig, saveConfig, garantirEmpresaEnvioDms } from './config-store.js'
import { supabase } from './supabase.js'
import { requireAuth, requireGerente } from './middleware/auth.js'
import { processarJobsPendentes, avaliarAutomacoes, executarAutomacaoManual, garantirSnapshotEvolucaoSemanal } from './cron.js'
import { auditarJustificativaCadastro, auditarTarefaFinalizada, listarAuditoriasIA, rodarAuditoriaIADiaria } from './ia-auditoria.js'
import { startBulkDispatch, getBatchStatus, getAllBatches, getBatchesByVendedor, cancelBatch } from './bulk-dispatch.js'
import { omieRouter, omieDocsRouter } from './routes/omie.js'
import { placesRouter } from './routes/places.js'
import { traficoRouter } from './routes/trafico.js'
import { leadsRfRouter } from './routes/leads-rf.js'
import { motorIaRouter } from './routes/motor-ia.js'
import { vendedoresRouter } from './routes/vendedores.js'
import { missoesRouter } from './routes/missoes.js'
import { mapsRouter } from './routes/maps.js'
import twilio from 'twilio'
import twilioRouter from './routes/twilio.js'
import { academiaCandidatoRouter, academiaGerenteRouter } from './routes/academia.js'
import twilioVoiceAiRouter from './routes/twilio-voice-ai.js'
import ttsRouter from './routes/tts.js'
import ttsOptimizedRouter from './routes/tts-optimized.js'
import geminiStreamRouter from './routes/gemini-stream.js'
import ttsWebSocketRouter from './routes/tts-websocket.js'
import { onPedidoAprovado, criarPedidoOmie, consultarPedidoOmie, cancelarPedidoOmie } from './omie/pedidos.js'
import { generateBackupDump, runDailyBackup, backupFileName } from './backup.js'
import { createProtocolo, listProtocolos, updateProtocolo, withSla } from './protocolos.js'
import { addOcorrencia, listOcorrencias } from './ocorrencias.js'
import { gzipSync } from 'node:zlib'
import { syncOmieLogistics } from './omie/sync-logistics.js'
import { geminiHandler } from './gemini.js'
import { log } from './logger.js'
import { validarIntegridadePedido } from './pedido-integrity.js'

const app = express()

// ─── Middleware ───
// Domínios oficiais do CRM no Netlify (produção + espelho) e seus deploy previews
const OFFICIAL_NETLIFY_SITES = ['crm-grupomfparis.netlify.app', 'grupopariss.netlify.app']
const isOfficialNetlifyOrigin = (origin: string) =>
  OFFICIAL_NETLIFY_SITES.some(site =>
    origin === `https://${site}` || origin === `http://${site}` || origin.endsWith(`--${site}`))

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true)
    // Allow any localhost or 127.0.0.1 origin (dev)
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true)
    // Allow official Netlify domains and their deploy previews only
    if (isOfficialNetlifyOrigin(origin)) return callback(null, true)
    // Allow configured origins (production)
    if (CONFIG.corsOrigins.includes(origin)) return callback(null, true)
    callback(new Error(`CORS: origin ${origin} not allowed`))
  },
  credentials: true,
}))
app.use(express.json({ limit: '30mb' }))
// Twilio webhooks postam application/x-www-form-urlencoded (necessário p/ assinatura e handlers)
app.use('/api/twilio', express.urlencoded({ extended: false, limit: '1mb' }))
app.use(helmet())

// ─── Helpers de escopo por carteira (IDOR) ───
// Rotas que usam service_role ignoram RLS — a checagem de dono precisa ser feita aqui.
type ReqVendedor = { id: number; nome: string; email: string; cargo: string; ativo: boolean } | null
const reqVendedor = (req: any): ReqVendedor => (req.vendedor as ReqVendedor) ?? null
const reqIsGerente = (req: any) => reqVendedor(req)?.cargo === 'gerente'

async function clientePertenceAoVendedor(clienteId: number, vendedorId: number): Promise<boolean> {
  const { data } = await supabase.from('clientes').select('id').eq('id', clienteId).eq('vendedor_id', vendedorId).maybeSingle()
  return !!data
}

async function donoClientePorTelefone(numero: string): Promise<number | null> {
  const digits = String(numero).replace(/\D/g, '')
  if (digits.length < 8) return null
  const core9 = digits.slice(-9)
  const core8 = digits.slice(-8)
  const { data } = await supabase.from('clientes')
    .select('vendedor_id')
    .or(`whatsapp.ilike.%${core9}%,contato_telefone.ilike.%${core9}%,whatsapp.ilike.%${core8}%,contato_telefone.ilike.%${core8}%`)
    .limit(10)
  const found = (data || []).find((r: any) => r.vendedor_id != null)
  return found ? Number(found.vendedor_id) : null
}

async function donoClientePorEmail(email: string): Promise<number | null> {
  const e = String(email).trim()
  if (!e) return null
  const { data } = await supabase.from('clientes')
    .select('vendedor_id')
    .ilike('contato_email', e)
    .limit(10)
  const found = (data || []).find((r: any) => r.vendedor_id != null)
  return found ? Number(found.vendedor_id) : null
}

// ─── Health check ───
app.get('/api/health', (_req, res) => {
  try {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    res.status(500).json({ status: 'error', error: errorMessage })
  }
})

// ─── Bootstrap rápido do CRM (elimina 30-35s de RLS linha-a-linha em 9.300+ tarefas no navegador + comprime em gzip) ───
async function fetchAllTableServiceRole(
  table: string,
  orderCol = 'id',
  ascending = true,
  filterFn?: (q: any) => any
): Promise<any[]> {
  const PAGE = 1000
  let countQuery = supabase.from(table).select('id', { count: 'exact', head: true })
  if (filterFn) countQuery = filterFn(countQuery)
  const { count } = await countQuery
  if (typeof count === 'number' && count > 0) {
    const pages = Math.ceil(count / PAGE)
    const rows: any[] = []
    // Lotes paralelos de até 5 páginas por vez via service_role (~300-600ms total)
    for (let i = 0; i < pages; i += 5) {
      const batch = Array.from({ length: Math.min(5, pages - i) }, (_, k) => {
        const p = i + k
        let q = supabase.from(table).select('*').order(orderCol, { ascending }).range(p * PAGE, (p + 1) * PAGE - 1)
        if (filterFn) q = filterFn(q)
        return q
      })
      const results = await Promise.all(batch)
      for (const r of results) {
        if (r.error) throw r.error
        if (r.data) rows.push(...r.data)
      }
    }
    return rows
  }
  const rows: any[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select('*').order(orderCol, { ascending }).range(from, from + PAGE - 1)
    if (filterFn) q = filterFn(q)
    const { data, error } = await q
    if (error) throw error
    if (!data || data.length === 0) break
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows
}

app.get('/api/crm/bootstrap', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ error: 'Vendedor não autorizado' }); return }
    const isGerente = me.cargo === 'gerente'

    const [vendedoresRows, clientesRows, tarefasRows, pedidosRows, itensRows, interacoesRows] = await Promise.all([
      supabase.from('vendedores').select('*').order('id', { ascending: true }).then(r => r.data || []),
      fetchAllTableServiceRole('clientes', 'id', true, isGerente ? undefined : (q) => q.eq('vendedor_id', me.id)),
      fetchAllTableServiceRole('tarefas', 'id', true, isGerente ? undefined : (q) => q.eq('vendedor_id', me.id)),
      fetchAllTableServiceRole('pedidos', 'id', false, isGerente ? undefined : (q) => q.eq('vendedor_id', me.id)),
      fetchAllTableServiceRole('itens_pedido', 'id', true),
      isGerente
        ? fetchAllTableServiceRole('interacoes', 'id', false)
        : Promise.resolve([] as any[]),
    ])

    let interacoesFinal = interacoesRows
    if (!isGerente && clientesRows.length > 0) {
      const cliIds = clientesRows.map((c: any) => c.id)
      const chunks: any[] = []
      for (let i = 0; i < cliIds.length; i += 200) {
        const slice = cliIds.slice(i, i + 200)
        const { data } = await supabase.from('interacoes').select('*').in('cliente_id', slice).order('id', { ascending: false }).limit(2000)
        if (data) chunks.push(...data)
      }
      interacoesFinal = chunks
    }

    const itensByPed = new Map<number, any[]>()
    for (const it of itensRows) {
      let arr = itensByPed.get(it.pedido_id)
      if (!arr) { arr = []; itensByPed.set(it.pedido_id, arr) }
      arr.push(it)
    }
    const pedidosComItens = pedidosRows.map((p: any) => ({
      ...p,
      itens_pedido: itensByPed.get(p.id) || [],
    }))

    const jsonStr = JSON.stringify({
      vendedores: vendedoresRows,
      clientes: clientesRows,
      tarefas: tarefasRows,
      pedidos: pedidosComItens,
      interacoes: interacoesFinal,
    })

    const acceptEnc = String(req.headers['accept-encoding'] || '')
    if (acceptEnc.includes('gzip')) {
      const gz = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'), { level: 6 })
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Vary', 'Accept-Encoding')
      res.send(gz)
      return
    }
    res.type('application/json').send(jsonStr)
  } catch (err: any) {
    log.error({ err }, 'Erro em /api/crm/bootstrap')
    res.status(500).json({ error: err?.message || 'Erro ao carregar bootstrap' })
  }
})

// ─── Gemini AI Route (protegido por auth) ───
app.post('/api/gemini', requireAuth, geminiHandler)

// ─── AI Context Data (WhatsApp msgs + calls + products + tasks) ───
app.get('/api/ai/data', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }

    // WhatsApp messages — last 200 across all contacts for this vendedor
    const { data: waMsgs } = await supabase
      .from('whatsapp_messages')
      .select('numero, mensagem, direcao, created_at')
      .eq('vendedor_id', vendedor.id)
      .order('created_at', { ascending: false })
      .limit(200)

    // Call recordings — all for this vendedor
    const { data: calls } = await supabase
      .from('gravacoes_chamada')
      .select('id, cliente_id, numero_telefone, duracao_segundos, notas, tipo_chamada, transcricao, created_at')
      .eq('vendedor_id', vendedor.id)
      .order('created_at', { ascending: false })
      .limit(50)

    // Products
    const { data: produtos } = await supabase
      .from('produtos')
      .select('nome, sku, categoria, preco, unidade, estoque, ativo, omie_codigo')
      .eq('ativo', true)

    // Tasks — pending/in-progress for this vendedor
    const { data: tarefas } = await supabase
      .from('tarefas')
      .select('titulo, descricao, prioridade, status, data_vencimento, created_at')
      .eq('vendedor_id', vendedor.id)
      .in('status', ['pendente', 'em_andamento'])
      .order('data_vencimento', { ascending: true })
      .limit(30)

    res.json({
      whatsappMessages: waMsgs || [],
      callRecordings: calls || [],
      produtos: produtos || [],
      tarefas: tarefas || [],
    })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// ─── AI: Sugestão de texto comercial para envio (email/whatsapp) ───
app.post('/api/ai/suggest-message', requireAuth, rateLimit(30, 60_000), async (req, res) => {
  const { canal, text, instruction, clienteNome, empresaNome, vendedorNome } = req.body || {}

  if (!canal) {
    res.status(400).json({ success: false, error: 'Campo obrigatório: canal' })
    return
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    res.status(500).json({ success: false, error: 'GEMINI_API_KEY não configurada no servidor' })
    return
  }

  try {
    const baseText = String(text || '').trim()
    const userInstruction = String(instruction || '').trim()
    const canalLabel = String(canal || 'texto').toLowerCase()

    const prompt = [
      'Você é especialista em comunicação comercial B2B para vendas no Brasil.',
      'Tarefa: sugerir um texto executivo, objetivo e persuasivo para comunicação com cliente.',
      'Regras obrigatórias:',
      '- Escreva em português brasileiro.',
      '- Tom profissional, claro e confiante.',
      '- Use linguagem comercial de alto nível, sem exageros.',
      '- Evite gírias, emojis e promessas não verificáveis.',
      '- Não use markdown, não use aspas extras, não explique; retorne apenas o texto final.',
      '- Mantenha o texto pronto para copiar e enviar.',
      `Canal: ${canalLabel}.`,
      clienteNome ? `Cliente: ${clienteNome}.` : '',
      empresaNome ? `Empresa: ${empresaNome}.` : '',
      vendedorNome ? `Vendedor responsável: ${vendedorNome}.` : '',
      userInstruction ? `Objetivo adicional: ${userInstruction}` : '',
      baseText
        ? `Texto base para melhorar:\n${baseText}`
        : 'Não há texto base. Gere uma sugestão inicial adequada ao canal e contexto.',
    ].filter(Boolean).join('\n')

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`
    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 900 },
      }),
    })

    if (!geminiRes.ok) {
      const errText = await geminiRes.text()
      log.error({ error: errText }, 'Erro na Gemini API (suggest-message)')
      res.status(500).json({ success: false, error: 'Erro ao gerar sugestão da IA' })
      return
    }

    const geminiData = await geminiRes.json() as any
    const suggestion = String(geminiData?.candidates?.[0]?.content?.parts?.find((p: any) => p.text)?.text || '').trim()
    if (!suggestion) {
      res.status(500).json({ success: false, error: 'IA não retornou sugestão.' })
      return
    }

    res.json({ success: true, suggestion })
  } catch (err: any) {
    log.error({ err }, 'Erro ao gerar sugestão de mensagem IA')
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// ─── AI: Transcrever áudio de ligação via Gemini ───
app.post('/api/ai/transcribe/:id', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const callId = Number(req.params.id)
  if (!callId) { res.status(400).json({ error: 'ID inválido' }); return }

  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }

    // Fetch call record
    const { data: call, error: callErr } = await supabase
      .from('gravacoes_chamada')
      .select('*')
      .eq('id', callId)
      .single()
    if (callErr || !call) { res.status(404).json({ error: 'Gravação não encontrada' }); return }

    // If already transcribed, return it
    if (call.transcricao) {
      res.json({ success: true, transcription: call.transcricao })
      return
    }

    // Need audio file to transcribe
    if (!call.arquivo_path) {
      res.status(400).json({ error: 'Gravação sem arquivo de áudio associado' })
      return
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) { res.status(500).json({ error: 'GEMINI_API_KEY não configurada' }); return }

    // Download audio from Supabase Storage
    const { data: audioData, error: dlErr } = await supabase.storage
      .from('call-recordings')
      .download(call.arquivo_path)
    if (dlErr || !audioData) {
      res.status(500).json({ error: 'Erro ao baixar arquivo de áudio' })
      return
    }

    // Convert to base64
    const arrayBuffer = await audioData.arrayBuffer()
    const base64Audio = Buffer.from(arrayBuffer).toString('base64')
    const mimeType = call.arquivo_path.endsWith('.webm') ? 'audio/webm' : 'audio/mp4'

    // Call Gemini with audio
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`
    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: mimeType, data: base64Audio } },
            { text: 'Transcreva este áudio de uma ligação comercial/profissional em português do Brasil. Forneça a transcrição completa e fiel, identificando os interlocutores como "Vendedor" e "Cliente" quando possível. Se o áudio não for claro, indique [inaudível]. Ao final, adicione um breve resumo da conversa em 2-3 frases.' }
          ]
        }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
      }),
    })

    if (!geminiRes.ok) {
      const errText = await geminiRes.text()
      log.error({ error: errText }, 'Erro na transcrição Gemini')
      res.status(500).json({ error: 'Erro ao transcrever áudio via IA' })
      return
    }

    const geminiData = await geminiRes.json() as any
    const transcription = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || 'Não foi possível transcrever.'

    // Save transcription to DB
    await supabase
      .from('gravacoes_chamada')
      .update({ transcricao: transcription })
      .eq('id', callId)

    res.json({ success: true, transcription })
  } catch (err: any) {
    log.error({ err }, 'Erro na transcrição de áudio')
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// ─── WhatsApp Routes (protegidos por auth) ───

app.get('/api/whatsapp/status', requireAuth, (_req, res) => {
  res.json(getWhatsAppStatus())
})

app.get('/api/whatsapp/qr', requireAuth, (_req, res) => {
  const qr = getQRDataUrl()
  const status = getWhatsAppStatus()

  if (status.connected) {
    res.json({ qr: null, status: 'connected', number: status.number })
    return
  }

  if (qr) {
    res.json({ qr, status: 'qr' })
    return
  }

  res.json({ qr: null, status: status.status })
})

app.post('/api/whatsapp/connect', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  try {
    await connectWhatsApp()
    res.json({ success: true, message: 'Conexão iniciada. Aguarde o QR code.' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao conectar' })
  }
})

app.post('/api/whatsapp/reset', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  try {
    await forceResetWhatsApp()
    res.json({ success: true, message: 'WhatsApp resetado. Clique em Conectar para gerar novo QR.' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

app.post('/api/whatsapp/disconnect', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  try {
    await disconnectWhatsApp()
    res.json({ success: true, message: 'WhatsApp desconectado.' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao desconectar' })
  }
})

app.post('/api/whatsapp/send', requireAuth, rateLimit(20, 60_000), async (req, res) => {
  const { number, text, clienteId, vendedorNome, vendedorId } = req.body

  if (!number || !text) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: number, text' })
    return
  }

  const result = await sendWhatsAppMessage(number, text)

  if (result.success) {
    try {
      const db = await import('./database.js')
      // Salvar mensagem no histórico
      await db.insertWhatsAppMessage({
        numero: formatBrazilianPhone(number),
        clienteId: clienteId || undefined,
        vendedorId: vendedorId || undefined,
        direcao: 'enviada',
        mensagem: text,
      })
      // Registrar interação se tiver clienteId
      if (clienteId) {
        await db.insertInteracao({
          clienteId, tipo: 'whatsapp', data: new Date().toISOString(),
          assunto: 'Mensagem WhatsApp', descricao: text.substring(0, 200),
          automatico: false
        })
        await db.updateCliente(clienteId, { ultimaInteracao: new Date().toISOString().split('T')[0] })
      }
      // Registrar atividade
      if (vendedorNome) {
        await db.insertAtividade({
          tipo: 'whatsapp',
          descricao: `WhatsApp para ${number}: ${text.substring(0, 80)}`,
          vendedorNome,
        })
      }
    } catch (err) {
      log.error({ err }, 'Erro ao registrar mensagem/interação WhatsApp')
    }
  }

  res.json(result)
})

app.get('/api/whatsapp/messages', requireAuth, async (req, res) => {
  const { numero, clienteId, vendedorId: qVendedorId, limit } = req.query
  try {
    // Isolamento estrito:
    // - Vendedor comum: SEMPRE filtra por me.id (só enxerga mensagens da própria sessão/carteira).
    // - Gerente: quando consulta um card/número, filtra pelo vendedorId do dono do card (ou do próprio gerente logado),
    //   NUNCA misturando mensagens do WhatsApp pessoal de todos os vendedores num único número!
    const me = reqVendedor(req)
    const isGerente = reqIsGerente(req)
    if (!isGerente) {
      if (clienteId) {
        const ok = me ? await clientePertenceAoVendedor(Number(clienteId), me.id) : false
        if (!ok) { res.status(403).json({ error: 'Cliente fora da sua carteira' }); return }
      } else if (numero) {
        const dono = await donoClientePorTelefone(String(numero))
        if (dono != null && dono !== me?.id) { res.status(403).json({ error: 'Cliente fora da sua carteira' }); return }
      }
    }
    const db = await import('./database.js')
    const targetVendedorId = !isGerente
      ? me?.id
      : (qVendedorId ? Number(qVendedorId) : me?.id)

    let messages
    if (clienteId) {
      const allCliMsgs = await db.fetchWhatsAppMessagesByCliente(Number(clienteId), Number(limit) || 100)
      messages = targetVendedorId
        ? allCliMsgs.filter(m => m.vendedorId == null || m.vendedorId === targetVendedorId)
        : allCliMsgs
    } else if (numero) {
      messages = await db.fetchWhatsAppMessages(String(numero), Number(limit) || 100, targetVendedorId)
    } else {
      res.status(400).json({ error: 'Informe numero ou clienteId' })
      return
    }
    res.json(messages)
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar mensagens WhatsApp')
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// ─── Per-User WhatsApp Routes (cada vendedor conecta seu próprio WA) ───

app.get('/api/whatsapp/user/status', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    res.json(getUserWhatsAppStatus(vendedor.id))
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

app.get('/api/whatsapp/user/qr', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    const status = getUserWhatsAppStatus(vendedor.id)
    if (status.connected) {
      res.json({ qr: null, status: 'connected', number: status.number })
      return
    }
    const qr = getUserQRDataUrl(vendedor.id)
    if (qr) {
      res.json({ qr, status: 'qr' })
      return
    }
    res.json({ qr: null, status: status.status })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

app.post('/api/whatsapp/user/connect', requireAuth, rateLimit(5, 60_000), async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    await connectUserWhatsApp(vendedor.id)
    res.json({ success: true, message: 'Conexão iniciada. Aguarde o QR code.' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao conectar' })
  }
})

app.post('/api/whatsapp/user/disconnect', requireAuth, rateLimit(5, 60_000), async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    await disconnectUserWhatsApp(vendedor.id)
    res.json({ success: true, message: 'WhatsApp desconectado.' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao desconectar' })
  }
})

app.post('/api/whatsapp/user/send', requireAuth, rateLimit(20, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { number, text, clienteId } = req.body
  if (!number || !text) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: number, text' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    const result = await sendUserWhatsAppMessage(vendedor.id, number, text)
    if (result.success) {
      try {
        // Usa exatamente o mesmo messageId retornado pelo Baileys para que messages.upsert não duplique a bolha!
        const normalizedNum = result.resolvedNumber || formatBrazilianPhone(number)
        const sentJid = result.jid || `${normalizedNum}@s.whatsapp.net`
        const session = getUserWhatsAppSession(vendedor.id)
        if (session && result.messageId) {
          cacheMessage(session, sentJid, {
            key: { id: result.messageId, fromMe: true, remoteJid: sentJid },
            message: { conversation: text },
            messageTimestamp: Math.floor(Date.now() / 1000),
          })
        }

        await db.insertWhatsAppMessage({
          numero: normalizedNum,
          clienteId: clienteId || undefined,
          vendedorId: vendedor.id,
          direcao: 'enviada',
          mensagem: text,
          tipo: 'text',
        })
        if (clienteId) {
          await db.updateCliente(clienteId, { ultimaInteracao: new Date().toISOString().split('T')[0] })
        }
      } catch (err) {
        log.error({ err }, 'Erro ao registrar mensagem/interação WhatsApp (user)')
      }
    }
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// Contatos do WhatsApp do vendedor (estritamente isolados aos contatos do próprio usuário logado!)
app.get('/api/whatsapp/user/contacts', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    const contacts = await getUserWhatsAppContacts(vendedor.id, false)
    const chats = getUserWhatsAppChats(vendedor.id)
    // Merge: enrich contacts with chat data (last message time, unread count)
    const merged = contacts
      .filter(c => c.jid.endsWith('@s.whatsapp.net') && !c.jid.endsWith('@g.us') && !c.jid.endsWith('@broadcast') && !c.jid.endsWith('@lid'))
      .map(c => {
        const chat = chats.find(ch => ch.jid === c.jid)
        return {
          ...c,
          lastMsgTimestamp: chat?.lastMsgTimestamp || 0,
          unreadCount: chat?.unreadCount || 0,
        }
      })
      .sort((a, b) => (b.lastMsgTimestamp || 0) - (a.lastMsgTimestamp || 0))
    res.json(merged)
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// Buscar mensagens de um chat específico (cache in-memory do Baileys, isolado por conversa)
app.get('/api/whatsapp/user/chat-messages', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  const { jid, numero, clienteId, limit } = req.query
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    // Bloquear números fictícios (ex.: 99999-9999) para nunca misturar conversas
    if (numero && !jid && isPlaceholderPhone(String(numero))) {
      res.json([])
      return
    }
    // Accept either jid or numero — normalize with formatBrazilianPhone to ensure 55 prefix
    let chatJid = jid ? String(jid) : ''
    if (!chatJid && numero) {
      const normalized = formatBrazilianPhone(String(numero))
      chatJid = `${normalized}@s.whatsapp.net`
    }
    if (!chatJid) { res.status(400).json({ error: 'Informe jid ou numero' }); return }
    const lim = Number(limit) || 100

    const session = getUserWhatsAppSession(vendedor.id)
    if (!session) { res.json([]); return }

    // IMPORTANTE: se o número pesquisado for o PRÓPRIO número conectado do vendedor,
    // não buscar LIDs mapeados na sessão (evita vazar conversas caso tenha aberto um card de teste com o próprio número).
    const myNum = session.connectedNumber ? formatBrazilianPhone(session.connectedNumber) : ''
    const queryNum = numero ? formatBrazilianPhone(String(numero)) : chatJid.split('@')[0]
    const isSelfChat = !!myNum && (
      queryNum === myNum ||
      (queryNum.length >= 12 && myNum.length >= 12 && queryNum.slice(-8) === myNum.slice(-8) && queryNum.slice(0, 4) === myNum.slice(0, 4))
    )

    // Build list of JID variations to look up.
    // primaryJids: JIDs que são com certeza este contato (jid exato, numero exato, LIDs mapeados)
    // variantJids: variações com/sem o 9 — só usadas como FALLBACK, porque a variante
    //   sem o 9 pode ser o número fixo de OUTRA pessoa (ex.: 553133639795 do cliente
    //   colide com 55313639795 de um contato pessoal) e misturava conversas.
    const primaryJids = new Set<string>()
    const variantJids = new Set<string>()
    primaryJids.add(chatJid)
    if (numero) {
      const raw = String(numero).replace(/\D/g, '')
      const clean = formatBrazilianPhone(raw)
      primaryJids.add(`${raw}@s.whatsapp.net`)
      primaryJids.add(`${clean}@s.whatsapp.net`)
      if (raw.startsWith('55')) primaryJids.add(`${raw.slice(2)}@s.whatsapp.net`)
      // Para celulares brasileiros (8 dígitos locais iniciando em 6-9), COM e SEM o 9º dígito
      // pertencem à MESMA linha móvel (ex.: DDD 31 no WhatsApp usa 8 dígitos sem o 9).
      // Devem entrar juntos em primaryJids para não esconder mensagens novas vindas do celular!
      const with55 = clean.startsWith('55') ? clean : `55${raw}`
      if (with55.length === 13 && with55[4] === '9' && /^[6-9]/.test(with55[5])) {
        primaryJids.add(`${with55.slice(0, 4)}${with55.slice(5)}@s.whatsapp.net`)
      } else if (with55.length === 12 && /^[6-9]/.test(with55[4])) {
        primaryJids.add(`${with55.slice(0, 4)}9${with55.slice(4)}@s.whatsapp.net`)
      }
    }
    // Variantes nunca "vencem" um JID primário igual
    for (const v of Array.from(variantJids)) {
      if (primaryJids.has(v)) variantJids.delete(v)
    }

    // Find @lid JIDs that map to this phone number via session.lidMap (somente se não for o próprio número conectado)
    if (!isSelfChat) {
      for (const [lid, phoneJid] of session.lidMap.entries()) {
        if (primaryJids.has(phoneJid) || variantJids.has(phoneJid)) {
          primaryJids.add(lid)
        }
      }
      const allStoreKeys = Array.from(session.messageStore.keys())
      for (const key of allStoreKeys) {
        if (key.endsWith('@lid') && !primaryJids.has(key)) {
          const mapped = session.lidMap.get(key)
          if (mapped && (primaryJids.has(mapped) || variantJids.has(mapped))) {
            primaryJids.add(key)
          }
        }
      }
    }

    // Merge messages, dedup by message id. Variantes entram só se os JIDs
    // primários não tiverem mensagens — evita misturar conversa de outra
    // pessoa cujo número coincide com a variante sem o 9.
    const mergeFrom = (jids: Set<string>, seenIds: Set<string>, into: any[]) => {
      for (const j of jids) {
        const msgs = session.messageStore.get(j) || []
        for (const m of msgs) {
          if (!seenIds.has(m.id)) {
            seenIds.add(m.id)
            into.push(m)
          }
        }
      }
    }
    const seenIds = new Set<string>()
    const merged: any[] = []
    mergeFrom(primaryJids, seenIds, merged)
    const jidsToCheck = new Set<string>([...primaryJids])
    if (merged.length === 0) {
      mergeFrom(variantJids, seenIds, merged)
      for (const v of variantJids) jidsToCheck.add(v)
    }

    // Sort by timestamp ascending and take last N
    merged.sort((a, b) => a.timestamp - b.timestamp)
    let messages = merged.slice(-lim)

    // Fallback / complemento: mesclar também mensagens persistidas no DB para este número/cliente
    // (ex.: mensagens enviadas pelo celular antes do último restart do servidor)
    if (clienteId || numero) {
      try {
        const [byNum, byCli] = await Promise.all([
          numero && !isPlaceholderPhone(String(numero))
            ? db.fetchWhatsAppMessages(formatBrazilianPhone(String(numero)), lim, vendedor.id)
            : Promise.resolve([]),
          clienteId
            ? db.fetchWhatsAppMessagesByCliente(Number(clienteId), lim)
            : Promise.resolve([]),
        ])
        // Estrito: no chat WhatsApp pessoal do usuário logado, só traz do banco mensagens pertencentes a ESTE vendedor.id!
        const dbCombined = [
          ...byNum.filter(m => m.vendedorId === vendedor.id),
          ...byCli.filter(m => m.vendedorId === vendedor.id),
        ]
        const seenDbIds = new Set<number>()
        for (const m of dbCombined) {
          if (m.id && seenDbIds.has(m.id)) continue
          if (m.id) seenDbIds.add(m.id)
          const ts = Math.floor(new Date(m.createdAt || Date.now()).getTime() / 1000)
          const isFromMe = m.direcao === 'enviada'
          const mType = m.tipo || 'text'
          const mTextNorm = String(m.mensagem || '').trim()
          // Se já existe em memória uma mensagem na mesma direção dentro de 180s com mesmo texto (ou mesma mídia), não duplica!
          const jaExisteEmMemoria = messages.some((em: any) => {
            if (Boolean(em.fromMe) !== isFromMe) return false
            if (Math.abs((em.timestamp || 0) - ts) > 180) return false
            if (mType !== 'text' && (em.type || 'text') === mType) {
              // Se a do DB tem mediaUrl e a da memória não, enriquece a da memória sem duplicar!
              if (m.mediaUrl && !em.mediaUrl) em.mediaUrl = m.mediaUrl
              return true
            }
            return String(em.text || '').trim() === mTextNorm
          })
          if (jaExisteEmMemoria) continue
          messages.push({
            id: `db-${m.id}`,
            fromMe: isFromMe,
            text: m.mensagem,
            mediaUrl: m.mediaUrl,
            fileName: m.fileName,
            timestamp: ts,
            type: mType,
          })
        }
        messages.sort((a: any, b: any) => a.timestamp - b.timestamp)
        messages = messages.slice(-lim)
      } catch {
        // ignore DB errors
      }
    }

    log.info(`🔍 [chat-messages] vendedor=${vendedor.id} chatJid=${chatJid} jidsChecked=${Array.from(jidsToCheck).join(',')} merged=${merged.length} returned=${messages.length} lidMapSize=${session.lidMap.size}${messages.length > 0 && merged.length === 0 ? ' (from DB)' : ''}`)
    res.json(messages)
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// Diagnóstico da sessão WhatsApp (debug)
app.get('/api/whatsapp/user/debug-session', requireAuth, async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    const session = getUserWhatsAppSession(vendedor.id)
    if (!session) { res.json({ connected: false, message: 'No session' }); return }
    const storeKeys = Array.from(session.messageStore.keys())
    const storeDetails = storeKeys.map(k => ({
      jid: k,
      messageCount: session.messageStore.get(k)?.length || 0,
      lastMsg: (() => {
        const msgs = session.messageStore.get(k) || []
        const last = msgs[msgs.length - 1]
        return last ? { id: last.id, text: last.text?.substring(0, 50), fromMe: last.fromMe, type: last.type, ts: last.timestamp } : null
      })(),
    }))
    res.json({
      connected: session.status === 'connected',
      status: session.status,
      connectedNumber: session.connectedNumber,
      vendedorId: session.vendedorId,
      contactsCount: session.contacts.length,
      chatsCount: session.chats.length,
      storeKeysCount: storeKeys.length,
      storeDetails,
    })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// Verificar se número existe no WhatsApp
app.post('/api/whatsapp/user/check-number', requireAuth, rateLimit(20, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { number } = req.body
  if (!number) {
    res.status(400).json({ exists: false, error: 'Campo obrigatório: number' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ exists: false, error: 'Vendedor não encontrado' }); return }
    const result = await checkNumberOnWhatsApp(vendedor.id, number)
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ exists: false, error: err?.message || 'Erro interno' })
  }
})

// Validar todos os contatos no WhatsApp (em lote)
app.post('/api/whatsapp/user/validate-contacts', requireAuth, rateLimit(5, 300_000), async (req, res) => {
  const userId = (req as any).userId
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }
    const result = await validateContactsOnWhatsApp(vendedor.id)
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro interno' })
  }
})

// Enviar áudio via WhatsApp do vendedor
app.post('/api/whatsapp/user/send-audio', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { number, audioBase64, mimetype, clienteId } = req.body
  if (!number || !audioBase64) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: number, audioBase64' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    const mime = mimetype || 'audio/ogg; codecs=opus'
    const result = await sendUserWhatsAppAudio(vendedor.id, number, audioBase64, mime)
    if (result.success) {
      try {
        const mediaUrl = await db.uploadWhatsAppMedia(Buffer.from(audioBase64, 'base64'), mime)
        await db.insertWhatsAppMessage({
          numero: result.resolvedNumber || formatBrazilianPhone(number),
          clienteId: clienteId || undefined,
          vendedorId: vendedor.id,
          direcao: 'enviada',
          mensagem: '🎙️ [Áudio]',
          tipo: 'audio',
          mediaUrl: mediaUrl || undefined,
          mimetype: mime,
        })
      } catch { /* non-critical */ }
    }
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// Enviar imagem via WhatsApp do vendedor
app.post('/api/whatsapp/user/send-image', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { number, imageBase64, mimetype, caption, clienteId } = req.body
  if (!number || !imageBase64) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: number, imageBase64' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    const mime = mimetype || 'image/jpeg'
    const result = await sendUserWhatsAppImage(vendedor.id, number, imageBase64, mime, caption)
    let uploadedMediaUrl: string | undefined
    if (result.success) {
      try {
        const mediaUrl = await db.uploadWhatsAppMedia(Buffer.from(imageBase64, 'base64'), mime)
        uploadedMediaUrl = mediaUrl || undefined
        await db.insertWhatsAppMessage({
          numero: result.resolvedNumber || formatBrazilianPhone(number),
          clienteId: clienteId || undefined,
          vendedorId: vendedor.id,
          direcao: 'enviada',
          mensagem: caption ? `📷 [Imagem] ${caption}` : '📷 [Imagem]',
          tipo: 'image',
          mediaUrl: uploadedMediaUrl,
          mimetype: mime,
        })
      } catch { /* non-critical */ }
    }
    res.json({ ...result, mediaUrl: uploadedMediaUrl })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// Enviar documento/arquivo (PDF, planilha, etc.) via WhatsApp do vendedor
app.post('/api/whatsapp/user/send-document', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { number, fileBase64, fileName, mimetype, caption, clienteId } = req.body || {}
  if (!number || !fileBase64) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: number, fileBase64' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }
    const mime = mimetype || 'application/octet-stream'
    const safeName = fileName || 'arquivo'
    const result = await sendUserWhatsAppDocument(vendedor.id, number, fileBase64, safeName, mime, caption)
    let uploadedMediaUrl: string | undefined
    if (result.success) {
      try {
        const mediaUrl = await db.uploadWhatsAppMedia(Buffer.from(fileBase64, 'base64'), mime, safeName)
        uploadedMediaUrl = mediaUrl || undefined
        await db.insertWhatsAppMessage({
          numero: result.resolvedNumber || formatBrazilianPhone(number),
          clienteId: clienteId || undefined,
          vendedorId: vendedor.id,
          direcao: 'enviada',
          mensagem: caption ? `📎 ${safeName} — ${caption}` : `📎 ${safeName}`,
          tipo: 'document',
          mediaUrl: uploadedMediaUrl,
          fileName: safeName,
          mimetype: mime,
        })
      } catch { /* non-critical */ }
    }
    res.json({ ...result, mediaUrl: uploadedMediaUrl, fileName: safeName })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// ─── Voz WhatsApp (Wavoip): conta mestre única da empresa + provisionamento 100% automático por vendedor ───
app.get('/api/whatsapp/wavoip-master/status', requireAuth, requireGerente, async (_req, res) => {
  try {
    const jwt = await getMasterWavoipJwt()
    res.json({ configured: !!jwt })
  } catch (err: any) {
    res.status(500).json({ configured: false, error: err?.message })
  }
})

app.post('/api/whatsapp/wavoip-master', requireAuth, requireGerente, async (req, res) => {
  try {
    const { email, password, jwt } = req.body || {}
    if (jwt && String(jwt).trim()) {
      await saveMasterWavoipJwt(String(jwt).trim())
      const attached = await attachWavoipAllConnectedSessions()
      res.json({ success: true, configured: true, attachedSessions: attached })
      return
    }
    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Informe o e-mail e a senha da conta Wavoip.' })
      return
    }
    const loginRes = await loginWavoipMasterAccount(String(email), String(password))
    if (!loginRes.success) {
      res.status(400).json(loginRes)
      return
    }
    const attached = await attachWavoipAllConnectedSessions()
    res.json({ success: true, configured: true, attachedSessions: attached })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao conectar conta Wavoip' })
  }
})

app.get('/api/whatsapp/user/wavoip-token', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ error: 'Vendedor não encontrado' }); return }
    const result = await ensureAndAttachSellerWavoip(me.id, me.nome)
    const masterConfigured = !!(await getMasterWavoipJwt())
    res.json({ token: result.token || '', masterConfigured, error: result.error })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro ao buscar token Wavoip' })
  }
})

app.post('/api/whatsapp/user/wavoip-token', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ error: 'Vendedor não encontrado' }); return }
    const token = String(req.body?.token || '').trim()
    const key = `wavoip_token:user_${me.id}`
    if (!token) {
      await supabase.from('whatsapp_session').delete().eq('key', key)
      res.json({ success: true, token: '' })
      return
    }
    const { error } = await supabase
      .from('whatsapp_session')
      .upsert({ key, value: token, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) throw error
    attachWavoipBridgeToSession(me.id, token)
    res.json({ success: true, token })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao salvar token Wavoip' })
  }
})

// IA no WhatsApp pessoal do vendedor
app.post('/api/whatsapp/user/ai', requireAuth, rateLimit(30, 60_000), async (req, res) => {
  const userId = (req as any).userId
  const { message, history } = req.body
  if (!message) {
    res.status(400).json({ success: false, error: 'Campo obrigatório: message' })
    return
  }
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId(userId)
    if (!vendedor) { res.status(404).json({ success: false, error: 'Vendedor não encontrado' }); return }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      res.status(500).json({ success: false, error: 'GEMINI_API_KEY não configurada no servidor' })
      return
    }

    // Build CRM context (same as WhatsApp bot IA)
    const isGerente = vendedor.cargo === 'gerente'
    const clientes = isGerente ? await db.fetchClientes() : await db.fetchClientesByVendedor(vendedor.id)
    const vendedores = await db.fetchVendedores()
    const pedidos = await db.fetchPedidos()
    const interacoes = await db.fetchInteracoes()

    const vMap = new Map<number, string>(vendedores.map((v: any) => [v.id, v.nome]))
    const ativos = clientes.filter((c: any) => c.etapa !== 'perdido')
    const perdidos = clientes.filter((c: any) => c.etapa === 'perdido')
    const valorTotal = ativos.reduce((s: number, c: any) => s + (c.valorEstimado || 0), 0)
    const inativos30 = ativos.filter((c: any) => (c.diasInativo || 0) > 30).length

    const fmtC = (c: any) => [c.razaoSocial, c.nomeFantasia || '', c.cnpj || '', c.etapa, c.score || 0, c.valorEstimado || 0, c.diasInativo || 0, vMap.get(c.vendedorId) || '?', c.contatoNome || '', c.contatoTelefone || '', c.contatoEmail || ''].join('|')

    const top10 = [...ativos].sort((a: any, b: any) => (b.score || 0) - (a.score || 0)).slice(0, 10)

    const ctx = [
      'Voce e a Assistente de IA do CRM Grupo MF Paris. Responda de forma direta e util.',
      `Usuario: ${vendedor.nome} (${vendedor.cargo}). ${isGerente ? 'Visao: TODOS os clientes' : 'Visao: apenas SEUS clientes'}`,
      `Total clientes: ${clientes.length} (${ativos.length} ativos, ${perdidos.length} perdidos). Carteira: R$ ${valorTotal.toLocaleString('pt-BR')}. Inativos +30d: ${inativos30}`,
      `Pedidos: ${pedidos.length} total. Interacoes: ${interacoes.length}`,
      'TOP 10 Score: nome|fantasia|cnpj|etapa|score|valor|diasInativo|vendedor|contato|tel|email',
      ...top10.map((c: any) => fmtC(c)),
      'Amostra clientes (50):',
      ...ativos.slice(0, 50).map((c: any) => fmtC(c)),
      'Responda em portugues do Brasil. Seja direta, sem frases genericas de encerramento. Use dados reais acima.',
    ].join('\n')

    // Build Gemini request with conversation history
    const chatHistory = (history || []).slice(-20)
    const contents = [
      { role: 'user', parts: [{ text: ctx }] },
      { role: 'model', parts: [{ text: 'Entendido, tenho os dados do CRM. Vou responder de forma direta.' }] },
      ...chatHistory.map((m: any) => ({
        role: m.role === 'assistant' ? 'model' as const : 'user' as const,
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ]

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`
    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } }),
    })

    if (!geminiRes.ok) {
      const errText = await geminiRes.text()
      log.error({ error: errText }, 'Erro na Gemini API (WhatsApp user AI)')
      res.status(500).json({ success: false, error: 'Erro ao consultar a IA' })
      return
    }

    const geminiData = await geminiRes.json() as any
    const reply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta da IA.'

    // Log activity
    await db.insertAtividade({
      tipo: 'ia',
      descricao: `IA WhatsApp: ${message.substring(0, 80)}`,
      vendedorNome: vendedor.nome,
    })

    res.json({ success: true, reply })
  } catch (err: any) {
    log.error({ err }, 'Erro no handler IA WhatsApp user')
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

// Gerente: ver todas as sessões de usuários
app.get('/api/whatsapp/user/sessions', requireAuth, requireGerente, (_req, res) => {
  res.json(getAllUserSessions())
})

// ─── WhatsApp SAC (pesquisa de satisfação) ───

app.get('/api/sac/status', requireAuth, async (_req, res) => {
  try {
    const { getSacStatus } = await import('./whatsapp-sac.js')
    res.json(getSacStatus())
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

app.get('/api/sac/qr', requireAuth, async (_req, res) => {
  try {
    const { getSacQr } = await import('./whatsapp-sac.js')
    res.json({ qr: getSacQr() })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

app.post('/api/sac/connect', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  try {
    const { connectSacWhatsApp } = await import('./whatsapp-sac.js')
    connectSacWhatsApp().catch(err => log.error({ err }, 'Falha ao conectar WhatsApp SAC'))
    res.json({ success: true, message: 'Conexão iniciada' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

app.post('/api/sac/disconnect', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  try {
    const { disconnectSacWhatsApp } = await import('./whatsapp-sac.js')
    await disconnectSacWhatsApp()
    res.json({ success: true })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

app.get('/api/sac/config', requireAuth, async (_req, res) => {
  try {
    const { getSacConfig } = await import('./sac.js')
    res.json(await getSacConfig())
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro interno' })
  }
})

app.put('/api/sac/config', requireAuth, requireGerente, rateLimit(10, 60_000), async (req, res) => {
  try {
    const { setSacConfig } = await import('./sac.js')
    await setSacConfig(req.body)
    res.json({ success: true })
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Config inválida' })
  }
})

// ─── Vendedor Histórico (gerente only) ───

app.get('/api/vendedor/:id/historico', requireAuth, requireGerente, async (req, res) => {
  try {
    const vendedorId = parseInt(req.params.id, 10)
    if (isNaN(vendedorId)) { res.status(400).json({ error: 'ID inválido' }); return }

    // Find vendedor name by ID
    const vendedores = await import('./database.js').then(m => m.fetchVendedores())
    const vendedor = vendedores.find((v: any) => v.id === vendedorId)
    if (!vendedor) { res.status(404).json({ error: 'Vendedor não encontrado' }); return }

    const { fetchAtividadesByVendedor } = await import('./database.js')
    const limit = parseInt(req.query.limit as string, 10) || 200
    const atividades = await fetchAtividadesByVendedor(vendedor.nome, limit)
    res.json({ vendedor: { id: vendedor.id, nome: vendedor.nome }, atividades })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar histórico vendedor')
    res.status(500).json({ error: err?.message || 'Erro ao buscar histórico' })
  }
})

// Gerente atualiza login (email) e/ou senha de um vendedor
app.post('/api/vendedores/:id/credentials', requireAuth, requireGerente, rateLimit(10, 60_000), async (req, res) => {
  const vendedorId = Number(req.params.id)
  const { email, senha } = req.body || {}
  if (!vendedorId) { res.status(400).json({ success: false, error: 'ID inválido' }); return }
  if (!email && !senha) { res.status(400).json({ success: false, error: 'Informe email e/ou senha para atualizar' }); return }
  try {
    const db = await import('./database.js')
    await db.updateVendedorCredentials(vendedorId, { email, senha })
    res.json({ success: true })
  } catch (err: any) {
    log.error({ err }, 'Erro ao atualizar credenciais do vendedor')
    res.status(400).json({ success: false, error: err?.message || 'Erro ao atualizar credenciais' })
  }
})

app.get('/api/vendedores/historico', requireAuth, requireGerente, async (req, res) => {
  try {
    const { fetchAllAtividades } = await import('./database.js')
    const limit = parseInt(req.query.limit as string, 10) || 500
    const atividades = await fetchAllAtividades(limit)
    res.json({ atividades })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar histórico geral')
    res.status(500).json({ error: err?.message || 'Erro ao buscar histórico' })
  }
})

// ─── Tempo de Tela ───

app.post('/api/tempo-tela/beat', requireAuth, rateLimit(120, 60_000), async (req, res) => {
  try {
    const userId = (req as any).userId
    const { vendedorId, inicio, fim, duracaoSegundos } = req.body || {}
    if (!vendedorId || !inicio || !fim || !Number.isFinite(duracaoSegundos) || duracaoSegundos <= 0) {
      res.status(400).json({ error: 'Dados de batimento inválidos' })
      return
    }
    const { insertTempoTelaBeat } = await import('./database.js')
    const row = await insertTempoTelaBeat(Number(vendedorId), String(inicio), String(fim), Number(duracaoSegundos))
    res.json({ success: true, data: row })
  } catch (err: any) {
    log.error({ err }, 'Erro ao salvar batimento de tempo de tela')
    res.status(500).json({ error: err?.message || 'Erro ao salvar batimento' })
  }
})

app.get('/api/tempo-tela/relatorio', requireAuth, async (req, res) => {
  try {
    const { fetchTempoTelaPorPeriodo, fetchVendedores } = await import('./database.js')
    const hoje = new Date().toISOString().slice(0, 10)
    const dataInicio = String(req.query.dataInicio || hoje)
    const dataFim = String(req.query.dataFim || hoje)
    const isGerente = reqIsGerente(req)
    const callerVend = reqVendedor(req)
    const [vendedores, batidas] = await Promise.all([
      fetchVendedores(),
      fetchTempoTelaPorPeriodo(dataInicio, dataFim),
    ])
    const map = new Map<number, number>()
    const porDiaMap = new Map<string, number>()
    for (const b of batidas) {
      if (!isGerente && callerVend && b.vendedor_id !== callerVend.id) continue
      const total = map.get(b.vendedor_id) || 0
      map.set(b.vendedor_id, total + b.duracao_segundos)
      const dia = String(b.inicio || '').slice(0, 10)
      if (dia) {
        const k = `${b.vendedor_id}|${dia}`
        porDiaMap.set(k, (porDiaMap.get(k) || 0) + b.duracao_segundos)
      }
    }
    const relatorio = vendedores
      .filter(v => isGerente ? v.ativo !== false : (callerVend ? v.id === callerVend.id : false))
      .map(v => ({
        vendedorId: v.id,
        nome: v.nome,
        totalSegundos: map.get(v.id) || 0,
      }))
      .sort((a, b) => b.totalSegundos - a.totalSegundos)
    const porDia = Array.from(porDiaMap.entries()).map(([k, seg]) => {
      const [vId, dia] = k.split('|')
      return { vendedorId: Number(vId), data: dia, totalSegundos: seg }
    })
    res.json({ periodo: { dataInicio, dataFim }, relatorio, porDia })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar relatório de tempo de tela')
    res.status(500).json({ error: err?.message || 'Erro ao buscar relatório' })
  }
})

// ─── Fase 3 · Item 9: Agente de IA para Auditoria de Tarefas e Cadastro ───

// Disparo pós-salvamento (não bloqueia o vendedor e não retorna classificação ao vendedor)
app.post('/api/ia/auditar-registro', requireAuth, rateLimit(120, 60_000), async (req, res) => {
  const { tipo, tarefaId, clienteId, campo, justificativa } = req.body || {}
  const callerVend = reqVendedor(req)
  res.json({ queued: true })
  try {
    if (tipo === 'tarefa' && tarefaId) {
      await auditarTarefaFinalizada(Number(tarefaId))
    } else if (tipo === 'cadastro' && clienteId && campo && justificativa) {
      await auditarJustificativaCadastro({
        clienteId: Number(clienteId),
        campo: String(campo),
        justificativa: String(justificativa),
        vendedorId: callerVend?.id,
      })
    }
  } catch (err) {
    log.warn({ err }, 'Erro assíncrono na auditoria IA pós-salvamento')
  }
})

// Visibilidade exclusiva do gestor (vendedor nunca vê nenhuma classificação)
app.get('/api/ia/auditoria', requireAuth, requireGerente, async (_req, res) => {
  try {
    const registros = await listarAuditoriasIA()
    res.json({ registros })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro ao listar auditorias IA' })
  }
})

app.post('/api/ia/auditar-rodada', requireAuth, requireGerente, async (_req, res) => {
  try {
    const auditados = await rodarAuditoriaIADiaria(50)
    const registros = await listarAuditoriasIA()
    res.json({ auditados, registros })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro na rodada de auditoria IA' })
  }
})

// ─── Roleplay ───

app.post('/api/roleplay/sessao', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId
    const { vendedorId, modulo, perfilId, perfilNome, mensagens, duracaoSegundos, nota, feedback } = req.body || {}
    if (!vendedorId || !mensagens) {
      res.status(400).json({ error: 'Dados da sessão inválidos' })
      return
    }
    const { insertRoleplaySession } = await import('./database.js')
    const row = await insertRoleplaySession(Number(vendedorId), {
      modulo: String(modulo || ''),
      perfilId: String(perfilId || ''),
      perfilNome: String(perfilNome || ''),
      mensagens: Array.isArray(mensagens) ? mensagens : [],
      duracaoSegundos: Number(duracaoSegundos || 0),
      nota: nota == null ? null : Number(nota),
      feedback,
    })
    res.json({ success: true, data: row })
  } catch (err: any) {
    log.error({ err }, 'Erro ao salvar sessão de roleplay')
    res.status(500).json({ error: err?.message || 'Erro ao salvar sessão' })
  }
})

app.get('/api/roleplay/historico', requireAuth, async (req, res) => {
  try {
    const vendedorId = parseInt(req.query.vendedorId as string, 10)
    if (isNaN(vendedorId)) { res.status(400).json({ error: 'ID inválido' }); return }
    const me = reqVendedor(req)
    if (!reqIsGerente(req) && vendedorId !== me?.id) {
      res.status(403).json({ error: 'Acesso restrito ao próprio histórico' })
      return
    }
    const { fetchRoleplaySessionsByVendedor } = await import('./database.js')
    const sessoes = await fetchRoleplaySessionsByVendedor(vendedorId)
    res.json({ sessoes })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar histórico de roleplay')
    res.status(500).json({ error: err?.message || 'Erro ao buscar histórico' })
  }
})

app.get('/api/roleplay/historico/gerente', requireAuth, requireGerente, async (req, res) => {
  try {
    const { fetchAllRoleplaySessions, fetchVendedores } = await import('./database.js')
    const [sessoes, vendedores] = await Promise.all([fetchAllRoleplaySessions(), fetchVendedores()])
    const vMap = new Map(vendedores.map(v => [v.id, v]))
    const enriched = sessoes.map(s => ({
      ...s,
      vendedor_nome: vMap.get(s.vendedor_id)?.nome || '',
      vendedor_email: vMap.get(s.vendedor_id)?.email || '',
    }))
    res.json({ sessoes: enriched })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar histórico de roleplay do gerente')
    res.status(500).json({ error: err?.message || 'Erro ao buscar histórico' })
  }
})

// ─── Config Routes (somente gerente) ───

app.get('/api/config', requireAuth, requireGerente, async (req, res) => {
  try {
    const cfg = await loadConfig()
    const waStatus = getWhatsAppStatus()
    res.json({
      emailHost: cfg.emailHost,
      emailPort: cfg.emailPort,
      emailUser: cfg.emailUser,
      emailPass: cfg.emailPass ? '••••••••' : '',
      emailFrom: cfg.emailFrom,
      emailImapHost: cfg.emailImapHost,
      emailImapPort: cfg.emailImapPort,
      emailImapUser: cfg.emailImapUser,
      emailImapPass: cfg.emailImapPass ? '••••••••' : '',
      emailImapSecure: cfg.emailImapSecure,
      whatsappNumero: waStatus.connected ? waStatus.number : (cfg.whatsappNumero || ''),
      whatsappConnected: waStatus.connected,
    })
  } catch (err: any) {
    log.error({ err }, 'Erro ao carregar config')
    res.status(500).json({ success: false, error: err?.message || 'Erro ao carregar configuração' })
  }
})

app.post('/api/config', requireAuth, requireGerente, rateLimit(10, 60_000), async (req, res) => {
  const {
    emailHost,
    emailPort,
    emailUser,
    emailPass,
    emailFrom,
    emailImapHost,
    emailImapPort,
    emailImapUser,
    emailImapPass,
    emailImapSecure,
  } = req.body

  try {
    const updates: any = {}
    if (emailHost !== undefined) updates.emailHost = emailHost
    if (emailPort !== undefined) updates.emailPort = parseInt(emailPort, 10) || 587
    if (emailUser !== undefined) updates.emailUser = emailUser
    // Só atualiza a senha se não for o placeholder
    if (emailPass !== undefined && emailPass !== '••••••••') updates.emailPass = emailPass
    if (emailFrom !== undefined) updates.emailFrom = emailFrom
    if (emailImapHost !== undefined) updates.emailImapHost = emailImapHost
    if (emailImapPort !== undefined) updates.emailImapPort = parseInt(emailImapPort, 10) || 993
    if (emailImapUser !== undefined) updates.emailImapUser = emailImapUser
    if (emailImapPass !== undefined && emailImapPass !== '••••••••') updates.emailImapPass = emailImapPass
    if (emailImapSecure !== undefined) updates.emailImapSecure = !!emailImapSecure

    const saved = await saveConfig(updates)

    // Recarregar transporter de email com novas configs
    const emailOk = await reloadEmail()

    res.json({
      success: true,
      emailConfigured: emailOk,
      config: {
        emailHost: saved.emailHost,
        emailPort: saved.emailPort,
        emailUser: saved.emailUser,
        emailPass: saved.emailPass ? '••••••••' : '',
        emailFrom: saved.emailFrom,
        emailImapHost: saved.emailImapHost,
        emailImapPort: saved.emailImapPort,
        emailImapUser: saved.emailImapUser,
        emailImapPass: saved.emailImapPass ? '••••••••' : '',
        emailImapSecure: saved.emailImapSecure,
      }
    })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao salvar configurações' })
  }
})

// ─── Email Routes (protegidos por auth) ───

// ─── Caixa de E-mail Pessoal por Vendedor/Gerente (IMAP + SMTP individual criptografado) ───
app.get('/api/email/user/infer-servers', requireAuth, (req, res) => {
  const email = String(req.query.email || '').trim()
  res.json(inferEmailServers(email))
})

app.get('/api/email/user/status', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ connected: false, unreadCount: 0, outboxCount: 0 }); return }
    const force = req.query.force === '1'
    const status = await getUserEmailStatus(me.id, force)
    res.json(status)
  } catch (err: any) {
    res.status(500).json({ connected: false, unreadCount: 0, outboxCount: 0, error: err?.message })
  }
})

app.post('/api/email/user/connect', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Vendedor não encontrado' }); return }
    const { email, displayName, password, smtpHost, smtpPort, smtpSecure, imapHost, imapPort, imapSecure } = req.body || {}
    const result = await connectAndSaveUserEmail(me.id, {
      email,
      displayName: displayName || me.nome,
      password,
      smtpHost,
      smtpPort: smtpPort ? Number(smtpPort) : undefined,
      smtpSecure,
      imapHost,
      imapPort: imapPort ? Number(imapPort) : undefined,
      imapSecure,
    })
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao conectar conta de e-mail' })
  }
})

app.post('/api/email/user/disconnect', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Vendedor não encontrado' }); return }
    await disconnectUserEmail(me.id)
    res.json({ success: true })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao desconectar e-mail' })
  }
})

app.get('/api/email/user/messages', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, items: [] }); return }
    const folderRaw = String(req.query.folder || 'inbox')
    const folder = (folderRaw === 'sent' || folderRaw === 'outbox' ? folderRaw : 'inbox') as 'inbox' | 'sent' | 'outbox'
    const result = await listUserFolderEmails(me.id, {
      folder,
      search: req.query.search ? String(req.query.search) : undefined,
      clienteEmail: req.query.clienteEmail ? String(req.query.clienteEmail) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 40,
    })
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, items: [], error: err?.message || 'Erro ao listar e-mails' })
  }
})

app.get('/api/email/user/message-detail', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const folderRaw = String(req.query.folder || 'inbox')
    const folder = (folderRaw === 'sent' || folderRaw === 'outbox' ? folderRaw : 'inbox') as 'inbox' | 'sent' | 'outbox'
    const id = String(req.query.id || '')
    const uid = req.query.uid ? Number(req.query.uid) : undefined
    const result = await readUserEmailDetail(me.id, { id, uid, folder })
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao abrir e-mail' })
  }
})

app.post('/api/email/user/outbox', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const { id, to, cc, subject, body, attachments } = req.body || {}
    const item = await saveUserDraftOrOutbox(me.id, {
      id,
      to: String(to || ''),
      cc: cc ? String(cc) : undefined,
      subject: String(subject || ''),
      bodyText: String(body || ''),
      status: 'draft',
      attachments: Array.isArray(attachments) ? attachments : undefined,
    })
    res.json({ success: true, item })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao salvar na Caixa de Saída' })
  }
})

app.delete('/api/email/user/outbox/:id', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    await deleteUserOutboxItem(me.id, req.params.id)
    res.json({ success: true })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao remover item' })
  }
})

app.get('/api/email/user/signature', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const signature = await getUserEmailSignature(me.id)
    res.json({ success: true, signature })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao carregar assinatura' })
  }
})

app.put('/api/email/user/signature', requireAuth, async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const result = await saveUserEmailSignature(me.id, req.body || {})
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao salvar assinatura' })
  }
})

app.post('/api/email/user/send', requireAuth, rateLimit(20, 60_000), async (req, res) => {
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const { outboxId, to, cc, subject, body, inReplyTo, clienteId, attachments } = req.body || {}
    const result = await sendUserPersonalEmail(me.id, {
      outboxId,
      to: String(to || ''),
      cc: cc ? String(cc) : undefined,
      subject: String(subject || ''),
      body: String(body || ''),
      inReplyTo: inReplyTo ? String(inReplyTo) : undefined,
      clienteId: clienteId ? Number(clienteId) : undefined,
      attachments: Array.isArray(attachments) ? attachments : undefined,
    })
    res.json(result)
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao enviar e-mail' })
  }
})

app.get('/api/email/status', requireAuth, (_req, res) => {
  res.json(getEmailStatus())
})

app.post('/api/email/test', requireAuth, requireGerente, rateLimit(5, 60_000), async (_req, res) => {
  // Force reload config from DB before testing
  await reloadEmail()
  const result = await testEmailConnection()
  res.json(result)
})

app.post('/api/email/send', requireAuth, rateLimit(15, 60_000), async (req, res) => {
  const { to, subject, body, clienteId, vendedorNome } = req.body

  if (!to || !subject || !body) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: to, subject, body' })
    return
  }

  const result = await sendEmail({ to, subject, body, clienteId, vendedorNome })
  res.json(result)
})

app.post('/api/email/send-template', requireAuth, rateLimit(15, 60_000), async (req, res) => {
  const { templateId, to, clienteId, vendedorNome } = req.body

  if (!templateId || !to || !clienteId || !vendedorNome) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: templateId, to, clienteId, vendedorNome' })
    return
  }

  const result = await sendTemplateEmail({ templateId, to, clienteId, vendedorNome })
  res.json(result)
})

app.get('/api/email/inbox', requireAuth, rateLimit(30, 60_000), async (req, res) => {
  const clienteEmail = String(req.query.clienteEmail || '').trim()
  const limit = Number(req.query.limit || 30)
  if (!clienteEmail) {
    res.status(400).json({ success: false, error: 'Parâmetro obrigatório: clienteEmail' })
    return
  }
  if (!reqIsGerente(req)) {
    const dono = await donoClientePorEmail(clienteEmail)
    if (dono != null && dono !== reqVendedor(req)?.id) {
      res.status(403).json({ success: false, error: 'Cliente fora da sua carteira' })
      return
    }
  }
  const result = await fetchInboxEmails({ clienteEmail, limit })
  res.json(result)
})

// ─── Bulk Dispatch Routes (disparo em massa) ───

app.post('/api/bulk/send', requireAuth, rateLimit(5, 60_000), async (req, res) => {
  const { canal, subject, body, templateId, targets, vendedorNome, delayMs } = req.body
  const userId = (req as any).userId

  if (!canal || !targets || !Array.isArray(targets) || targets.length === 0) {
    res.status(400).json({ success: false, error: 'Campos obrigatórios: canal, targets[]' })
    return
  }
  if (!['email', 'whatsapp'].includes(canal)) {
    res.status(400).json({ success: false, error: 'Canal deve ser "email" ou "whatsapp"' })
    return
  }
  if (!body && !templateId) {
    res.status(400).json({ success: false, error: 'Informe body ou templateId' })
    return
  }
  if (targets.length > 500) {
    res.status(400).json({ success: false, error: 'Máximo 500 destinatários por lote' })
    return
  }

  const db = await import('./database.js')
  const vendedor = await db.getVendedorByAuthId(userId)
  if (!vendedor) {
    res.status(404).json({ success: false, error: 'Vendedor não encontrado' })
    return
  }

  const batchId = startBulkDispatch({
    canal, subject, body: body || '', templateId, targets,
    vendedorId: vendedor.id,
    vendedorNome: vendedorNome || vendedor.nome || 'Sistema',
    delayMs,
  })

  res.json({ success: true, batchId })
})

app.get('/api/bulk/status/:batchId', requireAuth, (req, res) => {
  const batch = getBatchStatus(req.params.batchId)
  if (!batch) { res.status(404).json({ error: 'Batch não encontrado' }); return }
  if (!reqIsGerente(req) && batch.vendedorId !== reqVendedor(req)?.id) {
    res.status(403).json({ error: 'Acesso restrito ao dono do disparo' })
    return
  }
  res.json(batch)
})

app.get('/api/bulk/batches', requireAuth, (req, res) => {
  if (reqIsGerente(req)) { res.json(getAllBatches()); return }
  const me = reqVendedor(req)
  res.json(me ? getBatchesByVendedor(me.id) : [])
})

app.post('/api/bulk/cancel/:batchId', requireAuth, (req, res) => {
  const batch = getBatchStatus(req.params.batchId)
  if (batch && !reqIsGerente(req) && batch.vendedorId !== reqVendedor(req)?.id) {
    res.status(403).json({ error: 'Acesso restrito ao dono do disparo' })
    return
  }
  const ok = cancelBatch(req.params.batchId)
  res.json({ success: ok })
})

// ─── Twilio VOIP Routes ───
// Config routes require gerente auth; token requires any auth; voice/callbacks are public (Twilio calls them)
// twilioRouter espera path relativo (/config, /token...): reescreve req.url antes de delegar
const twilioForward = (req: any, res: any, next: any) => {
  req.url = (req.originalUrl || req.url).replace(/^\/api\/twilio/, '') || '/'
  twilioRouter(req, res, next)
}
app.get('/api/twilio/config', requireAuth, requireGerente, twilioForward)
app.post('/api/twilio/config', requireAuth, requireGerente, twilioForward)
app.post('/api/twilio/auto-setup', requireAuth, requireGerente, twilioForward)
app.post('/api/twilio/token', requireAuth, twilioForward)
app.get('/api/twilio/recording/:callSid', requireAuth, twilioForward)
// Valida a assinatura X-Twilio-Signature quando o Auth Token está configurado.
// Sem credenciais configuradas, mantém o comportamento anterior (webhook ainda não em uso).
const validateTwilioWebhook = async (req: any, res: any, next: any) => {
  try {
    const cfg = await loadConfig()
    if (!cfg.twilioAuthToken) return next()
    const signature = req.headers['x-twilio-signature'] as string | undefined
    if (!signature) { res.status(403).send('Assinatura Twilio ausente'); return }
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https'
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || ''
    const url = `${proto}://${host}${req.originalUrl || req.url}`
    const params = (req.body && typeof req.body === 'object') ? req.body : {}
    if (!twilio.validateRequest(cfg.twilioAuthToken, signature, url, params)) {
      res.status(403).send('Assinatura Twilio inválida')
      return
    }
    next()
  } catch (err) {
    log.error({ err }, 'Erro ao validar assinatura Twilio')
    res.status(500).send()
  }
}
// Public endpoints (Twilio webhooks)
app.post('/api/twilio/voice', validateTwilioWebhook, twilioForward)
app.post('/api/twilio/recording-callback', validateTwilioWebhook, twilioForward)
app.post('/api/twilio/status-callback', validateTwilioWebhook, twilioForward)
// Voice AI — Twilio posts here when someone calls the number
app.use('/api/twilio/voice-ai', validateTwilioWebhook, twilioVoiceAiRouter)

// ─── TTS (Text-to-Speech neural) ───
// GET /api/tts/status é público; POST /api/tts requer auth (verificado internamente)
app.use('/api/tts', ttsRouter)

// ─── TTS Otimizado (Fase 1) ───
// Cache de áudios comuns e otimizações para reduzir delay
app.use('/api/tts-optimized', requireAuth, ttsOptimizedRouter)

// ─── Gemini Streaming (Fase 2) ───
// Streaming de respostas para reduzir delay ainda mais
app.use('/api/gemini-stream', requireAuth, geminiStreamRouter)

// ─── TTS WebSocket (Fase 2) ───
// Streaming de áudio via WebSocket para delay mínimo
app.use('/api/tts-websocket', requireAuth, ttsWebSocketRouter)

// ─── Sync individual de cliente → Omie (qualquer usuário logado que cadastre cliente) ───
app.post('/api/omie/sync/cliente/:id', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  try {
    const clienteId = Number(req.params.id)
    if (!clienteId) { res.status(400).json({ success: false, error: 'ID inválido' }); return }
    const { syncPushSingleCliente } = await import('./omie/sync.js')
    const result = await syncPushSingleCliente(clienteId)
    res.json(result)
  } catch (err: any) {
    log.error({ err }, 'Erro ao enviar cliente ao Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Omie ERP Routes (protegidos por auth + gerente) ───
// Documentos fiscais do pedido: vendedores podem acessar (service restringe ao próprio pedido)
app.use('/api/omie', requireAuth, omieDocsRouter)
app.use('/api/omie', requireAuth, requireGerente, omieRouter)
app.use('/api/places', requireAuth, placesRouter)
app.use('/api/trafico', requireAuth, requireGerente, traficoRouter)
app.use('/api/leads-rf', requireAuth, leadsRfRouter)
app.use('/api/motor-ia', motorIaRouter)
app.use('/api/vendedores', requireAuth, requireGerente, vendedoresRouter)
app.use('/api/missoes', missoesRouter)

// Execução manual de automação (botão 'Executar agora')
app.post('/api/automacoes/:id/executar', requireAuth, async (req, res) => {
  try {
    const r = await executarAutomacaoManual(String(req.params.id), req.body?.clienteId ? Number(req.body.clienteId) : null)
    res.json({ success: r.ok, error: r.erro })
  } catch (err: any) { res.status(500).json({ success: false, error: err.message }) }
})

// Item 5: Criação de proposta com proteção contra duplo clique / envio duplicado no servidor
const propostaLocks = new Map<number, Promise<any>>()
app.post('/api/propostas', requireAuth, async (req, res) => {
  const b = req.body || {}
  const clienteId = Number(b.clienteId)
  if (!Number.isFinite(clienteId) || clienteId <= 0) {
    res.status(400).json({ success: false, error: 'clienteId inválido' })
    return
  }
  // Vendedor só pode criar proposta para cliente da própria carteira
  const me = reqVendedor(req)
  if (!reqIsGerente(req)) {
    const ok = me ? await clientePertenceAoVendedor(clienteId, me.id) : false
    if (!ok) { res.status(403).json({ success: false, error: 'Cliente fora da sua carteira' }); return }
  }
  const anterior = propostaLocks.get(clienteId) || Promise.resolve()
  const tarefa = anterior.catch(() => {}).then(async () => {
    const totalValor = Number(b.totalValor || 0)
    const itens = Array.isArray(b.itens) ? b.itens : []
    const assinaturaItens = JSON.stringify(itens.map((i: any) => ({ p: i.produtoId, q: i.quantidade, v: i.preco })))

    const { data: recentes } = await supabase
      .from('propostas')
      .select('*')
      .eq('cliente_id', clienteId)
      .order('criado_em', { ascending: false })
      .limit(3)

    const duplicada = (recentes || []).find((r: any) => {
      if (Number(r.total_valor || 0) !== totalValor) return false
      if ((r.frete || null) !== (b.frete || null)) return false
      if ((r.pagamento || null) !== (b.pagamento || null)) return false
      const rAssinatura = JSON.stringify((r.itens || []).map((i: any) => ({ p: i.produtoId, q: i.quantidade, v: i.preco })))
      return rAssinatura === assinaturaItens
    })
    if (duplicada) return { row: duplicada, deduplicated: true }

    const { data, error } = await supabase
      .from('propostas')
      .insert({
        numero: String(b.numero || `PROP-${Date.now().toString().slice(-6)}`),
        cliente_id: clienteId,
        vendedor_nome: me?.nome || String(b.vendedorNome || 'Vendedor'),
        itens,
        observacoes: b.observacoes || '',
        frete: b.frete || null,
        pagamento: b.pagamento || null,
        total_valor: totalValor,
        criado_em: b.criadoEm || new Date().toISOString(),
        tipo: b.tipo || null,
        desconto: Number(b.desconto) || 0,
        descarga: b.descarga || null,
        valor_descarga: b.valorDescarga != null ? Number(b.valorDescarga) : null,
        frete_valor_kg: b.freteValorKg != null ? Number(b.freteValorKg) : null,
      })
      .select()
      .single()
    if (error) throw error
    return { row: data, deduplicated: false }
  })
  propostaLocks.set(clienteId, tarefa)
  try {
    const out = await tarefa
    res.json({ success: true, data: out.row, deduplicated: out.deduplicated })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao salvar proposta' })
  } finally {
    if (propostaLocks.get(clienteId) === tarefa) propostaLocks.delete(clienteId)
  }
})
app.use('/api/maps', requireAuth, mapsRouter)

// ─── Academia de Candidatos (links temporários, sem login no CRM) ───
// Ordem importa: /gerente primeiro para não cair no router público
app.use('/api/academia/gerente', requireAuth, requireGerente, academiaGerenteRouter)
app.use('/api/academia', rateLimit(30, 60_000), academiaCandidatoRouter)

// ─── Editar / Reenviar pedido (substitui itens_pedido via service_role sem duplicar linhas por RLS) ───
app.put('/api/pedidos/:id/editar', requireAuth, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ error: 'ID inválido' }); return }

  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ error: 'Acesso negado' }); return }

    const { data: pedAtual, error: pedErr } = await supabase
      .from('pedidos')
      .select('*')
      .eq('id', pedidoId)
      .single()
    if (pedErr || !pedAtual) { res.status(404).json({ error: 'Pedido não encontrado' }); return }

    if (me.cargo !== 'gerente' && Number(pedAtual.vendedor_id) !== me.id) {
      res.status(403).json({ error: 'Sem permissão para editar este pedido' })
      return
    }
    if (pedAtual.omie_codigo) {
      res.status(400).json({ error: 'Pedido já integrado ao Omie não pode ter itens substituídos por aqui.' })
      return
    }

    const { observacoes, formaPagamento, tipoFrete, itens, reenviar, desconto, descarga, valorDescarga, freteValorKg } = req.body || {}
    const campos: Record<string, any> = {}
    if (observacoes !== undefined) campos.observacoes = observacoes
    if (formaPagamento !== undefined) campos.forma_pagamento = formaPagamento
    if (tipoFrete !== undefined) campos.tipo_frete = tipoFrete
    // Lote nova tela de negociação: campos de desconto/descarga
    if (desconto !== undefined) campos.desconto = Number(desconto) || 0
    if (descarga !== undefined) campos.descarga = descarga
    if (valorDescarga !== undefined) campos.valor_descarga = valorDescarga != null ? String(valorDescarga) : null
    if (freteValorKg !== undefined) campos.frete_valor_kg = freteValorKg != null ? String(freteValorKg) : null

    let itensRows: any[] | null = null
    if (itens !== undefined) {
      if (!Array.isArray(itens) || itens.length === 0) {
        res.status(400).json({ error: 'Pedido não pode ser salvo sem itens' })
        return
      }
      const itemInvalido = itens.find((i: any) => !i?.produtoId || Number(i?.quantidade || 0) <= 0 || Number(i?.preco ?? -1) < 0)
      if (itemInvalido) {
        res.status(400).json({ error: 'Todos os itens precisam ter produto, quantidade maior que zero e preço válido' })
        return
      }
      itensRows = itens.map((i: any) => ({
        produto_id: i.produtoId,
        nome_produto: i.nomeProduto,
        sku: i.sku || '',
        unidade: i.unidade || 'kg',
        preco: Number(i.preco || 0),
        quantidade: Number(i.quantidade || 0),
      }))
    }

    const { data: rpcData, error: rpcErr } = await supabase.rpc('update_pedido_itens_atomico_v2', {
      p_pedido_id: pedidoId,
      p_campos: campos,
      p_itens: itensRows,
      p_reenviar: Boolean(reenviar),
    })
    if (rpcErr) {
      const msg = rpcErr.message || 'Erro ao editar pedido'
      const status = /sem itens|inválid|difere|não pode/i.test(msg) ? 400 : 500
      res.status(status).json({ error: msg })
      return
    }

    res.json({ success: true, pedido: rpcData?.pedido, itens: rpcData?.itens || [] })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao editar/reenviar pedido')
    res.status(500).json({ error: err?.message || 'Erro ao editar pedido' })
  }
})


// Item 2b (dez/2026): vendedor retira o pedido da fila de aprovacao.
// NAO cancela: mesmo numero, status 'retirado', volta a ser editavel.
app.post('/api/pedidos/:id/retirar-aprovacao', requireAuth, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ error: 'ID inválido' }); return }
  try {
    const me = reqVendedor(req)
    if (!me) { res.status(403).json({ error: 'Acesso negado' }); return }
    const { data: ped, error: pedErr } = await supabase.from('pedidos').select('*').eq('id', pedidoId).single()
    if (pedErr || !ped) { res.status(404).json({ error: 'Pedido não encontrado' }); return }
    if (me.cargo !== 'gerente' && Number(ped.vendedor_id) !== me.id) { res.status(403).json({ error: 'Sem permissão' }); return }
    if (ped.status !== 'enviado') { res.status(400).json({ error: 'Pedido não está aguardando aprovação' }); return }
    const { data: atualizado, error: upErr } = await supabase.from('pedidos').update({ status: 'retirado' }).eq('id', pedidoId).select().single()
    if (upErr) { res.status(500).json({ error: upErr.message }); return }
    res.json({ success: true, pedido: atualizado })
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erro ao retirar pedido' })
  }
})

// ─── Pedido → Omie (automático ao aprovar) ───

/**
 * Item 16: ao confirmar/aprovar um pedido (venda ou amostra/bonificação), cada produto
 * do pedido que ainda não estiver em "Produtos de interesse" do cliente entra
 * automaticamente, com consumo mensal em branco (nenhuma entrada em produtos_quantidades_mensais).
 * - Produto já existente: não duplica, não altera consumo.
 * - Matching pelo nome normalizado (itens_pedido guardam nome_produto; produtos_interesse é string[]).
 * - Histórico do cliente: "Produto de interesse incluído pelo pedido PED-XXXXX".
 */
async function incluirProdutosInteresseDoPedido(pedidoId: number): Promise<void> {
  const { data: pedido } = await supabase
    .from('pedidos')
    .select('id, numero, cliente_id, status')
    .eq('id', pedidoId)
    .single()
  if (!pedido || !pedido.cliente_id) return
  // Só inclui se o pedido continua confirmado (recusado/cancelado/revertido não inclui nada)
  if (pedido.status !== 'confirmado') return

  const { data: itens } = await supabase
    .from('itens_pedido')
    .select('nome_produto')
    .eq('pedido_id', pedidoId)
  const nomesItens = Array.from(new Set(
    (itens || []).map(i => String(i.nome_produto || '').trim()).filter(n => n.length > 0)
  ))
  if (nomesItens.length === 0) return

  const { data: cliente } = await supabase
    .from('clientes')
    .select('id, produtos_interesse')
    .eq('id', pedido.cliente_id)
    .single()
  if (!cliente) return

  const atuais: string[] = Array.isArray(cliente.produtos_interesse) ? cliente.produtos_interesse : []
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  const existentesNorm = new Set(atuais.map(norm))
  const novos = nomesItens.filter(n => !existentesNorm.has(norm(n)))
  if (novos.length === 0) return

  const novaLista = [...atuais, ...novos]
  const { error: upErr } = await supabase
    .from('clientes')
    .update({ produtos_interesse: novaLista })
    .eq('id', pedido.cliente_id)
  if (upErr) {
    log.warn({ upErr, pedidoId }, 'Erro ao atualizar produtos_interesse do cliente')
    return
  }

  // Histórico do cliente — um registro por produto incluído
  const agora = new Date().toISOString()
  for (const nome of novos) {
    try {
      await supabase.from('interacoes').insert({
        cliente_id: pedido.cliente_id,
        tipo: 'nota',
        data: agora,
        assunto: `Produto de interesse incluído pelo pedido ${pedido.numero}`,
        descricao: `Produto de interesse incluído pelo pedido ${pedido.numero}: ${nome} (consumo mensal em branco — vendedor preenche depois).`,
        automatico: true,
      })
    } catch { /* não-crítico */ }
  }
  log.info({ pedidoId, clienteId: pedido.cliente_id, incluidos: novos.length }, '✅ Produtos de interesse incluídos automaticamente')
}

app.post('/api/pedidos/:id/aprovar', requireAuth, requireGerente, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    // 1. Aprovar pedido no CRM
    const { data: pedido, error: fetchErr } = await supabase
      .from('pedidos')
      .select('status')
      .eq('id', pedidoId)
      .single()

    if (fetchErr || !pedido) {
      res.status(404).json({ success: false, error: 'Pedido não encontrado' })
      return
    }

    const integridade = await validarIntegridadePedido(pedidoId)
    if (!integridade.ok) {
      res.status(409).json({ success: false, error: integridade.error, integridade })
      return
    }

    const authUid = (req as any).userId
    // Converter auth UUID para vendedor.id numérico
    const { data: vendedorData } = await supabase
      .from('vendedores')
      .select('id')
      .eq('auth_id', authUid)
      .single()
    const aprovadoPorId = vendedorData?.id || null

    // Tabela de preço (A/B) escolhida na tela de aprovação — vai para o pedido Omie
    const tabela: 'A' | 'B' | undefined = req.body?.tabela === 'B' ? 'B' : (req.body?.tabela === 'A' ? 'A' : undefined)

    // 1. Atualizar status do pedido (separado da tabela_preco para nao falhar
    //    caso a migration da coluna ainda nao tenha sido aplicada no banco).
    const { error: statusErr } = await supabase
      .from('pedidos')
      .update({
        status: 'confirmado',
        aprovado_por: aprovadoPorId,
        data_aprovacao: new Date().toISOString(),
      })
      .eq('id', pedidoId)

    if (statusErr) {
      res.status(500).json({ success: false, error: statusErr.message })
      return
    }

    // 2. Tentar persistir a tabela escolhida (best-effort — Omie ja recebe via parametro)
    if (tabela) {
      const { error: tabelaErr } = await supabase
        .from('pedidos')
        .update({ tabela_preco: tabela })
        .eq('id', pedidoId)
      if (tabelaErr) {
        log.warn({ pedidoId, erro: tabelaErr.message }, '⚠️ Coluna tabela_preco nao encontrada no banco. Migration pendente? Enviando tabela diretamente ao Omie.')
      }
    }

    // 2. Responder IMEDIATAMENTE ao frontend (não bloquear pelo Omie)
    res.json({ success: true, pedido_aprovado: true, omie: { pending: true } })

    // 3. Enviar ao Omie em background (fire-and-forget)
    onPedidoAprovado(pedidoId, tabela).then(async (omieResult) => {
      try {
        if (omieResult.success) {
          await supabase.from('pedidos').update({ omie_erro: null, omie_codigo: omieResult.omie_codigo || null }).eq('id', pedidoId)
          // Item 16: pedido efetivamente confirmado → produtos do pedido entram
          // automaticamente em "Produtos de interesse" do cliente (consumo em branco).
          // Pedido recusado/cancelado ou rejeitado pelo Omie não inclui nada.
          incluirProdutosInteresseDoPedido(pedidoId).catch((e) => log.warn({ e, pedidoId }, 'Falha ao incluir produtos de interesse (não-crítico)'))
        } else {
          await supabase.from('pedidos').update({
            omie_erro: omieResult.error || 'Erro desconhecido ao enviar para o Omie',
          }).eq('id', pedidoId)
        }
      } catch { /* non-critical */ }
    }).catch((err) => {
      log.error({ err, pedidoId }, 'Erro background Omie após aprovação')
    })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao aprovar pedido')
    res.status(500).json({ success: false, error: err.message })
  }
})

app.post('/api/pedidos/:id/enviar-omie', requireAuth, requireGerente, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const tabela = req.body?.tabela === 'B' ? 'B' : (req.body?.tabela === 'A' ? 'A' : undefined)
    const response = await criarPedidoOmie(pedidoId, tabela)
    try { await supabase.from('pedidos').update({ omie_erro: null }).eq('id', pedidoId) } catch { /* */ }
    res.json({ success: true, omie: response })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao enviar pedido para Omie')
    try { await supabase.from('pedidos').update({ omie_erro: err.message || 'Erro ao enviar para Omie' }).eq('id', pedidoId) } catch { /* */ }
    res.status(500).json({ success: false, error: err.message })
  }
})

app.get('/api/pedidos/:id/status-omie', requireAuth, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const status = await consultarPedidoOmie(pedidoId)
    res.json({ success: true, status })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Cancelar pedido no CRM e no Omie ───

// Backup da base completa — download JSON (somente gerente). Item 3.2 do escopo.
app.get('/api/admin/backup/export', requireAuth, requireGerente, rateLimit(2, 300_000), async (_req, res) => {
  try {
    const dump = await generateBackupDump()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Content-Encoding', 'gzip')
    res.setHeader('Content-Disposition', `attachment; filename="${backupFileName()}"`)
    res.send(gzipSync(dump.json))
    log.info(`💾 Backup exportado manualmente (${dump.tables} tabelas, ${dump.rows} linhas)`)
  } catch (err: any) {
    log.error({ err }, 'Erro ao exportar backup')
    res.status(500).json({ success: false, error: err?.message || 'Erro ao exportar backup' })
  }
})

// ── Protocolo de erro (Anexo I, item 3.3) ──
app.post('/api/protocolos', requireAuth, rateLimit(10, 60_000), async (req, res) => {
  try {
    const { titulo, descricao, severidade } = req.body || {}
    if (!titulo?.trim() || !descricao?.trim()) {
      res.status(400).json({ success: false, error: 'Campos obrigatórios: titulo, descricao' })
      return
    }
    const sev = severidade === 'critico' ? 'critico' : 'normal'
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId((req as any).userId).catch(() => null)
    const p = await createProtocolo({
      titulo, descricao, severidade: sev,
      vendedorId: vendedor?.id ?? null,
      autorNome: vendedor?.nome || 'Usuário',
    })
    res.json({ success: true, protocolo: p })
  } catch (err: any) {
    log.error({ err }, 'Erro ao abrir protocolo')
    res.status(500).json({ success: false, error: err?.message || 'Erro ao abrir protocolo' })
  }
})

// Simulador / Tabela de Preços — GET é público: a página /simulador.html
// (protegida por senha própria) e o painel do CRM leem da mesma fonte.
app.get('/api/simulador/params', async (req, res) => {
  try {
    const { getSimuladorParams } = await import('./simulador.js')
    res.json({ success: true, params: await getSimuladorParams() })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao ler parâmetros' })
  }
})

app.put('/api/simulador/params', requireAuth, requireGerente, async (req, res) => {
  try {
    const { setSimuladorParams } = await import('./simulador.js')
    await setSimuladorParams(req.body?.params)
    res.json({ success: true })
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Erro ao salvar parâmetros' })
  }
})

app.get('/api/protocolos', requireAuth, async (req, res) => {
  try {
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId((req as any).userId).catch(() => null)
    const gerente = vendedor?.cargo === 'gerente'
    const list = await listProtocolos({ gerente, vendedorId: vendedor?.id })
    res.json({ success: true, protocolos: list.map(p => withSla(p)) })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao listar protocolos' })
  }
})

app.patch('/api/protocolos/:numero', requireAuth, requireGerente, async (req, res) => {
  try {
    const { status, resposta } = req.body || {}
    if (status && !['aberto', 'em_atendimento', 'resolvido'].includes(status)) {
      res.status(400).json({ success: false, error: 'Status inválido' })
      return
    }
    const p = await updateProtocolo(req.params.numero, { status, resposta })
    if (!p) { res.status(404).json({ success: false, error: 'Protocolo não encontrado' }); return }
    res.json({ success: true, protocolo: withSla(p) })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao atualizar protocolo' })
  }
})

// ── Ocorrências em pedidos (Anexo I, item 5.7) ──
// Vendedor vê/registra apenas nos próprios pedidos (ou dos seus clientes); gerente vê todos.
app.get('/api/pedidos/:id/ocorrencias', requireAuth, async (req, res) => {
  try {
    const pedidoId = parseInt(req.params.id, 10)
    if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId((req as any).userId).catch(() => null)
    const pedido = await db.getPedidoOwner(pedidoId)
    if (!pedido) { res.status(404).json({ success: false, error: 'Pedido não encontrado' }); return }
    if (vendedor?.cargo !== 'gerente' && pedido.vendedorId !== vendedor?.id) {
      res.status(403).json({ success: false, error: 'Sem permissão para este pedido' })
      return
    }
    res.json({ success: true, ocorrencias: await listOcorrencias(pedidoId) })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Erro ao listar ocorrências' })
  }
})

app.post('/api/pedidos/:id/ocorrencias', requireAuth, rateLimit(20, 60_000), async (req, res) => {
  try {
    const pedidoId = parseInt(req.params.id, 10)
    if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }
    const { tipo, descricao } = req.body || {}
    if (!descricao?.trim()) { res.status(400).json({ success: false, error: 'Campo obrigatório: descricao' }); return }
    const db = await import('./database.js')
    const vendedor = await db.getVendedorByAuthId((req as any).userId).catch(() => null)
    const pedido = await db.getPedidoOwner(pedidoId)
    if (!pedido) { res.status(404).json({ success: false, error: 'Pedido não encontrado' }); return }
    if (vendedor?.cargo !== 'gerente' && pedido.vendedorId !== vendedor?.id) {
      res.status(403).json({ success: false, error: 'Sem permissão para este pedido' })
      return
    }
    const o = await addOcorrencia(pedidoId, {
      tipo: tipo || 'outro',
      descricao,
      autorNome: vendedor?.nome || 'Usuário',
      vendedorId: vendedor?.id ?? null,
    })
    res.json({ success: true, ocorrencia: o })
  } catch (err: any) {
    log.error({ err }, 'Erro ao registrar ocorrência')
    res.status(500).json({ success: false, error: err?.message || 'Erro ao registrar ocorrência' })
  }
})

// ─── Item B.2: Cancelar envio de pedido com falha Omie ───
// a) devolver ao vendedor como recusado (mesma regra da recusa na aprovação)
// b) cancelar pedido (status Cancelado, sem mexer no card)
app.post('/api/pedidos/:id/cancelar-envio', requireAuth, requireGerente, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  const { acao, motivo } = req.body || {}
  if (!motivo || !String(motivo).trim()) {
    res.status(400).json({ success: false, error: 'Motivo é obrigatório' })
    return
  }
  if (acao !== 'devolver' && acao !== 'cancelar') {
    res.status(400).json({ success: false, error: 'Ação inválida (devolver ou cancelar)' })
    return
  }

  try {
    const { data: pedido, error: fetchErr } = await supabase
      .from('pedidos')
      .select('id, numero, status, omie_erro, omie_codigo, cliente_id, vendedor_id, tipo')
      .eq('id', pedidoId)
      .single()
    if (fetchErr || !pedido) { res.status(404).json({ success: false, error: 'Pedido não encontrado' }); return }
    if (!pedido.omie_erro) {
      res.status(400).json({ success: false, error: 'Pedido não está com falha de envio ao Omie' })
      return
    }

    const authUid = (req as any).userId
    const { data: vendedorData } = await supabase.from('vendedores').select('id, nome').eq('auth_id', authUid).single()
    const autorNome = vendedorData?.nome || 'Gerência'
    const agora = new Date().toISOString()

    if (acao === 'cancelar') {
      const { error: upErr } = await supabase.from('pedidos').update({
        status: 'cancelado',
        omie_erro: null,
        motivo_recusa: String(motivo).trim(),
        cancelado_por: autorNome,
        cancelado_em: agora,
      }).eq('id', pedidoId)
      if (upErr) { res.status(500).json({ success: false, error: upErr.message }); return }
    } else {
      // devolver ao vendedor: mesmo efeito da recusa na aprovação — status recusado
      const { error: upErr } = await supabase.from('pedidos').update({
        status: 'recusado',
        omie_erro: null,
        motivo_recusa: String(motivo).trim(),
        cancelado_por: autorNome,
        cancelado_em: agora,
      }).eq('id', pedidoId)
      if (upErr) { res.status(500).json({ success: false, error: upErr.message }); return }
    }

    // Histórico do cliente: quem cancelou/devolveu, quando e por quê
    try {
      await supabase.from('interacoes').insert({
        cliente_id: pedido.cliente_id,
        tipo: 'nota',
        data: agora,
        assunto: acao === 'cancelar'
          ? `Envio ao Omie cancelado — pedido ${pedido.numero}`
          : `Pedido ${pedido.numero} devolvido ao vendedor para correção`,
        descricao: `${acao === 'cancelar' ? 'Envio cancelado' : 'Devolvido para correção'} por ${autorNome} em ${new Date().toLocaleString('pt-BR')}.
Motivo: ${String(motivo).trim()}
Erro Omie original: ${pedido.omie_erro}`,
        automatico: true,
      })
    } catch { /* não-crítico */ }

    res.json({ success: true, acao, pedido_id: pedidoId })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao cancelar envio')
    res.status(500).json({ success: false, error: err.message })
  }
})

app.post('/api/pedidos/:id/cancelar', requireAuth, requireGerente, async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  const motivo = req.body?.motivo || 'Cancelado pelo usuário'

  try {
    const result = await cancelarPedidoOmie(pedidoId, motivo)
    res.json(result)
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao cancelar pedido')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Google Maps API - Prospecção ───

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY

app.get('/api/maps/buscar', requireAuth, async (req, res) => {
  if (!GOOGLE_MAPS_API_KEY) {
    res.status(503).json({ success: false, error: 'GOOGLE_MAPS_API_KEY não configurada' })
    return
  }

  const { query, location, radius, type, pageToken } = req.query
  if (!query && !pageToken) {
    res.status(400).json({ success: false, error: 'Query ou pageToken é obrigatório' })
    return
  }

  try {
    let url: string
    if (pageToken) {
      // Paginação - usa textsearch com pagetoken
      url = `https://maps.googleapis.com/maps/api/place/textsearch/json?pagetoken=${encodeURIComponent(String(pageToken))}&key=${GOOGLE_MAPS_API_KEY}`
    } else {
      // Busca nova
      const params = new URLSearchParams()
      params.set('query', String(query))
      params.set('key', GOOGLE_MAPS_API_KEY)
      if (location) params.set('location', String(location))
      if (radius) params.set('radius', String(radius))
      if (type) params.set('type', String(type))
      url = `https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`
    }

    const googleRes = await fetch(url)
    const data = await googleRes.json()

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      log.error({ status: data.status, error: data.error_message }, 'Erro na API do Google Maps')
      res.status(502).json({ success: false, error: data.error_message || data.status })
      return
    }

    res.json({
      success: true,
      results: data.results || [],
      next_page_token: data.next_page_token,
      status: data.status,
    })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar no Google Maps')
    res.status(500).json({ success: false, error: err.message })
  }
})

app.get('/api/maps/detalhes', requireAuth, async (req, res) => {
  if (!GOOGLE_MAPS_API_KEY) {
    res.status(503).json({ success: false, error: 'GOOGLE_MAPS_API_KEY não configurada' })
    return
  }

  const { placeId } = req.query
  if (!placeId) {
    res.status(400).json({ success: false, error: 'placeId é obrigatório' })
    return
  }

  try {
    const fields = 'name,formatted_address,geometry,formatted_phone_number,international_phone_number,website,rating,user_ratings_total,types,business_status,place_id'
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(String(placeId))}&fields=${fields}&key=${GOOGLE_MAPS_API_KEY}`

    const googleRes = await fetch(url)
    const data = await googleRes.json()

    if (data.status !== 'OK') {
      res.status(502).json({ success: false, error: data.error_message || data.status })
      return
    }

    res.json({ success: true, ...data.result })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar detalhes no Google Maps')
    res.status(500).json({ success: false, error: err.message })
  }
})

app.post('/api/maps/importar', requireAuth, async (req, res) => {
  const vendedor = (req as any).vendedor
  const { place, vendedorId } = req.body

  if (!vendedor && !vendedorId) {
    res.status(401).json({ success: false, error: 'Vendedor não autenticado' })
    return
  }

  if (!place || !place.place_id) {
    res.status(400).json({ success: false, error: 'Dados do lugar são obrigatórios' })
    return
  }

  try {
    // Verificar se já existe cliente com mesmo place_id ou nome similar
    const { data: existente } = await supabase
      .from('clientes')
      .select('id')
      .or(`razao_social.ilike.${place.name.replace(/[%_\\]/g, '\\$&')},google_place_id.eq.${place.place_id}`)
      .maybeSingle()

    if (existente) {
      res.status(409).json({ success: false, error: 'Lead já existe no CRM', clienteId: existente.id })
      return
    }

    // Extrair dados do endereço
    const endereco = place.formatted_address || place.vicinity || ''
    const parts = endereco.split(',').map((p: string) => p.trim())
    const cidade = parts.length > 1 ? parts[parts.length - 2] : ''
    const estado = parts.length > 0 ? parts[parts.length - 1].split(' ')[0] : ''

    // Criar cliente
    const { data: novoCliente, error } = await supabase
      .from('clientes')
      .insert({
        razao_social: place.name,
        nome_fantasia: place.name,
        cnpj: '', // Place não tem CNPJ
        contato_nome: '',
        contato_telefone: place.formatted_phone_number || '',
        contato_celular: place.international_phone_number || place.formatted_phone_number || '',
        contato_email: '',
        endereco: endereco,
        endereco_cidade: cidade,
        endereco_estado: estado,
        etapa: 'prospecção',
        vendedor_id: vendedorId || vendedor?.id,
        origem_lead: 'google_maps',
        google_place_id: place.place_id,
        google_rating: place.rating ?? null,
        google_reviews: place.user_ratings_total ?? null,
        website: place.website || '',
        latitude: place.geometry?.location?.lat ?? null,
        longitude: place.geometry?.location?.lng ?? null,
        data_entrada_etapa: new Date().toISOString().split('T')[0],
        score: 50,
      })
      .select('id')
      .single()

    if (error) {
      res.status(500).json({ success: false, error: error.message })
      return
    }

    if (novoCliente?.id && (vendedorId || vendedor?.id)) {
      const { criarTarefasAutomaticasNovoCliente } = await import('./database.js')
      await criarTarefasAutomaticasNovoCliente({
        id: novoCliente.id,
        vendedor_id: vendedorId || vendedor?.id,
        razao_social: place.name || '',
        contato_telefone: place.formatted_phone_number || '',
        endereco_rua: endereco,
        endereco_cidade: cidade,
        endereco_estado: estado,
      }).catch(e => log.warn({ err: e, clienteId: novoCliente.id }, 'Falha ao criar tarefas automaticas no importar-lead'))
    }

    // Registrar atividade
    await supabase.from('atividades').insert({
      vendedor_id: vendedor?.id,
      tipo: 'criacao',
      descricao: `[Prospecção Google Maps] Lead importado: ${place.name}`,
      cliente_id: novoCliente.id,
    })

    res.json({ success: true, clienteId: novoCliente.id })
  } catch (err: any) {
    log.error({ err }, 'Erro ao importar lugar como lead')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Generic JSON store ───
// Fallback para coleções cujas tabelas ainda não foram criadas no banco
// (migrations pendentes). Persiste o payload JSON em `atividades.descricao`
// com tipo = 'store:<collection>' — funciona até o schema real existir.
const STORE_COLLECTIONS = new Set([
  'automacoes', 'automacoes_execucoes', 'ia_contexto', 'classes_clientes', 'documentos', 'parametros_listas', 'tarefas_excluidas', 'evolucao_semanal',
])
// Escrita restrita ao gerente (configurações sensíveis do CRM)
const STORE_GERENTE_WRITE = new Set(['parametros_listas', 'automacoes', 'ia_contexto', 'classes_clientes', 'evolucao_semanal'])
// Auditoria: registros só podem ser criados — nunca editados ou apagados
const STORE_APPEND_ONLY = new Set(['tarefas_excluidas'])
const storeTipo = (c: string) => `store:${c}`
const parseStoreRow = (r: any) => { try { return { id: r.id, criadoEm: r.created_at, ...JSON.parse(r.descricao) } } catch { return { id: r.id, criadoEm: r.created_at } } }
const storeWriteForbidden = (req: any, res: any, c: string): boolean => {
  if (STORE_APPEND_ONLY.has(c)) { res.status(403).json({ error: 'Registro de auditoria é imutável' }); return true }
  if (STORE_GERENTE_WRITE.has(c) && !reqIsGerente(req)) { res.status(403).json({ error: 'Acesso restrito ao gerente' }); return true }
  return false
}

app.get('/api/store/:collection', requireAuth, async (req, res) => {
  const c = req.params.collection
  if (!STORE_COLLECTIONS.has(c)) { res.status(400).json({ error: 'Coleção inválida' }); return }
  try {
    let q = supabase.from('atividades').select('id, descricao, created_at').eq('tipo', storeTipo(c)).order('id', { ascending: false })
    const { data, error } = await q
    if (error) { res.status(500).json({ error: error.message }); return }
    res.json((data || []).map(parseStoreRow))
  } catch (err: any) { res.status(500).json({ error: err.message }) }
})

app.post('/api/store/:collection', requireAuth, async (req, res) => {
  const c = req.params.collection
  if (!STORE_COLLECTIONS.has(c)) { res.status(400).json({ error: 'Coleção inválida' }); return }
  if (STORE_GERENTE_WRITE.has(c) && !reqIsGerente(req)) { res.status(403).json({ error: 'Acesso restrito ao gerente' }); return }
  try {
    const payload = req.body || {}
    // Auditoria: autor real vem do token autenticado, nunca do payload do cliente
    const autor = reqVendedor(req)?.nome || 'Sistema'
    if (STORE_APPEND_ONLY.has(c)) {
      payload.excluidoPor = autor
      payload.alteradoPor = autor
    }
    const { data, error } = await supabase.from('atividades')
      .insert({ tipo: storeTipo(c), descricao: JSON.stringify(payload), vendedor_nome: autor })
      .select('id, created_at').single()
    if (error) { res.status(500).json({ error: error.message }); return }
    res.json({ id: data.id, criadoEm: data.created_at, ...payload })
  } catch (err: any) { res.status(500).json({ error: err.message }) }
})

app.patch('/api/store/:collection/:id', requireAuth, async (req, res) => {
  const c = req.params.collection
  if (!STORE_COLLECTIONS.has(c)) { res.status(400).json({ error: 'Coleção inválida' }); return }
  if (storeWriteForbidden(req, res, c)) return
  try {
    const { data: cur } = await supabase.from('atividades').select('id, descricao').eq('id', req.params.id).eq('tipo', storeTipo(c)).single()
    if (!cur) { res.status(404).json({ error: 'Registro não encontrado' }); return }
    let merged: any = {}
    try { merged = JSON.parse(cur.descricao) } catch { /* vazio */ }
    Object.assign(merged, req.body || {})
    const { error } = await supabase.from('atividades').update({ descricao: JSON.stringify(merged) }).eq('id', cur.id)
    if (error) { res.status(500).json({ error: error.message }); return }
    res.json({ id: cur.id, ...merged })
  } catch (err: any) { res.status(500).json({ error: err.message }) }
})

app.delete('/api/store/:collection/:id', requireAuth, async (req, res) => {
  const c = req.params.collection
  if (!STORE_COLLECTIONS.has(c)) { res.status(400).json({ error: 'Coleção inválida' }); return }
  if (storeWriteForbidden(req, res, c)) return
  try {
    const { error } = await supabase.from('atividades').delete().eq('id', req.params.id).eq('tipo', storeTipo(c))
    if (error) { res.status(500).json({ error: error.message }); return }
    res.json({ ok: true })
  } catch (err: any) { res.status(500).json({ error: err.message }) }
})

// ─── Checagem global de CNPJ ───
// RLS impede o vendedor de ver clientes de outros — então a checagem local
// nunca detecta CNPJ de terceiros. Aqui o service role vê TODOS os clientes
// e informa só se o CNPJ já existe e se pertence a outro vendedor (sem vazar dados).
app.post('/api/clientes/check-cnpj', requireAuth, rateLimit(60, 60_000), async (req, res) => {
  const lista: string[] = Array.isArray(req.body?.cnpjs) ? req.body.cnpjs.slice(0, 1000) : []
  const digitsList = [...new Set(lista.map(c => String(c).replace(/\D/g, '')).filter(d => d.length >= 11))]
  if (digitsList.length === 0) { res.json({ success: true, data: [] }); return }
  try {
    const authUserId = (req as any).userId
    const { data: me } = await supabase.from('vendedores').select('id, cargo').eq('auth_id', authUserId).maybeSingle()
    if (!me) { res.status(403).json({ success: false, error: 'Acesso negado' }); return }
    const isGerente = me.cargo === 'gerente'

    // Uma única query: clientes não-arquivados com CNPJ ou CPF + nomes dos vendedores
    const [{ data: todos, error }, { data: vends }] = await Promise.all([
      supabase.from('clientes').select('id, razao_social, cnpj, cpf, etapa, vendedor_id, arquivado_duplicata').eq('arquivado_duplicata', false),
      supabase.from('vendedores').select('id, nome'),
    ])
    if (error) { res.status(500).json({ success: false, error: error.message }); return }
    const vendMap = new Map<number, string>((vends || []).map((v: any) => [Number(v.id), String(v.nome || '')]))

    const resultado = digitsList.map(digits => {
      const match = (todos || []).find(c => {
        const dCnpj = (c.cnpj || '').replace(/\D/g, '')
        const dCpf = (c.cpf || '').replace(/\D/g, '')
        return dCnpj === digits || dCpf === digits
      })
      if (!match) return { cnpj: digits, exists: false }
      const outroVendedor = !isGerente && match.vendedor_id !== me.id
      const vendedorNome = match.vendedor_id ? (vendMap.get(Number(match.vendedor_id)) || 'Vendedor') : 'Sem vendedor'
      return {
        cnpj: digits,
        exists: true,
        outroVendedor,
        vendedorNome,
        razaoSocial: match.razao_social,
        ...(outroVendedor ? {} : { etapa: match.etapa, clienteId: match.id }),
      }
    })
    res.json({ success: true, data: resultado })
  } catch (err: any) {
    log.error({ err }, 'Erro ao checar CNPJ global')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── CNPJ Proxy (evita CORS das APIs públicas) ───
app.get('/api/cnpj/:cnpj', requireAuth, rateLimit(30, 60_000), async (req, res) => {
  const digits = req.params.cnpj.replace(/\D/g, '')
  if (digits.length !== 14) { res.status(400).json({ error: 'CNPJ inválido' }); return }
  try {
    let data: any = null
    // Tenta BrasilAPI
    try {
      const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
        headers: { 'User-Agent': 'CRM-MFParis/1.0' },
        signal: AbortSignal.timeout(8000),
      })
      if (r.ok) data = await r.json()
    } catch { /* fallback */ }
    // Fallback: ReceitaWS
    if (!data) {
      try {
        const r2 = await fetch(`https://receitaws.com.br/v1/cnpj/${digits}`, {
          headers: { 'User-Agent': 'CRM-MFParis/1.0' },
          signal: AbortSignal.timeout(8000),
        })
        if (r2.ok) {
          const raw = await r2.json()
          if (raw.status === 'OK') {
            data = {
              razao_social: raw.nome,
              nome_fantasia: raw.fantasia,
              logradouro: raw.logradouro,
              numero: raw.numero,
              complemento: raw.complemento,
              bairro: raw.bairro,
              municipio: raw.municipio,
              uf: raw.uf,
              cep: raw.cep,
              cnae_fiscal: raw.atividade_principal?.[0]?.code?.replace(/[^0-9]/g, ''),
              cnae_fiscal_descricao: raw.atividade_principal?.[0]?.text,
              cnaes_secundarios: (raw.atividades_secundarias || []).map((a: any) => ({ codigo: a.code?.replace(/[^0-9]/g, ''), descricao: a.text })),
              descricao_situacao_cadastral: raw.situacao,
              data_situacao_cadastral: raw.data_situacao,
              motivo_situacao_cadastral: raw.motivo_situacao_cadastral,
              descricao_natureza_juridica: raw.natureza_juridica,
              capital_social: raw.capital_social,
              descricao_porte: raw.porte,
              data_inicio_atividade: raw.abertura,
              qsa: (raw.qsa || []).map((s: any) => ({ nome_socio: s.nome, qualificacao_socio: s.qual })),
              email: raw.email,
              ddd_telefone_1: raw.telefone,
            }
          }
        }
      } catch { /* sem fallback */ }
    }
    if (!data) { res.status(404).json({ error: 'CNPJ não encontrado' }); return }
    res.json(data)
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar CNPJ')
    res.status(500).json({ error: 'Erro ao consultar CNPJ' })
  }
})

// ─── Start server ───

async function start() {
  log.info('🚀 Iniciando CRM MF Paris Bot...')
  log.info(`📡 Servidor na porta ${CONFIG.port}`)

  // Start Express PRIMEIRO — o healthcheck precisa passar mesmo se o Supabase
  // estiver degradado (initEmail/hydrateSessions leem do banco e podem travar)
  app.listen(CONFIG.port, () => {
    log.info(`✅ API disponível em http://localhost:${CONFIG.port}`)
    log.info('Endpoints: GET /api/health, /api/whatsapp/status, /api/whatsapp/qr | POST /api/whatsapp/connect, /api/whatsapp/disconnect, /api/whatsapp/send | GET /api/email/status | POST /api/email/test, /api/email/send, /api/email/send-template | GET /api/config | POST /api/config')
  })

  // Inits dependentes do Supabase — em background, nunca bloqueiam o boot
  initEmail().catch(err => log.warn({ err }, 'Erro ao inicializar email no boot'))

  // Item F.17 (lote 30/11): trava da empresa de envio — garante DMS ALIMENTOS como 1ª empresa ativa a cada boot/deploy
  garantirEmpresaEnvioDms().catch(err => log.warn({ err }, 'Erro na trava de empresa de envio no boot'))
  import('./session.js').then(({ hydrateSessions }) => hydrateSessions())
    .catch(err => log.warn({ err }, 'Erro ao hidratar sessões no boot'))

  // Auto-connect WhatsApp (se já tiver sessão salva)
  try {
    await connectWhatsApp()
  } catch (err) {
    log.error({ err }, 'Erro ao auto-conectar WhatsApp')
    log.info('Use POST /api/whatsapp/connect ou a interface do CRM para conectar.')
  }

  // Verify whatsapp_session table exists
  checkWhatsAppSessionTable().catch(() => {})

  // Restaurar sessões WhatsApp de vendedores salvas no Supabase
  // (sem isso, todo deploy mata as conexões até cada vendedor clicar "Conectar")
  restoreSavedUserSessions()
    .then(r => {
      if (r.restored.length > 0) log.info({ restored: r.restored }, '✅ Sessões WhatsApp de vendedores restauradas no boot')
    })
    .catch(err => log.warn({ err }, 'Erro ao restaurar sessões de vendedor no boot'))

  // Motor de IA: registrar callbacks do pipeline e restaurar sessões de agentes ativos
  import('./agente/worker.js').then(async (w) => {
    const { setDraftGenerator } = w
    const { setReplyHandler } = await import('./agente/inbound.js')
    const { draftGeneratorCallback, replyHandlerCallback } = await import('./agente/pipeline/index.js')
    const { restoreAgenteSessions } = await import('./agente/sessions.js')
    setDraftGenerator(draftGeneratorCallback)
    setReplyHandler(replyHandlerCallback)
    const ids = await restoreAgenteSessions()
    for (const id of ids) w.startWorker(id)
    if (ids.length > 0) log.info({ ids }, '✅ Sessões de agentes IA restauradas no boot')
  }).catch(err => log.warn({ err }, 'Erro ao iniciar Motor de IA'))

  // Restaurar sessão WhatsApp SAC (número dedicado à pesquisa de satisfação)
  import('./whatsapp-sac.js').then(({ restoreSacSession }) => restoreSacSession())
    .then(ok => { if (ok) log.info('✅ Sessão WhatsApp SAC restaurada no boot') })
    .catch(err => log.warn({ err }, 'Erro ao restaurar sessão SAC no boot'))

  // Start per-user WhatsApp session watchdog (reconecta sessões caídas a cada 5 min)
  startSessionCleanup()

  // Cron: processar jobs de automação a cada 5 minutos (com guard anti-overlap)
  let cronRunning = false
  setInterval(async () => {
    if (cronRunning) return
    cronRunning = true
    try { await avaliarAutomacoes(); await processarJobsPendentes(); await garantirSnapshotEvolucaoSemanal(); await rodarAuditoriaIADiaria() } finally { cronRunning = false }
  }, 5 * 60 * 1000)
  log.info('⏰ Scheduler de jobs: a cada 5 minutos')

  // Cron: sync Omie logistics a cada 3 minutos (com guard anti-overlap)
  let logisticsRunning = false
  setInterval(async () => {
    if (logisticsRunning) return
    logisticsRunning = true
    try { await syncOmieLogistics() } catch (err) { log.error({ err }, 'Erro no sync logístico Omie') } finally { logisticsRunning = false }
  }, 3 * 60 * 1000)
  log.info('🚚 Sync logístico Omie: a cada 3 minutos')

  // Backup diário da base para o bucket `backups` (verifica a cada hora; gera 1/dia)
  runDailyBackup().catch(err => log.warn({ err }, 'Backup diário falhou no boot'))
  setInterval(() => {
    runDailyBackup().catch(err => log.warn({ err }, 'Backup diário falhou'))
  }, 60 * 60 * 1000)
  log.info('💾 Backup diário: verificado a cada hora, retenção 30 dias')
}

start().catch(err => log.fatal({ err }, 'Falha ao iniciar servidor'))
