import { supabase } from './supabase.js'
import { createClient } from '@supabase/supabase-js'
import { CONFIG } from './config.js'
import { log } from './logger.js'
import { formatBrazilianPhone, generateBrazilianPhoneVariations } from './whatsapp-multi.js'
import { geracaoAutomaticaTarefasAtiva } from './tarefas-automaticas.js'

// ============================================
// Types (réplica simplificada do frontend)
// ============================================

export interface Vendedor {
  id: number
  nome: string
  email: string
  telefone: string
  cargo: 'vendedor' | 'gerente' | 'sdr'
  avatar: string
  metaVendas: number
  metaLeads: number
  metaConversao: number
  ativo: boolean
}

export interface Cliente {
  id: number
  razaoSocial: string
  nomeFantasia?: string
  cnpj: string
  cpf?: string
  contatoNome: string
  contatoTelefone: string
  contatoEmail: string
  endereco?: string
  whatsapp?: string
  etapa: string
  score?: number
  ultimaInteracao?: string
  diasInativo?: number
  valorEstimado?: number
  produtosInteresse?: string[]
  vendedorId?: number
  dataEntradaEtapa?: string
  notas?: string
  origemLead?: string
  statusEntrega?: string
  dataEntregaPrevista?: string
  dataEntregaRealizada?: string
  statusFaturamento?: string
  dataUltimoPedido?: string
  etapaAnterior?: string
  categoriaPerda?: string
  motivoPerda?: string
  dataPerda?: string
  dataProposta?: string
  dataEnvioAmostra?: string
  statusAmostra?: string
  resultadoAmostra?: string
  dataResultadoAmostra?: string
  motivoReprovacao?: string
  empresaFunilId?: number
  arquivadoDuplicata?: boolean
  criadoEm?: string
  valorProposta?: number
  whatsappValido?: boolean | null
  whatsappJid?: string
  whatsappValidadoEm?: string
  googlePlaceId?: string
  googleRating?: number
  googleReviews?: number
  website?: string
  latitude?: number
  longitude?: number
}

export interface Tarefa {
  id: number
  titulo: string
  descricao?: string
  data: string
  hora?: string
  tipo: string
  status: 'pendente' | 'concluida'
  prioridade: 'alta' | 'media' | 'baixa'
  clienteId?: number
  vendedorId?: number
  concluidaEm?: string
  concluidaPor?: string
  criadoEm?: string
  criadoPor?: string
  canalUsado?: string
  objetivo?: 'relacionamento' | 'oferta_venda' | 'cotacao' | 'pos_venda' | 'cobranca'
  origem?: 'manual' | 'automatica'
  justificativaPrazoLongo?: string
  proximaTarefaId?: number
  reagendamentos?: any[]
  origemAutomacaoId?: number
  conclusao?: string
  missaoId?: number
  diaMissao?: number
  ordem?: number
  chegadaEm?: string
  saidaEm?: string
  localizacaoChegada?: { lat: number; lon: number }
  localizacaoSaida?: { lat: number; lon: number }
  resultado?: string
  interesse?: string
  produtosApresentados?: string[]
  proximosPassos?: string
  amostrasEntregues?: number
}

export interface Produto {
  id: number
  nome: string
  descricao: string
  categoria: string
  preco: number
  unidade: string
  sku?: string
  ativo: boolean
}

export interface Pedido {
  id: number
  numero: string
  clienteId: number
  vendedorId: number
  itens: ItemPedido[]
  observacoes: string
  status: string
  dataCriacao: string
  dataEnvio?: string
  totalValor: number
  tipo?: 'venda' | 'bonificacao'
  formaPagamento?: string
  tipoFrete?: 'CIF' | 'FOB' | 'VISITA' | ''
}

export interface ItemPedido {
  produtoId: number
  nomeProduto: string
  sku?: string
  unidade: string
  preco: number
  quantidade: number
}

export interface Interacao {
  id: number
  clienteId: number
  tipo: string
  data: string
  assunto: string
  descricao: string
  automatico: boolean
}

export interface Template {
  id: number
  nome: string
  canal: string
  etapa: string
  assunto?: string
  corpo: string
}

// ============================================
// Mappers: DB row → App type
// ============================================

function clienteFromDb(row: any): Cliente {
  return {
    id: row.id,
    razaoSocial: row.razao_social,
    nomeFantasia: row.nome_fantasia || '',
    cnpj: row.cnpj || '',
    cpf: row.cpf || '',
    contatoNome: row.contato_nome || '',
    contatoTelefone: row.contato_telefone || '',
    contatoEmail: row.contato_email || '',
    endereco: row.endereco || '',
    whatsapp: row.whatsapp || '',
    etapa: row.etapa,
    score: row.score || 0,
    ultimaInteracao: row.ultima_interacao || '',
    diasInativo: row.dias_inativo || 0,
    valorEstimado: row.valor_estimado || 0,
    produtosInteresse: row.produtos_interesse || [],
    vendedorId: row.vendedor_id,
    dataEntradaEtapa: row.data_entrada_etapa || '',
    notas: row.notas || '',
    origemLead: row.origem_lead || '',
    statusEntrega: row.status_entrega || '',
    dataEntregaPrevista: row.data_entrega_prevista || '',
    dataEntregaRealizada: row.data_entrega_realizada || '',
    statusFaturamento: row.status_faturamento || '',
    dataUltimoPedido: row.data_ultimo_pedido || '',
    etapaAnterior: row.etapa_anterior || '',
    categoriaPerda: row.categoria_perda,
    motivoPerda: row.motivo_perda,
    dataPerda: row.data_perda,
    dataProposta: row.data_proposta,
    dataEnvioAmostra: row.data_envio_amostra ?? undefined,
    statusAmostra: row.status_amostra ?? undefined,
    resultadoAmostra: row.resultado_amostra ?? undefined,
    dataResultadoAmostra: row.data_resultado_amostra ?? undefined,
    motivoReprovacao: row.motivo_reprovacao ?? undefined,
    empresaFunilId: row.empresa_funil_id ?? undefined,
    arquivadoDuplicata: row.arquivado_duplicata ?? false,
    criadoEm: row.created_at ?? undefined,
    valorProposta: row.valor_proposta ? Number(row.valor_proposta) : undefined,
    whatsappValido: row.whatsapp_valido ?? null,
    whatsappJid: row.whatsapp_jid || '',
    whatsappValidadoEm: row.whatsapp_validado_em || '',
    googlePlaceId: row.google_place_id ?? undefined,
    googleRating: row.google_rating != null ? Number(row.google_rating) : undefined,
    googleReviews: row.google_reviews ?? undefined,
    website: row.website ?? undefined,
    latitude: row.latitude != null ? Number(row.latitude) : undefined,
    longitude: row.longitude != null ? Number(row.longitude) : undefined,
  }
}

function clienteToDb(c: Partial<Cliente>): any {
  const row: any = {}
  if (c.razaoSocial !== undefined) row.razao_social = c.razaoSocial
  if (c.nomeFantasia !== undefined) row.nome_fantasia = c.nomeFantasia
  if (c.cnpj !== undefined) row.cnpj = c.cnpj
  if (c.cpf !== undefined) row.cpf = c.cpf
  if (c.contatoNome !== undefined) row.contato_nome = c.contatoNome
  if (c.contatoTelefone !== undefined) row.contato_telefone = c.contatoTelefone
  if (c.contatoEmail !== undefined) row.contato_email = c.contatoEmail
  if (c.endereco !== undefined) row.endereco = c.endereco
  if (c.whatsapp !== undefined) row.whatsapp = c.whatsapp
  if (c.etapa !== undefined) row.etapa = c.etapa
  if (c.score !== undefined) row.score = c.score
  if (c.ultimaInteracao !== undefined) row.ultima_interacao = c.ultimaInteracao
  if (c.diasInativo !== undefined) row.dias_inativo = c.diasInativo
  if (c.valorEstimado !== undefined) row.valor_estimado = c.valorEstimado
  if (c.produtosInteresse !== undefined) row.produtos_interesse = c.produtosInteresse
  if (c.vendedorId !== undefined) row.vendedor_id = c.vendedorId
  if (c.dataEntradaEtapa !== undefined) row.data_entrada_etapa = c.dataEntradaEtapa
  if (c.notas !== undefined) row.notas = c.notas
  if (c.origemLead !== undefined) row.origem_lead = c.origemLead
  if (c.dataEnvioAmostra !== undefined) row.data_envio_amostra = c.dataEnvioAmostra
  if (c.statusAmostra !== undefined) row.status_amostra = c.statusAmostra
  if (c.resultadoAmostra !== undefined) row.resultado_amostra = c.resultadoAmostra
  if (c.dataResultadoAmostra !== undefined) row.data_resultado_amostra = c.dataResultadoAmostra
  if (c.motivoReprovacao !== undefined) row.motivo_reprovacao = c.motivoReprovacao
  if (c.whatsappValido !== undefined) row.whatsapp_valido = c.whatsappValido
  if (c.whatsappJid !== undefined) row.whatsapp_jid = c.whatsappJid
  if (c.whatsappValidadoEm !== undefined) row.whatsapp_validado_em = c.whatsappValidadoEm
  if (c.googlePlaceId !== undefined) row.google_place_id = c.googlePlaceId
  if (c.googleRating !== undefined) row.google_rating = c.googleRating
  if (c.googleReviews !== undefined) row.google_reviews = c.googleReviews
  if (c.website !== undefined) row.website = c.website
  if (c.latitude !== undefined) row.latitude = c.latitude
  if (c.longitude !== undefined) row.longitude = c.longitude
  return row
}

function vendedorFromDb(row: any): Vendedor {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    telefone: row.telefone || '',
    cargo: row.cargo,
    avatar: row.avatar || '',
    metaVendas: Number(row.meta_vendas) || 0,
    metaLeads: row.meta_leads || 0,
    metaConversao: Number(row.meta_conversao) || 0,
    ativo: row.ativo,
  }
}

function tarefaFromDb(row: any): Tarefa {
  return {
    id: row.id,
    titulo: row.titulo,
    descricao: row.descricao || '',
    data: row.data,
    hora: row.hora || '',
    tipo: row.tipo,
    status: row.status,
    prioridade: row.prioridade,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id,
    concluidaEm: row.concluida_em,
    concluidaPor: row.concluida_por,
    criadoEm: row.created_at,
    criadoPor: row.criado_por,
    canalUsado: row.canal_usado,
    objetivo: row.objetivo,
    origem: row.origem,
    justificativaPrazoLongo: row.justificativa_prazo_longo,
    proximaTarefaId: row.proxima_tarefa_id,
    reagendamentos: row.reagendamentos || [],
    origemAutomacaoId: row.origem_automacao_id,
    conclusao: row.conclusao,
    missaoId: row.missao_id,
    diaMissao: row.dia_missao,
    ordem: row.ordem,
    chegadaEm: row.chegada_em,
    saidaEm: row.saida_em,
    localizacaoChegada: row.localizacao_chegada,
    localizacaoSaida: row.localizacao_saida,
    resultado: row.resultado,
    interesse: row.interesse,
    produtosApresentados: row.produtos_apresentados || [],
    proximosPassos: row.proximos_passos,
    amostrasEntregues: row.amostras_entregues,
  }
}

function produtoFromDb(row: any): Produto {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao || '',
    categoria: row.categoria,
    preco: Number(row.preco),
    unidade: row.unidade,
    sku: row.sku,
    ativo: row.ativo,
  }
}

function pedidoFromDb(row: any, itens: any[]): Pedido {
  return {
    id: row.id,
    numero: row.numero,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id,
    observacoes: row.observacoes || '',
    status: row.status,
    itens: itens.map(i => ({
      produtoId: i.produto_id,
      nomeProduto: i.nome_produto,
      sku: i.sku || '',
      unidade: i.unidade,
      preco: Number(i.preco),
      quantidade: i.quantidade,
    })),
    totalValor: Number(row.total_valor),
    dataCriacao: row.data_criacao,
    dataEnvio: row.data_envio || '',
  }
}

function templateFromDb(row: any): Template {
  return {
    id: row.id,
    nome: row.nome,
    canal: row.canal,
    etapa: row.etapa || '',
    assunto: row.assunto,
    corpo: row.corpo,
  }
}

// ============================================
// AUTH
// ============================================

export async function signIn(email: string, password: string) {
  // Use isolated client per login to avoid overwriting the global auth session
  const tempClient = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await tempClient.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function getVendedorByAuthId(authId: string): Promise<Vendedor | null> {
  const { data, error } = await supabase
    .from('vendedores')
    .select('*')
    .eq('auth_id', authId)
    .maybeSingle()
  if (data) return vendedorFromDb(data)

  const { data: userData } = await supabase.auth.admin.getUserById(authId)
  const email = userData.user?.email?.trim().toLowerCase()
  if (!email) return null

  const { data: byEmail } = await supabase
    .from('vendedores')
    .select('*')
    .ilike('email', email)
    .maybeSingle()
  if (!byEmail) return null

  if (!byEmail.auth_id) {
    await supabase.from('vendedores').update({ auth_id: authId }).eq('id', byEmail.id)
  }

  return vendedorFromDb(byEmail)
}

// ============================================
// VENDEDORES
// ============================================

export async function fetchVendedores(): Promise<Vendedor[]> {
  const { data, error } = await supabase.from('vendedores').select('*').order('id')
  if (error) throw error
  return (data || []).map(vendedorFromDb)
}

export async function fetchVendedorById(id: number): Promise<Vendedor | null> {
  const { data, error } = await supabase.from('vendedores').select('*').eq('id', id).single()
  if (error || !data) return null
  return vendedorFromDb(data)
}

// Atualiza email e/ou senha de login de um vendedor via Supabase Admin API.
// Requer service_role key (já configurada no client `supabase` deste arquivo).
export async function updateVendedorCredentials(
  vendedorId: number,
  updates: { email?: string; senha?: string }
): Promise<void> {
  const { data: row, error: fetchError } = await supabase
    .from('vendedores')
    .select('auth_id, email')
    .eq('id', vendedorId)
    .single()
  if (fetchError || !row) throw new Error('Vendedor não encontrado')
  if (!row.auth_id) throw new Error('Vendedor não possui login vinculado (auth_id ausente)')

  const authUpdates: { email?: string; password?: string } = {}
  if (updates.email && updates.email.trim() && updates.email.trim() !== row.email) {
    authUpdates.email = updates.email.trim()
  }
  if (updates.senha && updates.senha.trim()) {
    if (updates.senha.trim().length < 6) throw new Error('Senha deve ter pelo menos 6 caracteres')
    authUpdates.password = updates.senha.trim()
  }

  if (Object.keys(authUpdates).length > 0) {
    const { error: authError } = await supabase.auth.admin.updateUserById(row.auth_id, authUpdates)
    if (authError) throw new Error(`Erro ao atualizar credenciais: ${authError.message}`)
  }

  if (authUpdates.email) {
    const { error: dbError } = await supabase.from('vendedores').update({ email: authUpdates.email }).eq('id', vendedorId)
    if (dbError) throw new Error(`Erro ao atualizar email no banco: ${dbError.message}`)
  }
}

/** Localiza um vendedor pelo número de WhatsApp (campo telefone).
 *  O telefone pode estar salvo com máscara/espaços e com/sem 55 e 9º dígito,
 *  então a comparação é feita em dígitos normalizados (tabela é pequena). */
export async function findVendedorByPhone(phone: string): Promise<Vendedor | null> {
  const clean = phone.replace(/\D/g, '')
  if (!clean) return null

  const formatted = formatBrazilianPhone(clean)
  const variations = generateBrazilianPhoneVariations(formatted)

  // Candidatos: número completo e sem o prefixo 55
  const candidates = new Set<string>()
  for (const v of variations) {
    candidates.add(v)
    if (v.startsWith('55')) candidates.add(v.slice(2))
  }

  const { data, error } = await supabase
    .from('vendedores')
    .select('*')
    .eq('ativo', true)
    .not('telefone', 'is', null)

  if (error || !data || data.length === 0) return null

  const match = data.find(v => {
    const tel = (v.telefone || '').replace(/\D/g, '')
    if (tel.length < 10) return false
    // Match exato ou com/sem o 9º dígito, com/sem 55
    return [...candidates].some(c => tel === c || tel.endsWith(c) || c.endsWith(tel))
  })
  return match ? vendedorFromDb(match) : null
}

// ============================================
// CLIENTES
// ============================================

export async function fetchClientes(): Promise<Cliente[]> {
  const PAGE_SIZE = 1000
  let allRows: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from('clientes').select('*').order('id').range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows.map(clienteFromDb)
}

export async function fetchClientesByVendedor(vendedorId: number): Promise<Cliente[]> {
  const PAGE_SIZE = 1000
  let allRows: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from('clientes').select('*').eq('vendedor_id', vendedorId).order('id').range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows.map(clienteFromDb)
}

export async function searchClientes(term: string, vendedorId?: number): Promise<Cliente[]> {
  // Escape PostgREST special characters to prevent query errors
  const safeTerm = term.replace(/[%_\\]/g, c => `\\${c}`)
  let query = supabase.from('clientes').select('*').or(`razao_social.ilike.%${safeTerm}%,cnpj.ilike.%${safeTerm}%,contato_nome.ilike.%${safeTerm}%`).order('razao_social').limit(10)
  if (vendedorId) query = query.eq('vendedor_id', vendedorId)
  const { data, error } = await query
  if (error) throw error
  return (data || []).map(clienteFromDb)
}

export async function fetchClienteById(id: number): Promise<Cliente | null> {
  const { data, error } = await supabase.from('clientes').select('*').eq('id', id).single()
  if (error || !data) return null
  return clienteFromDb(data)
}

/**
 * Encontra o cliente dono de um número de telefone/WhatsApp.
 * Compara dígitos normalizados (o banco pode ter "(31) 99999-1234",
 * "31999991234", "5531999991234"...). Se mais de um cliente tem o
 * mesmo número (duplicatas), prefere o da carteira do vendedor da
 * sessão — senão pegava um card arbitrário e a conversa caía na
 * janela do cliente errado.
 */
export async function findClienteByPhone(phone: string, vendedorId?: number): Promise<Cliente | null> {
  const clean = phone.replace(/\D/g, '')
  if (!clean) return null

  const formatted = formatBrazilianPhone(clean)
  const variations = generateBrazilianPhoneVariations(formatted)
  // Match exato por dígitos — ilike parcial pegava cliente errado
  const wanted = new Set(variations)
  const wantedShort = new Set(variations.map(v => v.replace(/^55/, '')))

  const { data: candidates, error } = await supabase
    .from('clientes')
    .select('id, razao_social, contato_nome, contato_telefone, contato_celular, whatsapp, vendedor_id, etapa')
    .or('contato_celular.not.is.null,whatsapp.not.is.null,contato_telefone.not.is.null')

  if (error || !candidates) return null
  const seen = new Set<number>()
  const matches: any[] = []

  for (const c of candidates) {
    if (seen.has(c.id)) continue
    const phones = [c.whatsapp, c.contato_celular, c.contato_telefone]
      .filter(Boolean)
      .map((p: string) => p.replace(/\D/g, ''))
    for (const p of phones) {
      const normalized = p.startsWith('55') && p.length >= 12 ? p : `55${p}`
      if (wanted.has(normalized) || wantedShort.has(p) || wantedShort.has(p.replace(/^55/, ''))) {
        seen.add(c.id)
        matches.push(c)
        break
      }
    }
  }

  // Se a sessão é do WhatsApp pessoal de um usuário (vendedorId informado), SOMENTE vincula a card
  // pertencente a esse MESMO usuário! Nunca anexar conversa pessoal do WhatsApp de um usuário no card de outro!
  const filteredMatches = vendedorId
    ? matches.filter(m => m.vendedor_id === vendedorId)
    : matches

  if (filteredMatches.length === 0) return null

  filteredMatches.sort((a, b) => b.id - a.id)

  const { data: full } = await supabase.from('clientes').select('*').eq('id', filteredMatches[0].id).single()
  return full ? clienteFromDb(full) : null
}

export async function fetchClientesByIds(ids: number[]): Promise<Cliente[]> {
  if (ids.length === 0) return []
  const { data, error } = await supabase.from('clientes').select('*').in('id', ids)
  if (error) throw error
  return (data || []).map(clienteFromDb)
}

// ── Travas de funil (espelho da matriz aplicada no frontend) ───────────────
function normEmpresaFunil(t?: string): string {
  return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function mesmaEmpresaRows(a: any, b: any): boolean {
  if (!a || !b) return false
  if (a.id && b.id && a.id === b.id) return true
  const famA = a.empresa_funil_id || a.empresaFunilId || a.id
  const famB = b.empresa_funil_id || b.empresaFunilId || b.id
  if (famA && famB && famA === famB) return true
  const docA = String(a.cnpj || a.cpf || '').replace(/\D/g, '')
  const docB = String(b.cnpj || b.cpf || '').replace(/\D/g, '')
  if (docA && docB) return docA === docB
  if (a.omie_codigo && b.omie_codigo) return String(a.omie_codigo) === String(b.omie_codigo)
  const nomeA = normEmpresaFunil(a.razao_social || a.razaoSocial)
  const nomeB = normEmpresaFunil(b.razao_social || b.razaoSocial)
  return Boolean(nomeA) && nomeA === nomeB
}

function etapasConflitoCardUnicoBackend(etapaDestino?: string): string[] {
  switch (etapaDestino) {
    case 'lead': return ['lead']
    case 'prospecção': return ['prospecção', 'amostra', 'proposta', 'negociacao']
    case 'amostra': return ['prospecção', 'amostra']
    case 'proposta':
    case 'negociacao': return ['prospecção', 'proposta', 'negociacao']
    default: return []
  }
}

function pedidoAmostraOperacionalRow(p: any): boolean {
  return p?.tipo === 'bonificacao' && !String(p?.numero || '').toUpperCase().startsWith('BON-') && p?.status !== 'cancelado'
}

function saidaAmostraDesfechoPermitidaBackend(row: any, toStage: string, changes: Partial<Cliente>): boolean {
  if (changes.resultadoAmostra) return true
  const motivo = normEmpresaFunil(changes.motivoReprovacao)
  if (toStage === 'amostra_perdida' && motivo && (motivo.includes('nao receb') || motivo.includes('perdida') || motivo.includes('cancelad'))) return true
  if (row.status_amostra === 'cancelamento_pendente' && ['prospecção', 'amostra_perdida', 'perdido'].includes(toStage)) return true
  return false
}

async function validarCardUnicoBackend(candidate: any, etapaDestino: string, excludeId?: number): Promise<void> {
  const etapas = etapasConflitoCardUnicoBackend(etapaDestino)
  if (etapas.length === 0) return
  const { data, error } = await supabase
    .from('clientes')
    .select('id, razao_social, cnpj, cpf, omie_codigo, empresa_funil_id, etapa, arquivado_duplicata')
    .in('etapa', etapas)
    .eq('arquivado_duplicata', false)
    .limit(1000)
  if (error) throw error
  const conflito = (data || []).find((row: any) => row.id !== excludeId && mesmaEmpresaRows(row, candidate))
  if (conflito) throw new Error(`Já existe um card aberto em ${conflito.etapa} para este cliente (card ${conflito.id}).`)
}

async function validarMudancaEtapaFunilBackend(clienteId: number, toStage: string, changes: Partial<Cliente>): Promise<void> {
  const { data: row, error } = await supabase.from('clientes').select('*').eq('id', clienteId).maybeSingle()
  if (error) throw error
  if (!row || row.etapa === toStage) return

  if (row.etapa === 'amostra' && !row.resultado_amostra) {
    const { data: pedidosRows, error: pedidosError } = await supabase
      .from('pedidos')
      .select('id, numero, status, tipo')
      .eq('cliente_id', clienteId)
      .eq('tipo', 'bonificacao')
      .neq('status', 'cancelado')
      .limit(20)
    if (pedidosError) throw pedidosError
    const pendente = Boolean((pedidosRows || []).some(pedidoAmostraOperacionalRow) || row.status_amostra || row.data_envio_amostra)
    if (pendente && !saidaAmostraDesfechoPermitidaBackend(row, toStage, changes)) {
      throw new Error('Amostra pendente de resultado — registre o resultado antes de mover.')
    }
  }
  await validarCardUnicoBackend(row, toStage, clienteId)
}

export async function insertCliente(c: Omit<Cliente, 'id'>): Promise<Cliente> {
  await validarCardUnicoBackend({ ...c, id: -1 }, c.etapa, -1)
  const row = clienteToDb(c)
  const { data, error } = await supabase.from('clientes').insert(row).select().single()
  if (error) throw error
  return clienteFromDb(data)
}

export async function updateCliente(id: number, c: Partial<Cliente>): Promise<void> {
  if (c.etapa !== undefined) await validarMudancaEtapaFunilBackend(id, c.etapa, c)
  const row = clienteToDb(c)
  row.updated_at = new Date().toISOString()
  const { error } = await supabase.from('clientes').update(row).eq('id', id)
  if (error) throw error
}

// ============================================
// TAREFAS
// ============================================

function normalizarTipoTarefaNovoFluxo(tipo: string | undefined, texto = ''): string {
  if (tipo && ['ligacao', 'whatsapp', 'email', 'visita', 'reuniao'].includes(tipo)) return tipo
  const txt = texto.toLowerCase()
  if (/whatsapp|whats|zap/.test(txt)) return 'whatsapp'
  if (/e-mail|email|enviar proposta|enviar cota/.test(txt)) return 'email'
  if (/visita|visitar/.test(txt)) return 'visita'
  if (/reuni[aã]o|meeting/.test(txt)) return 'reuniao'
  return 'ligacao'
}

function inferirObjetivoTarefa(titulo = '', descricao = ''): NonNullable<Tarefa['objetivo']> {
  const txt = `${titulo} ${descricao}`.toLowerCase()
  if (/cobran|boleto|pagamento|inadimpl/.test(txt)) return 'cobranca'
  if (/cota[çc][ãa]o|cotar/.test(txt)) return 'cotacao'
  if (/satisfa[çc][ãa]o|p[óo]s-venda|pos-venda|entrega|feedback/.test(txt)) return 'pos_venda'
  if (/proposta|oferta|venda|pedido|amostra|apresentar/.test(txt)) return 'oferta_venda'
  return 'relacionamento'
}

export async function fetchTarefasByVendedor(vendedorId: number): Promise<Tarefa[]> {
  const { data, error } = await supabase.from('tarefas').select('*').eq('vendedor_id', vendedorId).order('data')
  if (error) throw error
  return (data || []).map(tarefaFromDb)
}

export async function updateTarefaStatus(id: number, status: 'pendente' | 'concluida'): Promise<void> {
  const { error } = await supabase.from('tarefas').update({ status }).eq('id', id)
  if (error) throw error
}

export async function remarcarTarefa(id: number, data: string, hora?: string): Promise<void> {
  const updates: Record<string, string> = { data }
  if (hora !== undefined) updates.hora = hora
  const { error } = await supabase.from('tarefas').update(updates).eq('id', id)
  if (error) throw error
}

export async function insertTarefa(t: Omit<Tarefa, 'id'>): Promise<Tarefa> {
  const tipo = normalizarTipoTarefaNovoFluxo(t.tipo, `${t.titulo || ''} ${t.descricao || ''}`)
  // Trava anti-duplicidade (item 1b): recusa tarefa repetida para o mesmo cliente
  // com mesmo título e mesma data criada nos últimos 2 minutos.
  if (t.clienteId && t.titulo && t.data) {
    try {
      const doisMinAtras = new Date(Date.now() - 2 * 60 * 1000).toISOString()
      const { data: dup } = await supabase.from('tarefas').select('*')
        .eq('cliente_id', t.clienteId).eq('titulo', t.titulo).eq('data', t.data)
        .gte('created_at', doisMinAtras).order('created_at', { ascending: false }).limit(1)
      if (dup && dup.length > 0) return tarefaFromDb(dup[0])
    } catch { /* falha na checagem não impede a criação */ }
  }
  const { data, error } = await supabase.from('tarefas').insert({
    titulo: t.titulo, descricao: t.descricao, data: t.data, hora: t.hora || null,
    tipo, status: t.status, prioridade: t.prioridade,
    cliente_id: t.clienteId || null, vendedor_id: t.vendedorId || null,
    criado_por: t.criadoPor || null,
    objetivo: t.objetivo || inferirObjetivoTarefa(t.titulo, t.descricao),
    origem: t.origem || ((t.origemAutomacaoId || t.missaoId) ? 'automatica' : 'manual'),
    justificativa_prazo_longo: t.justificativaPrazoLongo || null,
    proxima_tarefa_id: t.proximaTarefaId || null,
    missao_id: t.missaoId || null, dia_missao: t.diaMissao || null, ordem: t.ordem || null,
    chegada_em: t.chegadaEm || null, saida_em: t.saidaEm || null,
    localizacao_chegada: t.localizacaoChegada || null,
    localizacao_saida: t.localizacaoSaida || null,
    resultado: t.resultado || null, interesse: t.interesse || null,
    produtos_apresentados: t.produtosApresentados || [],
    proximos_passos: t.proximosPassos || null,
    amostras_entregues: t.amostrasEntregues || 0,
  }).select().single()
  if (error) throw error
  return tarefaFromDb(data)
}

const CAMPOS_CADASTRO_PADRAO_BACKEND = [
  'contato_comprador',
  'contato_financeiro',
  'email_boleto',
  'telefone_empresa',
  'endereco_completo',
  'segmento',
  'presenca_digital',
  'produtos_interesse',
] as const

const CADASTRO_CAMPO_LABEL_BACKEND: Record<string, string> = {
  contato_comprador: 'Contato Comprador',
  contato_financeiro: 'Contato Financeiro',
  email_boleto: 'E-mail para boleto',
  telefone_empresa: 'Telefone da empresa',
  endereco_completo: 'Endereço completo',
  segmento: 'Segmento',
  presenca_digital: 'Site ou rede social',
  produtos_interesse: 'Produtos de interesse',
}

function camposFaltantesCadastroRow(row: any, camposObrigatorios: string[]): string[] {
  const ok = (v: any) => !!(v && String(v).trim())
  const justAtivas = new Set(
    (Array.isArray(row.cadastro_justificativas || row.cadastroJustificativas) ? (row.cadastro_justificativas || row.cadastroJustificativas) : [])
      .filter((j: any) => j && j.ativo !== false && ok(j.justificativa))
      .map((j: any) => String(j.campo))
  )
  const faltantes: string[] = []
  for (const campo of camposObrigatorios) {
    if (justAtivas.has(campo)) continue
    let preenchido = false
    if (campo === 'contato_comprador') {
      // Item B (lote 30/11): contato comprador e inteiramente opcional - nunca conta como pendencia.
      preenchido = true
    } else if (campo === 'contato_financeiro') {
      const nome = row.contato_financeiro_nome ?? row.contatoFinanceiroNome
      const tel = row.contato_financeiro_telefone ?? row.contatoFinanceiroTelefone
      const email = row.contato_financeiro_email ?? row.contatoFinanceiroEmail
      preenchido = ok(nome) && ok(tel) && ok(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())
    } else if (campo === 'email_boleto') {
      const eb = row.email_boleto ?? row.emailBoleto
      preenchido = ok(eb) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(eb).trim())
    } else if (campo === 'telefone_empresa') {
      preenchido = ok(row.contato_telefone ?? row.contatoTelefone) || ok(row.contato_celular ?? row.contatoCelular) || ok(row.contato_telefone_fixo ?? row.contatoTelefoneFixo) || ok(row.whatsapp)
    } else if (campo === 'endereco_completo') {
      preenchido = ok(row.endereco_rua ?? row.enderecoRua)
        && ok(row.endereco_numero ?? row.enderecoNumero)
        && ok(row.endereco_bairro ?? row.enderecoBairro)
        && ok(row.endereco_cidade ?? row.enderecoCidade)
        && ok(row.endereco_estado ?? row.enderecoEstado)
        && ok(row.endereco_cep ?? row.enderecoCep)
    } else if (campo === 'segmento') {
      preenchido = ok(row.segmento)
    } else if (campo === 'presenca_digital') {
      preenchido = ok(row.website) || ok(row.instagram) || ok(row.facebook) || ok(row.linkedin)
    } else if (campo === 'produtos_interesse') {
      const lista: string[] = row.produtos_interesse ?? row.produtosInteresse ?? []
      const qtds: Record<string, any> = row.produtos_quantidades_mensais ?? row.produtosQuantidadesMensais ?? {}
      preenchido = Array.isArray(lista) && lista.length > 0 && lista.every((nome: string) => {
        const v = qtds[nome]
        const kg = typeof v === 'number' ? v : v?.kgMes
        return typeof kg === 'number' && Number.isFinite(kg) && kg > 0
      })
    }
    if (!preenchido) faltantes.push(campo)
  }
  return faltantes
}

export async function criarTarefasAutomaticasNovoCliente(clienteOuRow: any): Promise<void> {
  // Chave master (Parâmetros): desligada por padrão. Cadastro inicial é geração autônoma.
  if (!(await geracaoAutomaticaTarefasAtiva())) return
  const clienteId = Number(clienteOuRow?.id)
  if (!clienteId) return
  const vendedorId = clienteOuRow?.vendedorId ?? clienteOuRow?.vendedor_id ?? null
  // Cliente nos Bancos (sem vendedor) não gera tarefa para ninguém até ser redistribuído
  if (!vendedorId) return

  let tituloProdutos = 'Incluir produtos de interesse do cliente'
  let tituloCadastro = 'Completar cadastro'
  let camposObrigatorios: string[] = [...CAMPOS_CADASTRO_PADRAO_BACKEND]

  try {
    const { data: cfgRows } = await supabase
      .from('atividades')
      .select('descricao')
      .eq('tipo', 'store:parametros_listas')
      .order('id', { ascending: false })
      .limit(1)
    if (cfgRows && cfgRows.length > 0 && cfgRows[0].descricao) {
      const parsed = JSON.parse(cfgRows[0].descricao)
      if (Array.isArray(parsed?.camposCadastroObrigatorios) && parsed.camposCadastroObrigatorios.length > 0) {
        camposObrigatorios = parsed.camposCadastroObrigatorios
      }
      if (parsed?.tarefasPadraoCadastro?.incluirProdutos?.trim()) {
        tituloProdutos = parsed.tarefasPadraoCadastro.incluirProdutos.trim()
      }
      if (parsed?.tarefasPadraoCadastro?.completarCadastro?.trim()) {
        tituloCadastro = parsed.tarefasPadraoCadastro.completarCadastro.trim()
      }
    }
  } catch { /* usa padrões */ }

  const addDias = (dias: number) => {
    const d = new Date()
    d.setDate(d.getDate() + dias)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  await insertTarefa({
    titulo: tituloProdutos,
    descricao: 'Levantar e registrar os produtos de interesse do cliente com consumo mensal em kg.',
    data: addDias(5),
    tipo: 'ligacao',
    objetivo: 'relacionamento',
    origem: 'automatica',
    criadoPor: 'Automação',
    status: 'pendente',
    prioridade: 'media',
    clienteId,
    vendedorId: vendedorId || undefined,
  })

  const faltantes = camposFaltantesCadastroRow(clienteOuRow, camposObrigatorios)
  if (faltantes.length > 0) {
    const listaLabels = faltantes.map(c => CADASTRO_CAMPO_LABEL_BACKEND[c] || c).join(', ')
    await insertTarefa({
      titulo: tituloCadastro,
      descricao: `Campos pendentes: ${listaLabels}.`,
      data: addDias(15),
      tipo: 'ligacao',
      objetivo: 'relacionamento',
      origem: 'automatica',
      criadoPor: 'Automação',
      status: 'pendente',
      prioridade: 'media',
      clienteId,
      vendedorId: vendedorId || undefined,
    })
  }
}

// ============================================
// PRODUTOS
// ============================================

export async function fetchProdutosAtivos(): Promise<Produto[]> {
  const { data, error } = await supabase.from('produtos').select('*').eq('ativo', true).order('categoria, nome')
  if (error) throw error
  return (data || []).map(produtoFromDb)
}

// ============================================
// PEDIDOS
// ============================================

export async function insertPedido(p: Omit<Pedido, 'id'>): Promise<Pedido> {
  const itensJson = (p.itens || []).map(i => ({
    produto_id: i.produtoId,
    nome_produto: i.nomeProduto,
    sku: i.sku || '',
    unidade: i.unidade,
    preco: i.preco,
    quantidade: i.quantidade,
  }))
  if (itensJson.length === 0) throw new Error('Pedido não pode ser criado sem itens')
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
  const somaItens = round2(itensJson.reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
  if (round2(Number(p.totalValor || 0)) !== somaItens) {
    throw new Error(`Total do pedido (R$ ${round2(Number(p.totalValor || 0)).toFixed(2)}) difere da soma dos itens (R$ ${somaItens.toFixed(2)})`)
  }

  const { data, error } = await supabase.rpc('insert_pedido_atomico_v2', {
    p_numero: p.numero,
    p_cliente_id: p.clienteId,
    p_vendedor_id: p.vendedorId,
    p_observacoes: p.observacoes || '',
    p_status: p.status,
    p_total_valor: somaItens,
    p_data_criacao: p.dataCriacao || new Date().toISOString(),
    p_data_envio: p.dataEnvio || null,
    p_itens: itensJson,
    p_tipo: p.tipo || 'venda',
    p_forma_pagamento: p.formaPagamento || 'À vista',
    p_tipo_frete: p.tipoFrete || null,
    p_endereco_diferente: false,
    p_endereco_entrega_rua: null,
    p_endereco_entrega_numero: null,
    p_endereco_entrega_bairro: null,
    p_endereco_entrega_cidade: null,
    p_endereco_entrega_estado: null,
    p_endereco_entrega_cep: null,
  })
  if (error) throw error
  return pedidoFromDb(data, itensJson)
}

export async function updatePedidoStatus(id: number, status: string): Promise<void> {
  const row: any = { status }
  if (status === 'enviado') row.data_envio = new Date().toISOString()
  const { error } = await supabase.from('pedidos').update(row).eq('id', id)
  if (error) throw error
}

export async function fetchPedidos(): Promise<Pedido[]> {
  const { data, error } = await supabase.from('pedidos').select('*').order('data_criacao', { ascending: false }).limit(100)
  if (error) throw error
  return (data || []).map(row => pedidoFromDb(row, row.itens || []))
}

export async function getPedidoOwner(id: number): Promise<{ vendedorId: number | null; clienteId: number | null } | null> {
  const { data, error } = await supabase.from('pedidos').select('vendedor_id, cliente_id').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? { vendedorId: data.vendedor_id ?? null, clienteId: data.cliente_id ?? null } : null
}

// ============================================
// INTERAÇÕES
// ============================================

export async function insertInteracao(i: Omit<Interacao, 'id'>): Promise<void> {
  const { error } = await supabase.from('interacoes').insert({
    cliente_id: i.clienteId,
    tipo: i.tipo,
    assunto: i.assunto || '',
    descricao: i.descricao,
    automatico: i.automatico || false,
  })
  if (error) throw error
}

export async function fetchInteracoes(): Promise<Interacao[]> {
  const { data, error } = await supabase.from('interacoes').select('*').order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  return (data || []).map((row: any) => ({
    id: row.id,
    clienteId: row.cliente_id,
    tipo: row.tipo,
    data: row.created_at || '',
    assunto: row.assunto || '',
    descricao: row.descricao || '',
    automatico: row.automatico || false,
  }))
}

// ============================================
// ATIVIDADES
// ============================================

export async function insertAtividade(a: { tipo: string; descricao: string; vendedorNome: string }): Promise<void> {
  const { error } = await supabase.from('atividades').insert({
    tipo: a.tipo, descricao: a.descricao, vendedor_nome: a.vendedorNome,
  })
  if (error) throw error
}

export interface Atividade {
  id: number
  tipo: string
  descricao: string
  vendedorNome: string
  timestamp: string
}

export async function fetchAtividadesByVendedor(vendedorNome: string, limit = 200): Promise<Atividade[]> {
  const { data, error } = await supabase
    .from('atividades')
    .select('*')
    .eq('vendedor_nome', vendedorNome)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data || []).map((row: any) => ({
    id: row.id,
    tipo: row.tipo,
    descricao: row.descricao,
    vendedorNome: row.vendedor_nome || 'Sistema',
    timestamp: row.created_at,
  }))
}

export async function fetchAllAtividades(limit = 500): Promise<Atividade[]> {
  const { data, error } = await supabase
    .from('atividades')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data || []).map((row: any) => ({
    id: row.id,
    tipo: row.tipo,
    descricao: row.descricao,
    vendedorNome: row.vendedor_nome || 'Sistema',
    timestamp: row.created_at,
  }))
}

// ============================================
// WHATSAPP MESSAGES
// ============================================

export interface WhatsAppMessage {
  id?: number
  numero: string
  clienteId?: number
  vendedorId?: number
  direcao: 'enviada' | 'recebida'
  mensagem: string
  tipo?: string
  mediaUrl?: string
  fileName?: string
  mimetype?: string
  createdAt?: string
}

let waMediaColumnKnown: boolean | null = null

/**
 * Faz upload de mídia de mensagem WhatsApp para o bucket `whatsapp-media`
 * no Supabase Storage e retorna a URL pública. Cria o bucket se não existir.
 */
export async function uploadWhatsAppMedia(buffer: Buffer, mimetype: string, fileName?: string): Promise<string | null> {
  try {
    const { data: buckets } = await supabase.storage.listBuckets()
    if (!buckets?.some(b => b.name === 'whatsapp-media')) {
      const { error: createErr } = await supabase.storage.createBucket('whatsapp-media', { public: true })
      if (createErr && !/already exists|duplicate/i.test(createErr.message)) {
        log.warn({ err: createErr }, 'Falha ao criar bucket whatsapp-media')
      }
    }
    const ext = fileName?.includes('.') ? fileName.split('.').pop() : (mimetype.split('/')[1]?.split(';')[0] || 'bin')
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const { error: upErr } = await supabase.storage
      .from('whatsapp-media')
      .upload(path, buffer, { contentType: mimetype, upsert: false })
    if (upErr) {
      log.warn({ err: upErr }, 'Falha ao subir mídia WhatsApp')
      return null
    }
    const { data } = supabase.storage.from('whatsapp-media').getPublicUrl(path)
    return data?.publicUrl || null
  } catch (err) {
    log.warn({ err }, 'Erro no upload de mídia WhatsApp')
    return null
  }
}

export async function insertWhatsAppMessage(msg: Omit<WhatsAppMessage, 'id' | 'createdAt'>, externalId?: string): Promise<void> {
  if (externalId) {
    try {
      if (!(await claimWhatsAppExternalId(externalId))) return // já gravada (re-sync)
    } catch { /* KV falhou — segue sem dedup */ }
  }
  const base: Record<string, any> = {
    numero: msg.numero,
    cliente_id: msg.clienteId || null,
    vendedor_id: msg.vendedorId || null,
    direcao: msg.direcao,
    mensagem: msg.mensagem,
    tipo: msg.tipo || 'text',
  }
  const hasMedia = !!(msg.mediaUrl || msg.fileName || msg.mimetype)
  const withMedia = { ...base, media_url: msg.mediaUrl || null, file_name: msg.fileName || null, mimetype: msg.mimetype || null }

  let insertedId: number | undefined
  let inserted = false
  if (waMediaColumnKnown !== false && (hasMedia || waMediaColumnKnown === true)) {
    const { data, error } = await supabase.from('whatsapp_messages').insert(withMedia).select('id')
    if (!error) { waMediaColumnKnown = true; inserted = true; insertedId = data?.[0]?.id }
    else if (/media_url|file_name|mimetype/i.test(error.message)) {
      waMediaColumnKnown = false
    } else {
      throw error
    }
  }
  if (!inserted) {
    const { data, error } = await supabase.from('whatsapp_messages').insert(base).select('id')
    if (error) throw error
    insertedId = data?.[0]?.id
  }
  // Sem acesso ao dashboard p/ rodar ALTER TABLE: metadados de mídia ficam no
  // KV whatsapp_session (mesmo padrão dos links da Academia).
  if (hasMedia && insertedId) {
    try {
      await kvSet(`${WA_MEDIA_PREFIX}${insertedId}`, { url: msg.mediaUrl, fileName: msg.fileName, mimetype: msg.mimetype })
    } catch (err) {
      log.warn({ err, id: insertedId }, 'Falha ao gravar mídia da mensagem no KV')
    }
  }
}

const WA_MEDIA_PREFIX = 'wa_media:'

// Dedup de mensagens WhatsApp por ID externo — sem coluna própria no DB,
// usa o KV whatsapp_session (chave wa_seen:{id}). Evita duplicar o histórico
// quando o WhatsApp re-sincroniza mensagens após reconexão.
const WA_SEEN_PREFIX = 'wa_seen:'

export async function claimWhatsAppExternalId(waId: string): Promise<boolean> {
  const existing = await kvGet<number>(`${WA_SEEN_PREFIX}${waId}`)
  if (existing !== null && existing !== undefined) return false
  await kvSet(`${WA_SEEN_PREFIX}${waId}`, 1)
  return true
}

/** Retorna o conjunto de IDs ainda não vistos (batch, uma query) */
export async function filterNewWhatsAppExternalIds(waIds: string[]): Promise<Set<string>> {
  if (!waIds.length) return new Set()
  const { data } = await supabase
    .from('whatsapp_session')
    .select('key')
    .in('key', waIds.map(id => `${WA_SEEN_PREFIX}${id}`))
  const seen = new Set((data || []).map((r: any) => r.key))
  return new Set(waIds.filter(id => !seen.has(`${WA_SEEN_PREFIX}${id}`)))
}

export async function markWhatsAppExternalIds(waIds: string[]): Promise<void> {
  if (!waIds.length) return
  await supabase.from('whatsapp_session').upsert(
    waIds.map(id => ({ key: `${WA_SEEN_PREFIX}${id}`, value: '1', updated_at: new Date().toISOString() }))
  )
}

/** Mescla metadados de mídia guardados no KV whatsapp_session (fallback sem coluna media_url) */
async function attachMediaFromKV(msgs: WhatsAppMessage[]): Promise<WhatsAppMessage[]> {
  const keyed = msgs.filter(m => m.id && (!m.mediaUrl || !m.fileName || !m.mimetype))
  if (!keyed.length) return msgs
  const { data, error } = await supabase
    .from('whatsapp_session')
    .select('key, value')
    .in('key', keyed.map(m => `${WA_MEDIA_PREFIX}${m.id}`))
  if (error || !data) return msgs
  const map = new Map<string, { url?: string; fileName?: string; mimetype?: string }>()
  for (const row of data) {
    try { map.set(row.key, JSON.parse(row.value)) } catch { /* ignora */ }
  }
  for (const m of keyed) {
    const kv = map.get(`${WA_MEDIA_PREFIX}${m.id}`)
    if (kv) {
      m.mediaUrl = m.mediaUrl || kv.url || undefined
      m.fileName = m.fileName || kv.fileName || undefined
      m.mimetype = m.mimetype || kv.mimetype || undefined
    }
  }
  return msgs
}

export async function fetchWhatsAppMessages(numero: string, limit = 100, vendedorId?: number): Promise<WhatsAppMessage[]> {
  const digits = numero.replace(/\D/g, '')
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(4) : digits.slice(-8)
  if (!digits || digits.length < 8 || /^(\d)\1{7,}$/.test(local)) {
    return []
  }
  const cleanNum = formatBrazilianPhone(digits)
  const mapRows = async (rows: any[] | null) => attachMediaFromKV((rows || []).map((row: any) => ({
    id: row.id,
    numero: row.numero,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id,
    direcao: row.direcao,
    mensagem: row.mensagem,
    tipo: row.tipo || 'text',
    mediaUrl: row.media_url || undefined,
    fileName: row.file_name || undefined,
    mimetype: row.mimetype || undefined,
    createdAt: row.created_at,
  })))

  // Busca primeiro o número exato. Variações com/sem 9º dígito entram só como fallback
  // para nunca misturar conversas quando números diferentes colidem na normalização.
  let exactQ = supabase
    .from('whatsapp_messages')
    .select('*')
    .eq('numero', cleanNum)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (vendedorId) exactQ = exactQ.eq('vendedor_id', vendedorId)
  const exactRes = await exactQ
  if (exactRes.error) throw exactRes.error
  if ((exactRes.data || []).length > 0) return mapRows(exactRes.data)

  const fallbackNums = generateBrazilianPhoneVariations(cleanNum).filter(n => n !== cleanNum)
  if (fallbackNums.length === 0) return []
  let fallbackQ = supabase
    .from('whatsapp_messages')
    .select('*')
    .in('numero', fallbackNums)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (vendedorId) fallbackQ = fallbackQ.eq('vendedor_id', vendedorId)
  const fallbackRes = await fallbackQ
  if (fallbackRes.error) throw fallbackRes.error
  return mapRows(fallbackRes.data)
}

export async function fetchWhatsAppMessagesByCliente(clienteId: number, limit = 100): Promise<WhatsAppMessage[]> {
  const { data: cliRow } = await supabase.from('clientes').select('vendedor_id').eq('id', clienteId).maybeSingle()
  let q = supabase
    .from('whatsapp_messages')
    .select('*')
    .eq('cliente_id', clienteId)
    .order('created_at', { ascending: true })
    .limit(limit)
  // Só exibe mensagens da sessão WhatsApp do próprio dono do card (ou do bot sem vendedor_id),
  // impedindo que mensagens do WhatsApp pessoal de outro usuário apareçam neste card!
  if (cliRow?.vendedor_id) {
    q = q.or(`vendedor_id.eq.${cliRow.vendedor_id},vendedor_id.is.null`)
  }
  const { data, error } = await q
  if (error) throw error
  return attachMediaFromKV((data || []).map((row: any) => ({
    id: row.id,
    numero: row.numero,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id,
    direcao: row.direcao,
    mensagem: row.mensagem,
    tipo: row.tipo || 'text',
    mediaUrl: row.media_url || undefined,
    fileName: row.file_name || undefined,
    mimetype: row.mimetype || undefined,
    createdAt: row.created_at,
  })))
}

/** Busca as últimas N mensagens por conversa para um vendedor, para pré-popular cache após reconexão */
export async function fetchRecentWhatsAppMessagesByVendedor(
  vendedorId: number,
  perChat = 50,
  maxChats = 50
): Promise<WhatsAppMessage[]> {
  const { data, error } = await supabase
    .from('whatsapp_messages')
    .select('*')
    .eq('vendedor_id', vendedorId)
    .order('created_at', { ascending: false })
    .limit(perChat * maxChats)
  if (error) throw error
  if (!data || data.length === 0) return []
  // Group by numero, keep last perChat per group
  const byNumber = new Map<string, any[]>()
  for (const row of data) {
    const arr = byNumber.get(row.numero) || []
    if (arr.length < perChat) arr.push(row)
    byNumber.set(row.numero, arr)
  }
  const result: WhatsAppMessage[] = []
  for (const arr of byNumber.values()) {
    for (const row of arr.reverse()) {
      result.push({
        id: row.id,
        numero: row.numero,
        clienteId: row.cliente_id,
        vendedorId: row.vendedor_id,
        direcao: row.direcao,
        mensagem: row.mensagem,
        tipo: row.tipo || 'text',
        mediaUrl: row.media_url || undefined,
        fileName: row.file_name || undefined,
        mimetype: row.mimetype || undefined,
        createdAt: row.created_at,
      })
    }
  }
  return attachMediaFromKV(result)
}

// ============================================
// TEMPLATES
// ============================================

export async function fetchTemplates(canal?: string): Promise<Template[]> {
  let query = supabase.from('templates').select('*').order('id')
  if (canal) query = query.eq('canal', canal)
  const { data, error } = await query
  if (error) throw error
  return (data || []).map(templateFromDb)
}

export async function fetchTemplateMsgById(id: number): Promise<{ conteudo: string } | null> {
  const { data, error } = await supabase.from('templates_msgs').select('conteudo').eq('id', id).single()
  if (error || !data) return null
  return { conteudo: data.conteudo }
}

// ============================================
// JOBS AUTOMAÇÃO (para cron)
// ============================================

interface JobPendente {
  id: number
  clienteId: number
  canal: string
  templateId: number | null
  assunto: string | null
  mensagem: string | null
}

export async function claimJobsPendentes(): Promise<JobPendente[]> {
  const { data, error } = await supabase.rpc('claim_jobs_pendentes', { p_limit: 50 })
  if (error) { log.error({ error }, 'Erro claimJobsPendentes'); return [] }
  return (data || []).map((r: any) => ({
    id: r.id,
    clienteId: r.cliente_id,
    canal: r.canal,
    templateId: r.template_id,
    assunto: r.assunto,
    mensagem: r.mensagem,
  }))
}

export async function updateJobStatus(id: number, status: string, erro?: string): Promise<void> {
  const updates: any = { status, executado_em: new Date().toISOString() }
  if (erro) updates.erro = erro
  const { error } = await supabase.from('jobs_automacao').update(updates).eq('id', id)
  if (error) log.error({ error }, 'Erro updateJobStatus')
}

// ============================================
// TEMPO DE TELA
// ============================================

export interface TempoTelaRow {
  id: number
  vendedor_id: number
  inicio: string
  fim: string
  duracao_segundos: number
  data: string
  created_at: string
}

export async function insertTempoTelaBeat(
  vendedorId: number,
  inicio: string,
  fim: string,
  duracaoSegundos: number
): Promise<TempoTelaRow | null> {
  if (!vendedorId || duracaoSegundos <= 0) return null
  const data = inicio.slice(0, 10)
  const { data: row, error } = await supabase
    .from('tempo_tela')
    .insert({
      vendedor_id: vendedorId,
      inicio,
      fim,
      duracao_segundos: duracaoSegundos,
      data,
    })
    .select()
    .single()
  if (error) {
    log.error({ error }, 'Erro insertTempoTelaBeat')
    throw error
  }
  return row || null
}

export async function fetchTempoTelaPorPeriodo(
  dataInicio: string,
  dataFim: string
): Promise<TempoTelaRow[]> {
  const { data, error } = await supabase
    .from('tempo_tela')
    .select('*')
    .gte('data', dataInicio)
    .lte('data', dataFim)
    .order('data', { ascending: true })
  if (error) throw error
  return data || []
}

// ============================================
// ROLEPLAY
// ============================================

export interface RoleplaySessionRow {
  id: number
  vendedor_id: number
  modulo: string | null
  perfil_id: string | null
  perfil_nome: string | null
  mensagens: any
  duracao_segundos: number
  nota: number | null
  feedback: any
  data: string
  created_at: string
  updated_at: string
}

export async function insertRoleplaySession(
  vendedorId: number,
  sessao: {
    modulo?: string
    perfilId?: string
    perfilNome?: string
    mensagens: any[]
    duracaoSegundos: number
    nota: number | null
    feedback: any
  }
): Promise<RoleplaySessionRow | null> {
  if (!vendedorId) return null
  const { data: row, error } = await supabase
    .from('roleplay_sessions')
    .insert({
      vendedor_id: vendedorId,
      modulo: sessao.modulo || null,
      perfil_id: sessao.perfilId || null,
      perfil_nome: sessao.perfilNome || null,
      mensagens: sessao.mensagens || [],
      duracao_segundos: sessao.duracaoSegundos,
      nota: sessao.nota,
      feedback: sessao.feedback,
      data: new Date().toISOString().slice(0, 10),
    })
    .select()
    .single()
  if (error) {
    log.error({ error }, 'Erro insertRoleplaySession')
    throw error
  }
  return row || null
}

export async function fetchRoleplaySessionsByVendedor(
  vendedorId: number,
  limit = 200
): Promise<RoleplaySessionRow[]> {
  if (!vendedorId) return []
  const { data, error } = await supabase
    .from('roleplay_sessions')
    .select('*')
    .eq('vendedor_id', vendedorId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function fetchAllRoleplaySessions(limit = 1000): Promise<RoleplaySessionRow[]> {
  const { data, error } = await supabase
    .from('roleplay_sessions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

// ============================================
// ACADEMIA DE CANDIDATOS (links temporários)
// ============================================

// Links de candidato ficam em whatsapp_session (tabela chave/valor já existente)
// para não depender de migration. Formato das chaves:
//   academia_link:<token>   → JSON do link
//   academia_sessao:<uuid>  → JSON da sessão de roleplay do candidato
// Quando a migration 008 rodar no Supabase, estes dados podem ser migrados
// para academia_links/roleplay_sessions.

const ACADEMIA_LINK_PREFIX = 'academia_link:'
const ACADEMIA_SESSAO_PREFIX = 'academia_sessao:'

export interface AcademiaLinkRow {
  id: number
  token: string
  nome_candidato: string
  valido_de: string
  valido_ate: string
  ativo: boolean
  criado_por: number | null
  created_at: string
}

async function kvSet(key: string, value: unknown): Promise<void> {
  const { error } = await supabase
    .from('whatsapp_session')
    .upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() })
  if (error) throw error
}

async function kvGet<T>(key: string): Promise<T | null> {
  const { data, error } = await supabase
    .from('whatsapp_session')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (error) throw error
  if (!data?.value) return null
  try { return JSON.parse(data.value) as T } catch { return null }
}

async function kvListByPrefix<T>(prefix: string): Promise<T[]> {
  const { data, error } = await supabase
    .from('whatsapp_session')
    .select('key, value')
    .like('key', `${prefix}%`)
  if (error) throw error
  const out: T[] = []
  for (const row of data || []) {
    try { out.push(JSON.parse(row.value) as T) } catch { /* ignora linha corrompida */ }
  }
  return out
}

export async function createAcademiaLink(input: {
  token: string
  nomeCandidato: string
  validoAte: string
  criadoPor?: number | null
}): Promise<AcademiaLinkRow> {
  const link: AcademiaLinkRow = {
    id: Date.now(),
    token: input.token,
    nome_candidato: input.nomeCandidato,
    valido_de: new Date().toISOString(),
    valido_ate: input.validoAte,
    ativo: true,
    criado_por: input.criadoPor || null,
    created_at: new Date().toISOString(),
  }
  await kvSet(`${ACADEMIA_LINK_PREFIX}${link.token}`, link)
  return link
}

export async function fetchAcademiaLinkByToken(token: string): Promise<AcademiaLinkRow | null> {
  return kvGet<AcademiaLinkRow>(`${ACADEMIA_LINK_PREFIX}${token}`)
}

export async function fetchAcademiaLinks(): Promise<AcademiaLinkRow[]> {
  const links = await kvListByPrefix<AcademiaLinkRow>(ACADEMIA_LINK_PREFIX)
  return links.sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
}

export async function updateAcademiaLink(id: number, changes: { ativo?: boolean; validoAte?: string; nomeCandidato?: string }): Promise<void> {
  const links = await kvListByPrefix<AcademiaLinkRow>(ACADEMIA_LINK_PREFIX)
  const link = links.find(l => l.id === id)
  if (!link) throw new Error('Link não encontrado')
  if (changes.ativo !== undefined) link.ativo = changes.ativo
  if (changes.validoAte !== undefined) link.valido_ate = changes.validoAte
  if (changes.nomeCandidato !== undefined) link.nome_candidato = changes.nomeCandidato
  await kvSet(`${ACADEMIA_LINK_PREFIX}${link.token}`, link)
}

export function academiaLinkStatus(l: AcademiaLinkRow): 'ativo' | 'expirado' | 'revogado' {
  if (!l.ativo) return 'revogado'
  const now = Date.now()
  if (new Date(l.valido_ate).getTime() < now) return 'expirado'
  if (new Date(l.valido_de).getTime() > now) return 'expirado'
  return 'ativo'
}

export interface AcademiaSessaoRow {
  id: string
  academia_link_id: number
  modulo: string | null
  perfil_id: string | null
  perfil_nome: string | null
  mensagens: any[]
  duracao_segundos: number
  nota: number | null
  feedback: any
  data: string
  created_at: string
}

export async function insertAcademiaRoleplaySession(
  academiaLinkId: number,
  sessao: {
    modulo?: string
    perfilId?: string
    perfilNome?: string
    mensagens: any[]
    duracaoSegundos: number
    nota: number | null
    feedback: any
  }
): Promise<AcademiaSessaoRow> {
  const id = crypto.randomUUID()
  const row: AcademiaSessaoRow = {
    id,
    academia_link_id: academiaLinkId,
    modulo: sessao.modulo || null,
    perfil_id: sessao.perfilId || null,
    perfil_nome: sessao.perfilNome || null,
    mensagens: sessao.mensagens || [],
    duracao_segundos: sessao.duracaoSegundos,
    nota: sessao.nota,
    feedback: sessao.feedback,
    data: new Date().toISOString().slice(0, 10),
    created_at: new Date().toISOString(),
  }
  try {
    await kvSet(`${ACADEMIA_SESSAO_PREFIX}${id}`, row)
  } catch (error) {
    log.error({ error }, 'Erro insertAcademiaRoleplaySession')
    throw error
  }
  return row
}

export async function fetchRoleplaySessionsByAcademiaLink(academiaLinkId: number, limit = 200): Promise<AcademiaSessaoRow[]> {
  const todas = await kvListByPrefix<AcademiaSessaoRow>(ACADEMIA_SESSAO_PREFIX)
  return todas
    .filter(s => s.academia_link_id === academiaLinkId)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, limit)
}

export async function fetchAcademiaSessionCounts(): Promise<Map<number, { total: number; ultima: string | null; segundos: number }>> {
  const todas = await kvListByPrefix<AcademiaSessaoRow>(ACADEMIA_SESSAO_PREFIX)
  const map = new Map<number, { total: number; ultima: string | null; segundos: number }>()
  for (const s of todas) {
    const cur = map.get(s.academia_link_id)
    if (cur) {
      cur.total += 1
      cur.segundos += s.duracao_segundos || 0
      if (!cur.ultima || s.created_at > cur.ultima) cur.ultima = s.created_at
    } else {
      map.set(s.academia_link_id, { total: 1, ultima: s.created_at, segundos: s.duracao_segundos || 0 })
    }
  }
  return map
}

// ============================================
// PONTE AUTOMAÇÕES (UI → worker)
// ============================================

export async function insertJobAutomacao(j: {
  clienteId: number; canal: string; tipo: string; mensagem?: string | null
  assunto?: string | null; templateId?: number | null; agendadoPara: string; automacaoId?: string
}): Promise<void> {
  const { error } = await supabase.from('jobs_automacao').insert({
    cliente_id: j.clienteId, canal: j.canal, tipo: j.tipo,
    mensagem: j.mensagem || null, assunto: j.assunto || null,
    template_id: j.templateId || null, automacao_id: j.automacaoId || null,
    agendado_para: j.agendadoPara, status: 'pendente',
  })
  if (error) log.error({ error }, 'Erro insertJobAutomacao')
}

export async function fetchAutomacoesAtivas(): Promise<any[]> {
  const { data, error } = await supabase
    .from('automacoes')
    .select('*')
    .eq('ativo', true)
    .eq('status', 'ativa')
  if (error) { log.error({ error }, 'Erro fetchAutomacoesAtivas'); return [] }
  return data || []
}

export async function fetchAutomacaoById(id: string): Promise<any | null> {
  const { data, error } = await supabase.from('automacoes').select('*').eq('id', id).single()
  if (error) return null
  return data
}

export async function fetchAutomacaoEventosPendentes(limit = 100): Promise<any[]> {
  const { data, error } = await supabase.from('automacao_eventos')
    .select('*').eq('processado', false).order('criado_em', { ascending: true }).limit(limit)
  if (error) { log.error({ error }, 'Erro fetchAutomacaoEventos'); return [] }
  return data || []
}

export async function marcarEventoProcessado(id: number): Promise<void> {
  await supabase.from('automacao_eventos').update({ processado: true }).eq('id', id)
}

export async function updateAutomacaoExecucao(id: string, execucoes: number): Promise<void> {
  await supabase.from('automacoes').update({
    execucoes, ultima_execucao: new Date().toISOString(), atualizado_em: new Date().toISOString(),
  }).eq('id', id)
}

export async function updateClienteEtapa(clienteId: number, etapa: string): Promise<void> {
  try {
    await updateCliente(clienteId, { etapa })
  } catch (error) {
    log.error({ error }, 'Erro updateClienteEtapa')
    throw error
  }
}

export async function updateClienteScore(clienteId: number, score: number): Promise<void> {
  const { error } = await supabase.from('clientes').update({ score }).eq('id', clienteId)
  if (error) log.error({ error }, 'Erro updateClienteScore')
}

export async function insertNotificacao(n: {
  titulo: string; mensagem: string; tipo: string; clienteId?: number | null; vendedorId?: number | null
}): Promise<void> {
  const { error } = await supabase.from('notificacoes').insert({
    titulo: n.titulo, mensagem: n.mensagem, tipo: n.tipo,
    cliente_id: n.clienteId || null, vendedor_id: n.vendedorId || null,
  })
  if (error) log.error({ error }, 'Erro insertNotificacao')
}
