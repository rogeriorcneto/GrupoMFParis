import { supabase } from './supabase'
import type {
  Cliente, Interacao, Tarefa, Produto, Pedido, Vendedor,
  Template, TemplateMsg, Cadencia, CadenciaStep, Campanha,
  JobAutomacao, Atividade, Notificacao, HistoricoEtapa, ItemPedido,
  PropostaHistorico, PropostaVersao, ChatMensagem,
  ModuloTreinamento, PerfilTreinamento
} from '../types'
import { montarTarefasIniciaisCliente, normalizarTipoTarefaNovoFluxo } from '../utils/tarefaFluxo'
import { buscarConflitoCardUnico, etapasConflitoCardUnico, isAmostraPendenteResultado, isSaidaAmostraDesfechoPermitida, mesmaEmpresaNoFunil } from '../utils/funil-logic'
import { loadParametrosListas } from './parametrosListas'

// ============================================
// Helpers: converter snake_case (DB) ↔ camelCase (frontend)
// ============================================

export function clienteFromDb(row: any): Cliente {
  const tituloResolvido =
    (row.razao_social || '').trim() ||
    (row.nome_fantasia || '').trim() ||
    (row.contato_nome || '').trim() ||
    (row.cpf ? `CPF ${row.cpf}` : `Cliente #${row.id ?? ''}`)
  // Regra D3: Prospecção sem vendedor é Banco de Prospectos e deve se comportar
  // como Leads no funil. A leitura normalizada cobre também registros futuros/legados
  // que ainda não tenham sido movidos fisicamente no banco.
  const etapaEfetiva = row.etapa === 'prospecção' && row.vendedor_id == null ? 'lead' : row.etapa
  return {
    id: row.id,
    razaoSocial: tituloResolvido,
    nomeFantasia: row.nome_fantasia ?? undefined,
    cnpj: row.cnpj ?? '',
    cpf: row.cpf ?? undefined,
    inscricaoEstadual: row.inscricao_estadual ?? undefined,
    contatoNome: row.contato_nome ?? '',
    contatoTelefone: row.contato_telefone ?? '',
    contatoCelular: row.contato_celular ?? undefined,
    contatoTelefoneFixo: row.contato_telefone_fixo ?? undefined,
    contatoEmail: row.contato_email ?? '',
    endereco: row.endereco ?? undefined,
    enderecoRua: row.endereco_rua ?? undefined,
    enderecoNumero: row.endereco_numero ?? undefined,
    enderecoComplemento: row.endereco_complemento ?? undefined,
    enderecoBairro: row.endereco_bairro ?? undefined,
    enderecoCidade: row.endereco_cidade ?? undefined,
    enderecoEstado: row.endereco_estado ?? undefined,
    enderecoCep: row.endereco_cep ?? undefined,
    cnpj2: row.cnpj2 ?? undefined,
    enderecoRua2: row.endereco_rua2 ?? undefined,
    enderecoNumero2: row.endereco_numero2 ?? undefined,
    enderecoComplemento2: row.endereco_complemento2 ?? undefined,
    enderecoBairro2: row.endereco_bairro2 ?? undefined,
    enderecoCidade2: row.endereco_cidade2 ?? undefined,
    enderecoEstado2: row.endereco_estado2 ?? undefined,
    enderecoCep2: row.endereco_cep2 ?? undefined,
    cnaePrimario: row.cnae_primario ?? undefined,
    cnaeSecundario: row.cnae_secundario ?? undefined,
    redesSociais: row.redes_sociais ?? undefined,
    whatsapp: row.whatsapp ?? undefined,
    omieCodigo: row.omie_codigo ?? undefined,
    agendorCodigo: row.agendor_codigo ?? undefined,
    etapa: etapaEfetiva,
    etapaAnterior: row.etapa_anterior ?? undefined,
    dataEntradaEtapa: row.data_entrada_etapa ?? undefined,
    vendedorId: row.vendedor_id,
    score: row.score ?? 0,
    valorEstimado: row.valor_estimado ?? undefined,
    produtosInteresse: row.produtos_interesse ?? [],
    ultimaInteracao: row.ultima_interacao ?? undefined,
    diasInativo: row.dias_inativo ?? 0,
    dataEnvioAmostra: row.data_envio_amostra ?? undefined,
    statusAmostra: row.status_amostra ?? undefined,
    motivoSolicitacaoCancelamentoAmostra: row.motivo_solicitacao_cancelamento_amostra ?? undefined,
    motivoRecusaCancelamentoAmostra: row.motivo_recusa_cancelamento_amostra ?? undefined,
    statusAmostraAnteriorCancelamento: row.status_amostra_anterior_cancelamento ?? undefined,
    dataHomologacao: row.data_homologacao ?? undefined,
    proximoPedidoPrevisto: row.proximo_pedido_previsto ?? undefined,
    valorProposta: row.valor_proposta ?? undefined,
    dataProposta: row.data_proposta ?? undefined,
    statusEntrega: row.status_entrega ?? undefined,
    dataEntregaPrevista: row.data_entrega_prevista ?? undefined,
    dataEntregaRealizada: row.data_entrega_realizada ?? undefined,
    statusFaturamento: row.status_faturamento ?? undefined,
    dataUltimoPedido: row.data_ultimo_pedido ?? undefined,
    motivoPerda: row.motivo_perda ?? undefined,
    categoriaPerda: row.categoria_perda ?? undefined,
    dataPerda: row.data_perda ?? undefined,
    resultadoAmostra: row.resultado_amostra ?? undefined,
    dataResultadoAmostra: row.data_resultado_amostra ?? undefined,
    motivoReprovacao: row.motivo_reprovacao ?? undefined,
    statusFollowUp: row.status_follow_up ?? undefined,
    statusSatisfacao: row.status_satisfacao ?? undefined,
    notaSatisfacao: row.nota_satisfacao ?? undefined,
    feedbackSatisfacao: row.feedback_satisfacao ?? undefined,
    cicloRecompra: row.ciclo_recompra ?? undefined,
    dataProximaRecompra: row.data_proxima_recompra ?? undefined,
    totalCompras: row.total_compras ?? 0,
    omieStatusLogistico: row.omie_status_logistico ?? undefined,
    omieCodigoRastreio: row.omie_codigo_rastreio ?? undefined,
    omieNotaFiscal: row.omie_nota_fiscal ?? undefined,
    omieDataFaturamento: row.omie_data_faturamento ?? undefined,
    origemLead: row.origem_lead ?? undefined,
    notas: row.notas ?? undefined,
    segmento: row.segmento ?? undefined,
    classeCliente: row.classe_cliente ?? undefined,
    localizacao: row.localizacao ?? undefined,
    tentativaAmostra: row.tentativa_amostra ?? 0,
    whatsappValido: row.whatsapp_valido ?? null,
    whatsappJid: row.whatsapp_jid || '',
    whatsappValidadoEm: row.whatsapp_validado_em || '',
    novoCiclo: row.novo_ciclo ?? undefined,
    cicloNumero: row.ciclo_numero ?? undefined,
    empresaFunilId: row.empresa_funil_id ?? undefined,
    origemCicloId: row.origem_ciclo_id ?? undefined,
    arquivadoDuplicata: row.arquivado_duplicata ?? false,
    cardPrincipalId: row.card_principal_id ?? undefined,
    motivoArquivamento: row.motivo_arquivamento ?? undefined,
    regularizacaoHistorico: row.regularizacao_historico ?? [],
    googlePlaceId: row.google_place_id ?? undefined,
    googleRating: row.google_rating != null ? Number(row.google_rating) : undefined,
    googleReviews: row.google_reviews ?? undefined,
    website: row.website ?? undefined,
    latitude: row.latitude != null ? Number(row.latitude) : undefined,
    longitude: row.longitude != null ? Number(row.longitude) : undefined,
    statusCliente: row.status_cliente ?? undefined,
    dataUltimaAmostra: row.data_ultima_amostra ?? undefined,
    dataUltimaVenda: row.data_ultima_venda ?? undefined,
    grupoEconomicoId: row.grupo_economico_id ?? undefined,
    instagram: row.instagram ?? undefined,
    facebook: row.facebook ?? undefined,
    linkedin: row.linkedin ?? undefined,
    contatoFinanceiroNome: row.contato_financeiro_nome ?? undefined,
    contatoFinanceiroTelefone: row.contato_financeiro_telefone ?? undefined,
    contatoFinanceiroSetor: row.contato_financeiro_setor ?? undefined,
    contatoFinanceiroEmail: row.contato_financeiro_email ?? undefined,
    contatoComprasNome: row.contato_compras_nome ?? undefined,
    contatoComprasTelefone: row.contato_compras_telefone ?? undefined,
    contatoComprasSetor: row.contato_compras_setor ?? undefined,
    contatoComprasEmail: row.contato_compras_email ?? undefined,
    emailBoleto: row.email_boleto ?? undefined,
    cadastroJustificativas: Array.isArray(row.cadastro_justificativas) ? row.cadastro_justificativas : [],
    produtosQuantidadesMensais: row.produtos_quantidades_mensais ?? undefined,
    produtosDenegados: row.produtos_denegados ?? undefined,
    produtosHomologados: row.produtos_homologados ?? undefined,
    dataPrimeiraVenda: row.data_primeira_venda ?? undefined,
    loteImportacao: row.lote_importacao ?? undefined,
    motivoInativacao: row.motivo_inativacao ?? undefined,
    dataInativacao: row.data_inativacao ?? undefined,
    inativadoPor: row.inativado_por ?? undefined,
    inativadoPorAbandono: row.inativado_por_abandono ?? undefined,
    descricao: row.descricao ?? undefined,
    criadoEm: row.criado_em ?? undefined,
    criadoPorNome: row.criado_por_nome ?? undefined,
    atualizadoEm: row.atualizado_em ?? undefined,
    historicoEtapas: [],
  }
}

function clienteToDb(c: Partial<Cliente>): any {
  const row: any = {}
  if (c.razaoSocial !== undefined) row.razao_social = c.razaoSocial
  if (c.nomeFantasia !== undefined) row.nome_fantasia = c.nomeFantasia
  if (c.cnpj !== undefined) row.cnpj = c.cnpj
  if (c.cpf !== undefined) row.cpf = c.cpf ?? null
  if (c.inscricaoEstadual !== undefined) row.inscricao_estadual = c.inscricaoEstadual ?? null
  if (c.contatoNome !== undefined) row.contato_nome = c.contatoNome
  if (c.contatoTelefone !== undefined) row.contato_telefone = c.contatoTelefone
  if (c.contatoCelular !== undefined) row.contato_celular = c.contatoCelular
  if (c.contatoTelefoneFixo !== undefined) row.contato_telefone_fixo = c.contatoTelefoneFixo
  if (c.contatoEmail !== undefined) row.contato_email = c.contatoEmail
  if (c.endereco !== undefined) row.endereco = c.endereco
  if (c.enderecoRua !== undefined) row.endereco_rua = c.enderecoRua
  if (c.enderecoNumero !== undefined) row.endereco_numero = c.enderecoNumero
  if (c.enderecoComplemento !== undefined) row.endereco_complemento = c.enderecoComplemento
  if (c.enderecoBairro !== undefined) row.endereco_bairro = c.enderecoBairro
  if (c.enderecoCidade !== undefined) row.endereco_cidade = c.enderecoCidade
  if (c.enderecoEstado !== undefined) row.endereco_estado = c.enderecoEstado
  if (c.enderecoCep !== undefined) row.endereco_cep = c.enderecoCep
  if (c.cnpj2 !== undefined) row.cnpj2 = c.cnpj2
  if (c.enderecoRua2 !== undefined) row.endereco_rua2 = c.enderecoRua2
  if (c.enderecoNumero2 !== undefined) row.endereco_numero2 = c.enderecoNumero2
  if (c.enderecoComplemento2 !== undefined) row.endereco_complemento2 = c.enderecoComplemento2
  if (c.enderecoBairro2 !== undefined) row.endereco_bairro2 = c.enderecoBairro2
  if (c.enderecoCidade2 !== undefined) row.endereco_cidade2 = c.enderecoCidade2
  if (c.enderecoEstado2 !== undefined) row.endereco_estado2 = c.enderecoEstado2
  if (c.enderecoCep2 !== undefined) row.endereco_cep2 = c.enderecoCep2
  if (c.cnaePrimario !== undefined) row.cnae_primario = c.cnaePrimario
  if (c.cnaeSecundario !== undefined) row.cnae_secundario = c.cnaeSecundario
  if (c.redesSociais !== undefined) row.redes_sociais = c.redesSociais
  if (c.whatsapp !== undefined) row.whatsapp = c.whatsapp
  if (c.omieCodigo !== undefined) row.omie_codigo = c.omieCodigo
  if (c.agendorCodigo !== undefined) row.agendor_codigo = c.agendorCodigo
  if (c.etapa !== undefined) row.etapa = c.etapa
  if (c.etapaAnterior !== undefined) row.etapa_anterior = c.etapaAnterior
  if (c.dataEntradaEtapa !== undefined) row.data_entrada_etapa = c.dataEntradaEtapa
  if (c.vendedorId !== undefined) row.vendedor_id = c.vendedorId
  if (c.score !== undefined) row.score = c.score
  if (c.valorEstimado !== undefined) row.valor_estimado = c.valorEstimado
  if (c.produtosInteresse !== undefined) row.produtos_interesse = c.produtosInteresse
  if (c.ultimaInteracao !== undefined) row.ultima_interacao = c.ultimaInteracao || null
  if (c.diasInativo !== undefined) row.dias_inativo = c.diasInativo
  if (c.dataEnvioAmostra !== undefined) row.data_envio_amostra = c.dataEnvioAmostra || null
  if (c.statusAmostra !== undefined) row.status_amostra = c.statusAmostra
  if ((c as any).motivoSolicitacaoCancelamentoAmostra !== undefined) row.motivo_solicitacao_cancelamento_amostra = (c as any).motivoSolicitacaoCancelamentoAmostra
  if ((c as any).motivoRecusaCancelamentoAmostra !== undefined) row.motivo_recusa_cancelamento_amostra = (c as any).motivoRecusaCancelamentoAmostra
  if ((c as any).statusAmostraAnteriorCancelamento !== undefined) row.status_amostra_anterior_cancelamento = (c as any).statusAmostraAnteriorCancelamento
  if (c.dataHomologacao !== undefined) row.data_homologacao = c.dataHomologacao || null
  if (c.proximoPedidoPrevisto !== undefined) row.proximo_pedido_previsto = c.proximoPedidoPrevisto || null
  if (c.valorProposta !== undefined) row.valor_proposta = c.valorProposta
  if (c.dataProposta !== undefined) row.data_proposta = c.dataProposta || null
  if (c.statusEntrega !== undefined) row.status_entrega = c.statusEntrega
  if (c.dataEntregaPrevista !== undefined) row.data_entrega_prevista = c.dataEntregaPrevista || null
  if (c.dataEntregaRealizada !== undefined) row.data_entrega_realizada = c.dataEntregaRealizada || null
  if (c.statusFaturamento !== undefined) row.status_faturamento = c.statusFaturamento
  if (c.dataUltimoPedido !== undefined) row.data_ultimo_pedido = c.dataUltimoPedido || null
  if (c.motivoPerda !== undefined) row.motivo_perda = c.motivoPerda ?? null
  if (c.categoriaPerda !== undefined) row.categoria_perda = c.categoriaPerda ?? null
  if (c.dataPerda !== undefined) row.data_perda = c.dataPerda || null
  if (c.resultadoAmostra !== undefined) row.resultado_amostra = c.resultadoAmostra ?? null
  if (c.dataResultadoAmostra !== undefined) row.data_resultado_amostra = c.dataResultadoAmostra || null
  if (c.motivoReprovacao !== undefined) row.motivo_reprovacao = c.motivoReprovacao ?? null
  if (c.statusFollowUp !== undefined) row.status_follow_up = c.statusFollowUp ?? null
  if (c.statusSatisfacao !== undefined) row.status_satisfacao = c.statusSatisfacao ?? null
  if (c.notaSatisfacao !== undefined) row.nota_satisfacao = c.notaSatisfacao ?? null
  if (c.feedbackSatisfacao !== undefined) row.feedback_satisfacao = c.feedbackSatisfacao ?? null
  if (c.cicloRecompra !== undefined) row.ciclo_recompra = c.cicloRecompra ?? null
  if (c.dataProximaRecompra !== undefined) row.data_proxima_recompra = c.dataProximaRecompra || null
  if (c.totalCompras !== undefined) row.total_compras = c.totalCompras
  if (c.omieStatusLogistico !== undefined) row.omie_status_logistico = c.omieStatusLogistico ?? null
  if (c.omieCodigoRastreio !== undefined) row.omie_codigo_rastreio = c.omieCodigoRastreio ?? null
  if (c.omieNotaFiscal !== undefined) row.omie_nota_fiscal = c.omieNotaFiscal ?? null
  if (c.omieDataFaturamento !== undefined) row.omie_data_faturamento = c.omieDataFaturamento || null
  if (c.origemLead !== undefined) row.origem_lead = c.origemLead
  if (c.notas !== undefined) row.notas = c.notas
  if (c.segmento !== undefined) row.segmento = c.segmento
  if (c.classeCliente !== undefined) row.classe_cliente = c.classeCliente ?? null
  if (c.localizacao !== undefined) row.localizacao = c.localizacao
  if (c.tentativaAmostra !== undefined) row.tentativa_amostra = c.tentativaAmostra
  if (c.whatsappValido !== undefined) row.whatsapp_valido = c.whatsappValido
  if (c.whatsappJid !== undefined) row.whatsapp_jid = c.whatsappJid
  if (c.whatsappValidadoEm !== undefined) row.whatsapp_validado_em = c.whatsappValidadoEm
  if (c.novoCiclo !== undefined) row.novo_ciclo = c.novoCiclo
  if (c.cicloNumero !== undefined) row.ciclo_numero = c.cicloNumero
  if (c.empresaFunilId !== undefined) row.empresa_funil_id = c.empresaFunilId
  if (c.origemCicloId !== undefined) row.origem_ciclo_id = c.origemCicloId
  if (c.googlePlaceId !== undefined) row.google_place_id = c.googlePlaceId
  if (c.googleRating !== undefined) row.google_rating = c.googleRating
  if (c.googleReviews !== undefined) row.google_reviews = c.googleReviews
  if (c.website !== undefined) row.website = c.website
  if (c.latitude !== undefined) row.latitude = c.latitude
  if (c.longitude !== undefined) row.longitude = c.longitude
  if (c.statusCliente !== undefined) row.status_cliente = c.statusCliente ?? null
  if (c.dataUltimaAmostra !== undefined) row.data_ultima_amostra = c.dataUltimaAmostra ?? null
  if (c.dataUltimaVenda !== undefined) row.data_ultima_venda = c.dataUltimaVenda ?? null
  if (c.grupoEconomicoId !== undefined) row.grupo_economico_id = c.grupoEconomicoId ?? null
  if (c.instagram !== undefined) row.instagram = c.instagram ?? null
  if (c.facebook !== undefined) row.facebook = c.facebook ?? null
  if (c.linkedin !== undefined) row.linkedin = c.linkedin ?? null
  if (c.contatoFinanceiroNome !== undefined) row.contato_financeiro_nome = c.contatoFinanceiroNome ?? null
  if (c.contatoFinanceiroTelefone !== undefined) row.contato_financeiro_telefone = c.contatoFinanceiroTelefone ?? null
  if (c.contatoFinanceiroSetor !== undefined) row.contato_financeiro_setor = c.contatoFinanceiroSetor ?? null
  if (c.contatoFinanceiroEmail !== undefined) row.contato_financeiro_email = c.contatoFinanceiroEmail ?? null
  if (c.contatoComprasNome !== undefined) row.contato_compras_nome = c.contatoComprasNome ?? null
  if (c.contatoComprasTelefone !== undefined) row.contato_compras_telefone = c.contatoComprasTelefone ?? null
  if (c.contatoComprasSetor !== undefined) row.contato_compras_setor = c.contatoComprasSetor ?? null
  if (c.contatoComprasEmail !== undefined) row.contato_compras_email = c.contatoComprasEmail ?? null
  if (c.emailBoleto !== undefined) row.email_boleto = c.emailBoleto ?? null
  if (c.cadastroJustificativas !== undefined) row.cadastro_justificativas = c.cadastroJustificativas ?? []
  if (c.produtosQuantidadesMensais !== undefined) row.produtos_quantidades_mensais = c.produtosQuantidadesMensais ?? null
  if (c.produtosDenegados !== undefined) row.produtos_denegados = c.produtosDenegados ?? null
  if (c.motivoInativacao !== undefined) row.motivo_inativacao = c.motivoInativacao ?? null
  if (c.dataInativacao !== undefined) row.data_inativacao = c.dataInativacao ?? null
  if (c.inativadoPor !== undefined) row.inativado_por = c.inativadoPor ?? null
  if (c.inativadoPorAbandono !== undefined) row.inativado_por_abandono = c.inativadoPorAbandono ?? null
  if (c.descricao !== undefined) row.descricao = c.descricao ?? null
  if (c.criadoPorNome !== undefined) row.criado_por_nome = c.criadoPorNome ?? null
  if (c.criadoEm !== undefined) row.criado_em = c.criadoEm ?? null
  if (c.atualizadoEm !== undefined) row.atualizado_em = c.atualizadoEm ?? null
  return row
}

function produtoFromDb(row: any): Produto {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao || '',
    categoria: row.categoria,
    preco: Number(row.preco),
    unidade: row.unidade,
    foto: row.foto || '',
    sku: row.sku,
    estoque: row.estoque,
    pesoKg: row.peso_kg != null ? Number(row.peso_kg) : undefined,
    margemLucro: row.margem_lucro != null ? Number(row.margem_lucro) : undefined,
    ativo: row.ativo,
    destaque: row.destaque,
    dataCadastro: row.created_at ? row.created_at.split('T')[0] : '',
    omieCodigo: row.omie_codigo || undefined,
    marca: row.marca || undefined,
    localEstoque: row.local_estoque || undefined,
    especieVolume: row.especie_volume || undefined,
    cfopInterno: row.cfop_interno || undefined,
    cfopExterno: row.cfop_externo || undefined,
    ncm: row.ncm || undefined,
  }
}

export function vendedorFromDb(row: any): Vendedor {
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
    usuario: row.email, // usuario = email no Supabase Auth
    tipoComissao: row.tipo_comissao || null,
    funcao: row.funcao || null,
    vinculo: row.vinculo || null,
    statusVendedor: row.status_vendedor || null,
    dataEntrada: row.data_entrada || null,
    gestorId: row.gestor_id || null,
    tutorId: row.tutor_id || null,
    academiaFase: row.academia_fase || null,
    academiaTermoVersao: row.academia_termo_versao || null,
    academiaTermoAceitoEm: row.academia_termo_aceito_em || null,
  }
}

export function interacaoFromDb(row: any): Interacao {
  return {
    id: row.id,
    clienteId: row.cliente_id,
    tipo: row.tipo,
    assunto: row.assunto || '',
    descricao: row.descricao || '',
    data: row.created_at || '',
    automatico: row.automatico || false,
  }
}

const CONCLUSAO_SEP = '\n[CONCLUSAO]\n'
export function tarefaFromDb(row: any): Tarefa {
  const rawDesc: string = row.descricao || ''
  const sepIdx = rawDesc.indexOf(CONCLUSAO_SEP)
  const descricao = sepIdx >= 0 ? rawDesc.slice(0, sepIdx) : rawDesc
  const conclusao = sepIdx >= 0 ? rawDesc.slice(sepIdx + CONCLUSAO_SEP.length) : undefined
  return {
    id: row.id,
    titulo: row.titulo,
    descricao: descricao || '',
    conclusao: conclusao || undefined,
    data: row.data,
    hora: row.hora ? String(row.hora).slice(0, 5) : '',
    tipo: row.tipo,
    status: row.status,
    prioridade: row.prioridade,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id,
    criadoEm: row.created_at || undefined,
    criadoPor: row.criado_por || undefined,
    concluidaEm: row.concluida_em || undefined,
    concluidaPor: row.concluida_por || undefined,
    canalUsado: row.canal_usado || undefined,
    objetivo: row.objetivo || undefined,
    origem: row.origem || undefined,
    justificativaPrazoLongo: row.justificativa_prazo_longo || undefined,
    proximaTarefaId: row.proxima_tarefa_id ?? undefined,
    reagendamentos: row.reagendamentos || undefined,
    origemAutomacaoId: row.origem_automacao_id ?? undefined,
    missaoId: row.missao_id ?? undefined,
    diaMissao: row.dia_missao ?? undefined,
    chegadaEm: row.chegada_em || undefined,
    saidaEm: row.saida_em || undefined,
    resultado: row.resultado || undefined,
    proximosPassos: row.proximos_passos || undefined,
    amostrasEntregues: row.amostras_entregues ?? undefined,
  }
}

export function pedidoFromDb(row: any, itens: any[] = []): Pedido {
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
    dataAprovacao: row.data_aprovacao || undefined,
    motivoRecusa: row.motivo_recusa || undefined,
    motivoSolicitacaoCancelamento: row.motivo_solicitacao_cancelamento || undefined,
    motivoRecusaCancelamento: row.motivo_recusa_cancelamento || undefined,
    statusAnteriorCancelamento: row.status_anterior_cancelamento || undefined,
    aprovadoPor: row.aprovado_por || undefined,
    recusadoPor: row.recusado_por || undefined,
    dataRecusa: row.data_recusa || undefined,
    omieCodigo: row.omie_codigo || undefined,
    omieNumero: row.omie_numero || undefined,
    omieStatus: row.omie_status || undefined,
    dataUltimaMudancaStatus: row.data_ultima_mudanca_status || undefined,
    omieErro: row.omie_erro || undefined,
    dataEnvioOmie: row.data_envio_omie || undefined,
    dataFaturamento: row.data_faturamento || undefined,
    omieEtapa: row.omie_etapa || undefined,
    omieEtapaNome: row.omie_etapa_nome || undefined,
    omieNotaFiscal: row.omie_nota_fiscal || undefined,
    tipo: row.tipo || 'venda',
    formaPagamento: row.forma_pagamento || 'À vista',
    tipoFrete: row.tipo_frete || undefined,
    enderecoDiferente: row.endereco_diferente || false,
    enderecoEntregaRua: row.endereco_entrega_rua || undefined,
    enderecoEntregaNumero: row.endereco_entrega_numero || undefined,
    enderecoEntregaBairro: row.endereco_entrega_bairro || undefined,
    enderecoEntregaCidade: row.endereco_entrega_cidade || undefined,
    enderecoEntregaEstado: row.endereco_entrega_estado || undefined,
    enderecoEntregaCep: row.endereco_entrega_cep || undefined,
    tabelaPreco: row.tabela_preco || undefined,
    desconto: Number(row.desconto) || 0,
    descarga: row.descarga || undefined,
    valorDescarga: row.valor_descarga != null ? Number(row.valor_descarga) : undefined,
    freteValorKg: row.frete_valor_kg != null ? Number(row.frete_valor_kg) : undefined,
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

function templateMsgFromDb(row: any): TemplateMsg {
  return {
    id: row.id,
    canal: row.canal,
    nome: row.nome,
    conteudo: row.conteudo,
  }
}

function cadenciaFromDb(row: any, steps: any[]): Cadencia {
  return {
    id: row.id,
    nome: row.nome,
    pausarAoResponder: row.pausar_ao_responder,
    steps: steps
      .filter(s => s.cadencia_id === row.id)
      .sort((a: any, b: any) => a.ordem - b.ordem)
      .map((s: any) => ({
        id: s.id,
        canal: s.canal,
        delayDias: s.delay_dias,
        templateId: s.template_id,
      })),
  }
}

function campanhaFromDb(row: any): Campanha {
  return {
    id: row.id,
    nome: row.nome,
    cadenciaId: row.cadencia_id,
    etapa: row.etapa || '',
    minScore: row.min_score || 0,
    diasInativoMin: row.dias_inativo_min || 0,
    status: row.status,
  }
}

function jobFromDb(row: any): JobAutomacao {
  return {
    id: row.id,
    clienteId: row.cliente_id,
    canal: row.canal,
    tipo: row.tipo,
    status: row.status,
    agendadoPara: row.agendado_para,
    templateId: row.template_id,
    campanhaId: row.campanha_id,
  }
}

function atividadeFromDb(row: any): Atividade {
  return {
    id: row.id,
    tipo: row.tipo,
    descricao: row.descricao,
    vendedorNome: row.vendedor_nome || 'Sistema',
    timestamp: row.created_at,
  }
}

function notificacaoFromDb(row: any): Notificacao {
  return {
    id: row.id,
    tipo: row.tipo,
    titulo: row.titulo,
    mensagem: row.mensagem,
    lida: row.lida,
    clienteId: row.cliente_id,
    vendedorId: row.vendedor_id ?? undefined,
    timestamp: row.created_at,
  }
}

function historicoFromDb(row: any): HistoricoEtapa {
  return {
    etapa: row.etapa,
    data: row.data,
    de: row.etapa_anterior || '',
  }
}

// ============================================
// AUTH RETRY WRAPPER
// ============================================

/**
 * Wraps a Supabase operation with automatic session refresh on auth errors.
 * When the JWT expires (after ~1h), the first request fails with 401/403.
 * This catches that, refreshes the session, and retries once — avoiding
 * the need for a manual page reload.
 */
async function withAuthRetry<T>(fn: () => Promise<{ data: T | null; error: any }>): Promise<{ data: T | null; error: any }> {
  let result = await fn()
  if (!result.error) return result

  // Check if it's an auth error (JWT expired, invalid token, etc.)
  const errMsg = (result.error?.message || '').toLowerCase()
  const isAuthError =
    result.error?.code === 'PGRST301' ||
    result.error?.status === 401 ||
    result.error?.status === 403 ||
    errMsg.includes('jwt') ||
    errMsg.includes('invalid token') ||
    errMsg.includes('expired')

  if (!isAuthError) return result

  // Refresh the session and retry once
  try {
    const { error: refreshError } = await supabase.auth.refreshSession()
    if (refreshError) return result // can't refresh, return original error
    result = await fn()
  } catch {
    // refresh failed, return original error
  }
  return result
}

// ============================================
// AUTH
// ============================================

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getSession() {
  const { data } = await supabase.auth.getSession()
  return data.session
}

export async function getLoggedVendedor(): Promise<Vendedor | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  // Tenta pelo auth_id primeiro, e fallback por email
  let { data } = await supabase
    .from('vendedores')
    .select('*')
    .eq('auth_id', user.id)
    .maybeSingle()
  if (!data && user.email) {
    const r2 = await supabase.from('vendedores').select('*').eq('email', user.email).maybeSingle()
    if (r2.data) data = r2.data
  }
  if (!data) return null
  return vendedorFromDb(data)
}

// ============================================
// VENDEDORES
// ============================================

export async function fetchVendedores(): Promise<Vendedor[]> {
  const { data, error } = await supabase.from('vendedores').select('*').order('id')
  if (error) throw error
  return (data || []).map(vendedorFromDb)
}

/** Carregamento rápido unificado via backend (service_role + gzip em ~1s em vez de ~35s de RLS linha-a-linha em 9.300+ tarefas!) */
export async function fetchCrmBootstrap(): Promise<{
  vendedores: Vendedor[]
  clientes: Cliente[]
  tarefas: Tarefa[]
  pedidos: Pedido[]
  interacoes: Interacao[]
} | null> {
  try {
    const { authFetch, BOT_URL } = await import('./botApi')
    const res = await authFetch(`${BOT_URL}/api/crm/bootstrap`)
    if (!res.ok) return null
    const data = await res.json()
    if (!data || !Array.isArray(data.clientes) || !Array.isArray(data.tarefas)) return null
    return {
      vendedores: (data.vendedores || []).map(vendedorFromDb),
      clientes: (data.clientes || []).map(clienteFromDb),
      tarefas: (data.tarefas || []).map(tarefaFromDb),
      pedidos: (data.pedidos || []).map((p: any) => pedidoFromDb(p, p.itens_pedido || [])),
      interacoes: (data.interacoes || []).map(interacaoFromDb),
    }
  } catch {
    return null
  }
}

export async function insertVendedor(v: Omit<Vendedor, 'id'>): Promise<Vendedor> {
  const { data, error } = await supabase.from('vendedores').insert({
    nome: v.nome, email: v.email, telefone: v.telefone,
    cargo: v.cargo, avatar: v.avatar,
    meta_vendas: v.metaVendas, meta_leads: v.metaLeads, meta_conversao: v.metaConversao,
    ativo: v.ativo, tipo_comissao: v.tipoComissao || null,
    funcao: v.funcao || 'nao_definida', vinculo: v.vinculo || 'nao_definido',
    status_vendedor: v.statusVendedor || 'em_formacao', data_entrada: v.dataEntrada || null,
    gestor_id: v.gestorId || null, tutor_id: v.tutorId || null, academia_fase: v.academiaFase || 'formacao',
  }).select().single()
  if (error) throw error
  return vendedorFromDb(data)
}

// Cria um vendedor via backend (Service Role Admin API) — não afeta a sessão do gerente
export async function createVendedorViaBackend(
  email: string,
  password: string,
  vendedorData: Omit<Vendedor, 'id' | 'usuario' | 'senha'>
): Promise<Vendedor> {
  const { authFetch } = await import('./botApi.js')
  const res = await authFetch(`${import.meta.env.VITE_BOT_URL || 'http://localhost:3002'}/api/vendedores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, vendedorData }),
  })
  const json = await res.json()
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Erro ao criar vendedor')
  }
  return vendedorFromDb(json.data)
}

export async function updateVendedor(id: number, v: Partial<Vendedor>): Promise<void> {
  const auditarAcademia = v.funcao !== undefined || v.statusVendedor !== undefined
  let antes: any = null
  if (auditarAcademia) {
    antes = (await supabase.from('vendedores').select('funcao,status_vendedor').eq('id', id).maybeSingle()).data
  }
  const row: any = {}
  if (v.nome !== undefined) row.nome = v.nome
  if (v.email !== undefined) row.email = v.email
  if (v.telefone !== undefined) row.telefone = v.telefone
  if (v.cargo !== undefined) row.cargo = v.cargo
  if (v.avatar !== undefined) row.avatar = v.avatar
  if (v.metaVendas !== undefined) row.meta_vendas = v.metaVendas
  if (v.metaLeads !== undefined) row.meta_leads = v.metaLeads
  if (v.metaConversao !== undefined) row.meta_conversao = v.metaConversao
  if (v.ativo !== undefined) row.ativo = v.ativo
  if (v.tipoComissao !== undefined) row.tipo_comissao = v.tipoComissao
  if (v.funcao !== undefined) row.funcao = v.funcao
  if (v.vinculo !== undefined) row.vinculo = v.vinculo
  if (v.statusVendedor !== undefined) row.status_vendedor = v.statusVendedor
  if (v.dataEntrada !== undefined) row.data_entrada = v.dataEntrada
  if (v.gestorId !== undefined) row.gestor_id = v.gestorId
  if (v.tutorId !== undefined) row.tutor_id = v.tutorId
  if (v.academiaFase !== undefined) row.academia_fase = v.academiaFase
  if (v.academiaTermoVersao !== undefined) row.academia_termo_versao = v.academiaTermoVersao
  if (v.academiaTermoAceitoEm !== undefined) row.academia_termo_aceito_em = v.academiaTermoAceitoEm
  const { error } = await supabase.from('vendedores').update(row).eq('id', id)
  if (error) throw error
  if (auditarAcademia && antes) {
    try {
      const { data: auth } = await supabase.auth.getUser()
      let actorId: number | null = null
      let actorNome = 'Sistema'
      if (auth.user?.email) {
        const actor = (await supabase.from('vendedores').select('id,nome').eq('email', auth.user.email).maybeSingle()).data
        actorId = actor?.id || null
        actorNome = actor?.nome || auth.user.email
      }
      const mudancas = [
        ['funcao', antes.funcao, v.funcao],
        ['status_vendedor', antes.status_vendedor, v.statusVendedor],
      ].filter(([, anterior, novo]) => novo !== undefined && String(anterior || '') !== String(novo || ''))
      if (mudancas.length) {
        await supabase.from('academia_historico').insert(mudancas.map(([campo, anterior, novo]) => ({
          entidade: 'vendedor', entidade_id: String(id), vendedor_id: id, acao: 'edicao_ficha', campo,
          valor_anterior: String(anterior || ''), valor_novo: String(novo || ''), alterado_por: actorId, alterado_por_nome: actorNome,
        })))
      }
    } catch (e) {
      console.warn('Falha ao registrar histórico da Academia na ficha do vendedor', e)
    }
  }
}

// ============================================
// CLIENTES
// ============================================

async function fetchAllPages<T>(table: string, extraQuery?: (q: any) => any): Promise<T[]> {
  const PAGE_SIZE = 1000
  let allRows: T[] = []
  let from = 0
  while (true) {
    let q = supabase.from(table).select('*').range(from, from + PAGE_SIZE - 1)
    if (extraQuery) q = extraQuery(q)
    const { data, error } = await q
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows
}

export interface ClasseCliente {
  id: number
  nome: string
}

export async function fetchClassesClientes(): Promise<ClasseCliente[]> {
  const { data, error } = await withAuthRetry(async () => {
    const result = await supabase.from('classes_clientes').select('id, nome').order('nome')
    return result
  })
  if (error) {
    if (isMissingTable(error)) {
      const rows = await (await store()).storeList('classes_clientes')
      if (rows.length > 0) return rows.map(r => ({ id: Number(r.id), nome: r.nome })) as ClasseCliente[]
      // Seed padrão (mesmo da migration 20260720) enquanto a tabela não existe
      return ['Indústria', 'Foods', 'Grandes Contas', 'Cozinha Industrial', 'Cesta Básica', 'Outros']
        .map((nome, i) => ({ id: -(i + 1), nome }))
    }
    throw error
  }
  return (data || []).map((row: any) => ({ id: Number(row.id), nome: row.nome }))
}

export async function insertClasseCliente(nome: string): Promise<ClasseCliente> {
  const { data, error } = await withAuthRetry(async () => {
    const result = await supabase.from('classes_clientes').insert({ nome: nome.trim() }).select('id, nome').single()
    return result
  })
  if (error) {
    if (isMissingTable(error)) {
      const created = await (await store()).storeInsert('classes_clientes', { nome: nome.trim(), criadoEm: new Date().toISOString() })
      if (created) return { id: Number(created.id), nome: created.nome }
      throw new Error('Falha ao salvar classe (tabela ausente no banco)')
    }
    throw error
  }
  return { id: Number(data.id), nome: data.nome }
}

export async function fetchClientes(): Promise<Cliente[]> {
  // Busca clientes e histórico em paralelo
  const [allRows, allHist] = await Promise.all([
    fetchAllPages<any>('clientes', q => q.order('id')),
    fetchAllPages<any>('historico_etapas', q => q.order('data')).catch(() => [] as any[]),
  ])

  const clientes = allRows.map(clienteFromDb)

  if (allHist.length > 0) {
    const histMap = new Map<number, HistoricoEtapa[]>()
    allHist.forEach((h: any) => {
      const arr = histMap.get(h.cliente_id) || []
      arr.push(historicoFromDb(h))
      histMap.set(h.cliente_id, arr)
    })
    clientes.forEach(c => { c.historicoEtapas = histMap.get(c.id) || [] })
  }

  return clientes
}

export async function checkCnpjDuplicado(cnpj: string, excludeId?: number): Promise<Cliente | null> {
  if (!cnpj || cnpj.trim() === '') return null
  const digits = cnpj.trim().replace(/\D/g, '')
  if (digits.length < 11) return null
  const pattern = '%' + digits.split('').join('%') + '%'
  const { data } = await withAuthRetry(async () => {
    let q = supabase.from('clientes').select('*').ilike('cnpj', pattern).neq('cnpj', '').limit(20)
    if (excludeId) q = q.neq('id', excludeId)
    return q
  })
  if (!data || data.length === 0) return null
  const matches = data.filter(r => (r.cnpj || '').replace(/\D/g, '') === digits)
  return matches.length > 0 ? clienteFromDb(matches[0]) : null
}

async function buscarConflitoCardUnicoDb(candidate: Cliente, etapaDestino: string, excludeId?: number): Promise<Cliente | undefined> {
  const etapas = etapasConflitoCardUnico(etapaDestino)
  if (etapas.length === 0) return undefined

  const consultas: any[] = []
  const base = () => supabase.from('clientes').select('*').in('etapa', etapas).eq('arquivado_duplicata', false) as any
  const familiaId = candidate.empresaFunilId || (candidate.id > 0 ? candidate.id : undefined)
  if (familiaId) consultas.push(base().or(`empresa_funil_id.eq.${familiaId},id.eq.${familiaId}`))

  const documento = (candidate.cnpj || candidate.cpf || '').replace(/\D/g, '')
  if (documento.length >= 11) {
    const pattern = '%' + documento.split('').join('%') + '%'
    consultas.push(base().or(`cnpj.ilike.${pattern},cpf.ilike.${pattern}`))
  }
  const nome = (candidate.razaoSocial || '').trim()
  if (nome) consultas.push(base().ilike('razao_social', nome))
  if (consultas.length === 0) return undefined

  const encontrados = new Map<number, Cliente>()
  for (const consulta of consultas) {
    const { data, error } = await consulta
    if (error) throw error
    for (const row of data || []) {
      const cli = clienteFromDb(row)
      if (cli.id !== excludeId) encontrados.set(cli.id, cli)
    }
  }
  return Array.from(encontrados.values()).find(c => mesmaEmpresaNoFunil(c, candidate))
}

async function validarCardUnicoDb(candidate: Cliente, etapaDestino: string, excludeId?: number): Promise<void> {
  const conflito = await buscarConflitoCardUnicoDb(candidate, etapaDestino, excludeId)
  if (conflito) {
    throw new Error(`Já existe um card aberto em ${conflito.etapa} para este cliente (card ${conflito.id}).`)
  }
}

export async function insertCliente(c: Omit<Cliente, 'id'>): Promise<Cliente> {
  if (c.novoCiclo && !c.origemCicloId) throw new Error('Novo ciclo exige referência ao card de origem.')
  await validarCardUnicoDb({ ...c, id: -1 } as Cliente, c.etapa, -1)
  // Anti-duplicata: cadastro novo (não ciclo) não pode repetir CNPJ nem razão social
  if (!c.novoCiclo) {
    const doc = (c.cnpj || c.cpf || '').replace(/\D/g, '')
    const orParts: string[] = []
    if (doc.length === 14) orParts.push(`cnpj.in.("${c.cnpj}","${doc}")`)
    if (doc.length === 11) orParts.push(`cpf.in.("${c.cpf}","${doc}")`, `cnpj.in.("${c.cnpj}","${doc}")`)
    const nome = (c.razaoSocial || '').trim()
    if (nome) orParts.push(`razao_social.eq.${nome}`)
    if (orParts.length) {
      const { data: existentes } = await supabase.from('clientes')
        .select('id, razao_social, etapa')
        .or(orParts.join(',')).limit(1)
      if (existentes && existentes.length > 0) {
        const x = existentes[0] as any
        throw new Error(`Cliente já cadastrado: ${x.razao_social} (card ${x.id}, etapa ${x.etapa}). Edite o cadastro existente em vez de criar um novo.`)
      }
    }
  }
  const row = clienteToDb(c)
  // Retry: se o banco rejeitar por coluna desconhecida (PGRST204 — migration
  // ainda não aplicada em produção), remove a coluna e tenta novamente.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await withAuthRetry(async () => { const r = await supabase.from('clientes').insert(row).select().single(); return r })
    if (!error) return clienteFromDb(data)
    const missing = error?.code === 'PGRST204'
      ? /'([^']+)' column/i.exec(error.message || '')?.[1]
      : null
    if (missing && missing in row) { delete row[missing]; continue }
    throw error
  }
  throw new Error('Falha ao inserir cliente: muitas colunas incompatíveis com o schema do banco')
}

export interface ImportFalha { razaoSocial: string; cnpj?: string; erro: string }
export interface ImportResult { saved: Cliente[]; falhas: ImportFalha[] }

export async function insertClientesBatch(clientes: Omit<Cliente, 'id'>[]): Promise<ImportResult> {
  const BATCH_SIZE = 100
  const allSaved: Cliente[] = []
  const falhas: ImportFalha[] = []

  for (let i = 0; i < clientes.length; i += BATCH_SIZE) {
    const slice = clientes.slice(i, i + BATCH_SIZE)
    const validados: Omit<Cliente, 'id'>[] = []
    for (const c of slice) {
      const candidato = { ...c, id: -1 } as Cliente
      try {
        await validarCardUnicoDb(candidato, c.etapa, -1)
        const candidatosBatch = validados.map((x, idx) => ({ ...x, id: -1000 - idx }) as Cliente)
        if (buscarConflitoCardUnico(candidatosBatch, candidato, c.etapa, -1)) {
          falhas.push({ razaoSocial: c.razaoSocial, cnpj: c.cnpj, erro: `Já existe outro card aberto em ${c.etapa} para este cliente nesta importação.` })
          continue
        }
        validados.push(c)
      } catch (err: any) {
        falhas.push({ razaoSocial: c.razaoSocial, cnpj: c.cnpj, erro: err?.message || 'Card duplicado no funil' })
      }
    }
    if (validados.length === 0) continue
    const batch = validados.map(c => clienteToDb(c))
    const { data, error } = await supabase.from('clientes').insert(batch).select()
    if (!error) {
      if (data) allSaved.push(...data.map(clienteFromDb))
      continue
    }
    // Batch falhou: tenta linha-a-linha para salvar as válidas e identificar as quebradas
    console.warn(`Batch de clientes falhou (${error.message}). Tentando linha-a-linha...`)
    for (const c of validados) {
      const { data: one, error: oneErr } = await supabase.from('clientes').insert(clienteToDb(c)).select().single()
      if (oneErr) {
        falhas.push({ razaoSocial: c.razaoSocial, cnpj: c.cnpj, erro: oneErr.message })
        console.error(`Falha ao inserir "${c.razaoSocial}" (CNPJ: ${c.cnpj || 'N/A'}):`, oneErr.message)
      } else if (one) {
        allSaved.push(clienteFromDb(one))
      }
    }
  }

  if (falhas.length > 0) {
    console.error(`${falhas.length} cliente(s) não puderam ser importados:`, falhas)
  }
  return { saved: allSaved, falhas }
}

async function validarSaidaAmostraPendenteDb(clienteId: number, toStage: string, extras: Partial<Cliente> = {}): Promise<void> {
  const { data: row, error } = await supabase.from('clientes').select('*').eq('id', clienteId).maybeSingle()
  if (error) throw error
  if (!row || row.etapa === toStage) return

  const cliente = clienteFromDb(row)
  if (row.etapa === 'amostra') {
    let pedidosQuery: any = supabase
      .from('pedidos')
      .select('id, cliente_id, numero, status, tipo')
      .eq('cliente_id', clienteId)
      .eq('tipo', 'bonificacao')
      .neq('status', 'cancelado')
    if (typeof pedidosQuery.limit === 'function') pedidosQuery = pedidosQuery.limit(20)
    const { data: pedidosRows, error: pedidosError } = await pedidosQuery
    if (pedidosError) throw pedidosError

    const pedidos = (pedidosRows || []) as Pedido[]
    if (isAmostraPendenteResultado(cliente, pedidos) && !isSaidaAmostraDesfechoPermitida(cliente, toStage, extras)) {
      throw new Error('Amostra pendente de resultado — registre o resultado antes de mover.')
    }
  }
  await validarCardUnicoDb(cliente, toStage, clienteId)
}

export async function updateCliente(id: number, c: Partial<Cliente>): Promise<void> {
  if (c.etapa !== undefined) await validarSaidaAmostraPendenteDb(id, c.etapa, c)
  const row = clienteToDb(c)
  // Trigger no banco já atualiza atualizado_em; não enviar updated_at (coluna não existe)
  const { error } = await withAuthRetry(async () => { const r = await supabase.from('clientes').update(row).eq('id', id); return r })
  if (error) throw error
}

export async function updateClientesBatch(updates: { id: number; changes: Partial<Cliente> }[]): Promise<void> {
  if (updates.length === 0) return
  const BATCH = 50
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH)
    await Promise.all(chunk.map(async ({ id, changes }) => {
      if (changes.etapa !== undefined) await validarSaidaAmostraPendenteDb(id, changes.etapa, changes)
      const row = clienteToDb(changes)
      // Trigger no banco já atualiza atualizado_em
      return supabase.from('clientes').update(row).eq('id', id)
    }))
  }
}

export async function deleteCliente(id: number): Promise<void> {
  // Cards de ciclo que apontam para este cliente como origem/empresa: desvincular
  await Promise.all([
    supabase.from('clientes').update({ origem_ciclo_id: null }).eq('origem_ciclo_id', id),
    supabase.from('clientes').update({ empresa_funil_id: null }).eq('empresa_funil_id', id),
  ])
  // Deletar dados sem FK entre si em paralelo
  await Promise.all([
    supabase.from('historico_etapas').delete().eq('cliente_id', id),
    supabase.from('interacoes').delete().eq('cliente_id', id),
    supabase.from('tarefas').delete().eq('cliente_id', id),
    supabase.from('propostas').delete().eq('cliente_id', id),
    supabase.from('notificacoes').delete().eq('cliente_id', id),
    supabase.from('documentos').delete().eq('cliente_id', id),
    supabase.from('fretes').delete().eq('cliente_id', id),
    supabase.from('gravacoes_chamada').delete().eq('cliente_id', id),
    supabase.from('lancamentos_financeiros').delete().eq('cliente_id', id),
    supabase.from('log_vendedor_cliente').delete().eq('cliente_id', id),
    supabase.from('missao_clientes').delete().eq('cliente_id', id),
    supabase.from('missao_visitas').delete().eq('cliente_id', id),
    supabase.from('jobs_automacao').delete().eq('cliente_id', id),
    supabase.from('automacao_eventos').delete().eq('cliente_id', id),
    supabase.from('whatsapp_messages').delete().eq('cliente_id', id),
  ])
  // Pedidos precisam de delete sequencial (itens dependem do pedido)
  const { data: pedidosDoCliente } = await supabase.from('pedidos').select('id').eq('cliente_id', id)
  if (pedidosDoCliente && pedidosDoCliente.length > 0) {
    const pedidoIds = pedidosDoCliente.map((p: any) => p.id)
    await supabase.from('itens_pedido').delete().in('pedido_id', pedidoIds)
    await supabase.from('pedidos').delete().eq('cliente_id', id)
  }
  const { error } = await supabase.from('clientes').delete().eq('id', id)
  if (error) throw error
}

// Regularização do funil: arquiva cards duplicados sem apagar pedidos/histórico.
// Só gerente consegue executar (a validação também acontece no banco).
export async function arquivarDuplicatasFunil(principalId: number, excedentes: number[], motivo: string): Promise<Cliente[]> {
  const { data, error } = await supabase.rpc('arquivar_duplicatas_funil', {
    p_principal: principalId,
    p_excedentes: excedentes,
    p_motivo: motivo,
  })
  if (error) throw error
  return (data || []).map(clienteFromDb)
}

export async function restaurarDuplicataFunil(cardId: number): Promise<Cliente[]> {
  const { data, error } = await supabase.rpc('restaurar_duplicata_funil', { p_card_id: cardId })
  if (error) throw error
  return (data || []).map(clienteFromDb)
}

export async function insertHistoricoEtapa(clienteId: number, h: HistoricoEtapa): Promise<void> {
  // Item 10: não registrar mudança de etapa quando a etapa não muda
  if (h.de && h.de === h.etapa) return
  const { error } = await supabase.from('historico_etapas').insert({
    cliente_id: clienteId,
    etapa: h.etapa,
    etapa_anterior: h.de,
    data: h.data,
  })
  if (error) throw error
}

export async function moverClienteAtomico(
  clienteId: number,
  etapa: string,
  etapaAnterior: string,
  dataEntradaEtapa: string,
  extras: Partial<Cliente> = {}
): Promise<void> {
  await validarSaidaAmostraPendenteDb(clienteId, etapa, extras)
  const extrasDb: any = {}
  if (extras.motivoPerda !== undefined) extrasDb.motivo_perda = extras.motivoPerda
  if (extras.categoriaPerda !== undefined) extrasDb.categoria_perda = extras.categoriaPerda
  if (extras.dataPerda !== undefined) extrasDb.data_perda = extras.dataPerda
  if (extras.dataEnvioAmostra !== undefined) extrasDb.data_envio_amostra = extras.dataEnvioAmostra
  if (extras.statusAmostra !== undefined) extrasDb.status_amostra = extras.statusAmostra
  if (extras.dataHomologacao !== undefined) extrasDb.data_homologacao = extras.dataHomologacao
  if (extras.valorProposta !== undefined) extrasDb.valor_proposta = extras.valorProposta
  if (extras.dataProposta !== undefined) extrasDb.data_proposta = extras.dataProposta
  if (extras.statusEntrega !== undefined) extrasDb.status_entrega = extras.statusEntrega
  if (extras.dataUltimoPedido !== undefined) extrasDb.data_ultimo_pedido = extras.dataUltimoPedido
  if (extras.statusFaturamento !== undefined) extrasDb.status_faturamento = extras.statusFaturamento
  if (extras.statusFollowUp !== undefined) extrasDb.status_follow_up = extras.statusFollowUp
  if (extras.statusSatisfacao !== undefined) extrasDb.status_satisfacao = extras.statusSatisfacao
  if (extras.notaSatisfacao !== undefined) extrasDb.nota_satisfacao = extras.notaSatisfacao
  if (extras.feedbackSatisfacao !== undefined) extrasDb.feedback_satisfacao = extras.feedbackSatisfacao
  if (extras.resultadoAmostra !== undefined) extrasDb.resultado_amostra = extras.resultadoAmostra
  if (extras.dataResultadoAmostra !== undefined) extrasDb.data_resultado_amostra = extras.dataResultadoAmostra
  if (extras.motivoReprovacao !== undefined) extrasDb.motivo_reprovacao = extras.motivoReprovacao
  if (extras.tentativaAmostra !== undefined) extrasDb.tentativa_amostra = extras.tentativaAmostra
  if (extras.totalCompras !== undefined) extrasDb.total_compras = extras.totalCompras
  if (extras.dataProximaRecompra !== undefined) extrasDb.data_proxima_recompra = extras.dataProximaRecompra
  if (extras.ultimaInteracao !== undefined) extrasDb.ultima_interacao = extras.ultimaInteracao
  if (extras.vendedorId !== undefined) extrasDb.vendedor_id = extras.vendedorId

  const { error } = await supabase.rpc('mover_cliente_atomico', {
    p_cliente_id: clienteId,
    p_etapa: etapa,
    p_etapa_anterior: etapaAnterior,
    p_data_entrada_etapa: dataEntradaEtapa,
    p_extras: extrasDb,
  })
  if (error) throw error
}

// ============================================
// INTERAÇÕES
// ============================================

export async function fetchInteracoes(): Promise<Interacao[]> {
  const PAGE_SIZE = 1000
  let allRows: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from('interacoes').select('*').order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows.map(interacaoFromDb)
}

export async function fetchInteracoesByCliente(clienteId: number): Promise<Interacao[]> {
  const { data, error } = await supabase
    .from('interacoes')
    .select('*')
    .eq('cliente_id', clienteId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data || []).map(interacaoFromDb)
}

export async function deleteAllClientes(): Promise<void> {
  const BATCH = 300

  // Buscar todos os IDs dos clientes com paginação
  let allClienteIds: number[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from('clientes').select('id').range(from, from + 999)
    if (error) throw error
    if (!data || data.length === 0) break
    allClienteIds = allClienteIds.concat(data.map((c: any) => c.id))
    if (data.length < 1000) break
    from += 1000
  }
  if (allClienteIds.length === 0) return

  // Helper: deletar em batches de BATCH para respeitar limite do .in()
  const batchDelete = async (table: string, column: string, ids: number[]) => {
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH)
      const { error } = await supabase.from(table).delete().in(column, chunk)
      if (error && import.meta.env.DEV) console.error(`Erro ao limpar ${table}:`, error)
    }
  }

  // Deletar dados relacionados em batches
  await batchDelete('historico_etapas', 'cliente_id', allClienteIds)
  await batchDelete('interacoes', 'cliente_id', allClienteIds)
  await batchDelete('tarefas', 'cliente_id', allClienteIds)

  // Buscar pedidos vinculados (também em batches)
  let allPedidoIds: number[] = []
  for (let i = 0; i < allClienteIds.length; i += BATCH) {
    const chunk = allClienteIds.slice(i, i + BATCH)
    const { data } = await supabase.from('pedidos').select('id').in('cliente_id', chunk)
    if (data) allPedidoIds = allPedidoIds.concat(data.map((p: any) => p.id))
  }
  if (allPedidoIds.length > 0) {
    await batchDelete('itens_pedido', 'pedido_id', allPedidoIds)
    await batchDelete('pedidos', 'id', allPedidoIds)
  }

  // Deletar clientes em batches (escopo exato, não .neq)
  await batchDelete('clientes', 'id', allClienteIds)
}

export async function updateInteracao(id: number, changes: { tipo?: Interacao['tipo']; descricao?: string; assunto?: string }): Promise<void> {
  const row: any = {}
  if (changes.tipo !== undefined) row.tipo = changes.tipo
  if (changes.descricao !== undefined) row.descricao = changes.descricao
  if (changes.assunto !== undefined) row.assunto = changes.assunto
  const { error } = await withAuthRetry(async () => { const r = await supabase.from('interacoes').update(row).eq('id', id); return r })
  if (error) throw error
}

export async function insertInteracao(i: Omit<Interacao, 'id'>): Promise<Interacao> {
  const now = i.data || new Date().toISOString()
  // NOTA: a tabela 'interacoes' usa created_at (auto-gerada), NÃO tem coluna 'data'
  const { error } = await withAuthRetry(async () => { const r = await supabase.from('interacoes').insert({
    cliente_id: i.clienteId,
    tipo: i.tipo,
    assunto: i.assunto || '',
    descricao: i.descricao,
    automatico: i.automatico || false,
  }); return r })
  if (error) throw error
  // Objeto local com ID temporario — o ID real vem no proximo fetchInteracoes
  return {
    id: Date.now(),
    clienteId: i.clienteId,
    tipo: i.tipo,
    assunto: i.assunto || '',
    descricao: i.descricao || '',
    data: now,
    automatico: i.automatico || false,
  }
}

// ============================================
// TAREFAS
// ============================================

export async function fetchTarefas(): Promise<Tarefa[]> {
  const PAGE_SIZE = 1000
  try {
    const countRes = await withAuthRetry(async () => {
      const r = await supabase.from('tarefas').select('id', { count: 'exact', head: true })
      return { data: r.count ?? null, error: r.error }
    })
    const count = countRes.data
    if (!countRes.error && typeof count === 'number' && count > 0) {
      const pages = Math.ceil(count / PAGE_SIZE)
      const chunks = await Promise.all(
        Array.from({ length: pages }, (_, p) =>
          withAuthRetry(async () => {
            const r = await supabase
              .from('tarefas')
              .select('*')
              .order('id', { ascending: true })
              .range(p * PAGE_SIZE, (p + 1) * PAGE_SIZE - 1)
            return r
          })
        )
      )
      const allRows: any[] = []
      let hadError = false
      for (const ch of chunks) {
        if (ch.error) { hadError = true; break }
        if (ch.data) allRows.push(...ch.data)
      }
      if (!hadError) return allRows.map(tarefaFromDb)
    }
  } catch {
    // Fallback sequencial abaixo
  }

  let allRows: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await withAuthRetry(async () => {
      const r = await supabase.from('tarefas').select('*').order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1)
      return r
    })
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows.map(tarefaFromDb)
}

function tarefaToDbRow(t: Partial<Tarefa>): any {
  const row: any = {}
  if (t.titulo !== undefined) row.titulo = t.titulo
  if (t.descricao !== undefined || t.conclusao !== undefined) {
    const baseDesc = t.descricao || ''
    row.descricao = t.conclusao ? `${baseDesc}${CONCLUSAO_SEP}${t.conclusao}` : (baseDesc || null)
  }
  if (t.data !== undefined) row.data = t.data
  if (t.hora !== undefined) row.hora = t.hora || null
  if (t.tipo !== undefined) row.tipo = t.tipo
  if (t.status !== undefined) row.status = t.status
  if (t.prioridade !== undefined) row.prioridade = t.prioridade
  if (t.clienteId !== undefined) row.cliente_id = t.clienteId || null
  if (t.vendedorId !== undefined) row.vendedor_id = t.vendedorId || null
  if (t.concluidaEm !== undefined) row.concluida_em = t.concluidaEm || null
  if (t.concluidaPor !== undefined) row.concluida_por = t.concluidaPor || null
  if (t.criadoPor !== undefined) row.criado_por = t.criadoPor || null
  if (t.canalUsado !== undefined) row.canal_usado = t.canalUsado || null
  if (t.objetivo !== undefined) row.objetivo = t.objetivo || null
  if (t.origem !== undefined) row.origem = t.origem || null
  if (t.justificativaPrazoLongo !== undefined) row.justificativa_prazo_longo = t.justificativaPrazoLongo || null
  if (t.proximaTarefaId !== undefined) row.proxima_tarefa_id = t.proximaTarefaId || null
  if (t.reagendamentos !== undefined) row.reagendamentos = t.reagendamentos
  if (t.origemAutomacaoId !== undefined) row.origem_automacao_id = t.origemAutomacaoId || null
  if (t.missaoId !== undefined) row.missao_id = t.missaoId || null
  if (t.diaMissao !== undefined) row.dia_missao = t.diaMissao || null
  if (t.chegadaEm !== undefined) row.chegada_em = t.chegadaEm || null
  if (t.saidaEm !== undefined) row.saida_em = t.saidaEm || null
  if (t.resultado !== undefined) row.resultado = t.resultado || null
  if (t.proximosPassos !== undefined) row.proximos_passos = t.proximosPassos || null
  if (t.amostrasEntregues !== undefined) row.amostras_entregues = t.amostrasEntregues ?? null
  if (t.origem === undefined) row.origem = (t.origemAutomacaoId || t.missaoId) ? 'automatica' : 'manual'
  if (t.status === 'pendente') {
    row.concluida_em = null
    row.concluida_por = null
  }
  return row
}

function missingColumnName(error: any): string | null {
  if (error?.code !== 'PGRST204') return null
  return /'([^']+)' column/i.exec(error.message || '')?.[1] || null
}

async function insertTarefaRow(rowIn: any) {
  const row = { ...rowIn }
  // Trava anti-duplicidade (item 1b): recusa tarefa repetida para o mesmo cliente
  // com mesmo título e mesma data criada nos últimos 2 minutos — cobre disparo
  // em dobro por clique duplo ou corrida entre fluxos, em qualquer caminho de criação.
  try {
    if (row.cliente_id && row.titulo && row.data) {
      const doisMinAtras = new Date(Date.now() - 2 * 60 * 1000).toISOString()
      const { data: dup } = await supabase.from('tarefas').select('*')
        .eq('cliente_id', row.cliente_id).eq('titulo', row.titulo).eq('data', row.data)
        .gte('created_at', doisMinAtras).order('created_at', { ascending: false }).limit(1)
      if (dup && dup.length > 0) return dup[0]
    }
  } catch { /* falha na checagem não impede a criação */ }
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase.from('tarefas').insert(row).select().single()
    if (!error) return data
    const missing = missingColumnName(error)
    if (missing && missing in row) { delete row[missing]; continue }
    throw error
  }
  throw new Error('Falha ao inserir tarefa: schema do banco incompatível')
}

async function updateTarefaRow(id: number, rowIn: any) {
  const row = { ...rowIn }
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await supabase.from('tarefas').update(row).eq('id', id)
    if (!error) return
    const missing = missingColumnName(error)
    if (missing && missing in row) { delete row[missing]; continue }
    throw error
  }
  throw new Error('Falha ao atualizar tarefa: schema do banco incompatível')
}

export async function insertTarefa(t: Omit<Tarefa, 'id'>): Promise<Tarefa> {
  const tipo = normalizarTipoTarefaNovoFluxo(t.tipo, `${t.titulo || ''} ${t.descricao || ''}`)
  const data = await insertTarefaRow(tarefaToDbRow({ ...t, tipo, objetivo: t.objetivo || 'relacionamento' }))
  return tarefaFromDb(data)
}

export async function insertTarefasBatch(tarefas: Omit<Tarefa, 'id'>[]): Promise<Tarefa[]> {
  const BATCH_SIZE = 100
  const allSaved: Tarefa[] = []
  const falhas: string[] = []

  for (let i = 0; i < tarefas.length; i += BATCH_SIZE) {
    const slice = tarefas.slice(i, i + BATCH_SIZE)
    // O insert linha-a-linha com fallback evita perder o lote inteiro quando uma
    // coluna nova ainda não existe no schema cache do PostgREST.
    for (let j = 0; j < slice.length; j++) {
      try {
        const tNorm = { ...slice[j], tipo: normalizarTipoTarefaNovoFluxo(slice[j].tipo, `${slice[j].titulo || ''} ${slice[j].descricao || ''}`), objetivo: slice[j].objetivo || 'relacionamento' }
        const rowData = await insertTarefaRow(tarefaToDbRow(tNorm))
        allSaved.push(tarefaFromDb(rowData))
      } catch (rowError: any) {
        falhas.push(`linha ${i + j + 1}: ${rowError?.message || rowError}`)
      }
    }
  }

  if (falhas.length > 0 && allSaved.length === 0) {
    throw new Error(`${falhas.length} tarefa(s) falharam. Primeiras falhas: ${falhas.slice(0, 5).join(' | ')}`)
  }
  return allSaved
}

export async function updateTarefa(id: number, t: Partial<Tarefa>): Promise<void> {
  await updateTarefaRow(id, tarefaToDbRow(t))
}

export async function deleteTarefa(id: number): Promise<void> {
  const { error } = await supabase.from('tarefas').delete().eq('id', id)
  if (error) throw error
}

export async function criarTarefasAutomaticasNovosClientes(
  novosClientes: Cliente[],
  todosClientes?: Cliente[],
): Promise<Tarefa[]> {
  // Regra dos Bancos (Item 1 / Item 10): cliente nos Bancos (sem vendedor) NÃO gera tarefa para ninguém!
  const validos = novosClientes.filter(c => !c.novoCiclo && !c.arquivadoDuplicata && !!c.vendedorId)
  if (validos.length === 0) return []
  const parametros = await loadParametrosListas().catch(() => null)
  // Chave master (Parâmetros): desligada por padrão. Cadastro inicial/redistribuição são geração autônoma.
  if (parametros?.geracaoAutomaticaTarefas !== true) return []
  const aCriar: Omit<Tarefa, 'id'>[] = []
  for (const cli of validos) {
    const iniciais = montarTarefasIniciaisCliente(cli, {
      camposObrigatorios: parametros?.camposCadastroObrigatorios,
      nomesTarefas: parametros?.tarefasPadraoCadastro,
      todosClientes: todosClientes && todosClientes.length > 0 ? todosClientes : [cli],
    })
    for (const t of iniciais) {
      const jaExiste = await existeTarefaPendenteNoBanco(cli.id, t.titulo).catch(() => false)
      if (!jaExiste) aCriar.push(t)
    }
  }
  if (aCriar.length === 0) return []
  return insertTarefasBatch(aCriar)
}

export async function criarTarefasAutomaticasNovoCliente(
  cliente: Cliente,
  todosClientes?: Cliente[],
): Promise<Tarefa[]> {
  return criarTarefasAutomaticasNovosClientes([cliente], todosClientes)
}

export interface EvolucaoSemanalSnapshot {
  id?: number
  semanaInicio: string
  registradoEm: string
  pontos: {
    vendedorId: number
    vendedorNome: string
    carteira180: number
    verdes: number
    pctCarteiraEmDia: number
    semTarefaAberta: number
    pctCoberturaMes?: number
    pctCadastrosCompletos?: number
  }[]
}

export async function fetchEvolucaoSemanal(): Promise<EvolucaoSemanalSnapshot[]> {
  const { data, error } = await supabase
    .from('atividades')
    .select('id, descricao, created_at')
    .eq('tipo', 'store:evolucao_semanal')
    .order('id', { ascending: true })
    .limit(200)
  if (error || !data) return []
  const byWeek = new Map<string, EvolucaoSemanalSnapshot>()
  for (const row of data) {
    try {
      const parsed = JSON.parse(row.descricao || '{}')
      if (parsed?.semanaInicio && Array.isArray(parsed.pontos)) {
        byWeek.set(parsed.semanaInicio, {
          id: row.id,
          semanaInicio: parsed.semanaInicio,
          registradoEm: parsed.registradoEm || row.created_at,
          pontos: parsed.pontos,
        })
      }
    } catch { /* ignore */ }
  }
  return Array.from(byWeek.values()).sort((a, b) => a.semanaInicio.localeCompare(b.semanaInicio))
}

export async function salvarSnapshotEvolucaoSemanal(
  snapshot: Omit<EvolucaoSemanalSnapshot, 'id'>,
  autorNome = 'Gestor',
): Promise<void> {
  await supabase.from('atividades').insert({
    tipo: 'store:evolucao_semanal',
    descricao: JSON.stringify(snapshot),
    vendedor_nome: autorNome,
  })
}

export async function moverEmpresasEntreCarteiras(params: {
  empresas: {
    cardPrincipal: Cliente
    cards: Cliente[]
    vendedorId: number | null
    situacaoCompra: string
  }[]
  destino: { tipo: 'vendedor'; vendedorId: number } | { tipo: 'banco' }
  vendedores: Vendedor[]
  gestor: Vendedor
  todasTarefas: Tarefa[]
  todosClientes: Cliente[]
}): Promise<{
  cardsAtualizadosIds: number[]
  novoVendedorId: number | null
  interacoesCriadas: Interacao[]
  tarefasAtualizadasIds: number[]
  novoVendedorTarefasId: number | null
  tarefasCriadas: Tarefa[]
}> {
  if (params.gestor.cargo !== 'gerente') {
    throw new Error('Apenas o gestor pode mover clientes entre bancos e vendedores.')
  }
  const vendNome = (id: number | null | undefined, situacaoCompra: string) => {
    if (!id) return situacaoCompra === 'prospecto' ? 'Banco de Prospectos' : 'Banco de Clientes'
    return params.vendedores.find(v => v.id === id)?.nome || `Vendedor #${id}`
  }

  const novoVendedorId = params.destino.tipo === 'vendedor' ? params.destino.vendedorId : null
  // Regra dos Bancos: em Banco as tarefas pendentes ficam no card SEM responsável (null);
  // ao redistribuir para um vendedor, as tarefas pendentes vão junto para esse vendedor!
  const responsavelTarefasId: number | null = novoVendedorId
  const agoraISO = new Date().toISOString()
  const dataFmt = new Date(agoraISO).toLocaleString('pt-BR')

  const cardsAtualizadosIds: number[] = []
  const interacoesCriadas: Interacao[] = []
  const tarefasAtualizadasIds: number[] = []
  const tarefasCriadas: Tarefa[] = []

  for (const emp of params.empresas) {
    const cardsAtivos = emp.cards.filter(c => !c.arquivadoDuplicata)
    if (cardsAtivos.length === 0) continue
    const idsCards = cardsAtivos.map(c => c.id)
    const origemNome = vendNome(emp.vendedorId, emp.situacaoCompra)
    const destinoNome = vendNome(novoVendedorId, emp.situacaoCompra)

    // 1) Atualiza vendedor_id em todos os ciclos da empresa sem alterar created_at
    const { error: updErr } = await supabase
      .from('clientes')
      .update({ vendedor_id: novoVendedorId })
      .in('id', idsCards)
    if (updErr) throw updErr
    cardsAtualizadosIds.push(...idsCards)

    // 2) Registra a movimentação no histórico do cliente
    const inter = await insertInteracao({
      clienteId: emp.cardPrincipal.id,
      tipo: 'nota',
      data: agoraISO,
      assunto: 'Movimentação de carteira',
      descricao: `[MOVIMENTACAO_CARTEIRA] De: ${origemNome} → Para: ${destinoNome} | Data: ${dataFmt} | Responsável: ${params.gestor.nome}`,
      automatico: true,
    })
    interacoesCriadas.push(inter)

    // 3) Transfere tarefas pendentes para o novo vendedor (ou gestor quando em banco)
    const idSet = new Set(idsCards)
    const pendentesEmpresa = params.todasTarefas.filter(t => t.status === 'pendente' && t.clienteId != null && idSet.has(t.clienteId))
    if (pendentesEmpresa.length > 0) {
      const pIds = pendentesEmpresa.map(t => t.id)
      const { error: tErr } = await supabase
        .from('tarefas')
        .update({ vendedor_id: responsavelTarefasId })
        .in('id', pIds)
      if (tErr) throw tErr
      tarefasAtualizadasIds.push(...pIds)
    } else if (novoVendedorId != null) {
      // Ao receber o cliente, o vendedor precisa ter pelo menos uma tarefa aberta (regra do item 2 e item 10)
      const cardAtualizado: Cliente = { ...emp.cardPrincipal, vendedorId: novoVendedorId }
      const criadas = await criarTarefasAutomaticasNovoCliente(cardAtualizado, params.todosClientes)
      tarefasCriadas.push(...criadas)
    }
  }

  return {
    cardsAtualizadosIds,
    novoVendedorId,
    interacoesCriadas,
    tarefasAtualizadasIds,
    novoVendedorTarefasId: responsavelTarefasId,
    tarefasCriadas,
  }
}

// ============================================
// PRODUTOS
// ============================================

export async function fetchProdutos(): Promise<Produto[]> {
  const { data, error } = await supabase.from('produtos').select('*').order('id')
  if (error) throw error
  return (data || []).map(produtoFromDb)
}

export async function insertProduto(p: Omit<Produto, 'id' | 'dataCadastro'>): Promise<Produto> {
  const { data, error } = await withAuthRetry(async () => { const r = await supabase.from('produtos').insert({
    nome: p.nome, descricao: p.descricao, categoria: p.categoria,
    preco: p.preco, unidade: p.unidade, foto: p.foto,
    sku: p.sku, omie_codigo: p.omieCodigo, estoque: p.estoque, peso_kg: p.pesoKg,
    margem_lucro: p.margemLucro, ativo: p.ativo, destaque: p.destaque,
  }).select().single(); return r })
  if (error) throw error
  return produtoFromDb(data)
}

export async function updateProduto(id: number, p: Partial<Produto>): Promise<Produto | undefined> {
  const row: any = {}
  if (p.nome !== undefined) row.nome = p.nome
  if (p.descricao !== undefined) row.descricao = p.descricao
  if (p.categoria !== undefined) row.categoria = p.categoria
  if (p.preco !== undefined) row.preco = p.preco
  if (p.unidade !== undefined) row.unidade = p.unidade
  if (p.foto !== undefined) row.foto = p.foto
  if (p.sku !== undefined) row.sku = p.sku
  if (p.omieCodigo !== undefined) row.omie_codigo = p.omieCodigo
  if (p.estoque !== undefined) row.estoque = p.estoque
  if (p.pesoKg !== undefined) row.peso_kg = p.pesoKg
  if (p.margemLucro !== undefined) row.margem_lucro = p.margemLucro
  if (p.ativo !== undefined) row.ativo = p.ativo
  if (p.destaque !== undefined) row.destaque = p.destaque
  const { error } = await withAuthRetry(async () => { const r = await supabase.from('produtos').update(row).eq('id', id); return r })
  if (error) throw error
  const { data: updated, error: fetchErr } = await withAuthRetry(async () => { const r = await supabase.from('produtos').select('*').eq('id', id).single(); return r })
  if (fetchErr) return undefined
  return updated ? produtoFromDb(updated) : undefined
}

export async function deleteProduto(id: number): Promise<void> {
  const { error } = await withAuthRetry(async () => { const r = await supabase.from('produtos').delete().eq('id', id); return r })
  if (error) throw error
}

// ============================================
// MÓDULOS E PERFIS DE TREINAMENTO
// ============================================

function moduloTreinamentoFromDb(row: any): ModuloTreinamento {
  return {
    id: row.id,
    ordem: row.ordem ?? 0,
    ativo: row.ativo ?? true,
    titulo: row.titulo ?? '',
    descricao: row.descricao ?? '',
    objetivo: row.objetivo ?? '',
    emoji: row.emoji ?? '',
    dificuldade: row.dificuldade ?? 'Médio',
    promptInstrucoes: row.prompt_instrucoes ?? '',
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? '',
  }
}

function perfilTreinamentoFromDb(row: any): PerfilTreinamento {
  return {
    id: row.id,
    ordem: row.ordem ?? 0,
    ativo: row.ativo ?? true,
    nome: row.nome ?? '',
    negocio: row.negocio ?? '',
    emoji: row.emoji ?? '',
    dor: row.dor ?? '',
    estilo: row.estilo ?? '',
    promptInstrucoes: row.prompt_instrucoes ?? '',
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? '',
  }
}

export async function fetchModulosTreinamento(): Promise<ModuloTreinamento[]> {
  const { data, error } = await supabase.from('modulos_treinamento').select('*').order('ordem')
  if (error) throw error
  return (data || []).map(moduloTreinamentoFromDb)
}

export async function fetchPerfisTreinamento(): Promise<PerfilTreinamento[]> {
  const { data, error } = await supabase.from('perfis_treinamento').select('*').order('ordem')
  if (error) throw error
  return (data || []).map(perfilTreinamentoFromDb)
}

export async function insertModuloTreinamento(p: Omit<ModuloTreinamento, 'id' | 'createdAt' | 'updatedAt'>): Promise<ModuloTreinamento> {
  const { data, error } = await supabase.from('modulos_treinamento').insert({
    ordem: p.ordem, ativo: p.ativo, titulo: p.titulo, descricao: p.descricao,
    objetivo: p.objetivo, emoji: p.emoji, dificuldade: p.dificuldade,
    prompt_instrucoes: p.promptInstrucoes,
  }).select().single()
  if (error) throw error
  return moduloTreinamentoFromDb(data)
}

export async function insertPerfilTreinamento(p: Omit<PerfilTreinamento, 'id' | 'createdAt' | 'updatedAt'>): Promise<PerfilTreinamento> {
  const { data, error } = await supabase.from('perfis_treinamento').insert({
    ordem: p.ordem, ativo: p.ativo, nome: p.nome, negocio: p.negocio,
    emoji: p.emoji, dor: p.dor, estilo: p.estilo,
    prompt_instrucoes: p.promptInstrucoes,
  }).select().single()
  if (error) throw error
  return perfilTreinamentoFromDb(data)
}

export async function updateModuloTreinamento(id: number, p: Partial<Omit<ModuloTreinamento, 'id' | 'createdAt' | 'updatedAt'>>): Promise<ModuloTreinamento | undefined> {
  const row: any = {}
  if (p.ordem !== undefined) row.ordem = p.ordem
  if (p.ativo !== undefined) row.ativo = p.ativo
  if (p.titulo !== undefined) row.titulo = p.titulo
  if (p.descricao !== undefined) row.descricao = p.descricao
  if (p.objetivo !== undefined) row.objetivo = p.objetivo
  if (p.emoji !== undefined) row.emoji = p.emoji
  if (p.dificuldade !== undefined) row.dificuldade = p.dificuldade
  if (p.promptInstrucoes !== undefined) row.prompt_instrucoes = p.promptInstrucoes
  const { data, error } = await supabase.from('modulos_treinamento').update(row).eq('id', id).select().single()
  if (error) throw error
  if (!data) return undefined
  return moduloTreinamentoFromDb(data)
}

export async function updatePerfilTreinamento(id: number, p: Partial<Omit<PerfilTreinamento, 'id' | 'createdAt' | 'updatedAt'>>): Promise<PerfilTreinamento | undefined> {
  const row: any = {}
  if (p.ordem !== undefined) row.ordem = p.ordem
  if (p.ativo !== undefined) row.ativo = p.ativo
  if (p.nome !== undefined) row.nome = p.nome
  if (p.negocio !== undefined) row.negocio = p.negocio
  if (p.emoji !== undefined) row.emoji = p.emoji
  if (p.dor !== undefined) row.dor = p.dor
  if (p.estilo !== undefined) row.estilo = p.estilo
  if (p.promptInstrucoes !== undefined) row.prompt_instrucoes = p.promptInstrucoes
  const { data, error } = await supabase.from('perfis_treinamento').update(row).eq('id', id).select().single()
  if (error) throw error
  if (!data) return undefined
  return perfilTreinamentoFromDb(data)
}

export async function deleteModuloTreinamento(id: number): Promise<void> {
  const { error } = await supabase.from('modulos_treinamento').delete().eq('id', id)
  if (error) throw error
}

export async function deletePerfilTreinamento(id: number): Promise<void> {
  const { error } = await supabase.from('perfis_treinamento').delete().eq('id', id)
  if (error) throw error
}

// ============================================
// PEDIDOS
// ============================================

export async function fetchPedidos(): Promise<Pedido[]> {
  const PAGE_SIZE = 1000
  let allRows: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase
      .from('pedidos')
      .select('*, itens_pedido(*)')
      .order('data_criacao', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    allRows = allRows.concat(data)
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows.map((p: any) => pedidoFromDb(p, p.itens_pedido || []))
}

export async function fetchPedidoById(id: number): Promise<Pedido> {
  const { data, error } = await supabase
    .from('pedidos')
    .select('*, itens_pedido(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return pedidoFromDb(data, data?.itens_pedido || [])
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

async function assertPedidoIntegridade(id: number): Promise<void> {
  const { data: pedido, error: pedErr } = await supabase.from('pedidos').select('numero,total_valor,desconto').eq('id', id).single()
  if (pedErr || !pedido) throw new Error('Pedido não encontrado')
  const { data: itens, error: itensErr } = await supabase.from('itens_pedido').select('preco,quantidade').eq('pedido_id', id)
  if (itensErr) throw new Error(`Falha ao validar os itens do pedido: ${itensErr.message}`)
  if (!itens || itens.length === 0) throw new Error(`Pedido ${pedido.numero} está sem itens e não pode ser enviado/aprovado`)
  const soma = round2(itens.reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
  const total = round2(Number(pedido.total_valor || 0))
  const esperado = round2(soma - round2(Number(pedido.desconto || 0)))
  if (esperado !== total) throw new Error(`Pedido ${pedido.numero} tem total divergente: pedido R$ ${total.toFixed(2)} × itens menos desconto R$ ${esperado.toFixed(2)}`)
}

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
  const somaItens = round2(itensJson.reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
  const descontoPedido = round2(Number(p.desconto || 0))
  const totalEsperado = round2(somaItens - descontoPedido)
  if (round2(Number(p.totalValor || 0)) !== totalEsperado) {
    throw new Error(`Total do pedido (R$ ${round2(Number(p.totalValor || 0)).toFixed(2)}) difere da soma dos itens menos desconto (R$ ${totalEsperado.toFixed(2)})`)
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
    p_endereco_diferente: p.enderecoDiferente || false,
    p_endereco_entrega_rua: p.enderecoEntregaRua || null,
    p_endereco_entrega_numero: p.enderecoEntregaNumero || null,
    p_endereco_entrega_bairro: p.enderecoEntregaBairro || null,
    p_endereco_entrega_cidade: p.enderecoEntregaCidade || null,
    p_endereco_entrega_estado: p.enderecoEntregaEstado || null,
    p_endereco_entrega_cep: p.enderecoEntregaCep || null,
    p_desconto: descontoPedido,
    p_descarga: p.descarga || null,
    p_valor_descarga: p.valorDescarga ?? null,
    p_frete_valor_kg: p.freteValorKg ?? null,
  })
  if (error) throw error
  return pedidoFromDb(data, itensJson)
}

export async function updatePedidoStatus(id: number, status: string): Promise<void> {
  if (status === 'enviado' || status === 'confirmado') await assertPedidoIntegridade(id)
  const row: any = { status }
  if (status === 'enviado') row.data_envio = new Date().toISOString()
  if (status === 'confirmado') row.data_aprovacao = new Date().toISOString()
  const { error } = await supabase.from('pedidos').update(row).eq('id', id)
  if (error) throw error
}

export async function aprovarPedido(id: number, aprovadoPorId: number): Promise<void> {
  await assertPedidoIntegridade(id)
  const { error } = await supabase.from('pedidos').update({
    status: 'confirmado',
    data_aprovacao: new Date().toISOString(),
    aprovado_por: aprovadoPorId,
    motivo_recusa: null,
  }).eq('id', id)
  if (error) throw error
}

export async function recusarPedido(id: number, motivoRecusa: string, recusadoPorId?: number): Promise<void> {
  // Item C.6b (lote 30/11): recusa NÃO é cancelamento — pedido recusado fica
  // "recusado" e o vendedor edita/reenvia o MESMO pedido. "Cancelado" é só
  // para o cancelamento feito pelo gerente.
  const { error } = await supabase.from('pedidos').update({
    status: 'recusado',
    motivo_recusa: motivoRecusa,
    data_recusa: new Date().toISOString(),
    recusado_por: recusadoPorId || null,
  }).eq('id', id)
  if (error) throw error
}

export async function solicitarCancelamentoPedido(id: number, motivo: string): Promise<void> {
  // Item 15: motivo do vendedor é obrigatório — sem motivo a solicitação não é enviada
  if (!motivo || !motivo.trim()) throw new Error('Motivo do cancelamento é obrigatório')
  // Guarda o status anterior para restauração exata em caso de recusa do gerente
  const { data: atual, error: readErr } = await supabase.from('pedidos').select('status').eq('id', id).single()
  if (readErr) throw readErr
  const statusAnterior = (atual?.status && atual.status !== 'cancelamento_solicitado') ? atual.status : 'confirmado'
  const { error } = await supabase.from('pedidos').update({
    status: 'cancelamento_solicitado',
    motivo_solicitacao_cancelamento: motivo.trim(),
    status_anterior_cancelamento: statusAnterior,
    motivo_recusa_cancelamento: null,
  }).eq('id', id)
  if (error) throw error
}

export async function confirmarCancelamentoPedido(id: number): Promise<void> {
  const { error } = await supabase.from('pedidos').update({
    status: 'cancelado',
  }).eq('id', id)
  if (error) throw error
}

export async function rejeitarCancelamentoPedido(id: number, motivoGerente: string): Promise<string> {
  // Item 15: motivo do gerente é obrigatório na recusa do cancelamento
  if (!motivoGerente || !motivoGerente.trim()) throw new Error('Motivo da recusa é obrigatório')
  // Restaura EXATAMENTE a situação anterior à solicitação (fallback: confirmado)
  const { data: atual, error: readErr } = await supabase.from('pedidos').select('status_anterior_cancelamento').eq('id', id).single()
  if (readErr) throw readErr
  const restaurado = (atual?.status_anterior_cancelamento as string) || 'confirmado'
  const { error } = await supabase.from('pedidos').update({
    status: restaurado,
    motivo_recusa: null,
    motivo_recusa_cancelamento: motivoGerente.trim(),
  }).eq('id', id)
  if (error) throw error
  return restaurado
}

/** Edita conteúdo de um pedido (item 4.6). Pedidos já integrados ao Omie
 *  devem ser bloqueados pela UI — aqui só o CRM é alterado. */
export async function updatePedido(id: number, fields: {
  observacoes?: string
  formaPagamento?: string
  tipoFrete?: 'CIF' | 'FOB' | 'VISITA' | null
  itens?: ItemPedido[]
  totalValor?: number
  desconto?: number
  descarga?: string
  valorDescarga?: number
  freteValorKg?: number
  reenviar?: boolean
}): Promise<Pedido> {
  if (fields.itens !== undefined) {
    if (!Array.isArray(fields.itens) || fields.itens.length === 0) throw new Error('Pedido não pode ser salvo sem itens')
    const somaItens = round2(fields.itens.reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
    const esperado = round2(somaItens - round2(Number(fields.desconto || 0)))
    if (fields.totalValor !== undefined && round2(Number(fields.totalValor || 0)) !== esperado) {
      throw new Error(`Total do pedido (R$ ${round2(Number(fields.totalValor || 0)).toFixed(2)}) difere da soma dos itens menos desconto (R$ ${esperado.toFixed(2)})`)
    }
  }

  const { authFetch, BOT_URL } = await import('./botApi')
  const res = await authFetch(`${BOT_URL}/api/pedidos/${id}/editar`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  })
  const json = await res.json()
  if (!json?.pedido) throw new Error(json?.error || 'Falha ao editar pedido')
  return pedidoFromDb(json.pedido, json.itens || [])
}

// ============================================
// TEMPLATES
// ============================================

export async function fetchTemplates(): Promise<Template[]> {
  const { data, error } = await supabase.from('templates').select('*').order('id')
  if (error) throw error
  return (data || []).map(templateFromDb)
}

export async function insertTemplate(t: Omit<Template, 'id'>): Promise<Template> {
  const { data, error } = await withAuthRetry(async () => { const r = await supabase.from('templates').insert({
    nome: t.nome, canal: t.canal, etapa: t.etapa, assunto: t.assunto, corpo: t.corpo,
  }).select().single(); return r })
  if (error) throw error
  return templateFromDb(data)
}

export async function deleteTemplate(id: number): Promise<void> {
  const { error } = await supabase.from('templates').delete().eq('id', id)
  if (error) throw error
}

// ============================================
// TEMPLATES MSGS (prospecção)
// ============================================

export async function fetchTemplateMsgs(): Promise<TemplateMsg[]> {
  const { data, error } = await supabase.from('templates_msgs').select('*').order('id')
  if (error) throw error
  return (data || []).map(templateMsgFromDb)
}

export async function insertTemplateMsg(t: Omit<TemplateMsg, 'id'>): Promise<TemplateMsg> {
  const { data, error } = await withAuthRetry(async () => { const r = await supabase.from('templates_msgs').insert({
    canal: t.canal, nome: t.nome, conteudo: t.conteudo,
  }).select().single(); return r })
  if (error) throw error
  return templateMsgFromDb(data)
}

// ============================================
// CADÊNCIAS
// ============================================

export async function fetchCadencias(): Promise<Cadencia[]> {
  const { data: cadRaw, error } = await supabase.from('cadencias').select('*').order('id')
  if (error) throw error
  const { data: stepsRaw } = await supabase.from('cadencia_steps').select('*').order('ordem')
  return (cadRaw || []).map((c: any) => cadenciaFromDb(c, stepsRaw || []))
}

// ============================================
// CAMPANHAS
// ============================================

export async function fetchCampanhas(): Promise<Campanha[]> {
  const { data, error } = await supabase.from('campanhas').select('*').order('id')
  if (error) throw error
  return (data || []).map(campanhaFromDb)
}

export async function insertCampanha(c: Omit<Campanha, 'id'>): Promise<Campanha> {
  const { data, error } = await supabase.from('campanhas').insert({
    nome: c.nome, cadencia_id: c.cadenciaId, etapa: c.etapa,
    min_score: c.minScore, dias_inativo_min: c.diasInativoMin, status: c.status,
  }).select().single()
  if (error) throw error
  return campanhaFromDb(data)
}

export async function updateCampanhaStatus(id: number, status: string): Promise<void> {
  const { error } = await supabase.from('campanhas').update({ status }).eq('id', id)
  if (error) throw error
}

// ============================================
// JOBS DE AUTOMAÇÃO
// ============================================

export async function fetchJobs(): Promise<JobAutomacao[]> {
  const { data, error } = await supabase.from('jobs_automacao').select('*').order('agendado_para')
  if (error) throw error
  return (data || []).map(jobFromDb)
}

export async function insertJob(j: Omit<JobAutomacao, 'id'>): Promise<JobAutomacao> {
  const { data, error } = await supabase.from('jobs_automacao').insert({
    cliente_id: j.clienteId, canal: j.canal, tipo: j.tipo,
    status: j.status, agendado_para: j.agendadoPara,
    template_id: j.templateId || null, campanha_id: j.campanhaId || null,
  }).select().single()
  if (error) throw error
  return jobFromDb(data)
}

export async function insertJobsBatch(jobs: Omit<JobAutomacao, 'id'>[]): Promise<JobAutomacao[]> {
  if (jobs.length === 0) return []
  const BATCH_SIZE = 100
  const allSaved: JobAutomacao[] = []
  for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
    const batch = jobs.slice(i, i + BATCH_SIZE).map(j => ({
      cliente_id: j.clienteId, canal: j.canal, tipo: j.tipo,
      status: j.status, agendado_para: j.agendadoPara,
      template_id: j.templateId || null, campanha_id: j.campanhaId || null,
    }))
    const { data, error } = await supabase.from('jobs_automacao').insert(batch).select()
    if (error) throw error
    if (data) allSaved.push(...data.map(jobFromDb))
  }
  return allSaved
}

export async function updateJobStatus(id: number, status: string): Promise<void> {
  const { error } = await supabase.from('jobs_automacao').update({ status }).eq('id', id)
  if (error) throw error
}

// ============================================
// ATIVIDADES
// ============================================

export async function fetchAtividades(): Promise<Atividade[]> {
  const { data, error } = await supabase.from('atividades').select('*').order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return (data || []).map(atividadeFromDb)
}

export async function insertAtividade(a: Omit<Atividade, 'id'>): Promise<Atividade> {
  const { data, error } = await withAuthRetry(async () => { const r = await supabase.from('atividades').insert({
    tipo: a.tipo, descricao: a.descricao, vendedor_nome: a.vendedorNome,
  }).select().single(); return r })
  if (error) throw error
  return atividadeFromDb(data)
}

// ============================================
// NOTIFICAÇÕES
// ============================================

export async function fetchNotificacoes(vendedorId?: number): Promise<Notificacao[]> {
  let q = supabase.from('notificacoes').select('*').order('created_at', { ascending: false }).limit(50)
  if (vendedorId) q = q.eq('vendedor_id', vendedorId)
  const { data, error } = await q
  if (error) throw error
  return (data || []).map(notificacaoFromDb)
}

export async function insertNotificacao(n: Omit<Notificacao, 'id' | 'timestamp' | 'lida'>): Promise<Notificacao> {
  const { data, error } = await supabase.from('notificacoes').insert({
    tipo: n.tipo, titulo: n.titulo, mensagem: n.mensagem,
    cliente_id: n.clienteId || null,
    vendedor_id: n.vendedorId || null,
  }).select().single()
  if (error) throw error
  return notificacaoFromDb(data)
}

export async function markNotificacaoLida(id: number): Promise<void> {
  const { error } = await supabase.from('notificacoes').update({ lida: true }).eq('id', id)
  if (error) throw error
}

export async function markAllNotificacoesLidas(vendedorId?: number): Promise<void> {
  let q = supabase.from('notificacoes').update({ lida: true }).eq('lida', false)
  if (vendedorId) q = q.eq('vendedor_id', vendedorId)
  const { error } = await q
  if (error) throw error
}

// ============================================
// PROPOSTAS (histórico de propostas geradas)
// ============================================

const propostaSaveLocks = new Map<number, Promise<PropostaHistorico>>()

export async function savePropostaHistorico(
  p: Omit<PropostaHistorico, 'id'>
): Promise<PropostaHistorico> {
  const prev = propostaSaveLocks.get(p.clienteId) || Promise.resolve(null as any)
  const run = prev.catch(() => null).then(async (): Promise<PropostaHistorico> => {
    const totalValor = Number(p.totalValor || 0)
    const itens = Array.isArray(p.itens) ? p.itens : []
    const assinatura = JSON.stringify(itens.map(i => ({ p: i.produtoId, q: i.quantidade, v: i.preco })))

    // 1) Tenta salvar validando no servidor (/api/propostas) quando autenticado
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      const botUrl = (import.meta as any).env?.VITE_BOT_URL
      if (token && botUrl) {
        const res = await fetch(`${botUrl}/api/propostas`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(p),
          signal: AbortSignal.timeout(15_000),
        })
        if (res.ok) {
          const json = await res.json()
          if (json?.success && json?.data) return propostaFromDb(json.data)
        }
      }
    } catch {
      // Fallback para validação + insert direto no Supabase
    }

    // 2) Fallback: valida se já existe proposta idêntica no topo deste card antes de inserir
    try {
      const { data: recentes } = await supabase
        .from('propostas')
        .select('*')
        .eq('cliente_id', p.clienteId)
        .order('criado_em', { ascending: false })
        .limit(3)
      const duplicada = (recentes || []).find((r: any) => {
        if (Number(r.total_valor || 0) !== totalValor) return false
        if ((r.frete || null) !== (p.frete || null)) return false
        if ((r.pagamento || null) !== (p.pagamento || null)) return false
        const rAssin = JSON.stringify((r.itens || []).map((i: any) => ({ p: i.produtoId, q: i.quantidade, v: i.preco })))
        return rAssin === assinatura
      })
      if (duplicada) return propostaFromDb(duplicada)
    } catch { /* segue para insert */ }

    const { data, error } = await supabase
      .from('propostas')
      .insert({
        numero: p.numero,
        cliente_id: p.clienteId,
        vendedor_nome: p.vendedorNome,
        itens,
        observacoes: p.observacoes,
        frete: p.frete || null,
        pagamento: p.pagamento || null,
        total_valor: totalValor,
        criado_em: p.criadoEm,
        tipo: p.tipo || null,
        desconto: p.desconto || 0,
        descarga: p.descarga || null,
        valor_descarga: p.valorDescarga ?? null,
        frete_valor_kg: p.freteValorKg ?? null,
      })
      .select()
      .single()
    if (error) throw error
    return propostaFromDb(data)
  })
  propostaSaveLocks.set(p.clienteId, run)
  try {
    return await run
  } finally {
    if (propostaSaveLocks.get(p.clienteId) === run) propostaSaveLocks.delete(p.clienteId)
  }
}

export async function fetchAllPropostas(): Promise<PropostaHistorico[]> {
  const { data, error } = await supabase
    .from('propostas')
    .select('*')
    .order('criado_em', { ascending: false })
    .limit(2000)
  if (error) throw error
  return (data || []).map(propostaFromDb)
}

export async function fetchPropostasByCliente(clienteId: number): Promise<PropostaHistorico[]> {
  const { data, error } = await supabase
    .from('propostas')
    .select('*')
    .eq('cliente_id', clienteId)
    .order('criado_em', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data || []).map(propostaFromDb)
}

function propostaFromDb(row: any): PropostaHistorico {
  return {
    id: row.id,
    numero: row.numero,
    clienteId: row.cliente_id,
    vendedorNome: row.vendedor_nome,
    itens: row.itens || [],
    observacoes: row.observacoes || '',
    frete: row.frete || undefined,
    pagamento: row.pagamento || undefined,
    tipo: row.tipo || undefined,
    totalValor: Number(row.total_valor) || 0,
    criadoEm: row.criado_em,
    desconto: Number(row.desconto) || 0,
    descarga: row.descarga || undefined,
    valorDescarga: row.valor_descarga != null ? Number(row.valor_descarga) : undefined,
    freteValorKg: row.frete_valor_kg != null ? Number(row.frete_valor_kg) : undefined,
  }
}

// Item C.11 (lote 30/11): edição de proposta na MESMA proposta (mesmo número, sem duplicar).
// Antes do update, a versão anterior é arquivada em propostas_versoes para a aba Anteriores.
export async function atualizarPropostaMesmoNumero(
  propostaId: number,
  dados: { itens: ItemPedido[]; observacoes: string; frete?: string; pagamento?: string; tipo?: string; totalValor: number; desconto?: number; descarga?: string; valorDescarga?: number; freteValorKg?: number },
  editadoPor: string
): Promise<void> {
  const { data: atual, error: eBusca } = await supabase.from('propostas').select('*').eq('id', propostaId).single()
  if (eBusca || !atual) throw new Error('Proposta não encontrada: ' + (eBusca?.message || propostaId))
  const { error: eVersao } = await supabase.from('propostas_versoes').insert({
    proposta_id: atual.id,
    numero: atual.numero,
    cliente_id: atual.cliente_id,
    vendedor_nome: atual.vendedor_nome,
    itens: atual.itens || [],
    observacoes: atual.observacoes || '',
    frete: atual.frete || null,
    pagamento: atual.pagamento || null,
    tipo: atual.tipo || null,
    total_valor: Number(atual.total_valor) || 0,
    versao_criada_em: atual.criado_em,
    editado_por: editadoPor,
  })
  if (eVersao) throw new Error('Falha ao arquivar versão anterior: ' + eVersao.message)
  const { error: eUpd } = await supabase.from('propostas').update({
    itens: dados.itens,
    observacoes: dados.observacoes,
    frete: dados.frete || null,
    pagamento: dados.pagamento || null,
    tipo: dados.tipo || null,
    total_valor: dados.totalValor,
    desconto: dados.desconto || 0,
    descarga: dados.descarga || null,
    valor_descarga: dados.valorDescarga ?? null,
    frete_valor_kg: dados.freteValorKg ?? null,
  }).eq('id', propostaId)
  if (eUpd) throw new Error('Falha ao salvar proposta: ' + eUpd.message)
}

export async function fetchPropostaVersoes(propostaId: number): Promise<PropostaVersao[]> {
  const { data, error } = await supabase
    .from('propostas_versoes')
    .select('*')
    .eq('proposta_id', propostaId)
    .order('arquivado_em', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data || []).map((r: any) => ({
    id: r.id,
    propostaId: r.proposta_id,
    numero: r.numero,
    clienteId: r.cliente_id,
    vendedorNome: r.vendedor_nome || undefined,
    itens: r.itens || [],
    observacoes: r.observacoes || '',
    frete: r.frete || undefined,
    pagamento: r.pagamento || undefined,
    tipo: r.tipo || undefined,
    totalValor: Number(r.total_valor) || 0,
    versaoCriadaEm: r.versao_criada_em || undefined,
    editadoPor: r.editado_por || undefined,
    arquivadoEm: r.arquivado_em,
  }))
}

// ============================================
// Chat Interno
// ============================================

function chatMensagemFromDb(row: any): ChatMensagem {
  return {
    id: row.id,
    senderId: row.sender_id,
    receiverId: row.receiver_id,
    content: row.content,
    readAt: row.read_at ?? null,
    createdAt: row.created_at,
  }
}

export async function fetchChatMensagens(myId: number, otherId: number, limit = 100): Promise<ChatMensagem[]> {
  const { data, error } = await supabase
    .from('chat_mensagens')
    .select('*')
    .or(`and(sender_id.eq.${myId},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${myId})`)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) throw error
  return (data || []).map(chatMensagemFromDb)
}

export async function insertChatMensagem(senderId: number, receiverId: number, content: string): Promise<ChatMensagem> {
  const { data, error } = await supabase
    .from('chat_mensagens')
    .insert({ sender_id: senderId, receiver_id: receiverId, content })
    .select()
    .single()
  if (error) throw error
  return chatMensagemFromDb(data)
}

export async function markChatMensagensRead(myId: number, otherId: number): Promise<void> {
  await supabase
    .from('chat_mensagens')
    .update({ read_at: new Date().toISOString() })
    .eq('receiver_id', myId)
    .eq('sender_id', otherId)
    .is('read_at', null)
}

export async function fetchUnreadCounts(myId: number): Promise<Record<number, number>> {
  const { data, error } = await supabase
    .from('chat_mensagens')
    .select('sender_id')
    .eq('receiver_id', myId)
    .is('read_at', null)
  if (error) return {}
  const counts: Record<number, number> = {}
  for (const row of data || []) {
    counts[row.sender_id] = (counts[row.sender_id] || 0) + 1
  }
  return counts
}

// ============================================
// REGRAS DE AUTOMAÇÃO DE TAREFAS
// ============================================

export interface RegraAutomacaoDB {
  id: number
  nome: string
  ativa: boolean
  gatilho: 'mudanca_etapa' | 'inatividade' | 'substatus' | 'data_especifica' | 'reconquista' | 'tarefa_concluida'
  condicoes: {
    etapaOrigem?: string
    etapaDestino?: string
    diasInatividade?: number
    subStatus?: string
    diasDesdeEvento?: number
    tipoTarefaConcluida?: 'ligacao' | 'email' | 'whatsapp' | 'reuniao' | 'visita' | 'follow-up' | 'outro' | 'qualquer'
    tarefaEspecifica?: string
    etapaCliente?: string
  }
  acao: {
    titulo: string
    descricao: string
    tipo: 'ligacao' | 'email' | 'whatsapp' | 'reuniao' | 'visita' | 'outro'
    prioridade: 'alta' | 'media' | 'baixa'
    diasPrazo: number
    horaPadrao?: string
  }
  created_at?: string
  updated_at?: string
}

export async function getRegrasAutomacao(): Promise<RegraAutomacaoDB[]> {
  const { data, error } = await supabase
    .from('regras_automacao')
    .select('*')
    .order('created_at', { ascending: false })
  
  if (error) {
    console.error('Erro ao buscar regras:', error)
    return []
  }
  
  return (data || []).map(row => ({
    id: row.id,
    nome: row.nome,
    ativa: row.ativa,
    gatilho: row.gatilho,
    condicoes: row.condicoes || {},
    acao: row.acao || {},
    created_at: row.created_at,
    updated_at: row.updated_at
  }))
}

export async function insertRegraAutomacao(regra: Omit<RegraAutomacaoDB, 'id' | 'created_at' | 'updated_at'>): Promise<RegraAutomacaoDB> {
  const { data, error } = await supabase
    .from('regras_automacao')
    .insert({
      nome: regra.nome,
      ativa: regra.ativa,
      gatilho: regra.gatilho,
      condicoes: regra.condicoes,
      acao: regra.acao
    })
    .select()
    .single()
  
  if (error) throw error
  if (!data) throw new Error('Erro ao criar regra')
  
  return {
    id: data.id,
    nome: data.nome,
    ativa: data.ativa,
    gatilho: data.gatilho,
    condicoes: data.condicoes || {},
    acao: data.acao || {},
    created_at: data.created_at,
    updated_at: data.updated_at
  }
}

export async function updateRegraAutomacao(id: number, regra: Partial<RegraAutomacaoDB>): Promise<void> {
  const updateData: any = {}
  if (regra.nome !== undefined) updateData.nome = regra.nome
  if (regra.ativa !== undefined) updateData.ativa = regra.ativa
  if (regra.gatilho !== undefined) updateData.gatilho = regra.gatilho
  if (regra.condicoes !== undefined) updateData.condicoes = regra.condicoes
  if (regra.acao !== undefined) updateData.acao = regra.acao
  
  const { error } = await supabase
    .from('regras_automacao')
    .update(updateData)
    .eq('id', id)
  
  if (error) throw error
}

export async function deleteRegraAutomacao(id: number): Promise<void> {
  const { error } = await supabase
    .from('regras_automacao')
    .delete()
    .eq('id', id)
  
  if (error) throw error
}

// ============================================
// AUTOMAÇÃO DE MENSAGENS (IA)
// ============================================

export interface MensagemAutomacaoDB {
  id: number
  nome: string
  ativa: boolean
  gatilho: 'mudanca_etapa' | 'substatus' | 'data_especifica' | 'inatividade'
  condicoes: {
    etapaDestino?: string
    subStatus?: string
    diasInatividade?: number
    diasAposEvento?: number
  }
  config: {
    canal: 'whatsapp' | 'email'
    usarIA: boolean
    promptIA?: string
    mensagemFixa?: string
    instrucoes?: string
  }
  created_at?: string
  updated_at?: string
}

export async function getMensagensAutomacao(): Promise<MensagemAutomacaoDB[]> {
  const { data, error } = await supabase
    .from('mensagens_automacao')
    .select('*')
    .order('created_at', { ascending: false })
  
  if (error) {
    console.error('Erro ao buscar mensagens:', error)
    return []
  }
  
  return (data || []).map(row => ({
    id: row.id,
    nome: row.nome,
    ativa: row.ativa,
    gatilho: row.gatilho,
    condicoes: row.condicoes || {},
    config: row.config || {},
    created_at: row.created_at,
    updated_at: row.updated_at
  }))
}

export async function insertMensagemAutomacao(mensagem: Omit<MensagemAutomacaoDB, 'id' | 'created_at' | 'updated_at'>): Promise<MensagemAutomacaoDB> {
  const { data, error } = await supabase
    .from('mensagens_automacao')
    .insert({
      nome: mensagem.nome,
      ativa: mensagem.ativa,
      gatilho: mensagem.gatilho,
      condicoes: mensagem.condicoes,
      config: mensagem.config
    })
    .select()
    .single()
  
  if (error) throw error
  if (!data) throw new Error('Erro ao criar mensagem automática')
  
  return {
    id: data.id,
    nome: data.nome,
    ativa: data.ativa,
    gatilho: data.gatilho,
    condicoes: data.condicoes || {},
    config: data.config || {},
    created_at: data.created_at,
    updated_at: data.updated_at
  }
}

export async function updateMensagemAutomacao(id: number, mensagem: Partial<MensagemAutomacaoDB>): Promise<void> {
  const updateData: any = {}
  if (mensagem.nome !== undefined) updateData.nome = mensagem.nome
  if (mensagem.ativa !== undefined) updateData.ativa = mensagem.ativa
  if (mensagem.gatilho !== undefined) updateData.gatilho = mensagem.gatilho
  if (mensagem.condicoes !== undefined) updateData.condicoes = mensagem.condicoes
  if (mensagem.config !== undefined) updateData.config = mensagem.config
  
  const { error } = await supabase
    .from('mensagens_automacao')
    .update(updateData)
    .eq('id', id)
  
  if (error) throw error
}

export async function deleteMensagemAutomacao(id: number): Promise<void> {
  const { error } = await supabase
    .from('mensagens_automacao')
    .delete()
    .eq('id', id)
  
  if (error) throw error
}

// ============================================
// FUNÇÃO PARA PROCESSAR REGRAS E CRIAR TAREFAS
// ============================================

function normalizarTituloTarefa(s?: string): string {
  return (s || '').trim().toUpperCase().replace(/\s+/g, ' ')
}

function tarefaPendenteEquivalenteExiste(
  tarefas: Tarefa[],
  clienteId: number | undefined,
  titulo: string,
): boolean {
  const titNorm = normalizarTituloTarefa(titulo)
  if (!titNorm) return false
  return tarefas.some(t =>
    t.status === 'pendente' &&
    normalizarTituloTarefa(t.titulo) === titNorm &&
    (clienteId === undefined || t.clienteId === clienteId || titNorm.includes('—') || titNorm.includes(' - '))
  )
}

async function existeTarefaPendenteNoBanco(clienteId: number | undefined, titulo: string): Promise<boolean> {
  try {
    let q = supabase.from('tarefas').select('id').eq('status', 'pendente').eq('titulo', titulo).limit(1)
    if (clienteId && !titulo.includes('—') && !titulo.includes(' - ')) q = q.eq('cliente_id', clienteId)
    const { data } = await q
    return Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}

export async function processarRegrasAutomacao(
  clienteId: number,
  toStage: string,
  fromStage: string,
  vendedorId: number,
  nomeCliente: string,
  tarefasExistentes?: Tarefa[]
): Promise<Tarefa[]> {
  const tarefasCriadas: Tarefa[] = []

  // Chave master (Parâmetros): motor de regras é geração autônoma.
  const parametros = await loadParametrosListas().catch(() => null)
  if (parametros?.geracaoAutomaticaTarefas !== true) return tarefasCriadas

  try {
    // Buscar regras ativas para esta etapa
    const { data: regras, error } = await supabase
      .from('regras_automacao')
      .select('*')
      .eq('ativa', true)
      .eq('gatilho', 'mudanca_etapa')
      .or(`condicoes->>etapaDestino.eq.${toStage},condicoes->>etapaDestino.is.null`)
    
    if (error || !regras || regras.length === 0) {
      return tarefasCriadas
    }
    
    const dataDaqui = (dias: number) => new Date(Date.now() + dias * 86400000).toISOString().split('T')[0]
    
    for (const regra of regras) {
      const condicoes = regra.condicoes || {}
      
      // Verificar se a regra se aplica
      if (condicoes.etapaDestino && condicoes.etapaDestino !== toStage) continue
      if (condicoes.etapaOrigem && condicoes.etapaOrigem !== fromStage) continue
      
      // Substituir {cliente} pelo nome real e nunca escrever "Amostra aprovada" quando não veio de amostra (Item 6)
      const titulo = (regra.acao?.titulo || '').replace(/\{cliente\}/g, nomeCliente)
      let descricao = (regra.acao?.descricao || '').replace(/\{cliente\}/g, nomeCliente)
      if (fromStage !== 'amostra') {
        descricao = descricao.replace(/^Amostra aprovada\.\s*/i, '')
      }
      
      const dataTarefa = dataDaqui(regra.acao?.diasPrazo || 7)
      const tipoTarefa = normalizarTipoTarefaNovoFluxo(regra.acao?.tipo, `${titulo} ${descricao}`)

      // Evitar duplicatas: mesma tarefa pendente já existe em memória ou no banco?
      if (
        (tarefasExistentes?.length && tarefaPendenteEquivalenteExiste(tarefasExistentes, clienteId, titulo)) ||
        (await existeTarefaPendenteNoBanco(clienteId, titulo))
      ) {
        console.log(`[Automação] Pulando tarefa duplicada: "${titulo}" para cliente ${clienteId}`)
        continue
      }

      // Criar a tarefa
      const novaTarefa = await insertTarefa({
        titulo,
        descricao,
        data: dataTarefa,
        hora: (regra.acao?.horaPadrao || '10:00').slice(0, 5),
        tipo: tipoTarefa,
        status: 'pendente',
        prioridade: regra.acao?.prioridade || 'media',
        clienteId,
        vendedorId,
        objetivo: inferirObjetivoTarefaAutomatica(titulo, descricao, regra.acao?.objetivo),
        origem: 'automatica',
        origemAutomacaoId: regra.id,
        criadoPor: 'Automação'
      })

      tarefasCriadas.push(novaTarefa)
    }
  } catch (err) {
    console.error('Erro ao processar regras de automação:', err)
  }
  
  return tarefasCriadas
}

function inferirObjetivoTarefaAutomatica(titulo: string, descricao = '', explicito?: string): Tarefa['objetivo'] {
  if (explicito && ['relacionamento', 'oferta_venda', 'cotacao', 'pos_venda', 'cobranca'].includes(explicito)) return explicito as Tarefa['objetivo']
  const txt = `${titulo} ${descricao}`.toLowerCase()
  if (/cobran|boleto|pagamento|inadimpl/.test(txt)) return 'cobranca'
  if (/cota[çc][ãa]o|cotar/.test(txt)) return 'cotacao'
  if (/satisfa[çc][ãa]o|p[óo]s-venda|pos-venda|entrega|feedback/.test(txt)) return 'pos_venda'
  if (/proposta|oferta|venda|pedido|amostra|apresentar/.test(txt)) return 'oferta_venda'
  return 'relacionamento'
}

// ============================================
// PROCESSAR REGRAS QUANDO TAREFA É CONCLUÍDA
// ============================================
export async function processarRegrasTarefaConcluida(
  tarefaConcluida: Tarefa,
  etapaCliente: string,
  nomeCliente: string,
  vendedorId: number,
  tarefasExistentes?: Tarefa[]
): Promise<Tarefa[]> {
  const tarefasCriadas: Tarefa[] = []

  // Chave master (Parâmetros): motor de regras é geração autônoma.
  // Não afeta o próximo passo preenchido pelo usuário, que é criado fora desta função.
  const parametros = await loadParametrosListas().catch(() => null)
  if (parametros?.geracaoAutomaticaTarefas !== true) return tarefasCriadas

  try {
    const { data: regras, error } = await supabase
      .from('regras_automacao')
      .select('*')
      .eq('ativa', true)
      .eq('gatilho', 'tarefa_concluida')

    if (error) {
      console.error('Erro ao buscar regras tarefa_concluida:', error)
      return tarefasCriadas
    }

    if (!regras || regras.length === 0) {
      console.log('Nenhuma regra ativa para gatilho tarefa_concluida')
      return tarefasCriadas
    }

    console.log(`[Automação] Tarefa concluída: ${tarefaConcluida.titulo} (tipo: ${tarefaConcluida.tipo}, etapa cliente: ${etapaCliente}). Verificando ${regras.length} regra(s)...`)

    const dataDaqui = (dias: number) => new Date(Date.now() + dias * 86400000).toISOString().split('T')[0]

    for (const regra of regras) {
      const condicoes = regra.condicoes || {}

      // Filtrar por tarefa específica
      if (condicoes.tarefaEspecifica) {
        if (tarefaConcluida.titulo !== condicoes.tarefaEspecifica) {
          console.log(`  -> Regra "${regra.nome}" não aplicável: tarefa "${tarefaConcluida.titulo}" !== "${condicoes.tarefaEspecifica}"`)
          continue
        }
      }

      // Filtrar por tipo de tarefa
      if (condicoes.tipoTarefaConcluida && condicoes.tipoTarefaConcluida !== 'qualquer') {
        if (condicoes.tipoTarefaConcluida !== tarefaConcluida.tipo) {
          console.log(`  -> Regra "${regra.nome}" não aplicável: tipo ${condicoes.tipoTarefaConcluida} !== ${tarefaConcluida.tipo}`)
          continue
        }
      }

      // Filtrar por etapa do cliente
      if (condicoes.etapaCliente && condicoes.etapaCliente !== etapaCliente) {
        console.log(`  -> Regra "${regra.nome}" não aplicável: etapaCliente ${condicoes.etapaCliente} !== ${etapaCliente}`)
        continue
      }

      console.log(`  -> Regra "${regra.nome}" APLICADA! Criando tarefa...`)

      const titulo = (regra.acao?.titulo || '').replace(/\{cliente\}/g, nomeCliente)
      const descricao = (regra.acao?.descricao || '').replace(/\{cliente\}/g, nomeCliente)
      const dataTarefa = dataDaqui(regra.acao?.diasPrazo || 7)
      const tipoTarefa = normalizarTipoTarefaNovoFluxo(regra.acao?.tipo, `${titulo} ${descricao}`)

      if (
        (tarefasExistentes?.length && tarefaPendenteEquivalenteExiste(tarefasExistentes, tarefaConcluida.clienteId, titulo)) ||
        (await existeTarefaPendenteNoBanco(tarefaConcluida.clienteId, titulo))
      ) {
        console.log(`[Automação] Pulando tarefa duplicada: "${titulo}" para cliente ${tarefaConcluida.clienteId}`)
        continue
      }

      const novaTarefa = await insertTarefa({
        titulo,
        descricao,
        data: dataTarefa,
        hora: (regra.acao?.horaPadrao || '09:00').slice(0, 5),
        tipo: tipoTarefa,
        status: 'pendente',
        prioridade: regra.acao?.prioridade || 'media',
        clienteId: tarefaConcluida.clienteId,
        vendedorId,
        objetivo: inferirObjetivoTarefaAutomatica(titulo, descricao, regra.acao?.objetivo),
        origem: 'automatica',
        origemAutomacaoId: regra.id,
        criadoPor: 'Automação'
      })

      tarefasCriadas.push(novaTarefa)
    }
  } catch (err) {
    console.error('Erro ao processar regras de tarefa concluída:', err)
  }

  return tarefasCriadas
}

// ============================================
// Contexto da IA
// ============================================

export interface IAContexto {
  id: string
  secao: string
  titulo: string
  tipo: 'texto' | 'pdf' | 'regra' | 'produto'
  conteudo: string
  urlArquivo?: string
  tamanhoArquivo?: number
  criadoPor?: string
  criadoEm: string
  atualizadoEm: string
  ativo: boolean
}

export function iaContextoFromDb(row: any): IAContexto {
  return {
    id: row.id,
    secao: row.secao,
    titulo: row.titulo,
    tipo: row.tipo,
    conteudo: row.conteudo,
    urlArquivo: row.url_arquivo,
    tamanhoArquivo: row.tamanho_arquivo,
    criadoPor: row.criado_por,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    ativo: row.ativo
  }
}

// Detecta "tabela ainda não migrada" no PostgREST
const isMissingTable = (e: any) =>
  e?.code === 'PGRST205' || /Could not find the table|does not exist/i.test(e?.message || '')
const store = () => import('./botApi')

export async function getIAContexto(secao?: string): Promise<IAContexto[]> {
  try {
    let query = supabase
      .from('ia_contexto')
      .select('*')
      .eq('ativo', true)
      .order('criado_em', { ascending: false })

    if (secao) {
      query = query.eq('secao', secao)
    }

    const { data, error } = await query

    if (error) throw error
    return data ? data.map(iaContextoFromDb) : []
  } catch (err) {
    if (isMissingTable(err)) {
      const rows = await (await store()).storeList('ia_contexto')
      return rows.filter(r => r.ativo !== false && (!secao || r.secao === secao)) as IAContexto[]
    }
    console.error('Erro ao buscar contexto da IA:', err)
    return []
  }
}

export async function createIAContexto(
  secao: string,
  titulo: string,
  tipo: 'texto' | 'pdf' | 'regra' | 'produto',
  conteudo: string,
  urlArquivo?: string,
  tamanhoArquivo?: number
): Promise<IAContexto | null> {
  try {
    const vendedor = await getLoggedVendedor()
    if (!vendedor) throw new Error('Vendedor autenticado não encontrado')

    const { data, error } = await supabase
      .from('ia_contexto')
      .insert({
        secao,
        titulo,
        tipo,
        conteudo,
        url_arquivo: urlArquivo,
        tamanho_arquivo: tamanhoArquivo,
        criado_por: vendedor.id
      })
      .select()
      .single()

    if (error) throw error
    return data ? iaContextoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      const vendedor = await getLoggedVendedor().catch(() => null)
      const created = await (await store()).storeInsert('ia_contexto', {
        secao, titulo, tipo, conteudo, urlArquivo, tamanhoArquivo,
        criadoPor: vendedor?.id, ativo: true, criadoEm: new Date().toISOString(),
      })
      return created as IAContexto | null
    }
    console.error('Erro ao criar contexto da IA:', err)
    return null
  }
}

export async function updateIAContexto(
  id: string,
  updates: Partial<{
    titulo: string
    conteudo: string
    urlArquivo: string
    tamanhoArquivo: number
    ativo: boolean
  }>
): Promise<IAContexto | null> {
  try {
    const updateData: any = {}
    if (updates.titulo !== undefined) updateData.titulo = updates.titulo
    if (updates.conteudo !== undefined) updateData.conteudo = updates.conteudo
    if (updates.urlArquivo !== undefined) updateData.url_arquivo = updates.urlArquivo
    if (updates.tamanhoArquivo !== undefined) updateData.tamanho_arquivo = updates.tamanhoArquivo
    if (updates.ativo !== undefined) updateData.ativo = updates.ativo

    const { data, error } = await supabase
      .from('ia_contexto')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data ? iaContextoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      return await (await store()).storeUpdate('ia_contexto', id, updates) as IAContexto | null
    }
    console.error('Erro ao atualizar contexto da IA:', err)
    return null
  }
}

export async function deleteIAContexto(id: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('ia_contexto')
      .delete()
      .eq('id', id)

    if (error) throw error
    return true
  } catch (err) {
    if (isMissingTable(err)) {
      return await (await store()).storeDelete('ia_contexto', id)
    }
    console.error('Erro ao deletar contexto da IA:', err)
    return false
  }
}

export async function uploadArquivoIAContexto(
  arquivo: File,
  secao: string,
  titulo: string
): Promise<{ url: string; tamanho: number } | null> {
  try {
    // Gerar nome único para o arquivo
    const timestamp = Date.now()
    const extensao = arquivo.name.split('.').pop()
    const nomeArquivo = `ia-contexto/${secao}/${timestamp}-${arquivo.name}`

    // Fazer upload para o Supabase Storage (fallback para bucket existente
    // caso o bucket 'documentos' ainda não tenha sido criado pela migration)
    let bucket = 'documentos'
    let { data, error } = await supabase.storage
      .from(bucket)
      .upload(nomeArquivo, arquivo, {
        cacheControl: '3600',
        upsert: false
      })
    if (error && /bucket.*not.*found/i.test(error.message || '')) {
      bucket = 'interacoes-anexos'
      const retry = await supabase.storage.from(bucket).upload(nomeArquivo, arquivo, { cacheControl: '3600', upsert: false })
      data = retry.data; error = retry.error
    }

    if (error) throw error

    // Obter URL pública
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path)

    return {
      url: publicUrl,
      tamanho: arquivo.size
    }
  } catch (err) {
    console.error('Erro ao fazer upload de arquivo:', err)
    return null
  }
}

// ============================================
// Automações
// ============================================

export interface Automacao {
  id: string
  nome: string
  descricao?: string
  tipo: 'mensagem' | 'tarefa' | 'etapa' | 'notificacao' | 'email' | 'whatsapp'
  status: 'ativa' | 'pausada' | 'rascunho'
  gatilhoTipo: 'tempo' | 'evento' | 'manual'
  gatilhoConfig: Record<string, any>
  acoes: Array<{
    tipo: string
    configuracao: Record<string, any>
    ordem: number
  }>
  criadoPor?: string
  criadoEm: string
  atualizadoEm: string
  execucoes: number
  ultimaExecucao?: string
  proximaExecucao?: string
  ativo: boolean
}

export interface AutomacaoExecucao {
  id: string
  automacaoId: string
  status: 'sucesso' | 'erro' | 'executando'
  inicio: string
  fim?: string
  resultado?: Record<string, any>
  erroMensagem?: string
  dadosEntrada?: Record<string, any>
  criadoEm: string
}

export function automacaoFromDb(row: any): Automacao {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao,
    tipo: row.tipo,
    status: row.status,
    gatilhoTipo: row.gatilho_tipo,
    gatilhoConfig: row.gatilho_config || {},
    acoes: row.acoes || [],
    criadoPor: row.criado_por,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    execucoes: row.execucoes || 0,
    ultimaExecucao: row.ultima_execucao,
    proximaExecucao: row.proxima_execucao,
    ativo: row.ativo
  }
}

export function automacaoExecucaoFromDb(row: any): AutomacaoExecucao {
  return {
    id: row.id,
    automacaoId: row.automacao_id,
    status: row.status,
    inicio: row.inicio,
    fim: row.fim,
    resultado: row.resultado,
    erroMensagem: row.erro_mensagem,
    dadosEntrada: row.dados_entrada,
    criadoEm: row.criado_em
  }
}

export async function getAutomacoes(): Promise<Automacao[]> {
  try {
    const { data, error } = await supabase
      .from('automacoes')
      .select('*')
      .eq('ativo', true)
      .order('criado_em', { ascending: false })

    if (error) throw error
    return data ? data.map(automacaoFromDb) : []
  } catch (err) {
    if (isMissingTable(err)) {
      const rows = await (await store()).storeList('automacoes')
      return rows.filter(r => r.ativo !== false) as Automacao[]
    }
    console.error('Erro ao buscar automações:', err)
    return []
  }
}

export async function getAutomacao(id: string): Promise<Automacao | null> {
  try {
    const { data, error } = await supabase
      .from('automacoes')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data ? automacaoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      const rows = await (await store()).storeList('automacoes')
      return (rows.find(r => String(r.id) === String(id)) || null) as Automacao | null
    }
    console.error('Erro ao buscar automação:', err)
    return null
  }
}

export async function createAutomacao(
  nome: string,
  descricao: string,
  tipo: Automacao['tipo'],
  gatilhoTipo: Automacao['gatilhoTipo'],
  gatilhoConfig: Record<string, any>,
  acoes: Array<{
    tipo: string
    configuracao: Record<string, any>
    ordem: number
  }>
): Promise<Automacao | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')

    const { data, error } = await supabase
      .from('automacoes')
      .insert({
        nome,
        descricao,
        tipo,
        status: 'ativa',
        ativo: true,
        gatilho_tipo: gatilhoTipo,
        gatilho_config: gatilhoConfig,
        acoes,
        criado_por: user.id
      })
      .select()
      .single()

    if (error) throw error
    return data ? automacaoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      const created = await (await store()).storeInsert('automacoes', {
        nome, descricao, tipo, status: 'ativa',
        gatilhoTipo, gatilhoConfig, acoes,
        ativo: true, execucoes: 0,
        criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
      })
      return created as Automacao | null
    }
    console.error('Erro ao criar automação:', err)
    return null
  }
}

export async function updateAutomacao(
  id: string,
  updates: Partial<{
    nome: string
    descricao: string
    tipo: Automacao['tipo']
    status: Automacao['status']
    gatilhoTipo: Automacao['gatilhoTipo']
    gatilhoConfig: Record<string, any>
    acoes: Array<{
      tipo: string
      configuracao: Record<string, any>
      ordem: number
    }>
    execucoes: number
    ultimaExecucao: string
    proximaExecucao: string
    ativo: boolean
  }>
): Promise<Automacao | null> {
  try {
    const updateData: any = {}
    if (updates.nome !== undefined) updateData.nome = updates.nome
    if (updates.descricao !== undefined) updateData.descricao = updates.descricao
    if (updates.tipo !== undefined) updateData.tipo = updates.tipo
    if (updates.status !== undefined) updateData.status = updates.status
    if (updates.gatilhoTipo !== undefined) updateData.gatilho_tipo = updates.gatilhoTipo
    if (updates.gatilhoConfig !== undefined) updateData.gatilho_config = updates.gatilhoConfig
    if (updates.acoes !== undefined) updateData.acoes = updates.acoes
    if (updates.execucoes !== undefined) updateData.execucoes = updates.execucoes
    if (updates.ultimaExecucao !== undefined) updateData.ultima_execucao = updates.ultimaExecucao
    if (updates.proximaExecucao !== undefined) updateData.proxima_execucao = updates.proximaExecucao
    if (updates.ativo !== undefined) updateData.ativo = updates.ativo

    const { data, error } = await supabase
      .from('automacoes')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data ? automacaoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      return await (await store()).storeUpdate('automacoes', id, { ...updates, atualizadoEm: new Date().toISOString() }) as Automacao | null
    }
    console.error('Erro ao atualizar automação:', err)
    return null
  }
}

export async function deleteAutomacao(id: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('automacoes')
      .delete()
      .eq('id', id)

    if (error) throw error
    return true
  } catch (err) {
    if (isMissingTable(err)) {
      return await (await store()).storeDelete('automacoes', id)
    }
    console.error('Erro ao deletar automação:', err)
    return false
  }
}

export async function getAutomacoesExecucoes(automacaoId?: string): Promise<AutomacaoExecucao[]> {
  try {
    let query = supabase
      .from('automacoes_execucoes')
      .select('*')
      .order('criado_em', { ascending: false })

    if (automacaoId) {
      query = query.eq('automacao_id', automacaoId)
    }

    const { data, error } = await query

    if (error) throw error
    return data ? data.map(automacaoExecucaoFromDb) : []
  } catch (err) {
    if (isMissingTable(err)) {
      const rows = await (await store()).storeList('automacoes_execucoes')
      return rows.filter(r => !automacaoId || String(r.automacaoId) === String(automacaoId)) as AutomacaoExecucao[]
    }
    console.error('Erro ao buscar execuções de automação:', err)
    return []
  }
}

export async function registrarExecucaoAutomacao(
  automacaoId: string,
  status: 'sucesso' | 'erro' | 'executando',
  dadosEntrada?: Record<string, any>,
  resultado?: Record<string, any>,
  erroMensagem?: string
): Promise<AutomacaoExecucao | null> {
  try {
    const { data, error } = await supabase
      .from('automacoes_execucoes')
      .insert({
        automacao_id: automacaoId,
        status,
        dados_entrada: dadosEntrada,
        resultado,
        erro_mensagem: erroMensagem
      })
      .select()
      .single()

    if (error) throw error
    return data ? automacaoExecucaoFromDb(data) : null
  } catch (err) {
    if (isMissingTable(err)) {
      const created = await (await store()).storeInsert('automacoes_execucoes', {
        automacaoId, status, dadosEntrada, resultado, erroMensagem,
        inicio: new Date().toISOString(), criadoEm: new Date().toISOString(),
      })
      return created as AutomacaoExecucao | null
    }
    console.error('Erro ao registrar execução de automação:', err)
    return null
  }
}

// ============================================
// SAÍDA DE CARTEIRA — decisões do gestor (Item 21)
// Tabela saida_carteira_decisoes: id, cliente_id bigint, decisao text,
// detalhe text, prazo date, registrado_por text, registrado_em timestamptz
// ============================================

export interface SaidaCarteiraDecisao {
  id: number
  clienteId: number
  decisao: string
  detalhe: string | null
  prazo: string | null
  registradoPor: string | null
  registradoEm: string
}

function saidaCarteiraDecisaoFromDb(row: any): SaidaCarteiraDecisao {
  return {
    id: Number(row.id),
    clienteId: Number(row.cliente_id),
    decisao: row.decisao || '',
    detalhe: row.detalhe ?? null,
    prazo: row.prazo ?? null,
    registradoPor: row.registrado_por ?? null,
    registradoEm: row.registrado_em || '',
  }
}

export async function fetchSaidaCarteiraDecisoes(): Promise<SaidaCarteiraDecisao[]> {
  const { data, error } = await supabase
    .from('saida_carteira_decisoes')
    .select('*')
    .order('registrado_em', { ascending: false })
    .limit(2000)
  if (error) throw error
  return (data || []).map(saidaCarteiraDecisaoFromDb)
}

export async function insertSaidaCarteiraDecisao(input: {
  clienteId: number
  decisao: string
  detalhe?: string | null
  prazo?: string | null
  registradoPor?: string | null
}): Promise<void> {
  const { error } = await supabase.from('saida_carteira_decisoes').insert({
    cliente_id: input.clienteId,
    decisao: input.decisao,
    detalhe: input.detalhe || null,
    prazo: input.prazo || null,
    registrado_por: input.registradoPor || null,
    registrado_em: new Date().toISOString(),
  })
  if (error) throw error
}

/** Item 2b (dez/2026): retira pedido da fila de aprovação sem cancelar —
 *  mantém o número, status vira 'retirado' e volta a ser editável. */
export async function retirarPedidoAprovacao(id: number): Promise<void> {
  const { authFetch, BOT_URL } = await import('./botApi')
  const res = await authFetch(`${BOT_URL}/api/pedidos/${id}/retirar-aprovacao`, { method: 'POST' })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json?.success) throw new Error(json?.error || 'Falha ao retirar pedido da aprovação')
}
