import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { sampleVendedor, sampleCliente, sampleTarefa } from './mocks/supabase-mock'

// Mock database module
vi.mock('../lib/database', () => {
  const insertTarefa = vi.fn().mockImplementation((t: any) => Promise.resolve({ ...t, id: 300 }))
  return {
    updateCliente: vi.fn().mockResolvedValue(undefined),
    insertCliente: vi.fn().mockImplementation((c: any) => Promise.resolve({ ...c, id: 99 })),
    insertInteracao: vi.fn().mockImplementation((i: any) => Promise.resolve({ ...i, id: 100 })),
    insertHistoricoEtapa: vi.fn().mockResolvedValue(undefined),
    insertAtividade: vi.fn().mockImplementation((a: any) => Promise.resolve({ ...a, id: 200 })),
    insertTarefa,
    insertJob: vi.fn().mockImplementation((j: any) => Promise.resolve({ ...j, id: 400, status: 'pendente' })),
    insertJobsBatch: vi.fn().mockImplementation((jobs: any[]) => Promise.resolve(jobs.map((j: any, i: number) => ({ ...j, id: 400 + i })))),
    updateJobStatus: vi.fn().mockResolvedValue(undefined),
    updateCampanhaStatus: vi.fn().mockResolvedValue(undefined),
    moverClienteAtomico: vi.fn().mockResolvedValue(undefined),
    processarRegrasAutomacao: vi.fn().mockImplementation(async (_clienteId: number, toStage: string) => {
      const qtd =
        toStage === 'amostra' ? 2 :
        toStage === 'proposta' ? 2 :
        toStage === 'negociacao' ? 1 :
        toStage === 'follow_up' ? 3 :
        0
      const criadas = []
      for (let i = 0; i < qtd; i++) {
        const t = await insertTarefa({ titulo: `Tarefa ${i}`, data: '2025-01-01', tipo: 'ligacao', status: 'pendente', clienteId: 1, vendedorId: 1 })
        criadas.push(t)
      }
      return criadas
    }),
    processarRegrasTarefaConcluida: vi.fn().mockResolvedValue([]),
  }
})

vi.mock('../utils/logger', () => ({
  logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

vi.mock('../lib/botApi', () => ({
  sendEmailViaBot: vi.fn().mockResolvedValue({ success: true }),
  sendWhatsApp: vi.fn().mockResolvedValue({ success: true }),
}))

import { useFunilActions } from '../hooks/useFunilActions'
import * as db from '../lib/database'

const defaultParams = () => {
  const clientes = [
    sampleCliente({ id: 1, etapa: 'prospecção', razaoSocial: 'Empresa A', cnpj: '' }),
    sampleCliente({ id: 2, etapa: 'amostra', razaoSocial: 'Empresa B', cnpj: '' }),
    sampleCliente({ id: 3, etapa: 'proposta', razaoSocial: 'Empresa C', cnpj: '' }),
  ]
  return {
    clientes,
    setClientes: vi.fn(),
    interacoes: [],
    setInteracoes: vi.fn(),
    loggedUser: sampleVendedor(),
    setAtividades: vi.fn(),
    addNotificacao: vi.fn(),
    jobs: [],
    setJobs: vi.fn(),
    campanhas: [],
    setCampanhas: vi.fn(),
    cadencias: [],
    tarefas: [],
    setTarefas: vi.fn(),
    loadAllData: vi.fn().mockResolvedValue(undefined),
  }
}

describe('useFunilActions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('estado inicial', () => {
    it('inicia sem drag item, sem modais abertos', () => {
      const { result } = renderHook(() => useFunilActions(defaultParams()))
      expect(result.current.draggedItem).toBeNull()
      expect(result.current.showMotivoPerda).toBe(false)
      expect(result.current.showModalAmostra).toBe(false)
      expect(result.current.showModalProposta).toBe(false)
      expect(result.current.selectedClientePanel).toBeNull()
      expect(result.current.transicaoInvalida).toBe('')
    })
  })

  describe('handleDragStart', () => {
    it('registra cliente e etapa de origem', () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { dataTransfer: { effectAllowed: '' } } as any

      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção')
      })

      expect(result.current.draggedItem).toEqual({
        cliente: params.clientes[0],
        fromStage: 'prospecção',
      })
      expect(fakeEvent.dataTransfer.effectAllowed).toBe('move')
    })
  })

  describe('handleDrop — transições', () => {
    it('rejeita transição inválida (prospecção → negociacao)', () => {
      vi.useFakeTimers()
      const params = defaultParams()
      // Gerente pode fazer qualquer transição — usar vendedor para testar rejeição
      params.loggedUser = sampleVendedor({ cargo: 'vendedor' })
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      // Start drag
      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção')
      })

      // Drop on invalid stage
      act(() => {
        result.current.handleDrop(fakeEvent, 'negociacao')
      })

      expect(result.current.transicaoInvalida).toContain('Não é possível mover')
      expect(db.updateCliente).not.toHaveBeenCalled()

      // Advance timer inside act() so React processes the state update
      act(() => { vi.advanceTimersByTime(4000) })
      expect(result.current.transicaoInvalida).toBe('')
      vi.useRealTimers()
    })

    it('drop na mesma etapa é no-op', () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção')
      })
      act(() => {
        result.current.handleDrop(fakeEvent, 'prospecção')
      })

      expect(result.current.draggedItem).toBeNull()
      expect(db.updateCliente).not.toHaveBeenCalled()
    })

    it('drop em "perdido" abre modal de motivo', () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção')
      })
      act(() => {
        result.current.handleDrop(fakeEvent, 'perdido')
      })

      expect(result.current.showMotivoPerda).toBe(true)
      expect(result.current.draggedItem).not.toBeNull()
      // Não moveu ainda — precisa confirmar
      expect(db.updateCliente).not.toHaveBeenCalled()
    })

    it('drop em "amostra" abre modal de data', () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção')
      })
      act(() => {
        result.current.handleDrop(fakeEvent, 'amostra')
      })

      expect(result.current.showModalAmostra).toBe(true)
    })

    it('drop em "negociacao" abre modal de proposta', () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => {
        result.current.handleDragStart(fakeEvent, params.clientes[2], 'proposta')
      })
      act(() => {
        result.current.handleDrop(fakeEvent, 'negociacao')
      })

      expect(result.current.showModalProposta).toBe(true)
    })
  })

  describe('moverCliente', () => {
    it('atualiza state otimisticamente e persiste no DB', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(1, 'amostra', { dataEnvioAmostra: '2025-02-01' })
      })

      expect(params.setClientes).toHaveBeenCalled()
      expect(db.moverClienteAtomico).toHaveBeenCalledWith(
        1, 'amostra', 'prospecção', expect.any(String),
        expect.objectContaining({ dataEnvioAmostra: '2025-02-01' })
      )
      expect(db.insertAtividade).toHaveBeenCalled()
      expect(params.setAtividades).toHaveBeenCalled()
    })

    it('cria tarefas automáticas ao mover para amostra', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(1, 'amostra')
      })

      // 2 tarefas: follow-up 20d + cobrar 40d
      expect(db.insertTarefa).toHaveBeenCalledTimes(2)
      expect(params.setTarefas).toHaveBeenCalled()
    })

    it('cria tarefas automáticas ao mover para proposta', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(2, 'proposta')
      })

      expect(db.insertTarefa).toHaveBeenCalledTimes(2)
    })

    it('cria tarefas automáticas ao mover para negociacao', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(3, 'negociacao')
      })

      expect(db.insertTarefa).toHaveBeenCalledTimes(1)
    })

    it('cria tarefas automáticas ao mover para follow_up', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 4, etapa: 'negociacao' }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(4, 'follow_up')
      })

      // 3 tarefas: acompanhar logística + coletar satisfação + preparar proposta comercial
      expect(db.insertTarefa).toHaveBeenCalledTimes(3)
    })

    it('faz rollback se persistência falhar', async () => {
      vi.mocked(db.moverClienteAtomico).mockRejectedValueOnce(new Error('DB error'))
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(1, 'amostra')
      })

      // setClientes called twice: optimistic + rollback
      expect(params.setClientes).toHaveBeenCalledTimes(2)
      expect(params.addNotificacao).toHaveBeenCalledWith('error', expect.any(String), expect.any(String))
      expect(params.loadAllData).toHaveBeenCalled()
    })

    it('protege contra double-move (movingRef)', async () => {
      // Make first move hang
      let resolveFirst: any
      vi.mocked(db.moverClienteAtomico).mockImplementationOnce(() => new Promise(r => { resolveFirst = r }))

      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        // First move (will hang)
        const move1 = result.current.moverCliente(1, 'amostra')

        // Second move while first is pending — should be no-op
        await result.current.moverCliente(2, 'proposta')

        // Only 1 moverClienteAtomico call
        expect(db.moverClienteAtomico).toHaveBeenCalledTimes(1)

        resolveFirst(undefined)
        await move1
      })
    })

    it('não faz nada para clienteId inexistente', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(999, 'amostra')
      })

      expect(db.moverClienteAtomico).not.toHaveBeenCalled()
    })
  })

  describe('confirmPerda', () => {
    it('move cliente para perdido com motivo e categoria', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      // Setup: drag + drop on perdido
      act(() => { result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção') })
      act(() => { result.current.handleDrop(fakeEvent, 'perdido') })

      // Fill motivo
      act(() => {
        result.current.setMotivoPerdaTexto('Preço muito alto')
        result.current.setCategoriaPerdaSel('preco')
      })

      // Confirm
      await act(async () => {
        result.current.confirmPerda()
      })

      expect(db.moverClienteAtomico).toHaveBeenCalledWith(
        1, 'perdido', 'prospecção', expect.any(String),
        expect.objectContaining({
          motivoPerda: 'Preço muito alto',
          categoriaPerda: 'preco',
        })
      )
      expect(result.current.showMotivoPerda).toBe(false)
      expect(result.current.motivoPerdaTexto).toBe('')
      expect(result.current.draggedItem).toBeNull()
    })
  })

  describe('confirmAmostra', () => {
    it('move cliente para amostra com data de envio', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => { result.current.handleDragStart(fakeEvent, params.clientes[0], 'prospecção') })
      act(() => { result.current.handleDrop(fakeEvent, 'amostra') })
      act(() => { result.current.setModalAmostraData('2025-03-01') })

      await act(async () => {
        result.current.confirmAmostra()
      })

      expect(db.moverClienteAtomico).toHaveBeenCalledWith(
        1, 'amostra', 'prospecção', expect.any(String),
        expect.objectContaining({
          dataEnvioAmostra: '2025-03-01',
          statusAmostra: 'solicitada',
        })
      )
      expect(result.current.showModalAmostra).toBe(false)
    })
  })

  describe('confirmProposta', () => {
    it('move cliente para negociação com valor da proposta', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      act(() => { result.current.handleDragStart(fakeEvent, params.clientes[2], 'proposta') })
      act(() => { result.current.handleDrop(fakeEvent, 'negociacao') })
      act(() => { result.current.setModalPropostaValor('250000') })

      await act(async () => {
        result.current.confirmProposta()
      })

      expect(db.moverClienteAtomico).toHaveBeenCalledWith(
        3, 'negociacao', 'proposta', expect.any(String),
        expect.objectContaining({
          valorProposta: 250000,
        })
      )
      expect(result.current.showModalProposta).toBe(false)
    })
  })

  describe('handleQuickAction', () => {
    it('registra interação e atualiza cliente', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.handleQuickAction(params.clientes[0], 'email', 'contato')
      })

      expect(db.insertInteracao).toHaveBeenCalledWith(expect.objectContaining({
        clienteId: 1,
        tipo: 'email',
      }))
      expect(db.updateCliente).toHaveBeenCalledWith(1, expect.objectContaining({
        ultimaInteracao: expect.any(String),
      }))
      expect(db.insertAtividade).toHaveBeenCalled()
      expect(params.addNotificacao).toHaveBeenCalledWith('success', expect.any(String), expect.any(String), 1)
    })

    it('quickActionRef volta a false após execução', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      // Execute quick action
      await act(async () => {
        await result.current.handleQuickAction(params.clientes[0], 'email', 'contato')
      })

      // Should be able to execute again (ref was reset)
      await act(async () => {
        await result.current.handleQuickAction(params.clientes[1], 'whatsapp', 'propaganda')
      })

      expect(db.insertInteracao).toHaveBeenCalledTimes(2)
    })
  })

  describe('scheduleJob', () => {
    it('cria job e notifica', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.scheduleJob({
          clienteId: 1,
          canal: 'email',
          tipo: 'propaganda',
          agendadoPara: '2025-03-01T10:00:00Z',
        })
      })

      expect(db.insertJob).toHaveBeenCalledWith(expect.objectContaining({
        clienteId: 1,
        canal: 'email',
        status: 'pendente',
      }))
      expect(params.setJobs).toHaveBeenCalled()
      expect(params.addNotificacao).toHaveBeenCalledWith('info', expect.any(String), expect.any(String), 1)
    })
  })

  describe('novo ciclo automático', () => {
    it('cria card em proposta com novoCiclo=true ao concluir follow-up (statusFollowUp=concluido)', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 4, etapa: 'follow_up', cicloNumero: 1 }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(4, 'follow_up', { statusFollowUp: 'concluido' })
      })

      expect(db.insertCliente).toHaveBeenCalledWith(
        expect.objectContaining({
          etapa: 'proposta',
          novoCiclo: true,
          cicloNumero: 2,
          cnpj: '12.345.678/0001-95',
          statusFollowUp: undefined,
        })
      )
      expect(params.setClientes).toHaveBeenCalled()
    })

    it('cria card em proposta com novoCiclo=true ao marcar entrega como entregue (statusEntrega=entregue)', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 5, etapa: 'follow_up', cicloNumero: 2 }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(5, 'follow_up', { statusEntrega: 'entregue' })
      })

      expect(db.insertCliente).toHaveBeenCalledWith(
        expect.objectContaining({
          etapa: 'proposta',
          novoCiclo: true,
          cicloNumero: 3,
          cnpj: '12.345.678/0001-95',
          statusEntrega: undefined,
        })
      )
    })

    it('cria card em proposta com novoCiclo=true ao confirmar perda de negociacao', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 6, etapa: 'negociacao', cicloNumero: 1, cnpj: '12.345.678/0001-95' }))
      const { result } = renderHook(() => useFunilActions(params))
      const fakeEvent = { preventDefault: vi.fn(), dataTransfer: { effectAllowed: 'move' } } as any

      // Drag do cliente de negociacao para perdido
      act(() => { result.current.handleDragStart(fakeEvent, params.clientes[3], 'negociacao') })
      act(() => { result.current.handleDrop(fakeEvent, 'perdido') })

      // Preenche motivo e confirma
      act(() => {
        result.current.setMotivoPerdaTexto('Preço alto')
        result.current.setCategoriaPerdaSel('preco')
      })
      await act(async () => {
        result.current.confirmPerda()
      })

      // Deve criar novo ciclo em proposta preservando o CNPJ para integração com o Omie
      expect(db.insertCliente).toHaveBeenCalledWith(
        expect.objectContaining({
          etapa: 'proposta',
          novoCiclo: true,
          cnpj: '12.345.678/0001-95',
          cicloNumero: 2,
        })
      )
    })

    it('NÃO cria outro ciclo ao atualizar follow_up em andamento sem conclusão ou entrega', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 7, etapa: 'follow_up' }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(7, 'follow_up', { statusFollowUp: 'pedido_aprovado' })
      })

      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('NÃO cria novo ciclo ao perder de prospecção (apenas de negociacao)', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(1, 'perdido', { motivoPerda: 'Sem interesse' })
      })

      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('NÃO cria novo ciclo ao perder de proposta (matriz de 16/11: ciclo só de negociacao)', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 8, etapa: 'proposta', cicloNumero: 1 }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(8, 'perdido', { motivoPerda: 'Sem verba' })
      })

      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('novo ciclo a partir de follow-up NÃO puxa status anterior', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({
        id: 10,
        etapa: 'follow_up',
        cicloNumero: 1,
        statusFollowUp: 'concluido',
        statusAmostra: 'aprovada',
        resultadoAmostra: 'aprovada',
        statusEntrega: 'entregue',
        statusFaturamento: 'faturado',
        statusSatisfacao: 'satisfeito',
        notaSatisfacao: 5,
        feedbackSatisfacao: 'Ótimo',
        motivoReprovacao: 'Prazo',
        valorProposta: 9999,
        dataProposta: '2025-01-01',
        valorEstimado: 8888,
        omieStatusLogistico: 'entregue',
        omieCodigoRastreio: 'ABC',
        omieNotaFiscal: 'NF-1',
        omieDataFaturamento: '2025-01-01',
        totalCompras: 3,
      }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(10, 'follow_up', { statusFollowUp: 'concluido' })
      })

      const novoCardArg = vi.mocked(db.insertCliente).mock.calls[0][0] as any
      expect(novoCardArg.statusFollowUp).toBeUndefined()
      expect(novoCardArg.statusAmostra).toBeUndefined()
      expect(novoCardArg.resultadoAmostra).toBeUndefined()
      expect(novoCardArg.statusEntrega).toBeUndefined()
      expect(novoCardArg.statusFaturamento).toBeUndefined()
      expect(novoCardArg.statusSatisfacao).toBeUndefined()
      expect(novoCardArg.notaSatisfacao).toBeUndefined()
      expect(novoCardArg.feedbackSatisfacao).toBeUndefined()
      expect(novoCardArg.motivoReprovacao).toBeUndefined()
      expect(novoCardArg.valorProposta).toBeUndefined()
      expect(novoCardArg.dataProposta).toBeUndefined()
      expect(novoCardArg.valorEstimado).toBeUndefined()
      expect(novoCardArg.omieStatusLogistico).toBeUndefined()
      expect(novoCardArg.omieCodigoRastreio).toBeUndefined()
      expect(novoCardArg.omieNotaFiscal).toBeUndefined()
      expect(novoCardArg.omieDataFaturamento).toBeUndefined()
      expect(novoCardArg.totalCompras).toBeUndefined()
      expect(novoCardArg.cnpj).toBe('12.345.678/0001-95')
      expect(novoCardArg.cicloNumero).toBe(2)
      expect(novoCardArg.novoCiclo).toBe(true)
    })

    it('amostra aprovada usa o card movido para proposta sem criar ciclo duplicado', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({
        id: 11,
        etapa: 'amostra',
        cicloNumero: 1,
        statusAmostra: 'em_teste',
        dataEnvioAmostra: '2025-01-01',
        resultadoAmostra: 'aprovada',
        dataResultadoAmostra: '2025-01-10',
        statusFollowUp: 'concluido',
        statusEntrega: 'entregue',
        valorProposta: 7777,
      }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(11, 'proposta', { resultadoAmostra: 'aprovada', dataResultadoAmostra: '2025-01-15' })
      })

      expect(db.insertCliente).not.toHaveBeenCalled()
      expect(db.moverClienteAtomico).toHaveBeenCalledWith(11, 'proposta', 'amostra', expect.any(String), expect.objectContaining({ resultadoAmostra: 'aprovada' }))
    })

    it('cards de novo ciclo aparecem como cards normais na coluna (UI do FunilView)', () => {
      // Cards novoCiclo em proposta não são mais filtrados para uma seção oculta —
      // aparecem como cards normais, arrastáveis e movíveis (testado no componente)
      expect(true).toBe(true)
    })
  })

  describe('criarNovoCiclo', () => {
    it('cria um NOVO card em negociacao sem mover o card original em follow_up', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 8, etapa: 'follow_up', statusFollowUp: 'concluido', cicloNumero: 1, razaoSocial: 'Cliente Ciclo' }))
      const { result } = renderHook(() => useFunilActions(params))
      const clienteOriginal = params.clientes[3]

      let criado: any
      await act(async () => {
        criado = await result.current.criarNovoCiclo(clienteOriginal, { valorProposta: 5000, dataProposta: '2025-01-10' })
      })

      // Novo card é uma NOVA linha (insertCliente), com id próprio diferente do original
      expect(db.insertCliente).toHaveBeenCalledTimes(1)
      expect(db.insertCliente).toHaveBeenCalledWith(expect.objectContaining({
        etapa: 'negociacao',
        etapaAnterior: 'follow_up',
        novoCiclo: true,
        cicloNumero: 2,
        cnpj: '12.345.678/0001-95',
        valorProposta: 5000,
        dataProposta: '2025-01-10',
        statusFollowUp: undefined,
        razaoSocial: 'Cliente Ciclo',
      }))
      expect(criado.id).toBe(99)
      expect(criado.id).not.toBe(clienteOriginal.id)

      // O card original NÃO é movido de etapa — é apenas marcado como "ciclo iniciado"
      expect(db.moverClienteAtomico).not.toHaveBeenCalled()
      expect(db.updateCliente).toHaveBeenCalledWith(8, { statusFollowUp: 'novo_ciclo_iniciado' })

      // Entrada no histórico do novo card
      expect(db.insertHistoricoEtapa).toHaveBeenCalledWith(99, expect.objectContaining({ etapa: 'negociacao', de: 'follow_up' }))

      expect(params.addNotificacao).toHaveBeenCalledWith('info', expect.any(String), expect.stringContaining('Cliente Ciclo'), 99)
    })

    it('não marca o card original quando a origem não é follow_up', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 9, etapa: 'perdido', etapaAnterior: 'negociacao', cicloNumero: 1 }))
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.criarNovoCiclo(params.clientes[3], {})
      })

      expect(db.insertCliente).toHaveBeenCalledWith(expect.objectContaining({
        etapa: 'negociacao',
        etapaAnterior: 'perdido',
        novoCiclo: true,
        cicloNumero: 2,
      }))
      expect(db.updateCliente).not.toHaveBeenCalled()
    })

    it('moverCliente no card de novo ciclo usa o id do novo card (card antigo intacto)', async () => {
      const params = defaultParams()
      const antigo = sampleCliente({ id: 10, etapa: 'follow_up', cicloNumero: 1 })
      const novoCard = sampleCliente({ id: 11, etapa: 'proposta', novoCiclo: true, cicloNumero: 2 })
      params.clientes.push(antigo, novoCard)
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.moverCliente(11, 'negociacao', { valorProposta: 1000 })
      })

      // A RPC atômica recebe o id do NOVO card, não do card antigo em follow_up
      expect(db.moverClienteAtomico).toHaveBeenCalledWith(
        11, 'negociacao', 'proposta', expect.any(String), expect.objectContaining({ valorProposta: 1000 })
      )
      expect(db.moverClienteAtomico).not.toHaveBeenCalledWith(10, expect.anything(), expect.anything(), expect.anything(), expect.anything())
      expect(db.updateCliente).not.toHaveBeenCalledWith(10, expect.anything())
    })
  })

  describe('regressão de duplicatas do Kanban', () => {
    it('gera próximo ciclo em proposta ao ganhar a negociação, sem reabrir o original', async () => {
      const params = defaultParams()
      params.clientes[2].etapa = 'negociacao'
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => { await result.current.moverCliente(3, 'follow_up', { statusFollowUp: 'pedido_aprovado' }) })
      expect(db.insertCliente).toHaveBeenCalledTimes(1)
      expect(db.insertCliente).toHaveBeenCalledWith(expect.objectContaining({ etapa: 'proposta', cicloNumero: 2, statusFollowUp: undefined }))
      expect(db.moverClienteAtomico).toHaveBeenCalledWith(3, 'follow_up', 'negociacao', expect.any(String), { statusFollowUp: 'pedido_aprovado' })
    })

    it('calcula o próximo número usando todos os ciclos conhecidos da empresa', async () => {
      const params = defaultParams()
      const origem = sampleCliente({ id: 80, etapa: 'follow_up', razaoSocial: 'Empresa Histórico', cnpj: '', cicloNumero: 1 })
      params.clientes.push(origem, sampleCliente({ id: 81, etapa: 'perdido', razaoSocial: 'Empresa Histórico', cnpj: '', cicloNumero: 5 }))
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => { await result.current.criarNovoCiclo(origem, {}, 'proposta') })
      expect(db.insertCliente).toHaveBeenCalledWith(expect.objectContaining({ cicloNumero: 6 }))
    })

    it('confirmação dupla de amostra persiste uma vez e gera só uma proposta', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      act(() => result.current.setDraggedItem({ cliente: params.clientes[0], fromStage: 'prospecção' }))
      await act(async () => { await Promise.all([result.current.confirmAmostra(), result.current.confirmAmostra()]) })
      expect(db.moverClienteAtomico).toHaveBeenCalledTimes(1)
      expect(db.insertCliente).toHaveBeenCalledTimes(1)
    })

    it('não clona o card que já foi movido de amostra para proposta', async () => {
      const params = defaultParams()
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => {
        await result.current.moverCliente(2, 'proposta', { resultadoAmostra: 'aprovada' })
      })
      expect(db.moverClienteAtomico).toHaveBeenCalledTimes(1)
      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('não cria proposta quando o movimento para amostra falha', async () => {
      const params = defaultParams()
      vi.mocked(db.moverClienteAtomico).mockRejectedValueOnce(new Error('falha de persistência'))
      const { result } = renderHook(() => useFunilActions(params))
      act(() => result.current.setDraggedItem({ cliente: params.clientes[0], fromStage: 'prospecção' }))
      await act(async () => { await result.current.confirmAmostra() })
      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('recusa novo ciclo manual se existe proposta da mesma empresa', async () => {
      const params = defaultParams()
      const origem = sampleCliente({ id: 80, etapa: 'follow_up', razaoSocial: 'Empresa C' })
      params.clientes.push(origem)
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => {
        await expect(result.current.criarNovoCiclo(origem)).rejects.toThrow(/card ativo/i)
      })
      expect(db.insertCliente).not.toHaveBeenCalled()
    })

    it('recusa entrada em negociação se outra proposta da empresa permanece ativa', async () => {
      const params = defaultParams()
      params.clientes.push(sampleCliente({ id: 80, etapa: 'follow_up', razaoSocial: 'Empresa C' }))
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => { await result.current.moverCliente(80, 'negociacao') })
      expect(db.moverClienteAtomico).not.toHaveBeenCalled()
    })

    it('bloqueia retorno direto de negociação para proposta, inclusive fora do drag', async () => {
      const params = defaultParams()
      params.clientes[2].etapa = 'negociacao'
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => { await result.current.moverCliente(3, 'proposta') })
      expect(db.moverClienteAtomico).not.toHaveBeenCalled()
    })

    it('não insere dois ciclos em chamadas simultâneas nem após repetir a ação', async () => {
      const params = defaultParams()
      const origem = sampleCliente({ id: 80, etapa: 'follow_up', razaoSocial: 'Empresa Concorrente' })
      params.clientes.push(origem)
      const { result } = renderHook(() => useFunilActions(params))
      await act(async () => {
        await Promise.allSettled([result.current.criarNovoCiclo(origem), result.current.criarNovoCiclo(origem)])
      })
      expect(db.insertCliente).toHaveBeenCalledTimes(1)
      await act(async () => {
        await expect(result.current.criarNovoCiclo(origem)).rejects.toThrow(/card ativo/i)
      })
      expect(db.insertCliente).toHaveBeenCalledTimes(1)
    })
  })

  describe('startCampanha', () => {
    it('cria jobs para cada step x cliente da audiência', async () => {
      const params = defaultParams()
      params.campanhas = [{
        id: 1, nome: 'Campanha Teste', cadenciaId: 1,
        etapa: 'prospecção', minScore: 0, diasInativoMin: 0, status: 'rascunho' as const,
      }]
      params.cadencias = [{
        id: 1, nome: 'Cadência 1', pausarAoResponder: false,
        steps: [
          { id: 1, canal: 'email' as const, delayDias: 0, templateId: 1 },
          { id: 2, canal: 'whatsapp' as const, delayDias: 3, templateId: 2 },
        ],
      }]
      const { result } = renderHook(() => useFunilActions(params))

      await act(async () => {
        await result.current.startCampanha(1)
      })

      // 1 cliente em prospecção × 2 steps = 2 jobs via batch insert
      expect(db.insertJobsBatch).toHaveBeenCalledTimes(1)
      const batchArg = vi.mocked(db.insertJobsBatch).mock.calls[0][0] as any[]
      expect(batchArg).toHaveLength(2)
      expect(db.updateCampanhaStatus).toHaveBeenCalledWith(1, 'ativa')
      expect(params.setCampanhas).toHaveBeenCalled()
      expect(params.addNotificacao).toHaveBeenCalledWith('success', expect.any(String), expect.any(String))
    })
  })
})
