import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import type {
  ViewType, Cliente, Interacao,
  Notificacao, Atividade, Template, Produto, DashboardMetrics,
  TemplateMsg, Cadencia, Campanha, JobAutomacao, Tarefa,
  Vendedor, Pedido
} from './types'
import { supabase } from './lib/supabase'
import * as db from './lib/database'
import { useNotificacoes } from './hooks/useNotificacoes'
import { useRealtimeSubscription } from './hooks/useRealtimeSubscription'
import { useVersionCheck } from './hooks/useVersionCheck'
import ClientePanel, { type ClientePanelFocus } from './components/ClientePanel'
import { useAutoRules } from './hooks/useAutoRules'
import { useDarkMode } from './hooks/useDarkMode'
import { useClienteForm } from './hooks/useClienteForm'
import { useFunilActions } from './hooks/useFunilActions'
import { mesmaEmpresaNoFunil } from './utils/funil-logic'
import { registrarTarefaExcluida } from './utils/exportacaoAuditoria'
import { logger } from './utils/logger'
import { disconnectUserWhatsApp, sendTempoTelaBeat, getUserWavoipToken, syncWavoipWebphone, getUserEmailStatus } from './lib/botApi'
import LoginScreen from './components/LoginScreen'
import Sidebar, { viewsPermitidas } from './components/Sidebar'
import TopBar from './components/TopBar'
import Toast from './components/Toast'
import ClienteFormModal from './components/ClienteFormModal'
import AIModal from './components/AIModal'
import FunilModals from './components/FunilModals'
import AppRouter, { PersistentViews } from './components/AppRouter'
import GlobalSearch from './components/GlobalSearch'
import ChatInterno from './components/ChatInterno'
import FloatingAIAssistant from './components/FloatingAIAssistant'

// ── Active-time tracker ─────────────────────────────────────────────────────
// Stores accumulated active seconds in localStorage.
// crm_active_secs_<id>  = total seconds accumulated so far (string number)
// crm_segment_start_<id> = ISO timestamp when current visible segment started

let _activeTimerId: number | null = null
let _activeVendedorId: number | null = null
let _lastInteractionAt: number = Date.now()
let _isPausedByIdle = false
const IDLE_PAUSE_MS = 10 * 60 * 1000 // Item 4.18: pausa automática após 10 minutos sem interação

function _flushSegment(id: number, capEndMs?: number) {
  const segKey = `crm_segment_start_${id}`
  const secsKey = `crm_active_secs_${id}`
  const segStart = localStorage.getItem(segKey)
  if (segStart) {
    const startMs = new Date(segStart).getTime()
    const endMs = capEndMs !== undefined ? Math.min(Date.now(), capEndMs) : Date.now()
    const elapsed = Math.max(0, Math.floor((endMs - startMs) / 1000))
    const prev = parseInt(localStorage.getItem(secsKey) || '0', 10)
    localStorage.setItem(secsKey, String(prev + elapsed))
    localStorage.removeItem(segKey)
  }
}

function _startSegment(id: number) {
  if (!localStorage.getItem(`crm_segment_start_${id}`)) {
    localStorage.setItem(`crm_segment_start_${id}`, new Date().toISOString())
  }
}

async function _syncToBackend(id: number, resumeAfterSync = true, capEndMs?: number) {
  const segKey = `crm_segment_start_${id}`
  const secsKey = `crm_active_secs_${id}`
  const segStart = localStorage.getItem(segKey)
  const endMs = capEndMs !== undefined ? Math.min(Date.now(), capEndMs) : Date.now()
  const segDur = segStart
    ? Math.max(0, Math.floor((endMs - new Date(segStart).getTime()) / 1000))
    : 0
  const prevSecs = parseInt(localStorage.getItem(secsKey) || '0', 10)
  const duracaoSegundos = prevSecs + segDur
  localStorage.removeItem(segKey)
  localStorage.removeItem(secsKey)
  if (duracaoSegundos <= 0) {
    if (resumeAfterSync && !document.hidden && !_isPausedByIdle) _startSegment(id)
    return
  }
  const fim = new Date(endMs).toISOString()
  const inicio = new Date(endMs - duracaoSegundos * 1000).toISOString()
  try {
    await sendTempoTelaBeat(id, inicio, fim, duracaoSegundos)
    if (resumeAfterSync && !document.hidden && !_isPausedByIdle) _startSegment(id)
  } catch {
    // se falhar, reacumula para tentar no próximo batimento
    localStorage.setItem(secsKey, String(duracaoSegundos))
    if (resumeAfterSync && !document.hidden && !_isPausedByIdle) _startSegment(id)
  }
}

function startActiveTimer(vendedorId: number) {
  if (_activeTimerId !== null) stopActiveTimer()
  _activeVendedorId = vendedorId
  _lastInteractionAt = Date.now()
  _isPausedByIdle = false

  // Reset daily if needed (clear if last reset was a different calendar day)
  const dayKey = `crm_active_day_${vendedorId}`
  const today = new Date().toISOString().slice(0, 10)
  if (localStorage.getItem(dayKey) !== today) {
    localStorage.removeItem(`crm_active_secs_${vendedorId}`)
    localStorage.removeItem(`crm_segment_start_${vendedorId}`)
    localStorage.setItem(dayKey, today)
  }

  // Start first segment if page is currently visible
  if (!document.hidden) _startSegment(vendedorId)

  let lastThrottle = 0
  const onUserActivity = () => {
    const now = Date.now()
    if (now - lastThrottle < 2000 && !_isPausedByIdle) return
    lastThrottle = now
    _lastInteractionAt = now
    if (_isPausedByIdle && _activeVendedorId && !document.hidden) {
      _isPausedByIdle = false
      _startSegment(_activeVendedorId)
    }
  }

  const activityEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'] as const
  activityEvents.forEach(ev => window.addEventListener(ev, onUserActivity, { passive: true }))

  const onVisibility = () => {
    if (!_activeVendedorId) return
    if (document.hidden) {
      _syncToBackend(_activeVendedorId, false)
    } else {
      _lastInteractionAt = Date.now()
      _isPausedByIdle = false
      _startSegment(_activeVendedorId)
    }
  }
  document.addEventListener('visibilitychange', onVisibility)

  // Send heartbeat every 1 minute while the CRM is visible AND active within last 10 minutes
  _activeTimerId = window.setInterval(() => {
    if (!_activeVendedorId || document.hidden) return
    const now = Date.now()
    if (now - _lastInteractionAt > IDLE_PAUSE_MS) {
      if (!_isPausedByIdle) {
        _isPausedByIdle = true
        _syncToBackend(_activeVendedorId, false, _lastInteractionAt + IDLE_PAUSE_MS)
      }
      return
    }
    _syncToBackend(_activeVendedorId, true)
  }, 60_000)

  // Store cleanup so stopActiveTimer can remove the listener
  ;(startActiveTimer as any)._cleanup = () => {
    document.removeEventListener('visibilitychange', onVisibility)
    activityEvents.forEach(ev => window.removeEventListener(ev, onUserActivity))
  }
}

function stopActiveTimer() {
  if (_activeVendedorId) _syncToBackend(_activeVendedorId, false)
  if (_activeTimerId !== null) { clearInterval(_activeTimerId); _activeTimerId = null }
  if (typeof (startActiveTimer as any)._cleanup === 'function') {
    ;(startActiveTimer as any)._cleanup()
    ;(startActiveTimer as any)._cleanup = null
  }
  _activeVendedorId = null
}
// ────────────────────────────────────────────────────────────────────────────

let _appExplicitSignOut = false

function App({ preloadedUser, onVoltarPortal }: { preloadedUser?: Vendedor | null; onVoltarPortal?: () => void } = {}) {
  // preloadedUser === undefined: não fornecido, verificar sessão normalmente
  // preloadedUser === Vendedor: sessão já verificada pelo Shell, pular checkSession
  // preloadedUser === null: Shell tentou mas não achou, verificar sessão normalmente
  const hasPreloaded = preloadedUser != null && preloadedUser !== undefined
  const { newVersionAvailable, reloadApp } = useVersionCheck()
  const { dark, toggleDark } = useDarkMode()
  const [loggedUser, setLoggedUser] = useState<Vendedor | null>(hasPreloaded ? preloadedUser! : null)
  const loggedUserRef = useRef(loggedUser)
  loggedUserRef.current = loggedUser
  const [loginUsuario, setLoginUsuario] = useState('')
  const [loginSenha, setLoginSenha] = useState('')
  const [loginError, setLoginError] = useState('')
  const [authChecked, setAuthChecked] = useState(hasPreloaded)
  const [isLoading, setIsLoading] = useState(!hasPreloaded)
  const [toastMsg, setToastMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null)

  const showToast = (tipo: 'success' | 'error', texto: string) => {
    setToastMsg({ tipo, texto })
    setTimeout(() => setToastMsg(null), 4000)
  }

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showFloatingDockMobile, setShowFloatingDockMobile] = useState(false)
  const [floatingAiOpen, setFloatingAiOpen] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showGlobalSearch, setShowGlobalSearch] = useState(false)
  const [highlightTarefaId, setHighlightTarefaId] = useState<number | undefined>(undefined)
  const [clientePanelFocus, setClientePanelFocus] = useState<ClientePanelFocus | null>(null)
  const [showChat, setShowChat] = useState(false)
  const [chatUnreadTotal, setChatUnreadTotal] = useState(0)
  const [emailUnreadCount, setEmailUnreadCount] = useState(0)
  const emailUnreadPrevRef = useRef<number | null>(null)
  const [dbNotificacoes, setDbNotificacoes] = useState<Notificacao[]>([])
  const [atividades, setAtividades] = useState<Atividade[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setShowGlobalSearch(v => !v)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const [activeView, setActiveView] = useState<ViewType>('dashboard')
  const [showAIModal, setShowAIModal] = useState(false)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [interacoes, setInteracoes] = useState<Interacao[]>([])
  const [templatesMsgs, setTemplatesMsgs] = useState<TemplateMsg[]>([])
  const [cadencias, setCadencias] = useState<Cadencia[]>([])
  const [campanhas, setCampanhas] = useState<Campanha[]>([])
  const [jobs, setJobs] = useState<JobAutomacao[]>([])
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [tarefas, setTarefas] = useState<Tarefa[]>([])
  const [vendedores, setVendedores] = useState<Vendedor[]>([])
  const [coreDataLoading, setCoreDataLoading] = useState(true)
  const [coreDataError, setCoreDataError] = useState<string | null>(null)

  // Carregar dados essenciais do Supabase após autenticação (core)
  // Item 3 da devolutiva: mantém coreDataLoading=true até clientes, tarefas, pedidos e vendedores
  // terminarem de chegar (para nunca exibir 0 falso na tela enquanto carrega!)
  const loadAllData = useCallback(async (usuario: Vendedor | null = loggedUserRef.current) => {
    setIsLoading(false)
    setCoreDataLoading(true)
    setCoreDataError(null)
    // Extras do nucleo: produtos, atividades (visitas/indicadores do dashboard dependem delas!) e notificacoes.
    // O coreDataLoading so desliga quando TUDO terminou — nunca exibe numero provisorio (itens 1-2 da spec CRM 1.0)
    const extrasP = Promise.all([
      Promise.resolve().then(() => db.fetchProdutos()).then(d => d && setProdutos(d)).catch(err => logger.error('produtos:', err)),
      Promise.resolve().then(() => db.fetchAtividades()).then(d => { if (d) setAtividades(d); secondaryLoaded.current.add('atividades') }).catch(err => logger.error('atividades:', err)),
      Promise.resolve().then(() => db.fetchNotificacoes(usuario?.cargo === 'gerente' ? undefined : usuario?.id)).then(d => d && setDbNotificacoes(d)).catch(err => logger.error('notificacoes:', err)),
    ])
    try {
      // Tenta primeiro o bootstrap comprimido (gzip) no servidor (~1s para 9.300+ tarefas + clientes + pedidos)
      const boot = typeof db.fetchCrmBootstrap === 'function' ? await db.fetchCrmBootstrap() : null
      if (boot) {
        setVendedores(boot.vendedores)
        setClientes(boot.clientes)
        setTarefas(boot.tarefas)
        setPedidos(boot.pedidos)
        setInteracoes(boot.interacoes)
        await extrasP
        return
      }
      // Fallback direto ao Supabase caso o backend esteja indisponível localmente.
      // Se a carga de pedidos falhar, a tela precisa mostrar erro — nunca uma lista vazia falsa.
      db.fetchInteracoes().then(setInteracoes).catch(err => logger.error('interacoes:', err))
      const results = await Promise.allSettled([
        db.fetchClientes().then(setClientes),
        db.fetchTarefas().then(setTarefas),
        db.fetchPedidos().then(setPedidos),
        db.fetchVendedores().then(setVendedores),
        extrasP,
      ])
      const nomes = ['clientes', 'tarefas', 'pedidos', 'vendedores', 'dados auxiliares']
      const falhas = results.map((r, i) => r.status === 'rejected' ? nomes[i] : null).filter(Boolean) as string[]
      results.forEach((r, i) => { if (r.status === 'rejected') logger.error(`${nomes[i]}:`, r.reason) })
      if (falhas.includes('pedidos')) {
        setCoreDataError('Não foi possível carregar os pedidos e seus itens. Recarregue a página; se persistir, contate o suporte.')
      } else if (falhas.length > 0) {
        setCoreDataError(`Não foi possível carregar completamente: ${falhas.join(', ')}.`)
      }
    } finally {
      setCoreDataLoading(false)
    }
  }, [])

  // Lazy load de datasets secundários (carregados quando a view é acessada)
  const secondaryLoaded = useRef<Set<string>>(new Set())
  const loadSecondaryForView = useCallback(async (view: ViewType) => {
    const needs: Record<string, ViewType[]> = {
      atividades: ['dashboard'],
      templates: ['templates'],
      templatesMsgs: ['prospeccao'],
      cadencias: ['prospeccao'],
      campanhas: ['prospeccao'],
      jobs: ['prospeccao'],
    }
    const toLoad: Promise<void>[] = []
    for (const [key, views] of Object.entries(needs)) {
      if (views.includes(view) && !secondaryLoaded.current.has(key)) {
        secondaryLoaded.current.add(key)
        if (key === 'atividades') toLoad.push(db.fetchAtividades().then(d => setAtividades(d)))
        if (key === 'templates') toLoad.push(db.fetchTemplates().then(d => setTemplates(d)))
        if (key === 'templatesMsgs') toLoad.push(db.fetchTemplateMsgs().then(d => setTemplatesMsgs(d)))
        if (key === 'cadencias') toLoad.push(db.fetchCadencias().then(d => setCadencias(d)))
        if (key === 'campanhas') toLoad.push(db.fetchCampanhas().then(d => setCampanhas(d)))
        if (key === 'jobs') toLoad.push(db.fetchJobs().then(d => setJobs(d)))
      }
    }
    if (toLoad.length > 0) {
      try { await Promise.all(toLoad) } catch (err) { logger.error('Erro lazy-load:', err) }
    }
  }, [])

  // Lazy-load dados secundários quando a view muda
  useEffect(() => {
    if (loggedUser && activeView) loadSecondaryForView(activeView)
  }, [activeView, loggedUser, loadSecondaryForView])

  // Sincroniza Webphone de chamadas WhatsApp (Wavoip) do usuário logado em background (para também receber chamadas em qualquer tela)
  useEffect(() => {
    if (!loggedUser) {
      syncWavoipWebphone('', dark).catch(() => {})
      return
    }
    getUserWavoipToken().then(tok => {
      if (tok) syncWavoipWebphone(tok, dark).catch(() => {})
    }).catch(() => {})
  }, [loggedUser?.id, dark])

  // Verificar sessão existente ao montar o componente
  // Se preloadedUser é um Vendedor real, sessão já está verificada — pular checkSession
  useEffect(() => {
    if (hasPreloaded) {
      // Sessão já verificada pelo Shell — carregar dados diretamente
      loadAllData(loggedUserRef.current).catch(err => logger.error('Erro loadAllData:', err))
      startActiveTimer(preloadedUser!.id)
      return
    }

    // Timeout de segurança: se em 8s não terminou, libera a tela mesmo assim
    const safetyTimeout = setTimeout(() => {
      setAuthChecked(true)
      setIsLoading(false)
    }, 8000)

    const checkSession = async () => {
      try {
        const vendedor = await db.getLoggedVendedor()
        if (vendedor) {
          setLoggedUser(vendedor)
          setAuthChecked(true)
          setIsLoading(false)
          clearTimeout(safetyTimeout)
          loadAllData(vendedor).catch(err => logger.error('Erro loadAllData:', err))
          startActiveTimer(vendedor.id)
        }
      } catch {
        // Sem sessão ativa, mostra login
      } finally {
        setAuthChecked(true)
        setIsLoading(false)
        clearTimeout(safetyTimeout)
      }
    }
    checkSession()

    // IMPORTANTE: NÃO desconectar a sessão WhatsApp do vendedor em beforeunload/reload!
    // A sessão fica persistida no Supabase (`whatsapp_session`) e mantida viva no servidor
    // para receber mensagens e executar automações mesmo com o navegador fechado.
    // O despareamento só ocorre quando o usuário clica explicitamente em "Desconectar" no painel WA.

    // Escutar mudanças de auth (login/logout/token refresh)
    // IMPORTANTE: NUNCA usar async/await dentro deste callback — causa deadlock no lock do Supabase Auth
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        // Explicit sign-out: skip retry, proceed immediately
        if (_appExplicitSignOut) {
          _appExplicitSignOut = false
          setTimeout(async () => {
            sessionStorage.removeItem('wa_auth_token')
            sessionStorage.removeItem('wa_page_alive')
            stopActiveTimer()
            const allKeys = Object.keys(localStorage).filter(k => k.startsWith('crm_active_'))
            allKeys.forEach(k => localStorage.removeItem(k))
            setLoggedUser(null)
            setClientes([]); setInteracoes([]); setTarefas([]); setProdutos([])
            setPedidos([]); setVendedores([]); setAtividades([]); setTemplates([])
            setTemplatesMsgs([]); setCadencias([]); setCampanhas([]); setJobs([])
            secondaryLoaded.current.clear()
          }, 0)
          return
        }

        // Retry getSession once — Supabase can fire SIGNED_OUT on transient
        // token refresh failures (network blip) even when the session is still valid
        setTimeout(async () => {
          try {
            await new Promise(r => setTimeout(r, 500))
            const { data: { session: retrySession } } = await supabase.auth.getSession()
            if (retrySession?.user) {
              // Session still valid — this was a transient refresh failure, ignore
              return
            }
          } catch { /* session truly invalid, proceed with logout */ }

          sessionStorage.removeItem('wa_auth_token')
          sessionStorage.removeItem('wa_page_alive')
          stopActiveTimer()
          const allKeys = Object.keys(localStorage).filter(k => k.startsWith('crm_active_'))
          allKeys.forEach(k => localStorage.removeItem(k))
          setLoggedUser(null)
          setClientes([]); setInteracoes([]); setTarefas([]); setProdutos([])
          setPedidos([]); setVendedores([]); setAtividades([]); setTemplates([])
          setTemplatesMsgs([]); setCadencias([]); setCampanhas([]); setJobs([])
          secondaryLoaded.current.clear()
        }, 0)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [loadAllData])

  // Realtime: auto-sync clientes, interacoes, tarefas from other users
  const isLoggedIn = !!loggedUser
  useRealtimeSubscription<any>('clientes', useCallback((payload) => {
    if (payload.eventType === 'INSERT') {
      // Only add if not already in local state (avoids duplicates from own inserts)
      setClientes(prev => prev.some(c => c.id === payload.new.id) ? prev : [...prev, db.clienteFromDb(payload.new)])
    } else if (payload.eventType === 'UPDATE') {
      setClientes(prev => prev.map(c => c.id === payload.new.id ? { ...c, ...db.clienteFromDb(payload.new), historicoEtapas: c.historicoEtapas } : c))
    } else if (payload.eventType === 'DELETE') {
      setClientes(prev => prev.filter(c => c.id !== payload.old.id))
    }
  }, []), isLoggedIn)

  useRealtimeSubscription<any>('interacoes', useCallback((payload) => {
    if (payload.eventType === 'INSERT') {
      const newI = db.interacaoFromDb(payload.new)
      setInteracoes(prev => prev.some(i => i.id === newI.id) ? prev : [newI, ...prev])
    }
  }, []), isLoggedIn)

  useRealtimeSubscription<any>('tarefas', useCallback((payload) => {
    if (payload.eventType === 'INSERT') {
      const newT = db.tarefaFromDb(payload.new)
      setTarefas(prev => {
        if (prev.some(t => t.id === newT.id)) return prev
        const withoutTemp = prev.filter(t => {
          const tempId = t.id > 1_000_000_000_000
          const sameTask = t.clienteId === newT.clienteId
            && t.titulo === newT.titulo
            && (t.descricao || '') === (newT.descricao || '')
            && t.data === newT.data
            && t.status === newT.status
          return !(tempId && sameTask)
        })
        return [newT, ...withoutTemp]
      })
    } else if (payload.eventType === 'UPDATE') {
      setTarefas(prev => prev.map(t => t.id === payload.new.id ? db.tarefaFromDb(payload.new) : t))
    } else if (payload.eventType === 'DELETE') {
      setTarefas(prev => prev.filter(t => t.id !== payload.old.id))
    }
  }, []), isLoggedIn)

  // Notification system — hook handles auto-generation + Supabase persistence
  const { notificacoes, addNotificacao, markAllRead, markRead } = useNotificacoes(clientes, tarefas, vendedores, loggedUser, dbNotificacoes)

  // Badge e notificações de novos e-mails da caixa pessoal
  useEffect(() => {
    if (!loggedUser) {
      setEmailUnreadCount(0)
      emailUnreadPrevRef.current = null
      return
    }
    let cancelled = false
    const poll = async (force = false) => {
      try {
        const status = await getUserEmailStatus(force)
        if (cancelled) return
        const count = status.connected ? Math.max(0, status.unreadCount || 0) : 0
        const prev = emailUnreadPrevRef.current
        if (prev !== null && count > prev) {
          addNotificacao('info', '📧 Novo e-mail recebido', count === 1 ? 'Você tem 1 e-mail não lido na Caixa de E-mail.' : `Você tem ${count} e-mails não lidos na Caixa de E-mail.`)
        }
        emailUnreadPrevRef.current = count
        setEmailUnreadCount(count)
      } catch { /* polling silencioso */ }
    }
    poll(true)
    const interval = window.setInterval(() => poll(true), 45000)
    return () => { cancelled = true; window.clearInterval(interval) }
  }, [loggedUser?.id, addNotificacao])

  useRealtimeSubscription<any>('pedidos', useCallback(async (payload) => {
    if (payload.eventType === 'DELETE') {
      setPedidos(prev => prev.filter(p => p.id !== payload.old.id))
      return
    }

    const pedidoId = Number(payload.new?.id)
    if (!pedidoId) return
    let pedidoCompleto: Pedido
    try {
      // O payload Realtime traz só a linha de pedidos — nunca os itens. Buscar o
      // pedido completo evita sobrescrever em memória um pedido bom com itens: [].
      pedidoCompleto = await db.fetchPedidoById(pedidoId)
    } catch (err) {
      logger.error('Erro ao recarregar pedido do realtime:', err)
      const parcial = db.pedidoFromDb(payload.new)
      setPedidos(prev => {
        const existe = prev.some(p => p.id === parcial.id)
        if (!existe) return payload.eventType === 'INSERT' ? [...prev, parcial] : prev
        return prev.map(p => p.id === parcial.id ? { ...parcial, itens: p.itens } : p)
      })
      return
    }

    if (payload.eventType === 'INSERT') {
      setPedidos(prev => prev.some(p => p.id === pedidoCompleto.id)
        ? prev.map(p => p.id === pedidoCompleto.id ? pedidoCompleto : p)
        : [...prev, pedidoCompleto])
      if (pedidoCompleto.status === 'enviado' && loggedUser?.cargo === 'gerente') {
        addNotificacao('warning', '📦 Novo pedido aguardando aprovação', `Pedido #${pedidoCompleto.numero} foi enviado para aprovação`, pedidoCompleto.clienteId ?? undefined)
      }
    } else if (payload.eventType === 'UPDATE') {
      setPedidos(prev => prev.map(p => p.id === pedidoCompleto.id ? pedidoCompleto : p))
      if (pedidoCompleto.status === 'confirmado' && loggedUser?.cargo !== 'gerente') {
        addNotificacao('success', '✅ Pedido aprovado!', `Pedido #${pedidoCompleto.numero} foi aprovado pelo gerente`)
      }
      if (pedidoCompleto.status === 'cancelamento_solicitado' && loggedUser?.cargo === 'gerente') {
        addNotificacao('warning', '🚫 Cancelamento aguardando aprovação', `Pedido #${pedidoCompleto.numero} solicita cancelamento`, pedidoCompleto.clienteId ?? undefined)
      }
    }
  }, [loggedUser, addNotificacao]), isLoggedIn)

  // Auto business rules: diasInativo recalc, orphan fix, auto-move, score calc
  useAutoRules({ clientes, setClientes, interacoes, vendedores, loggedUser, pedidos, setAtividades, addNotificacao })

  // Client form state + handlers
  const {
    formData, setFormData, editingCliente, isSaving,
    showModal, setShowModal, handleInputChange, handleSubmit,
    handleEditCliente, openModal,
    isLoadingCep, isLoadingCnpj, buscarCep, buscarCnpj,
  } = useClienteForm({
    loggedUser,
    clientes,
    vendedores,
    setClientes,
    setInteracoes,
    setTarefas,
    showToast,
    onOpenExistingCliente: (card) => { setActiveView('funil'); setSelectedClientePanel(card) },
  })

  // Funnel actions: drag/drop, mover, modals, quick actions, campaigns
  const {
    draggedItem, setDraggedItem,
    handleDragStart, handleDragOver, handleDrop, requestStageMove,
    moverCliente, handleQuickAction, scheduleJob, runJobNow, startCampanha,
    showMotivoPerda, setShowMotivoPerda, motivoPerdaTexto, setMotivoPerdaTexto,
    categoriaPerdaSel, setCategoriaPerdaSel, confirmPerda,
    showModalAmostra, setShowModalAmostra, modalAmostraData, setModalAmostraData, confirmAmostra,
    showModalProposta, setShowModalProposta, modalPropostaValor, setModalPropostaValor, confirmProposta,
    showModalSatisfacao, setShowModalSatisfacao, modalSatisfacaoNota, setModalSatisfacaoNota, modalSatisfacaoFeedback, setModalSatisfacaoFeedback, confirmSatisfacao,
    criarNovoCiclo,
    selectedClientePanel, setSelectedClientePanel,

    transicaoInvalida, pendingDrop, setPendingDrop,
  } = useFunilActions({

    clientes, setClientes, pedidos, interacoes, setInteracoes, loggedUser,
    setAtividades, addNotificacao, jobs, setJobs, campanhas, setCampanhas,
    cadencias, tarefas, setTarefas, loadAllData,
    onConflictCard: (card) => { setActiveView('funil'); setSelectedClientePanel(card) }
  })

  const [isNovoCiclo, setIsNovoCiclo] = React.useState(false)

  const handleNovoCiclo = React.useCallback((cliente: Cliente) => {
    const fakeE = { preventDefault: () => {}, dataTransfer: { effectAllowed: 'move' } } as any
    // Se já existe um card ativo desta empresa em proposta ou negociação, reutiliza-o sem duplicar
    const cardComercialAtivo = clientes.find(
      c => !c.arquivadoDuplicata && ['proposta', 'negociacao'].includes(c.etapa) && mesmaEmpresaNoFunil(c, cliente)
    )
    if (cardComercialAtivo?.etapa === 'negociacao') {
      setSelectedClientePanel(cardComercialAtivo)
      return
    }
    const alvo = cardComercialAtivo || cliente
    const precisaCriarCardCiclo = alvo.etapa !== 'proposta'
    setDraggedItem({ cliente: alvo, fromStage: alvo.etapa || 'proposta' })
    setPendingDrop({ e: fakeE, toStage: 'negociacao' })
    setModalPropostaValor('')
    setIsNovoCiclo(precisaCriarCardCiclo)
    setShowModalProposta(true)
  }, [clientes, setDraggedItem, setPendingDrop, setModalPropostaValor, setShowModalProposta, setSelectedClientePanel])

  // Dashboard Metrics Calculation (memoized)
  const dashboardMetrics = useMemo((): DashboardMetrics => {
    const totalLeads = clientes.length
    const leadsAtivos = clientes.filter(c => (c.diasInativo || 0) <= 15).length
    const hoje = new Date().toISOString().split('T')[0]
    const leadsNovosHoje = clientes.filter(c => c.dataEntradaEtapa?.startsWith(hoje)).length
    const interacoesHoje = interacoes.filter(c => c.data.startsWith(hoje)).length
    const valorTotal = clientes.reduce((sum, c) => sum + (c.valorEstimado || 0), 0)
    const ticketMedio = totalLeads > 0 ? valorTotal / totalLeads : 0
    const taxaConversao = totalLeads > 0 ? (clientes.filter(c => c.etapa === 'follow_up').length / totalLeads) * 100 : 0

    return {
      totalLeads,
      leadsAtivos,
      taxaConversao,
      valorTotal,
      ticketMedio,
      leadsNovosHoje,
      interacoesHoje
    }
  }, [clientes, interacoes])

  const [loginLoading, setLoginLoading] = useState(false)
  const handleLogin = async () => {
    if (loginLoading) return
    setLoginError('')
    setLoginLoading(true)
    try {
      await db.signIn(loginUsuario.trim(), loginSenha)
      const vendedor = await db.getLoggedVendedor()
      if (vendedor) {
        setLoggedUser(vendedor)
        await loadAllData(vendedor)
        setActiveView(viewsPermitidas[vendedor.cargo][0])
        setLoginUsuario('')
        setLoginSenha('')
        startActiveTimer(vendedor.id)
      } else {
        setLoginError('Usuário não encontrado na equipe')
      }
    } catch (err: any) {
      setLoginError(err?.message === 'Invalid login credentials' ? 'Email ou senha inválidos' : (err?.message || 'Erro ao fazer login'))
    } finally {
      setLoginLoading(false)
    }
  }

  // Tela de loading ou login
  if (!authChecked || !loggedUser) {
    return (
      <LoginScreen
        authChecked={authChecked}
        loginUsuario={loginUsuario} setLoginUsuario={setLoginUsuario}
        loginSenha={loginSenha} setLoginSenha={setLoginSenha}
        loginError={loginError} loginLoading={loginLoading}
        handleLogin={handleLogin}
      />
    )
  }

  return (
    <div className="h-screen flex bg-gray-50 dark:bg-gray-950">
      {/* Sidebar backdrop (todas as telas) */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <Sidebar
        activeView={activeView} setActiveView={setActiveView}
        loggedUser={loggedUser} sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen}
        onOpenAI={() => setShowAIModal(true)}
        onSignOut={() => {
          _appExplicitSignOut = true
          setLoggedUser(null)
          setClientes([]); setInteracoes([]); setTarefas([]); setProdutos([])
          setPedidos([]); setVendedores([]); setAtividades([]); setTemplates([])
          setTemplatesMsgs([]); setCadencias([]); setCampanhas([]); setJobs([])
          secondaryLoaded.current.clear()
          sessionStorage.removeItem('wa_auth_token')
          sessionStorage.removeItem('wa_page_alive')
          stopActiveTimer()
          const allKeys = Object.keys(localStorage).filter(k => k.startsWith('crm_active_'))
          allKeys.forEach(k => localStorage.removeItem(k))
          setTimeout(() => {
            disconnectUserWhatsApp().catch(() => {})
            db.signOut().catch(() => {})
          }, 0)
        }}
        pendingAprovacoes={loggedUser.cargo === 'gerente' ? pedidos.filter(p => p.status === 'enviado' || p.status === 'cancelamento_solicitado').length : 0}
        emailUnreadCount={emailUnreadCount}
        onVoltarPortal={onVoltarPortal}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <TopBar
          activeView={activeView} setSidebarOpen={setSidebarOpen}
          notificacoes={notificacoes} showNotifications={showNotifications}
          setShowNotifications={setShowNotifications} markAllRead={markAllRead} markRead={markRead}
          onClickNotificacao={(n) => {
            if (n.titulo.toLowerCase().includes('e-mail')) {
              setActiveView('email')
            } else if (n.acao === 'abrir_tarefa' && n.tarefaId) {
              setHighlightTarefaId(n.tarefaId)
              setActiveView('tarefas')
            } else if (n.acao === 'abrir_tarefa') {
              setHighlightTarefaId(undefined)
              setActiveView('tarefas')
            } else if (n.clienteId) {
              setHighlightTarefaId(undefined)
              const cli = clientes.find(c => c.id === n.clienteId)
              if (cli) setSelectedClientePanel(cli)
            } else if (n.acao === 'abrir_funil') {
              setHighlightTarefaId(undefined)
              setActiveView('funil')
            }
          }}
          onOpenSearch={() => setShowGlobalSearch(true)}
          emailUnreadCount={emailUnreadCount}
          onOpenEmail={() => setActiveView('email')}
          dark={dark} onToggleDark={toggleDark}
        />

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 pb-16 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-sm text-gray-500">Carregando dados...</p>
              </div>
            </div>
          ) : (
            <>
              <AppRouter
                activeView={activeView} loggedUser={loggedUser}
                dataLoading={coreDataLoading}
                dataError={coreDataError}
                clientes={clientes} interacoes={interacoes} vendedores={vendedores}
                tarefas={tarefas} atividades={atividades} templates={templates}
                templatesMsgs={templatesMsgs} cadencias={cadencias} campanhas={campanhas}
                jobs={jobs} produtos={produtos} pedidos={pedidos} dashboardMetrics={dashboardMetrics}
                setClientes={setClientes} setInteracoes={setInteracoes} setVendedores={setVendedores}
                setTarefas={setTarefas} setTemplates={setTemplates} setTemplatesMsgs={setTemplatesMsgs}
                setCampanhas={setCampanhas} setProdutos={setProdutos} setPedidos={setPedidos}
                showToast={showToast} openModal={openModal}
                openModalComDados={(dados) => {
                  setFormData(prev => ({
                    ...prev,
                    razaoSocial: dados.razaoSocial ?? '',
                    cnpj: dados.cnpj ?? '',
                    enderecoCidade: dados.enderecoCidade ?? '',
                    enderecoEstado: dados.enderecoEstado ?? '',
                  }))
                  openModal()
                }}
                handleEditCliente={handleEditCliente}
                handleDragStart={handleDragStart} handleDragOver={handleDragOver} handleDrop={handleDrop}
                requestStageMove={requestStageMove}
                handleQuickAction={handleQuickAction}
                setSelectedClientePanel={(cli, focus) => {
                  setClientePanelFocus(focus || null)
                  setSelectedClientePanel(cli)
                }}
                moverCliente={moverCliente} criarNovoCiclo={criarNovoCiclo}
                startCampanha={startCampanha} runJobNow={runJobNow} addNotificacao={addNotificacao}
                onNovoCiclo={handleNovoCiclo}
                onColetarSatisfacao={async (cliente) => {
                  const titulo = `Coletar satisfação — ${cliente.razaoSocial}`
                  let tarefa = tarefas.find(t => t.clienteId === cliente.id && t.titulo === titulo && t.status === 'pendente')
                  if (!tarefa) {
                    tarefa = await db.insertTarefa({
                      titulo, clienteId: cliente.id, vendedorId: cliente.vendedorId || loggedUser?.id,
                      descricao: 'Registre a satisfação coletada com o cliente nas anotações e informe o resultado ao concluir a tarefa.',
                      data: new Date().toISOString().split('T')[0], tipo: 'ligacao', objetivo: 'pos_venda', origem: 'automatica', criadoPor: 'Automação', status: 'pendente', prioridade: 'alta',
                    })
                    setTarefas(prev => [tarefa!, ...prev])
                  }
                  setHighlightTarefaId(tarefa.id)
                  setActiveView('tarefas')
                }}
                onEmailUnreadChange={(count) => { emailUnreadPrevRef.current = count; setEmailUnreadCount(count) }}
                onVerNoFunil={(c) => { setActiveView('funil'); setSelectedClientePanel(c) }}
                onNavigate={setActiveView}
                highlightTarefaId={highlightTarefaId}
              />
              <PersistentViews
                activeView={activeView}
                pedidos={pedidos}
                clientes={clientes}
                vendedores={vendedores}
                loggedUser={loggedUser}
              />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 border-t border-gray-200 bg-white px-6 py-2 flex items-center justify-center">
          <p className="text-[11px] text-gray-400 text-center">
            Desenvolvido por{' '}
            <span className="font-semibold text-gray-600">Rogério Cassiano</span>
            {' '}·{' '}
            <span className="text-gray-500">Software Engineer — Especialista em Inteligência Artificial</span>
            {' '}·{' '}
            <span className="font-semibold text-gray-600">Bernardo Nery</span>
            {' '}·{' '}
            <span className="text-gray-500">Gerente Comercial</span>
          </p>
        </div>
      </div>

        {/* Modal Novo Cliente */}
        <ClienteFormModal
          showModal={showModal} setShowModal={setShowModal}
          editingCliente={editingCliente} formData={formData} setFormData={setFormData}
          handleInputChange={handleInputChange} handleSubmit={handleSubmit}
          isSaving={isSaving} isLoadingCep={isLoadingCep} isLoadingCnpj={isLoadingCnpj}
          buscarCep={buscarCep} buscarCnpj={buscarCnpj}
          produtos={produtos} vendedores={vendedores}
          clientes={clientes} pedidos={pedidos}
          loggedUser={loggedUser}
          onClickNegocio={(c) => { setShowModal(false); setSelectedClientePanel(c) }}
          onInativarCliente={async (clienteId, motivo) => {
            await moverCliente(clienteId, 'inativo', {
              motivoInativacao: motivo,
              dataInativacao: new Date().toISOString(),
              inativadoPor: loggedUser?.id,
              inativadoPorAbandono: false,
              statusCliente: 'inativo',
            })
            showToast('success', 'Cliente inativado com sucesso!')
          }}
          onReativarCliente={async (clienteId) => {
            const c = clientes.find(x => x.id === clienteId)
            const etapaAnterior = c?.etapaAnterior || 'prospecção'
            await moverCliente(clienteId, etapaAnterior, {
              motivoInativacao: undefined,
              dataInativacao: undefined,
              inativadoPor: undefined,
              inativadoPorAbandono: undefined,
              statusCliente: 'ativo',
            })
            showToast('success', 'Cliente reativado com sucesso!')
          }}
        />

        {/* Modal Assistente IA */}
        <AIModal show={showAIModal} onClose={() => setShowAIModal(false)} clientes={clientes} pedidos={pedidos} vendedores={vendedores} interacoes={interacoes} />

        {/* Painel lateral do cliente */}
        {selectedClientePanel && (
          <ClientePanel
            cliente={clientes.find(x => x.id === selectedClientePanel.id) || selectedClientePanel}
            initialFocus={clientePanelFocus}
            todosClientes={clientes}
            onSelectCardCiclo={(card) => setSelectedClientePanel(card)}
            onCriarNovoCiclo={criarNovoCiclo}
            onTriggerSatisfacao={(c) => { const fakeE = { preventDefault: () => {}, dataTransfer: { effectAllowed: 'move' } } as any; setDraggedItem({ cliente: c, fromStage: c.etapa }); setPendingDrop({ e: fakeE, toStage: 'follow_up' }); setShowModalSatisfacao(true) }}
            interacoes={interacoes}
            atividades={atividades}
            tarefas={tarefas}
            vendedores={vendedores}
            loggedUser={loggedUser}
            onClose={() => { setSelectedClientePanel(null); setClientePanelFocus(null) }}
            onEditCliente={handleEditCliente}
            onMoverCliente={moverCliente}
            onTriggerAmostra={(c) => { const fakeE = { preventDefault: () => {}, dataTransfer: { effectAllowed: 'move' } } as any; setDraggedItem({ cliente: c, fromStage: c.etapa }); setPendingDrop({ e: fakeE, toStage: 'amostra' }); setModalAmostraData(new Date().toISOString().split('T')[0]); setShowModalAmostra(true) }}
            onTriggerNegociacao={(c) => { const fakeE = { preventDefault: () => {}, dataTransfer: { effectAllowed: 'move' } } as any; setIsNovoCiclo(false); setDraggedItem({ cliente: c, fromStage: c.etapa || 'proposta' }); setPendingDrop({ e: fakeE, toStage: 'negociacao' }); setModalPropostaValor(c.valorEstimado?.toString() || ''); setShowModalProposta(true) }}
            onNovoCiclo={handleNovoCiclo}
            onTriggerPerda={(c) => { const fakeE = { preventDefault: () => {}, dataTransfer: { effectAllowed: 'move' } } as any; setDraggedItem({ cliente: c, fromStage: c.etapa }); setPendingDrop({ e: fakeE, toStage: 'perdido' }); setShowMotivoPerda(true) }}
            onDeleteTarefa={async (tarefaId) => {
              try {
                const tAlvo = tarefas.find(t => t.id === tarefaId)
                if (tAlvo) {
                  const cliT = tAlvo.clienteId ? clientes.find(c => c.id === tAlvo.clienteId) : undefined
                  await registrarTarefaExcluida(tAlvo, loggedUser?.nome || 'Gerente', cliT?.etapa)
                }
                await db.deleteTarefa(tarefaId)
                setTarefas(prev => prev.filter(t => t.id !== tarefaId))
                addNotificacao('success', 'Tarefa excluída', 'Tarefa excluída com sucesso.', selectedClientePanel?.id)
              } catch (err) {
                logger.error('Erro ao excluir tarefa:', err)
                addNotificacao('error', 'Erro', 'Erro ao excluir tarefa')
              }
            }}
            setInteracoes={setInteracoes}
            setClientes={setClientes}
            setTarefas={setTarefas}
            addNotificacao={addNotificacao}
            showToast={showToast}
            produtos={produtos}
            pedidos={pedidos}
            onAddPedido={async (p) => {
              const saved = await db.insertPedido(p)
              setPedidos(prev => [...prev, saved])
            }}
            onSolicitarCancelamentoPedido={async (pedidoId, motivo) => {
              await db.solicitarCancelamentoPedido(pedidoId, motivo)
              setPedidos(prev => prev.map(p => p.id === pedidoId ? { ...p, status: 'cancelamento_solicitado', motivoSolicitacaoCancelamento: motivo, statusAnteriorCancelamento: p.status !== 'cancelamento_solicitado' ? p.status : p.statusAnteriorCancelamento, motivoRecusaCancelamento: undefined } : p))
            }}
            onEditarPedido={async (pedidoId, fields) => {
              const atualizado = await db.updatePedido(pedidoId, fields)
              setPedidos(prev => prev.map(p => p.id === pedidoId ? atualizado : p))
            }}
            onVerTarefas={() => {
              setActiveView('tarefas')
              setSelectedClientePanel(null)
            }}
            onVerNoFunil={(cli) => {
              setActiveView('funil')
              setSelectedClientePanel(cli)
            }}
            onExcluirCliente={async (cli) => {
              try {
                await db.deleteCliente(cli.id)
                setClientes(prev => prev.filter(x => x.id !== cli.id))
                setInteracoes(prev => prev.filter(i => i.clienteId !== cli.id))
                setTarefas(prev => prev.filter(t => t.clienteId !== cli.id))
                showToast('success', 'Empresa excluída.')
              } catch (err) {
                logger.error('Erro ao excluir cliente:', err)
                showToast('error', 'Erro ao excluir empresa.')
              }
            }}
            onReativarCliente={async (cli) => {
              const etapaAnterior = cli.etapaAnterior || 'prospecção'
              await moverCliente(cli.id, etapaAnterior, {
                motivoInativacao: undefined,
                dataInativacao: undefined,
                inativadoPor: undefined,
                inativadoPorAbandono: undefined,
                statusCliente: 'ativo',
              })
              showToast('success', 'Cliente reativado com sucesso!')
            }}
          />
        )}

        {/* Toast transição inválida */}
        {transicaoInvalida && (
          <div className="fixed top-4 right-4 z-50 bg-red-600 text-white px-5 py-3 rounded-apple shadow-apple-lg max-w-md animate-pulse">
            <p className="text-sm font-medium">⛔ {transicaoInvalida}</p>
          </div>
        )}

        {/* Modais do Funil (Perda, Amostra, Proposta) */}
        <FunilModals
          showMotivoPerda={showMotivoPerda} setShowMotivoPerda={setShowMotivoPerda}
          motivoPerdaTexto={motivoPerdaTexto} setMotivoPerdaTexto={setMotivoPerdaTexto}
          categoriaPerdaSel={categoriaPerdaSel} setCategoriaPerdaSel={setCategoriaPerdaSel}
          confirmPerda={confirmPerda}
          showModalAmostra={showModalAmostra} setShowModalAmostra={setShowModalAmostra}
          modalAmostraData={modalAmostraData} setModalAmostraData={setModalAmostraData}
          confirmAmostra={confirmAmostra}
          showModalProposta={showModalProposta} setShowModalProposta={setShowModalProposta}
          modalPropostaValor={modalPropostaValor} setModalPropostaValor={setModalPropostaValor}
          confirmProposta={confirmProposta}
          showModalSatisfacao={showModalSatisfacao} setShowModalSatisfacao={setShowModalSatisfacao}
          modalSatisfacaoNota={modalSatisfacaoNota} setModalSatisfacaoNota={setModalSatisfacaoNota}
          modalSatisfacaoFeedback={modalSatisfacaoFeedback} setModalSatisfacaoFeedback={setModalSatisfacaoFeedback}
          confirmSatisfacao={confirmSatisfacao}
          draggedItem={draggedItem} setDraggedItem={setDraggedItem} setPendingDrop={setPendingDrop}
          loggedUser={loggedUser}
          produtos={produtos}
          clientes={clientes}
          pedidos={pedidos}
          onAddPedido={async (p) => {
            const saved = await db.insertPedido(p)
            setPedidos(prev => [...prev, saved])
          }}
          showToast={showToast}
          isNovoCiclo={isNovoCiclo}
          onCloseNovoCiclo={() => { setIsNovoCiclo(false); setDraggedItem(null); setPendingDrop(null) }}
          onClickCliente={handleEditCliente}
          onCriarNovoCiclo={criarNovoCiclo}
        />

        {/* Busca Global */}
        <GlobalSearch
          isOpen={showGlobalSearch}
          onClose={() => setShowGlobalSearch(false)}
          clientes={clientes}
          tarefas={tarefas}
          pedidos={pedidos}
          onSelectCliente={(c) => { setSelectedClientePanel(c); setShowGlobalSearch(false) }}
          onNavigate={(view) => { setActiveView(view); setShowGlobalSearch(false) }}
        />

        {/* Chat Interno — Painel flutuante */}
        {showChat && loggedUser && (
          <ChatInterno
            loggedUser={loggedUser}
            vendedores={vendedores}
            onClose={() => setShowChat(false)}
            onUnreadChange={setChatUnreadTotal}
          />
        )}

        {/* Assistente IA Flutuante (desktop sempre visível com z-30; mobile recolhido no dock) */}
        {loggedUser && (
          <FloatingAIAssistant
            vendedor={loggedUser}
            produtos={produtos}
            externalOpen={floatingAiOpen}
            onExternalChange={setFloatingAiOpen}
            hideTriggerOnMobile
          />
        )}

        {/* Chat Interno — Botão flutuante discreto estilo Apple (desktop) */}
        {loggedUser && (
          <button
            onClick={() => setShowChat(v => !v)}
            className="hidden md:flex fixed bottom-3.5 right-3.5 z-30 w-9 h-9 rounded-full bg-white/90 dark:bg-[#242428]/90 backdrop-blur-xl border border-black/[0.10] dark:border-white/[0.14] text-gray-700 dark:text-gray-200 hover:text-primary-700 dark:hover:text-white shadow-apple items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95"
            title="Chat interno da equipe"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
            {chatUnreadTotal > 0 && !showChat && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1 shadow-sm">
                {chatUnreadTotal > 99 ? '99+' : chatUnreadTotal}
              </span>
            )}
          </button>
        )}

        {/* Item 12: Dock compacto recolhível no celular — oculta-se automaticamente quando qualquer modal/painel está aberto */}
        {loggedUser && !selectedClientePanel && !showModal && !showModalProposta && !showModalAmostra && !showMotivoPerda && !showModalSatisfacao && !showAIModal && !showChat && !floatingAiOpen && (
          <div className="md:hidden fixed bottom-3 right-3 z-30 flex flex-col items-end gap-2">
            {showFloatingDockMobile && (
              <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl p-1.5 flex flex-col gap-1 min-w-[155px]">
                <button
                  onClick={() => { setShowFloatingDockMobile(false); setFloatingAiOpen(true) }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 text-left"
                >
                  <span>✨</span><span>Assistente IA</span>
                </button>
                <button
                  onClick={() => { setShowFloatingDockMobile(false); setShowChat(true) }}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium text-primary-700 dark:text-primary-300 hover:bg-primary-50 dark:hover:bg-primary-900/30 text-left"
                >
                  <span className="flex items-center gap-2"><span>💬</span><span>Chat da Equipe</span></span>
                  {chatUnreadTotal > 0 && (
                    <span className="bg-red-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{chatUnreadTotal}</span>
                  )}
                </button>
                {onVoltarPortal && (
                  <button
                    onClick={() => { setShowFloatingDockMobile(false); onVoltarPortal() }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 text-left border-t border-gray-100 dark:border-gray-800"
                  >
                    <span>←</span><span>Portal Grupo</span>
                  </button>
                )}
              </div>
            )}
            <button
              onClick={() => setShowFloatingDockMobile(v => !v)}
              aria-label="Atalhos rápidos"
              className="w-9 h-9 rounded-full bg-gray-900/80 dark:bg-gray-700/85 text-white shadow-lg flex items-center justify-center text-sm font-bold active:scale-95 relative"
            >
              {showFloatingDockMobile ? '✕' : '⚡'}
              {chatUnreadTotal > 0 && !showFloatingDockMobile && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {chatUnreadTotal > 9 ? '9+' : chatUnreadTotal}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Toast global de feedback */}
        <Toast toastMsg={toastMsg} />

        {/* Banner de nova versão disponível */}
        {newVersionAvailable && (
          <div className="fixed bottom-4 right-4 z-50 bg-[#1D1D1F] text-white px-5 py-4 rounded-2xl shadow-2xl border border-white/[0.12] max-w-sm">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="font-semibold text-sm mb-1">Nova versão disponível</p>
                <p className="text-xs text-white/75 mb-3">Uma atualização do CRM está pronta. Recarregue a página para aplicar.</p>
                <button
                  onClick={reloadApp}
                  className="w-full px-4 py-2 bg-white text-gray-900 rounded-lg text-xs font-semibold hover:bg-gray-100 transition-colors"
                >
                  Recarregar agora
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

// All view components are imported from ./components/views/

export default App
