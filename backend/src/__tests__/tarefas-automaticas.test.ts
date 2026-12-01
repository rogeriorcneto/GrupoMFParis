import { describe, expect, it } from 'vitest'
import {
  geracaoAutomaticaTarefasAtiva,
  interpretarGeracaoAutomaticaTarefas,
  invalidarCacheGeracaoAutomaticaTarefas,
} from '../tarefas-automaticas.js'

function clientComPayload(payload: any) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () => ({ data: payload === null ? [] : [{ descricao: JSON.stringify(payload) }], error: null }),
          }),
        }),
      }),
    }),
  } as any
}

describe('chave master de geração automática de tarefas', () => {
  it('interpreta somente true explícito como ligada', () => {
    expect(interpretarGeracaoAutomaticaTarefas({ geracaoAutomaticaTarefas: true })).toBe(true)
    expect(interpretarGeracaoAutomaticaTarefas({ geracaoAutomaticaTarefas: false })).toBe(false)
    expect(interpretarGeracaoAutomaticaTarefas({})).toBe(false)
    expect(interpretarGeracaoAutomaticaTarefas(null)).toBe(false)
    expect(interpretarGeracaoAutomaticaTarefas({ geracaoAutomaticaTarefas: 'true' })).toBe(false)
  })

  it('lê ON/OFF do store e usa fail-closed quando ausente', async () => {
    invalidarCacheGeracaoAutomaticaTarefas()
    expect(await geracaoAutomaticaTarefasAtiva(clientComPayload({ geracaoAutomaticaTarefas: false }))).toBe(false)

    invalidarCacheGeracaoAutomaticaTarefas()
    expect(await geracaoAutomaticaTarefasAtiva(clientComPayload({ geracaoAutomaticaTarefas: true }))).toBe(true)

    invalidarCacheGeracaoAutomaticaTarefas()
    expect(await geracaoAutomaticaTarefasAtiva(clientComPayload(null))).toBe(false)
  })
})
