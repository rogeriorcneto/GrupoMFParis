// ============================================================
// Autonomia — dial por canal × tipo de ação + compilador de
// regras de escalonamento (texto → condição testável).
//
// Falha FECHADA: regra que não compila OU não confirmada
// derruba o agente para revisar_tudo naquela decisão.
// ============================================================

import type {
  AcaoTipo, AgenteIA, AutonomiaNivel, CanalNome,
  CondicaoCompilada, Intencao, RegraEscalonamento,
} from './types.js'

// ── Regras fixas não removíveis (AJUSTE 6) ────────────────────
export const REGRAS_FIXAS: RegraEscalonamento[] = [
  {
    id: 'fixa_pediu_humano', fixa: true, confirmada: true,
    texto: 'Se o lead pedir para falar com um humano, escalar',
    condicao: { campo: 'intencao', op: 'eq', valor: 'pediu_humano', descricao: 'intenção = pediu_humano' },
  },
  {
    id: 'fixa_pediu_preco', fixa: true, confirmada: true,
    texto: 'Se o lead pedir preço, escalar',
    condicao: { campo: 'intencao', op: 'eq', valor: 'pediu_preco', descricao: 'intenção = pediu_preco' },
  },
  {
    id: 'fixa_opt_out', fixa: true, confirmada: true,
    texto: 'Se o lead pedir para parar, escalar (opt-out)',
    condicao: { campo: 'intencao', op: 'eq', valor: 'opt_out', descricao: 'intenção = opt_out' },
  },
]

// ── Compilador determinístico: frase → condição testável ──────
// Palavras-chave mapeadas para intenções do classifier. Se a frase
// não bater em nenhum padrão, retorna null (não compilou).
const PADROES_COMPILADOR: { re: RegExp; cond: CondicaoCompilada }[] = [
  {
    re: /\b(quer|quem|ped(e|iu)?\s+(falar|conversar)|falar\s+com)\s+.*\b(humano|pessoa|atendente|gente|algu[eé]m|vendedor|gerente)\b/i,
    cond: { campo: 'intencao', op: 'eq', valor: 'pediu_humano', descricao: 'intenção = pediu_humano' },
  },
  {
    re: /\b(pre[cç]o|valor|quanto\s+custa|or[cç]amento|tabela)\b/i,
    cond: { campo: 'intencao', op: 'eq', valor: 'pediu_preco', descricao: 'intenção = pediu_preco' },
  },
  {
    re: /\b(parar|para\s+de|descadastro|opt.?out|remover|n[aã]o\s+quero\s+mais)\b/i,
    cond: { campo: 'intencao', op: 'eq', valor: 'opt_out', descricao: 'intenção = opt_out' },
  },
  {
    re: /\b(agendar|marcar|reuni[aã]o|hor[aá]rio|encontro)\b/i,
    cond: { campo: 'intencao', op: 'eq', valor: 'agendar', descricao: 'intenção = agendar' },
  },
  {
    re: /\b(obje[cç][aã]o|reclama|insatisfa|problema)\b/i,
    cond: { campo: 'intencao', op: 'eq', valor: 'objecao', descricao: 'intenção = objecao' },
  },
  {
    re: /\bconfian[cç]a\s*(menor|baixa|<)\s*(\d+(?:[.,]\d+)?)\b/i,
    cond: { campo: 'confianca', op: 'lt', valor: 0, descricao: 'confiança < limiar' }, // valor preenchido abaixo
  },
]

export function compilarRegra(texto: string): CondicaoCompilada | null {
  for (const p of PADROES_COMPILADOR) {
    const m = texto.match(p.re)
    if (m) {
      const cond = { ...p.cond }
      if (cond.campo === 'confianca' && m[2]) {
        cond.valor = parseFloat(m[2].replace(',', '.'))
        if (cond.valor > 1) cond.valor = cond.valor / 100  // "70" → 0.7
        cond.descricao = `confiança < ${cond.valor}`
      }
      return cond
    }
  }
  return null
}

// ── Avalia condição compilada contra o contexto da decisão ────
export interface ContextoDecisao {
  intencao?: Intencao | null
  confianca?: number | null
  canal: CanalNome
  tentativas?: number
  interagiu?: boolean        // lead já respondeu/interagiu antes
}

export function avaliarCondicao(cond: CondicaoCompilada, ctx: ContextoDecisao): boolean {
  const v = ctx[cond.campo as keyof ContextoDecisao]
  switch (cond.op) {
    case 'eq':      return v === cond.valor
    case 'neq':     return v !== cond.valor
    case 'in':      return Array.isArray(cond.valor) && cond.valor.includes(v)
    case 'lt':      return typeof v === 'number' && v < cond.valor
    case 'lte':     return typeof v === 'number' && v <= cond.valor
    case 'gte':     return typeof v === 'number' && v >= cond.valor
    case 'eq_bool': return Boolean(v) === Boolean(cond.valor)
    default:        return false
  }
}

// ── Nível efetivo de autonomia para (canal, ação) ──────────────
// AJUSTE 5: responder_sozinho só vale para 'resposta' a lead que
// já interagiu; qualquer outro caso cai para revisar_tudo.
export function resolverAutonomia(
  agente: AgenteIA,
  canal: CanalNome,
  tipo: AcaoTipo,
  leadJaInteragiu: boolean,
): AutonomiaNivel {
  const nivel = agente.autonomia?.[canal]?.[tipo] ?? 'revisar_tudo'

  if (nivel === 'responder_sozinho') {
    if (tipo !== 'resposta' || !leadJaInteragiu) return 'revisar_tudo'
  }
  return nivel
}

// ── Decisão final: enviar direto, revisar ou escalar ──────────
export type DecisaoAutonomia =
  | { acao: 'enviar_direto'; motivo: string }
  | { acao: 'revisar'; motivo: string }
  | { acao: 'escalonar'; motivo: string; regra_id: string }

export function decidirAcao(
  agente: AgenteIA,
  canal: CanalNome,
  tipo: AcaoTipo,
  ctx: ContextoDecisao,
): DecisaoAutonomia {
  const nivel = resolverAutonomia(agente, canal, tipo, Boolean(ctx.interagiu))

  if (nivel === 'revisar_tudo') {
    return { acao: 'revisar', motivo: 'autonomia=revisar_tudo' }
  }

  if (nivel === 'responder_sozinho') {
    // Só chega aqui: resposta a lead que já interagiu.
    // Regras fixas ainda escalam (pediu_humano etc).
    const fixa = REGRAS_FIXAS.find(r => r.condicao && avaliarCondicao(r.condicao, ctx))
    if (fixa) return { acao: 'escalonar', motivo: `regra fixa: ${fixa.condicao!.descricao}`, regra_id: fixa.id }
    return { acao: 'enviar_direto', motivo: 'autonomia=responder_sozinho (lead já interagiu)' }
  }

  // autonomo_com_regras — avalia fixas + regras do agente
  for (const r of REGRAS_FIXAS) {
    if (r.condicao && avaliarCondicao(r.condicao, ctx)) {
      return { acao: 'escalonar', motivo: `regra fixa: ${r.condicao.descricao}`, regra_id: r.id }
    }
  }

  const regras = agente.regras_escalonamento || []
  for (const r of regras) {
    // Falha fechada: não compilou ou não confirmada → revisa tudo
    if (!r.condicao || !r.confirmada) {
      return { acao: 'revisar', motivo: `regra "${r.texto.slice(0, 60)}" não compilada/confirmada → revisar_tudo` }
    }
    if (avaliarCondicao(r.condicao, ctx)) {
      return { acao: 'escalonar', motivo: `regra: ${r.condicao.descricao}`, regra_id: r.id }
    }
  }

  return { acao: 'enviar_direto', motivo: 'autonomo_com_regras: nenhuma regra de escalonamento atingida' }
}
