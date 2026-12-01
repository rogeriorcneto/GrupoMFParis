// ============================================================
// Generator — 2ª chamada. Redige a mensagem usando SÓ a base
// aprovada (regra 4) e dados permitidos do lead (regra 5:
// nunca socio_cpf). REGRA 3: identifica-se como assistente
// virtual na primeira mensagem — nunca se passa por humano.
// ============================================================

import { callGeminiJson } from '../../gemini.js'
import { logEvento } from '../eventos.js'
import { instrucaoVariacao } from '../variacao.js'
import { calcularRecompras } from '../recompra.js'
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
OBJETIVO DA CONVERSA: ${agente.objetivo === 'recompra'
  ? 'Fazer o cliente recorrente repor a cesta habitual e facilitar o próximo pedido com o vendedor.'
  : agente.objetivo === 'agendar_reuniao'
    ? 'Qualificar o lead e propor uma reunião curta (15-20 min) com um especialista humano.'
    : 'Qualificar o lead — descobrir se ele tem fit para o produto.'}

REGRAS OBRIGATÓRIAS:
- Mensagens CURTAS (máx 3-4 frases, como WhatsApp real, nunca parágrafos de e-mail)
- Fale como gente: linguagem natural brasileira, sem formalidade excessiva
- Só afirme fatos que estejam na BASE APROVADA ou no CONTEXTO DO CLIENTE abaixo. Preço, prazo e condições: nunca prometa; se perguntarem, diga que o vendedor confirma
- NUNCA invente números, cases, prazos ou funcionalidades
- Uma pergunta por mensagem no máximo
- Se o lead demonstrar objeção, acolha e responda com base na base aprovada
- Termine com uma ação clara quando fizer sentido (pergunta ou convite)
${agente.objetivo === 'recompra' ? `- Este contato é um CLIENTE que já compra do Grupo MF Paris — NUNCA use tom de prospecção fria nem se apresente como se fosse a primeira vez que a empresa fala com ele
- Não tente "apresentar a empresa"; vá direto ao ponto com cordialidade
- Ofereça reposição / "passar o pedido" da cesta habitual de forma prática
- Pode citar os produtos habituais do CONTEXTO DO CLIENTE, mas sem inventar quantidades, preços ou prazos` : ''}

BASE APROVADA (fonte de fatos institucionais):
${base || '(base vazia — não afirme detalhes institucionais)'}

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

/** Contexto factual do CLIENTE recorrente — produtos habituais, ciclo e última compra.
 *  Também é anexado à base do validador para não tratar fatos reais do cliente como invenção. */
export async function contextoRecompraTexto(lead: AgenteLead): Promise<string> {
  if (!lead.cliente_id) return ''
  try {
    const { supabase } = await import('../../supabase.js')
    const [{ data: cliente }, recs] = await Promise.all([
      supabase.from('clientes')
        .select('produtos_homologados, razao_social, nome_fantasia, contato_nome, endereco_cidade, endereco_estado')
        .eq('id', lead.cliente_id).maybeSingle(),
      calcularRecompras([Number(lead.cliente_id)]).catch(() => []),
    ])
    const rec = recs[0]
    const produtos = Array.isArray(cliente?.produtos_homologados)
      ? cliente.produtos_homologados
          .map((p: any) => p?.nome || p?.produto || p?.descricao || p?.sku)
          .filter(Boolean)
          .slice(0, 8)
      : []
    return [
      'CONTEXTO DO CLIENTE (fatos reais do CRM — podem ser usados):',
      cliente?.contato_nome ? `Contato: ${cliente.contato_nome}` : null,
      produtos.length ? `Produtos habituais/cesta homologada: ${produtos.join(', ')}` : 'Produtos habituais não cadastrados',
      rec?.ciclo_medio_dias ? `Ciclo médio de compra: aproximadamente ${rec.ciclo_medio_dias} dias` : null,
      rec?.ultima_compra ? `Última compra confirmada: ${rec.ultima_compra}` : null,
      rec?.proxima_prevista ? `Próxima reposição prevista: ${rec.proxima_prevista}` : null,
    ].filter(Boolean).join('\n')
  } catch {
    return ''
  }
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
  const contextoRecompra = opts.agente.objetivo === 'recompra' ? await contextoRecompraTexto(opts.lead) : ''
  const varInstr = opts.variacao ? `\nINSTRUÇÃO DE VARIAÇÃO (obrigatória): ${instrucaoVariacao(opts.variacao)}` : ''
  const naoRepita = opts.naoRepita?.length
    ? `\nNÃO REPITA — aberturas já usadas recentemente (a sua precisa ser visivelmente diferente de todas):\n${opts.naoRepita.map(m => `- "${m}"`).join('\n')}`
    : ''
  const dados = `Dados do lead:\n${dadosLeadPermitidos(opts.lead)}${contextoRecompra ? `\n\n${contextoRecompra}` : ''}`
  const contexto = opts.tipo === 'abertura'
    ? opts.agente.objetivo === 'recompra'
      ? `Escreva a mensagem de ABERTURA da régua de recompra para um CLIENTE que já compra. Identifique-se como assistente virtual do Grupo MF Paris, cite de forma natural que está passando para ajudar com a reposição e pergunte se ele quer passar o pedido da cesta habitual. Não use tom de prospecção fria.${varInstr}${naoRepita}\n${dados}`
      : `Escreva a mensagem de ABERTURA (primeiro contato). Identifique-se como assistente virtual do Grupo MF Paris.${varInstr}${naoRepita}\n${dados}`
    : opts.tipo === 'followup'
      ? opts.agente.objetivo === 'recompra'
        ? `O cliente ainda não respondeu a abordagem de recompra. Escreva um follow-up CURTO e cordial, sem cobrança, lembrando a reposição da cesta habitual e fazendo apenas UMA pergunta simples. Não repita a mensagem anterior literalmente.\n${dados}\n\nHistórico:\n${opts.historico || '(sem histórico)'}`
        : `O lead ainda não respondeu. Escreva um follow-up curto e natural.\n${dados}\n\nHistórico:\n${opts.historico || '(sem histórico)'}`
      : `O lead respondeu (intenção detectada: ${opts.intencao || 'neutro'}). Escreva a resposta.\n${dados}\n\nHistórico:\n${opts.historico || '(sem histórico)'}`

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
