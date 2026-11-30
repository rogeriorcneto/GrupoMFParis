import { supabase } from './supabase.js'

export interface PedidoIntegrityResult {
  ok: boolean
  error?: string
  itensCount: number
  somaItens: number
  totalPedido: number
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Regra única de integridade do pedido: ter itens e total igual à soma das linhas. */
export async function validarIntegridadePedido(pedidoId: number): Promise<PedidoIntegrityResult> {
  const { data: pedido, error: pedErr } = await supabase
    .from('pedidos')
    .select('id, numero, total_valor')
    .eq('id', pedidoId)
    .single()
  if (pedErr || !pedido) {
    return { ok: false, error: 'Pedido não encontrado', itensCount: 0, somaItens: 0, totalPedido: 0 }
  }

  const { data: itens, error: itensErr } = await supabase
    .from('itens_pedido')
    .select('preco, quantidade')
    .eq('pedido_id', pedidoId)
  if (itensErr) {
    return { ok: false, error: `Falha ao carregar os itens do pedido: ${itensErr.message}`, itensCount: 0, somaItens: 0, totalPedido: round2(Number(pedido.total_valor || 0)) }
  }

  const soma = round2((itens || []).reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
  const total = round2(Number(pedido.total_valor || 0))
  const count = (itens || []).length
  if (count === 0) {
    return { ok: false, error: `Pedido ${pedido.numero} está sem itens e não pode ser enviado/aprovado`, itensCount: count, somaItens: soma, totalPedido: total }
  }
  if (soma !== total) {
    return { ok: false, error: `Pedido ${pedido.numero} tem total divergente: pedido R$ ${total.toFixed(2)} × itens R$ ${soma.toFixed(2)}`, itensCount: count, somaItens: soma, totalPedido: total }
  }
  return { ok: true, itensCount: count, somaItens: soma, totalPedido: total }
}
