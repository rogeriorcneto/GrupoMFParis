import React from 'react'
import { XMarkIcon, MagnifyingGlassIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline'
import type { Pedido, Cliente, Vendedor, Tarefa } from '../../types'
import { useParametrosListas } from '../../lib/parametrosListas'
import { gerarPropostaPDF } from '../../utils/pdfGenerator'
import { getOmiePedidoDisplay } from '../../utils/omieStatus'
import { formatCNPJ } from '../../utils/validators'

// Itens D.12-21 (lote 30/11): aba Pedidos — espelho somente-leitura dos pedidos de venda
// enviados ao Omie com sucesso. Nada é criado, editado ou reenviado por aqui.

const dig = (s?: string) => (s || '').replace(/\D/g, '')

/** Item D.16 / item 6: rótulo e cor do status Omie — fonte única em utils/omieStatus */
function statusOmie(p: Pedido): { label: string; cls: string } {
  const display = getOmiePedidoDisplay(p)
  return { label: display.label, cls: display.classes }
}

const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']

function chaveMes(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
function labelMes(chave: string): string {
  const [a, m] = chave.split('-').map(Number)
  return `${MESES[m - 1].charAt(0).toUpperCase()}${MESES[m - 1].slice(1)} ${a}`
}

export default function PedidosListaView({ pedidos, clientes, vendedores, tarefas, loggedUser, onVerNoFunil }: {
  pedidos: Pedido[]
  clientes: Cliente[]
  vendedores: Vendedor[]
  tarefas: Tarefa[]
  loggedUser: Vendedor
  onVerNoFunil?: (cliente: Cliente) => void
}) {
  const isGerente = loggedUser.cargo === 'gerente'
  const { parametros } = useParametrosListas()
  const periodoDias = parametros.periodoAbaPedidosDias ?? 90

  const [mesAtivo, setMesAtivo] = React.useState<string | null>(null)
  const [busca, setBusca] = React.useState('')
  const [ordemAtualizacao, setOrdemAtualizacao] = React.useState(false)
  const [filtroStatus, setFiltroStatus] = React.useState('')
  const [filtroVendedor, setFiltroVendedor] = React.useState('')
  const [espelho, setEspelho] = React.useState<Pedido | null>(null)

  const clientesPorId = React.useMemo(() => {
    const m = new Map<number, Cliente>()
    clientes.forEach(c => m.set(c.id, c))
    return m
  }, [clientes])

  // Item D.13: só pedidos de venda enviados ao Omie com sucesso (com número Omie).
  // Fora: falhas de envio, cancelados, amostras e bonificações.
  const pedidosBase = React.useMemo(() => {
    const limite = new Date()
    limite.setDate(limite.getDate() - periodoDias)
    limite.setHours(0, 0, 0, 0)
    return pedidos.filter(p => {
      if ((p.tipo || 'venda') !== 'venda') return false
      if (p.status === 'cancelado') return false
      if (!p.omieNumero) return false // não enviado com sucesso / falhou
      const d = new Date(p.dataCriacao)
      if (d < limite) return false // Item D.14: só o período configurado
      // Item D.19: vendedor vê só os próprios pedidos
      if (!isGerente && p.vendedorId !== loggedUser.id) return false
      return true
    })
  }, [pedidos, periodoDias, isGerente, loggedUser.id])

  // Item D.14: abas por mês dentro do período, do mais recente ao mais antigo
  const meses = React.useMemo(() => {
    const set = new Set<string>()
    pedidosBase.forEach(p => set.add(chaveMes(new Date(p.dataCriacao))))
    return [...set].sort().reverse()
  }, [pedidosBase])

  const mesCorrente = chaveMes(new Date())
  const mesSel = mesAtivo && meses.includes(mesAtivo) ? mesAtivo : (meses.includes(mesCorrente) ? mesCorrente : meses[0])

  // Item D.17: tarefas em aberto por cliente (notas/avisos da Linha do tempo não são tarefas)
  const tarefasPorCliente = React.useMemo(() => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
    const map = new Map<number, { abertas: number; atrasadas: number }>()
    for (const t of tarefas) {
      if (t.status !== 'pendente') continue
      if (!t.clienteId) continue
      const cur = map.get(t.clienteId) || { abertas: 0, atrasadas: 0 }
      cur.abertas++
      if (t.data) {
        const dt = new Date(t.data)
        if (dt < hoje) cur.atrasadas++
      }
      map.set(t.clienteId, cur)
    }
    return map
  }, [tarefas])

  // Item D.20: busca + filtros, combinados
  const pedidosFiltrados = React.useMemo(() => {
    const b = busca.trim().toLowerCase()
    const bDig = dig(busca)
    return pedidosBase.filter(p => {
      if (mesSel && chaveMes(new Date(p.dataCriacao)) !== mesSel) return false
      if (filtroVendedor && String(p.vendedorId) !== filtroVendedor) return false
      if (filtroStatus && statusOmie(p).label !== filtroStatus) return false
      if (b) {
        const cli = clientesPorId.get(p.clienteId)
        const nome = (cli?.nomeFantasia || cli?.razaoSocial || '').toLowerCase()
        const doc = dig(cli?.cnpj || cli?.cpf || '')
        const numOmie = dig(p.omieNumero)
        const nf = dig(p.omieNotaFiscal)
        const numCrm = p.numero.toLowerCase()
        const hit =
          nome.includes(b) ||
          (bDig.length >= 4 && doc.includes(bDig)) ||
          (bDig.length >= 2 && numOmie.includes(bDig)) ||
          (bDig.length >= 2 && nf.includes(bDig)) ||
          numCrm.includes(b)
        if (!hit) return false
      }
      return true
    }).sort((a, b2) => ordemAtualizacao
      ? new Date(b2.dataUltimaMudancaStatus || 0).getTime() - new Date(a.dataUltimaMudancaStatus || 0).getTime()
      : new Date(b2.dataCriacao).getTime() - new Date(a.dataCriacao).getTime())
  }, [pedidosBase, mesSel, filtroVendedor, filtroStatus, busca, clientesPorId, ordemAtualizacao])

  const statusDisponiveis = React.useMemo(() => {
    const s = new Set<string>()
    pedidosBase.forEach(p => s.add(statusOmie(p).label))
    return ['Análise Financeira', 'Faturar', 'Separado no Estoque', 'Faturado', 'Coletado', 'Entregue'].filter(x => s.has(x))
  }, [pedidosBase])

  const vendedoresComPedidos = React.useMemo(() => {
    const ids = new Set(pedidosBase.map(p => p.vendedorId))
    return vendedores.filter(v => ids.has(v.id))
  }, [vendedores, pedidosBase])

  const fmtKg = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  const fmtRS = (n: number) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const baixarPdf = async (p: Pedido) => {
    const cli = clientesPorId.get(p.clienteId)
    if (!cli) return
    const vend = vendedores.find(v => v.id === p.vendedorId)
    await gerarPropostaPDF(
      cli,
      p.itens.map(i => ({ produtoId: i.produtoId, nomeProduto: i.nomeProduto, quantidade: i.quantidade, preco: i.preco, unidade: 'kg' })),
      p.observacoes || '',
      vend?.nome || '',
      p.numero,
      { formaPagamento: p.formaPagamento, tipoFrete: p.tipoFrete }
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Pedidos</h1>
        <p className="text-sm text-gray-500">Pedidos de venda enviados ao Omie nos últimos {periodoDias} dias — consulta rápida, sem edição.</p>
      </div>

      {/* Item D.14: abas por mês — cada uma carrega só quando clicada */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
        {meses.map(m => (
          <button key={m} onClick={() => setMesAtivo(m)}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px ${m === mesSel ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {labelMes(m)}
          </button>
        ))}
        {meses.length === 0 && <p className="text-sm text-gray-400 py-2">Nenhum pedido no período.</p>}
      </div>

      {/* Item D.20: busca e filtros */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={busca} onChange={e => setBusca(e.target.value)}
            placeholder="Buscar por cliente, CNPJ, nº do pedido ou NF"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-apple bg-white dark:bg-[#1C1C1E]" />
        </div>
        <select value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-apple bg-white dark:bg-[#1C1C1E]">
          <option value="">Todos os status</option>
          {statusDisponiveis.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {isGerente && (
          <select value={filtroVendedor} onChange={e => setFiltroVendedor(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-apple bg-white dark:bg-[#1C1C1E]">
            <option value="">Todos os vendedores</option>
            {vendedoresComPedidos.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        )}
      </div>

      {/* Item D.16: colunas */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-apple border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-apple-sm">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b border-gray-100 dark:border-gray-800">
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-3 py-3 font-medium">CNPJ</th>
              <th className="px-3 py-3 font-medium">Pedido (Omie)</th>
              <th className="px-3 py-3 font-medium">NF</th>
              <th className="px-3 py-3 font-medium">Status Omie</th>
              <th className="px-3 py-3 font-medium whitespace-nowrap cursor-pointer select-none" onClick={() => setOrdemAtualizacao(v => !v)} title="Clique para ordenar pela última movimentação">Última atualização {ordemAtualizacao ? '↓' : ''}</th>
              <th className="px-3 py-3 font-medium text-right">Peso (kg)</th>
            </tr>
          </thead>
          <tbody>
            {pedidosFiltrados.map(p => {
              const cli = clientesPorId.get(p.clienteId)
              const nomeCli = cli?.nomeFantasia || cli?.razaoSocial || '—'
              const st = statusOmie(p)
              const kg = p.itens.reduce((s, i) => s + i.quantidade, 0)
              const tar = tarefasPorCliente.get(p.clienteId)
              return (
                <tr key={p.id} className="border-b border-gray-50 dark:border-gray-800/60 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      {/* Item D.18: nome abre o card do cliente no Funil */}
                      <button onClick={() => cli && onVerNoFunil?.(cli)} className="text-blue-700 dark:text-blue-400 hover:underline font-medium text-left">{nomeCli}</button>
                      {/* Item D.17: alerta de tarefa em aberto */}
                      {tar && (
                        <span title={`${tar.abertas} tarefa(s) aberta(s), ${tar.atrasadas} atrasada(s)`}
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold text-white cursor-help ${tar.atrasadas > 0 ? 'bg-red-500' : 'bg-yellow-500'}`}>!</span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300 whitespace-nowrap">{(cli?.cnpj ? formatCNPJ(cli.cnpj) : '') || cli?.cpf || '—'}</td>
                  <td className="px-3 py-2.5">
                    {/* Item D.18: número abre o espelho na própria tela, sem baixar arquivo */}
                    <button onClick={() => setEspelho(p)} className="text-blue-700 dark:text-blue-400 hover:underline font-mono text-xs">{p.omieNumero}</button>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300 font-mono text-xs">{p.omieNotaFiscal || ''}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full border whitespace-nowrap ${st.cls}`}>{st.label}</span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300 whitespace-nowrap text-xs">{p.dataUltimaMudancaStatus ? new Date(p.dataUltimaMudancaStatus).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                  <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-200 whitespace-nowrap">{fmtKg(kg)}</td>
                </tr>
              )
            })}
            {pedidosFiltrados.length === 0 && meses.length > 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">Nenhum pedido encontrado com esses filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Item D.18: espelho do pedido em janela sobre a lista — sem baixar arquivo */}
      {espelho && (() => {
        const p = espelho
        const cli = clientesPorId.get(p.clienteId)
        const kg = p.itens.reduce((s, i) => s + i.quantidade, 0)
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEspelho(null)}>
            <div className="bg-white dark:bg-[#1C1C1E] rounded-apple-lg shadow-apple-lg w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">Pedido {p.numero}</h2>
                  <p className="text-xs text-gray-500">{cli?.nomeFantasia || cli?.razaoSocial} · Omie {p.omieNumero}{p.omieNotaFiscal ? ` · NF ${p.omieNotaFiscal}` : ''}</p>
                </div>
                <button onClick={() => setEspelho(null)} className="p-1 text-gray-400 hover:text-gray-600"><XMarkIcon className="w-5 h-5" /></button>
              </div>
              <div className="px-5 py-4 space-y-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 border-b border-gray-100 dark:border-gray-800">
                      <th className="py-1.5 font-medium">Item</th>
                      <th className="py-1.5 font-medium text-right">Kg</th>
                      <th className="py-1.5 font-medium text-right">R$/kg</th>
                      <th className="py-1.5 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.itens.map((i, idx) => (
                      <tr key={idx} className="border-b border-gray-50 dark:border-gray-800/60">
                        <td className="py-1.5 pr-2">{i.nomeProduto}</td>
                        <td className="py-1.5 text-right whitespace-nowrap">{fmtKg(i.quantidade)}</td>
                        <td className="py-1.5 text-right whitespace-nowrap">{fmtRS(i.preco)}</td>
                        <td className="py-1.5 text-right whitespace-nowrap">{fmtRS(i.quantidade * i.preco)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  <p className="text-gray-500">Total de kg</p><p className="text-right font-medium">{fmtKg(kg)} kg</p>
                  <p className="text-gray-500">Valor total</p><p className="text-right font-medium">{fmtRS(p.totalValor)}</p>
                  <p className="text-gray-500">Frete</p><p className="text-right font-medium">{p.tipoFrete || '—'}</p>
                  <p className="text-gray-500">Prazo</p><p className="text-right font-medium">{p.formaPagamento || '—'}</p>
                </div>
                {p.observacoes && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-1">Observações</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-800/40 rounded-apple p-3">{p.observacoes}</p>
                  </div>
                )}
                <button onClick={() => baixarPdf(p)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-apple hover:bg-blue-700">
                  <ArrowDownTrayIcon className="w-4 h-4" /> Baixar PDF
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
