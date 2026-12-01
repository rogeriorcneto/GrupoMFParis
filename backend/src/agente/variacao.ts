// ============================================================
// Motor de variação — mensagens SEMPRE diferentes (spec Fase 2).
// Sorteia ângulo/estilo/tamanho/convite por lead; verifica
// similaridade (Jaccard de n-gramas + primeiras 8 palavras)
// contra as últimas mensagens do agente. Nunca spintax.
// ============================================================

import type { AgenteIA, AgenteLead, VariacaoEscolhida } from './types.js'

export const ANGULOS = [
  'dor_segmento',        // dor típica do segmento do lead
  'referencia_local',    // referência à cidade/região
  'pergunta_aberta',     // abre com pergunta genuína
  'observacao_empresa',  // observação específica sobre a empresa
  'cadastravel',         // gancho "vi que vocês são..." (dado cadastral)
] as const

export const ESTILOS = [
  'direto_consultivo',   // curto, vai ao ponto
  'curioso',             // tom de descoberta
  'formal_leve',         // respeitoso sem ser engessado
] as const

export const TAMANHOS = ['curto', 'medio'] as const   // 1-2 linhas | 3-4 linhas

export const CONVITES = [
  'pergunta_simples',    // "faz sentido conversarmos?"
  'oferta_horario',      // "tem 10 min essa semana?"
  'material',            // "posso te mandar um material rápido?"
] as const

export type Angulo = typeof ANGULOS[number]

// Sorteia variação determinística por lead (mesmo lead → mesma base,
// variando a tentativa para regenerações)
export function sortearVariacao(lead: AgenteLead, tentativa = 0): VariacaoEscolhida {
  const seed = (lead.id * 2654435761 + tentativa * 40503) >>> 0
  const pick = <T>(arr: readonly T[], salto: number): T =>
    arr[(seed + salto * 97) % arr.length]
  return {
    angulo: pick(ANGULOS, 1),
    estilo: pick(ESTILOS, 2),
    tamanho: pick(TAMANHOS, 3),
    convite: pick(CONVITES, 4),
  }
}

// ── Similaridade Jaccard sobre trigramas de palavras ──────────
function trigramas(texto: string): Set<string> {
  const palavras = texto.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/).filter(Boolean)
  const tri = new Set<string>()
  for (let i = 0; i + 3 <= palavras.length; i++) {
    tri.add(palavras.slice(i, i + 3).join(' '))
  }
  // mensagens curtas (<3 palavras): usa as próprias palavras
  if (tri.size === 0) palavras.forEach(p => tri.add(p))
  return tri
}

export function jaccard(a: string, b: string): number {
  const A = trigramas(a), B = trigramas(b)
  if (A.size === 0 && B.size === 0) return 1
  if (A.size === 0 || B.size === 0) return 0
  let inter = 0
  for (const t of A) if (B.has(t)) inter++
  return inter / (A.size + B.size - inter)
}

// Primeiras 8 palavras idênticas = duplicata (ajuste menor do plano)
export function primeiras8Iguais(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/).filter(Boolean).slice(0, 8).join(' ')
  const pa = norm(a), pb = norm(b)
  return pa.length > 0 && pa === pb
}

export interface ResultadoVariacao {
  aceita: boolean
  motivo: string | null          // 'similaridade_alta' | 'primeiras_8_iguais'
  similaridade_max: number
  mais_parecida_idx: number | null
}

// Verifica mensagem nova contra histórico do agente.
// Limiar: agente.limiar_similaridade (default 0.6)
export function verificarVariacao(
  novaMensagem: string,
  recentes: string[],
  limiar = 0.6,
): ResultadoVariacao {
  let max = 0
  let idx: number | null = null
  for (let i = 0; i < recentes.length; i++) {
    if (primeiras8Iguais(novaMensagem, recentes[i])) {
      return { aceita: false, motivo: 'primeiras_8_iguais', similaridade_max: 1, mais_parecida_idx: i }
    }
    const s = jaccard(novaMensagem, recentes[i])
    if (s > max) { max = s; idx = i }
  }
  if (max > limiar) {
    return { aceita: false, motivo: 'similaridade_alta', similaridade_max: max, mais_parecida_idx: idx }
  }
  return { aceita: true, motivo: null, similaridade_max: max, mais_parecida_idx: idx }
}

// Prompt extra para o gerador — injetado quando tipo='abertura'
export function instrucaoVariacao(v: VariacaoEscolhida): string {
  const ang: Record<string, string> = {
    dor_segmento: 'Abra citando uma dor comum do segmento do lead',
    referencia_local: 'Abra com uma referência natural à cidade/região do lead',
    pergunta_aberta: 'Abra com uma pergunta genuína sobre a operação do lead',
    observacao_empresa: 'Abra com uma observação específica e verdadeira sobre a empresa',
    cadastravel: 'Abra mencionando um dado cadastral público do lead (segmento, tempo de abertura, porte)',
  }
  const est: Record<string, string> = {
    direto_consultivo: 'Tom direto e consultivo, sem rodeios',
    curioso: 'Tom curioso, de quem quer entender a operação',
    formal_leve: 'Tom respeitoso mas leve, sem formalismo excessivo',
  }
  const tam: Record<string, string> = {
    curto: 'Máximo 2 frases curtas',
    medio: 'De 3 a 4 frases',
  }
  const cta: Record<string, string> = {
    pergunta_simples: 'Feche com uma pergunta simples de sim/não',
    oferta_horario: 'Feche oferecendo 10 minutos de conversa',
    material: 'Feche oferecendo enviar um material rápido',
  }
  return [
    ang[v.angulo], est[v.estilo], tam[v.tamanho], cta[v.convite],
    'Não repita aberturas que você já usou com outros leads.',
  ].join('. ') + '.'
}
