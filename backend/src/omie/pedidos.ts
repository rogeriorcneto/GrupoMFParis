import { omieCall, getOmieCredentials } from './client.js'
import { supabase } from '../supabase.js'
import { log } from '../logger.js'
import {
  calcularDataPrevisao,
  garantirVendedorOmie,
  resolverVendedorOmie,
  fetchVendedoresOmie,
  fetchCenariosFiscais,
  clearCache,
  getCenarioVendas,
  getCenarioAmostra,
  getDepartamentoComercial,
  getCategoriaVendasMercadoria,
  getContaBancoBrasil,
  getLocalEstoqueVilaParis,
  getEstadoEmpresa,
  fetchTabelasPreco,
  getCodigoTabelaPreco,
  resolverCodigoParcelaOmie,
} from './reference-data.js'

// ============================================
// Tipos do Pedido de Venda Omie
// ============================================

export interface OmiePedidoResponse {
  codigo_pedido: number
  codigo_pedido_integracao: string
  numero_pedido: string
  codigo_status?: string
  descricao_status?: string
}

// ============================================
// Garantir que cliente existe no Omie
// ============================================

async function garantirClienteOmie(clienteId: number): Promise<number> {
  const { data: cliente, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('id', clienteId)
    .single()

  if (error || !cliente) throw new Error(`Cliente ${clienteId} não encontrado no CRM`)

  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  // CNPJ ou CPF — o campo cnpj_cpf do Omie aceita ambos (11 ou 14 dígitos).
  const doc = String(cliente.cnpj || cliente.cpf || '').replace(/\D/g, '')

  // Sem documento (ex.: card de novo ciclo, que nasce sem CNPJ por causa da
  // unicidade): localizar pelo código Omie já vinculado no CRM.
  if (doc.length < 11) {
    const codigoVinculado = parseInt(String(cliente.omie_codigo || ''), 10)
    if (!Number.isInteger(codigoVinculado) || codigoVinculado <= 0) {
      throw new Error(`Cliente ${clienteId} (${cliente.razao_social}) não tem CNPJ nem CPF. Cadastre um documento primeiro.`)
    }
    let encontradoPorCodigo = false
    try {
      const busca = await omieCall<any>(
        '/geral/clientes/',
        'ListarClientes',
        [{ pagina: 1, registros_por_pagina: 5, clientesFiltro: { codigo_cliente_omie: codigoVinculado } }],
        { skipCache: true, credentials: creds }
      )
      encontradoPorCodigo = (busca?.clientes_cadastro || []).some((item: any) => Number(item?.codigo_cliente_omie) === codigoVinculado)
    } catch { /* cai no erro abaixo */ }
    if (encontradoPorCodigo) {
      log.info({ clienteId, codigoOmie: codigoVinculado }, '🔗 Cliente sem CNPJ/CPF localizado pelo código Omie vinculado')
      return codigoVinculado
    }
    throw new Error(`Cliente ${clienteId} (${cliente.razao_social}) não tem CNPJ/CPF e o código Omie ${codigoVinculado} não foi localizado no Omie. Cadastre um documento no cliente.`)
  }

  // Sempre consultar pelo documento: o código salvo no CRM pode estar desatualizado.
  let busca: any
  try {
    busca = await omieCall<any>(
      '/geral/clientes/',
      'ListarClientes',
      [{ pagina: 1, registros_por_pagina: 5, clientesFiltro: { cnpj_cpf: doc } }],
      { skipCache: true, credentials: creds }
    )
  } catch (err: any) {
    // Omie responde "Não existem registros para a página [N]!" como ERRO quando
    // a busca por documento não retorna nada — isso é resultado vazio (cliente
    // não cadastrado), não falha de comunicação. Segue para o cadastro automático.
    const msg = String(err?.message || '')
    if (!/n[aã]o existem registros/i.test(msg)) {
      throw new Error(`Não foi possível consultar o cliente pelo CNPJ/CPF ${doc} no Omie: ${msg || 'erro de comunicação'}`)
    }
  }

  const encontrado = busca?.clientes_cadastro?.find((item: any) => {
    const cnpjOmie = String(item?.cnpj_cpf || '').replace(/\D/g, '')
    return !cnpjOmie || cnpjOmie === doc
  })

  if (encontrado?.codigo_cliente_omie) {
    const codigoOmie = Number(encontrado.codigo_cliente_omie)
    if (!Number.isInteger(codigoOmie) || codigoOmie <= 0) {
      throw new Error(`Omie retornou código inválido para o cliente CNPJ/CPF ${doc}`)
    }
    if (String(cliente.omie_codigo || '') !== String(codigoOmie)) {
      await supabase.from('clientes').update({ omie_codigo: String(codigoOmie) }).eq('id', clienteId)
    }
    log.info({ clienteId, codigoOmie, doc }, '🔗 Cliente localizado por CNPJ/CPF no Omie — código sincronizado no CRM')
    return codigoOmie
  }

  // Não criar outro registro se já havia um vínculo no CRM, mas o Omie não o encontrou.
  if (cliente.omie_codigo) {
    throw new Error(`Cliente CNPJ/CPF ${doc} não foi encontrado no Omie, embora o CRM tenha o código ${cliente.omie_codigo}. Verifique o cadastro antes de enviar.`)
  }

  // 2. Criar via Upsert somente quando o documento realmente não existe no Omie.
  log.info({ clienteId, doc, razao: cliente.razao_social }, '🔄 Cliente não encontrado por CNPJ/CPF — criando no Omie...')

  // Email: Omie exige email. Se não tiver, gerar um baseado no documento.
  const emailFinal = (cliente.contato_email || '').trim() || `${doc}@semcontato.grupoparis.com.br`

  const omieData = {
    cnpj_cpf: doc,
    razao_social: cliente.razao_social || '',
    nome_fantasia: cliente.nome_fantasia || cliente.razao_social || '',
    contato: cliente.contato_nome || '',
    email: emailFinal,
    telefone1_numero: (cliente.contato_telefone || '').replace(/\D/g, '').slice(0, 15),
    telefone2_numero: (cliente.contato_celular || '').replace(/\D/g, '').slice(0, 15),
    endereco: cliente.endereco_rua || 'Não informado',
    endereco_numero: cliente.endereco_numero || 'S/N',
    complemento: cliente.endereco_complemento || '',
    bairro: cliente.endereco_bairro || 'Centro',
    cidade: cliente.endereco_cidade || 'São Paulo',
    estado: cliente.endereco_estado || 'SP',
    cep: (cliente.endereco_cep || '01001000').replace(/\D/g, ''),
    inscricao_estadual: cliente.inscricao_estadual || '',
    // Pessoa física (CPF) não é contribuinte de ICMS
    contribuinte: doc.length === 14 ? 'S' : 'N',
  }

  let response: any
  try {
    response = await omieCall<any>(
      '/geral/clientes/',
      'UpsertClienteCpfCnpj',
      [omieData],
      { skipCache: true, credentials: creds }
    )
  } catch (firstErr: any) {
    // Se falhou por cidade/endereço inválido, tentar com endereço mínimo seguro (São Paulo/SP)
    const errMsg = String(firstErr?.message || '').toLowerCase()
    const isAddressError = errMsg.includes('cidade') || errMsg.includes('bairro') || errMsg.includes('cep') || errMsg.includes('endereco') || errMsg.includes('endereço') || errMsg.includes('estado')
    if (!isAddressError) throw firstErr

    log.warn({ clienteId, doc, firstErr: firstErr.message }, '⚠️ UpsertClienteCpfCnpj falhou por endereço — retentando com endereço mínimo...')
    const omieDataMinimo = {
      ...omieData,
      endereco: 'Não informado',
      endereco_numero: 'S/N',
      complemento: '',
      bairro: 'Centro',
      cidade: 'São Paulo',
      estado: 'SP',
      cep: '01001000',
    }
    response = await omieCall<any>(
      '/geral/clientes/',
      'UpsertClienteCpfCnpj',
      [omieDataMinimo],
      { skipCache: true, credentials: creds }
    )
  }

  const codigoOmie = response.codigo_cliente_omie
  if (!codigoOmie) {
    throw new Error(`Omie não retornou codigo_cliente_omie para CNPJ/CPF ${doc}`)
  }

  // Salvar código Omie no CRM
  await supabase
    .from('clientes')
    .update({ omie_codigo: String(codigoOmie) })
    .eq('id', clienteId)

  log.info({ clienteId, codigoOmie }, '✅ Cliente criado/atualizado no Omie')
  return codigoOmie
}

// ============================================
// Garantir que produto existe no Omie
// ============================================

interface ProdutoOmieResult {
  codigoOmie: number
  codigoReferencia?: string
  descricao: string
  unidade: string
  ncm: string
  marca: string
  especieVolume: string
  cfopInterno: string
  cfopExterno: string
  pesoKg: number          // mantido para compatibilidade (alias do pesoBruto)
  pesoBruto: number
  pesoLiquido: number
  vendidoPorKg: boolean
  pesoEmbalagem: number   // tamanho da embalagem em kg, extraído do nome (ex.: "25KG" → 25)
  valorUnitario: number
}

function toNumberSafe(value: any): number {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const normalized = String(value).replace(',', '.').trim()
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Extrai o peso unitário (kg) do nome do produto.
 * Aceita kg e g (ex.: "Leite em Pó 25kg", "ACHOCOLATADO PREMIUM 400G").
 * Usa a última ocorrência, que na nomenclatura do catálogo é a embalagem.
 */
function pesoFromNomeProduto(nome: string): number {
  const normalized = String(nome || '').toLowerCase()
  const matches = [...normalized.matchAll(/(\d+(?:[\.,]\d+)?)\s*(kg|g)\b/g)]
  const match = matches[matches.length - 1]
  if (!match) return 0
  const valor = toNumberSafe(match[1])
  return match[2] === 'g' ? valor / 1000 : valor
}

function normalizarUf(value: any): string {
  const normalized = String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const estados: Record<string, string> = {
    'ACRE': 'AC', 'ALAGOAS': 'AL', 'AMAPA': 'AP', 'AMAZONAS': 'AM', 'BAHIA': 'BA',
    'CEARA': 'CE', 'DISTRITO FEDERAL': 'DF', 'ESPIRITO SANTO': 'ES', 'GOIAS': 'GO',
    'MARANHAO': 'MA', 'MATO GROSSO': 'MT', 'MATO GROSSO DO SUL': 'MS', 'MINAS GERAIS': 'MG',
    'PARA': 'PA', 'PARAIBA': 'PB', 'PARANA': 'PR', 'PERNAMBUCO': 'PE', 'PIAUI': 'PI',
    'RIO DE JANEIRO': 'RJ', 'RIO GRANDE DO NORTE': 'RN', 'RIO GRANDE DO SUL': 'RS',
    'RONDONIA': 'RO', 'RORAIMA': 'RR', 'SANTA CATARINA': 'SC', 'SAO PAULO': 'SP',
    'SERGIPE': 'SE', 'TOCANTINS': 'TO',
  }
  const uf = estados[normalized] || normalized
  if (!/^[A-Z]{2}$/.test(uf)) throw new Error(`UF inválida ou não informada: "${value || ''}"`)
  return uf
}

/** Arredonda para 3 casas (precisão de peso do Omie) evitando ruído de ponto flutuante. */
function arredondar3(n: number): number {
  return Math.round(n * 1000) / 1000
}

/**
 * Fator de embalagem padrão (tara) usado quando o cadastro do produto no Omie
 * não informa peso_bruto. +0,3% sobre o líquido — mesma razão usada no
 * cadastro Okey Lac (1.000 líq / 1.003 bruto por kg).
 */
const TARA_PADRAO_EMBALAGEM = 1.003

function calcularPesoTotal(quantidade: number, pesoKg: number, unidade: string): number {
  if (quantidade <= 0) throw new Error('Quantidade do item deve ser maior que zero')
  // Se temos peso unitário (do Omie, CRM ou nome do produto), multiplica pela quantidade.
  if (pesoKg > 0) return arredondar3(quantidade * pesoKg)
  const unidadeNormalizada = String(unidade || '').trim().toUpperCase()
  // Fallback: quando a unidade é KG e não temos peso unitário, a quantidade é o próprio peso.
  if (unidadeNormalizada === 'KG' || unidadeNormalizada === 'KGS') return arredondar3(quantidade)
  // Sem nenhum dado de peso: envia 0 e avisa — não bloqueia o pedido inteiro.
  log.warn({ unidade }, '⚠️ Peso unitário não informado — item enviado com peso 0. Complete o cadastro do produto no Omie.')
  return 0
}

function buildMetaProduto(produto: any, consultaOmie?: any) {
  const pesoNome = pesoFromNomeProduto(produto?.nome || '')
  const pesoOmieBruto = toNumberSafe(consultaOmie?.peso_bruto)
  const pesoOmieLiq = toNumberSafe(consultaOmie?.peso_liq)
  const unidade = produto?.unidade || consultaOmie?.unidade || 'UN'
  const vendidoPorKg = String(unidade).trim().toUpperCase() === 'KG'

  let pesoLiquido: number
  let pesoBruto: number
  let pesoBrutoEstimado = false
  if (vendidoPorKg) {
    // Produto vendido por KG: a quantidade do item já é o peso líquido em kg,
    // então o peso líquido unitário é sempre 1. O bruto é o fator de embalagem
    // (tara) derivado do cadastro Omie — funciona tanto para cadastro por kg
    // (1.000/1.003) quanto por embalagem (25.000/25.075).
    // O peso_kg do CRM e o peso do nome são o tamanho da embalagem (ex.: 25KG) —
    // nunca podem ser tratados como peso unitário da venda.
    pesoLiquido = 1
    if (pesoOmieLiq > 0 && pesoOmieBruto > pesoOmieLiq) {
      pesoBruto = arredondar3(pesoOmieBruto / pesoOmieLiq)
    } else if (pesoOmieBruto > 0 && pesoOmieLiq <= 0) {
      pesoBruto = pesoOmieBruto
    } else {
      // Cadastro Omie sem embalagem declarada (bruto ausente ou == líquido):
      // produto vendido em embalagem (sacaria/fardo) sempre tem tara — estima.
      pesoBruto = TARA_PADRAO_EMBALAGEM
      pesoBrutoEstimado = true
    }
  } else {
    // Vendido por unidade/fardo/caixa: cada unidade vendida é um volume de 1kg.
    // O cadastro Omie pode guardar o peso da embalagem (saco 5kg/25kg etc.) —
    // não pode ser usado como peso unitário da venda, senão o frete explode
    // (bug do pedido #13038: 50 volumes → 250kg em vez de 50kg).
    pesoLiquido = 1
    if (pesoOmieLiq > 0 && pesoOmieBruto > pesoOmieLiq) {
      pesoBruto = arredondar3(pesoOmieBruto / pesoOmieLiq)
    } else {
      pesoBruto = TARA_PADRAO_EMBALAGEM
      pesoBrutoEstimado = true
    }
  }
  // Saneamento: bruto nunca pode ser menor que líquido.
  if (pesoBruto > 0 && pesoLiquido > 0 && pesoBruto < pesoLiquido) {
    pesoBruto = pesoLiquido
  }
  if (pesoBrutoEstimado) {
    log.warn(
      { produto: produto?.nome, pesoLiquido, pesoBruto },
      '⚠️ Produto sem peso_bruto no cadastro Omie — tara da embalagem estimada (0,3%). Complete o cadastro no Omie para peso exato.'
    )
  }

  return {
    descricao: consultaOmie?.descricao || produto?.nome || '',
    unidade,
    ncm: consultaOmie?.ncm || produto?.ncm || '21069090',
    marca: consultaOmie?.marca || produto?.marca || '',
    especieVolume: produto?.especie_volume || 'FARDO',
    cfopInterno: produto?.cfop_interno || '5101',
    cfopExterno: produto?.cfop_externo || '6101',
    pesoBruto,
    pesoLiquido,
    pesoKg: pesoBruto,
    vendidoPorKg,
    pesoEmbalagem: vendidoPorKg ? pesoNome : 0,
    valorUnitario: toNumberSafe(consultaOmie?.valor_unitario) || toNumberSafe(produto?.preco) || 0,
  }
}

async function garantirProdutoOmie(produtoId: number): Promise<ProdutoOmieResult> {
  const { data: produto, error } = await supabase
    .from('produtos')
    .select('*')
    .eq('id', produtoId)
    .single()

  if (error || !produto) throw new Error(`Produto ${produtoId} não encontrado no CRM`)

  const meta = buildMetaProduto(produto)

  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  // Se já tem código Omie vinculado, validar e retornar
  if (produto.omie_codigo) {
    const codigoRef = String(produto.omie_codigo).trim()
    const codigoOmie = parseInt(codigoRef, 10)

    // 1) Tentar como código interno (codigo_produto)
    if (!Number.isNaN(codigoOmie)) {
      try {
        const consulta = await omieCall<any>(
          '/geral/produtos/',
          'ConsultarProduto',
          [{ codigo_produto: codigoOmie }],
          { skipCache: true, credentials: creds }
        )
        if (consulta?.codigo_produto) {
          const metaOmie = buildMetaProduto(produto, consulta)
          return { codigoOmie: Number(consulta.codigo_produto), ...metaOmie }
        }
      } catch {
        // fallback abaixo
      }
    }

    // 1.1) Tentar referência como código comercial da listagem Omie (campo "codigo")
    try {
      const consultaPorCodigo = await omieCall<any>(
        '/geral/produtos/',
        'ConsultarProduto',
        [{ codigo: codigoRef }],
        { skipCache: true, credentials: creds }
      )
      if (consultaPorCodigo?.codigo_produto) {
        const codigoInterno = Number(consultaPorCodigo.codigo_produto)
        if (String(produto.omie_codigo) !== String(codigoInterno)) {
          await supabase.from('produtos').update({ omie_codigo: String(codigoInterno) }).eq('id', produtoId)
          log.info(
            { produtoId, codigoOriginal: produto.omie_codigo, codigoInterno, nome: produto.nome },
            '🔄 Produto Omie resolvido via código comercial para código interno'
          )
        }
        const metaOmie = buildMetaProduto(produto, consultaPorCodigo)
        return { codigoOmie: codigoInterno, ...metaOmie }
      }
    } catch {
      // fallback abaixo
    }

    // 2) Fallback: omie_codigo pode ser o "Código" comercial exibido na UI do Omie
    //    Nesse caso, buscamos por descrição e/ou código comercial e resolvemos para codigo_produto interno.
    try {
      const buscaFallback = await omieCall<any>(
        '/geral/produtos/',
        'ListarProdutos',
        [{ pagina: 1, registros_por_pagina: 50, filtrar_apenas_descricao: produto.nome || '' }],
        { skipCache: true, credentials: creds }
      )

      const encontrados = buscaFallback?.produto_servico_cadastro || []
      const nomeProduto = String(produto.nome || '').toLowerCase().trim()

      const match = encontrados.find((p: any) => {
        const codigoInterno = String(p?.codigo_produto || '').trim()
        const codigoComercial = String(p?.codigo || '').trim()
        const codigoIntegracao = String(p?.codigo_produto_integracao || '').trim()
        const descricao = String(p?.descricao || '').toLowerCase().trim()

        return (
          codigoInterno === codigoRef ||
          codigoComercial === codigoRef ||
          codigoIntegracao === codigoRef ||
          (descricao.length > 0 && descricao === nomeProduto)
        )
      })

      if (match?.codigo_produto) {
        const codigoInterno = Number(match.codigo_produto)
        if (String(produto.omie_codigo) !== String(codigoInterno)) {
          await supabase.from('produtos').update({ omie_codigo: String(codigoInterno) }).eq('id', produtoId)
          log.info(
            { produtoId, codigoOriginal: produto.omie_codigo, codigoInterno, nome: produto.nome },
            '🔄 Produto Omie resolvido de código comercial para código interno'
          )
        }
        const metaOmie = buildMetaProduto(produto, match)
        return { codigoOmie: codigoInterno, ...metaOmie }
      }

      log.warn(
        { produtoId, codigoRef, nome: produto.nome },
        '⚠️ Produto não confirmado por consulta Omie; enviando pedido com código de referência da listagem'
      )
      return { codigoOmie: Number.isNaN(codigoOmie) ? 0 : codigoOmie, codigoReferencia: codigoRef, ...meta }
    } catch (err: any) {
      log.warn(
        { produtoId, codigoRef, nome: produto.nome, erro: err?.message },
        '⚠️ Falha na validação Omie; enviando pedido com código de referência da listagem'
      )
      return { codigoOmie: Number.isNaN(codigoOmie) ? 0 : codigoOmie, codigoReferencia: codigoRef, ...meta }
    }
  }

  const codigoIntegracao = `CRM-PROD-${produtoId}`
  const skuBusca = produto.sku || codigoIntegracao

  // 1. Buscar se produto já existe no Omie (por código/SKU ou descrição)
  try {
    const busca = await omieCall<any>(
      '/geral/produtos/',
      'ListarProdutos',
      [{ pagina: 1, registros_por_pagina: 20, filtrar_apenas_descricao: produto.nome || '' }],
      { skipCache: true, credentials: creds }
    )
    const encontrados = busca?.produto_servico_cadastro || []
    // Match por código SKU ou por descrição exata
    const match = encontrados.find((p: any) =>
      (p.codigo && p.codigo === skuBusca) ||
      (p.codigo_produto_integracao && p.codigo_produto_integracao === codigoIntegracao) ||
      (p.descricao && p.descricao.toLowerCase() === (produto.nome || '').toLowerCase())
    )
    if (match?.codigo_produto) {
      const codigoOmie = match.codigo_produto
      await supabase.from('produtos').update({ omie_codigo: String(codigoOmie) }).eq('id', produtoId)
      log.info({ produtoId, codigoOmie, nome: produto.nome }, '🔗 Produto já existia no Omie — vinculado ao CRM')
      // Reconstruir meta com os dados do cadastro Omie (peso_bruto/peso_liq por unidade)
      const metaOmie = buildMetaProduto(produto, match)
      return { codigoOmie, ...metaOmie }
    }
  } catch {
    log.info({ produtoId, nome: produto.nome }, '⚠️ Busca prévia de produto no Omie falhou, tentando criar...')
  }

  // 2. Produto não existe no Omie — ERRO! Não criar produtos automaticamente
  throw new Error(`Produto "${produto.nome}" (ID: ${produtoId}) não encontrado no Omie ERP. Cadastre o produto no Omie primeiro ou vincule o código manualmente.`)
}

// ============================================
// Helpers: Forma de pagamento → Omie parcelas
// ============================================

/**
 * Gera array de parcelas Omie com base na forma de pagamento do CRM.
 *
 * Formatos suportados:
 *  - "À vista"          → 1 parcela no vencimento base
 *  - "7 dias"           → 1 parcela, +7 dias
 *  - "28 dias"          → 1 parcela, +28 dias
 *  - "7/14"             → 2 parcelas iguais, +7 e +14 dias
 *  - "7/14/21"          → 3 parcelas iguais, +7, +14 e +21 dias
 *  - "14/28/42"         → 3 parcelas iguais, +14, +28 e +42 dias
 *  - qualquer "D1/D2/.." → N parcelas iguais nos dias informados
 */
function gerarParcelas(formaPagamento: string, totalPedido: number, dataPrevisaoStr: string): any[] {
  const fp = formaPagamento.trim()

  function parseDataOmie(d: string): Date {
    const parts = d.split('/')
    return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]))
  }
  function formatDataOmie(d: Date): string {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
  }
  function addDays(d: Date, days: number): Date {
    const r = new Date(d)
    r.setDate(r.getDate() + days)
    return r
  }
  function round2(n: number) { return Math.round(n * 100) / 100 }

  const baseDate = parseDataOmie(dataPrevisaoStr)
  const fpLower = fp.toLowerCase()

  // À vista → 1 parcela no vencimento base
  if (fpLower === 'à vista' || fpLower === 'a vista') {
    return [{ numero_parcela: 1, data_vencimento: dataPrevisaoStr, quantidade_dias: 0, percentual: 100, valor: round2(totalPedido) }]
  }

  // "N dias" (também "N dias <qualquer texto>") → 1 parcela com N dias de prazo
  const matchDias = fpLower.match(/(\d+)\s*dias?/)
  if (matchDias && !fp.includes('/')) {
    const dias = parseInt(matchDias[1], 10)
    return [{ numero_parcela: 1, data_vencimento: formatDataOmie(addDays(baseDate, dias)), quantidade_dias: dias, percentual: 100, valor: round2(totalPedido) }]
  }

  // "D1/D2/.../Dn" → N parcelas iguais, cada uma com o prazo em dias da data base
  // Ex: "7/14", "7/14/21", "14/28/42", "28/35/42/49/56"
  const partes = fp.split('/').map(p => p.trim()).filter(Boolean)
  const diasParcelas = partes.map(p => parseInt(p, 10)).filter(n => !isNaN(n) && n > 0)

  if (diasParcelas.length >= 2) {
    const n = diasParcelas.length
    const valorParcela = round2(totalPedido / n)
    // Ajuste de arredondamento na última parcela
    const somaAnterior = round2(valorParcela * (n - 1))
    const ultimaP = round2(totalPedido - somaAnterior)
    const pct = round2(100 / n)
    const pctSomaAnterior = round2(pct * (n - 1))
    const ultimoPct = round2(100 - pctSomaAnterior)

    return diasParcelas.map((dias, idx) => ({
      numero_parcela: idx + 1,
      data_vencimento: formatDataOmie(addDays(baseDate, dias)),
      quantidade_dias: dias,
      percentual: idx === n - 1 ? ultimoPct : pct,
      valor: idx === n - 1 ? ultimaP : valorParcela,
    }))
  }

  // Último caso: forma com um único número solto (ex.: "45") → 1 parcela
  const matchUnico = fpLower.match(/(\d+)/)
  if (matchUnico) {
    const dias = parseInt(matchUnico[1], 10)
    return [{ numero_parcela: 1, data_vencimento: formatDataOmie(addDays(baseDate, dias)), quantidade_dias: dias, percentual: 100, valor: round2(totalPedido) }]
  }

  // Fallback: à vista
  return [{ numero_parcela: 1, data_vencimento: dataPrevisaoStr, quantidade_dias: 0, percentual: 100, valor: round2(totalPedido) }]
}

// ============================================
// Criar pedido de venda no Omie
// ============================================

export async function criarPedidoOmie(
  pedidoId: number,
  tabelaPrecoOverride?: 'A' | 'B',
): Promise<OmiePedidoResponse> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas. Configure em Integrações → Omie ERP.')

  // Buscar pedido no CRM
  const { data: pedido, error: pedError } = await supabase
    .from('pedidos')
    .select('*')
    .eq('id', pedidoId)
    .single()

  if (pedError || !pedido) throw new Error(`Pedido ${pedidoId} não encontrado no CRM`)

  // Frete "Entregue em Visita" não vai ao Omie — fluxo só no CRM
  if ((pedido.tipo_frete || '').toUpperCase() === 'VISITA') {
    throw new Error(`Pedido ${pedidoId} tem frete "Entregue em Visita" e não deve ser enviado ao Omie.`)
  }

  // Pedido precisa estar confirmado (aprovado pelo gerente)
  if (pedido.status !== 'confirmado') {
    throw new Error(`Pedido ${pedidoId} não está aprovado. Status atual: "${pedido.status}". Somente pedidos confirmados podem ser enviados ao Omie.`)
  }

  // Já foi enviado ao Omie?
  if (pedido.omie_codigo) {
    throw new Error(`Pedido ${pedidoId} já foi enviado ao Omie (código: ${pedido.omie_codigo})`)
  }

  // Buscar itens do pedido
  const { data: itens, error: itensError } = await supabase
    .from('itens_pedido')
    .select('*')
    .eq('pedido_id', pedidoId)

  if (itensError || !itens || itens.length === 0) {
    throw new Error(`Pedido ${pedidoId} não tem itens`)
  }

  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
  const somaItensValidacao = round2(itens.reduce((s, i) => s + Number(i.preco || 0) * Number(i.quantidade || 0), 0))
  const totalPedidoValidacao = round2(Number(pedido.total_valor || 0))
  if (somaItensValidacao !== totalPedidoValidacao) {
    throw new Error(`Pedido ${pedidoId} tem total divergente: pedido R$ ${totalPedidoValidacao.toFixed(2)} × itens R$ ${somaItensValidacao.toFixed(2)}`)
  }

  // Buscar cliente para determinar estado (CFOP)
  const { data: cliente } = await supabase
    .from('clientes')
    .select('endereco_estado')
    .eq('id', pedido.cliente_id)
    .single()

  const estadoCliente = normalizarUf(cliente?.endereco_estado)
  // Se endereço de entrega diferente, usar o estado da entrega para CFOP.
  const estadoEntrega = pedido.endereco_diferente && pedido.endereco_entrega_estado
    ? normalizarUf(pedido.endereco_entrega_estado)
    : estadoCliente
  const estadoEmpresa = normalizarUf(await getEstadoEmpresa(creds))
  const isIntraEstado = estadoEntrega === estadoEmpresa

  // Tipo do pedido: somente venda ou bonificação podem ser enviados ao Omie.
  const tipoPedido = String(pedido.tipo || 'venda').trim().toLowerCase()
  if (tipoPedido !== 'venda' && tipoPedido !== 'bonificacao') {
    throw new Error(`Tipo de pedido inválido para envio ao Omie: "${pedido.tipo || ''}"`)
  }

  log.info({ pedidoId, clienteId: pedido.cliente_id, qtdItens: itens.length, tipoPedido, estadoEntrega, estadoEmpresa, isIntraEstado }, '📦 Preparando pedido para Omie...')

  // 1. Garantir cliente no Omie
  const codigoClienteOmie = await garantirClienteOmie(pedido.cliente_id)

  // Forçar atualização única dos cenários fiscais (caso recém-criados no Omie),
  // evitando 2 chamadas concorrentes que disparam o anti-redundância do Omie.
  clearCache('cenarios')
  await fetchCenariosFiscais(creds, true)

  // Tabela de preço (A/B) — selecionada na aprovação; define QUAL cadastro de
  // vendedor o pedido usa no Omie (cada vendedor tem "Nome - A" / "Nome - B").
  const tabelaPreco = tabelaPrecoOverride || pedido.tabela_preco

  // 2. Buscar dados de referência do Omie em paralelo
  const [
    codigoVendedorOmie,
    cenarioVendas,
    cenarioAmostra,
    deptoComercial,
    categoriaVendas,
    contaBB,
    localEstoque,
  ] = await Promise.all([
    pedido.vendedor_id ? resolverVendedorOmie(pedido.vendedor_id, creds, tabelaPreco) : Promise.resolve(0),
    getCenarioVendas(creds),
    getCenarioAmostra(creds),
    getDepartamentoComercial(creds),
    getCategoriaVendasMercadoria(creds),
    getContaBancoBrasil(creds),
    getLocalEstoqueVilaParis(creds),
  ])

  // Cenário fiscal: vendas ou amostra/bonificação (automático pelo tipo)
  const cenarioFiscal = tipoPedido === 'bonificacao' ? cenarioAmostra : cenarioVendas
  if (tipoPedido === 'bonificacao' && !cenarioFiscal) {
    throw new Error('Cenário fiscal "Bonificação" não encontrado no Omie. Verifique se o cenário está cadastrado em Configurações → Cenários Fiscais no Omie ERP.')
  }

  // 3. Garantir produtos no Omie e montar itens
  const det: any[] = []
  let totalVolumes = 0
  let pesoTotalBruto = 0
  let pesoTotalLiquido = 0
  let especieVolume = 'FARDO'
  let marcaVolumes = ''

  for (let i = 0; i < itens.length; i++) {
    const item = itens[i]
    const prodOmie = await garantirProdutoOmie(item.produto_id)
    const quantidade = toNumberSafe(item.quantidade)

    // Volumes = embalagens físicas, não a quantidade de venda.
    // KG: quantidade em kg ÷ tamanho da embalagem (ex.: 200kg de saco 25kg = 8 volumes).
    // Unidade: cada unidade é um volume.
    const volumesItem = prodOmie.vendidoPorKg
      ? Math.max(1, Math.ceil(quantidade / (prodOmie.pesoEmbalagem > 0 ? prodOmie.pesoEmbalagem : quantidade)))
      : Math.max(1, Math.ceil(quantidade))
    totalVolumes += volumesItem
    if (prodOmie.especieVolume) especieVolume = prodOmie.especieVolume
    if (prodOmie.marca) marcaVolumes = prodOmie.marca

    const cfop = tipoPedido === 'bonificacao'
      ? (isIntraEstado ? '5910' : '6910')
      : (isIntraEstado ? '5101' : '6101')
    const pesoBrutoItem = calcularPesoTotal(quantidade, prodOmie.pesoBruto, prodOmie.unidade)
    const pesoLiquidoItem = calcularPesoTotal(quantidade, prodOmie.pesoLiquido, prodOmie.unidade)
    pesoTotalBruto += pesoBrutoItem
    pesoTotalLiquido += pesoLiquidoItem

    const detItem: any = {
      ide: {
        codigo_item_integracao: `CRM-${pedidoId}-${i}`,
      },
      produto: {
        codigo_produto: prodOmie.codigoOmie,
        codigo: prodOmie.codigoReferencia,
        codigo_produto_integracao: `CRM-PROD-${item.produto_id}`,
        descricao: prodOmie.descricao,
        unidade: prodOmie.unidade,
        ncm: prodOmie.ncm,
        cfop: cfop,
        quantidade: quantidade,
        // Omie exige valor_unitario > 0. Em bonificação (preço 0) usa-se o valor
        // fiscal do produto (cadastro Omie/CRM); fallback mínimo 0.01.
        valor_unitario: toNumberSafe(item.preco) > 0
          ? toNumberSafe(item.preco)
          : (prodOmie.valorUnitario > 0 ? prodOmie.valorUnitario : 0.01),
        tipo_desconto: 'V',
        valor_desconto: 0,
      },
      inf_adic: {
        peso_bruto: pesoBrutoItem,
        peso_liquido: pesoLiquidoItem,
      },
    }

    // Cenário fiscal: aplicado apenas no cabeçalho (codigo_cenario_impostos).
    // Omie rejeita codigo_cenario_impostos_item no 'ide' do item.

    // Local de estoque (se tiver)
    if (localEstoque) {
      detItem.produto.codigo_local_estoque = localEstoque
    }

    det.push(detItem)
  }

  // 4. Data de previsão: 6 dias úteis
  const dataPrevisao = calcularDataPrevisao(6)

  // 5. Forma de pagamento → parcelas Omie
  // Bonificação é grátis (valor 0): força "À vista" pois Omie rejeita parcela com valor 0.
  const formaPagamento = tipoPedido === 'bonificacao'
    ? 'À vista'
    : (pedido.forma_pagamento || 'À vista').trim()
  const fpNormalizada = formaPagamento
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
  const ehAVista = fpNormalizada === 'a vista' || fpNormalizada === 'avista'

  // Parte 3: preencher codigo_parcela no cabeçalho com o código oficial da condição
  // cadastrada no Omie (ex.: "14/21/28" -> "S21", "21/28/35" -> "S03", "À vista" -> "000").
  // Se o prazo não existir no Omie, resolverCodigoParcelaOmie bloqueia com aviso claro.
  const codigoParcela = await resolverCodigoParcelaOmie(formaPagamento, creds)

  // 5. Cabeçalho do pedido
  const ehBonificacaoComercial = tipoPedido === 'bonificacao' && String(pedido.numero || '').toUpperCase().startsWith('BON-')
  const prefixoIntegracao = tipoPedido === 'bonificacao'
    ? (ehBonificacaoComercial ? 'BON' : 'AMT')
    : 'PED'
  const cabecalho: any = {
    // Sufixo '-N2': banco novo reiniciou IDs, Omie ainda tem CRM-PED-{id} antigos
    codigo_pedido_integracao: `CRM-${prefixoIntegracao}-${pedidoId}-N2`,
    codigo_cliente: codigoClienteOmie,
    data_previsao: dataPrevisao,
    etapa: '10',
    codigo_parcela: codigoParcela,
    quantidade_itens: itens.length,
  }

  // Cenário fiscal no cabeçalho
  if (cenarioFiscal) {
    cabecalho.codigo_cenario_impostos = cenarioFiscal
  }

  // Vendedor: vai em informacoes_adicionais como 'codVend' (não no cabecalho)

  // 6. Frete
  // modalidade: 0 = CIF (remetente/entrega), 1 = FOB (destinatário/retirada), 9 = sem frete
  const tipoFrete = (pedido.tipo_frete || '').toUpperCase()
  let modalidadeFrete = '9'
  if (tipoFrete === 'CIF') modalidadeFrete = '0'
  else if (tipoFrete === 'FOB') modalidadeFrete = '1'

  const frete: any = {
    modalidade: modalidadeFrete,
    quantidade_volumes: totalVolumes,
    especie_volumes: especieVolume,
    marca_volumes: marcaVolumes,
    // Aba "Frete e Outras Despesas" do pedido: peso total da carga.
    peso_bruto: arredondar3(pesoTotalBruto),
    peso_liquido: arredondar3(pesoTotalLiquido),
  }

  // 7. Departamentos: COMERCIAL (Omie WSDL: cCodDepto, nPerc, nValor, nValorFixo)
  // Omie rejeita nValor=0, então só distribui por departamento quando há valor (vendas).
  const departamentos: any[] = []
  const valorDepartamento = Number(pedido.total_valor) || 0
  if (deptoComercial && valorDepartamento > 0) {
    departamentos.push({ cCodDepto: deptoComercial, nPerc: 100, nValor: valorDepartamento, nValorFixo: 'N' })
  }

  // 8. Informações adicionais
  const infAdic: any = {
    codigo_categoria: categoriaVendas || '1.01.03',
    consumidor_final: 'S',
    enviar_email: 'N',
  }
  if (contaBB) infAdic.codigo_conta_corrente = contaBB
  if (codigoVendedorOmie) infAdic.codVend = codigoVendedorOmie

  // Tabela de preço (A/B) — já resolvida acima para escolher o cadastro de
  // vendedor. Se o Omie tem tabelas cadastradas no módulo, envia também o
  // código da tabela; se a escolhida não existe, erro (comissão sairia errada).
  if (tabelaPreco) {
    const tabelas = await fetchTabelasPreco(creds)
    if (tabelas.length > 0) {
      const codTabela = await getCodigoTabelaPreco(String(tabelaPreco), creds)
      if (!codTabela) {
        throw new Error(`Tabela de preço "${tabelaPreco}" não encontrada no Omie (disponíveis: ${tabelas.map(t => t.cNome).join(', ')})`)
      }
      infAdic.codigo_tabela_preco = codTabela
    }
  }

  // Endereço de entrega diferente
  if (pedido.endereco_diferente) {
    infAdic.cep_entrega = (pedido.endereco_entrega_cep || '').replace(/\D/g, '')
    infAdic.endereco_entrega = pedido.endereco_entrega_rua || ''
    infAdic.numero_entrega = pedido.endereco_entrega_numero || ''
    infAdic.bairro_entrega = pedido.endereco_entrega_bairro || ''
    infAdic.estado_entrega = pedido.endereco_entrega_estado || ''
    infAdic.cidade_entrega = pedido.endereco_entrega_cidade || ''
  }

  // 9. Montar pedido Omie completo
  const omiePedido: any = {
    cabecalho,
    det,
    frete,
    informacoes_adicionais: infAdic,
  }

  // Departamentos (se encontrado)
  if (departamentos.length > 0) {
    omiePedido.departamentos = departamentos
  }

  // Parcelas baseadas na forma de pagamento.
  // O total das parcelas deve bater com o total que o Omie calcula (soma dos itens),
  // senão ele recalcula/redistribui e os valores divergem do CRM.
  const somaItens = itens.reduce((sum: number, item: any) => sum + (toNumberSafe(item.preco) * toNumberSafe(item.quantidade)), 0)
  const totalPedido = somaItens > 0 ? somaItens : (Number(pedido.total_valor) || 0)

  // À vista (codigo '000'): o Omie resolve sozinho, sem lista_parcelas.
  // A prazo: '999' + qtde_parcelas + lista_parcelas com datas/valores exatos do CRM.
  if (ehAVista) {
    log.info({ pedidoId, formaPagamento, codigoParcela }, '✅ À vista — sem lista_parcelas')
  } else {
    // Prazos do CRM ("7/14", "28 dias"...) contam a partir da data da venda/emissão,
    // não da previsão de entrega — senão cada vencimento ficaria ~6 dias úteis atrasado.
    const hoje = new Date()
    const dataBaseParcelas = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`
    const parcelas = gerarParcelas(formaPagamento, totalPedido, dataBaseParcelas)
    cabecalho.qtde_parcelas = parcelas.length
    omiePedido.lista_parcelas = { parcela: parcelas }
    log.info({ pedidoId, formaPagamento, codigoParcela, numParcelas: parcelas.length, primeiraParcela: parcelas[0] }, '📅 Parcelas com datas explícitas enviadas para Omie')
  }

  // Observações do CRM
  if (pedido.observacoes) {
    omiePedido.observacoes = { obs_venda: pedido.observacoes }
  }

  // Parâmetros padrão salvos pelo gerente no painel (template) — aplica
  // sobre cabeçalho/frete/info adicionais; a obs padrão nunca apaga a
  // observação específica da venda.
  try {
    const { aplicarParametrosPadrao } = await import('./parametros-padrao.js')
    await aplicarParametrosPadrao(omiePedido, { incluirObservacoes: false })
  } catch (err: any) {
    log.warn({ pedidoId, err: err?.message }, '⚠️ Falha ao aplicar parâmetros padrão — seguindo sem template')
  }

  log.info({ pedidoId, tipoPedido, cenarioFiscal, modalidadeFrete, codigoVendedorOmie, dataPrevisao }, '📤 Enviando pedido para Omie...')

  // 10. Enviar ao Omie
  const response = await omieCall<OmiePedidoResponse>(
    '/produtos/pedido/',
    'IncluirPedido',
    [omiePedido],
    { skipCache: true, credentials: creds }
  )

  log.info({ pedidoId, omieResponse: response }, '✅ Pedido criado no Omie')

  // 11. Salvar código Omie no pedido do CRM
  // Fallback: se numero_pedido não veio, usa codigo_pedido formatado
  const omieNumero = response.numero_pedido 
    ? String(response.numero_pedido)
    : response.codigo_pedido 
      ? String(response.codigo_pedido)
      : ''
  
  await supabase
    .from('pedidos')
    .update({
      omie_codigo: String(response.codigo_pedido || ''),
      omie_numero: omieNumero,
      // Pedido novo no Omie nasce na etapa 10 (Análise Financeiro) — o sync
      // de logística corrige depois conforme avança no kanban.
      omie_status: (response as any).etapa || 'analise_financeiro',
    })
    .eq('id', pedidoId)

  // Fase 1: grava a data real de envio ao Omie. Update separado para não impedir
  // a gravação do omie_codigo enquanto a migração da coluna ainda não foi aplicada.
  await supabase
    .from('pedidos')
    .update({ data_envio_omie: new Date().toISOString() })
    .eq('id', pedidoId)

  return response
}

// ============================================
// Consultar status do pedido no Omie
// ============================================

export async function consultarPedidoOmie(pedidoId: number): Promise<any> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('omie_codigo')
    .eq('id', pedidoId)
    .single()

  if (!pedido?.omie_codigo) {
    throw new Error(`Pedido ${pedidoId} não tem código Omie`)
  }

  return omieCall<any>(
    '/produtos/pedido/',
    'StatusPedido',
    [{ codigo_pedido: parseInt(pedido.omie_codigo, 10) }],
    { credentials: creds }
  )
}

// ============================================
// Painel de parâmetros do pedido no Omie
// (consultar estrutura completa + alterar)
// ============================================

/** Retorna a estrutura completa do pedido no Omie (cabecalho, det, frete,
 *  informacoes_adicionais, lista_parcelas, departamentos, observacoes…). */
export async function obterEstruturaPedidoOmie(pedidoId: number): Promise<any> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('omie_codigo')
    .eq('id', pedidoId)
    .single()

  if (!pedido?.omie_codigo) {
    throw new Error(`Pedido ${pedidoId} não tem código Omie`)
  }

  // skipCache: o editor de parâmetros precisa sempre do estado real do pedido —
  // uma resposta cacheada de 60s mostraria valores pré-alteração (falso "não salvou").
  const result = await omieCall<any>(
    '/produtos/pedido/',
    'ConsultarPedido',
    [{ codigo_pedido: parseInt(pedido.omie_codigo, 10) }],
    { skipCache: true, credentials: creds }
  )

  // A resposta vem embrulhada em pedido_venda_produto — o pedido
  // real (cabecalho/det/frete…) fica um nível abaixo.
  return result?.pedido_venda_produto || result
}

/** Regrava o pedido inteiro no Omie via AlterarPedidoVenda.
 *  ATENÇÃO: o Omie substitui o pedido completo — a estrutura enviada
 *  deve conter todas as seções (a edição deve partir do ConsultarPedido). */
export async function alterarPedidoOmie(pedidoId: number, estrutura: any): Promise<any> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  const { data: pedido } = await supabase
    .from('pedidos')
    .select('omie_codigo, numero')
    .eq('id', pedidoId)
    .single()

  if (!pedido?.omie_codigo) {
    throw new Error(`Pedido ${pedidoId} não tem código Omie`)
  }

  const omieCodigo = parseInt(pedido.omie_codigo, 10)
  const body: any = { ...(estrutura?.pedido_venda_produto || estrutura || {}) }

  // Seções somente-leitura/calculadas do ConsultarPedido não voltam pro Omie
  delete body.infoCadastro
  delete body.total_pedido

  // ConsultarPedido pode devolver a seção de frete como "transporte";
  // o payload de escrita usa "frete". Normaliza pra não perder a seção.
  if (body.transporte && !body.frete) {
    body.frete = body.transporte
    delete body.transporte
  }

  body.cabecalho = {
    ...(estrutura?.cabecalho || {}),
    codigo_pedido: omieCodigo,
    codigo_pedido_integracao: estrutura?.cabecalho?.codigo_pedido_integracao || `CRM-PED-${pedidoId}-N2`,
  }
  // Campos de cabeçalho que o Omie recusa na alteração
  delete body.cabecalho.numero_pedido

  log.info({ pedidoId, omieCodigo }, '✏️ Alterando parâmetros do pedido no Omie (AlterarPedidoVenda)...')

  return omieCall<any>(
    '/produtos/pedido/',
    'AlterarPedidoVenda',
    [body],
    { skipCache: true, credentials: creds }
  )
}

// ============================================
// Consultar entrega / etapas de um pedido
// ============================================

export interface EntregaOmieResult {
  etapa: string
  dataPrevisao: string
  codigoRastreio: string
  nf: string
  dataFaturamento: string
  statusDescricao: string
}

export async function consultarEntregaOmie(pedidoId: number): Promise<EntregaOmieResult> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  // Tentar resolver pelo CRM primeiro (pedidoId = id interno)
  let codigoPedido = 0
  const { data: pedido } = await supabase
    .from('pedidos')
    .select('omie_codigo')
    .eq('id', pedidoId)
    .maybeSingle()

  if (pedido?.omie_codigo) {
    // Encontrou no CRM — usar o omie_codigo armazenado
    codigoPedido = parseInt(pedido.omie_codigo, 10)
  } else {
    // Não encontrou no CRM (pedido veio direto do Omie) — tratar pedidoId como codigo_pedido Omie
    codigoPedido = pedidoId
  }

  if (!codigoPedido) {
    throw new Error(`Pedido ${pedidoId} não tem código Omie`)
  }

  // Consultar pedido completo para extrair dados logísticos
  const raw = await omieCall<any>(
    '/produtos/pedido/',
    'ConsultarPedido',
    [{ codigo_pedido: codigoPedido }],
    { credentials: creds }
  )

  // Resposta vem embrulhada em pedido_venda_produto — sem unwrap todos
  // os campos extraídos abaixo vinham vazios (bug silencioso).
  const result = raw?.pedido_venda_produto || raw

  log.info({ codigoPedido, result }, 'Omie ConsultarPedido resposta')

  const cab = result?.cabecalho || {}
  const infoCad = result?.infoCadastro || {}
  const transporte = result?.transporte || result?.frete || {}

  // Log all available fields for debugging
  log.info({ cab, infoCad, transporte }, 'Omie pedido detalhes extraídos')

  // Try multiple possible field names that Omie might return
  const etapa = cab.etapa || infoCad.cEtapa || cab.codigo_etapa || ''
  const dataPrevisao = cab.data_previsao || cab.data_entrega || transporte.data_previsao_entrega || ''
  const codigoRastreio = transporte.codigo_rastreio || transporte.codigo_rastreamento || transporte.numero_rastreamento || ''
  const nf = infoCad.nNumeroNF ? String(infoCad.nNumeroNF) : (cab.numero_nf || infoCad.numero_nf || '')
  const dataFaturamento = infoCad.dDataFaturamento || infoCad.dDtFat || cab.data_faturamento || ''
  const statusDescricao = cab.descricao_etapa || infoCad.cDescEtapa || cab.etapa_descricao || ''

  return {
    etapa,
    dataPrevisao,
    codigoRastreio,
    nf,
    dataFaturamento,
    statusDescricao,
  }
}

// ============================================
// Listar pedidos enviados ao Omie com status
// ============================================

export interface PedidoAcompanhamento {
  pedidoId: number
  numero: string
  clienteNome: string
  clienteId: number        // CRM id (resolvido via omie_codigo ou CNPJ)
  clienteOmieId: number    // codigo_cliente do Omie
  cnpjCliente: string
  vendedorNome: string
  valor: number
  dataCriacao: string
  statusCrm: string
  statusOmie: string
  etapaOmie: string
  nf: string
  codigoRastreio: string
  dataFaturamento: string
  omieCodigo: string
  tipo?: 'venda' | 'bonificacao'
}

// Helper: converter data dd/mm/aaaa para yyyy-mm-dd (ISO)
function parseOmieDate(d: string): string {
  if (!d) return ''
  const parts = d.split('/')
  if (parts.length === 3 && parts[0].length <= 2) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
  return d
}

// Mapear etapa Omie (código numérico ou texto) para status padronizado
// Códigos confirmados via debug logs: 00=cancelado, 10=enviado, 20=em_producao, 60=faturado, 70=expedido, 80=entregue
function mapEtapaToStatus(etapa: string): string {
  const e = String(etapa).trim()
  // Códigos numéricos do Omie (confirmados em produção)
  if (e === '00') return 'cancelado'     // Cancelado / Orçamento cancelado
  if (e === '10') return 'enviado'       // Pedido enviado / Em aberto
  if (e === '20') return 'em_producao'   // Em separação / Produção
  if (e === '30') return 'em_producao'   // Aguardando faturamento
  if (e === '40') return 'faturado'      // Em faturamento
  if (e === '50') return 'faturado'      // Faturamento parcial
  if (e === '60') return 'faturado'      // Faturado (NF emitida)
  if (e === '70') return 'expedido'      // Expedido / Em trânsito
  if (e === '80') return 'entregue'      // Entregue / Encerrado
  if (e === '90' || e === '99') return 'cancelado'
  // Texto descritivo (fallback)
  const lower = e.toLowerCase()
  if (lower.includes('faturad') || lower.includes('faturar') || lower.includes('nf')) return 'faturado'
  if (lower.includes('separ') || lower.includes('produ')) return 'em_producao'
  if (lower.includes('exped') || lower.includes('trânsito') || lower.includes('transit')) return 'expedido'
  if (lower.includes('entreg') || lower.includes('finaliz') || lower.includes('conclu') || lower.includes('encerr')) return 'entregue'
  if (lower.includes('cancel')) return 'cancelado'
  return 'enviado'
}

// Extrair dados de um pedido bruto do Omie para formato padronizado
function mapPedidoOmie(p: any, vendedorMap?: Map<number, string>, crmClienteMap?: Map<number, number>): PedidoAcompanhamento {
  const cab = p.cabecalho || {}
  const infoCad = p.infoCadastro || {}
  const totalPedido = p.total_pedido || {}
  const frete = p.frete || {}
  const obs = p.observacoes || {}

  // Etapa: buscar em todos os campos possíveis
  const etapaRaw = cab.etapa || infoCad.cEtapa || infoCad.etapa || ''
  const descEtapa = cab.descricao_etapa || infoCad.cDescricaoEtapa || infoCad.cDescEtapa || ''
  const statusOmie = mapEtapaToStatus(etapaRaw || descEtapa)

  // Data: preferir data_previsao, senão dInclusao, senão dDtInc
  const dataRaw = cab.data_previsao || infoCad.dInclusao || infoCad.dDtInc || infoCad.dDtAlt || ''
  const dataISO = parseOmieDate(dataRaw)

  // NF: buscar em vários campos
  const nf = infoCad.nNumeroNF || infoCad.numero_nf || cab.numero_nf || ''

  // Rastreio: pode estar no frete
  const rastreio = frete.codigo_rastreio || frete.outras_informacoes || ''

  // Vendedor: resolver nome a partir do código usando o mapa de vendedores Omie
  const codVendedor = cab.codigo_vendedor || 0
  let vendedorNome = ''
  if (codVendedor && vendedorMap) {
    vendedorNome = vendedorMap.get(codVendedor) || `Vendedor ${codVendedor}`
  } else if (codVendedor) {
    vendedorNome = `Vendedor ${codVendedor}`
  }

  const omieClienteId = cab.codigo_cliente || 0
  const crmId = crmClienteMap ? (crmClienteMap.get(omieClienteId) || 0) : 0

  return {
    pedidoId: cab.codigo_pedido || 0,
    numero: cab.numero_pedido ? String(cab.numero_pedido) : String(cab.codigo_pedido || ''),
    clienteNome: cab.razao_social || cab.nome_fantasia || String(omieClienteId || ''),
    clienteId: crmId,
    clienteOmieId: omieClienteId,
    cnpjCliente: cab.cnpj_cpf || '',
    vendedorNome,
    valor: Number(totalPedido.valor_total_pedido || cab.valor_total || 0),
    dataCriacao: dataISO || dataRaw,
    statusCrm: '',
    statusOmie,
    etapaOmie: descEtapa || etapaRaw,
    nf: nf ? String(nf) : '',
    codigoRastreio: rastreio ? String(rastreio) : '',
    dataFaturamento: parseOmieDate(infoCad.dDataFaturamento || infoCad.dDtFat || infoCad.dFaturamento || ''),
    omieCodigo: String(cab.codigo_pedido || ''),
  }
}

// Buscar todas as páginas de pedidos do Omie (com filtro de data para não sobrecarregar)
async function fetchAllPedidosOmie(creds: { appKey: string; appSecret: string }, filtroData?: { de: string; ate: string }): Promise<any[]> {
  const PER_PAGE = 50 // Omie cap real é ~50
  const MAX_PAGES = 500 // 500 * 50 = 25.000 pedidos max

  // Filtro de data padrão: últimos 12 meses
  const agora = new Date()
  const de12meses = new Date(agora)
  de12meses.setMonth(de12meses.getMonth() - 12)
  const formatDate = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`

  const filtroParams: any = {
    pagina: 1,
    registros_por_pagina: PER_PAGE,
    apenas_importado_api: 'N',
    filtrar_por_data_de: filtroData?.de || formatDate(de12meses),
    filtrar_por_data_ate: filtroData?.ate || formatDate(agora),
  }

  const firstResult = await omieCall<any>(
    '/produtos/pedido/',
    'ListarPedidos',
    [filtroParams],
    { credentials: creds }
  )

  const totalRegistros = firstResult?.total_de_registros || 0
  const totalPaginas = Math.min(firstResult?.total_de_paginas || 1, MAX_PAGES)
  let pedidosOmie: any[] = firstResult?.pedido_venda_produto || []

  // Logar amostra do primeiro pedido para debug de campos
  if (pedidosOmie.length > 0) {
    const sample = pedidosOmie[0]
    log.info({
      totalRegistros,
      totalPaginas,
      perPageReal: pedidosOmie.length,
      sampleKeys: Object.keys(sample),
      cabKeys: Object.keys(sample.cabecalho || {}),
      infoCadKeys: Object.keys(sample.infoCadastro || {}),
      etapa: sample.cabecalho?.etapa,
      descEtapa: sample.cabecalho?.descricao_etapa,
      infoCadEtapa: sample.infoCadastro?.cEtapa,
      infoCadDescEtapa: sample.infoCadastro?.cDescricaoEtapa,
    }, 'Omie ListarPedidos — sample pedido (debug)')
  }

  // Buscar páginas restantes
  let failedPages = 0
  if (totalPaginas > 1) {
    const pageNumbers = Array.from({ length: totalPaginas - 1 }, (_, i) => i + 2)
    const BATCH = 3

    for (let i = 0; i < pageNumbers.length; i += BATCH) {
      const batch = pageNumbers.slice(i, i + BATCH)
      const results = await Promise.all(
        batch.map(pg =>
          omieCall<any>(
            '/produtos/pedido/',
            'ListarPedidos',
            [{ ...filtroParams, pagina: pg }],
            { credentials: creds }
          ).catch((err) => {
            failedPages++
            log.warn({ pg, error: err?.message || String(err) }, 'Omie ListarPedidos — falha ao buscar página')
            return { pedido_venda_produto: [] }
          })
        )
      )
      for (const r of results) {
        pedidosOmie = pedidosOmie.concat(r?.pedido_venda_produto || [])
      }
      // Pequeno delay entre batches para evitar rate limit
      if (i + BATCH < pageNumbers.length) {
        await new Promise(r => setTimeout(r, 300))
      }
    }
  }

  log.info({ total: pedidosOmie.length, totalRegistros, paginas: totalPaginas, failedPages, filtro: filtroParams.filtrar_por_data_de + ' a ' + filtroParams.filtrar_por_data_ate }, 'Pedidos Omie carregados')
  return pedidosOmie
}

export async function listarPedidosOmieAcompanhamento(): Promise<PedidoAcompanhamento[]> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  // Buscar pedidos, vendedores e clientes CRM em paralelo
  const [pedidosOmie, vendedoresOmie, crmClientesRaw] = await Promise.all([
    fetchAllPedidosOmie(creds),
    fetchVendedoresOmie(creds).catch(err => {
      log.warn({ err: err?.message }, 'Não foi possível carregar vendedores Omie — nomes não serão resolvidos')
      return []
    }),
    supabase.from('clientes').select('id, omie_codigo, cnpj').then(r => r.data || []),
  ])

  if (pedidosOmie.length === 0) return []

  // Montar mapa codigo_vendedor → nome
  const vendedorMap = new Map<number, string>()
  for (const v of vendedoresOmie) {
    if (v.codigo && v.nome) vendedorMap.set(v.codigo, v.nome)
  }
  log.info({ vendedoresCount: vendedorMap.size }, 'Mapa de vendedores Omie carregado')

  // Montar mapa omie_codigo (codigo_cliente Omie) → CRM id
  const crmClienteMap = new Map<number, number>()
  for (const c of crmClientesRaw) {
    if (c.omie_codigo) crmClienteMap.set(parseInt(c.omie_codigo, 10), c.id)
  }
  log.info({ vinculados: crmClienteMap.size }, 'Clientes CRM vinculados ao Omie')

  // Debug: logar todas as etapas únicas encontradas
  const etapasMap = new Map<string, number>()
  for (const p of pedidosOmie) {
    const cab = p.cabecalho || {}
    const infoCad = p.infoCadastro || {}
    const etapaRaw = cab.etapa || infoCad.cEtapa || infoCad.etapa || 'VAZIO'
    const descEtapa = cab.descricao_etapa || infoCad.cDescricaoEtapa || infoCad.cDescEtapa || ''
    const key = `${etapaRaw}|${descEtapa}`
    etapasMap.set(key, (etapasMap.get(key) || 0) + 1)
  }
  log.info({ etapas: Object.fromEntries(etapasMap), totalPedidos: pedidosOmie.length }, 'Omie — etapas únicas encontradas (debug)')

  // Debug: logar JSON completo do primeiro pedido
  if (pedidosOmie.length > 0) {
    log.info({ primeiroPedido: JSON.stringify(pedidosOmie[0]).slice(0, 2000) }, 'Omie — primeiro pedido RAW (debug)')
  }

  const resultado = pedidosOmie.map(p => mapPedidoOmie(p, vendedorMap, crmClienteMap))

  // Ordenar mais recentes primeiro
  resultado.sort((a, b) => Number(b.omieCodigo) - Number(a.omieCodigo))

  return resultado
}

// Busca sob demanda: pesquisar pedidos por número ou cliente direto no Omie
export async function buscarPedidoOmie(termo: string): Promise<PedidoAcompanhamento[]> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  // Carregar vendedores para resolver nomes
  const vendedoresOmie = await fetchVendedoresOmie(creds).catch(() => [])
  const vendedorMap = new Map<number, string>()
  for (const v of vendedoresOmie) {
    if (v.codigo && v.nome) vendedorMap.set(v.codigo, v.nome)
  }

  // Tentar buscar por número do pedido
  const numeroPedido = parseInt(termo, 10)

  if (!isNaN(numeroPedido) && numeroPedido > 0) {
    // Busca por código do pedido
    try {
      const result = await omieCall<any>(
        '/produtos/pedido/',
        'ConsultarPedido',
        [{ codigo_pedido: numeroPedido }],
        { credentials: creds }
      )
      if (result?.cabecalho) {
        return [mapPedidoOmie(result, vendedorMap)]
      }
    } catch {
      // Tentar como número_pedido
      try {
        const result = await omieCall<any>(
          '/produtos/pedido/',
          'ConsultarPedido',
          [{ numero_pedido: termo }],
          { credentials: creds }
        )
        if (result?.cabecalho) {
          return [mapPedidoOmie(result, vendedorMap)]
        }
      } catch { /* continua para busca geral */ }
    }
  }

  // Busca geral com filtro (busca por texto no Omie não existe, então buscamos tudo e filtramos)
  const pedidosOmie = await fetchAllPedidosOmie(creds)
  const termoLower = termo.toLowerCase()
  const filtered = pedidosOmie.filter((p: any) => {
    const cab = p.cabecalho || {}
    return (
      String(cab.codigo_pedido || '').includes(termo) ||
      String(cab.numero_pedido || '').includes(termo) ||
      (cab.razao_social || '').toLowerCase().includes(termoLower) ||
      (cab.nome_fantasia || '').toLowerCase().includes(termoLower)
    )
  })

  const resultado = filtered.map(p => mapPedidoOmie(p, vendedorMap))
  resultado.sort((a, b) => Number(b.omieCodigo) - Number(a.omieCodigo))
  return resultado
}

// ============================================
// Resumo financeiro do Omie
// ============================================

export interface FinanceiroResumo {
  totalReceber: number
  totalPagar: number
  saldo: number
  titulosVencidos: number
  titulosAVencer: number
  contasReceber: any[]
  contasPagar: any[]
}

export async function obterResumoFinanceiro(): Promise<FinanceiroResumo> {
  const creds = await getOmieCredentials()
  if (!creds) throw new Error('Credenciais Omie não configuradas')

  const hoje = new Date()

  // Helper para buscar TODAS as páginas de uma lista financeira
  async function fetchAllPages(endpoint: string, method: string, resultKey: string): Promise<any[]> {
    const PER_PAGE = 200
    const MAX_PAGES = 30
    const params = { pagina: 1, registros_por_pagina: PER_PAGE }

    const first = await omieCall<any>(endpoint, method, [params], { credentials: creds! })
    const totalPag = Math.min(first?.total_de_paginas || 1, MAX_PAGES)
    let all: any[] = first?.[resultKey] || []

    if (totalPag > 1) {
      const pageNumbers = Array.from({ length: totalPag - 1 }, (_, i) => i + 2)
      const BATCH = 3
      for (let i = 0; i < pageNumbers.length; i += BATCH) {
        const batch = pageNumbers.slice(i, i + BATCH)
        const results = await Promise.all(
          batch.map(pg =>
            omieCall<any>(endpoint, method, [{ ...params, pagina: pg }], { credentials: creds! })
              .catch(() => ({ [resultKey]: [] }))
          )
        )
        for (const r of results) all = all.concat(r?.[resultKey] || [])
      }
    }

    log.info({ endpoint, total: all.length, paginas: totalPag }, 'Financeiro Omie carregado')
    return all
  }

  const [contasReceberRaw, contasPagarRaw] = await Promise.all([
    fetchAllPages('/financas/contareceber/', 'ListarContasReceber', 'conta_receber_cadastro')
      .catch(() => []),
    fetchAllPages('/financas/contapagar/', 'ListarContasPagar', 'conta_pagar_cadastro')
      .catch(() => []),
  ])

  // Filtrar apenas contas de 2026 em diante (data_vencimento no formato dd/mm/aaaa)
  const isRecent = (d: string) => {
    if (!d) return true
    const parts = d.split('/')
    if (parts.length === 3) {
      const year = parseInt(parts[2], 10)
      return year >= 2026
    }
    return true
  }

  const contasReceber = contasReceberRaw.filter((c: any) => isRecent(c.data_vencimento))
  const contasPagar = contasPagarRaw.filter((c: any) => isRecent(c.data_vencimento))

  // Helper: dd/mm/yyyy → YYYYMMDD numérico para comparação
  const toNum = (d: string): number => {
    if (!d) return 0
    const parts = d.split('/')
    if (parts.length === 3) return parseInt(`${parts[2]}${parts[1]}${parts[0]}`, 10)
    return 0
  }

  const hojeNum = toNum(`${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`)

  let totalReceber = 0
  let totalPagar = 0
  let titulosVencidos = 0
  let titulosAVencer = 0

  for (const cr of contasReceber) {
    const valor = Number(cr.valor_documento || 0)
    totalReceber += valor
    const vencNum = toNum(cr.data_vencimento || '')
    if (vencNum > 0 && vencNum < hojeNum) titulosVencidos++
    else titulosAVencer++
  }

  for (const cp of contasPagar) {
    totalPagar += Number(cp.valor_documento || 0)
  }

  // Ordenar mais recentes primeiro (por data_vencimento desc dd/mm/yyyy)
  const sortByDate = (a: any, b: any) => toNum(b.data_vencimento || '') - toNum(a.data_vencimento || '')
  contasReceber.sort(sortByDate)
  contasPagar.sort(sortByDate)

  return {
    totalReceber,
    totalPagar,
    saldo: totalReceber - totalPagar,
    titulosVencidos,
    titulosAVencer,
    contasReceber,
    contasPagar,
  }
}

// ============================================
// Handler: pedido aprovado → enviar ao Omie
// ============================================

export async function onPedidoAprovado(
  pedidoId: number,
  tabelaPreco?: 'A' | 'B',
): Promise<{ success: boolean; error?: string; omie_codigo?: string }> {
  try {
    // Frete "Entregue em Visita" (VISITA) não vai ao Omie — apenas aprovação + CRM
    const { data: p } = await supabase.from('pedidos').select('tipo_frete').eq('id', pedidoId).single()
    if ((p?.tipo_frete || '').toUpperCase() === 'VISITA') {
      log.info({ pedidoId }, '🚗 Frete "Entregue em Visita" — pedido aprovado sem envio ao Omie')
      return { success: true, omie_codigo: '' }
    }
    log.info({ pedidoId, tabelaPreco }, '🚀 Pedido aprovado — enviando automaticamente ao Omie...')
    const response = await criarPedidoOmie(pedidoId, tabelaPreco)
    return {
      success: true,
      omie_codigo: String(response.codigo_pedido || ''),
    }
  } catch (err: any) {
    log.error({ err, pedidoId }, '❌ Erro ao enviar pedido para Omie')
    return {
      success: false,
      error: err.message,
    }
  }
}

// ============================================
// Cancelar pedido no Omie
// ============================================

export async function cancelarPedidoOmie(pedidoId: number, motivo?: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Buscar pedido no CRM
    const { data: pedido, error: pedidoErr } = await supabase
      .from('pedidos')
      .select('omie_codigo, numero')
      .eq('id', pedidoId)
      .single()

    if (pedidoErr || !pedido) {
      return { success: false, error: 'Pedido não encontrado no CRM' }
    }

    if (!pedido.omie_codigo) {
      return { success: false, error: 'Pedido não tem código Omie vinculado' }
    }

    const omieCodigoPedido = parseInt(pedido.omie_codigo, 10)
    log.info({ pedidoId, omieCodigo: omieCodigoPedido }, '🛑 Cancelando pedido no Omie...')

    // Chamar API do Omie para cancelar pedido
    // Método: CancelarPedidoVenda (documentação Omie)
    const creds = await getOmieCredentials()
    if (!creds) {
      return { success: false, error: 'Credenciais Omie não configuradas' }
    }

    const response = await omieCall<any>(
      '/produtos/pedidovenda/',
      'CancelarPedidoVenda',
      [{
        codigo_pedido: omieCodigoPedido,
        motivo_cancelamento: motivo || 'Cancelado pelo CRM',
      }],
      { credentials: creds }
    )

    log.info({ pedidoId, omieCodigo: omieCodigoPedido, response }, '✅ Pedido cancelado no Omie')

    return {
      success: true,
    }
  } catch (err: any) {
    log.error({ err, pedidoId }, '❌ Erro ao cancelar pedido no Omie')
    return {
      success: false,
      error: err.message || 'Erro desconhecido ao cancelar no Omie',
    }
  }
}

// ============================================
// Sincronizar omie_numero dos pedidos existentes
// ============================================

export interface SyncOmieNumeroResult {
  atualizados: number
  erros: { pedidoId: number; erro: string }[]
}

/**
 * Sincroniza o omie_numero de pedidos que têm omie_codigo mas não têm omie_numero.
 * Busca os pedidos no Omie e atualiza o número correto.
 */
export async function syncOmieNumeros(): Promise<SyncOmieNumeroResult> {
  const creds = await getOmieCredentials()
  if (!creds) {
    throw new Error('Credenciais Omie não configuradas')
  }

  // Buscar pedidos que têm omie_codigo mas não têm omie_numero
  const { data: pedidos, error } = await supabase
    .from('pedidos')
    .select('id, omie_codigo, numero')
    .not('omie_codigo', 'is', null)
    .or('omie_numero.is.null,omie_numero.eq.""')

  if (error) {
    throw new Error(`Erro ao buscar pedidos: ${error.message}`)
  }

  if (!pedidos || pedidos.length === 0) {
    return { atualizados: 0, erros: [] }
  }

  log.info({ total: pedidos.length }, 'Sincronizando omie_numero para pedidos')

  const erros: { pedidoId: number; erro: string }[] = []
  let atualizados = 0

  for (const pedido of pedidos) {
    try {
      // Consultar pedido no Omie para pegar o numero_pedido
      const result = await omieCall<any>(
        '/produtos/pedido/',
        'ConsultarPedido',
        [{ codigo_pedido: parseInt(pedido.omie_codigo, 10) }],
        { credentials: creds }
      )

      const cab = result?.cabecalho || {}
      const numeroPedido = cab.numero_pedido || cab.codigo_pedido

      if (numeroPedido) {
        // Atualizar o omie_numero no CRM
        const { error: updateError } = await supabase
          .from('pedidos')
          .update({ omie_numero: String(numeroPedido) })
          .eq('id', pedido.id)

        if (updateError) {
          erros.push({ pedidoId: pedido.id, erro: `Erro ao atualizar: ${updateError.message}` })
        } else {
          atualizados++
          log.info({ pedidoId: pedido.id, omieNumero: numeroPedido }, 'omie_numero atualizado')
        }
      } else {
        erros.push({ pedidoId: pedido.id, erro: 'numero_pedido não encontrado na resposta do Omie' })
      }
    } catch (err: any) {
      erros.push({ pedidoId: pedido.id, erro: err.message || 'Erro desconhecido' })
    }
  }

  log.info({ atualizados, erros: erros.length }, 'Sincronização de omie_numero concluída')
  return { atualizados, erros }
}
