// ============================================================
// Motor de IA (AI SDR) — tipos centrais
// ============================================================

export type AgenteObjetivo = 'agendar_reuniao' | 'qualificar' | 'enriquecer_base' | 'recompra'
export type CanalNome = 'whatsapp' | 'email' | 'voz'
export type AutonomiaNivel = 'revisar_tudo' | 'responder_sozinho' | 'autonomo_com_regras'
export type AcaoTipo = 'abertura' | 'resposta' | 'followup'

// Dial por canal × tipo de ação (AJUSTE 5)
export type AutonomiaMap = Partial<Record<CanalNome, Partial<Record<AcaoTipo, AutonomiaNivel>>>>

// Regra de escalonamento compilada (texto → condição testável)
export interface RegraEscalonamento {
  id: string
  texto: string                     // linguagem natural, escrita pelo gerente
  condicao: CondicaoCompilada | null // null = não compilou → falha fechada
  confirmada: boolean               // gerente confirmou "isto significa..."
  fixa?: boolean                    // regras fixas não removíveis
}

export interface CondicaoCompilada {
  campo: 'intencao' | 'confianca' | 'canal' | 'tentativas' | 'interagiu'
  op: 'eq' | 'neq' | 'in' | 'lt' | 'lte' | 'gte' | 'eq_bool'
  valor: any
  descricao: string                 // "isto significa: intenção = pediu_preco"
}

export interface AgenteIA {
  id: number
  nome: string
  persona: string
  objetivo: AgenteObjetivo
  prompt_personalidade: string
  segmentos_alvo: string[]
  limite_diario: number
  aquecimento_inicio_em: string | null
  aquecimento_incremento: number
  horario_inicio: string          // 'HH:MM'
  horario_fim: string             // 'HH:MM'
  dias_semana: number[]           // 0=dom ... 6=sab
  auto_responder: boolean
  ativo: boolean
  pausado: boolean
  whatsapp_session_key: string | null
  ultimo_envio_em: string | null
  // ── Fase 2 ──
  autonomia: AutonomiaMap
  canais_ordem: CanalNome[]
  whatsapp_primeiro_toque: boolean
  teto_por_canal: Partial<Record<CanalNome, number>>
  regras_escalonamento: RegraEscalonamento[]
  ab_alocacao: 'off' | 'epsilon_greedy'
  modo_teste: boolean
  numeros_permitidos: string[]
  limiar_similaridade: number
  // ── Recompra ──
  recompra_fator: number
  recompra_tentativas_max: number
  recompra_intervalo_dias: number
}

export type AgenteLeadStatus =
  | 'novo' | 'validado' | 'sem_whatsapp' | 'aprovacao_pendente'
  | 'contatado' | 'respondeu' | 'qualificado' | 'reuniao'
  | 'humano' | 'opt_out' | 'descartado'

export interface AgenteLead {
  id: number
  agente_id: number
  cnpj_basico: string | null
  telefone_normalizado: string
  socio_nome: string | null
  razao_social: string | null
  nome_fantasia: string | null
  segmento: string | null
  municipio: string | null
  uf: string | null
  whatsapp_valido: boolean | null
  score_fit: number | null
  status: AgenteLeadStatus
  proximo_toque_em: string | null
  tentativas: number
  claimed_em: string | null
  ultimo_evento_em: string | null
  // ── Fase 2 ──
  email: string | null
  email_valido: boolean | null
  passo_atual: number
  // ── Recompra ──
  cliente_id: number | null
  recompra_ciclo_ref: string | null
}

export type RascunhoTipo = 'abertura' | 'resposta' | 'followup'
export type RascunhoStatus =
  | 'pendente' | 'aprovado' | 'editado' | 'rejeitado' | 'enviado'
  | 'canal_indisponivel'          // stub de canal: nunca aprovável (AJUSTE 2)

export interface VariacaoEscolhida {
  angulo: string
  estilo: string
  tamanho: string
  convite: string
}

export interface AgenteRascunho {
  id: number
  agente_id: number
  agente_lead_id: number
  tipo: RascunhoTipo
  passo: number
  mensagem: string
  status: RascunhoStatus
  mensagem_editada: string | null
  editado_por: number | null
  motivo_rejeicao: string | null
  avaliacao_validador: any
  created_at: string
  aprovado_em: string | null
  enviado_em: string | null
  // ── Fase 2 ──
  canal: CanalNome
  angulo: string | null
  variacao: VariacaoEscolhida | null
  diff_edicao: { original: string; editado: string } | null
}

export type Intencao =
  | 'opt_out' | 'pediu_humano' | 'pediu_preco' | 'lead_quente'
  | 'objecao' | 'duvida' | 'neutro' | 'agendar'

export interface CanSendResult {
  permitido: boolean
  motivo: string | null        // null quando permitido
  detalhes?: Record<string, any>
}
