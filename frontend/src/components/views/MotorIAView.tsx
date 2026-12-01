import React, { useEffect, useState, useCallback, useRef } from 'react'
import {
  CpuChipIcon, PlusIcon, ArrowPathIcon, CheckIcon, XMarkIcon,
  PaperAirplaneIcon, QrCodeIcon, PlayIcon, StopIcon,
  ChatBubbleLeftRightIcon, HandRaisedIcon, PencilSquareIcon,
  PauseCircleIcon, ExclamationTriangleIcon, ShieldCheckIcon,
  BeakerIcon, BoltIcon, ClockIcon, ChevronLeftIcon, ChevronRightIcon,
} from '@heroicons/react/24/outline'
import { authFetch } from '../../lib/botApi'
import RecomprasPanel from './RecomprasPanel'
import { supabase } from '../../lib/supabase'
import type { Vendedor } from '../../types'

const BOT_URL = (import.meta as any).env?.VITE_BOT_URL || 'http://localhost:3002'

interface Props { loggedUser: Vendedor | null; showToast?: (t: 'success' | 'error', s: string) => void; onOpenCliente?: (clienteId: number) => void }

function api(path: string, opts?: RequestInit) {
  return authFetch(`${BOT_URL}/api/motor-ia${path}`, {
    ...opts, headers: { ...(opts?.headers || {}), 'Content-Type': 'application/json' },
  }).then(r => r.json())
}

const OBJETIVO_LABEL: Record<string, string> = {
  agendar_reuniao: 'Agendar reunião (SDR)',
  qualificar: 'Qualificar leads',
  enriquecer_base: 'Enriquecer base (só valida WhatsApp)',
  recompra: 'Recompra (clientes recorrentes)',
}

const CANAL_LABEL: Record<string, string> = { whatsapp: 'WhatsApp', email: 'E-mail', voz: 'Voz' }
const CANAL_ICONE: Record<string, string> = { whatsapp: '💬', email: '✉️', voz: '📞' }

const STATUS_LABEL: Record<string, string> = {
  novo: 'Novo', validado: 'Validado', sem_whatsapp: 'Sem WhatsApp',
  aprovacao_pendente: 'Aguardando aprovação', contatado: 'Contatado',
  respondeu: 'Respondeu', qualificado: 'Qualificado', reuniao: 'Reunião',
  humano: 'Com humano', opt_out: 'Opt-out', descartado: 'Descartado',
}

const STATUS_COR: Record<string, string> = {
  contatado: 'bg-blue-100 text-blue-700', respondeu: 'bg-indigo-100 text-indigo-700',
  qualificado: 'bg-green-100 text-green-700', reuniao: 'bg-green-100 text-green-700',
  humano: 'bg-amber-100 text-amber-700', opt_out: 'bg-red-100 text-red-700',
  sem_whatsapp: 'bg-gray-200 text-gray-500', aprovacao_pendente: 'bg-purple-100 text-purple-700',
}

const RASCUNHO_STATUS: Record<string, { label: string; cor: string }> = {
  pendente: { label: 'Pendente', cor: 'bg-purple-100 text-purple-700' },
  canal_indisponivel: { label: 'Canal indisponível', cor: 'bg-gray-200 text-gray-500' },
  aprovado: { label: 'Aprovado', cor: 'bg-blue-100 text-blue-700' },
  editado: { label: 'Editado', cor: 'bg-indigo-100 text-indigo-700' },
  enviado: { label: 'Enviado', cor: 'bg-green-100 text-green-700' },
  rejeitado: { label: 'Rejeitado', cor: 'bg-red-100 text-red-700' },
}

const AUTONOMIA_LABEL: Record<string, string> = {
  revisar_tudo: 'Revisar tudo',
  responder_sozinho: 'Responder sozinho',
  autonomo_com_regras: 'Autônomo c/ regras',
}
const ACAO_LABEL: Record<string, string> = { abertura: 'Abertura', resposta: 'Resposta', followup: 'Follow-up' }

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// Renderiza um "pensamento" do agente a partir de um evento
function pensamento(e: any): { icon: string; titulo: string; cor: string } | null {
  const p = e.payload || {}
  switch (e.tipo) {
    case 'classificacao':
      return { icon: '🧭', titulo: `Intenção: ${p.intencao}${p.confianca ? ` (${Math.round(p.confianca * 100)}%)` : ''}${p.justificativa ? ` — ${p.justificativa}` : ''}`, cor: 'border-blue-200 bg-blue-50' }
    case 'base_consultada':
      return { icon: '📚', titulo: `Base consultada: ${(p.itens || []).slice(0, 3).join(', ') || 'nenhum item'}${(p.itens || []).length > 3 ? ` (+${p.itens.length - 3})` : ''}`, cor: 'border-emerald-200 bg-emerald-50' }
    case 'geracao':
      return { icon: '✍️', titulo: `Rascunho gerado (${p.tipo || 'resposta'})`, cor: 'border-indigo-200 bg-indigo-50' }
    case 'variacao_check':
      return p.aceita === false
        ? { icon: '🔀', titulo: `Variação REJEITADA: ${p.motivo} (sim ${Math.round((p.similaridade_max || 0) * 100)}%)`, cor: 'border-orange-200 bg-orange-50' }
        : { icon: '🔀', titulo: `Variação ok (sim ${Math.round((p.similaridade_max || 0) * 100)}%)`, cor: 'border-teal-200 bg-teal-50' }
    case 'validacao':
      return p.aprovado === false
        ? { icon: '🛡️', titulo: `Validador REPROVOU: ${(p.problemas || [p.motivo]).join(', ') || 'sem motivo'}`, cor: 'border-red-200 bg-red-50' }
        : { icon: '🛡️', titulo: 'Validador aprovou a mensagem', cor: 'border-green-200 bg-green-50' }
    case 'rascunho_criado':
      return { icon: '📋', titulo: `Rascunho na fila (${p.canal || 'whatsapp'} · ${p.tipo}${p.angulo ? ` · ${p.angulo}` : ''})`, cor: 'border-purple-200 bg-purple-50' }
    case 'envio_bloqueado':
      return { icon: '⛔', titulo: `Bloqueado pelo canSend: ${p.motivo}`, cor: 'border-orange-200 bg-orange-50' }
    case 'canSend_bloqueio':
      return { icon: '⛔', titulo: `canSend negou (${p.canal || 'whatsapp'}): ${p.motivo}`, cor: 'border-orange-200 bg-orange-50' }
    case 'envio_ok':
      return { icon: '✉️', titulo: `Mensagem enviada${p.canal ? ` (${p.canal})` : ''}`, cor: 'border-green-200 bg-green-50' }
    case 'opt_out':
      return { icon: '🛑', titulo: `Opt-out detectado${p.gatilho ? `: "${p.gatilho}"` : ''}`, cor: 'border-red-300 bg-red-50' }
    case 'escalado_humano':
      return { icon: '🚨', titulo: `Escalado para humano${p.motivo ? `: ${p.motivo}` : ''}`, cor: 'border-amber-200 bg-amber-50' }
    case 'reuniao':
      return { icon: '📅', titulo: `Lead quer reunião${p.detalhe ? ` — ${p.detalhe}` : ''}`, cor: 'border-green-300 bg-green-50' }
    case 'inbound':
      return { icon: '📥', titulo: 'Mensagem recebida — processando', cor: 'border-gray-200 bg-gray-50' }
    case 'takeover':
      return { icon: '✋', titulo: 'Humano assumiu a conversa', cor: 'border-amber-200 bg-amber-50' }
    case 'validacao_whatsapp':
      return p.valido === false
        ? { icon: '📞', titulo: 'Número sem WhatsApp', cor: 'border-gray-200 bg-gray-50' }
        : { icon: '📞', titulo: 'Número validado no WhatsApp', cor: 'border-green-200 bg-green-50' }
    default:
      return { icon: '·', titulo: `${e.tipo}${p.motivo ? `: ${p.motivo}` : ''}`, cor: 'border-gray-200 bg-gray-50' }
  }
}

type Aba = 'decisoes' | 'conversas' | 'agentes' | 'leads' | 'reunioes' | 'recompras' | 'desempenho' | 'conformidade' | 'simulador'

export default function MotorIAView({ loggedUser, showToast, onOpenCliente }: Props) {
  const [aba, setAba] = useState<Aba>('decisoes')
  const [agentes, setAgentes] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [rascunhos, setRascunhos] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [agenteSel, setAgenteSel] = useState<number | null>(null)
  const [canais, setCanais] = useState<any[]>([])
  const [leadSel, setLeadSel] = useState<number | null>(null)
  const [conversa, setConversa] = useState<{ lead: any; mensagens: any[] } | null>(null)
  const [decisao, setDecisao] = useState<any>(null)
  const [rascSel, setRascSel] = useState<number | null>(null)
  const [edicao, setEdicao] = useState('')
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [confirmLote, setConfirmLote] = useState(false)
  const [novosEventos, setNovosEventos] = useState(0)
  const [desfazer, setDesfazer] = useState<number | null>(null)  // agente_id pausável p/ desfazer
  const [wizard, setWizard] = useState<null | { passo: number }>(null)
  const [editando, setEditando] = useState<any | null>(null)
  const [optouts, setOptouts] = useState<any[]>([])
  const [simResult, setSimResult] = useState<any | null>(null)
  const [simSelecionados, setSimSelecionados] = useState<Set<number>>(new Set())
  const [simulando, setSimulando] = useState(false)
  const [filtroTipo, setFiltroTipo] = useState('')
  const [timeline, setTimeline] = useState<any[]>([])
  const [verTimeline, setVerTimeline] = useState(false)
  const [compilacao, setCompilacao] = useState<Record<string, any>>({})
  const [novaRegra, setNovaRegra] = useState('')
  const [form, setForm] = useState<any>({
    nome: 'Luna', objetivo: 'agendar_reuniao',
    prompt_personalidade: 'Consultiva, direta e simpática. Apresenta-se sempre como assistente virtual da Wolf Tech — nunca finge ser pessoa.',
    limite_diario: 20, segmentos_alvo: '',
    horario_inicio: '08:00', horario_fim: '18:00', dias_semana: [1, 2, 3, 4, 5] as number[],
    auto_responder: false, numeros_permitidos: '',
  })
  const [qr, setQr] = useState<Record<number, string>>({})
  const [importando, setImportando] = useState(false)
  const [filtroImp, setFiltroImp] = useState({ segmento: '', uf: 'MG', limite: 500 })
  const chatEndRef = useRef<HTMLDivElement>(null)
  const desfazerTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api('/agentes'), api('/stats')])
      setAgentes(a.data || [])
      setStats(s.data)
      if (!agenteSel && a.data?.length) setAgenteSel(a.data[0].id)
    } catch (e: any) { showToast?.('error', e.message) }
  }, [showToast, agenteSel])

  const loadRascunhos = useCallback(async () => {
    const [p, ind] = await Promise.all([
      api('/rascunhos?status=pendente'),
      api('/rascunhos?status=canal_indisponivel'),
    ])
    setRascunhos([...(p.data || []), ...(ind.data || [])])
  }, [])

  const loadLeads = useCallback(async (agenteId: number) => {
    const r = await api(`/agentes/${agenteId}/leads`)
    setLeads(r.data || [])
  }, [])

  const loadCanais = useCallback(async (agenteId: number) => {
    const r = await api(`/agentes/${agenteId}/canais`)
    if (r.success) setCanais(r.data || [])
  }, [])

  const loadTimeline = useCallback(async (agenteId: number, tipo?: string) => {
    const r = await api(`/agentes/${agenteId}/eventos?limit=200${tipo ? `&tipo=${tipo}` : ''}`)
    setTimeline(r.data || [])
  }, [])

  const loadOptouts = useCallback(async () => {
    const r = await api('/conformidade/optouts')
    if (r.success) setOptouts(r.data || [])
  }, [])

  const abrirConversa = useCallback(async (leadId: number) => {
    setLeadSel(leadId)
    const [c, d] = await Promise.all([api(`/leads/${leadId}/conversa`), api(`/leads/${leadId}/decisao`)])
    if (c.success) setConversa(c.data)
    if (d.success) setDecisao(d.data)
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
  }, [])

  useEffect(() => { load() }, []) // eslint-disable-line
  useEffect(() => {
    if (aba === 'decisoes') loadRascunhos()
    if (aba === 'conversas' && agenteSel) { loadLeads(agenteSel); loadCanais(agenteSel) }
    if (aba === 'conformidade') loadOptouts()
    if (aba === 'agentes' && agenteSel) loadLeads(agenteSel)
    const t = setInterval(() => { load(); if (aba === 'decisoes') loadRascunhos() }, 15000)
    return () => clearInterval(t)
  }, [aba, agenteSel, load, loadRascunhos, loadLeads, loadCanais, loadOptouts])

  // Realtime "calmo": conta novos eventos SEM reordenar a lista enquanto o
  // usuário lê — mostra pílula "N novos" e só atualiza ao clicar (spec UX 7)
  useEffect(() => {
    if (aba !== 'conversas' || !agenteSel) return
    const ch = supabase.channel(`conversas-${agenteSel}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'agente_eventos', filter: `agente_id=eq.${agenteSel}` }, () => {
        setNovosEventos(n => n + 1)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'agente_leads', filter: `agente_id=eq.${agenteSel}` }, () => {
        loadLeads(agenteSel)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch); setNovosEventos(0) }
  }, [aba, agenteSel, loadLeads])

  // ── Atalhos de teclado (spec UX 4): J/K navegar, A aprovar, E editar, R rejeitar
  useEffect(() => {
    if (aba !== 'decisoes') return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const idx = rascunhos.findIndex(r => r.id === rascSel)
      if (e.key === 'j' || e.key === 'ArrowDown') {
        const next = rascunhos[Math.min(idx + 1, rascunhos.length - 1)]
        if (next) { setRascSel(next.id); setEdicao(next.mensagem) }
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        const prev = rascunhos[Math.max(idx - 1, 0)]
        if (prev) { setRascSel(prev.id); setEdicao(prev.mensagem) }
      } else if (e.key === 'a' && idx >= 0) aprovar(rascunhos[idx])
      else if (e.key === 'r' && idx >= 0) rejeitar(rascunhos[idx])
      else if (e.key === 'e' && idx >= 0) {
        document.getElementById('editor-rascunho')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [aba, rascunhos, rascSel]) // eslint-disable-line

  const salvar = async () => {
    const body: any = {
      ...form,
      segmentos_alvo: (typeof form.segmentos_alvo === 'string' ? form.segmentos_alvo : '').split(',').map((s: string) => s.trim()).filter(Boolean),
      numeros_permitidos: (typeof form.numeros_permitidos === 'string' ? form.numeros_permitidos : '').split(',').map((s: string) => s.trim()).filter(Boolean),
    }
    const r = editando
      ? await api(`/agentes/${editando.id}`, { method: 'PUT', body: JSON.stringify(body) })
      : await api('/agentes', { method: 'POST', body: JSON.stringify(body) })
    if (r.success) {
      showToast?.('success', editando ? 'Agente atualizado' : 'Agente criado (modo teste ligado)')
      setWizard(null); setEditando(null); load()
    } else showToast?.('error', r.error)
  }

  const salvarParcial = async (id: number, campos: any) => {
    const r = await api(`/agentes/${id}`, { method: 'PUT', body: JSON.stringify(campos) })
    if (r.success) { showToast?.('success', 'Salvo'); load() }
    else showToast?.('error', r.error)
    return r
  }

  const iniciarEdicao = (a: any) => setEditando(a)

  const killSwitch = async (a: any) => {
    const pausar = !a.pausado
    await api(`/agentes/${a.id}`, { method: 'PUT', body: JSON.stringify({ pausado: pausar }) })
    if (pausar) {
      // 1 clique, sem modal — com Desfazer por 8s (spec UX 2)
      setDesfazer(a.id)
      if (desfazerTimer.current) clearTimeout(desfazerTimer.current)
      desfazerTimer.current = setTimeout(() => setDesfazer(null), 8000)
    } else {
      setDesfazer(null)
      showToast?.('success', `${a.nome} retomado`)
    }
    load()
  }

  const conectar = async (a: any) => {
    const r = await api(`/agentes/${a.id}/conectar`, { method: 'POST' })
    if (r.success) {
      showToast?.('success', r.sessao?.status === 'qr' ? 'Escaneie o QR' : 'Conectando...')
      const poll = setInterval(async () => {
        const q = await api(`/agentes/${a.id}/qr`)
        if (q.qr) setQr(prev => ({ ...prev, [a.id]: q.qr }))
        if (q.sessao?.conectado) { clearInterval(poll); setQr(prev => ({ ...prev, [a.id]: '' })); load() }
      }, 2000)
      setTimeout(() => clearInterval(poll), 120000)
    }
  }

  const importar = async (a: any) => {
    setImportando(true)
    const r = await api(`/agentes/${a.id}/importar-leads`, {
      method: 'POST', body: JSON.stringify({ ...filtroImp, limite: Number(filtroImp.limite) }),
    })
    setImportando(false)
    if (r.success) { showToast?.('success', `${r.importados} leads na fila`); load() }
    else showToast?.('error', r.error)
  }

  const aprovar = async (r: any, editada?: string) => {
    const res = await api(`/rascunhos/${r.id}/aprovar`, {
      method: 'POST', body: JSON.stringify(editada && editada !== r.mensagem ? { mensagem_editada: editada } : {}),
    })
    if (res.success) {
      showToast?.('success', 'Enviado')
      const next = rascunhos.filter(x => x.id !== r.id)
      setRascunhos(next)
      if (rascSel === r.id) { setRascSel(next[0]?.id || null); setEdicao(next[0]?.mensagem || '') }
      load(); if (leadSel) abrirConversa(leadSel)
    } else showToast?.('error', res.erro || 'Falha no envio')
  }

  const rejeitar = async (r: any) => {
    const motivo = prompt('Motivo da rejeição (opcional):') || ''
    await api(`/rascunhos/${r.id}/rejeitar`, { method: 'POST', body: JSON.stringify({ motivo }) })
    loadRascunhos()
    if (rascSel === r.id) setRascSel(null)
  }

  const aprovarLote = async () => {
    const ids = [...selecionados]
    setConfirmLote(false)
    const r = await api('/rascunhos/aprovar-lote', { method: 'POST', body: JSON.stringify({ ids }) })
    if (r.success) {
      showToast?.('success', `${r.aprovados} enviados${r.pulados ? ` (${r.pulados} pulados — canal indisponível ou já tratado)` : ''}`)
      setSelecionados(new Set()); loadRascunhos(); load()
    } else showToast?.('error', r.error)
  }

  const takeover = async (leadId: number) => {
    await api(`/leads/${leadId}/takeover`, { method: 'POST' })
    showToast?.('success', 'Você assumiu a conversa — agente silenciado')
    if (leadSel === leadId) abrirConversa(leadId)
    if (agenteSel) loadLeads(agenteSel)
  }

  const pausarConversa = async (lead: any) => {
    // "Pausar nesta conversa" = silencia o agente nela sem takeover visual
    await api(`/leads/${lead.id}/takeover`, { method: 'POST' })
    showToast?.('success', 'Agente pausado nesta conversa')
    if (leadSel === lead.id) abrirConversa(lead.id)
  }

  const compilar = async (texto: string, key: string) => {
    const r = await api('/regras/compilar', { method: 'POST', body: JSON.stringify({ texto }) })
    setCompilacao(prev => ({ ...prev, [key]: r }))
    return r
  }

  const simular = async () => {
    if (!agenteSel || simSelecionados.size === 0) return
    setSimulando(true); setSimResult(null)
    const r = await api('/simulador/aberturas', {
      method: 'POST', body: JSON.stringify({ agente_id: agenteSel, lead_ids: [...simSelecionados] }),
    })
    setSimulando(false)
    if (r.success) setSimResult(r.data)
    else showToast?.('error', r.error)
  }

  if (loggedUser?.cargo !== 'gerente') {
    return <div className="p-8 text-center text-gray-500">Motor de IA — acesso restrito a gerentes.</div>
  }

  const pendentes = rascunhos.filter(r => r.status === 'pendente').length
  const agenteAtivo = agentes.find(a => a.id === agenteSel)
  const rascAtivo = rascunhos.find(r => r.id === rascSel)

  // "próximo envio em Xs" — countdown baseado em ultimo_envio_em + 45s
  const proxEnvio = (() => {
    if (!agenteAtivo?.ultimo_envio_em) return null
    const falta = 45_000 - (Date.now() - new Date(agenteAtivo.ultimo_envio_em).getTime())
    return falta > 0 ? Math.ceil(falta / 1000) : null
  })()

  const feed: any[] = []
  if (conversa) {
    for (const m of conversa.mensagens) feed.push({ kind: 'msg', ts: m.created_at, m })
    for (const e of (decisao?.eventos || [])) feed.push({ kind: 'evt', ts: e.created_at, e })
    feed.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
  }

  return (
    <div className="flex flex-col min-h-0 flex-1 bg-gray-50">
      {/* ══ BARRA DE SEGURANÇA fixa (spec UX 2) ══ */}
      <div className="shrink-0 bg-slate-900 text-white px-4 py-2 flex items-center gap-4 text-xs">
        <div className="flex items-center gap-2">
          <CpuChipIcon className="w-5 h-5 text-indigo-300" />
          <span className="font-bold text-sm">Motor de IA</span>
        </div>
        {agenteAtivo && (
          <>
            <select className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs"
              value={agenteSel || ''} onChange={e => setAgenteSel(Number(e.target.value))}>
              {agentes.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
            {/* status por canal */}
            {canais.map(c => (
              <span key={c.canal} title={c.implementado ? `${CANAL_LABEL[c.canal]}: ${c.enviados_hoje} enviados hoje` : `${CANAL_LABEL[c.canal]}: stub (Fase futura)`}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${!c.implementado ? 'bg-slate-800 text-slate-500' : c.status === 'online' ? 'bg-green-900 text-green-300' : 'bg-slate-700 text-slate-300'}`}>
                {CANAL_ICONE[c.canal]} {c.status === 'online' ? 'on' : c.implementado ? 'off' : 'stub'}
                <span className="text-slate-400">{c.enviados_hoje}</span>
              </span>
            ))}
            {stats && <span className="text-slate-300">hoje: <b>{stats.enviados_hoje}</b>/{agenteAtivo.teto_por_canal?.whatsapp ?? agenteAtivo.limite_diario} · {stats.tokens_hoje.toLocaleString()} tok</span>}
            {proxEnvio !== null && <span className="text-amber-300"><ClockIcon className="w-3.5 h-3.5 inline" /> próximo envio em {proxEnvio}s</span>}
            {agenteAtivo.modo_teste && <span className="px-2 py-0.5 rounded-full bg-amber-900 text-amber-300 font-semibold">MODO TESTE ({(agenteAtivo.numeros_permitidos || []).length} números)</span>}
            {desfazer === agenteAtivo.id ? (
              <button onClick={() => killSwitch(agenteAtivo)}
                className="ml-auto px-3 py-1 rounded-lg bg-amber-500 text-slate-900 font-bold text-xs">
                ↩ Desfazer pausa
              </button>
            ) : (
              <button onClick={() => killSwitch(agenteAtivo)}
                className={`ml-auto px-3 py-1 rounded-lg font-bold text-xs ${agenteAtivo.pausado ? 'bg-green-600 hover:bg-green-500' : 'bg-red-600 hover:bg-red-500'}`}>
                {agenteAtivo.pausado ? '▶ RETOMAR' : '⏸ PAUSAR AGENTE'}
              </button>
            )}
          </>
        )}
      </div>

      {/* ══ Navegação das 7 áreas + simulador ══ */}
      <div className="shrink-0 bg-white border-b px-4 flex gap-1 overflow-x-auto">
        {([
          ['decisoes', `Decisões${pendentes ? ` (${pendentes})` : ''}`],
          ['conversas', 'Conversas'],
          ['agentes', 'Agentes'],
          ['leads', 'Leads'],
          ['reunioes', 'Reuniões'],
          ['recompras', 'Recompras'],
          ['desempenho', 'Desempenho'],
          ['conformidade', 'Conformidade'],
          ['simulador', '🧪 Simulador'],
        ] as [Aba, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setAba(k)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${aba === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {aba === 'recompras' && (
          <div className="p-4"><RecomprasPanel onOpenCliente={onOpenCliente} agentes={agentes} showToast={showToast} /></div>
        )}
        {/* ════════════ DECISÕES (tela inicial — spec: supervisionar) ════════════ */}
        {aba === 'decisoes' && (
          <div className="grid grid-cols-12 h-full min-h-[560px]">
            {/* Coluna 1: fila */}
            <div className="col-span-12 md:col-span-3 border-r bg-white overflow-y-auto">
              <div className="sticky top-0 bg-white border-b px-3 py-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-500 uppercase">Fila de decisões</p>
                {selecionados.size > 0 && (
                  <button onClick={() => setConfirmLote(true)} className="text-xs bg-green-600 text-white px-2 py-1 rounded">
                    Aprovar {selecionados.size}
                  </button>
                )}
              </div>
              {rascunhos.length === 0 && (
                <div className="p-8 text-center text-gray-400">
                  <CheckIcon className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                  <p className="text-sm">Nada pendente.</p>
                </div>
              )}
              {rascunhos.map(r => {
                const bloqueado = r.status === 'canal_indisponivel'
                return (
                  <div key={r.id} onClick={() => { setRascSel(r.id); setEdicao(r.mensagem) }}
                    className={`px-3 py-2.5 border-b cursor-pointer hover:bg-indigo-50 ${rascSel === r.id ? 'bg-indigo-50 border-l-2 border-l-indigo-600' : ''} ${bloqueado ? 'opacity-60' : ''}`}>
                    <div className="flex items-start gap-2">
                      {!bloqueado && (
                        <input type="checkbox" className="mt-1 rounded" checked={selecionados.has(r.id)}
                          onClick={e => e.stopPropagation()}
                          onChange={e => {
                            const s = new Set(selecionados)
                            e.target.checked ? s.add(r.id) : s.delete(r.id)
                            setSelecionados(s)
                          }} />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          {r.agente_leads?.socio_nome || r.agente_leads?.nome_fantasia || r.agente_leads?.razao_social || r.agente_leads?.telefone_normalizado}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[10px] text-gray-400">{CANAL_ICONE[r.canal || 'whatsapp']} {r.tipo}</span>
                          {r.angulo && <span className="text-[10px] px-1 rounded bg-teal-50 text-teal-700">{r.angulo}</span>}
                          <span className={`text-[10px] px-1 rounded ${RASCUNHO_STATUS[r.status]?.cor || 'bg-gray-100'}`}>{RASCUNHO_STATUS[r.status]?.label}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Coluna 2: rascunho + ações */}
            <div className="col-span-12 md:col-span-5 bg-white overflow-y-auto p-4">
              {rascAtivo ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      {rascAtivo.agente_leads?.socio_nome || rascAtivo.agente_leads?.razao_social || 'Lead'}
                      <span className="ml-2 text-xs font-normal text-gray-400">
                        {rascAtivo.agentes_ia?.nome} · {CANAL_LABEL[rascAtivo.canal || 'whatsapp']} · passo {rascAtivo.passo}
                      </span>
                    </p>
                  </div>
                  {rascAtivo.status === 'canal_indisponivel' ? (
                    <div className="rounded-lg border-2 border-dashed border-gray-200 p-4 text-center text-sm text-gray-500">
                      <ExclamationTriangleIcon className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                      Canal <b>{CANAL_LABEL[rascAtivo.canal]}</b> ainda não implementado — este rascunho é só prévia e nunca será enviado.
                    </div>
                  ) : (
                    <>
                      <textarea id="editor-rascunho" value={edicao} onChange={e => setEdicao(e.target.value)} rows={5}
                        className="w-full border rounded-lg p-3 text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-200 outline-none" />
                      {edicao !== rascAtivo.mensagem && (
                        <div className="text-xs bg-indigo-50 border border-indigo-100 rounded-lg p-2">
                          <p className="font-semibold text-indigo-700 mb-1">Diff (original → editado):</p>
                          <p className="line-through text-gray-400">{rascAtivo.mensagem}</p>
                          <p className="text-gray-800 mt-1">{edicao}</p>
                        </div>
                      )}
                      <div className="flex gap-2 flex-wrap">
                        <button onClick={() => aprovar(rascAtivo, edicao)} className="flex items-center gap-1.5 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700">
                          <PaperAirplaneIcon className="w-4 h-4" /> {edicao !== rascAtivo.mensagem ? 'Enviar editado' : 'Aprovar e enviar'} <kbd className="text-[10px] bg-green-700 px-1 rounded">A</kbd>
                        </button>
                        <button onClick={() => document.getElementById('editor-rascunho')?.focus()} className="px-3 py-2 rounded-lg text-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                          <PencilSquareIcon className="w-4 h-4 inline" /> Editar <kbd className="text-[10px]">E</kbd>
                        </button>
                        <button onClick={() => rejeitar(rascAtivo)} className="px-3 py-2 rounded-lg text-sm bg-red-50 text-red-600 hover:bg-red-100">
                          <XMarkIcon className="w-4 h-4 inline" /> Rejeitar <kbd className="text-[10px]">R</kbd>
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-400">Atalhos: J/K navegar · A aprovar · E editar · R rejeitar</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-gray-400 text-sm">Selecione um item da fila</div>
              )}
            </div>

            {/* Coluna 3: "Por quê" — racional, validador, base */}
            <div className="col-span-12 md:col-span-4 bg-gray-50 overflow-y-auto p-4">
              {rascAtivo ? (
                <div className="space-y-3 text-sm">
                  <p className="text-xs font-semibold text-gray-400 uppercase">Por quê</p>
                  {rascAtivo.variacao && (
                    <div className="bg-white rounded-lg border p-3">
                      <p className="text-xs font-semibold text-teal-700 mb-1">🔀 Variação sorteada</p>
                      <p className="text-xs text-gray-600">
                        ângulo <b>{rascAtivo.variacao.angulo}</b> · estilo <b>{rascAtivo.variacao.estilo}</b> · {rascAtivo.variacao.tamanho} · convite <b>{rascAtivo.variacao.convite}</b>
                      </p>
                    </div>
                  )}
                  <div className="bg-white rounded-lg border p-3">
                    <p className="text-xs font-semibold text-gray-500 mb-1">🛡️ Veredito do validador</p>
                    {rascAtivo.avaliacao_validador?.camada === 'deterministica'
                      ? <p className="text-xs text-green-700">✓ Passou na camada determinística (fatos conferem com a base)</p>
                      : rascAtivo.avaliacao_validador?.aprovado !== false
                        ? <p className="text-xs text-green-700">✓ Aprovado pelo validador</p>
                        : <p className="text-xs text-amber-700">⚠ {(rascAtivo.avaliacao_validador?.problemas || []).join(', ') || 'ver detalhes'}</p>}
                    {rascAtivo.avaliacao_validador && (
                      <details className="mt-1"><summary className="text-[10px] text-gray-400 cursor-pointer">detalhes técnicos</summary>
                        <pre className="mt-1 text-[10px] text-gray-500 whitespace-pre-wrap max-h-40 overflow-auto">{JSON.stringify(rascAtivo.avaliacao_validador, null, 2)}</pre>
                      </details>
                    )}
                  </div>
                  <div className="bg-white rounded-lg border p-3">
                    <p className="text-xs font-semibold text-gray-500 mb-1">📇 Lead</p>
                    <p className="text-xs text-gray-600">
                      {rascAtivo.agente_leads?.razao_social}<br />
                      {rascAtivo.agente_leads?.municipio}/{rascAtivo.agente_leads?.uf} · {rascAtivo.agente_leads?.segmento}<br />
                      <span className="text-gray-400">{rascAtivo.agente_leads?.telefone_normalizado?.slice(0, 6)}••••{rascAtivo.agente_leads?.telefone_normalizado?.slice(-2)}</span>
                    </p>
                    <button onClick={() => { setAba('conversas'); if (rascAtivo.agente_lead_id) abrirConversa(rascAtivo.agente_lead_id) }}
                      className="mt-2 text-xs text-indigo-600 hover:underline">ver conversa completa →</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-8">Racional da decisão aparece aqui</p>
              )}
            </div>
          </div>
        )}

        {/* ════════════ CONVERSAS (Mente do Agente migrada) ════════════ */}
        {aba === 'conversas' && (
          <div className="flex flex-col h-full min-h-[600px] p-4">
            <div className="shrink-0 flex items-center gap-3 mb-3 bg-white border rounded-xl px-4 py-2.5">
              {novosEventos > 0 && (
                <button onClick={() => { setNovosEventos(0); if (leadSel) abrirConversa(leadSel) }}
                  className="text-xs bg-indigo-600 text-white px-2.5 py-1 rounded-full animate-pulse">
                  {novosEventos} novo{novosEventos > 1 ? 's' : ''} evento{novosEventos > 1 ? 's' : ''} — atualizar
                </button>
              )}
              <button onClick={() => setVerTimeline(v => !v)} className="ml-auto text-xs text-gray-500 hover:text-gray-700">
                {verTimeline ? '← Conversas' : 'Linha do tempo →'}
              </button>
            </div>

            {verTimeline ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <select className="border rounded-lg p-2 text-sm" value={filtroTipo} onChange={e => { setFiltroTipo(e.target.value); if (agenteSel) loadTimeline(agenteSel, e.target.value || undefined) }}>
                    <option value="">Todos os eventos</option>
                    {['classificacao', 'geracao', 'variacao_check', 'validacao', 'rascunho_criado', 'envio_ok', 'envio_bloqueado', 'canSend_bloqueio', 'opt_out', 'escalado_humano', 'reuniao', 'base_consultada'].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <button onClick={() => agenteSel && loadTimeline(agenteSel, filtroTipo || undefined)} className="p-2 hover:bg-gray-100 rounded-lg">
                    <ArrowPathIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="bg-white rounded-xl border divide-y">
                  {timeline.length === 0 && <p className="p-8 text-center text-sm text-gray-400">Sem eventos — clique em atualizar ou aguarde o agente trabalhar.</p>}
                  {[...timeline].reverse().map(e => {
                    const t = pensamento(e)
                    return (
                      <details key={e.id} className="px-4 py-2.5">
                        <summary className="flex items-center gap-3 text-sm cursor-pointer select-none">
                          <span className="text-xs text-gray-400 w-20 shrink-0">{new Date(e.created_at).toLocaleTimeString('pt-BR')}</span>
                          <span>{t?.icon} <span className="text-gray-700">{t?.titulo || e.tipo}</span></span>
                          {e.tokens_in + e.tokens_out > 0 && <span className="ml-auto text-[10px] text-gray-400">{e.tokens_in + e.tokens_out} tok</span>}
                        </summary>
                        <pre className="mt-2 ml-24 whitespace-pre-wrap text-[10px] text-gray-500 bg-gray-50 rounded p-2 max-h-40 overflow-auto">{JSON.stringify(e.payload, null, 2)}</pre>
                      </details>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
                <div className="col-span-3 overflow-y-auto space-y-2 pr-1">
                  {leads.map(l => (
                    <div key={l.id} onClick={() => abrirConversa(l.id)}
                      className={`bg-white rounded-lg border p-3 cursor-pointer hover:border-indigo-300 ${leadSel === l.id ? 'border-indigo-500 ring-1 ring-indigo-200' : ''}`}>
                      <div className="flex justify-between items-center gap-1">
                        <p className="text-sm font-medium truncate">{l.socio_nome || l.nome_fantasia || l.razao_social || `${l.telefone_normalizado?.slice(0, 8)}••••`}</p>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${STATUS_COR[l.status] || 'bg-gray-100 text-gray-600'}`}>
                          {STATUS_LABEL[l.status] || l.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 truncate">{l.razao_social} · {l.municipio}/{l.uf}</p>
                    </div>
                  ))}
                  {agenteSel && leads.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Fila vazia — importe leads na aba Agentes.</p>}
                </div>

                <div className="col-span-6 bg-white rounded-xl border flex flex-col min-h-0">
                  {conversa ? (
                    <>
                      <div className="shrink-0 flex justify-between items-center px-4 py-3 border-b">
                        <div>
                          <p className="font-semibold">{conversa.lead.socio_nome || conversa.lead.nome_fantasia || conversa.lead.razao_social}</p>
                          <p className="text-xs text-gray-400">{conversa.lead.telefone_normalizado} · {STATUS_LABEL[conversa.lead.status]}</p>
                        </div>
                        {conversa.lead.status !== 'humano' && (
                          <div className="flex gap-2">
                            <button onClick={() => pausarConversa(conversa.lead)} title="Pausar agente só nesta conversa"
                              className="flex items-center gap-1.5 text-sm bg-gray-50 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-100 border">
                              <PauseCircleIcon className="w-4 h-4" /> Pausar aqui
                            </button>
                            <button onClick={() => takeover(conversa.lead.id)} className="flex items-center gap-1.5 text-sm bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg hover:bg-amber-100">
                              <HandRaisedIcon className="w-4 h-4" /> Assumir
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2">
                        {feed.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Sem atividade ainda.</p>}
                        {feed.map((item, i) => item.kind === 'msg' ? (
                          <div key={`m${item.m.id}`} className={`flex ${item.m.direcao === 'out' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${item.m.direcao === 'out' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
                              {item.m.mensagem}
                              <p className={`text-[10px] mt-1 ${item.m.direcao === 'out' ? 'text-indigo-200' : 'text-gray-400'}`}>
                                {new Date(item.m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          </div>
                        ) : (() => {
                          const t = pensamento(item.e)
                          if (!t || item.e.tipo === 'worker_tick' || item.e.tipo === 'inbound') return null
                          return (
                            <details key={`e${item.e.id || i}`} className={`mx-6 rounded-lg border px-3 py-1.5 text-xs text-gray-600 ${t.cor}`}>
                              <summary className="cursor-pointer select-none"><span className="mr-1.5">{t.icon}</span>{t.titulo}</summary>
                              <pre className="mt-1.5 whitespace-pre-wrap text-[10px] text-gray-500 max-h-40 overflow-auto">{JSON.stringify(item.e.payload, null, 2)}</pre>
                              {item.e.tokens_in + item.e.tokens_out > 0 && <p className="text-[10px] text-gray-400 mt-1">{item.e.tokens_in + item.e.tokens_out} tokens</p>}
                            </details>
                          )
                        })())}
                        <div ref={chatEndRef} />
                      </div>
                      {decisao?.rascunhoPendente && (
                        <div className="shrink-0 border-t bg-purple-50 px-4 py-3">
                          <p className="text-xs font-semibold text-purple-700 mb-1">📋 Rascunho pendente ({decisao.rascunhoPendente.tipo} · {decisao.rascunhoPendente.canal || 'whatsapp'})</p>
                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{decisao.rascunhoPendente.mensagem}</p>
                          {decisao.rascunhoPendente.status !== 'canal_indisponivel' && (
                            <div className="mt-2 flex gap-2">
                              <button onClick={() => aprovar(decisao.rascunhoPendente)} className="text-xs bg-green-600 text-white px-3 py-1.5 rounded-lg">Aprovar e enviar</button>
                              <button onClick={() => rejeitar(decisao.rascunhoPendente)} className="text-xs bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-200">Rejeitar</button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-400">
                      <div className="text-center">
                        <ChatBubbleLeftRightIcon className="w-12 h-12 mx-auto mb-3 text-gray-200" />
                        <p className="text-sm">Selecione uma conversa para ver a mente do agente</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="col-span-3 bg-white rounded-xl border p-4 overflow-y-auto">
                  {decisao ? (
                    <div className="space-y-4 text-sm">
                      <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Estado</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COR[decisao.lead.status] || 'bg-gray-100 text-gray-600'}`}>
                          {STATUS_LABEL[decisao.lead.status] || decisao.lead.status}
                        </span>
                      </div>
                      {decisao.ultima_intencao && (
                        <div>
                          <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Última intenção</p>
                          <p className="font-medium">{decisao.ultima_intencao.intencao}
                            {decisao.ultima_intencao.confianca ? <span className="text-gray-400 font-normal"> ({Math.round(decisao.ultima_intencao.confianca * 100)}%)</span> : null}
                          </p>
                          {decisao.ultima_intencao.justificativa && <p className="text-xs text-gray-500 mt-0.5">{decisao.ultima_intencao.justificativa}</p>}
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Custo de IA nesta conversa</p>
                        <p>{decisao.tokens_total.toLocaleString()} tokens</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Próximo toque</p>
                        <p className="text-xs text-gray-600">{decisao.lead.proximo_toque_em ? new Date(decisao.lead.proximo_toque_em).toLocaleString('pt-BR') : '—'}</p>
                      </div>
                      <div className="pt-2 border-t space-y-2">
                        {decisao.lead.status !== 'humano' && (
                          <button onClick={() => takeover(decisao.lead.id)} className="w-full text-xs bg-amber-50 text-amber-700 px-3 py-2 rounded-lg border border-amber-200 hover:bg-amber-100">
                            <HandRaisedIcon className="w-3.5 h-3.5 inline mr-1" /> Assumir conversa
                          </button>
                        )}
                        <p className="text-[10px] text-gray-400">Tentativas: {decisao.lead.tentativas} · Passo: {decisao.lead.passo_atual ?? 0}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 text-center py-8">Painel de decisão — selecione uma conversa</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════ AGENTES: cards + detalhe em abas ════════════ */}
        {aba === 'agentes' && (
          <div className="p-6 space-y-4">
            {!editando && (
              <>
                <div className="flex justify-between items-center">
                  <h2 className="font-semibold text-gray-800">Seus agentes</h2>
                  <button onClick={() => setWizard({ passo: 1 })} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">
                    <PlusIcon className="w-4 h-4" /> Novo agente
                  </button>
                </div>

                {/* Wizard de criação em 3 passos (defaults seguros) */}
                {wizard && (
                  <div className="bg-white rounded-xl border p-5 space-y-4">
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      {[1, 2, 3].map(p => (
                        <span key={p} className={`px-2 py-0.5 rounded-full ${wizard.passo === p ? 'bg-indigo-600 text-white' : 'bg-gray-100'}`}>
                          {p === 1 ? 'Quem é' : p === 2 ? 'Quem ataca' : 'Como age'}
                        </span>
                      ))}
                    </div>
                    {wizard.passo === 1 && (
                      <div className="space-y-3">
                        <h3 className="font-semibold">Quem é o agente</h3>
                        <div className="grid grid-cols-2 gap-3">
                          <input className="border rounded-lg p-2 text-sm" placeholder="Nome (ex: Luna)" value={form.nome} onChange={e => setForm((f: any) => ({ ...f, nome: e.target.value }))} />
                          <select className="border rounded-lg p-2 text-sm" value={form.objetivo} onChange={e => setForm((f: any) => ({ ...f, objetivo: e.target.value }))}>
                            {Object.entries(OBJETIVO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                        </div>
                        <textarea className="border rounded-lg p-2 text-sm w-full" rows={2} placeholder="Personalidade" value={form.prompt_personalidade} onChange={e => setForm((f: any) => ({ ...f, prompt_personalidade: e.target.value }))} />
                        <button onClick={() => setWizard({ passo: 2 })} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm">Próximo →</button>
                      </div>
                    )}
                    {wizard.passo === 2 && (
                      <div className="space-y-3">
                        <h3 className="font-semibold">Quem ele ataca</h3>
                        <input className="border rounded-lg p-2 text-sm w-full" placeholder="Segmentos alvo (vírgula)" value={form.segmentos_alvo} onChange={e => setForm((f: any) => ({ ...f, segmentos_alvo: e.target.value }))} />
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
                          <p className="font-semibold text-amber-800">🛡️ Modo teste vem LIGADO</p>
                          <p className="text-xs text-amber-700 mt-1">Só envia para os números permitidos abaixo. Desligue quando estiver seguro dos resultados.</p>
                          <input className="mt-2 border rounded-lg p-2 text-sm w-full" placeholder="Números permitidos (ex: 5535999990000, 5535988880000)"
                            value={form.numeros_permitidos} onChange={e => setForm((f: any) => ({ ...f, numeros_permitidos: e.target.value }))} />
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setWizard({ passo: 1 })} className="px-4 py-2 rounded-lg text-sm border">← Voltar</button>
                          <button onClick={() => setWizard({ passo: 3 })} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm">Próximo →</button>
                        </div>
                      </div>
                    )}
                    {wizard.passo === 3 && (
                      <div className="space-y-3">
                        <h3 className="font-semibold">Como ele age</h3>
                        <div className="grid grid-cols-2 gap-3">
                          <input className="border rounded-lg p-2 text-sm" type="number" placeholder="Limite diário" value={form.limite_diario} onChange={e => setForm((f: any) => ({ ...f, limite_diario: Number(e.target.value) }))} />
                          <div className="flex items-center gap-2">
                            <input type="time" className="border rounded-lg p-2 text-sm" value={form.horario_inicio} onChange={e => setForm((f: any) => ({ ...f, horario_inicio: e.target.value }))} />
                            <span className="text-gray-400">–</span>
                            <input type="time" className="border rounded-lg p-2 text-sm" value={form.horario_fim} onChange={e => setForm((f: any) => ({ ...f, horario_fim: e.target.value }))} />
                          </div>
                          <div className="flex items-center gap-1 col-span-2">
                            {DIAS.map((d, i) => (
                              <button key={i} type="button"
                                onClick={() => setForm((f: any) => ({ ...f, dias_semana: f.dias_semana.includes(i) ? f.dias_semana.filter((x: number) => x !== i) : [...f.dias_semana, i].sort() }))}
                                className={`px-2 py-1.5 rounded text-xs font-medium ${form.dias_semana.includes(i) ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                {d}
                              </button>
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-gray-500">Autonomia padrão: <b>revisar tudo</b> em todos os canais — você ajusta depois no detalhe do agente.</p>
                        <div className="flex gap-2">
                          <button onClick={() => setWizard({ passo: 2 })} className="px-4 py-2 rounded-lg text-sm border">← Voltar</button>
                          <button onClick={salvar} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm">Criar agente</button>
                          <button onClick={() => setWizard(null)} className="px-4 py-2 rounded-lg text-sm border">Cancelar</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-4">
                  {agentes.length === 0 && !wizard && (
                    <div className="bg-white rounded-xl border p-10 text-center text-gray-500">
                      <CpuChipIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      Nenhum agente ainda. Crie a "Luna" para começar.
                    </div>
                  )}
                  {agentes.map(a => (
                    <div key={a.id} className="bg-white rounded-xl border p-5 cursor-pointer hover:border-indigo-300" onClick={() => { setAgenteSel(a.id); iniciarEdicao(a) }}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-lg">{a.nome}</h3>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${a.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{a.ativo ? 'ATIVO' : 'parado'}</span>
                            {a.pausado && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">PAUSADO</span>}
                            {a.modo_teste && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">MODO TESTE</span>}
                            <span className={`text-xs px-2 py-0.5 rounded-full ${a.sessao?.conectado ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                              {a.sessao?.conectado ? `WA: ${a.sessao.numero}` : 'WA desconectado'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 mt-1">{OBJETIVO_LABEL[a.objetivo] || a.objetivo}</p>
                        </div>
                        <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                          <button onClick={() => toggleAtivoWrap(a)} className={`p-2 rounded-lg ${a.ativo ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'}`}>
                            {a.ativo ? <StopIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
                          </button>
                          <button onClick={() => conectar(a)} className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100">
                            <QrCodeIcon className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      {qr[a.id] && (
                        <div className="mt-3 flex items-center gap-4 bg-gray-50 rounded-lg p-3" onClick={e => e.stopPropagation()}>
                          <img src={qr[a.id]} alt="QR" className="w-36 h-36" />
                          <p className="text-sm text-gray-600">Escaneie com o <b>celular do número dedicado do agente</b>. Válido por ~2 min.</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Detalhe do agente em abas */}
            {editando && (
              <AgenteDetalhe
                agente={editando}
                leads={leads}
                onFechar={() => setEditando(null)}
                onSalvar={salvarParcial}
                onImportar={importar}
                filtroImp={filtroImp} setFiltroImp={setFiltroImp}
                importando={importando}
                showToast={showToast}
              />
            )}
          </div>
        )}

        {/* ════════════ Áreas das fases futuras ════════════ */}
        {(aba === 'leads' || aba === 'reunioes' || aba === 'desempenho') && (
          <div className="p-10 text-center text-gray-400">
            <CpuChipIcon className="w-12 h-12 mx-auto mb-3 text-gray-200" />
            <p className="font-medium text-gray-500">{aba === 'leads' ? 'Leads' : aba === 'reunioes' ? 'Reuniões' : 'Desempenho'}</p>
            <p className="text-sm mt-1">
              {aba === 'leads' && 'Chega na Fase 3 — descoberta, score e enriquecimento sobre os 339k leads.'}
              {aba === 'reunioes' && 'Chega na Fase 4 — visão filtrada da aba Tarefas (tipo reunião, origem agente).'}
              {aba === 'desempenho' && 'Chega na Fase 8 — funil por canal/ângulo, custo por reunião.'}
            </p>
          </div>
        )}

        {/* ════════════ CONFORMIDADE (mínima, somente leitura) ════════════ */}
        {aba === 'conformidade' && (
          <div className="p-6 space-y-4">
            <div>
              <h2 className="font-semibold text-gray-800 flex items-center gap-2"><ShieldCheckIcon className="w-5 h-5 text-green-600" /> Opt-outs globais</h2>
              <p className="text-xs text-gray-400 mt-1">Todo opt-out bloqueia TODOS os canais do lead (telefone, e-mail e CNPJ). Somente leitura.</p>
            </div>
            <div className="bg-white rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2">Data</th>
                    <th className="text-left px-4 py-2">Contato</th>
                    <th className="text-left px-4 py-2">Canal</th>
                    <th className="text-left px-4 py-2">Origem</th>
                    <th className="text-left px-4 py-2">Gatilho</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {optouts.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Nenhum opt-out registrado.</td></tr>}
                  {optouts.map(o => (
                    <tr key={o.id}>
                      <td className="px-4 py-2 text-xs text-gray-500 whitespace-nowrap">{new Date(o.created_at).toLocaleString('pt-BR')}</td>
                      <td className="px-4 py-2 text-xs">
                        {o.telefone_normalizado ? `${o.telefone_normalizado.slice(0, 6)}••••${o.telefone_normalizado.slice(-2)}` : '—'}
                        {o.email && <span className="block text-gray-400">{o.email.slice(0, 2)}•••{o.email.slice(o.email.indexOf('@'))}</span>}
                      </td>
                      <td className="px-4 py-2 text-xs">{CANAL_ICONE[o.canal || 'whatsapp']} {o.canal || 'whatsapp'}</td>
                      <td className="px-4 py-2 text-xs text-gray-500">{o.origem}</td>
                      <td className="px-4 py-2 text-xs text-gray-500 max-w-xs truncate" title={o.mensagem_gatilho}>{o.mensagem_gatilho || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ════════════ SIMULADOR ════════════ */}
        {aba === 'simulador' && (
          <div className="p-6 space-y-4">
            <div>
              <h2 className="font-semibold text-gray-800 flex items-center gap-2"><BeakerIcon className="w-5 h-5 text-indigo-600" /> Simulador de aberturas</h2>
              <p className="text-xs text-gray-400 mt-1">Gera aberturas reais pelo pipeline (classificador→gerador→validador) SEM enviar e SEM salvar rascunho. Mostra a similaridade entre elas e o custo em tokens.</p>
            </div>
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-4 bg-white rounded-xl border p-4">
                <p className="text-xs font-semibold text-gray-500 mb-2">1. Escolha leads do agente selecionado na barra (máx 10)</p>
                {leads.length === 0 && <p className="text-sm text-gray-400">Sem leads — importe na aba Agentes.</p>}
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  {leads.slice(0, 100).map(l => (
                    <label key={l.id} className="flex items-center gap-2 text-sm p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" className="rounded" checked={simSelecionados.has(l.id)}
                        disabled={!simSelecionados.has(l.id) && simSelecionados.size >= 10}
                        onChange={e => {
                          const s = new Set(simSelecionados)
                          e.target.checked ? s.add(l.id) : s.delete(l.id)
                          setSimSelecionados(s)
                        }} />
                      <span className="truncate">{l.socio_nome || l.razao_social || l.telefone_normalizado} <span className="text-gray-400 text-xs">{l.segmento}</span></span>
                    </label>
                  ))}
                </div>
                <button onClick={simular} disabled={simulando || simSelecionados.size === 0}
                  className="mt-3 w-full bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {simulando ? 'Gerando (pode levar ~30s)...' : `Simular ${simSelecionados.size} abertura${simSelecionados.size !== 1 ? 's' : ''}`}
                </button>
              </div>
              <div className="col-span-8 space-y-3">
                {simResult && (
                  <>
                    <div className={`rounded-xl border p-4 flex items-center gap-6 ${simResult.abaixo_do_limiar ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                      <div>
                        <p className="text-xs text-gray-500">Similaridade máxima entre aberturas</p>
                        <p className={`text-2xl font-bold ${simResult.abaixo_do_limiar ? 'text-green-700' : 'text-red-700'}`}>{Math.round(simResult.similaridade_max * 100)}%</p>
                        <p className="text-xs text-gray-400">limiar: {Math.round(simResult.limiar * 100)}% {simResult.abaixo_do_limiar ? '✓ abaixo' : '✗ ACIMA'}</p>
                      </div>
                      <div className="text-sm text-gray-500">
                        <p><BoltIcon className="w-4 h-4 inline" /> {simResult.tokens_total.toLocaleString()} tokens gastos</p>
                        <p className="text-xs mt-1">Nada foi enviado nem salvo — simulação pura.</p>
                      </div>
                    </div>
                    <div className="grid gap-3">
                      {simResult.resultados.map((r: any) => (
                        <div key={r.lead_id} className="bg-white rounded-xl border p-4">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-semibold">{r.lead_nome}</p>
                            {r.variacao && <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-50 text-teal-700">{r.variacao.angulo} · {r.variacao.tamanho}</span>}
                            <span className="text-[10px] text-gray-400 ml-auto">{r.tokens} tok</span>
                          </div>
                          {r.ok
                            ? <p className="text-sm text-gray-700 whitespace-pre-wrap">{r.mensagem}</p>
                            : <p className="text-sm text-red-600">✗ {r.erro}</p>}
                        </div>
                      ))}
                    </div>
                    {simResult.pares.length > 0 && (
                      <details className="bg-white rounded-xl border p-4">
                        <summary className="text-sm font-semibold cursor-pointer">Matriz de similaridade ({simResult.pares.length} pares)</summary>
                        <div className="mt-2 space-y-1">
                          {simResult.pares.map((p: any, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-xs">
                              <span className="text-gray-400 w-32">lead {p.a} ↔ lead {p.b}</span>
                              <div className="flex-1 bg-gray-100 rounded-full h-2">
                                <div className={`h-2 rounded-full ${p.similaridade > simResult.limiar ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${Math.min(100, p.similaridade * 100)}%` }} />
                              </div>
                              <span className="w-12 text-right">{Math.round(p.similaridade * 100)}%</span>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </>
                )}
                {!simResult && !simulando && (
                  <div className="bg-white rounded-xl border p-10 text-center text-gray-400 text-sm">
                    Selecione leads e rode — o resultado mostra se as aberturas são suficientemente diferentes entre si.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de prévia do lote */}
      {confirmLote && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setConfirmLote(false)}>
          <div className="bg-white rounded-xl p-6 max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold mb-2">Aprovar {selecionados.size} rascunhos?</h3>
            <p className="text-xs text-gray-500 mb-3">Somente itens que passaram no validador e têm canal implementado serão enviados. Confira a lista:</p>
            <div className="space-y-1 mb-4">
              {rascunhos.filter(r => selecionados.has(r.id)).map(r => (
                <div key={r.id} className="text-xs bg-gray-50 rounded p-2">
                  <b>{r.agente_leads?.socio_nome || r.agente_leads?.razao_social}</b>
                  <span className="text-gray-400"> · {r.tipo} · {r.canal || 'whatsapp'}</span>
                  <p className="text-gray-500 truncate">{r.mensagem}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={aprovarLote} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm">Confirmar e enviar</button>
              <button onClick={() => setConfirmLote(false)} className="px-4 py-2 rounded-lg text-sm border">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  function toggleAtivoWrap(a: any) {
    api(`/agentes/${a.id}`, { method: 'PUT', body: JSON.stringify({ ativo: !a.ativo }) }).then(load)
  }
}

// ════════════════════════════════════════════════════════════
// Detalhe do agente — abas: Persona, Alvo, Canais, Cadência,
// Autonomia, Segurança (spec Fase 2)
// ════════════════════════════════════════════════════════════
function AgenteDetalhe({ agente, leads, onFechar, onSalvar, onImportar, filtroImp, setFiltroImp, importando, showToast }: any) {
  const [sub, setSub] = useState<'persona' | 'alvo' | 'canais' | 'cadencia' | 'autonomia' | 'seguranca'>('autonomia')
  const [draft, setDraft] = useState<any>({ ...agente })
  const [novaRegra, setNovaRegra] = useState('')
  const [compilando, setCompilando] = useState(false)
  const [evidencia, setEvidencia] = useState<any>(null)
  const [sugestaoPersona, setSugestaoPersona] = useState<any>(null)
  const [sugerindo, setSugerindo] = useState(false)
  const [segmentos, setSegmentos] = useState<{ segmento: string; n: number }[]>([])
  const [numerosCrm, setNumerosCrm] = useState<any[]>([])
  const [verSeletorNum, setVerSeletorNum] = useState(false)
  const [validacaoNums, setValidacaoNums] = useState<any[]>([])
  const [novoNumero, setNovoNumero] = useState('')

  useEffect(() => {
    // Evidência para o dial (spec UX 5): % aprovados sem edição em 7d
    api(`/agentes/${agente.id}/eventos?limit=200`).then(r => {
      const evs = r.data || []
      const aprovados = evs.filter((e: any) => e.tipo === 'envio_ok').length
      setEvidencia({ envios7d: aprovados })
    })
    api('/segmentos').then(r => { if (r.success) setSegmentos(r.data || []) })
    api('/numeros-crm').then(r => { if (r.success) setNumerosCrm(r.data || []) })
  }, [agente.id])

  // Valida números permitidos sempre que mudam (formato + conflito com leads)
  useEffect(() => {
    const nums = draft.numeros_permitidos || []
    if (!nums.length) { setValidacaoNums([]); return }
    const t = setTimeout(async () => {
      const r = await api('/validar-numeros', { method: 'POST', body: JSON.stringify({ numeros: nums }) })
      if (r.success) setValidacaoNums(r.data || [])
    }, 400)
    return () => clearTimeout(t)
  }, [JSON.stringify(draft.numeros_permitidos)])

  const sugerirPersona = async () => {
    setSugerindo(true)
    const r = await api('/persona/sugerir', {
      method: 'POST',
      body: JSON.stringify({ prompt_atual: draft.prompt_personalidade, objetivo: draft.objetivo, nome: draft.nome }),
    })
    setSugerindo(false)
    if (r.success && r.sugestao) setSugestaoPersona({ sugestao: r.sugestao, mudancas: r.mudancas })
    else showToast?.('error', r.error || 'IA não retornou sugestão')
  }

  const addNumero = (num: string) => {
    const nums = draft.numeros_permitidos || []
    if (num && !nums.includes(num)) set('numeros_permitidos', [...nums, num])
  }
  const removeNumero = (num: string) =>
    set('numeros_permitidos', (draft.numeros_permitidos || []).filter((n: string) => n !== num))

  const set = (k: string, v: any) => setDraft((d: any) => ({ ...d, [k]: v }))
  const setAut = (canal: string, acao: string, nivel: string) =>
    setDraft((d: any) => ({ ...d, autonomia: { ...(d.autonomia || {}), [canal]: { ...(d.autonomia?.[canal] || {}), [acao]: nivel } } }))

  const regras = draft.regras_escalonamento || []

  const addRegra = async () => {
    if (!novaRegra.trim()) return
    setCompilando(true)
    const r = await api('/regras/compilar', { method: 'POST', body: JSON.stringify({ texto: novaRegra }) })
    setCompilando(false)
    const regra = {
      id: `r_${Date.now()}`,
      texto: novaRegra,
      condicao: r.condicao || null,
      confirmada: false,   // exige confirmação humana antes de ativar (AJUSTE 6)
    }
    set('regras_escalonamento', [...regras, regra])
    setNovaRegra('')
    if (!r.compilou) showToast?.('error', 'Regra não compilou — ficará inativa até você ajustar (falha fechada = revisar tudo)')
  }

  const SUBS = [
    ['persona', 'Persona'], ['alvo', 'Alvo'], ['canais', 'Canais'],
    ['cadencia', 'Cadência'], ['autonomia', 'Autonomia'], ['seguranca', 'Segurança'],
  ] as const

  return (
    <div className="bg-white rounded-xl border">
      <div className="flex items-center gap-3 px-5 py-3 border-b">
        <button onClick={onFechar} className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronLeftIcon className="w-5 h-5" /></button>
        <h3 className="font-bold text-lg">{agente.nome}</h3>
        <span className={`text-xs px-2 py-0.5 rounded-full ${agente.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{agente.ativo ? 'ATIVO' : 'parado'}</span>
        {draft.modo_teste && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">MODO TESTE</span>}
        <div className="ml-auto flex gap-1">
          {SUBS.map(([k, l]) => (
            <button key={k} onClick={() => setSub(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg ${sub === k ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {sub === 'persona' && (
          <div className="space-y-3 max-w-2xl">
            <label className="block text-sm"><span className="text-gray-500 text-xs">Nome</span>
              <input className="mt-1 border rounded-lg p-2 text-sm w-full" value={draft.nome} onChange={e => set('nome', e.target.value)} /></label>
            <label className="block text-sm"><span className="text-gray-500 text-xs">Objetivo</span>
              <select className="mt-1 border rounded-lg p-2 text-sm w-full" value={draft.objetivo} onChange={e => set('objetivo', e.target.value)}>
                {Object.entries(OBJETIVO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select></label>
            <div className="block text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500 text-xs">Personalidade</span>
                <button onClick={sugerirPersona} disabled={sugerindo}
                  className="text-xs flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg hover:bg-indigo-100 disabled:opacity-50">
                  ✨ {sugerindo ? 'Gerando...' : draft.prompt_personalidade ? 'Melhorar com IA' : 'Sugerir com IA'}
                </button>
              </div>
              <textarea className="mt-1 border rounded-lg p-2 text-sm w-full" rows={3} value={draft.prompt_personalidade || ''} onChange={e => set('prompt_personalidade', e.target.value)} />
              {sugestaoPersona && (
                <div className="mt-2 bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-indigo-700">✨ Sugestão da IA</p>
                  <p className="text-sm text-gray-800 mt-1">{sugestaoPersona.sugestao}</p>
                  {sugestaoPersona.mudancas && <p className="text-xs text-indigo-500 mt-1 italic">{sugestaoPersona.mudancas}</p>}
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => { set('prompt_personalidade', sugestaoPersona.sugestao); setSugestaoPersona(null) }}
                      className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg">Usar esta</button>
                    <button onClick={() => setSugestaoPersona(null)} className="text-xs px-3 py-1.5 rounded-lg border">Descartar</button>
                  </div>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400">Transparência é invariante: a 1ª mensagem sempre se identifica como assistente virtual, não importa o texto acima.</p>
            <SalvarBtn onClick={() => onSalvar(agente.id, { nome: draft.nome, objetivo: draft.objetivo, prompt_personalidade: draft.prompt_personalidade })} />
          </div>
        )}

        {sub === 'alvo' && (
          <div className="space-y-3 max-w-2xl">
            <div>
              <p className="text-gray-500 text-xs mb-1">Segmentos alvo — escolha da base ({(draft.segmentos_alvo || []).length} selecionados)</p>
              {(draft.segmentos_alvo || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {draft.segmentos_alvo.map((s: string) => (
                    <span key={s} className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full flex items-center gap-1">
                      {s}
                      <button onClick={() => set('segmentos_alvo', draft.segmentos_alvo.filter((x: string) => x !== s))} className="hover:text-red-600 font-bold">×</button>
                    </span>
                  ))}
                </div>
              )}
              <div className="border rounded-lg max-h-52 overflow-y-auto divide-y">
                {segmentos.length === 0 && <p className="text-xs text-gray-400 p-3">Carregando segmentos da base...</p>}
                {segmentos.map(sg => {
                  const ativo = (draft.segmentos_alvo || []).includes(sg.segmento)
                  return (
                    <label key={sg.segmento} className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer hover:bg-gray-50 ${ativo ? 'bg-indigo-50' : ''}`}>
                      <input type="checkbox" className="rounded" checked={ativo}
                        onChange={e => set('segmentos_alvo', e.target.checked
                          ? [...(draft.segmentos_alvo || []), sg.segmento]
                          : (draft.segmentos_alvo || []).filter((x: string) => x !== sg.segmento))} />
                      <span className="flex-1">{sg.segmento}</span>
                      <span className="text-xs text-gray-400">{sg.n.toLocaleString('pt-BR')} leads</span>
                    </label>
                  )
                })}
              </div>
              <SalvarBtn onClick={() => onSalvar(agente.id, { segmentos_alvo: draft.segmentos_alvo })} />
            </div>
            <div className="border-t pt-3">
              <p className="text-sm font-semibold mb-2">Importar leads da base RF</p>
              <div className="flex items-end gap-2 flex-wrap">
                <input className="border rounded p-1.5 text-xs w-36" placeholder="Segmento" value={filtroImp.segmento} onChange={e => setFiltroImp((f: any) => ({ ...f, segmento: e.target.value }))} />
                <input className="border rounded p-1.5 text-xs w-14" placeholder="UF" value={filtroImp.uf} onChange={e => setFiltroImp((f: any) => ({ ...f, uf: e.target.value }))} />
                <input className="border rounded p-1.5 text-xs w-20" type="number" placeholder="Limite" value={filtroImp.limite} onChange={e => setFiltroImp((f: any) => ({ ...f, limite: Number(e.target.value) }))} />
                <button onClick={() => onImportar(agente)} disabled={importando}
                  className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-100 disabled:opacity-50">
                  {importando ? 'Importando...' : 'Importar leads'}
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">{leads.length} leads na fila deste agente.</p>
            </div>
          </div>
        )}

        {sub === 'canais' && (
          <div className="space-y-3 max-w-2xl">
            <div className="grid gap-2">
              {(['whatsapp', 'email', 'voz'] as const).map(canal => (
                <div key={canal} className="border rounded-lg p-3 flex items-center gap-3">
                  <span className="text-lg">{CANAL_ICONE[canal]}</span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{CANAL_LABEL[canal]}</p>
                    <p className="text-xs text-gray-400">
                      {canal === 'whatsapp' ? 'Implementado — sessão dedicada' : canal === 'email' ? 'Stub — chega na Fase 5' : 'Stub — depende de aprovação (Fase 7)'}
                    </p>
                  </div>
                  <label className="text-xs text-gray-500">teto/dia
                    <input type="number" className="ml-1 border rounded p-1 text-xs w-16"
                      value={draft.teto_por_canal?.[canal] ?? (canal === 'whatsapp' ? draft.limite_diario : 0)}
                      onChange={e => set('teto_por_canal', { ...(draft.teto_por_canal || {}), [canal]: Number(e.target.value) })} />
                  </label>
                </div>
              ))}
            </div>
            <label className={`flex items-start gap-2 text-sm p-3 rounded-lg border ${draft.modo_teste ? 'bg-white' : 'bg-gray-50 opacity-60'}`}>
              <input type="checkbox" className="mt-0.5" checked={!!draft.whatsapp_primeiro_toque}
                disabled={!draft.modo_teste}
                onChange={e => set('whatsapp_primeiro_toque', e.target.checked)} />
              <span>
                <b>WhatsApp como primeiro toque</b>
                <span className="block text-xs text-gray-400">Só disponível em MODO TESTE — primeiro contato frio por WhatsApp é o maior risco de ban.</span>
              </span>
            </label>
            <label className="block text-sm"><span className="text-gray-500 text-xs">Ordem dos canais (vírgula)</span>
              <input className="mt-1 border rounded-lg p-2 text-sm w-full" value={(draft.canais_ordem || []).join(',')} onChange={e => set('canais_ordem', e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean))} /></label>
            <SalvarBtn onClick={() => onSalvar(agente.id, { teto_por_canal: draft.teto_por_canal, whatsapp_primeiro_toque: draft.whatsapp_primeiro_toque, canais_ordem: draft.canais_ordem })} />
          </div>
        )}

        {sub === 'cadencia' && (
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2 text-sm">
              <input type="time" className="border rounded-lg p-2 text-sm" value={draft.horario_inicio?.slice(0, 5)} onChange={e => set('horario_inicio', e.target.value)} />
              <span className="text-gray-400">–</span>
              <input type="time" className="border rounded-lg p-2 text-sm" value={draft.horario_fim?.slice(0, 5)} onChange={e => set('horario_fim', e.target.value)} />
            </div>
            <div className="flex items-center gap-1">
              {DIAS.map((d, i) => (
                <button key={i} type="button"
                  onClick={() => set('dias_semana', (draft.dias_semana || []).includes(i) ? draft.dias_semana.filter((x: number) => x !== i) : [...(draft.dias_semana || []), i].sort())}
                  className={`px-2 py-1.5 rounded text-xs font-medium ${(draft.dias_semana || []).includes(i) ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                  {d}
                </button>
              ))}
            </div>
            <label className="block text-sm"><span className="text-gray-500 text-xs">Limite diário (WhatsApp, com warm-up)</span>
              <input type="number" className="mt-1 border rounded-lg p-2 text-sm w-32" value={draft.limite_diario} onChange={e => set('limite_diario', Number(e.target.value))} /></label>
            <label className="block text-sm"><span className="text-gray-500 text-xs">Limiar de similaridade (0.2–1.0, menor = mais exigente)</span>
              <input type="number" step="0.05" min={0.2} max={1} className="mt-1 border rounded-lg p-2 text-sm w-32" value={draft.limiar_similaridade ?? 0.6} onChange={e => set('limiar_similaridade', Number(e.target.value))} /></label>

            {draft.objetivo === 'recompra' && (
              <div className="border border-indigo-100 bg-indigo-50/50 rounded-lg p-3 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-indigo-900">Recompra</p>
                  <p className="text-xs text-indigo-500">Clientes entram na janela quando faltar no máximo o percentual do ciclo configurado abaixo.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="block text-sm"><span className="text-gray-500 text-xs">Fator de antecedência</span>
                    <input type="number" step="0.01" min={0.01} max={1} className="mt-1 border rounded-lg p-2 text-sm w-full" value={draft.recompra_fator ?? 0.15} onChange={e => set('recompra_fator', Number(e.target.value))} />
                    <span className="block text-[11px] text-gray-400 mt-0.5">0,15 = 15% do ciclo</span>
                  </label>
                  <label className="block text-sm"><span className="text-gray-500 text-xs">Tentativas máximas</span>
                    <input type="number" min={1} max={5} className="mt-1 border rounded-lg p-2 text-sm w-full" value={draft.recompra_tentativas_max ?? 2} onChange={e => set('recompra_tentativas_max', Number(e.target.value))} />
                    <span className="block text-[11px] text-gray-400 mt-0.5">inclui a primeira</span>
                  </label>
                  <label className="block text-sm"><span className="text-gray-500 text-xs">Intervalo (dias)</span>
                    <input type="number" min={1} max={30} className="mt-1 border rounded-lg p-2 text-sm w-full" value={draft.recompra_intervalo_dias ?? 4} onChange={e => set('recompra_intervalo_dias', Number(e.target.value))} />
                  </label>
                </div>
              </div>
            )}
            <SalvarBtn onClick={() => onSalvar(agente.id, { horario_inicio: draft.horario_inicio, horario_fim: draft.horario_fim, dias_semana: draft.dias_semana, limite_diario: draft.limite_diario, limiar_similaridade: draft.limiar_similaridade, recompra_fator: draft.recompra_fator, recompra_tentativas_max: draft.recompra_tentativas_max, recompra_intervalo_dias: draft.recompra_intervalo_dias })} />
          </div>
        )}

        {sub === 'autonomia' && (
          <div className="space-y-4 max-w-3xl">
            {evidencia && (
              <p className="text-xs bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-blue-700">
                📊 Evidência: {evidencia.envios7d} envios registrados nos últimos eventos — suba o dial só com dados de aprovação consistentes.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase">
                    <th className="text-left py-2">Canal</th>
                    {(['abertura', 'resposta', 'followup'] as const).map(a => <th key={a} className="text-left py-2">{ACAO_LABEL[a]}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(['whatsapp', 'email', 'voz'] as const).map(canal => (
                    <tr key={canal} className="border-t">
                      <td className="py-2 font-medium">{CANAL_ICONE[canal]} {CANAL_LABEL[canal]}</td>
                      {(['abertura', 'resposta', 'followup'] as const).map(acao => {
                        const nivel = draft.autonomia?.[canal]?.[acao] || 'revisar_tudo'
                        return (
                          <td key={acao} className="py-2 pr-3">
                            <select className="border rounded p-1.5 text-xs w-full"
                              value={nivel} onChange={e => {
                                const v = e.target.value
                                // Autonomia em ABERTURA exige confirmação extra explícita (AJUSTE 5)
                                if (acao === 'abertura' && v !== 'revisar_tudo' &&
                                  !confirm(`AUTONOMIA EM ABERTURA (${CANAL_LABEL[canal]}): o agente vai abrir contato com leads frios SEM sua revisão. Confirma?`)) return
                                setAut(canal, acao, v)
                              }}>
                              <option value="revisar_tudo">Revisar tudo</option>
                              <option value="responder_sozinho" disabled={acao !== 'resposta'} title={acao !== 'resposta' ? 'Só vale para respostas a leads que já interagiram' : ''}>
                                Responder sozinho
                              </option>
                              <option value="autonomo_com_regras">Autônomo c/ regras</option>
                            </select>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-400">"Responder sozinho" só vale para <b>respostas</b> a leads que já interagiram. "Autônomo c/ regras" escala para você quando uma regra bate.</p>

            {/* Regras de escalonamento compiladas (AJUSTE 6) */}
            <div className="border-t pt-3">
              <p className="text-sm font-semibold mb-1">Regras de escalonamento</p>
              <p className="text-xs text-gray-400 mb-2">Fixas, não removíveis: <b>pediu_humano</b>, <b>pediu_preco</b>, <b>opt_out</b> — sempre escalam.</p>
              <div className="flex gap-2">
                <input className="border rounded-lg p-2 text-sm flex-1" placeholder='Ex.: "se o lead pedir desconto, escalar"'
                  value={novaRegra} onChange={e => setNovaRegra(e.target.value)} />
                <button onClick={addRegra} disabled={compilando} className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm disabled:opacity-50">
                  {compilando ? 'Compilando...' : 'Adicionar'}
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {regras.map((r: any) => (
                  <div key={r.id} className={`border rounded-lg p-3 text-sm ${r.condicao && r.confirmada ? 'bg-green-50 border-green-200' : r.condicao ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
                    <p className="font-medium">"{r.texto}"</p>
                    {r.condicao
                      ? <p className="text-xs text-gray-500 mt-0.5">isto significa: <code className="bg-white px-1 rounded">{r.condicao.descricao}</code></p>
                      : <p className="text-xs text-red-600 mt-0.5">Não compilou — enquanto não compilar, o agente fica em revisar_tudo (falha fechada)</p>}
                    <div className="mt-1.5 flex gap-2">
                      {r.condicao && !r.confirmada && (
                        <button onClick={() => set('regras_escalonamento', regras.map((x: any) => x.id === r.id ? { ...x, confirmada: true } : x))}
                          className="text-xs bg-green-600 text-white px-2 py-1 rounded">✓ Confirmo — ativar regra</button>
                      )}
                      <button onClick={() => set('regras_escalonamento', regras.filter((x: any) => x.id !== r.id))}
                        className="text-xs text-red-600 px-2 py-1">remover</button>
                    </div>
                  </div>
                ))}
                {regras.length === 0 && <p className="text-xs text-gray-400">Nenhuma regra personalizada — só as fixas valem.</p>}
              </div>
            </div>
            <SalvarBtn onClick={() => onSalvar(agente.id, { autonomia: draft.autonomia, regras_escalonamento: draft.regras_escalonamento })} />
          </div>
        )}

        {sub === 'seguranca' && (
          <div className="space-y-3 max-w-2xl">
            <label className={`flex items-start gap-2 text-sm p-3 rounded-lg border ${draft.modo_teste ? 'bg-amber-50 border-amber-200' : 'bg-white'}`}>
              <input type="checkbox" className="mt-0.5" checked={!!draft.modo_teste} onChange={e => {
                if (!e.target.checked && !confirm('Desligar o MODO TESTE libera envio para TODOS os leads da fila. Confirma?')) return
                set('modo_teste', e.target.checked)
              }} />
              <span>
                <b>Modo teste</b> {draft.modo_teste && <span className="text-amber-700 font-semibold">(ligado)</span>}
                <span className="block text-xs text-gray-400">Ligado: só envia para números permitidos. Novo agente nasce ligado.</span>
              </span>
            </label>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-gray-500 text-xs">Números permitidos ({(draft.numeros_permitidos || []).length})</span>
                <button onClick={() => setVerSeletorNum(v => !v)} className="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg hover:bg-indigo-100">
                  + Escolher do CRM
                </button>
              </div>

              {/* chips dos números com validação */}
              <div className="flex flex-wrap gap-1.5 mb-2">
                {(draft.numeros_permitidos || []).map((n: string) => {
                  const v = validacaoNums.find(x => x.normalizado === n || x.original === n)
                  const cor = v?.conflito_lead ? 'bg-red-100 text-red-700' : v?.conflito_base_rf ? 'bg-orange-100 text-orange-700' : v?.formato_valido === false ? 'bg-red-50 text-red-600 line-through' : 'bg-green-100 text-green-700'
                  return (
                    <span key={n} title={
                      v?.conflito_lead ? `⚠️ Este número é do lead "${v.lead_nome}" na fila — teste vai para pessoa real!`
                      : v?.conflito_base_rf ? '⚠️ Este número existe na base RF — cuidado, pode ser um desconhecido'
                      : v?.formato_valido === false ? 'Formato inválido — use 5535XXXXXXXXX'
                      : 'Número válido e seguro'
                    } className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${cor}`}>
                      {v?.conflito_lead || v?.conflito_base_rf ? '⚠️' : v?.formato_valido === false ? '✗' : '✓'} {n}
                      <button onClick={() => removeNumero(n)} className="hover:text-red-700 font-bold ml-0.5">×</button>
                    </span>
                  )
                })}
                {(draft.numeros_permitidos || []).length === 0 && (
                  <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-2 py-1.5">Sem números — com modo teste ligado, NADA será enviado.</p>
                )}
              </div>

              {/* adicionar manual */}
              <div className="flex gap-2">
                <input className="border rounded-lg p-2 text-sm flex-1" placeholder="5535XXXXXXXXX — cole ou digite e Enter"
                  value={novoNumero}
                  onChange={e => setNovoNumero(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { addNumero(novoNumero.replace(/\D/g, '')); setNovoNumero('') } }} />
                <button onClick={() => { addNumero(novoNumero.replace(/\D/g, '')); setNovoNumero('') }}
                  className="text-sm bg-gray-100 px-3 rounded-lg hover:bg-gray-200">Adicionar</button>
              </div>

              {/* seletor de números do CRM */}
              {verSeletorNum && (
                <div className="mt-2 border rounded-lg divide-y max-h-48 overflow-y-auto">
                  {numerosCrm.length === 0 && <p className="text-xs text-gray-400 p-3">Nenhum vendedor com telefone cadastrado no CRM.</p>}
                  {numerosCrm.map((v: any) => {
                    const jaTem = (draft.numeros_permitidos || []).includes(v.telefone_normalizado)
                    return (
                      <label key={v.id} className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50 ${jaTem ? 'bg-green-50' : ''}`}>
                        <input type="checkbox" className="rounded" checked={jaTem}
                          onChange={e => e.target.checked ? addNumero(v.telefone_normalizado) : removeNumero(v.telefone_normalizado)} />
                        <span className="flex-1 font-medium">{v.nome} <span className="text-xs text-gray-400 font-normal">({v.cargo})</span></span>
                        <span className="text-xs text-gray-500">{v.telefone_original}</span>
                      </label>
                    )
                  })}
                </div>
              )}
              <p className="text-xs text-gray-400 mt-1">⚠️ = número pertence a um lead real (teste iria para um desconhecido) · ✗ = formato inválido</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!draft.auto_responder} onChange={e => set('auto_responder', e.target.checked)} />
              Auto-responder <span className="text-xs text-amber-600">(legado — prefira o dial de Autonomia)</span>
            </label>
            <SalvarBtn onClick={() => onSalvar(agente.id, { modo_teste: draft.modo_teste, numeros_permitidos: draft.numeros_permitidos, auto_responder: draft.auto_responder })} />
          </div>
        )}
      </div>
    </div>
  )
}

function SalvarBtn({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Salvar</button>
}
