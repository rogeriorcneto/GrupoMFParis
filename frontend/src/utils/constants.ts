export const stageLabels: Record<string, string> = {
  'lead': 'Leads',
  'prospecção': 'Prospecção',
  'amostra': 'Amostra',
  'amostra_perdida': 'Amostra Finalizada',
  'proposta': 'Proposta',
  'negociacao': 'Negociação',
  'follow_up': 'Follow-up',
  'inativo': 'Clientes Inativos',
  'perdido': 'Perdido'
}

export const transicoesPermitidas: Record<string, string[]> = {
  'lead': ['prospecção'],
  'prospecção': ['amostra', 'proposta'],
  'amostra': ['amostra_perdida'],
  'amostra_perdida': ['amostra', 'perdido'],
  'proposta': ['amostra', 'negociacao', 'perdido'],
  'negociacao': ['follow_up', 'perdido', 'amostra'],
  'follow_up': [],
  'inativo': ['prospecção', 'proposta'],
  'perdido': ['prospecção', 'proposta']
}

export const subStatusAmostra = [
  'solicitada', 'aguardando_gerente', 'liberada', 'coletada', 'entregue', 'em_teste', 'aprovada', 'reprovada', 'cancelamento_pendente'
] as const

export const subStatusFollowUp = [
  'aguardando_aprovacao_gerente', 'pedido_aprovado', 'em_producao', 'faturado', 'expedido', 'entregue', 'satisfacao_pendente', 'concluido', 'cancelado'
] as const

export const subStatusAmostraLabels: Record<string, string> = {
  'solicitada': 'Solicitada',
  'aguardando_gerente': 'Aguardando Gerente',
  'liberada': 'Liberada',
  'coletada': 'Coletada',
  'entregue': 'Entregue',
  'em_teste': 'Em Teste',
  'aprovada': 'Aprovada',
  'reprovada': 'Reprovada',
  'cancelamento_pendente': 'Cancelamento Pendente',
}

export const subStatusFollowUpLabels: Record<string, string> = {
  'aguardando_aprovacao_gerente': 'Aguardando Aprov. Gerência',
  'pedido_aprovado': 'Aguardando Faturamento',
  'em_producao': 'Em Produção',
  'faturado': 'Faturado',
  'expedido': 'Expedido',
  'entregue': 'Entregue',
  'satisfacao_pendente': 'Satisfação Pendente',
  'concluido': 'Finalizado',
  'novo_ciclo_iniciado': 'Novo Ciclo Iniciado',
  'cancelado': 'Cancelado (Omie)',
}

// Item 6: o mapa de etapas Omie foi centralizado em utils/omieStatus.ts
// (tradução por NOME da etapa com fallback por código — tabela aprovada).
// Os mapas duplicados omieEtapaLabels/labelOmieEtapa foram removidos (estavam mortos/divergentes).
