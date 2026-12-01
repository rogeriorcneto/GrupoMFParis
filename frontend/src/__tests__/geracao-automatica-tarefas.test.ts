import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockParametros = vi.hoisted(() => ({
  geracaoAutomaticaTarefas: false,
  camposCadastroObrigatorios: [],
  tarefasPadraoCadastro: {
    incluirProdutos: 'Incluir produtos de interesse do cliente',
    completarCadastro: 'Completar cadastro',
  },
}))
const mockLoadParametros = vi.hoisted(() => vi.fn(async () => mockParametros))

function makeQueryChain() {
  const chain: any = {}
  const metodos = ['select', 'eq', 'or', 'order', 'limit', 'in', 'ilike', 'insert', 'update', 'delete']
  for (const m of metodos) chain[m] = vi.fn(() => chain)
  chain.single = vi.fn(async () => ({
    data: {
      id: 99,
      titulo: 'Tarefa teste',
      descricao: '',
      data: '2026-01-01',
      hora: '10:00',
      tipo: 'ligacao',
      status: 'pendente',
      prioridade: 'media',
      cliente_id: 1,
      vendedor_id: 2,
    },
    error: null,
  }))
  // Query final padrão: nenhuma regra/tarefa duplicada. Ser thenable permite await em qualquer ponto da cadeia.
  chain.then = (onFulfilled: any, onRejected: any) => Promise.resolve({ data: [], error: null }).then(onFulfilled, onRejected)
  return chain
}

const mockSupabase = vi.hoisted(() => ({
  from: vi.fn(() => makeQueryChain()),
}))

vi.mock('../lib/supabase', () => ({ supabase: mockSupabase }))
vi.mock('../lib/parametrosListas', () => ({ loadParametrosListas: mockLoadParametros }))

import * as db from '../lib/database'

const clienteBase: any = {
  id: 1,
  razaoSocial: 'Cliente Teste',
  cnpj: '',
  contatoNome: '',
  contatoTelefone: '',
  contatoEmail: '',
  etapa: 'prospecção',
  vendedorId: 2,
  produtosInteresse: [],
}

const tarefaBase: any = {
  id: 10,
  titulo: 'Resultado de amostra',
  descricao: '',
  data: '2026-01-01',
  tipo: 'ligacao',
  status: 'concluida',
  prioridade: 'media',
  clienteId: 1,
  vendedorId: 2,
}

describe('chave master — guards reais das funções de geração automática', () => {
  beforeEach(() => {
    mockParametros.geracaoAutomaticaTarefas = false
    mockSupabase.from.mockClear()
    mockLoadParametros.mockClear()
  })

  it('cadastro de cliente: OFF retorna sem consultar/criar tarefa; ON passa pelo fluxo', async () => {
    mockParametros.geracaoAutomaticaTarefas = false
    const off = await db.criarTarefasAutomaticasNovoCliente(clienteBase, [clienteBase])
    expect(off).toEqual([])
    expect(mockSupabase.from).not.toHaveBeenCalled()

    mockParametros.geracaoAutomaticaTarefas = true
    const on = await db.criarTarefasAutomaticasNovoCliente(clienteBase, [clienteBase])
    expect(mockSupabase.from).toHaveBeenCalledWith('tarefas')
    expect(on.length).toBeGreaterThan(0)
  })

  it('mover card de etapa: OFF nem consulta regras; ON consulta o motor', async () => {
    mockParametros.geracaoAutomaticaTarefas = false
    const off = await db.processarRegrasAutomacao(1, 'amostra', 'prospecção', 2, 'Cliente Teste')
    expect(off).toEqual([])
    expect(mockSupabase.from).not.toHaveBeenCalled()

    mockParametros.geracaoAutomaticaTarefas = true
    await db.processarRegrasAutomacao(1, 'amostra', 'prospecção', 2, 'Cliente Teste')
    expect(mockSupabase.from).toHaveBeenCalledWith('regras_automacao')
  })

  it('resultado de amostra/tarefa concluída: OFF nem consulta regras; ON consulta o motor', async () => {
    mockParametros.geracaoAutomaticaTarefas = false
    const off = await db.processarRegrasTarefaConcluida(tarefaBase, 'amostra', 'Cliente Teste', 2)
    expect(off).toEqual([])
    expect(mockSupabase.from).not.toHaveBeenCalled()

    mockParametros.geracaoAutomaticaTarefas = true
    await db.processarRegrasTarefaConcluida(tarefaBase, 'amostra', 'Cliente Teste', 2)
    expect(mockSupabase.from).toHaveBeenCalledWith('regras_automacao')
  })

  it('criação manual/importação/ próximo passo usam insertTarefa direto e não leem a chave', async () => {
    mockParametros.geracaoAutomaticaTarefas = false
    await db.insertTarefa({
      titulo: 'Tarefa manual/próximo passo',
      descricao: '',
      data: '2026-01-01',
      tipo: 'ligacao',
      status: 'pendente',
      prioridade: 'media',
      clienteId: 1,
      vendedorId: 2,
      origem: 'manual',
      criadoPor: 'Usuário',
    } as any)
    expect(mockLoadParametros).not.toHaveBeenCalled()
    expect(mockSupabase.from).toHaveBeenCalledWith('tarefas')
  })
})
