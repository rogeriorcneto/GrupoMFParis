import React, { useMemo, useState, useEffect } from 'react'
import { fetchSimuladorParams, calcularPrecosTabela, resolverTaxaPrazo, type SimuladorParams } from '../../data/simuladorPrecos'
import { CheckCircleIcon, XCircleIcon, ClockIcon, ShoppingCartIcon, Cog6ToothIcon, ArrowPathIcon, CloudArrowUpIcon, DocumentArrowDownIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline'
import { gerarPropostaPDF } from '../../utils/pdfGenerator'
import type { Pedido, Cliente, Vendedor, Produto } from '../../types'
import OmiePedidoParamsEditor from '../OmiePedidoParamsEditor'

export interface ParametrosAprovacao {
  ativo: boolean
  descontoMaxPct: number | null
  valorTotalMax: number | null
}

const STORAGE_KEY = 'crm_parametros_aprovacao'

export function getParametrosAprovacao(): ParametrosAprovacao {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as ParametrosAprovacao
  } catch { /* ignore */ }
  return { ativo: false, descontoMaxPct: null, valorTotalMax: null }
}

function saveParametros(p: ParametrosAprovacao) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
}

export function pedidoPassaAutoAprovacao(pedido: Pedido, params: ParametrosAprovacao): boolean {
  if (!params.ativo) return false
  if (params.valorTotalMax !== null && pedido.totalValor > params.valorTotalMax) return false
  if (params.descontoMaxPct !== null) {
    const temDesconto = pedido.itens.some(item => {
      const orig = item.precoOriginal ?? item.preco
      if (!orig || orig <= 0) return false
      const descPct = ((orig - item.preco) / orig) * 100
      return descPct > (params.descontoMaxPct as number)
    })
    if (temDesconto) return false
  }
  return true
}

interface AprovacaoViewProps {
  pedidos: Pedido[]
  produtos?: Produto[]
  dataLoading?: boolean
  dataError?: string | null
  clientes: Cliente[]
  vendedores: Vendedor[]
  loggedUser: Vendedor
  onAprovar: (pedido: Pedido, tabela?: 'A' | 'B') => Promise<void>
  onRecusar: (pedido: Pedido, motivo: string) => Promise<void>
  onConfirmarCancelamento?: (pedido: Pedido) => Promise<void>
  onRejeitarCancelamento?: (pedido: Pedido, motivoGerente: string) => Promise<void>
  onReenviarOmie?: (pedido: Pedido) => Promise<void>
  onAprovarCancelamentoAmostra?: (cliente: Cliente) => Promise<void>
  onRecusarCancelamentoAmostra?: (cliente: Cliente, motivoGerente: string) => Promise<void>
  onClickCliente?: (cliente: Cliente) => void
  onVerNoFunil?: (cliente: Cliente) => void
  showToast: (tipo: 'success' | 'error', texto: string) => void
}

const catLabel: Record<string, string> = {
  sacaria: 'Sacaria 25kg',
  okey_lac: 'Okey Lac 25kg',
  varejo_lacteo: 'Varejo Lácteo',
  cafe: 'Café',
  outros: 'Outros',
}

export default function AprovacaoView({
  pedidos, produtos = [], dataLoading = false, dataError = null, clientes, vendedores, loggedUser, onAprovar, onRecusar,
  onConfirmarCancelamento, onRejeitarCancelamento, onReenviarOmie,
  onAprovarCancelamentoAmostra, onRecusarCancelamentoAmostra, onClickCliente, onVerNoFunil, showToast,
}: AprovacaoViewProps) {
  const [loadingId, setLoadingId] = useState<number | null>(null)
  const [recusandoId, setRecusandoId] = useState<number | null>(null)
  const [motivoRecusa, setMotivoRecusa] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [reenviandoId, setReenviandoId] = useState<number | null>(null)
  const [cancelEnvioPedido, setCancelEnvioPedido] = useState<Pedido | null>(null)
  const [cancelEnvioAcao, setCancelEnvioAcao] = useState<'devolver' | 'cancelar'>('devolver')
  const [cancelEnvioMotivo, setCancelEnvioMotivo] = useState('')
  const [cancelEnvioLoading, setCancelEnvioLoading] = useState(false)
  const [filtroVendedor, setFiltroVendedor] = useState<number | ''>('')
  const [busca, setBusca] = useState('')
  const [activeTab, setActiveTab] = useState<'pendentes' | 'cancelamentos' | 'amostras' | 'historico' | 'parametros'>('pendentes')
  const [loadingCancelId, setLoadingCancelId] = useState<number | null>(null)
  // Item 15: modal de recusa de cancelamento com motivo obrigatorio do gerente
  const [recusaCancelPedido, setRecusaCancelPedido] = useState<Pedido | null>(null)
  const [recusaCancelAmostra, setRecusaCancelAmostra] = useState<Cliente | null>(null)
  const [motivoRecusaCancel, setMotivoRecusaCancel] = useState('')
  const [recusaCancelLoading, setRecusaCancelLoading] = useState(false)
  const [pdfLoadingId, setPdfLoadingId] = useState<number | null>(null)
  // Tabela de preço Omie (A/B) por pedido — afeta comissões
  const [tabelaPorPedido, setTabelaPorPedido] = useState<Record<number, 'A' | 'B'>>({})
  // Painel de parâmetros Omie (edição completa do pedido integrado)
  const [paramsPedido, setParamsPedido] = useState<Pedido | null>(null)

  // Parâmetros de auto-aprovação
  const [params, setParams] = useState<ParametrosAprovacao>(() => getParametrosAprovacao())
  const [paramsDirty, setParamsDirty] = useState(false)

  const updateParam = <K extends keyof ParametrosAprovacao>(key: K, value: ParametrosAprovacao[K]) => {
    setParams(prev => ({ ...prev, [key]: value }))
    setParamsDirty(true)
  }

  const handleSaveParams = () => {
    saveParametros(params)
    setParamsDirty(false)
    showToast('success', 'Parâmetros salvos! Novos pedidos serão verificados automaticamente.')
  }

  const handleResetParams = () => {
    const reset: ParametrosAprovacao = { ativo: false, descontoMaxPct: null, valorTotalMax: null }
    setParams(reset)
    saveParametros(reset)
    setParamsDirty(false)
    showToast('success', 'Parâmetros resetados. Todos os pedidos exigirão aprovação manual.')
  }

  const vendedorMap = useMemo(() => {
    const m = new Map<number, Vendedor>()
    vendedores.forEach(v => m.set(v.id, v))
    return m
  }, [vendedores])

  const clienteMap = useMemo(() => {
    const m = new Map<number, Cliente>()
    clientes.forEach(c => m.set(c.id, c))
    return m
  }, [clientes])

  const produtoMap = useMemo(() => {
    const m = new Map<number, Produto>()
    produtos.forEach(p => m.set(p.id, p))
    return m
  }, [produtos])

  const resolverSkuItem = (item: { produtoId: number; sku?: string }) => {
    const prod = produtoMap.get(item.produtoId)
    if (prod?.sku?.trim()) return prod.sku.trim()
    const skuItem = (item.sku || '').trim()
    if (skuItem && skuItem !== (prod?.omieCodigo || '').trim()) return skuItem
    return skuItem
  }


  // Item B.4: pesquisa por cliente, CNPJ (c/ ou s/ pontuação), nº pedido CRM ou Omie
  const matchBusca = (p: Pedido) => {
    const q = busca.trim()
    if (!q) return true
    const qLow = q.toLowerCase()
    const qDigitos = q.replace(/\D/g, '')
    const cliente = clienteMap.get(p.clienteId)
    if (cliente?.razaoSocial?.toLowerCase().includes(qLow)) return true
    if ((p.numero || '').toLowerCase().includes(qLow)) return true
    if (qDigitos && (p.numero || '').replace(/\D/g, '').includes(qDigitos)) return true
    if (p.omieNumero && String(p.omieNumero).includes(qDigitos || qLow)) return true
    if (qDigitos.length >= 4 && (cliente?.cnpj || cliente?.cpf) && String(cliente?.cnpj || cliente?.cpf || '').replace(/\D/g, '').includes(qDigitos)) return true
    return false
  }

  const pendentes = useMemo(() =>
    pedidos
      .filter(p =>
        p.status === 'enviado' &&
        (filtroVendedor === '' || p.vendedorId === filtroVendedor) &&
        matchBusca(p)
      )
      .sort((a, b) => new Date(a.dataCriacao).getTime() - new Date(b.dataCriacao).getTime())
  , [pedidos, filtroVendedor, busca])

  const cancelamentosPendentes = useMemo(() =>
    pedidos
      .filter(p =>
        p.status === 'cancelamento_solicitado' &&
        (filtroVendedor === '' || p.vendedorId === filtroVendedor) &&
        matchBusca(p)
      )
      .sort((a, b) => new Date(a.dataCriacao).getTime() - new Date(b.dataCriacao).getTime())
  , [pedidos, filtroVendedor, busca])

  const amostrasCancelamentoPendentes = useMemo(() =>
    clientes
      .filter(c =>
        c.statusAmostra === 'cancelamento_pendente' &&
        (filtroVendedor === '' || c.vendedorId === filtroVendedor)
      )
      .sort((a, b) => new Date(a.dataEntradaEtapa || a.dataEnvioAmostra || '').getTime() - new Date(b.dataEntradaEtapa || b.dataEnvioAmostra || '').getTime())
  , [clientes, filtroVendedor])

  const [limiteHistorico, setLimiteHistorico] = useState<'50' | '100' | 'todos'>('50')
  const [simParams, setSimParams] = useState<SimuladorParams | null>(null)
  useEffect(() => {
    fetchSimuladorParams((import.meta as any).env?.VITE_BOT_URL || '').then(setSimParams).catch(() => {})
  }, [])
  // Item E.12 (lote 30/11): pedido aprovado rejeitado pelo Omie e pendente de envio
  const isFalhaOmie = (p: Pedido) => p.status === 'confirmado' && !p.omieCodigo && !!p.omieErro
  const falhasOmieCount = useMemo(() => pedidos.filter(isFalhaOmie).length, [pedidos])

  const historicoList = useMemo(() =>
    pedidos
      .filter(p =>
        (p.status === 'confirmado' || p.status === 'cancelado' || p.status === 'recusado') &&
        (filtroVendedor === '' || p.vendedorId === filtroVendedor) &&
        matchBusca(p)
      )
      .sort((a, b) => {
        // Item E.12: pedidos com falha de envio ao Omie aparecem primeiro no Histórico
        const fa = isFalhaOmie(a) ? 0 : 1
        const fb = isFalhaOmie(b) ? 0 : 1
        if (fa !== fb) return fa - fb
        return new Date(b.dataAprovacao || b.dataCriacao).getTime() - new Date(a.dataAprovacao || a.dataCriacao).getTime()
      })
      .slice(0, (busca.trim() || limiteHistorico === 'todos') ? undefined : Number(limiteHistorico))
  , [pedidos, filtroVendedor, limiteHistorico, busca])

  // Metrics
  const historico = activeTab === 'historico'

  const { totalPendente, valorPendente, aprovadosMes, recusadosMes } = useMemo(() => {
    const agora = new Date()
    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1)
    return {
      totalPendente: pendentes.length,
      valorPendente: pendentes.reduce((s, p) => s + p.totalValor, 0),
      aprovadosMes: pedidos.filter(p => p.status === 'confirmado' && p.dataAprovacao && new Date(p.dataAprovacao) >= inicioMes).length,
      recusadosMes: pedidos.filter(p => p.status === 'cancelado' && new Date(p.dataCriacao) >= inicioMes).length,
    }
  }, [pedidos, pendentes])

  const [omieResultMap, setOmieResultMap] = useState<Record<number, { success: boolean; erro?: string; codigo?: string }>>({}) 

  const handleAprovar = async (pedido: Pedido) => {
    setLoadingId(pedido.id)
    try {
      await onAprovar(pedido, tabelaPorPedido[pedido.id] ?? pedido.tabelaPreco ?? 'A')
      // Após aprovação, o pedido terá omieCodigo ou omieErro atualizado no state
      // Vamos marcar localmente para feedback imediato
      const updated = pedidos.find(p => p.id === pedido.id)
      if (updated?.omieCodigo) {
        setOmieResultMap(prev => ({ ...prev, [pedido.id]: { success: true, codigo: updated.omieCodigo } }))
        showToast('success', `Pedido ${pedido.numero} aprovado e enviado ao Omie! ✅`)
      } else if (updated?.omieErro) {
        setOmieResultMap(prev => ({ ...prev, [pedido.id]: { success: false, erro: updated.omieErro } }))
        showToast('error', `Pedido aprovado, mas Omie rejeitou: ${updated.omieErro}`)
      } else {
        showToast('success', `Pedido ${pedido.numero} aprovado com sucesso!`)
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao aprovar pedido. Tente novamente.')
    } finally {
      setLoadingId(null)
    }
  }

  const handleRecusar = async (pedido: Pedido) => {
    if (!motivoRecusa.trim()) {
      showToast('error', 'Informe o motivo da recusa.')
      return
    }
    setLoadingId(pedido.id)
    try {
      await onRecusar(pedido, motivoRecusa.trim())
      showToast('success', `Pedido ${pedido.numero} recusado.`)
      setRecusandoId(null)
      setMotivoRecusa('')
    } catch {
      showToast('error', 'Erro ao recusar pedido. Tente novamente.')
    } finally {
      setLoadingId(null)
    }
  }

  const handleBaixarPDF = async (pedido: Pedido, cliente: Cliente | undefined, vendedor: Vendedor | undefined) => {
    if (!cliente) return
    setPdfLoadingId(pedido.id)
    try {
      await gerarPropostaPDF(
        cliente,
        pedido.itens.map(i => ({ ...i, sku: resolverSkuItem(i) })),
        pedido.observacoes,
        vendedor?.nome || loggedUser.nome,
        pedido.numero,
        { tipoFrete: pedido.tipoFrete, formaPagamento: pedido.formaPagamento, freteValorKg: pedido.freteValorKg, descarga: pedido.descarga, valorDescarga: pedido.valorDescarga, desconto: pedido.desconto || 0 }
      )
    } catch {
      showToast('error', 'Erro ao gerar PDF da proposta.')
    } finally {
      setPdfLoadingId(null)
    }
  }

  const precosTabelaCache = useMemo(() => new Map<string, ReturnType<typeof calcularPrecosTabela>>(), [simParams])
  const obterPrecoTabelaItem = (nomeProduto: string, prazo: string) => {
    const key = `${nomeProduto}|${prazo}`
    if (precosTabelaCache.has(key)) return precosTabelaCache.get(key)
    const calc = calcularPrecosTabela(nomeProduto, prazo, 'FOB', simParams ?? undefined)
    precosTabelaCache.set(key, calc)
    return calc
  }

  const renderPedidoCard = (pedido: Pedido, showActions: boolean) => {
    const cliente = clienteMap.get(pedido.clienteId)
    const vendedor = vendedorMap.get(pedido.vendedorId)
    const isExpanded = expandedId === pedido.id
    const isLoading = loadingId === pedido.id
    const isRecusando = recusandoId === pedido.id
    const diasEspera = Math.floor((Date.now() - new Date(pedido.dataEnvio || pedido.dataCriacao).getTime()) / 86400000)
    const fmtDataHora = (iso: string) => {
      const d = new Date(iso)
      return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
    }
    const nomeAprovador = pedido.aprovadoPor ? vendedorMap.get(pedido.aprovadoPor)?.nome : undefined
    const nomeRecusador = pedido.recusadoPor ? vendedorMap.get(pedido.recusadoPor)?.nome : undefined
    const somaItens = pedido.itens.reduce((acc, item) => acc + Number(item.preco || 0) * Number(item.quantidade || 0), 0)
    const totalDivergente = pedido.itens.length > 0 && Math.abs((somaItens - Number(pedido.desconto || 0)) - Number(pedido.totalValor || 0)) > 0.01
    const erroIntegridade = pedido.itens.length === 0
      ? 'Pedido sem itens. A composição precisa ser restaurada antes da aprovação.'
      : totalDivergente
        ? `Total do pedido (R$ ${Number(pedido.totalValor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) difere da soma dos itens (R$ ${somaItens.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}).`
        : null

    return (
      <div key={pedido.id} className={`bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-apple-sm border transition-all ${showActions && diasEspera >= 2 ? 'border-amber-300/80 ring-1 ring-amber-400/20' : 'border-black/[0.06] dark:border-white/[0.08]'}`}>
        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[15px] font-semibold tracking-tight text-gray-900 tabular-nums">{pedido.numero}</span>
                {pedido.tipo === 'bonificacao' && (
                  pedido.numero.toUpperCase().startsWith('BON-') ? (
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-800 rounded-full border border-amber-200/80">
                      Bonificação
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-800 rounded-full border border-amber-200/80">
                      Amostra
                    </span>
                  )
                )}
                {showActions && diasEspera >= 2 && (
                  <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-800 rounded-full border border-amber-200/80 tabular-nums">
                    Aguardando {diasEspera}d
                  </span>
                )}
                {!showActions && (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full border ${pedido.status === 'confirmado' ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80' : 'bg-red-50 text-red-700 border-red-200/80'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${pedido.status === 'confirmado' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                    {pedido.status === 'confirmado' ? 'Aprovado' : 'Não aprovado'}
                  </span>
                )}
              </div>
              <div className="mt-1 space-y-0.5">
                {onClickCliente && cliente ? (
                  <button
                    onClick={() => onClickCliente(cliente)}
                    className="text-sm font-medium text-left text-gray-900 hover:text-primary-700 hover:underline transition-colors"
                    title="Ver ficha do cliente"
                  >
                    {cliente.razaoSocial}
                  </button>
                ) : (
                  <p className="text-sm font-medium text-gray-800">{cliente?.razaoSocial || '—'}</p>
                )}
                <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500 tabular-nums">
                  {vendedor && <span>{vendedor.nome}</span>}
                  <span>·</span>
                  <span>{new Date(pedido.dataCriacao).toLocaleDateString('pt-BR')}</span>
                  {pedido.dataEnvio && <><span>·</span><span>Enviado {fmtDataHora(pedido.dataEnvio)}</span></>}
                  {pedido.status === 'confirmado' && pedido.dataAprovacao && <><span>·</span><span>Aprovado em {fmtDataHora(pedido.dataAprovacao)}{nomeAprovador ? ` por ${nomeAprovador}` : ''}</span></>}
                  {pedido.status === 'recusado' && (pedido.dataRecusa || pedido.dataAprovacao) && <><span>·</span><span>Recusado em {fmtDataHora((pedido.dataRecusa || pedido.dataAprovacao) as string)}{nomeRecusador ? ` por ${nomeRecusador}` : ''}</span></>}
                  {cliente && onVerNoFunil && (
                    <>
                      <span>·</span>
                      <button
                        onClick={() => onVerNoFunil(cliente)}
                        className="text-gray-600 hover:text-primary-700 hover:underline inline-flex items-center gap-1 font-medium"
                      >
                        <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" /> Funil
                      </button>
                    </>
                  )}
                  {cliente && (
                    <>
                      <span>·</span>
                      <button
                        onClick={() => handleBaixarPDF(pedido, cliente, vendedor)}
                        disabled={pdfLoadingId === pedido.id}
                        className="text-gray-600 hover:text-primary-700 hover:underline inline-flex items-center gap-1 font-medium disabled:opacity-50"
                      >
                        {pdfLoadingId === pedido.id ? (
                          <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <DocumentArrowDownIcon className="h-3.5 w-3.5" />
                        )}
                        PDF
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right flex-shrink-0 ml-4 tabular-nums">
              <p className="text-lg font-semibold tracking-tight text-gray-900">R$ {pedido.totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              <p className="text-xs text-gray-400">{pedido.itens.length} produto(s)</p>
            </div>
          </div>

          {/* Itens */}
          <div className="border-t border-gray-100 pt-3 space-y-1.5 tabular-nums">
            <div className="hidden sm:grid grid-cols-12 gap-2 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
              <div className="col-span-1">Qtd</div>
              <div className="col-span-6">Descrição</div>
              <div className="col-span-2 text-right">Unit.</div>
              <div className="col-span-3 text-right">Total</div>
            </div>
            {(isExpanded ? pedido.itens : pedido.itens.slice(0, 3)).map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-2 text-[13px] py-1.5 border-b border-gray-100/70 last:border-0">
                <div className="sm:col-span-1 font-medium text-gray-900">{item.quantidade}</div>
                <div className="sm:col-span-6 text-gray-700 truncate">
                  {item.nomeProduto}
                  {(() => {
                    const skuReal = resolverSkuItem(item)
                    return skuReal ? <span className="text-gray-400 text-xs ml-1">(SKU {skuReal})</span> : null
                  })()}
                </div>
                <div className="sm:col-span-2 text-left sm:text-right text-gray-600">
                  R$ {item.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  <span className="text-xs text-gray-400">/{item.unidade}</span>
                  {(() => {
                    const tabela = tabelaPorPedido[pedido.id] ?? pedido.tabelaPreco ?? 'A'
                    const prazo = pedido.formaPagamento && resolverTaxaPrazo(pedido.formaPagamento, simParams?.prazos) !== undefined
                      ? pedido.formaPagamento
                      : 'À vista'
                    const t = obterPrecoTabelaItem(item.nomeProduto, prazo)
                    if (!t) return null
                    const diff = item.preco - (tabela === 'B' ? t.precoB : t.precoA)
                    const diffB = item.preco - t.precoB
                    const cor = diff < -0.005 ? (diffB >= -0.005 ? 'text-amber-600' : 'text-red-600') : 'text-emerald-600'
                    const ref = tabela === 'B' ? t.precoB : t.precoA
                    return (
                      <div className={`text-[10px] font-semibold ${cor}`} title={`VT (tabela ${tabela} ${prazo} FOB): R$ ${ref.toFixed(2)}/un | tabela B: R$ ${t.precoB.toFixed(2)}/un`}>
                        VT {diff >= 0 ? '+' : ''}{diff.toFixed(2).replace('.', ',')}
                      </div>
                    )
                  })()}
                </div>
                <div className="sm:col-span-3 text-left sm:text-right font-semibold text-gray-900">
                  R$ {(item.preco * item.quantidade).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
            ))}
            {!isExpanded && pedido.itens.length > 3 && (
              <button onClick={() => setExpandedId(pedido.id)} className="text-xs text-primary-700 hover:underline font-medium">
                + {pedido.itens.length - 3} produto(s) a mais
              </button>
            )}
            {isExpanded && (
              <button onClick={() => setExpandedId(null)} className="text-xs text-gray-400 hover:text-gray-600 font-medium">
                Mostrar menos
              </button>
            )}
            {pedido.observacoes && (
              <p className="text-xs text-gray-600 mt-1 pt-2 border-t border-gray-100">
                <span className="font-semibold">Observação:</span> {pedido.observacoes}
              </p>
            )}
            {pedido.motivoRecusa && (
              <div className="mt-2 p-2.5 bg-red-50/70 rounded-xl border border-red-200/80">
                <p className="text-xs font-semibold text-red-700">Motivo da recusa:</p>
                <p className="text-xs text-red-600">{pedido.motivoRecusa}</p>
              </div>
            )}

            {/* Status Omie */}
            {pedido.status === 'confirmado' && pedido.omieCodigo && (
              <div className="mt-2 p-3 bg-[#F5F5F7] dark:bg-[#242428] rounded-xl border border-black/[0.05] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                    <p className="text-xs font-semibold text-gray-900">Sincronizado com Omie</p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-gray-500 tabular-nums">
                    <span>Código: <strong className="font-medium text-gray-800">{pedido.omieCodigo}</strong></span>
                    {pedido.omieNumero && <span>Nº: <strong className="font-medium text-gray-800">{pedido.omieNumero}</strong></span>}
                    {pedido.omieStatus && <span>Status: <strong className="font-medium text-gray-800">{pedido.omieStatus}</strong></span>}
                  </div>
                </div>
                {loggedUser.cargo === 'gerente' && (
                  <button
                    onClick={() => setParamsPedido(pedido)}
                    className="px-2.5 py-1 bg-white dark:bg-[#1C1C1E] border border-gray-200 text-gray-700 text-[11px] font-medium rounded-lg hover:bg-gray-50 transition-colors"
                    title="Ver e editar parâmetros do pedido no Omie"
                  >
                    Parâmetros Omie
                  </button>
                )}
              </div>
            )}
            {pedido.status === 'confirmado' && !pedido.omieCodigo && pedido.omieErro && (
              <div className="mt-2 p-3 bg-amber-50/80 rounded-xl border border-amber-200">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <XCircleIcon className="h-4 w-4 text-amber-600 flex-shrink-0" />
                    <p className="text-xs font-semibold text-amber-900">Omie rejeitou o pedido</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {onReenviarOmie && (
                      <button
                        onClick={async () => {
                          setReenviandoId(pedido.id)
                          try {
                            await onReenviarOmie(pedido)
                            showToast('success', `Pedido ${pedido.numero} enviado ao Omie.`)
                          } catch {
                            showToast('error', 'Falha ao reenviar ao Omie.')
                          } finally {
                            setReenviandoId(null)
                          }
                        }}
                        disabled={reenviandoId === pedido.id}
                        className="flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[11px] font-medium rounded-lg transition-colors"
                      >
                        <ArrowPathIcon className={`h-3.5 w-3.5 ${reenviandoId === pedido.id ? 'animate-spin' : ''}`} />
                        {reenviandoId === pedido.id ? 'Enviando...' : 'Reenviar ao Omie'}
                      </button>
                    )}
                    {loggedUser.cargo === 'gerente' && (
                      <button
                        onClick={() => { setCancelEnvioPedido(pedido); setCancelEnvioAcao('devolver'); setCancelEnvioMotivo('') }}
                        className="px-2.5 py-1 bg-white dark:bg-[#1C1C1E] border border-red-300 text-red-700 dark:text-red-400 text-[11px] font-medium rounded-lg hover:bg-red-50 transition-colors"
                      >
                        Cancelar envio
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-amber-800 mt-1 break-words">{pedido.omieErro}</p>
              </div>
            )}
            {pedido.status === 'confirmado' && !pedido.omieCodigo && !pedido.omieErro && (
              <div className="mt-2 p-2 bg-gray-50 rounded-apple border border-gray-200">
                <div className="flex items-center gap-2">
                  <ArrowPathIcon className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <p className="text-xs text-gray-500">Omie: pendente de envio</p>
                </div>
              </div>
            )}
          </div>

          {/* Frete, pagamento e endereço */}
          {showActions && (
            <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-gray-600">
              <div>
                <span className="font-semibold text-gray-700">Frete:</span> {pedido.tipoFrete || '—'}
                {pedido.tipoFrete === 'CIF' && pedido.freteValorKg ? ` · R$ ${Number(pedido.freteValorKg).toFixed(2).replace('.', ',')}/kg` : ''}
              </div>
              {pedido.descarga && (
                <div>
                  <span className="font-semibold text-gray-700">Descarga:</span>{' '}
                  {pedido.descarga === 'sim' ? 'Tem descarga própria' : 'Não tem descarga (necessário chapa)'}
                  {pedido.valorDescarga ? ` · R$ ${Number(pedido.valorDescarga).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : ''}
                </div>
              )}
              {(pedido.desconto || 0) > 0 && (
                <div>
                  <span className="font-semibold text-gray-700">Desconto:</span>{' '}
                  - R$ {Number(pedido.desconto).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              )}
              <div>
                <span className="font-semibold text-gray-700">Pagamento:</span> {pedido.formaPagamento || '—'}
              </div>
              <div>
                <span className="font-semibold text-gray-700">Endereço:</span>{' '}
                {(() => {
                  const cidade = pedido.enderecoEntregaCidade || cliente?.enderecoCidade
                  const estado = pedido.enderecoEntregaEstado || cliente?.enderecoEstado
                  const rua = pedido.enderecoEntregaRua || cliente?.enderecoRua
                  const numero = pedido.enderecoEntregaNumero || cliente?.enderecoNumero
                  const bairro = pedido.enderecoEntregaBairro || cliente?.enderecoBairro
                  const cep = pedido.enderecoEntregaCep || cliente?.enderecoCep
                  const linha = [rua, numero, bairro].filter(Boolean).join(', ')
                  const cidadeEstado = [cidade, estado].filter(Boolean).join(' - ')
                  const partes = [linha, cidadeEstado, cep].filter(Boolean)
                  return partes.length ? partes.join(' · ') : '—'
                })()}
              </div>
            </div>
          )}

          {/* Action buttons */}
          {showActions && !isRecusando && (
            <div className="mt-4 pt-3 border-t border-gray-100 space-y-3">
              {erroIntegridade && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                  <div className="flex items-start gap-2">
                    <XCircleIcon className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-800">Aprovação bloqueada por integridade</p>
                      <p className="text-xs text-red-700 mt-0.5">{erroIntegridade}</p>
                    </div>
                  </div>
                </div>
              )}
              {pedido.tipo !== 'bonificacao' && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-gray-500">Tabela de preço</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#EFEFF4] dark:bg-[#262629]">
                    {(['A', 'B'] as const).map(t => {
                      const ativo = (tabelaPorPedido[pedido.id] ?? pedido.tabelaPreco ?? 'A') === t
                      return (
                        <button
                          key={t}
                          onClick={() => setTabelaPorPedido(prev => ({ ...prev, [pedido.id]: t }))}
                          disabled={isLoading}
                          className={`px-3.5 py-1 text-xs font-semibold rounded-md transition-all ${ativo ? 'bg-white dark:bg-[#36363A] text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
                          title={`Aprovar com tabela ${t} (afeta comissões no Omie)`}
                        >
                          Tabela {t}
                        </button>
                      )
                    })}
                  </div>
                  <span className="text-[11px] text-gray-400">afeta comissões</span>
                </div>
              )}
              <div className="flex gap-2.5">
                <button
                  onClick={() => handleAprovar(pedido)}
                  disabled={isLoading || Boolean(erroIntegridade)}
                  title={erroIntegridade || 'Aprovar pedido'}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary-700 hover:bg-primary-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-apple-sm transition-colors"
                >
                  {isLoading ? <ArrowPathIcon className="h-4 w-4 animate-spin" /> : <CheckCircleIcon className="h-4 w-4" />}
                  Aprovar pedido
                </button>
                <button
                  onClick={() => { setRecusandoId(pedido.id); setMotivoRecusa('') }}
                  disabled={isLoading}
                  className="px-5 flex items-center justify-center gap-1.5 py-2.5 bg-[#EFEFF4] dark:bg-[#262629] hover:bg-red-50 hover:text-red-700 disabled:opacity-60 text-gray-700 text-xs font-semibold rounded-xl transition-colors"
                >
                  Recusar
                </button>
              </div>
            </div>
          )}

          {/* Formulário recusa */}
          {showActions && isRecusando && (
            <div className="mt-4 pt-3 border-t border-gray-100 space-y-3">
              <label className="block text-xs font-medium text-gray-700">
                Motivo da recusa <span className="text-red-500">*</span>
              </label>
              <textarea
                value={motivoRecusa}
                onChange={e => setMotivoRecusa(e.target.value)}
                rows={2}
                placeholder="Ex: Preço fora da tabela, produto sem estoque, cliente em débito..."
                autoFocus
                className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 text-sm resize-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleRecusar(pedido)}
                  disabled={isLoading || !motivoRecusa.trim()}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors"
                >
                  {isLoading ? 'Recusando...' : 'Confirmar recusa'}
                </button>
                <button
                  onClick={() => { setRecusandoId(null); setMotivoRecusa('') }}
                  className="px-4 py-2 bg-[#EFEFF4] dark:bg-[#262629] hover:bg-gray-200 text-xs font-medium rounded-xl transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (dataLoading) {
    return (
      <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-16 text-center">
        <ArrowPathIcon className="h-10 w-10 text-primary-500 mx-auto mb-4 animate-spin" />
        <p className="text-lg font-semibold text-gray-700">Carregando pedidos e itens…</p>
        <p className="text-sm text-gray-400 mt-1">A lista só aparece quando os itens terminarem de carregar.</p>
      </div>
    )
  }

  if (dataError) {
    return (
      <div className="bg-red-50 rounded-apple shadow-apple-sm border border-red-200 p-10 text-center">
        <XCircleIcon className="h-12 w-12 text-red-400 mx-auto mb-4" />
        <p className="text-lg font-semibold text-red-800">Erro ao carregar pedidos</p>
        <p className="text-sm text-red-700 mt-2">{dataError}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header com métricas (padrão Apple) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className={`bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-apple-sm border p-4 ${totalPendente > 0 ? 'border-amber-300/80' : 'border-black/[0.06] dark:border-white/[0.08]'}`}>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-gray-500 font-medium">Aguardando</p>
            <ClockIcon className="h-4 w-4 text-gray-400" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-gray-900">{totalPendente}</p>
          <p className="text-xs text-gray-500 mt-0.5">R$ {valorPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-apple-sm border border-black/[0.06] dark:border-white/[0.08] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-gray-500 font-medium">Aprovados no mês</p>
            <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-gray-900">{aprovadosMes}</p>
          <p className="text-xs text-gray-400 mt-0.5">este mês</p>
        </div>
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-apple-sm border border-black/[0.06] dark:border-white/[0.08] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-gray-500 font-medium">Recusados no mês</p>
            <XCircleIcon className="h-4 w-4 text-red-400" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-gray-900">{recusadosMes}</p>
          <p className="text-xs text-gray-400 mt-0.5">este mês</p>
        </div>
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-apple-sm border border-black/[0.06] dark:border-white/[0.08] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-gray-500 font-medium">Total de pedidos</p>
            <ShoppingCartIcon className="h-4 w-4 text-gray-400" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-gray-900">{pedidos.length}</p>
          <p className="text-xs text-gray-400 mt-0.5">no sistema</p>
        </div>
      </div>

      {/* Tabs Segmented Control Apple + filtro de vendedor limpo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#E5E5EA]/80 dark:bg-[#242428] gap-0.5">
          <button
            onClick={() => setActiveTab('pendentes')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${activeTab === 'pendentes' ? 'bg-white dark:bg-[#343438] text-gray-900 dark:text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'}`}
          >
            Aguardando
            {totalPendente > 0 && <span className="bg-amber-500 text-white rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums">{totalPendente}</span>}
          </button>
          <button
            onClick={() => setActiveTab('cancelamentos')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${activeTab === 'cancelamentos' ? 'bg-white dark:bg-[#343438] text-gray-900 dark:text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'}`}
          >
            Cancelamentos
            {(cancelamentosPendentes.length + amostrasCancelamentoPendentes.length) > 0 && <span className="bg-red-500 text-white rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums">{cancelamentosPendentes.length + amostrasCancelamentoPendentes.length}</span>}
          </button>
          <button
            onClick={() => setActiveTab('historico')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${activeTab === 'historico' ? 'bg-white dark:bg-[#343438] text-gray-900 dark:text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'}`}
          >
            Histórico
            {falhasOmieCount > 0 && <span className="bg-yellow-400 text-yellow-900 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums" title="Pedidos aprovados com falha de envio ao Omie">{falhasOmieCount}</span>}
          </button>
          <button
            onClick={() => setActiveTab('parametros')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${activeTab === 'parametros' ? 'bg-white dark:bg-[#343438] text-gray-900 dark:text-white shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'}`}
          >
            <Cog6ToothIcon className="h-3.5 w-3.5" />
            Parâmetros
            {params.ativo && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" title="Auto-aprovação ativa" />}
          </button>
        </div>
        {activeTab !== 'parametros' && (
          <input
            type="text"
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar cliente, CNPJ, nº pedido ou Omie…"
            className="px-3 py-1.5 border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#1C1C1E] rounded-lg text-xs font-medium text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500/25 w-64"
          />
        )}
        {activeTab !== 'parametros' && (
          <select
            value={filtroVendedor}
            onChange={e => setFiltroVendedor(e.target.value ? Number(e.target.value) : '')}
            className="px-3 py-1.5 border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#1C1C1E] rounded-lg text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
          >
            <option value="">Todos os vendedores</option>
            {vendedores.filter(v => v.ativo && v.cargo !== 'gerente').map(v => (
              <option key={v.id} value={v.id}>{v.nome}</option>
            ))}
          </select>
        )}
      </div>

      {/* Tab: Parâmetros de Auto-Aprovação */}
      {activeTab === 'parametros' && (
        <div className="space-y-4">
          {/* Card principal */}
          <div className="bg-white rounded-apple shadow-apple-sm border-2 border-gray-200 overflow-hidden">
            {/* Header toggle */}
            <div className={`p-5 flex items-center justify-between ${params.ativo ? 'bg-green-50 border-b-2 border-green-200' : 'bg-gray-50 border-b border-gray-200'}`}>
              <div>
                <div className="flex items-center gap-2">
                  <Cog6ToothIcon className="h-5 w-5 text-gray-600" />
                  <h3 className="font-semibold text-gray-900">Auto-Aprovação de Pedidos</h3>
                  {params.ativo ? (
                    <span className="px-2 py-0.5 text-xs font-bold bg-green-100 text-green-800 rounded-full border border-green-200">Ativa</span>
                  ) : (
                    <span className="px-2 py-0.5 text-xs font-bold bg-gray-100 text-gray-500 rounded-full border border-gray-200">⏸ Inativa</span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">
                  {params.ativo
                    ? 'Pedidos dentro dos limites abaixo serão aprovados automaticamente.'
                    : 'Quando ativada, pedidos dentro dos limites definidos não precisarão de aprovação manual.'}
                </p>
              </div>
              {/* Toggle switch */}
              <button
                onClick={() => updateParam('ativo', !params.ativo)}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors focus:outline-none ${params.ativo ? 'bg-green-500' : 'bg-gray-300'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${params.ativo ? 'translate-x-8' : 'translate-x-1'}`} />
              </button>
            </div>

            {/* Parâmetros */}
            <div className="p-5 space-y-5">
              {/* Desconto máximo */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-gray-800 mb-0.5">Desconto máximo por item (%)</label>
                  <p className="text-xs text-gray-500">Se qualquer item tiver desconto acima deste valor, o pedido vai para aprovação manual.</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={params.descontoMaxPct ?? ''}
                      onChange={e => updateParam('descontoMaxPct', e.target.value === '' ? null : parseFloat(e.target.value))}
                      placeholder="Ex: 5"
                      className="w-28 pr-8 pl-3 py-2 border-2 border-gray-300 rounded-apple text-sm text-right font-semibold focus:outline-none focus:border-primary-500 focus:ring-0 disabled:opacity-40"
                      disabled={!params.ativo}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-bold">%</span>
                  </div>
                  {params.descontoMaxPct !== null && (
                    <button onClick={() => updateParam('descontoMaxPct', null)} className="text-gray-400 hover:text-red-500 text-xs font-bold" title="Remover limite">✕</button>
                  )}
                </div>
              </div>

              <div className="border-t border-gray-100" />

              {/* Valor total máximo */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-gray-800 mb-0.5">Valor total máximo do pedido (R$)</label>
                  <p className="text-xs text-gray-500">Pedidos acima deste valor total serão sempre enviados para aprovação manual.</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={params.valorTotalMax ?? ''}
                      onChange={e => updateParam('valorTotalMax', e.target.value === '' ? null : parseFloat(e.target.value))}
                      placeholder="Ex: 10000"
                      className="w-36 pl-9 pr-3 py-2 border-2 border-gray-300 rounded-apple text-sm text-right font-semibold focus:outline-none focus:border-primary-500 focus:ring-0 disabled:opacity-40"
                      disabled={!params.ativo}
                    />
                  </div>
                  {params.valorTotalMax !== null && (
                    <button onClick={() => updateParam('valorTotalMax', null)} className="text-gray-400 hover:text-red-500 text-xs font-bold" title="Remover limite">✕</button>
                  )}
                </div>
              </div>
            </div>

            {/* Preview da regra */}
            {params.ativo && (
              <div className="mx-5 mb-5 p-3 bg-blue-50 rounded-apple border border-blue-200">
                <p className="text-xs font-semibold text-blue-800 mb-1">Regra ativa:</p>
                <p className="text-xs text-blue-700">
                  Pedidos serão auto-aprovados se
                  {params.descontoMaxPct !== null ? <strong> o desconto for ≤ {params.descontoMaxPct}%</strong> : <span> (sem limite de desconto)</span>}
                  {params.valorTotalMax !== null ? <><span> e</span><strong> o valor total for ≤ R$ {params.valorTotalMax.toLocaleString('pt-BR')}</strong></> : <span> e (sem limite de valor)</span>}.
                </p>
              </div>
            )}

            {/* Botões */}
            <div className="px-5 pb-5 flex items-center justify-between gap-3">
              <button
                onClick={handleResetParams}
                className="px-4 py-2 text-sm text-gray-500 hover:text-red-600 border border-gray-200 rounded-apple hover:border-red-200 transition-colors"
              >
                Resetar tudo
              </button>
              <button
                onClick={handleSaveParams}
                disabled={!paramsDirty}
                className="px-6 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-apple transition-colors"
              >
                {paramsDirty ? 'Salvar Parâmetros' : 'Salvo'}
              </button>
            </div>
          </div>

          {/* Info box */}
          <div className="bg-amber-50 rounded-apple border border-amber-200 p-4">
            <p className="text-sm font-semibold text-amber-900 mb-1">ℹ️ Como funciona</p>
            <ul className="text-xs text-amber-800 space-y-1 list-disc list-inside">
              <li>Quando um vendedor cria um pedido, o sistema verifica automaticamente os parâmetros.</li>
              <li>Se <strong>todos os limites</strong> forem respeitados, o pedido é aprovado na hora sem notificação para você.</li>
              <li>Se <strong>algum limite for ultrapassado</strong>, o pedido entra na fila de aprovação manual normalmente.</li>
              <li>Deixe um campo em branco para não aplicar aquele limite.</li>
              <li>As configurações ficam salvas neste dispositivo.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Tab: Cancelamentos Pendentes */}
      {activeTab === 'cancelamentos' && (
        <>
          {cancelamentosPendentes.length === 0 && amostrasCancelamentoPendentes.length === 0 ? (
            <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-16 text-center">
              <CheckCircleIcon className="h-16 w-16 text-green-300 mx-auto mb-4" />
              <p className="text-lg font-semibold text-gray-700">Nenhuma solicitação de cancelamento pendente</p>
              <p className="text-sm text-gray-400 mt-1">Quando um vendedor solicitar cancelamento de pedido ou amostra, aparecerá aqui.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">{cancelamentosPendentes.length + amostrasCancelamentoPendentes.length} solicitação(ões) de cancelamento aguardando aprovação</p>
              {amostrasCancelamentoPendentes.map(cliente => {
                const vendedor = vendedorMap.get(cliente.vendedorId || 0)
                const isLoading = loadingId === cliente.id
                return (
                  <div key={`amostra-${cliente.id}`} className="bg-white rounded-apple shadow-apple-sm border-2 border-amber-300 p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-gray-900">{cliente.razaoSocial}</span>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-700 rounded-full border border-purple-200">Amostra</span>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 rounded-full border border-amber-200 animate-pulse">Cancelamento Solicitado</span>
                        </div>
                        <div className="mt-1 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500">
                            {vendedor && <span>{vendedor.nome}</span>}
                            <span>·</span>
                            {cliente.dataEnvioAmostra && <span>Envio da amostra: {new Date(cliente.dataEnvioAmostra).toLocaleDateString('pt-BR')}</span>}
                          </div>
                          {cliente.motivoSolicitacaoCancelamentoAmostra && (
                            <div className="mt-2 p-2.5 bg-amber-50 rounded-lg border border-amber-200">
                              <p className="text-[11px] font-semibold text-amber-700 mb-0.5">Motivo do cancelamento (vendedor):</p>
                              <p className="text-xs text-amber-900">{cliente.motivoSolicitacaoCancelamentoAmostra}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3 pt-3 border-t border-gray-100">
                      <button
                        onClick={async () => {
                          if (!onAprovarCancelamentoAmostra) return
                          setLoadingId(cliente.id)
                          try {
                            await onAprovarCancelamentoAmostra(cliente)
                            showToast('success', `Cancelamento da amostra de ${cliente.razaoSocial} aprovado. Cliente voltou para Prospecção.`)
                          } catch {
                            showToast('error', 'Erro ao aprovar cancelamento da amostra.')
                          } finally { setLoadingId(null) }
                        }}
                        disabled={isLoading}
                        className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold rounded-apple transition-colors"
                      >
                        {isLoading ? '⏳ Processando...' : 'Aprovar Cancelamento'}
                      </button>
                      <button
                        onClick={() => { setRecusaCancelAmostra(cliente); setMotivoRecusaCancel('') }}
                        disabled={isLoading}
                        className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-60 text-gray-700 border border-gray-300 text-sm font-semibold rounded-apple transition-colors"
                      >
                        ↩ Recusar Cancelamento
                      </button>
                    </div>
                  </div>
                )
              })}
              {cancelamentosPendentes.map(pedido => {
                const cliente = clienteMap.get(pedido.clienteId)
                const vendedor = vendedorMap.get(pedido.vendedorId)
                const isLoading = loadingCancelId === pedido.id
                return (
                  <div key={pedido.id} className="bg-white rounded-apple shadow-apple-sm border-2 border-red-300 p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-gray-900">{pedido.numero}</span>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-indigo-100 text-indigo-700 rounded-full border border-indigo-200">Pedido</span>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-red-100 text-red-700 rounded-full border border-red-200 animate-pulse">Cancelamento Solicitado</span>
                        </div>
                        <div className="mt-1 space-y-0.5">
                          <p className="text-sm font-medium text-gray-800">{cliente?.razaoSocial || '—'}</p>
                          <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500">
                            {vendedor && <span>{vendedor.nome}</span>}
                            <span>·</span>
                            <span>{new Date(pedido.dataCriacao).toLocaleDateString('pt-BR')}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 ml-4">
                        <p className="text-xl font-bold text-red-500">R$ {pedido.totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                        <p className="text-xs text-gray-400">{pedido.itens.length} produto(s)</p>
                      </div>
                    </div>
                    {(pedido.motivoSolicitacaoCancelamento || pedido.motivoRecusa) && (
                      <div className="mb-3 p-3 bg-red-50 rounded-apple border border-red-200">
                        <p className="text-xs font-semibold text-red-700 mb-0.5">Motivo do cancelamento (vendedor):</p>
                        <p className="text-sm text-red-800">{pedido.motivoSolicitacaoCancelamento || pedido.motivoRecusa}</p>
                      </div>
                    )}
                    <div className="flex gap-3 pt-3 border-t border-gray-100">
                      <button
                        onClick={async () => {
                          setLoadingCancelId(pedido.id)
                          try {
                            await onConfirmarCancelamento?.(pedido)
                            showToast('success', `Pedido ${pedido.numero} cancelado com sucesso.`)
                          } catch {
                            showToast('error', 'Erro ao confirmar cancelamento.')
                          } finally { setLoadingCancelId(null) }
                        }}
                        disabled={isLoading}
                        className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold rounded-apple transition-colors"
                      >
                        {isLoading ? '⏳ Processando...' : 'Confirmar Cancelamento'}
                      </button>
                      <button
                        onClick={() => { setRecusaCancelPedido(pedido); setMotivoRecusaCancel('') }}
                        disabled={isLoading}
                        className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-60 text-gray-700 border border-gray-300 text-sm font-semibold rounded-apple transition-colors"
                      >
                        ↩ Recusar Cancelamento
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Lista pedidos pendentes */}
      {activeTab === 'pendentes' && (
        <>
          {pendentes.length === 0 ? (
            <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-16 text-center">
              <CheckCircleIcon className="h-16 w-16 text-green-300 mx-auto mb-4" />
              <p className="text-lg font-semibold text-gray-700">Nenhum pedido aguardando aprovação</p>
              <p className="text-sm text-gray-400 mt-1">Todos os pedidos foram processados ✅</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">{pendentes.length} pedido(s) aguardando sua aprovação</p>
              {pendentes.map(p => renderPedidoCard(p, true))}
            </div>
          )}
        </>
      )}

      {/* Histórico */}
      {historico && (
        <>
          {historicoList.length === 0 ? (
            <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-16 text-center">
              <ShoppingCartIcon className="h-16 w-16 text-gray-200 mx-auto mb-4" />
              <p className="text-gray-500 font-medium">Nenhum pedido processado ainda</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm text-gray-500">{historicoList.length} pedido(s) processados{limiteHistorico !== 'todos' ? ` (últimos ${limiteHistorico})` : ' (todos)'}</p>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-gray-500">Exibir:</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#E5E5EA]/80 dark:bg-[#242428]">
                    {(['50', '100', 'todos'] as const).map(op => (
                      <button
                        key={op}
                        onClick={() => setLimiteHistorico(op)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${limiteHistorico === op ? 'bg-white dark:bg-[#343438] text-gray-900 dark:text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
                      >
                        {op === 'todos' ? 'Todos' : op}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {historicoList.map(p => renderPedidoCard(p, false))}
            </div>
          )}
        </>
      )}

      {/* Item B.2: modal Cancelar envio (devolver ao vendedor ou cancelar pedido) */}
      {cancelEnvioPedido && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !cancelEnvioLoading && setCancelEnvioPedido(null)}>
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-2xl w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Cancelar envio — {cancelEnvioPedido.numero}</h3>
            <p className="text-xs text-gray-500 mt-1">O pedido sai da contagem de falhas do Omie. Escolha o destino:</p>
            <div className="mt-3 space-y-2">
              <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${cancelEnvioAcao === 'devolver' ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-500/10' : 'border-gray-200 dark:border-white/10'}`}>
                <input type="radio" checked={cancelEnvioAcao === 'devolver'} onChange={() => setCancelEnvioAcao('devolver')} className="mt-0.5" />
                <span>
                  <span className="block text-xs font-semibold text-gray-900 dark:text-white">Devolver ao vendedor para corrigir</span>
                  <span className="block text-[11px] text-gray-500 mt-0.5">O pedido volta como recusado. O vendedor edita e reenvia o MESMO pedido, sem duplicar.</span>
                </span>
              </label>
              <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${cancelEnvioAcao === 'cancelar' ? 'border-red-400 bg-red-50/60 dark:bg-red-500/10' : 'border-gray-200 dark:border-white/10'}`}>
                <input type="radio" checked={cancelEnvioAcao === 'cancelar'} onChange={() => setCancelEnvioAcao('cancelar')} className="mt-0.5" />
                <span>
                  <span className="block text-xs font-semibold text-gray-900 dark:text-white">Cancelar pedido</span>
                  <span className="block text-[11px] text-gray-500 mt-0.5">Status "Cancelado". Não volta para o vendedor, não mexe no card do funil nem gera tarefa.</span>
                </span>
              </label>
            </div>
            <textarea
              value={cancelEnvioMotivo}
              onChange={e => setCancelEnvioMotivo(e.target.value)}
              placeholder="Motivo (obrigatório)"
              rows={2}
              className="mt-3 w-full px-3 py-2 border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] rounded-lg text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/25 resize-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setCancelEnvioPedido(null)}
                disabled={cancelEnvioLoading}
                className="px-3.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors"
              >
                Voltar
              </button>
              <button
                disabled={cancelEnvioLoading || !cancelEnvioMotivo.trim()}
                onClick={async () => {
                  setCancelEnvioLoading(true)
                  try {
                    const { authFetch, BOT_URL } = await import('../../lib/botApi')
                    const res = await authFetch(`${BOT_URL}/api/pedidos/${cancelEnvioPedido.id}/cancelar-envio`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ acao: cancelEnvioAcao, motivo: cancelEnvioMotivo.trim() }),
                    })
                    const json = await res.json()
                    if (!json?.success) throw new Error(json?.error || 'Falha ao cancelar envio')
                    showToast('success', cancelEnvioAcao === 'cancelar'
                      ? `Pedido ${cancelEnvioPedido.numero} cancelado.`
                      : `Pedido ${cancelEnvioPedido.numero} devolvido ao vendedor.`)
                    window.location.reload()
                  } catch (err: any) {
                    showToast('error', err?.message || 'Falha ao cancelar envio.')
                  } finally {
                    setCancelEnvioLoading(false)
                    setCancelEnvioPedido(null)
                  }
                }}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                {cancelEnvioLoading ? 'Processando…' : cancelEnvioAcao === 'cancelar' ? 'Cancelar pedido' : 'Devolver ao vendedor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item 15: Modal de recusa de cancelamento — motivo do gerente obrigatório */}
      {(recusaCancelPedido || recusaCancelAmostra) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => { if (!recusaCancelLoading) { setRecusaCancelPedido(null); setRecusaCancelAmostra(null) } }}>
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-2xl w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              Recusar cancelamento — {recusaCancelPedido ? `pedido ${recusaCancelPedido.numero}` : `amostra de ${recusaCancelAmostra?.razaoSocial}`}
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              {recusaCancelPedido
                ? 'O pedido voltará exatamente à situação anterior à solicitação de cancelamento.'
                : 'A amostra voltará exatamente à situação anterior à solicitação de cancelamento.'}
              {' '}O vendedor verá a recusa e o motivo.
            </p>
            <textarea
              value={motivoRecusaCancel}
              onChange={e => setMotivoRecusaCancel(e.target.value)}
              placeholder="Motivo da recusa (obrigatório)"
              rows={3}
              className="mt-3 w-full px-3 py-2 border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] rounded-lg text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/25 resize-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => { setRecusaCancelPedido(null); setRecusaCancelAmostra(null) }}
                disabled={recusaCancelLoading}
                className="px-3.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors"
              >
                Voltar
              </button>
              <button
                disabled={recusaCancelLoading || !motivoRecusaCancel.trim()}
                onClick={async () => {
                  if (!motivoRecusaCancel.trim()) return
                  setRecusaCancelLoading(true)
                  try {
                    if (recusaCancelPedido) {
                      await onRejeitarCancelamento?.(recusaCancelPedido, motivoRecusaCancel.trim())
                      showToast('success', `Cancelamento do pedido ${recusaCancelPedido.numero} recusado. Pedido restaurado à situação anterior.`)
                    } else if (recusaCancelAmostra) {
                      await onRecusarCancelamentoAmostra?.(recusaCancelAmostra, motivoRecusaCancel.trim())
                      showToast('success', `Cancelamento da amostra de ${recusaCancelAmostra.razaoSocial} recusado. Amostra restaurada à situação anterior.`)
                    }
                    setRecusaCancelPedido(null)
                    setRecusaCancelAmostra(null)
                  } catch {
                    showToast('error', 'Erro ao recusar cancelamento.')
                  } finally {
                    setRecusaCancelLoading(false)
                  }
                }}
                className="px-3.5 py-1.5 bg-gray-700 hover:bg-gray-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                {recusaCancelLoading ? 'Processando…' : 'Confirmar recusa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Painel de parâmetros Omie (pedido integrado) */}
      {paramsPedido && (
        <OmiePedidoParamsEditor
          pedidoId={paramsPedido.id}
          pedidoNumero={paramsPedido.numero}
          onClose={() => setParamsPedido(null)}
          showToast={showToast}
        />
      )}
    </div>
  )
}
