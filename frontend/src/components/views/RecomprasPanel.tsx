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

export default function RecomprasPanel({ onOpenCliente }: RecomprasPanelProps) {
  const [dados, setDados] = useState<Recompra[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [filtroVendedor, setFiltroVendedor] = useState('todos')
  const [filtroJanela, setFiltroJanela] = useState<'todos' | 'estourados' | 'semana' | 'mes'>('todos')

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

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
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
              <tr key={r.cliente_id} className="border-t border-gray-100 hover:bg-gray-50">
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
    </div>
  )
}
