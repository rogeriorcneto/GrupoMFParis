import React from 'react'
import type { Cliente, Produto, ItemPedido, Pedido } from '../types'
import { DEFAULT_PAYMENT_TERM, PAYMENT_TERM_GROUPS } from '../constants/paymentTerms'
import {
  calcularPrecosTabela, fetchSimuladorParams,
  type SimuladorParams, type PrecosCalculados,
} from '../data/simuladorPrecos'
import { formatCNPJ } from '../utils/validators'

const BOT_URL = (import.meta as any).env?.VITE_BOT_URL || ''

export interface NegociacaoDados {
  tipo: 'venda' | 'bonificacao'
  pagamento: string
  frete: 'CIF' | 'FOB' | ''
  freteValorKg?: number
  descarga: 'sim' | 'nao' | ''
  valorDescarga?: number
  itens: ItemPedido[]
  observacoes: string
  desconto: number
  totalValor: number
}

export interface NegociacaoInitial {
  tipo?: 'venda' | 'bonificacao'
  pagamento?: string
  frete?: string
  freteValorKg?: number
  descarga?: 'sim' | 'nao' | ''
  valorDescarga?: number
  itens?: ItemPedido[]
  observacoes?: string
  desconto?: number
}

interface Props {
  mode: 'nova' | 'edicao'
  cliente: Cliente
  produtos: Produto[]
  pedidosCliente: Pedido[]
  initial?: NegociacaoInitial
  propostaNumero?: string
  propostaCriadoEm?: string
  vendedorNome?: string
  saving: boolean
  onSubmit: (dados: NegociacaoDados) => void
  onClose: () => void
  onClickCliente?: (c: Cliente) => void
  showToast?: (tipo: 'success' | 'error', texto: string) => void
  prazosAtivos?: { valor: string; label: string }[]
  /** Etiqueta de situação do cliente (ex.: "Ativo · 17d"), mesma regra dos cards */
  situacaoTag?: string
}

function extrairPesoEmbalagemKg(p?: Produto, nomeFallback?: string): number {
  if (p?.pesoKg && p.pesoKg > 1) return p.pesoKg
  const texto = `${p?.nome || ''} ${nomeFallback || ''}`
  const m = texto.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i)
  if (!m) return 0
  const val = parseFloat(m[1].replace(',', '.'))
  return Number.isFinite(val) && val > 1 ? val : 0
}

function fmtMoeda(v: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function fmtDataNegociacao(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d
  if (isNaN(dt.getTime())) return '—'
  const dd = String(dt.getDate()).padStart(2, '0')
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const aa = String(dt.getFullYear()).slice(-2)
  return `${dd}/${mm}/${aa}`
}

function formatarEndereco(c?: Cliente): string {
  if (!c) return ''
  const partes = [
    c.enderecoRua,
    c.enderecoNumero ? `nº ${c.enderecoNumero}` : '',
    c.enderecoBairro,
    c.enderecoCidade && c.enderecoEstado ? `${c.enderecoCidade}/${c.enderecoEstado}` : (c.enderecoCidade || c.enderecoEstado),
    c.enderecoCep ? `CEP ${c.enderecoCep}` : '',
  ].filter(Boolean)
  return partes.join(', ') || c.endereco || ''
}

export function validadePropostaData(): Date {
  const agora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
  const val = new Date(agora)
  val.setDate(val.getDate() + 3)
  return val
}

export default function NegociacaoModal({
  mode, cliente, produtos, pedidosCliente, initial, propostaNumero, propostaCriadoEm,
  vendedorNome, saving, onSubmit, onClose, onClickCliente, showToast, prazosAtivos, situacaoTag,
}: Props) {
  const [tipo, setTipo] = React.useState<'venda' | 'bonificacao'>(initial?.tipo || 'venda')
  const [pagamento, setPagamento] = React.useState(initial?.pagamento || DEFAULT_PAYMENT_TERM)
  const [freteSel, setFreteSel] = React.useState<string>(() => {
    if (initial?.frete === 'FOB') return 'FOB'
    if (initial?.frete === 'CIF' && initial.freteValorKg) return `CIF:${initial.freteValorKg.toFixed(2)}`
    return ''
  })
  const [descarga, setDescarga] = React.useState<'sim' | 'nao' | ''>(initial?.descarga || '')
  const [valorDescarga, setValorDescarga] = React.useState(initial?.valorDescarga ? String(initial.valorDescarga).replace('.', ',') : '')
  const [itens, setItens] = React.useState<ItemPedido[]>(initial?.itens ? initial.itens.map(i => ({ ...i })) : [])
  const [obs, setObs] = React.useState(initial?.observacoes || '')
  const [descontoTxt, setDescontoTxt] = React.useState(initial?.desconto ? fmtMoeda(initial.desconto) : '')
  const [busca, setBusca] = React.useState('')
  const [erros, setErros] = React.useState<Record<string, string>>({})
  const [simParams, setSimParams] = React.useState<SimuladorParams | null>(null)
  const [histAberto, setHistAberto] = React.useState(false)
  const qtdRefs = React.useRef<Record<number, HTMLInputElement | null>>({})

  React.useEffect(() => {
    fetchSimuladorParams(BOT_URL).then(setSimParams).catch(() => {})
  }, [])

  const freteKey: string = React.useMemo(() => {
    if (freteSel === 'FOB') return 'FOB'
    if (freteSel.startsWith('CIF:')) return freteSel.slice(4)
    return ''
  }, [freteSel])

  const freteTipo: 'CIF' | 'FOB' | '' = freteSel === 'FOB' ? 'FOB' : freteSel.startsWith('CIF:') ? 'CIF' : ''
  const freteValorKg = freteSel.startsWith('CIF:') ? parseFloat(freteSel.slice(4)) : undefined

  const pagamentoEfetivo = tipo === 'bonificacao' ? 'À vista' : pagamento

  const precosRef = React.useMemo(() => {
    const mapa: Record<number, PrecosCalculados | null> = {}
    itens.forEach(i => {
      if (!freteKey) { mapa[i.produtoId] = null; return }
      mapa[i.produtoId] = calcularPrecosTabela(i.nomeProduto, pagamentoEfetivo, freteKey, simParams || undefined)
    })
    return mapa
  }, [itens, pagamentoEfetivo, freteKey, simParams])

  const subtotal = itens.reduce((s, i) => s + i.preco * i.quantidade, 0)
  const totalKg = itens.reduce((s, i) => s + (Number(i.quantidade) || 0), 0)
  const desconto = React.useMemo(() => {
    const n = parseFloat(descontoTxt.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(n) ? n : 0
  }, [descontoTxt])
  const total = Math.max(0, subtotal - desconto)

  const cifOpcoes = React.useMemo(() => {
    const lista = simParams?.fretes || []
    return lista.filter(f => f.key !== 'FOB')
  }, [simParams])

  const avisos = React.useMemo(() => {
    const lista: { tipo: 'amber' | 'red'; texto: string }[] = []
    itens.forEach(i => {
      const prod = produtos.find(p => p.id === i.produtoId)
      const emb = extrairPesoEmbalagemKg(prod, i.nomeProduto)
      if (emb > 0 && i.quantidade > 0) {
        const sacos = i.quantidade / emb
        if (Math.abs(sacos - Math.round(sacos)) > 0.001) {
          lista.push({
            tipo: 'amber',
            texto: `${i.sku || i.nomeProduto}: ${i.quantidade} kg não fecha sacos de ${emb} kg (${sacos.toFixed(1).replace('.', ',')} sacos).`,
          })
        }
      }
      const ref = precosRef[i.produtoId]
      if (ref && i.preco > 0 && i.preco < ref.precoB) {
        lista.push({ tipo: 'red', texto: `${i.sku || i.nomeProduto}: preço negociado abaixo da Tabela B.` })
      }
    })
    return lista
  }, [itens, produtos, precosRef])

  const produtosFiltrados = React.useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (q.length < 2) return []
    return produtos
      .filter(p => p.ativo && (p.nome.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q)))
      .slice(0, 12)
  }, [busca, produtos])

  const refPara = (nomeProduto: string): PrecosCalculados | null => {
    if (!freteKey) return null
    return calcularPrecosTabela(nomeProduto, pagamentoEfetivo, freteKey, simParams || undefined)
  }

  const adicionarProduto = (prod: Produto) => {
    if (itens.some(i => i.produtoId === prod.id)) {
      qtdRefs.current[prod.id]?.focus()
      setBusca('')
      return
    }
    const ref = refPara(prod.nome)
    const precoInicial = tipo === 'bonificacao' ? 1 : (ref ? Math.round(ref.precoA * 100) / 100 : prod.preco)
    const novo: ItemPedido = {
      produtoId: prod.id, nomeProduto: prod.nome, sku: prod.sku || '',
      unidade: prod.unidade, preco: precoInicial, quantidade: 0,
    }
    setItens(prev => [...prev, novo])
    setBusca('')
    setTimeout(() => qtdRefs.current[prod.id]?.focus(), 60)
  }

  const setQtd = (produtoId: number, qtd: number) => {
    setItens(prev => prev.map(i => i.produtoId === produtoId ? { ...i, quantidade: Math.max(0, qtd) } : i))
  }
  const setPreco = (produtoId: number, preco: number) => {
    setItens(prev => prev.map(i => i.produtoId === produtoId ? { ...i, preco: Math.max(0, preco) } : i))
  }
  const removerItem = (produtoId: number) => {
    setItens(prev => prev.filter(i => i.produtoId !== produtoId))
  }

  const replicarPedido = (ped: Pedido) => {
    const aplicar = () => {
      const copiados: ItemPedido[] = []
      const ignorados: string[] = []
      ped.itens.forEach(i => {
        const prod = produtos.find(p => p.id === i.produtoId)
        if (!prod || !prod.ativo) { ignorados.push(i.nomeProduto); return }
        copiados.push({ ...i })
      })
      setItens(copiados)
      if (ignorados.length > 0) {
        showToast?.('error', `${ignorados.join(', ')} não está mais ativo e não foi copiado.`)
      } else {
        showToast?.('success', `Itens do pedido ${ped.numero} copiados.`)
      }
    }
    if (itens.length > 0) {
      if (window.confirm(`Substituir os itens atuais pelos do pedido ${ped.numero}?`)) aplicar()
    } else aplicar()
  }

  const handleClose = () => {
    if (mode === 'nova' && itens.length > 0) {
      if (!window.confirm('Sair sem gerar a proposta? Os itens digitados serão perdidos.')) return
    } else if (mode === 'edicao') {
      if (!window.confirm('Sair sem salvar as alterações?')) return
    }
    onClose()
  }

  const validar = (): boolean => {
    const e: Record<string, string> = {}
    if (!freteTipo) e.frete = 'Escolha o frete.'
    if (!descarga) e.descarga = 'Informe a descarga.'
    if (itens.length === 0) e.itens = 'Adicione pelo menos um produto.'
    itens.forEach(i => {
      if (!i.quantidade || i.quantidade <= 0) e[`qtd_${i.produtoId}`] = 'Informe a quantidade.'
      if (!i.preco || i.preco <= 0) e[`preco_${i.produtoId}`] = 'Informe o preço.'
    })
    if (desconto > subtotal) e.desconto = 'O desconto não pode ser maior que o subtotal.'
    setErros(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = () => {
    if (saving) return
    if (!validar()) return
    const vd = valorDescarga ? parseFloat(valorDescarga.replace(',', '.')) : undefined
    onSubmit({
      tipo, pagamento: pagamentoEfetivo, frete: freteTipo, freteValorKg,
      descarga, valorDescarga: Number.isFinite(vd) ? vd : undefined,
      itens: itens.map(i => ({ ...i })), observacoes: obs.trim(),
      desconto, totalValor: total,
    })
  }

  const ultimosPedidos = React.useMemo(() => {
    return [...pedidosCliente]
      .sort((a, b) => new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime())
      .slice(0, 3)
  }, [pedidosCliente])

  const ultimaCompra = ultimosPedidos[0]?.dataCriacao

  const cicloNum = cliente.cicloNumero || cliente.cicloRecompra
  const inputCls = (err?: boolean) =>
    `w-full px-2.5 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1B2559]/30 ${err ? 'border-[#C9473F]' : 'border-[#D5D8E1]'}`

  const historicoBloco = (
    <div>
      <h3 className="text-[14px] font-bold text-[#1B2559] mb-2">Histórico de pedidos</h3>
      {ultimosPedidos.length === 0 && <p className="text-[13px] text-[#5F6475]">Nenhum pedido anterior.</p>}
      <div className="space-y-2">
        {ultimosPedidos.map(ped => {
          const kg = ped.itens.reduce((s, i) => s + (Number(i.quantidade) || 0), 0)
          const resumo = ped.itens.length === 1
            ? `${kg} kg · ${ped.itens[0].nomeProduto}`
            : `${kg} kg · ${ped.itens.length} itens`
          return (
            <div key={ped.id} className="bg-white border border-[#E3E5EC] rounded-[10px] p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#1F2333]">{ped.numero}</span>
                <span className="text-[13px] font-semibold text-[#1F2333]">R$ {fmtMoeda(ped.totalValor)}</span>
              </div>
              <p className="text-[12px] text-[#5F6475] mt-0.5">
                {fmtDataNegociacao(ped.dataCriacao)}{cliente.cicloNumero ? ` · Ciclo ${cliente.cicloNumero}` : ''}{ped.omieStatus ? ` · Omie: ${ped.omieStatus}` : ''}
              </p>
              <p className="text-[12px] text-[#5F6475] truncate" title={resumo}>{resumo}</p>
              <button type="button" onClick={() => replicarPedido(ped)}
                className="mt-1.5 px-2.5 py-1.5 text-[12px] font-medium border border-[#D5D8E1] rounded-lg text-[#1B2559] hover:bg-[#F3F4FB] transition-colors min-h-[32px]">
                Replicar este pedido
              </button>
            </div>
          )
        })}
      </div>
      {onClickCliente && (
        <button type="button" onClick={() => onClickCliente(cliente)}
          className="mt-2.5 text-[13px] text-[#1B2559] hover:underline font-medium">
          Ver todos os pedidos
        </button>
      )}
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-3">
      <div className="bg-white md:rounded-2xl shadow-2xl w-full max-w-[1320px] h-full md:h-auto md:max-h-[92vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Cabeçalho fixo */}
        <div className="px-5 md:px-7 pt-4 pb-3 border-b border-[#E3E5EC] flex items-start justify-between gap-3 flex-shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[22px] font-bold text-[#1B2559]">{mode === 'edicao' ? 'Editar Proposta' : 'Nova Negociação'}</h2>
              {mode === 'edicao' && propostaNumero && (
                <span className="px-2 py-0.5 text-[12px] bg-[#F2F4F7] text-[#344054] rounded-full">
                  {propostaNumero}{propostaCriadoEm ? ` · criada em ${fmtDataNegociacao(propostaCriadoEm)}` : ''}
                </span>
              )}
              {cicloNum ? (
                <span className="px-2 py-0.5 text-[12px] bg-[#EEF0FB] text-[#3B3F8C] rounded-full">Ciclo {cicloNum}</span>
              ) : null}
              {situacaoTag && (
                <span className="px-2 py-0.5 text-[12px] bg-[#EEF0FB] text-[#3B3F8C] rounded-full">{situacaoTag}</span>
              )}
            </div>
            <p className="text-[15px] font-semibold text-[#1F2333] mt-1 truncate">
              <button type="button" onClick={() => onClickCliente?.(cliente)} className="hover:underline text-left">
                {cliente.razaoSocial || cliente.nomeFantasia}
              </button>
              {cliente.cnpj && <span className="font-normal text-[#5F6475]"> · CNPJ {formatCNPJ(cliente.cnpj)}</span>}
            </p>
            <p className="text-[13px] text-[#5F6475] truncate">
              {[formatarEndereco(cliente), cliente.segmento, vendedorNome].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex items-start gap-4 flex-shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-[12px] text-[#5F6475]">Última compra</p>
              <p className="text-[14px] text-[#1F2333]">{ultimaCompra ? fmtDataNegociacao(ultimaCompra) : '—'}</p>
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-[12px] text-[#5F6475]">Limite de crédito</p>
              <p className="text-[14px] text-[#1F2333]">X</p>
            </div>
            <button type="button" onClick={handleClose} aria-label="Fechar janela"
              className="w-9 h-9 flex items-center justify-center text-[#5F6475] hover:text-[#1F2333] hover:bg-[#F2F4F7] rounded-lg transition-colors text-xl leading-none">×</button>
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
          {/* Coluna principal */}
          <div className="flex-1 overflow-y-auto px-5 md:px-7 py-5 space-y-[18px]">
            {/* Condições do pedido */}
            <div className="bg-[#F3F4FB] border border-[#DADDF2] rounded-xl px-3.5 py-3">
              <p className="text-[12px] font-bold text-[#1B2559] mb-2">Condições do pedido</p>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[12px] text-[#5F6475] mb-1">Tipo de pedido</label>
                  <select aria-label="Tipo de pedido" value={tipo}
                    onChange={e => {
                      const nt = e.target.value as 'venda' | 'bonificacao'
                      setTipo(nt)
                      if (nt === 'bonificacao') {
                        setPagamento('À vista')
                        setItens(prev => prev.map(it => ({ ...it, preco: 1 })))
                      }
                    }}
                    className={inputCls()}>
                    <option value="venda">Venda</option>
                    <option value="bonificacao">Bonificação</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#5F6475] mb-1">Forma de pagamento</label>
                  <select aria-label="Forma de pagamento" value={pagamento} onChange={e => setPagamento(e.target.value)}
                    disabled={tipo === 'bonificacao'}
                    className={inputCls() + (tipo === 'bonificacao' ? ' opacity-60' : '')}>
                    {prazosAtivos && prazosAtivos.length > 0 ? (
                      <>
                        {pagamento && !prazosAtivos.some(p => p.valor === pagamento) && (
                          <option value={pagamento}>{pagamento} (desativado)</option>
                        )}
                        {prazosAtivos.map(o => <option key={o.valor} value={o.valor}>{o.label}</option>)}
                      </>
                    ) : (
                      PAYMENT_TERM_GROUPS.map(g => (
                        <optgroup key={g.label} label={g.label}>
                          {g.options.map(o => <option key={o} value={o}>{o}</option>)}
                        </optgroup>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#5F6475] mb-1">Frete</label>
                  <select aria-label="Frete" value={freteSel} onChange={e => setFreteSel(e.target.value)}
                    className={inputCls(!!erros.frete)}>
                    <option value="">— Selecionar —</option>
                    <option value="FOB">FOB (Retirada)</option>
                    {cifOpcoes.map(f => (
                      <option key={f.key} value={`CIF:${f.valor.toFixed(2)}`}>CIF (Entrega) · R$ {fmtMoeda(f.valor)}/kg</option>
                    ))}
                  </select>
                  {erros.frete && <p className="text-[11px] text-[#9B2C25] mt-0.5">{erros.frete}</p>}
                </div>
                <div>
                  <label className="block text-[12px] text-[#5F6475] mb-1">Descarga</label>
                  <select aria-label="Descarga" value={descarga} onChange={e => setDescarga(e.target.value as 'sim' | 'nao')}
                    className={inputCls(!!erros.descarga)}>
                    <option value="">— Selecionar —</option>
                    <option value="sim">Tem descarga própria</option>
                    <option value="nao">Não tem descarga (necessário chapa)</option>
                  </select>
                  {erros.descarga && <p className="text-[11px] text-[#9B2C25] mt-0.5">{erros.descarga}</p>}
                </div>
                <div className="col-span-2 md:col-span-1">
                  <label className="block text-[12px] text-[#5F6475] mb-1">Valor da descarga (R$, se cobrar)</label>
                  <input type="text" inputMode="decimal" placeholder="0,00" value={valorDescarga}
                    onChange={e => setValorDescarga(e.target.value.replace(/[^\d,]/g, ''))}
                    className={inputCls()} />
                </div>
              </div>
            </div>

            {/* Itens */}
            <div>
              {/* Cabeçalho desktop */}
              <div className="hidden md:grid grid-cols-[90px_1fr_90px_70px_150px_100px_100px_28px] gap-2 pb-1.5 border-b border-[#EEF0F4] text-[12px] text-[#5F6475] font-medium">
                <span>SKU</span><span>Produto</span>
                <span className="text-center">Qtd (kg)</span><span className="text-center">Sacos</span>
                <span className="text-center">Preço ref. A / B</span><span className="text-center">Preço (kg)</span>
                <span className="text-center">Total</span><span />
              </div>
              {itens.length === 0 && (
                <p className="py-4 text-sm text-[#5F6475]">Nenhum item adicionado. Busque um produto abaixo.</p>
              )}
              {itens.map(i => {
                const prod = produtos.find(p => p.id === i.produtoId)
                const emb = extrairPesoEmbalagemKg(prod, i.nomeProduto)
                const sacos = emb > 0 && i.quantidade > 0 ? i.quantidade / emb : null
                const sacosInteiro = sacos !== null && Math.abs(sacos - Math.round(sacos)) <= 0.001
                const ref = precosRef[i.produtoId]
                const abaixoB = !!(ref && i.preco > 0 && i.preco < ref.precoB)
                const qtdErr = erros[`qtd_${i.produtoId}`]
                const precoErr = erros[`preco_${i.produtoId}`]
                const comA = ref ? Math.round(ref.comA * 1000) / 10 : null
                const comB = ref ? Math.round(ref.comB * 1000) / 10 : null
                const tooltipRef = ref ? `Tabela A · comissão ${comA}% | Tabela B · comissão ${comB}%` : undefined
                return (
                  <div key={i.produtoId}
                    className="border-b border-[#EEF0F4] py-2 md:py-0 md:grid md:grid-cols-[90px_1fr_90px_70px_150px_100px_100px_28px] md:gap-2 md:items-center md:min-h-[52px] flex flex-col gap-2">
                    <div className="flex items-center gap-2 md:contents">
                      <span className="font-mono text-[13px] text-[#4F46E5] md:truncate">{i.sku || '—'}</span>
                      <span className="text-[13px] text-[#1F2333] truncate flex-1 md:flex-none" title={i.nomeProduto}>{i.nomeProduto}</span>
                      <button type="button" onClick={() => removerItem(i.produtoId)} aria-label="Remover item"
                        className="md:hidden ml-auto text-[#5F6475] hover:text-[#9B2C25] w-7 h-7 flex items-center justify-center text-lg leading-none">×</button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 md:contents">
                      <div className="flex flex-col items-center">
                        <span className="md:hidden text-[10px] text-[#5F6475]">Qtd (kg)</span>
                        <input
                          ref={el => { qtdRefs.current[i.produtoId] = el }}
                          type="number" min={0} step="any" value={i.quantidade || ''}
                          onChange={e => setQtd(i.produtoId, parseFloat(e.target.value) || 0)}
                          className={`w-[70px] md:w-full px-1.5 py-1.5 text-center text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B2559]/30 ${
                            qtdErr ? 'border-[#C9473F]' : sacos !== null && !sacosInteiro ? 'border-[#E0A93B]' : 'border-[#D5D8E1]'}`}
                          title={qtdErr || ''}
                        />
                      </div>
                      <div className="hidden md:flex flex-col items-center justify-center">
                        <span className={`text-[13px] ${sacos !== null && !sacosInteiro ? 'text-[#8A5A0B] font-medium' : 'text-[#5F6475]'}`}>
                          {sacos === null ? '—' : sacosInteiro ? String(Math.round(sacos)) : sacos.toFixed(1).replace('.', ',')}
                        </span>
                      </div>
                      <div className="hidden md:flex flex-col items-center justify-center" title={tooltipRef}>
                        <span className="text-[13px] text-[#5F6475]">
                          {ref ? `${fmtMoeda(ref.precoA)} / ${fmtMoeda(ref.precoB)}` : '—'}
                        </span>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="md:hidden text-[10px] text-[#5F6475]">Preço (kg)</span>
                        <input
                          type="number" min={0} step="0.01" value={i.preco || ''}
                          onChange={e => setPreco(i.produtoId, parseFloat(e.target.value) || 0)}
                          className={`w-[80px] md:w-full px-1.5 py-1.5 text-center text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B2559]/30 ${
                            precoErr || abaixoB ? 'border-[#C9473F]' : 'border-[#D5D8E1]'}`}
                          title={precoErr || (abaixoB ? 'Preço abaixo da Tabela B' : '')}
                        />
                        {ref && <span className="md:hidden text-[10px] text-[#5F6475] mt-0.5">ref {fmtMoeda(ref.precoA)} / {fmtMoeda(ref.precoB)}</span>}
                      </div>
                      <div className="flex flex-col items-center justify-center">
                        <span className="md:hidden text-[10px] text-[#5F6475]">Total</span>
                        <span className="text-[13px] font-semibold text-[#1F2333]">{fmtMoeda(i.preco * i.quantidade)}</span>
                      </div>
                    </div>
                    <button type="button" onClick={() => removerItem(i.produtoId)} aria-label="Remover item"
                      className="hidden md:flex text-[#5F6475] hover:text-[#9B2C25] w-7 h-7 items-center justify-center text-lg leading-none">×</button>
                  </div>
                )
              })}
              {erros.itens && <p className="text-[12px] text-[#9B2C25] mt-1">{erros.itens}</p>}
            </div>

            {/* Busca de produto */}
            <div className="relative">
              <input
                type="text" value={busca} onChange={e => setBusca(e.target.value)}
                placeholder="Buscar por SKU ou nome do produto e adicionar"
                className="w-full h-10 pl-9 pr-3 border border-[#D5D8E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2559]/30 bg-white"
              />
              <svg className="absolute left-3 top-3 h-4 w-4 text-[#5F6475]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {produtosFiltrados.length > 0 && (
                <div className="absolute z-20 left-0 right-0 bg-white border border-[#E3E5EC] rounded-lg shadow-lg mt-1 max-h-56 overflow-y-auto">
                  {produtosFiltrados.map(pr => {
                    const ref = refPara(pr.nome)
                    return (
                      <button key={pr.id} type="button" onClick={() => adicionarProduto(pr)}
                        className="w-full text-left px-3 py-2.5 hover:bg-[#F3F4FB] flex items-center gap-3 border-b border-[#EEF0F4] last:border-0 min-h-[44px]">
                        <span className="font-mono text-[12px] text-[#4F46E5] w-20 flex-shrink-0">{pr.sku || '—'}</span>
                        <span className="text-[13px] text-[#1F2333] flex-1 truncate">{pr.nome}</span>
                        <span className="text-[12px] text-[#5F6475] flex-shrink-0">
                          {ref ? `${fmtMoeda(ref.precoA)} / ${fmtMoeda(ref.precoB)}` : ''}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Avisos */}
            {avisos.length > 0 && (
              <div className="space-y-1.5">
                {avisos.map((a, idx) => (
                  <div key={idx} className={`text-[12px] rounded-lg px-3 py-2 ${
                    a.tipo === 'amber' ? 'bg-[#FDF4E3] text-[#7A4E08]' : 'bg-[#FCEBEA] text-[#9B2C25]'}`}>
                    {a.texto}
                  </div>
                ))}
              </div>
            )}

            {/* Observações + Totais */}
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-[12px] text-[#5F6475] mb-1">Observações</label>
                <textarea value={obs} onChange={e => setObs(e.target.value)} rows={2}
                  placeholder="Informações para entrega e financeiro"
                  className="w-full px-2.5 py-2 border border-[#D5D8E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2559]/30 resize-none min-h-[56px]" />
              </div>
              <div className="md:w-[300px] flex-shrink-0 bg-[#F8F9FB] border border-[#E3E5EC] rounded-[10px] px-3 py-2 text-[13px] space-y-1.5">
                <div className="flex justify-between text-[#5F6475]">
                  <span>Subtotal · {totalKg} kg · {itens.length} {itens.length === 1 ? 'item' : 'itens'}</span>
                  <span className="text-[#1F2333]">{fmtMoeda(subtotal)}</span>
                </div>
                <div className="flex justify-between items-center text-[#5F6475]">
                  <span>Desconto no pedido</span>
                  <span className="flex items-center gap-1">
                    <span className="text-[#9B2C25]">- R$</span>
                    <input type="text" inputMode="decimal" value={descontoTxt}
                      onChange={e => setDescontoTxt(e.target.value.replace(/[^\d.,]/g, ''))}
                      className={`w-[90px] h-[26px] px-1.5 text-right text-[13px] border rounded focus:outline-none focus:ring-1 focus:ring-[#1B2559]/30 ${erros.desconto ? 'border-[#C9473F]' : 'border-[#D5D8E1]'}`} />
                  </span>
                </div>
                {erros.desconto && <p className="text-[11px] text-[#9B2C25]">{erros.desconto}</p>}
                <div className="border-t border-[#E3E5EC] pt-1.5 flex justify-between">
                  <span className="font-semibold text-[#1F2333]">Total</span>
                  <span className="text-[15px] font-bold text-[#1B2559]">R$ {fmtMoeda(total)}</span>
                </div>
                <div className="flex justify-between text-[#5F6475]">
                  <span>Comissão estimada</span>
                  <span>X</span>
                </div>
              </div>
            </div>

            {/* Histórico recolhido no mobile */}
            <div className="lg:hidden">
              <button type="button" onClick={() => setHistAberto(v => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 border border-[#E3E5EC] rounded-lg text-[14px] font-semibold text-[#1B2559] min-h-[44px]">
                <span>Histórico de pedidos ({ultimosPedidos.length})</span>
                <span className="text-[#5F6475]">{histAberto ? '−' : '+'}</span>
              </button>
              {histAberto && <div className="mt-2">{historicoBloco}</div>}
            </div>
          </div>

          {/* Coluna do histórico (desktop) */}
          <div className="hidden lg:block w-[320px] flex-shrink-0 bg-[#FAFBFC] border-l border-[#E3E5EC] overflow-y-auto px-4 py-5">
            {historicoBloco}
          </div>
        </div>

        {/* Rodapé fixo */}
        <div className="px-5 md:px-7 py-3 border-t border-[#E3E5EC] flex items-center justify-between gap-3 flex-shrink-0">
          <p className="text-[12px] text-[#5F6475]">
            Proposta válida até {fmtDataNegociacao(validadePropostaData())} {mode === 'edicao' ? '(3 dias a partir desta edição)' : '(3 dias)'}
          </p>
          <div className="flex gap-2.5">
            <button type="button" onClick={handleClose}
              className="px-4 h-[42px] border border-[#D5D8E1] rounded-lg text-sm font-medium text-[#1F2333] hover:bg-[#F2F4F7] transition-colors">
              Cancelar
            </button>
            <button type="button" onClick={handleSubmit} disabled={saving}
              className="px-5 h-[42px] bg-[#1B2559] text-white rounded-lg text-sm font-semibold hover:bg-[#141c46] transition-colors disabled:opacity-60 min-w-[150px]">
              {saving ? (mode === 'edicao' ? 'Salvando...' : 'Gerando...') : (mode === 'edicao' ? 'Salvar edição' : 'Gerar proposta')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
