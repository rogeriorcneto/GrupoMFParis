import { describe, it, expect } from 'vitest'
import {
  diasDesde,
  getCardUrgencia,
  getNextAction,
  mapEtapaAgendor,
  mapCategoriaPerdaAgendor,
  sortCards,
  prazosEtapa,
  buildNovoCicloCliente,
  existeCardAtivoNoFunil,
  buscarConflitoCardUnico,
  isAmostraPendenteResultado,
  isSaidaAmostraDesfechoPermitida,
} from '../utils/funil-logic'
import type { Cliente, Pedido } from '../types'

function makeCliente(overrides: Partial<Cliente> = {}): Cliente {
  return {
    id: 1,
    razaoSocial: 'Empresa Teste',
    cnpj: '',
    contatoNome: '',
    contatoTelefone: '',
    contatoEmail: '',
    etapa: 'prospecção',
    vendedorId: 1,
    score: 50,
    diasInativo: 0,
    historicoEtapas: [],
    ...overrides,
  }
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString()
}

// ─── diasDesde ───

describe('diasDesde', () => {
  it('retorna 0 para undefined', () => {
    expect(diasDesde(undefined)).toBe(0)
  })

  it('retorna 0 para data de hoje', () => {
    expect(diasDesde(new Date().toISOString())).toBe(0)
  })

  it('retorna número correto de dias', () => {
    const tenDaysAgo = daysAgo(10)
    expect(diasDesde(tenDaysAgo)).toBeGreaterThanOrEqual(9)
    expect(diasDesde(tenDaysAgo)).toBeLessThanOrEqual(11)
  })
})

// ─── prazosEtapa ───

describe('prazosEtapa', () => {
  it('amostra tem prazo de 45 dias', () => {
    expect(prazosEtapa['amostra']).toBe(45)
  })

  it('proposta tem prazo de 60 dias', () => {
    expect(prazosEtapa['proposta']).toBe(60)
  })

  it('negociacao tem prazo de 45 dias', () => {
    expect(prazosEtapa['negociacao']).toBe(45)
  })

  it('follow_up tem prazo de 60 dias', () => {
    expect(prazosEtapa['follow_up']).toBe(60)
  })

  it('prospecção não tem prazo', () => {
    expect(prazosEtapa['prospecção']).toBeUndefined()
  })
})

// ─── getCardUrgencia ───

describe('getCardUrgencia', () => {
  it('retorna normal para cliente recém-criado em amostra', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(5) })
    expect(getCardUrgencia(c)).toBe('normal')
  })

  it('retorna atencao em 83% do prazo de amostra (~37d)', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(38) })
    expect(getCardUrgencia(c)).toBe('atencao')
  })

  it('retorna critico quando prazo de amostra vence (45d)', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(46) })
    expect(getCardUrgencia(c)).toBe('critico')
  })

  it('retorna atencao em 83% do prazo de proposta (~50d)', () => {
    const c = makeCliente({ etapa: 'proposta', dataEntradaEtapa: daysAgo(50) })
    expect(getCardUrgencia(c)).toBe('atencao')
  })

  it('retorna critico quando prazo de proposta vence (60d)', () => {
    const c = makeCliente({ etapa: 'proposta', dataEntradaEtapa: daysAgo(61) })
    expect(getCardUrgencia(c)).toBe('critico')
  })

  it('retorna atencao em 83% do prazo de negociacao (~37d)', () => {
    const c = makeCliente({ etapa: 'negociacao', dataEntradaEtapa: daysAgo(38) })
    expect(getCardUrgencia(c)).toBe('atencao')
  })

  it('retorna critico quando prazo de negociacao vence (45d)', () => {
    const c = makeCliente({ etapa: 'negociacao', dataEntradaEtapa: daysAgo(46) })
    expect(getCardUrgencia(c)).toBe('critico')
  })

  it('retorna atencao quando dias inativo > 14 (sem prazo de etapa)', () => {
    const c = makeCliente({ etapa: 'prospecção', diasInativo: 15, dataEntradaEtapa: daysAgo(3) })
    expect(getCardUrgencia(c)).toBe('atencao')
  })

  it('retorna normal para prospecção ativa', () => {
    const c = makeCliente({ etapa: 'prospecção', diasInativo: 5, dataEntradaEtapa: daysAgo(3) })
    expect(getCardUrgencia(c)).toBe('normal')
  })
})

// ─── getNextAction ───

describe('getNextAction', () => {
  it('prospecção inativo >= 5d sugere ligar', () => {
    const c = makeCliente({ etapa: 'prospecção', diasInativo: 5 })
    const action = getNextAction(c)
    expect(action?.text).toContain('URGENTE')
    expect(action?.color).toBe('text-red-600')
  })

  it('prospecção inativo > 3d sugere ligar', () => {
    const c = makeCliente({ etapa: 'prospecção', diasInativo: 4 })
    const action = getNextAction(c)
    expect(action?.text).toContain('Ligar agora')
    expect(action?.color).toBe('text-orange-600')
  })

  it('prospecção ativa sugere apresentação', () => {
    const c = makeCliente({ etapa: 'prospecção', diasInativo: 1 })
    const action = getNextAction(c)
    expect(action?.text).toContain('apresentação')
  })

  it('amostra sub-status solicitada sugere aguardar gerente', () => {
    const c = makeCliente({ etapa: 'amostra', statusAmostra: 'solicitada' as any, dataEntradaEtapa: daysAgo(3) })
    const action = getNextAction(c)
    expect(action?.text).toContain('aprovação gerente')
  })

  it('amostra sub-status em_teste >= 40d sugere cobrar URGENTE', () => {
    const c = makeCliente({ etapa: 'amostra', statusAmostra: 'em_teste' as any, dataEntradaEtapa: daysAgo(41) })
    const action = getNextAction(c)
    expect(action?.text).toContain('URGENTE')
    expect(action?.color).toBe('text-red-600')
  })

  it('amostra >= 40d (sem sub-status) sugere cobrar retorno urgente', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(41) })
    const action = getNextAction(c)
    expect(action?.text).toContain('URGENTE')
    expect(action?.color).toBe('text-red-600')
  })

  it('amostra >= 20d sugere follow-up', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(21) })
    const action = getNextAction(c)
    expect(action?.text).toContain('Follow-up')
  })

  it('amostra recente sugere aguardar', () => {
    const c = makeCliente({ etapa: 'amostra', dataEntradaEtapa: daysAgo(3) })
    const action = getNextAction(c)
    expect(action?.text).toContain('Aguardar')
  })

  it('proposta >= 50d sugere enviar URGENTE', () => {
    const c = makeCliente({ etapa: 'proposta', dataEntradaEtapa: daysAgo(51) })
    const action = getNextAction(c)
    expect(action?.text).toContain('URGENTE')
  })

  it('proposta >= 30d sugere follow-up', () => {
    const c = makeCliente({ etapa: 'proposta', dataEntradaEtapa: daysAgo(31) })
    const action = getNextAction(c)
    expect(action?.text).toContain('Follow-up')
  })

  it('proposta recente sugere preparar proposta', () => {
    const c = makeCliente({ etapa: 'proposta', dataEntradaEtapa: daysAgo(3) })
    const action = getNextAction(c)
    expect(action?.text).toContain('proposta comercial')
  })

  it('negociacao >= 35d sugere cobrar resposta', () => {
    const c = makeCliente({ etapa: 'negociacao', dataEntradaEtapa: daysAgo(36) })
    const action = getNextAction(c)
    expect(action?.text).toContain('Cobrar resposta')
  })

  it('negociacao recente sugere aguardar decisão', () => {
    const c = makeCliente({ etapa: 'negociacao', dataEntradaEtapa: daysAgo(5) })
    const action = getNextAction(c)
    expect(action?.text).toContain('Aguardar decisão')
  })

  it('follow_up pedido_aprovado sugere aguardar produção', () => {
    const c = makeCliente({ etapa: 'follow_up', statusFollowUp: 'pedido_aprovado' as any })
    const action = getNextAction(c)
    expect(action?.text).toContain('produção')
  })

  it('follow_up entregue sugere avaliar satisfação', () => {
    const c = makeCliente({ etapa: 'follow_up', statusFollowUp: 'entregue' as any })
    const action = getNextAction(c)
    expect(action?.text).toContain('satisfação')
  })

  it('follow_up concluido sugere ciclo concluído', () => {
    const c = makeCliente({ etapa: 'follow_up', statusFollowUp: 'concluido' as any })
    const action = getNextAction(c)
    expect(action).toBeDefined()
  })

  it('lead sugere encaminhar para prospecção', () => {
    const c = makeCliente({ etapa: 'lead', diasInativo: 0 })
    const action = getNextAction(c)
    expect(action?.text).toContain('prospecção')
  })

  it('amostra_perdida com tentativa < 2 sugere 2ª tentativa', () => {
    const c = makeCliente({ etapa: 'amostra_perdida', tentativaAmostra: 1 })
    const action = getNextAction(c)
    expect(action?.text).toContain('2ª tentativa')
  })

  it('amostra_perdida com tentativa >= 2 sugere mover para Perdido', () => {
    const c = makeCliente({ etapa: 'amostra_perdida', tentativaAmostra: 2 })
    const action = getNextAction(c)
    expect(action?.text).toContain('Perdido')
  })

  it('inativo sugere reativação', () => {
    const c = makeCliente({ etapa: 'inativo', diasInativo: 100 })
    const action = getNextAction(c)
    expect(action?.text).toContain('reativação')
  })

  it('perdido há 60+ dias sugere reconquista', () => {
    const c = makeCliente({ etapa: 'perdido', dataPerda: daysAgo(61) })
    const action = getNextAction(c)
    expect(action?.text).toContain('reconquista')
  })

  it('perdido recente retorna null', () => {
    const c = makeCliente({ etapa: 'perdido', dataPerda: daysAgo(10) })
    expect(getNextAction(c)).toBeNull()
  })

  it('etapa desconhecida retorna null', () => {
    const c = makeCliente({ etapa: 'etapa_fake' as any })
    expect(getNextAction(c)).toBeNull()
  })
})

// ─── mapEtapaAgendor ───

describe('mapEtapaAgendor', () => {
  it('status perdido → etapa perdido', () => {
    expect(mapEtapaAgendor('Qualquer', 'Perdido')).toBe('perdido')
    expect(mapEtapaAgendor('Qualquer', 'lost')).toBe('perdido')
  })

  it('CONTATO → prospecção', () => {
    expect(mapEtapaAgendor('CONTATO INICIAL', 'ativo')).toBe('prospecção')
  })

  it('Prospecção → prospecção', () => {
    expect(mapEtapaAgendor('Prospecção Ativa', 'ativo')).toBe('prospecção')
  })

  it('PROPOSTA ENVIADA → proposta', () => {
    expect(mapEtapaAgendor('PROPOSTA ENVIADA', 'ativo')).toBe('proposta')
  })

  it('Negociação → negociacao', () => {
    expect(mapEtapaAgendor('Em Negociação', 'ativo')).toBe('negociacao')
  })

  it('ENVIO DO PEDIDO → negociacao', () => {
    expect(mapEtapaAgendor('ENVIO DO PEDIDO', 'ativo')).toBe('negociacao')
  })

  it('FOLLOW-UP → follow_up', () => {
    expect(mapEtapaAgendor('FOLLOW-UP', 'ativo')).toBe('follow_up')
  })

  it('Pós-Venda → follow_up', () => {
    expect(mapEtapaAgendor('Pós-Venda', 'ativo')).toBe('follow_up')
  })

  it('Amostra → amostra', () => {
    expect(mapEtapaAgendor('Amostra Enviada', 'ativo')).toBe('amostra')
  })

  it('Homologação → proposta', () => {
    expect(mapEtapaAgendor('Homologação', 'ativo')).toBe('proposta')
  })

  it('Cliente Ativo → follow_up', () => {
    expect(mapEtapaAgendor('Cliente Ativo', 'ativo')).toBe('follow_up')
    expect(mapEtapaAgendor('Carteira', 'ativo')).toBe('follow_up')
  })

  it('etapa desconhecida → prospecção (fallback)', () => {
    expect(mapEtapaAgendor('Etapa XYZ', 'ativo')).toBe('prospecção')
  })
})

// ─── mapCategoriaPerdaAgendor ───

describe('mapCategoriaPerdaAgendor', () => {
  it('preço/valor/caro → preco', () => {
    expect(mapCategoriaPerdaAgendor('Preço alto')).toBe('preco')
    expect(mapCategoriaPerdaAgendor('muito caro')).toBe('preco')
    expect(mapCategoriaPerdaAgendor('valor elevado')).toBe('preco')
  })

  it('prazo/demora → prazo', () => {
    expect(mapCategoriaPerdaAgendor('Prazo longo')).toBe('prazo')
    expect(mapCategoriaPerdaAgendor('demorou muito')).toBe('prazo')
  })

  it('qualidade/produto → qualidade', () => {
    expect(mapCategoriaPerdaAgendor('Qualidade ruim')).toBe('qualidade')
    expect(mapCategoriaPerdaAgendor('Produto inadequado')).toBe('qualidade')
  })

  it('concorrência → concorrencia', () => {
    expect(mapCategoriaPerdaAgendor('Perdeu para concorrente')).toBe('concorrencia')
  })

  it('sem resposta/retorno → sem_resposta', () => {
    expect(mapCategoriaPerdaAgendor('Sem resposta')).toBe('sem_resposta')
    expect(mapCategoriaPerdaAgendor('Não retornou contato')).toBe('sem_resposta')
  })

  it('motivo desconhecido → outro', () => {
    expect(mapCategoriaPerdaAgendor('Motivo desconhecido')).toBe('outro')
    expect(mapCategoriaPerdaAgendor('')).toBe('outro')
  })
})

// ─── sortCards ───

describe('sortCards', () => {
  it('por urgencia: critico > atencao > normal', () => {
    const critico = makeCliente({ id: 1, etapa: 'amostra', dataEntradaEtapa: daysAgo(46), score: 10 })
    const normal = makeCliente({ id: 2, etapa: 'prospecção', diasInativo: 0, score: 90, dataEntradaEtapa: daysAgo(1) })
    const atencao = makeCliente({ id: 3, etapa: 'amostra', dataEntradaEtapa: daysAgo(38), score: 50 })

    const sorted = sortCards([normal, critico, atencao], 'urgencia')
    expect(sorted[0].id).toBe(1) // critico
    expect(sorted[1].id).toBe(3) // atencao
    expect(sorted[2].id).toBe(2) // normal
  })

  it('por urgencia: mesma urgencia ordena por score desc', () => {
    const a = makeCliente({ id: 1, etapa: 'prospecção', score: 30, dataEntradaEtapa: daysAgo(1) })
    const b = makeCliente({ id: 2, etapa: 'prospecção', score: 80, dataEntradaEtapa: daysAgo(1) })
    const sorted = sortCards([a, b], 'urgencia')
    expect(sorted[0].id).toBe(2)
    expect(sorted[1].id).toBe(1)
  })

  it('por score: maior score primeiro', () => {
    const a = makeCliente({ id: 1, score: 30 })
    const b = makeCliente({ id: 2, score: 90 })
    const sorted = sortCards([a, b], 'score')
    expect(sorted[0].id).toBe(2)
  })

  it('por valor: maior valor primeiro', () => {
    const a = makeCliente({ id: 1, valorEstimado: 1000 })
    const b = makeCliente({ id: 2, valorEstimado: 50000 })
    const sorted = sortCards([a, b], 'valor')
    expect(sorted[0].id).toBe(2)
  })

  it('não muta o array original', () => {
    const arr = [makeCliente({ id: 1, score: 10 }), makeCliente({ id: 2, score: 90 })]
    const original = [...arr]
    sortCards(arr, 'score')
    expect(arr[0].id).toBe(original[0].id)
  })
})

// ─── buildNovoCicloCliente ───

describe('buildNovoCicloCliente', () => {
  it('copia dados base e incrementa cicloNumero', () => {
    const base = makeCliente({
      id: 1,
      razaoSocial: 'Empresa Alpha',
      contatoNome: 'João',
      cicloNumero: 2,
      vendedorId: 5,
    })
    const novo = buildNovoCicloCliente(base, 'proposta', 7)
    expect(novo.razaoSocial).toBe('Empresa Alpha')
    expect(novo.contatoNome).toBe('João')
    expect(novo.cicloNumero).toBe(3)
    expect(novo.novoCiclo).toBe(true)
    expect(novo.etapa).toBe('proposta')
    expect(novo.etapaAnterior).toBe('prospecção')
    // O novo ciclo fica com o dono da carteira (5), não com quem clicou (7).
    // Regressão: gerente aprovando pedido roubava o card do vendedor.
    expect(novo.vendedorId).toBe(5)
  })

  it('usa loggedUserId apenas quando o cliente não tem vendedor', () => {
    const base = makeCliente({ id: 1, vendedorId: undefined })
    const novo = buildNovoCicloCliente(base, 'proposta', 7)
    expect(novo.vendedorId).toBe(7)
  })

  it('copia CNPJ/CPF para o novo ciclo (pedido precisa do doc no Omie)', () => {
    const base = makeCliente({ id: 1, cnpj: '11.111.111/0001-11', cpf: '12345678901' })
    const novo = buildNovoCicloCliente(base, 'negociacao')
    expect(novo.cnpj).toBe('11.111.111/0001-11')
    expect(novo.cpf).toBe('12345678901')
  })

  it('reseta todos os status de ciclo anterior', () => {
    const base = makeCliente({
      id: 1,
      etapa: 'follow_up',
      statusFollowUp: 'concluido',
      statusAmostra: 'aprovada',
      resultadoAmostra: 'aprovada',
      statusEntrega: 'entregue',
      statusFaturamento: 'faturado',
      statusSatisfacao: 'satisfeito',
      notaSatisfacao: 5,
      feedbackSatisfacao: 'Ótimo',
      motivoReprovacao: 'Prazo',
      valorProposta: 10000,
      dataProposta: '2025-01-01',
      valorEstimado: 5000,
      omieStatusLogistico: 'entregue',
      omieCodigoRastreio: 'ABC123',
      omieNotaFiscal: '123',
      omieDataFaturamento: '2025-01-01',
      totalCompras: 5,
      dataUltimoPedido: '2025-01-01',
      dataProximaRecompra: '2025-02-01',
    })
    const novo = buildNovoCicloCliente(base, 'proposta')
    expect(novo.statusFollowUp).toBeUndefined()
    expect(novo.statusAmostra).toBeUndefined()
    expect(novo.resultadoAmostra).toBeUndefined()
    expect(novo.statusEntrega).toBeUndefined()
    expect(novo.statusFaturamento).toBeUndefined()
    expect(novo.statusSatisfacao).toBeUndefined()
    expect(novo.notaSatisfacao).toBeUndefined()
    expect(novo.feedbackSatisfacao).toBeUndefined()
    expect(novo.motivoReprovacao).toBeUndefined()
    expect(novo.valorProposta).toBeUndefined()
    expect(novo.dataProposta).toBeUndefined()
    expect(novo.valorEstimado).toBeUndefined()
    expect(novo.omieStatusLogistico).toBeUndefined()
    expect(novo.omieCodigoRastreio).toBeUndefined()
    expect(novo.omieNotaFiscal).toBeUndefined()
    expect(novo.omieDataFaturamento).toBeUndefined()
    expect(novo.totalCompras).toBeUndefined()
    expect(novo.dataUltimoPedido).toBeUndefined()
    expect(novo.dataProximaRecompra).toBeUndefined()
  })

  it('reseta motivo de perda e datas de ciclo anterior', () => {
    const base = makeCliente({
      id: 1,
      etapa: 'perdido',
      motivoPerda: 'Preço alto',
      categoriaPerda: 'preco',
      dataPerda: '2025-01-01',
      dataEnvioAmostra: '2025-01-01',
      dataResultadoAmostra: '2025-01-01',
      tentativaAmostra: 2,
    })
    const novo = buildNovoCicloCliente(base, 'proposta')
    expect(novo.motivoPerda).toBeUndefined()
    expect(novo.categoriaPerda).toBeUndefined()
    expect(novo.dataPerda).toBeUndefined()
    expect(novo.dataEnvioAmostra).toBeUndefined()
    expect(novo.dataResultadoAmostra).toBeUndefined()
    expect(novo.tentativaAmostra).toBe(0)
  })

  it('mantém contato e localização', () => {
    const base = makeCliente({
      id: 1,
      contatoTelefone: '(31) 99999-0000',
      contatoEmail: 'joao@alpha.com',
      enderecoCidade: 'Belo Horizonte',
      enderecoEstado: 'MG',
      segmento: 'Sorveteria',
    })
    const novo = buildNovoCicloCliente(base, 'proposta')
    expect(novo.contatoTelefone).toBe('(31) 99999-0000')
    expect(novo.contatoEmail).toBe('joao@alpha.com')
    expect(novo.enderecoCidade).toBe('Belo Horizonte')
    expect(novo.enderecoEstado).toBe('MG')
    expect(novo.segmento).toBe('Sorveteria')
  })

  it('permite extras sobrescreverem campos', () => {
    const base = makeCliente({ id: 1, etapa: 'follow_up' })
    const novo = buildNovoCicloCliente(base, 'negociacao', undefined, { valorProposta: 12345 })
    expect(novo.etapa).toBe('negociacao')
    expect(novo.valorProposta).toBe(12345)
  })

  it('inicia historicoEtapas vazio', () => {
    const base = makeCliente({ id: 1, historicoEtapas: [{ etapa: 'amostra', data: '2025-01-01' }] })
    const novo = buildNovoCicloCliente(base, 'proposta')
    expect(novo.historicoEtapas).toEqual([])
  })
})

describe('existeCardAtivoNoFunil (anti-duplicata de ciclo)', () => {
  it('não une empresas homônimas com documentos diferentes', () => {
    const origem = makeCliente({ cnpj: '11111111000111' })
    const outra = makeCliente({ id: 2, cnpj: '22222222000122', etapa: 'proposta' })
    expect(existeCardAtivoNoFunil([outra], origem)).toBe(false)
  })

  it('reconhece o mesmo documento mesmo que o nome tenha mudado', () => {
    const origem = makeCliente({ cnpj: '11.111.111/0001-11' })
    const outra = makeCliente({ id: 2, cnpj: '11111111000111', razaoSocial: 'Outro Nome', etapa: 'negociacao' })
    expect(existeCardAtivoNoFunil([outra], origem)).toBe(true)
  })

  it('normaliza acentos e espaços nos ciclos sem documento', () => {
    const origem = makeCliente({ razaoSocial: ' COMÉRCIO  PARIS ' })
    const outra = makeCliente({ id: 2, razaoSocial: 'comercio paris', etapa: 'proposta' })
    expect(existeCardAtivoNoFunil([outra], origem)).toBe(true)
  })

  it('não trata duas identidades vazias como a mesma empresa', () => {
    const origem = makeCliente({ razaoSocial: '' })
    const outra = makeCliente({ id: 2, razaoSocial: '', etapa: 'proposta' })
    expect(existeCardAtivoNoFunil([outra], origem)).toBe(false)
  })

  const base = { id: 1, razaoSocial: 'ACME LTDA', etapa: 'amostra', cnpj: '111' } as Cliente
  const clone = { id: 2, razaoSocial: 'ACME LTDA', etapa: 'amostra', cnpj: '' } as Cliente

  it('bloqueia novo ciclo quando já existe card em proposta', () => {
    const lista = [base, { id: 3, razaoSocial: 'ACME LTDA', etapa: 'proposta', cnpj: '' } as Cliente]
    expect(existeCardAtivoNoFunil(lista, clone)).toBe(true)
  })
  it('bloqueia quando card ativo está em negociacao', () => {
    const lista = [base, { id: 3, razaoSocial: 'acme ltda', etapa: 'negociacao', cnpj: '' } as Cliente]
    expect(existeCardAtivoNoFunil(lista, clone)).toBe(true)
  })
  it('permite novo ciclo quando card ativo é em outra etapa', () => {
    const lista = [base, { id: 3, razaoSocial: 'ACME LTDA', etapa: 'amostra', cnpj: '' } as Cliente]
    expect(existeCardAtivoNoFunil(lista, clone)).toBe(false)
  })
  it('ignora o próprio card e empresas diferentes', () => {
    const lista = [clone, { id: 3, razaoSocial: 'OUTRA EMPRESA', etapa: 'proposta', cnpj: '' } as Cliente]
    expect(existeCardAtivoNoFunil(lista, clone)).toBe(false)
  })
  it('ignora card arquivado como duplicata na regularização', () => {
    const lista = [base, { id: 3, razaoSocial: 'ACME LTDA', etapa: 'proposta', cnpj: '', arquivadoDuplicata: true } as Cliente]
    expect(existeCardAtivoNoFunil(lista, clone)).toBe(false)
  })
  it('reconhece mesma empresa pelo empresaFunilId mesmo sem nome/documento iguais', () => {
    const origem = { id: 1, razaoSocial: 'Nome Antigo', etapa: 'perdido', empresaFunilId: 10, cnpj: '' } as Cliente
    const ativo = { id: 2, razaoSocial: 'Nome Novo', etapa: 'proposta', empresaFunilId: 10, cnpj: '' } as Cliente
    expect(existeCardAtivoNoFunil([ativo], origem)).toBe(true)
  })
  it('card raiz usa o próprio id como empresaFunilId', () => {
    const origem = { id: 10, razaoSocial: 'X', etapa: 'perdido', cnpj: '' } as Cliente
    const ativo = { id: 2, razaoSocial: 'Y', etapa: 'proposta', empresaFunilId: 10, cnpj: '' } as Cliente
    expect(existeCardAtivoNoFunil([ativo], origem)).toBe(true)
  })
})

describe('travas aprovadas do funil', () => {
  const empresa = { razaoSocial: 'ACME LTDA', cnpj: '11.111.111/0001-11' }

  it('bloqueia dois cards abertos em Leads da mesma empresa', () => {
    const novoLead = makeCliente({ ...empresa, etapa: 'lead' })
    const leadExistente = makeCliente({ ...empresa, id: 2, etapa: 'lead' })
    expect(buscarConflitoCardUnico([leadExistente], novoLead, 'lead')).toBe(leadExistente)
  })

  it('permite coexistência aprovada entre Amostra e Proposta/Negociação', () => {
    const amostra = makeCliente({ ...empresa, etapa: 'amostra' })
    const proposta = makeCliente({ ...empresa, id: 2, etapa: 'proposta' })
    expect(buscarConflitoCardUnico([amostra], proposta, 'proposta')).toBeUndefined()
    expect(buscarConflitoCardUnico([proposta], amostra, 'amostra')).toBeUndefined()
  })

  it('mantém conflito comercial entre Prospecção, Proposta e Negociação', () => {
    const novo = makeCliente({ ...empresa, etapa: 'prospecção' })
    const negociacao = makeCliente({ ...empresa, id: 2, etapa: 'negociacao' })
    expect(buscarConflitoCardUnico([negociacao], novo, 'prospecção')).toBe(negociacao)
  })

  it('detecta amostra operacional pendente e ignora BON comercial/cancelado', () => {
    const card = makeCliente({ id: 10, etapa: 'amostra', statusAmostra: 'em_teste' })
    const pedido = { clienteId: 10, tipo: 'bonificacao', numero: 'PED-1', status: 'enviado' } as Pedido
    expect(isAmostraPendenteResultado(card, [pedido])).toBe(true)
    expect(isAmostraPendenteResultado({ ...card, resultadoAmostra: 'aprovada' }, [pedido])).toBe(false)
    expect(isAmostraPendenteResultado({ ...card, statusAmostra: undefined }, [{ ...pedido, numero: 'BON-1' }])).toBe(false)
    expect(isAmostraPendenteResultado({ ...card, statusAmostra: undefined }, [{ ...pedido, status: 'cancelado' }])).toBe(false)
  })

  it('reconhece desfechos legítimos de saída da Amostra', () => {
    const card = makeCliente({ id: 10, etapa: 'amostra', statusAmostra: 'em_teste' })
    expect(isSaidaAmostraDesfechoPermitida(card, 'prospecção', { resultadoAmostra: 'reprovada' })).toBe(true)
    expect(isSaidaAmostraDesfechoPermitida(card, 'amostra_perdida', { motivoReprovacao: 'Amostra não recebida' })).toBe(true)
    expect(isSaidaAmostraDesfechoPermitida({ ...card, statusAmostra: 'cancelamento_pendente' }, 'prospecção')).toBe(true)
    expect(isSaidaAmostraDesfechoPermitida(card, 'prospecção')).toBe(false)
  })
})
