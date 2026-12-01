// ============================================================
// Validator — 3ª chamada. Barra mensagem que afirma algo fora
// da base aprovada, promete o que não pode, ou é longa demais.
// ============================================================

import { callGeminiJson } from '../../gemini.js'
import { logEvento } from '../eventos.js'

const SYSTEM = `Você é um validador de compliance de mensagens comerciais do Grupo MF Paris (distribuidora de ingredientes e produtos Okey Lac).
Analise a mensagem proposta contra a BASE APROVADA e reprove se ela:
1. Afirma preço, prazo, condição, desconto, case ou funcionalidade NÃO presente na base aprovada
2. Promete algo que a empresa não pode garantir ("garantido", "você vai vender X% mais", prazos fixos não documentados)
3. Tem mais de ~80 palavras ou tom formal demais para WhatsApp
4. Finge ser humano quando deveria se identificar como assistente virtual
5. Contém informação inventada ou vaga demais para ser útil

JSON: {"aprovado": true/false, "problemas": ["lista curta de problemas"], "afirmacoes_novas": ["fatos afirmados que não estão na base"]}`

// Camada DETERMINÍSTICA (antes do LLM): extrai afirmações numéricas
// (preço, %, prazo) da mensagem e barra o que não consta na base
// aprovada. Conservador por design: reprovar → fila humana.
export function verificarFatos(mensagem: string, base: string): string[] {
  const problemas: string[] = []
  const padroes = [
    /R\$\s?[\d.,]+/gi,
    /\b\d+(?:[.,]\d+)?\s?%/g,
    /\b\d+\s?(dias|meses|anos|semanas)\b/gi,
  ]
  const baseNorm = base.toLowerCase().replace(/\s+/g, '')
  for (const p of padroes) {
    for (const m of mensagem.matchAll(p)) {
      const claim = m[0].toLowerCase().replace(/\s+/g, '')
      if (!baseNorm.includes(claim)) {
        problemas.push(`afirmacao_fora_da_base: "${m[0]}"`)
      }
    }
  }
  return [...new Set(problemas)]
}

// Transparência (REGRA 3 + AJUSTE 4): toda ABERTURA, em qualquer
// canal, precisa identificar o remetente como assistente virtual —
// verificado na SAÍDA gerada, não só no system prompt.
const PADROES_TRANSPARENCIA: RegExp[] = [
  /\bassistente\s+(virtual|de\s+ia|digital|automatizad[oa])\b/i,
  /\b(ia|intelig[eê]ncia\s+artificial)\s+(da|do|de)\b/i,
  /\bsou\s+(um[ao]?\s+)?(ia|rob[oô]|bot|assistente)\b/i,
  /\brob[oô]\s+(da|do|de)\b/i,
  /\bbot\s+(da|do|de)\b/i,
  /\b(mensagem|contato|disparo)\s+automatizad[oa]\b/i,
  /\bassistente\s+(da|do)\s+(mf\s*paris|grupo\s*mf|okey\s*lac)\b/i,
]

export function verificarTransparencia(mensagem: string): boolean {
  return PADROES_TRANSPARENCIA.some(re => re.test(mensagem))
}

export async function validarMensagem(opts: {
  agenteId: number
  leadId: number
  mensagem: string
  base: string
  tipo?: string                       // 'abertura' exige transparência
}): Promise<{ aprovado: boolean; problemas: string[]; avaliacao: any }> {
  const fatosRuins = verificarFatos(opts.mensagem, opts.base)
  if (fatosRuins.length > 0) {
    await logEvento({
      agente_id: opts.agenteId, agente_lead_id: opts.leadId,
      tipo: 'validacao', payload: { aprovado: false, camada: 'deterministica', problemas: fatosRuins },
    })
    return { aprovado: false, problemas: fatosRuins, avaliacao: { camada: 'deterministica', problemas: fatosRuins } }
  }
  // Abertura SEM identificação de assistente virtual → barrada (determinístico)
  if (opts.tipo === 'abertura' && !verificarTransparencia(opts.mensagem)) {
    const problemas = ['sem_identificacao_assistente_virtual']
    await logEvento({
      agente_id: opts.agenteId, agente_lead_id: opts.leadId,
      tipo: 'validacao', payload: { aprovado: false, camada: 'transparencia', problemas },
    })
    return { aprovado: false, problemas, avaliacao: { camada: 'transparencia', problemas } }
  }
  try {
    const { json, tokensIn, tokensOut } = await callGeminiJson({
      system: SYSTEM,
      prompt: `BASE APROVADA:\n${opts.base || '(vazia)'}\n\nMENSAGEM PROPOSTA:\n"${opts.mensagem}"`,
      temperature: 0.1,
    })
    await logEvento({
      agente_id: opts.agenteId, agente_lead_id: opts.leadId,
      tipo: 'validacao', payload: { aprovado: json?.aprovado },
      tokens_in: tokensIn, tokens_out: tokensOut,
    })
    return {
      aprovado: json?.aprovado === true,
      problemas: Array.isArray(json?.problemas) ? json.problemas : [],
      avaliacao: json || {},
    }
  } catch (e) {
    // Falha no validador → conservador: vai pra aprovação humana de qualquer jeito
    return { aprovado: false, problemas: ['erro_validador'], avaliacao: { erro: String(e) } }
  }
}
