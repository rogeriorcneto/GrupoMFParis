// ============================================================
// Classificador de intenção — 1ª chamada do pipeline.
// Determinístico (opt-out) já rodou antes; aqui é a 2ª camada
// LLM + demais intenções. Saída JSON estruturada.
// ============================================================

import { callGeminiJson } from '../../gemini.js'
import { logEvento } from '../eventos.js'
import type { Intencao } from '../types.js'

const SYSTEM = `Você classifica mensagens recebidas por um agente virtual do Grupo MF Paris (distribuidora de ingredientes e produtos Okey Lac para sorveterias, laticínios e padarias) no WhatsApp.
Classifique a ÚLTIMA mensagem do lead em UMA categoria:
- opt_out: pede para parar, sair da lista, sem interesse, reclama de spam
- pediu_humano: quer falar com pessoa/atendente/vendedor humano
- pediu_preco: pergunta valores, preço, custo, quanto custa, planos
- lead_quente: demonstra interesse claro de compra, quer ver demo/proposta
- objecao: levanta objeção (caro, sem tempo, já tem sistema, desconfia)
- duvida: pergunta neutra sobre o produto/empresa, sem intenção clara
- agendar: aceita/propõe reunião, pergunta horários, diz "pode ser"
- neutro: qualquer outra coisa (ok, alô, quem é, resposta vaga)

JSON: {"intencao": "...", "confianca": 0.0-1.0, "resumo": "máx 12 palavras"}`

export async function classificarIntencao(opts: {
  agenteId: number
  leadId: number
  textoLead: string
  historico: string
}): Promise<{ intencao: Intencao; confianca: number; resumo: string }> {
  const prompt = `Histórico recente da conversa:\n${opts.historico || '(sem histórico)'}\n\nÚltima mensagem do lead:\n"${opts.textoLead}"`

  try {
    const { json, tokensIn, tokensOut } = await callGeminiJson({ system: SYSTEM, prompt, temperature: 0.1 })
    await logEvento({
      agente_id: opts.agenteId, agente_lead_id: opts.leadId,
      tipo: 'classificacao', payload: { intencao: json?.intencao, confianca: json?.confianca },
      tokens_in: tokensIn, tokens_out: tokensOut,
    })
    const validas: Intencao[] = ['opt_out', 'pediu_humano', 'pediu_preco', 'lead_quente', 'objecao', 'duvida', 'neutro', 'agendar']
    const intencao = validas.includes(json?.intencao) ? json.intencao : 'neutro'
    return { intencao, confianca: Number(json?.confianca) || 0.5, resumo: String(json?.resumo || '') }
  } catch (e) {
    await logEvento({ agente_id: opts.agenteId, agente_lead_id: opts.leadId, tipo: 'classificacao_erro', payload: { erro: String(e) } })
    return { intencao: 'neutro', confianca: 0, resumo: 'erro na classificação' }
  }
}
