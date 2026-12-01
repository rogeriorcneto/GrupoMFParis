import React, { useEffect, useState, useMemo } from 'react'
import { authFetch } from '../../lib/botApi'
import { BOT_URL } from '../../lib/botApi'

interface Recompra {
  cliente_id: number
  razao_social: string
  nome_fantasia: string
  cnpj: string
  cidade: string
  uf: string
  vendedor: string
  whatsapp?: string
  num_compras: number
  ciclo_medio_dias: number | null
  confianca: string
  ultima_compra: string
  proxima_prevista: string | null
  dias_para_proxima: number | null
}

function formatData(d: string | null): string {
  if (!d) return '—'
  const [a, m, dia] = d.split('-')
  return `${dia}/${m}/${a}`
}

function telefoneAparentementeValido(raw?: string): boolean {
  const d = String(raw || '').replace(/\D/g, '')
  if (!d) return false
  if (d.startsWith('55')) return d.length >= 12 && d.length <= 13
  return d.length >= 10 && d.length <= 11
}

function Contagem({ dias }: { dias: number | null }) {
  if (dias === null) return <span className="text-xs text-gray-400">—</span>
  if (dias < 0) return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">estourou há {-dias}d</span>
  if (dias === 0) return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">hoje</span>
  if (dias <= 7) return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">faltam {dias}d</span>
  return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">faltam {dias}d</span>
}

const CONFIANCA_LABEL: Record<string, { label: string; cls: string }> = {
  alta: { label: 'Alta', cls: 'bg-green-100 text-green-700' },
  media: { label: 'Média', cls: 'bg-amber-100 text-amber-700' },
  insuficiente: { label: '1 compra só', cls: 'bg-gray-100 text-gray-500' },
}

interface RecomprasPanelProps {
  onOpenCliente?: (clienteId: number) => void
  agentes?: any[]
  showToast?: (t: 'success' | 'error', s: string) => void
}

export default function RecomprasPanel({ onOpenCliente, agentes = [], showToast }: RecomprasPanelProps) {
  const [dados, setDados] = useState<Recompra[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [filtroVendedor, setFiltroVendedor] = useState('todos')
  const [filtroJanela, setFiltroJanela] = useState<'todos' | 'estourados' | 'semana' | 'mes'>('todos')

  const [modal, setModal] = useState<Recompra | null>(null)
  const [agenteId, setAgenteId] = useState<number | null>(null)
  const [gerando, setGerando] = useState(false)
  const [mensagemGerada, setMensagemGerada] = useState('')
  const [erroModal, setErroModal] = useState('')
  const [salvandoCfg, setSalvandoCfg] = useState(false)
  const [cfg, setCfg] = useState({ recompra_fator: 0.15, recompra_tentativas_max: 2, recompra_intervalo_dias: 4 })

  useEffect(() => {
    ;(async () => {
      try {
        const r = await authFetch(`${BOT_URL}/api/motor-ia/recompras`)
        const j = await r.json()
        if (j.success) setDados(j.recompras)
        else setErro(j.error || 'Erro ao carregar')
      } catch (e: any) {
        setErro(e.message)
      } finally {
        setCarregando(false)
      }
    })()
  }, [])

  const vendedores = useMemo(() => Array.from(new Set(dados.map(d => d.vendedor))).sort(), [dados])

  const filtrados = useMemo(() => {
    let list = dados
    if (filtroVendedor !== 'todos') list = list.filter(d => d.vendedor === filtroVendedor)
    if (filtroJanela === 'estourados') list = list.filter(d => d.dias_para_proxima !== null && d.dias_para_proxima <= 0)
    if (filtroJanela === 'semana') list = list.filter(d => d.dias_para_proxima !== null && d.dias_para_proxima > 0 && d.dias_para_proxima <= 7)
    if (filtroJanela === 'mes') list = list.filter(d => d.dias_para_proxima !== null && d.dias_para_proxima > 7 && d.dias_para_proxima <= 30)
    if (busca.trim()) {
      const q = busca.toLowerCase().trim()
      list = list.filter(d =>
        d.razao_social.toLowerCase().includes(q) ||
        (d.nome_fantasia || '').toLowerCase().includes(q) ||
        d.cnpj.includes(q)
      )
    }
    return list
  }, [dados, busca, filtroVendedor, filtroJanela])

  const agentesOrdenados = useMemo(() => {
    return [...(agentes || [])].sort((a, b) => {
      const ar = a.objetivo === 'recompra' ? 0 : 1
      const br = b.objetivo === 'recompra' ? 0 : 1
      return ar - br || String(a.nome).localeCompare(String(b.nome))
    })
  }, [agentes])

  const agenteSelecionado = useMemo(
    () => agentesOrdenados.find(a => Number(a.id) === Number(agenteId)) || null,
    [agentesOrdenados, agenteId],
  )

  useEffect(() => {
    if (!agenteSelecionado) return
    setCfg({
      recompra_fator: Number(agenteSelecionado.recompra_fator ?? 0.15),
      recompra_tentativas_max: Number(agenteSelecionado.recompra_tentativas_max ?? 2),
      recompra_intervalo_dias: Number(agenteSelecionado.recompra_intervalo_dias ?? 4),
    })
  }, [agenteSelecionado?.id])

  const abrirModal = (r: Recompra) => {
    const preferido = agentesOrdenados.find(a => a.objetivo === 'recompra') || agentesOrdenados[0] || null
    setAgenteId(preferido?.id ? Number(preferido.id) : null)
    setMensagemGerada('')
    setErroModal('')
    setModal(r)
  }

  const gerarAbordagem = async () => {
    if (!modal || !agenteId) return
    setGerando(true)
    setErroModal('')
    setMensagemGerada('')
    try {
      const r = await authFetch(`${BOT_URL}/api/motor-ia/recompra/contatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cliente_id: modal.cliente_id, agente_id: agenteId }),
      })
      const j = await r.json()
      if (!j.success) {
        setErroModal(j.error || 'Falha ao gerar abordagem')
      } else {
        setMensagemGerada(j.rascunho?.mensagem || '')
        showToast?.('success', 'Rascunho enviado para a fila de Decisões')
      }
    } catch (e: any) {
      setErroModal(e.message || 'Falha ao gerar abordagem')
    } finally {
      setGerando(false)
    }
  }

  const salvarConfig = async () => {
    if (!agenteId) return
    setSalvandoCfg(true)
    try {
      const r = await authFetch(`${BOT_URL}/api/motor-ia/agentes/${agenteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recompra_fator: Number(cfg.recompra_fator),
          recompra_tentativas_max: Number(cfg.recompra_tentativas_max),
          recompra_intervalo_dias: Number(cfg.recompra_intervalo_dias),
        }),
      })
      const j = await r.json()
      if (j.success) showToast?.('success', 'Configuração de recompra salva')
      else showToast?.('error', j.error || 'Erro ao salvar configuração')
    } catch (e: any) {
      showToast?.('error', e.message || 'Erro ao salvar configuração')
    } finally {
      setSalvandoCfg(false)
    }
  }

  const estourados = dados.filter(d => d.dias_para_proxima !== null && d.dias_para_proxima <= 0).length
  const essaSemana = dados.filter(d => d.dias_para_proxima !== null && d.dias_para_proxima > 0 && d.dias_para_proxima <= 7).length

  if (carregando) return <div className="p-8 text-center text-sm text-gray-500">Calculando recorrências...</div>
  if (erro) return <div className="p-8 text-center text-sm text-red-500">{erro}</div>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2">
          <span className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">{estourados} estourados</span>
          <span className="px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-medium text-amber-700">{essaSemana} vencem em 7d</span>
          <span className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium text-gray-600">{dados.length} clientes com compra</span>
        </div>
        <div className="flex-1" />
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar cliente ou CNPJ..."
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-56"
        />
        <select value={filtroVendedor} onChange={e => setFiltroVendedor(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm">
          <option value="todos">Todos os vendedores</option>
          {vendedores.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <select value={filtroJanela} onChange={e => setFiltroJanela(e.target.value as any)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm">
          <option value="todos">Todas as janelas</option>
          <option value="estourados">Estourados</option>
          <option value="semana">Vencem em 7 dias</option>
          <option value="mes">Vencem em 8–30 dias</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden overflow-y-auto max-h-[calc(100vh-260px)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase">
              <th className="px-4 py-3">Cliente</th>
              <th className="px-3 py-3">Vendedor</th>
              <th className="px-3 py-3 text-center">Compras</th>
              <th className="px-3 py-3 text-center">Ciclo</th>
              <th className="px-3 py-3 text-center">Confiança</th>
              <th className="px-3 py-3">Última compra</th>
              <th className="px-3 py-3">Próxima prevista</th>
              <th className="px-3 py-3 text-center">Contagem</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map(r => (
              <tr
                key={r.cliente_id}
                className="border-t border-gray-100 hover:bg-indigo-50/40 cursor-pointer"
                onClick={() => abrirModal(r)}
                title="Gerar abordagem de recompra"
              >
                <td className="px-4 py-2.5">
                  <p
                    className="font-medium text-primary-700 truncate max-w-[240px] cursor-pointer hover:underline"
                    onClick={(e) => { e.stopPropagation(); onOpenCliente?.(r.cliente_id) }}
                    title="Abrir card do cliente"
                  >{r.nome_fantasia || r.razao_social}</p>
                  <p className="text-xs text-gray-400">{r.cidade}{r.uf ? `/${r.uf}` : ''}</p>
                </td>
                <td className="px-3 py-2.5 text-gray-600 text-xs">{r.vendedor}</td>
                <td className="px-3 py-2.5 text-center font-semibold">{r.num_compras}</td>
                <td className="px-3 py-2.5 text-center">{r.ciclo_medio_dias ? `${r.ciclo_medio_dias}d` : '—'}</td>
                <td className="px-3 py-2.5 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${CONFIANCA_LABEL[r.confianca]?.cls}`}>
                    {CONFIANCA_LABEL[r.confianca]?.label || r.confianca}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-gray-600">{formatData(r.ultima_compra)}</td>
                <td className="px-3 py-2.5 text-gray-600">{formatData(r.proxima_prevista)}</td>
                <td className="px-3 py-2.5 text-center"><Contagem dias={r.dias_para_proxima} /></td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-400">Nenhum cliente encontrado com esses filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setModal(null)}>
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b px-5 py-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Abordagem de recompra</h3>
                <p className="text-sm text-gray-500">{modal.nome_fantasia || modal.razao_social}</p>
              </div>
              <button onClick={() => setModal(null)} className="rounded-lg px-2 py-1 text-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700">×</button>
            </div>

            <div className="space-y-5 px-5 py-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-4 text-sm md:grid-cols-5">
                <div><p className="text-xs text-gray-400">Compras</p><p className="font-semibold">{modal.num_compras}</p></div>
                <div><p className="text-xs text-gray-400">Ciclo médio</p><p className="font-semibold">{modal.ciclo_medio_dias ? `${modal.ciclo_medio_dias} dias` : '—'}</p></div>
                <div><p className="text-xs text-gray-400">Última compra</p><p className="font-semibold">{formatData(modal.ultima_compra)}</p></div>
                <div><p className="text-xs text-gray-400">Próxima prevista</p><p className="font-semibold">{formatData(modal.proxima_prevista)}</p></div>
                <div><p className="text-xs text-gray-400">Contagem</p><Contagem dias={modal.dias_para_proxima} /></div>
              </div>

              {!telefoneAparentementeValido(modal.whatsapp) && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  Cliente sem telefone/WhatsApp válido cadastrado. Complete o cadastro do cliente com DDD e número antes de gerar a abordagem.
                </div>
              )}

              <div>
                <label className="text-xs font-semibold uppercase text-gray-500">Agente de IA</label>
                <select
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  value={agenteId || ''}
                  onChange={e => setAgenteId(Number(e.target.value))}
                >
                  {agentesOrdenados.length === 0 && <option value="">Nenhum agente encontrado</option>}
                  {agentesOrdenados.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.objetivo === 'recompra' ? '★ ' : ''}{a.nome} — {a.objetivo === 'recompra' ? 'recompra' : a.objetivo}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-400">Agentes de recompra aparecem primeiro, mas você pode escolher qualquer agente.</p>
              </div>

              {agenteSelecionado && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-indigo-900">Configuração da régua de recompra</p>
                      <p className="text-xs text-indigo-500">Janela proporcional ao ciclo e retentativas automáticas do worker.</p>
                    </div>
                    <button
                      onClick={salvarConfig}
                      disabled={salvandoCfg}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >{salvandoCfg ? 'Salvando...' : 'Salvar configuração'}</button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="text-xs text-gray-500">Fator de antecedência
                      <input type="number" step="0.01" min="0.01" max="1" className="mt-1 w-full rounded-lg border px-2 py-1.5 text-sm"
                        value={cfg.recompra_fator}
                        onChange={e => setCfg(c => ({ ...c, recompra_fator: Number(e.target.value) }))} />
                      <span className="mt-0.5 block text-[11px] text-gray-400">Ex.: 0,15 = 15% do ciclo</span>
                    </label>
                    <label className="text-xs text-gray-500">Tentativas máximas
                      <input type="number" min="1" max="5" className="mt-1 w-full rounded-lg border px-2 py-1.5 text-sm"
                        value={cfg.recompra_tentativas_max}
                        onChange={e => setCfg(c => ({ ...c, recompra_tentativas_max: Number(e.target.value) }))} />
                      <span className="mt-0.5 block text-[11px] text-gray-400">Inclui a primeira abordagem</span>
                    </label>
                    <label className="text-xs text-gray-500">Intervalo entre tentativas (dias)
                      <input type="number" min="1" max="30" className="mt-1 w-full rounded-lg border px-2 py-1.5 text-sm"
                        value={cfg.recompra_intervalo_dias}
                        onChange={e => setCfg(c => ({ ...c, recompra_intervalo_dias: Number(e.target.value) }))} />
                    </label>
                  </div>
                </div>
              )}

              {erroModal && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{erroModal}</div>
              )}

              {mensagemGerada && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                  <p className="text-sm font-semibold text-green-800">Mensagem gerada</p>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-gray-800 shadow-sm">{mensagemGerada}</p>
                  <p className="mt-2 text-xs font-medium text-green-700">Rascunho na fila de Decisões do gerente — nada foi enviado ao cliente.</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t pt-4">
                <button onClick={() => setModal(null)} className="rounded-lg border px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Fechar</button>
                <button
                  onClick={gerarAbordagem}
                  disabled={gerando || !agenteId || !telefoneAparentementeValido(modal.whatsapp)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >{gerando ? 'Gerando com IA...' : 'Gerar abordagem'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
