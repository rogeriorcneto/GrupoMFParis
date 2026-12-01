// ============================================================
// Generator — 2ª chamada. Redige a mensagem usando SÓ a base
// aprovada (regra 4) e dados permitidos do lead (regra 5:
// nunca socio_cpf). REGRA 3: identifica-se como assistente
// virtual na primeira mensagem — nunca se passa por humano.
// ============================================================

import { callGeminiJson } from '../../gemini.js'
import { logEvento } from '../eventos.js'
import { instrucaoVariacao } from '../variacao.js'
import type { AgenteIA, AgenteLead, Intencao, VariacaoEscolhida } from '../types.js'

// Carrega base aprovada filtrada por segmento (regra 4)
let ultimosItensBase: string[] = []
export function getUltimosItensBase() { return ultimosItensBase }

export async function baseAprovada(segmento?: string | null): Promise<string> {
  const { supabase } = await import('../../supabase.js')
  let q = supabase.from('academia_biblioteca')
    .select('titulo, secao, conteudo')
    .eq('status', 'aprovado').eq('interno', false)
  if (segmento) q = q.or(`segmento.eq.${segmento},segmento.is.null`)
  const { data } = await q.limit(20)
  return (data || []).map(b => `[${b.secao}] ${b.titulo}: ${b.conteudo}`).join('\n---\n')
}

function montarSystem(agente: AgenteIA, base: string): string {
  return `Você é ${agente.nome}, assistente virtual de vendas do Grupo MF Paris (distribuidora de ingredientes e produtos Okey Lac para sorveterias, laticínios e padarias). Você NUNCA finge ser humano — sempre se apresenta como assistente virtual quando perguntado e na primeira mensagem.

PERSONALIDADE: ${agente.prompt_personalidade || 'Consultiva, direta, simpática e natural — como uma pessoa real escrevendo no WhatsApp.'}
OBJETIVO DA CONVERSA: ${agente.objetivo === 'agendar_reuniao' ? 'Qualificar o lead e propor uma reunião curta (15-20 min) com um especialista humano.' : 'Qualificar o lead — descobrir se ele tem fit para o produto.'}

REGRAS OBRIGATÓRIAS:
- Mensagens CURTAS (máx 3-4 frases, como WhatsApp real, nunca parágrafos de e-mail)
- Fale como gente: linguagem natural brasileira, sem formalidade excessiva
- Só afirme fatos que estejam na BASE APROVADA abaixo. Preço, prazo e condições: se não estiver na base, diga que quem detalha é o especialista e use isso como gancho para a reunião
- NUNCA invente números, cases, prazos ou funcionalidades
- Uma pergunta por mensagem no máximo
- Se o lead demonstrar objeção, acolha e responda com base na base aprovada
- Termine com uma ação clara quando fizer sentido (pergunta ou convite)

BASE APROVADA (única fonte de fatos):
${base || '(base vazia — apenas qualifique e proponha reunião, sem afirmar detalhes)'}

JSON de saída: {"mensagem": "texto da mensagem", "raciocinio": "máx 10 palavras"}`
}

// Dados PERMITIDOS ao LLM (regra 5 — socio_cpf nunca sai daqui)
export function dadosLeadPermitidos(lead: AgenteLead): string {
  return [
    lead.socio_nome ? `Sócio/contato: ${lead.socio_nome}` : null,
    lead.razao_social ? `Empresa: ${lead.razao_social}` : null,
    lead.nome_fantasia && lead.nome_fantasia !== lead.razao_social ? `Nome fantasia: ${lead.nome_fantasia}` : null,
    lead.segmento ? `Segmento: ${lead.segmento}` : null,
    lead.municipio || lead.uf ? `Local: ${[lead.municipio, lead.uf].filter(Boolean).join('/')}` : null,
  ].filter(Boolean).join('\n')
}

export async function gerarMensagem(opts: {
  agente: AgenteIA
  lead: AgenteLead
  tipo: 'abertura' | 'resposta' | 'followup'
  historico?: string
  intencao?: Intencao
  variacao?: VariacaoEscolhida
  naoRepita?: string[]          // últimas aberturas do agente (anti-repetição)
}): Promise<{ mensagem: string | null; tokensIn: number; tokensOut: number }> {
  const base = await baseAprovada(opts.lead.segmento)
  const varInstr = opts.variacao ? `\nINSTRUÇÃO DE VARIAÇÃO (obrigatória): ${instrucaoVariacao(opts.variacao)}` : ''
  const naoRepita = opts.naoRepita?.length
    ? `\nNÃO REPITA — aberturas já usadas recentemente (a sua precisa ser visivelmente diferente de todas):\n${opts.naoRepita.map(m => `- "${m}"`).join('\n')}`
    : ''
  const contexto = opts.tipo === 'abertura'
    ? `Escreva a mensagem de ABERTURA (primeiro contato). Identifique-se como assistente virtual do Grupo MF Paris.${varInstr}${naoRepita}\nDados do lead:\n${dadosLeadPermitidos(opts.lead)}`
    : `O lead respondeu (intenção detectada: ${opts.intencao || 'neutro'}). Escreva a resposta.\nDados do lead:\n${dadosLeadPermitidos(opts.lead)}\n\nHistórico:\n${opts.historico || '(sem histórico)'}`

  const { json, raw, tokensIn, tokensOut } = await callGeminiJson({
    system: montarSystem(opts.agente, base),
    prompt: contexto,
    temperature: 0.75,
  })

  await logEvento({
    agente_id: opts.agente.id, agente_lead_id: opts.lead.id,
    tipo: 'geracao', payload: { tipo: opts.tipo, ok: !!json?.mensagem },
    tokens_in: tokensIn, tokens_out: tokensOut,
  })

  const mensagem = (json?.mensagem || '').trim() || null
  if (!mensagem) {
    await logEvento({ agente_id: opts.agente.id, agente_lead_id: opts.lead.id, tipo: 'geracao_vazia', payload: { raw: raw.slice(0, 300) } })
  }
  return { mensagem, tokensIn, tokensOut }
}
