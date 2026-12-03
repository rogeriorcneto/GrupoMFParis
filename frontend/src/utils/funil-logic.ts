import type { Cliente, Pedido } from '../types'

export const prazosEtapa: Record<string, number> = { amostra: 45, proposta: 60, negociacao: 45, follow_up: 60 }

/**
 * Perdas técnicas geradas pela regularização de duplicatas não são perdas comerciais:
 * ficam no card para auditoria, mas devem ser excluídas de indicadores, motivos e conversão.
 */
export function isPerdaDuplicadoEncerrado(c: Pick<Cliente, 'etapa' | 'motivoPerda' | 'categoriaPerda'>): boolean {
  return c.etapa === 'perdido' && (
    (c.motivoPerda || '').startsWith('Duplicado — encerrado') ||
    c.categoriaPerda === 'duplicado'
  )
}

/**
 * Cria um objeto Cliente "limpo" para um novo ciclo de vendas.
 * Copia apenas os dados base do cliente e reseta todos os status/datas do ciclo anterior.
 */
export function buildNovoCicloCliente(
  cliente: Cliente,
  etapaDestino: string,
  loggedUserId?: number,
  extras: Partial<Cliente> = {}
): Omit<Cliente, 'id'> {
  const now = new Date().toISOString()
  return {
    // Dados base (identidade do cliente)
    razaoSocial: cliente.razaoSocial,
    nomeFantasia: cliente.nomeFantasia,
    // CNPJ/CPF copiados: índice único agora é só para cards de origem
    // (origem_ciclo_id IS NULL) — ciclo novo precisa do doc para o Omie
    cnpj: cliente.cnpj,
    cpf: cliente.cpf,
    inscricaoEstadual: cliente.inscricaoEstadual,
    contatoNome: cliente.contatoNome,
    contatoTelefone: cliente.contatoTelefone,
    contatoCelular: cliente.contatoCelular,
    contatoTelefoneFixo: cliente.contatoTelefoneFixo,
    contatoEmail: cliente.contatoEmail,
    endereco: cliente.endereco,
    enderecoRua: cliente.enderecoRua,
    enderecoNumero: cliente.enderecoNumero,
    enderecoComplemento: cliente.enderecoComplemento,
    enderecoBairro: cliente.enderecoBairro,
    enderecoCidade: cliente.enderecoCidade,
    enderecoEstado: cliente.enderecoEstado,
    enderecoCep: cliente.enderecoCep,
    cnpj2: cliente.cnpj2,
    enderecoRua2: cliente.enderecoRua2,
    enderecoNumero2: cliente.enderecoNumero2,
    enderecoComplemento2: cliente.enderecoComplemento2,
    enderecoBairro2: cliente.enderecoBairro2,
    enderecoCidade2: cliente.enderecoCidade2,
    enderecoEstado2: cliente.enderecoEstado2,
    enderecoCep2: cliente.enderecoCep2,
    cnaePrimario: cliente.cnaePrimario,
    cnaeSecundario: cliente.cnaeSecundario,
    redesSociais: cliente.redesSociais,
    whatsapp: cliente.whatsapp,
    omieCodigo: cliente.omieCodigo,
    // agendorCodigo não é copiado: código de importação único do card original
    agendorCodigo: undefined,
    instagram: cliente.instagram,
    facebook: cliente.facebook,
    linkedin: cliente.linkedin,
    website: cliente.website,
    contatoFinanceiroNome: cliente.contatoFinanceiroNome,
    contatoFinanceiroTelefone: cliente.contatoFinanceiroTelefone,
    contatoComprasNome: cliente.contatoComprasNome,
    contatoComprasTelefone: cliente.contatoComprasTelefone,
    produtosInteresse: cliente.produtosInteresse,
    produtosQuantidadesMensais: cliente.produtosQuantidadesMensais,
    segmento: cliente.segmento,
    classeCliente: cliente.classeCliente,
    localizacao: cliente.localizacao,
    origemLead: cliente.origemLead,
    statusCliente: cliente.statusCliente,
    grupoEconomicoId: cliente.grupoEconomicoId,
    descricao: cliente.descricao,
    latitude: cliente.latitude,
    longitude: cliente.longitude,

    // Controle de ciclo
    etapa: etapaDestino,
    etapaAnterior: cliente.etapa,
    novoCiclo: true,
    cicloNumero: (cliente.cicloNumero || 1) + 1,
    empresaFunilId: cliente.empresaFunilId || cliente.id,
    origemCicloId: cliente.id,
    dataEntradaEtapa: now,
    historicoEtapas: [],

    // Estado do funil resetado
    score: cliente.score,
    diasInativo: 0,
    valorEstimado: undefined,
    ultimaInteracao: now.split('T')[0],
    dataEnvioAmostra: undefined,
    statusAmostra: undefined,
    dataHomologacao: undefined,
    proximoPedidoPrevisto: undefined,
    valorProposta: undefined,
    dataProposta: undefined,
    statusEntrega: undefined,
    dataEntregaPrevista: undefined,
    dataEntregaRealizada: undefined,
    statusFaturamento: undefined,
    dataUltimoPedido: undefined,
    motivoPerda: undefined,
    categoriaPerda: undefined,
    dataPerda: undefined,
    resultadoAmostra: undefined,
    dataResultadoAmostra: undefined,
    motivoReprovacao: undefined,
    statusFollowUp: undefined,
    statusSatisfacao: undefined,
    notaSatisfacao: undefined,
    feedbackSatisfacao: undefined,
    cicloRecompra: cliente.cicloRecompra,
    dataProximaRecompra: undefined,
    totalCompras: undefined,
    omieStatusLogistico: undefined,
    omieCodigoRastreio: undefined,
    omieNotaFiscal: undefined,
    omieDataFaturamento: undefined,
    tentativaAmostra: 0,
    whatsappValido: cliente.whatsappValido,
    // whatsappJid/validadoEm não são copiados: identificador único da sessão WhatsApp do card original
    whatsappJid: undefined,
    whatsappValidadoEm: undefined,
    googlePlaceId: undefined,
    googleRating: cliente.googleRating,
    googleReviews: cliente.googleReviews,
    dataUltimaAmostra: undefined,
    dataUltimaVenda: undefined,
    motivoInativacao: undefined,
    dataInativacao: undefined,
    inativadoPor: undefined,
    inativadoPorAbandono: undefined,

    // Vendedor responsável: o novo ciclo continua com o dono da carteira.
    // loggedUserId é só fallback — quem clica (ex.: gerente aprovando pedido)
    // não pode roubar o card do vendedor do cliente (bug do card duplicado).
    vendedorId: cliente.vendedorId || loggedUserId,

    // Extras podem sobrescrever qualquer coisa acima
    ...extras,
  }
}

export function diasDesde(dateStr?: string): number {
  if (!dateStr) return 0
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
}

export function getCardUrgencia(cliente: Cliente): 'normal' | 'atencao' | 'critico' {
  const dias = diasDesde(cliente.dataEntradaEtapa)
  const prazo = prazosEtapa[cliente.etapa]
  if (prazo) {
    if (dias >= prazo) return 'critico'
    if (dias >= prazo * 0.83) return 'atencao'
  }
  if ((cliente.diasInativo || 0) > 14) return 'atencao'
  return 'normal'
}

export function getNextAction(cliente: Cliente, freteAmostra?: string, pedidoAmostraStatus?: string | null): { text: string; color: string } | null {
  const diasInativo = cliente.diasInativo || 0
  const diasEtapa = diasDesde(cliente.dataEntradaEtapa)
  switch (cliente.etapa) {
    case 'prospecção':
      if (diasInativo >= 5) return { text: '🚨 URGENTE: sem contato há ' + diasInativo + 'd — lead será devolvido!', color: 'text-red-600' }
      if (diasInativo >= 3) return { text: '📞 Ligar agora — inativo há ' + diasInativo + 'd (prazo: 5d)', color: 'text-orange-600' }
      if (diasInativo > 1) return { text: '💬 Enviar WhatsApp de contato', color: 'text-blue-600' }
      return { text: '📧 Enviar apresentação', color: 'text-green-600' }
    case 'amostra': {
      const sub = cliente.statusAmostra
      if (sub === 'solicitada') {
        // Selo "Aguardando aprovação gerente" só quando o pedido de amostra está DE FATO
        // na fila de Aprovação de Pedidos (mesma condição da fila: status 'enviado').
        // Quando o chamador informa o status do pedido de bonificação mais recente e ele
        // não é 'enviado', o statusAmostra do card ficou travado (ex.: pedido já aprovado/
        // recusado) — exibe o estado real em vez de mentir a fila. Se o status não foi
        // informado (undefined), mantém o comportamento antigo por compatibilidade.
        if (pedidoAmostraStatus === undefined || pedidoAmostraStatus === null || pedidoAmostraStatus === 'enviado') {
          return { text: '⏳ Aguardando aprovação gerente', color: 'text-yellow-600' }
        }
        if (pedidoAmostraStatus === 'confirmado') {
          if ((freteAmostra || '').toUpperCase() === 'VISITA') return { text: 'Aguardando resultado', color: 'text-blue-600' }
          return { text: 'Aguardando faturamento', color: 'text-blue-600' }
        }
        if (pedidoAmostraStatus === 'recusado' || pedidoAmostraStatus === 'cancelado') {
          return { text: '❌ Amostra não aprovada — verificar pedido', color: 'text-red-600' }
        }
      }
      if (sub === 'aguardando_gerente') return { text: '👤 Gerente precisa aprovar', color: 'text-orange-600' }
      if (sub === 'liberada') {
        // Item D.10 (lote 30/11): amostra VISITA é entregue pelo vendedor e não passa por faturamento.
        if ((freteAmostra || '').toUpperCase() === 'VISITA') return { text: 'Aguardando resultado', color: 'text-blue-600' }
        return { text: 'Aguardando faturamento', color: 'text-blue-600' }
      }
      if (sub === 'coletada') return { text: '🚚 Amostra em trânsito', color: 'text-blue-600' }
      if (sub === 'entregue') return { text: '🔬 Aguardar teste do cliente', color: 'text-gray-500' }
      if (sub === 'em_teste') {
        if (diasEtapa >= 40) return { text: '🚨 Cobrar resultado URGENTE (45d)', color: 'text-red-600' }
        if (diasEtapa >= 25) return { text: '📞 Follow-up resultado amostra', color: 'text-orange-600' }
        return { text: '⏳ Em teste — aguardar resultado', color: 'text-gray-500' }
      }
      if (diasEtapa >= 40) return { text: '🚨 Cobrar retorno URGENTE', color: 'text-red-600' }
      if (diasEtapa >= 20) return { text: '📞 Follow-up da amostra', color: 'text-orange-600' }
      return { text: '⏳ Aguardar avaliação', color: 'text-gray-500' }
    }
    case 'proposta':
      if (diasEtapa >= 50) return { text: '🚨 Enviar proposta URGENTE (' + (60 - diasEtapa) + 'd restantes!)', color: 'text-red-600' }
      if (diasEtapa >= 30) return { text: '📞 Follow-up da proposta — ' + (60 - diasEtapa) + 'd restantes', color: 'text-orange-600' }
      return { text: '📝 Preparar proposta comercial', color: 'text-blue-600' }
    case 'negociacao':
      if (cliente.statusFollowUp === 'aguardando_aprovacao_gerente') return { text: '⏳ Aguardando aprovação', color: 'text-amber-600' }
      if (diasEtapa >= 35) return { text: '🚨 Cobrar resposta proposta', color: 'text-red-600' }
      if (diasEtapa >= 14) return { text: '📞 Follow-up negociação', color: 'text-orange-600' }
      return { text: '💬 Aguardar decisão', color: 'text-gray-500' }
    case 'follow_up': {
      const sub = cliente.statusFollowUp
      if (sub === 'aguardando_aprovacao_gerente') return { text: '⏳ Aguardando aprovação da gerência', color: 'text-amber-600' }
      if (sub === 'pedido_aprovado') return { text: '🏭 Aguardando produção', color: 'text-blue-600' }
      if (sub === 'em_producao') return { text: '🏭 Em produção', color: 'text-blue-600' }
      if (sub === 'faturado') return { text: '📄 Faturado — aguardar expedição', color: 'text-blue-600' }
      if (sub === 'expedido') return { text: 'Expedido — em trânsito', color: 'text-blue-600' }
      if (sub === 'entregue') return { text: '📋 Entregue — avaliar satisfação', color: 'text-green-600' }
      if (sub === 'satisfacao_pendente') return { text: '⭐ Coletar feedback do cliente', color: 'text-purple-600' }
      if (sub === 'concluido') return { text: '✅ Ciclo concluído — acompanhar recompra', color: 'text-green-600' }
      if (sub === 'cancelado') return { text: '❌ Pedido cancelado no Omie — verificar motivo', color: 'text-red-600' }
      if (diasEtapa >= 50) return { text: '📦 Follow-up parado há ' + diasEtapa + 'd', color: 'text-red-600' }
      return { text: '📦 Acompanhar logística', color: 'text-blue-600' }
    }
    case 'lead': {
      const diasLead = diasDesde(cliente.dataEntradaEtapa)
      if (diasLead >= 3) return { text: '🚨 Lead há ' + diasLead + 'd sem vendedor! Atribuir agora.', color: 'text-red-600' }
      if (diasLead >= 2) return { text: '⚠️ Lead há ' + diasLead + 'd — atribuir vendedor (prazo: 3d)', color: 'text-orange-600' }
      return { text: '📋 Avaliar e encaminhar para prospecção', color: 'text-blue-600' }
    }
    case 'amostra_perdida': {
      const tentativa = cliente.tentativaAmostra || 0
      if (tentativa >= 2) return { text: '❌ Sem mais tentativas — mover para Perdido', color: 'text-red-600' }
      return { text: '🔄 2ª tentativa disponível — reenviar amostra', color: 'text-amber-600' }
    }
    case 'inativo': {
      const diasIn = cliente.diasInativo || 0
      if (diasIn >= 180) return { text: 'Inativo há ' + diasIn + 'd — avaliar descarte', color: 'text-red-600' }
      if (diasIn >= 120) return { text: '📞 Tentar reativação urgente', color: 'text-orange-600' }
      return { text: '📋 Avaliar reativação — inativo há ' + diasIn + 'd', color: 'text-blue-600' }
    }
    case 'perdido': {
      const diasPerdido = diasDesde(cliente.dataPerda)
      if (diasPerdido >= 60) return { text: '🔄 Pronto para reconquista!', color: 'text-green-600' }
      if (diasPerdido >= 45) return { text: '⏳ Reconquista em ' + (60 - diasPerdido) + 'd', color: 'text-blue-600' }
      return null
    }
    default: return null
  }
}

export function mapEtapaAgendor(etapa: string, status: string): string {
  const s = status.toLowerCase().trim()
  if (s === 'perdido' || s === 'lost') return 'perdido'
  const e = etapa.toLowerCase().trim()
  if (e.includes('contato') || e.includes('prospec')) return 'prospecção'
  if (e.includes('proposta')) return 'proposta'
  if (e.includes('negocia')) return 'negociacao'
  if (e.includes('envio') || e.includes('pedido')) return 'negociacao'
  if (e.includes('follow') || e.includes('pós') || e.includes('pos')) return 'follow_up'
  if (e.includes('amostra')) return 'amostra'
  if (e.includes('homolog')) return 'proposta'
  if (e.includes('ativo') || e.includes('carteira')) return 'follow_up'
  return 'prospecção'
}

export function mapCategoriaPerdaAgendor(motivo: string): Cliente['categoriaPerda'] {
  const m = motivo.toLowerCase()
  if (m.includes('preço') || m.includes('preco') || m.includes('valor') || m.includes('caro')) return 'preco'
  if (m.includes('prazo') || m.includes('demor') || m.includes('tempo')) return 'prazo'
  if (m.includes('qualidade') || m.includes('produto')) return 'qualidade'
  if (m.includes('concorr')) return 'concorrencia'
  if (m.includes('resposta') || m.includes('retorno') || m.includes('contato')) return 'sem_resposta'
  return 'outro'
}

export function sortCards(
  cards: Cliente[],
  sortBy: 'urgencia' | 'score' | 'valor' | 'antigo' | 'recente',
): Cliente[] {
  return [...cards].sort((a, b) => {
    if (sortBy === 'urgencia') {
      const urgOrder = { critico: 0, atencao: 1, normal: 2 }
      const diff = urgOrder[getCardUrgencia(a)] - urgOrder[getCardUrgencia(b)]
      if (diff !== 0) return diff
      return (b.score || 0) - (a.score || 0)
    }
    if (sortBy === 'score') return (b.score || 0) - (a.score || 0)
    if (sortBy === 'antigo') {
      const da = a.dataEntradaEtapa ? new Date(a.dataEntradaEtapa).getTime() : 0
      const db2 = b.dataEntradaEtapa ? new Date(b.dataEntradaEtapa).getTime() : 0
      return da - db2
    }
    if (sortBy === 'recente') {
      const da = a.dataEntradaEtapa ? new Date(a.dataEntradaEtapa).getTime() : 0
      const db2 = b.dataEntradaEtapa ? new Date(b.dataEntradaEtapa).getTime() : 0
      return db2 - da
    }
    return (b.valorEstimado || 0) - (a.valorEstimado || 0)
  })
}

/**
 * Identidade da empresa no funil: clones de ciclo nascem sem cnpj
 * (índice único), então a chave é a razão social normalizada.
 */
export function chaveClienteFunil(c: Pick<Cliente, 'razaoSocial' | 'cnpj'>): string {
  return c.razaoSocial.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ') || (c.cnpj || '').replace(/\D/g, '')
}

export function mesmaEmpresaNoFunil(a: Cliente, b: Cliente): boolean {
  if (String(a.id) === String(b.id)) return true
  if (String(a.empresaFunilId || a.id) === String(b.empresaFunilId || b.id)) return true
  const documentoA = (a.cnpj || a.cpf || '').replace(/\D/g, '')
  const documentoB = (b.cnpj || b.cpf || '').replace(/\D/g, '')
  if (documentoA && documentoB) return documentoA === documentoB
  if (a.omieCodigo && b.omieCodigo) return String(a.omieCodigo) === String(b.omieCodigo)
  const chave = chaveClienteFunil(a)
  return Boolean(chave) && chave === chaveClienteFunil(b)
}

/**
 * Regra: só pode haver 1 card ativo (proposta/negociacao) por empresa.
 * Usado como guard antes de qualquer criação de novo ciclo.
 */
export function existeCardAtivoNoFunil(lista: Cliente[], cliente: Cliente, etapas = ['proposta', 'negociacao']): boolean {
  return lista.some(c => !c.arquivadoDuplicata && c.id !== cliente.id && etapas.includes(c.etapa) && mesmaEmpresaNoFunil(c, cliente))
}

/**
 * Matriz oficial de unicidade/coexistência do funil.
 *
 * - lead conflita com lead/prospecção/proposta/negociação (CNPJ completo, nos dois sentidos);
 * - prospecção conflita com prospecção/amostra/proposta/negociação;
 * - amostra conflita com prospecção/amostra, mas pode coexistir com proposta/negociação
 *   (exceção aprovada da Correção 4 — trilha técnica paralela à venda);
 * - proposta/negociação conflitam com prospecção/proposta/negociação, mas coexistem
 *   com amostra e com follow-up (pós-venda/ciclo anterior);
 * - follow_up e etapas encerradas não participam da trava de card único.
 */
export function etapasConflitoCardUnico(etapaDestino?: string): string[] {
  switch (etapaDestino) {
    // Decisão 7 (lote dez/2026): Leads entra na conferência nos dois sentidos —
    // o mesmo CNPJ completo não pode ter dois cards abertos em Leads/Prospecção/
    // Proposta/Negociação, seja na mesma coluna ou em colunas diferentes.
    case 'lead': return ['lead', 'prospecção', 'proposta', 'negociacao']
    case 'prospecção': return ['lead', 'prospecção', 'amostra', 'proposta', 'negociacao']
    case 'amostra': return ['prospecção', 'amostra']
    case 'proposta':
    case 'negociacao': return ['lead', 'prospecção', 'proposta', 'negociacao']
    default: return []
  }
}

export function buscarConflitoCardUnico(
  lista: Cliente[],
  cliente: Cliente,
  etapaDestino: string,
  excluirId: number | undefined = cliente.id,
): Cliente | undefined {
  const etapas = etapasConflitoCardUnico(etapaDestino)
  if (etapas.length === 0) return undefined
  return lista.find(c => !c.arquivadoDuplicata && String(c.id) !== String(excluirId) && etapas.includes(c.etapa) && mesmaEmpresaNoFunil(c, cliente))
}

function normalizarTextoRegra(t?: string): string {
  return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
}

/** Pedido operacional de amostra; pedidos BON-* são bonificações comerciais, não a trilha de amostra. */
export function pedidoEhAmostraOperacional(p: Pick<Pedido, 'tipo' | 'numero' | 'status'>): boolean {
  if (p.tipo !== 'bonificacao') return false
  if ((p.numero || '').toUpperCase().startsWith('BON-')) return false
  return p.status !== 'cancelado'
}

/**
 * Amostra pendente de resultado: card ainda na coluna Amostra, sem resultado gravado,
 * com pedido operacional de amostra ativo ou dados de envio/status da trilha.
 */
export function isAmostraPendenteResultado(cliente: Cliente, pedidos: Pedido[] = []): boolean {
  if (cliente.etapa !== 'amostra' || cliente.resultadoAmostra) return false
  const temPedidoAmostra = pedidos.some(p => p.clienteId === cliente.id && pedidoEhAmostraOperacional(p))
  return temPedidoAmostra || Boolean(cliente.statusAmostra || cliente.dataEnvioAmostra)
}

/**
 * Desfechos legítimos do ciclo de amostra. Eles encerram/movem o card porque a amostra
 * já teve desfecho operacional — não são bypass da trava:
 * - resultado aprovado/reprovado registrado (inclusive avaliação por item);
 * - amostra perdida/não recebida/cancelada, sinalizada no motivo de reprovação;
 * - cancelamento de envio já pendente e aprovado pelo gerente, voltando à Prospecção.
 */
export function isSaidaAmostraDesfechoPermitida(
  cliente: Cliente,
  toStage: string,
  extras: Partial<Cliente> = {},
): boolean {
  if (extras.resultadoAmostra) return true
  const motivo = normalizarTextoRegra(extras.motivoReprovacao)
  if (toStage === 'amostra_perdida' && motivo && (
    motivo.includes('nao receb') || motivo.includes('perdida') || motivo.includes('cancelad')
  )) return true
  if (cliente.statusAmostra === 'cancelamento_pendente' && ['prospecção', 'amostra_perdida', 'perdido'].includes(toStage)) return true
  return false
}
