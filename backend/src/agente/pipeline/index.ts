// ============================================================
// Pipeline do Motor de IA — orquestra as 3 chamadas:
// classificador → gerador → validador (regra do spec).
// Escalonamento: pediu_humano|pediu_preco|lead_quente|sem base
//   → status 'humano', agente silencia na conversa.
// ============================================================

import { log } from '../../logger.js'
import { classificarIntencao } from './classifier.js'
import { gerarMensagem, baseAprovada, getUltimosItensBase, contextoRecompraTexto } from './generator.js'
import { validarMensagem } from './validator.js'
import { sortearVariacao, verificarVariacao } from '../variacao.js'
import { channel } from '../canais/index.js'
import { logEvento } from '../eventos.js'
import type { AgenteIA, AgenteLead, CanalNome, Intencao, VariacaoEscolhida } from '../types.js'
import { geracaoAutomaticaTarefasAtiva } from '../../tarefas-automaticas.js'

const ESCALA_HUMANO: Intencao[] = ['pediu_humano', 'pediu_preco', 'lead_quente']

// Últimas aberturas ENVIADAS do agente — "não repita" do gerador
async function aberturasRecentes(agenteId: number, limite = 15): Promise<string[]> {
  const { supabase } = await import('../../supabase.js')
  const { data } = await supabase.from('agente_rascunhos')
    .select('mensagem')
    .eq('agente_id', agenteId).eq('tipo', 'abertura').eq('status', 'enviado')
    .order('enviado_em', { ascending: false }).limit(limite)
  return (data || []).map((r: any) => r.mensagem).filter(Boolean)
}

async function historicoConversa(agenteId: number, telefone: string): Promise<string> {
  const { supabase } = await import('../../supabase.js')
  const { data } = await supabase.from('whatsapp_messages')
    .select('direcao, mensagem, created_at')
    .eq('agente_id', agenteId).eq('numero', telefone)
    .order('created_at', { ascending: false }).limit(15)
  return (data || []).reverse()
    .map(m => `${m.direcao === 'in' ? 'LEAD' : 'AGENTE'}: ${m.mensagem}`)
    .join('\n')
}

async function escalarParaHumano(agenteId: number, leadId: number, motivo: string, resumo?: string) {
  const { supabase } = await import('../../supabase.js')
  await supabase.from('agente_leads')
    .update({ status: 'humano', ultimo_evento_em: new Date().toISOString() })
    .eq('id', leadId)
  await logEvento({ agente_id: agenteId, agente_lead_id: leadId, tipo: 'escalado_humano', payload: { motivo, resumo } })
}

/** Cria rascunho pendente (idempotente pela UNIQUE agente,lead,tipo,passo,canal).
 *  Canal stub → status 'canal_indisponivel' (nunca aprovável). */
export async function criarRascunho(opts: {
  agente: AgenteIA
  lead: AgenteLead
  tipo: 'abertura' | 'resposta' | 'followup'
  canal?: CanalNome
  passo?: number
  historico?: string
  intencao?: Intencao
  simular?: boolean            // simulador: gera sem persistir nem enviar
}): Promise<{ ok: boolean; rascunhoId?: number; erro?: string; mensagem?: string; variacao?: VariacaoEscolhida | null; tokens?: number }> {
  const { supabase } = await import('../../supabase.js')
  const passo = opts.passo ?? 0
  const canal: CanalNome = opts.canal || 'whatsapp'
  const canalOk = channel(canal)?.implementado === true

  // Variação: só em abertura. Sorteia ângulo/estilo/tamanho/convite
  // e passa as últimas aberturas como "não repita".
  const variacao = opts.tipo === 'abertura' ? sortearVariacao(opts.lead) : null
  const recentes = opts.tipo === 'abertura' ? await aberturasRecentes(opts.agente.id) : []

  // gera → valida → regenera 1x se reprovado → humano
  let tentativa = 0
  let varAtual = variacao
  let { mensagem, tokensIn, tokensOut } = await gerarMensagem({
    agente: opts.agente, lead: opts.lead, tipo: opts.tipo,
    historico: opts.historico, intencao: opts.intencao,
    variacao: varAtual || undefined, naoRepita: recentes,
  })
  if (!mensagem) return { ok: false, erro: 'geracao_vazia' }

  // Verificação de similaridade (abertura): Jaccard + primeiras 8 palavras
  if (opts.tipo === 'abertura' && recentes.length > 0) {
    const v = verificarVariacao(mensagem, recentes, opts.agente.limiar_similaridade ?? 0.6)
    await logEvento({
      agente_id: opts.agente.id, agente_lead_id: opts.lead.id,
      tipo: 'variacao_check', payload: { aceita: v.aceita, motivo: v.motivo, similaridade_max: v.similaridade_max },
    })
    if (!v.aceita) {
      tentativa++
      varAtual = variacao ? sortearVariacao(opts.lead, tentativa) : null
      const regen = await gerarMensagem({
        agente: opts.agente, lead: opts.lead, tipo: opts.tipo,
        historico: opts.historico, intencao: opts.intencao,
        variacao: varAtual || undefined, naoRepita: recentes,
      })
      if (regen.mensagem) {
        const v2 = verificarVariacao(regen.mensagem, recentes, opts.agente.limiar_similaridade ?? 0.6)
        if (v2.aceita) { mensagem = regen.mensagem; tokensIn += regen.tokensIn; tokensOut += regen.tokensOut }
        // 2ª também similar → mantém a 2ª mesmo assim (fila humana decide)
      }
    }
  }

  const baseInstitucional = await baseAprovada(opts.lead.segmento)
  const contextoCliente = opts.agente.objetivo === 'recompra' ? await contextoRecompraTexto(opts.lead) : ''
  const base = [baseInstitucional, contextoCliente].filter(Boolean).join('\n---\n')
  await logEvento({ agente_id: opts.agente.id, agente_lead_id: opts.lead.id, tipo: 'base_consultada', payload: { itens: getUltimosItensBase(), contexto_recompra: !!contextoCliente } })
  let val = await validarMensagem({ agenteId: opts.agente.id, leadId: opts.lead.id, mensagem, base, tipo: opts.tipo })
  if (!val.aprovado) {
    const regen = await gerarMensagem({
      agente: opts.agente, lead: opts.lead, tipo: opts.tipo,
      historico: opts.historico, intencao: opts.intencao,
      variacao: varAtual || undefined, naoRepita: recentes,
    })
    if (regen.mensagem) {
      mensagem = regen.mensagem
      val = await validarMensagem({ agenteId: opts.agente.id, leadId: opts.lead.id, mensagem, base, tipo: opts.tipo })
    }
    if (!val.aprovado) {
      if (opts.simular) {
        return { ok: false, erro: 'validador_reprovou', mensagem, tokens: tokensIn + tokensOut }
      }
      await escalarParaHumano(opts.agente.id, opts.lead.id, 'validador_reprovou_2x', val.problemas.join('; '))
      return { ok: false, erro: 'validador_reprovou' }
    }
  }

  if (opts.simular) {
    return { ok: true, mensagem, variacao: varAtual, tokens: tokensIn + tokensOut }
  }

  const { data, error } = await supabase.from('agente_rascunhos').upsert({
    agente_id: opts.agente.id, agente_lead_id: opts.lead.id,
    tipo: opts.tipo, passo, mensagem, canal,
    angulo: varAtual?.angulo || null,
    variacao: varAtual || null,
    status: canalOk ? 'pendente' : 'canal_indisponivel',
    avaliacao_validador: val.avaliacao,
  }, { onConflict: 'agente_id,agente_lead_id,tipo,passo,canal' }).select('id').single()

  if (error) return { ok: false, erro: error.message }
  await logEvento({
    agente_id: opts.agente.id, agente_lead_id: opts.lead.id, rascunho_id: data.id,
    tipo: 'rascunho_criado', payload: { canal, tipo: opts.tipo, chars: mensagem.length, angulo: varAtual?.angulo },
  })
  return { ok: true, rascunhoId: data.id, mensagem, variacao: varAtual }
}

/** Chamado pelo worker para produzir abertura.
 *  Recompra sempre usa WhatsApp (cliente recorrente). Nos demais objetivos:
 *  whatsapp_primeiro_toque=true (só em modo_teste) → WhatsApp; senão, primeiro
 *  canal de canais_ordem (default e-mail — stub na Fase 2, não enviável). */
export async function draftGeneratorCallback(
  agente: AgenteIA,
  lead: AgenteLead,
  opcoes?: { tipo?: 'abertura' | 'followup'; passo?: number },
) {
  const canal: CanalNome = agente.objetivo === 'recompra'
    ? 'whatsapp' // recompra é conversa de WhatsApp com cliente recorrente; nunca usa stub de e-mail
    : agente.whatsapp_primeiro_toque === true
      ? 'whatsapp'
      : (agente.canais_ordem?.[0] || 'whatsapp')
  const tipo = opcoes?.tipo || 'abertura'
  let passo = opcoes?.passo ?? 0
  // Em recompra, um mesmo cliente volta em ciclos futuros. Evita que a abertura
  // do novo ciclo sobrescreva a abertura já enviada no ciclo anterior (UNIQUE por passo).
  if (agente.objetivo === 'recompra' && tipo === 'abertura' && opcoes?.passo === undefined) {
    const { supabase } = await import('../../supabase.js')
    const { data: ultimaAbertura } = await supabase.from('agente_rascunhos')
      .select('passo')
      .eq('agente_id', agente.id)
      .eq('agente_lead_id', lead.id)
      .eq('tipo', 'abertura')
      .eq('canal', canal)
      .order('passo', { ascending: false })
      .limit(1)
      .maybeSingle()
    passo = Number(ultimaAbertura?.passo ?? -1) + 1
  }
  const r = await criarRascunho({ agente, lead, tipo, passo, canal })
  if (!r.ok) throw new Error(r.erro || 'falha rascunho')
  return r
}

/** Chamado pelo inbound após debounce — resposta a mensagem do lead. */
export async function replyHandlerCallback(ctx: {
  agenteId: number; leadId: number; telefone: string; textoAgrupado: string
}) {
  const { supabase } = await import('../../supabase.js')
  const [{ data: agente }, { data: lead }] = await Promise.all([
    supabase.from('agentes_ia').select('*').eq('id', ctx.agenteId).single(),
    supabase.from('agente_leads').select('*').eq('id', ctx.leadId).single(),
  ])
  if (!agente || !lead) return
  if (lead.status === 'humano') return // humano assumiu, agente silenciado

  const historico = await historicoConversa(ctx.agenteId, ctx.telefone)
  const cls = await classificarIntencao({
    agenteId: ctx.agenteId, leadId: ctx.leadId,
    textoLead: ctx.textoAgrupado, historico,
  })

  // opt-out por LLM (2ª camada) — o determinístico já rodou no inbound
  if (cls.intencao === 'opt_out') {
    const { registrarOptOutGlobal } = await import('../optout.js')
    await registrarOptOutGlobal({
      telefone: ctx.telefone, cnpj_basico: lead.cnpj_basico,
      origem: 'opt_out_llm', mensagem_gatilho: ctx.textoAgrupado.slice(0, 200), agente_id: ctx.agenteId,
    })
    await supabase.from('agente_leads')
      .update({ status: 'opt_out', proximo_toque_em: null }).eq('id', ctx.leadId)
    return
  }

  if (ESCALA_HUMANO.includes(cls.intencao)) {
    await escalarParaHumano(ctx.agenteId, ctx.leadId, cls.intencao, cls.resumo)
    if (cls.intencao === 'agendar' || cls.intencao === 'lead_quente') {
      await supabase.from('agente_leads').update({ status: 'reuniao' }).eq('id', ctx.leadId)
      // Fase 1: cria tarefa p/ o humano confirmar horário — sem calendário
      try {
        // Chave master: tarefa de "Reunião quente" é iniciativa autônoma do motor de IA.
        if (await geracaoAutomaticaTarefasAtiva()) {
          await supabase.from('tarefas').insert({
            titulo: `Reunião quente: ${lead.razao_social || lead.nome_fantasia || ctx.telefone}`,
            descricao: `Lead respondeu ao agente ${agente.nome} e demonstrou interesse em reunião. Resumo: ${cls.resumo}. Confirmar horário com o lead.`,
            tipo: 'reuniao', status: 'pendente', prioridade: 'alta',
            vendedor_id: 1, // gerente default — refine com responsável do agente depois
            data: new Date().toISOString().slice(0, 10),
          })
        }
      } catch (e) { log.warn({ e }, 'tarefa reuniao falhou') }
    }
    return
  }

  // Qualificou → converte em cliente no funil (prospecção)
  if (cls.intencao === 'agendar') {
    await converterLeadEmCliente(lead as AgenteLead, ctx.agenteId).catch(e => log.warn({ e }, 'conversão falhou'))
  }

  // Gera resposta: auto_responder → envia direto via send.ts; senão → rascunho pendente
  const r = await criarRascunho({
    agente: agente as AgenteIA, lead: lead as AgenteLead,
    tipo: 'resposta', historico, intencao: cls.intencao,
  })
  if (!r.ok || !r.rascunhoId) return

  if (agente.auto_responder) {
    const { enviarRascunho } = await import('../send.js')
    await enviarRascunho(r.rascunhoId).catch(e => log.error({ e }, 'auto-resposta falhou'))
  }
  // else: fica 'pendente' na fila de aprovação do cockpit
}

async function converterLeadEmCliente(lead: AgenteLead, agenteId: number) {
  const { supabase } = await import('../../supabase.js')
  await supabase.from('clientes').insert({
    razao_social: lead.razao_social || lead.nome_fantasia || 'Lead IA',
    nome_fantasia: lead.nome_fantasia,
    contato_nome: lead.socio_nome,
    whatsapp: lead.telefone_normalizado,
    cnpj_basico: lead.cnpj_basico,
    segmento: lead.segmento,
    cidade: lead.municipio,
    estado: lead.uf,
    etapa: 'prospecção',
    origem_agente_id: agenteId,
    vendedor_id: 1,
  })
  await supabase.from('agente_leads').update({ status: 'qualificado' }).eq('id', lead.id)
}
