export type OmieStatusTone = 'amber' | 'yellow' | 'blue' | 'green-light' | 'green' | 'neutral'

export interface OmieStatusDisplay {
  key: string
  label: string
  classes: string
  tone: OmieStatusTone
  recognized: boolean
  raw: string
}

const amber = 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
const yellow = 'bg-yellow-100 text-yellow-800 border border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/30'
const blue = 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
const greenLight = 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25'
const green = 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/35'
const neutral = 'bg-gray-100 text-gray-600 border border-gray-200 dark:bg-white/[0.06] dark:text-gray-300 dark:border-white/[0.10]'

const STATUS_DISPLAY: Record<string, Omit<OmieStatusDisplay, 'recognized' | 'raw'>> = {
  analise_financeiro: { key: 'analise_financeiro', label: 'Análise Financeira', classes: amber, tone: 'amber' },
  faturar: { key: 'faturar', label: 'Faturar', classes: yellow, tone: 'yellow' },
  separado_no_estoque: { key: 'separado_no_estoque', label: 'Separado no Estoque', classes: yellow, tone: 'yellow' },
  faturado: { key: 'faturado', label: 'Faturado', classes: blue, tone: 'blue' },
  coletado: { key: 'coletado', label: 'Coletado', classes: greenLight, tone: 'green-light' },
  entregue: { key: 'entregue', label: 'Entregue', classes: green, tone: 'green' },
  cancelado: { key: 'cancelado', label: 'Cancelado', classes: neutral, tone: 'neutral' },
  estornado: { key: 'estornado', label: 'Estornado', classes: neutral, tone: 'neutral' },
  desconhecido: { key: 'desconhecido', label: 'Desconhecido', classes: neutral, tone: 'neutral' },
}

/**
 * TABELA APROVADA (item 6 — fonte: ListarEtapasFaturamento da DMS, nomes customizados):
 *   código 10 "Pedidos"             → Análise Financeira
 *   código 20 "Faturar"             → Faturar
 *   código 50 "Separado no Estoque" → Separado no Estoque
 *   código 60 "Faturado"            → Faturado
 *   código 70 "Coletado"            → Coletado
 *   código 80 "Entregue"            → Entregue
 *   00/90/99 = cancelado/proposta (inativos); 30/40 não existem no kanban de pedidos.
 * A tradução primária é PELO NOME da etapa (se o nome customizado mudar no Omie,
 * o CRM segue o nome); o código numérico é fallback para nomes desconhecidos.
 */
export const OMIE_NUMERIC_ETAPA_TO_STATUS: Record<string, string> = {
  '10': 'analise_financeiro',
  '20': 'faturar',
  '50': 'separado_no_estoque',
  '60': 'faturado',
  '70': 'coletado',
  '80': 'entregue',
  '00': 'cancelado',
  '90': 'cancelado',
  '99': 'cancelado',
}

/** Nome customizado da etapa na DMS (normalizado) → status canônico CRM */
export const OMIE_ETAPA_NOME_TO_STATUS: Record<string, string> = {
  pedidos: 'analise_financeiro',
  pedido_de_venda: 'analise_financeiro',
  analise_financeira: 'analise_financeiro',
  analise_financeiro: 'analise_financeiro',
  faturar: 'faturar',
  separado_no_estoque: 'separado_no_estoque',
  separar_estoque: 'separado_no_estoque',
  faturado: 'faturado',
  coletado: 'coletado',
  entrega: 'coletado',
  entregue: 'entregue',
  proposta: 'cancelado',
}

/** Valores canônicos/legados que o CRM já persistiu em pedidos.omie_status. */
export const OMIE_LEGACY_STATUS_TO_STATUS: Record<string, string> = {
  enviado: 'analise_financeiro',
  pedido_aprovado: 'analise_financeiro',
  analise_financeiro: 'analise_financeiro',
  analise_financeira: 'analise_financeiro',
  em_producao: 'faturar',
  a_faturar: 'faturar',
  faturar: 'faturar',
  separado_no_estoque: 'separado_no_estoque',
  faturado: 'faturado',
  expedido: 'coletado',
  em_transito: 'coletado',
  coletado: 'coletado',
  entregue: 'entregue',
  cancelado: 'cancelado',
  estornado: 'estornado',
  nao_encontrado: 'desconhecido',
  pendente: 'desconhecido',
  desconhecido: 'desconhecido',
}

function normalizeStatus(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s\-/.]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

/**
 * Resolve qualquer forma já vista no banco (etapa numérica bruta, status
 * canônico legado ou texto normalizado) para o único selo visual do Omie.
 * Valores ausentes ou não reconhecidos viram o selo neutro "Desconhecido".
 */
export function getOmieStatusDisplay(rawStatus?: string | null): OmieStatusDisplay {
  const raw = String(rawStatus ?? '').trim()
  const numericKey = OMIE_NUMERIC_ETAPA_TO_STATUS[raw]
  const normalized = normalizeStatus(raw)
  const key = numericKey
    || OMIE_ETAPA_NOME_TO_STATUS[normalized]
    || OMIE_LEGACY_STATUS_TO_STATUS[normalized]
    || STATUS_DISPLAY[normalized]?.key
    || 'desconhecido'
  const display = STATUS_DISPLAY[key] || STATUS_DISPLAY.desconhecido

  return {
    ...display,
    recognized: key !== 'desconhecido',
    raw,
  }
}

/**
 * FONTE ÚNICA (item 6): resolve o selo Omie de um PEDIDO do CRM.
 * Prioridade: nome customizado da etapa (omieEtapaNome) → código bruto da
 * etapa (omieEtapa) → status canônico gravado (omieStatus).
 * Todos os pontos de exibição (aba Pedidos, card do funil, ficha, ERP view)
 * devem usar esta função para nunca divergirem.
 */
export function getOmiePedidoDisplay(pedido: {
  omieEtapaNome?: string | null
  omieEtapa?: string | null
  omieStatus?: string | null
}): OmieStatusDisplay {
  const nome = String(pedido.omieEtapaNome ?? '').trim()
  if (nome) {
    const key = OMIE_ETAPA_NOME_TO_STATUS[normalizeStatus(nome)]
    if (key) {
      const display = STATUS_DISPLAY[key] || STATUS_DISPLAY.desconhecido
      return { ...display, recognized: key !== 'desconhecido', raw: nome }
    }
  }
  const etapa = String(pedido.omieEtapa ?? '').trim()
  if (etapa) {
    const byCodigo = getOmieStatusDisplay(etapa)
    if (byCodigo.recognized) return byCodigo
  }
  return getOmieStatusDisplay(pedido.omieStatus)
}
