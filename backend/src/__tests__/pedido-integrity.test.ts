import { describe, it, expect, vi, beforeEach } from 'vitest'
import { validarIntegridadePedido } from '../pedido-integrity.js'

const fromMock = vi.fn()
vi.mock('../supabase.js', () => ({
  supabase: { from: (...args: any[]) => fromMock(...args) },
}))

function pedidoChain(result: any) {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
  }
}
function itensChain(rows: any[]) {
  const c: any = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
  }
  c.then = (resolve: any) => resolve({ data: rows, error: null })
  return c
}

describe('validarIntegridadePedido', () => {
  beforeEach(() => fromMock.mockReset())

  it('rejeita pedido sem itens', async () => {
    fromMock.mockImplementation((table: string) => table === 'pedidos'
      ? pedidoChain({ data: { id: 1, numero: 'PED-1', total_valor: 100 }, error: null })
      : itensChain([]))
    const r = await validarIntegridadePedido(1)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('sem itens')
  })

  it('rejeita total divergente da soma dos itens', async () => {
    fromMock.mockImplementation((table: string) => table === 'pedidos'
      ? pedidoChain({ data: { id: 1, numero: 'PED-1', total_valor: 100 }, error: null })
      : itensChain([{ preco: 27.5, quantidade: 3 }]))
    const r = await validarIntegridadePedido(1)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('total divergente')
  })

  it('aceita quando total é a soma exata dos itens', async () => {
    fromMock.mockImplementation((table: string) => table === 'pedidos'
      ? pedidoChain({ data: { id: 1, numero: 'PED-1', total_valor: 13750 }, error: null })
      : itensChain([{ preco: 27.5, quantidade: 500 }]))
    const r = await validarIntegridadePedido(1)
    expect(r).toMatchObject({ ok: true, itensCount: 1, somaItens: 13750, totalPedido: 13750 })
  })
})
