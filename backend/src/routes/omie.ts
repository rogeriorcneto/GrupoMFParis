import { Router } from 'express'
import { omieCall, omieCallAllPages, testOmieConnection, getOmieCredentials } from '../omie/client.js'
import { getSyncDiff, syncPullClientes, syncPullClientesMultiEmpresa, syncPushClientes, syncPushSingleCliente, associarClientesPorCnpj } from '../omie/sync.js'
import { syncOmieLogistics } from '../omie/sync-logistics.js'
import { getEmpresas, listarPedidosEmpresa, atualizarRastreioPedido, lancarRastreioPorNF } from '../omie/multi-empresa.js'
import { listarPedidosOmieAcompanhamento, consultarEntregaOmie, obterResumoFinanceiro, buscarPedidoOmie, onPedidoAprovado, syncOmieNumeros, obterEstruturaPedidoOmie, alterarPedidoOmie } from '../omie/pedidos.js'
import { obterParametrosPadrao, salvarParametrosPadrao } from '../omie/parametros-padrao.js'
import { obterDocumentosPedido, obterXmlNfePedido, PedidoDocsError } from '../omie/documentos.js'
import { fetchTabelasPreco, getCodigoTabelaPreco } from '../omie/reference-data.js'
import { loadConfig, saveConfig } from '../config-store.js'
import { encrypt, decrypt } from '../crypto.js'
import { OMIE_MODULES } from '../omie/types.js'
import { log } from '../logger.js'
import { rateLimit } from '../middleware/rate-limit.js'
import { createClient } from '@supabase/supabase-js'

export const omieRouter = Router()

// ─── Config ───

omieRouter.get('/config', async (req, res) => {
  try {
    const cfg = await loadConfig((req as any).supabase)
    const hasKey = !!cfg.omieAppKey
    const hasSecret = !!cfg.omieAppSecret
    res.json({
      configured: hasKey && hasSecret,
      appKey: hasKey ? '••••••••' + (decrypt(cfg.omieAppKey) || '').slice(-4) : '',
      appSecret: hasSecret ? '••••••••' : '',
    })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/config', rateLimit(10, 60_000), async (req, res) => {
  const { appKey, appSecret } = req.body

  if (!appKey || !appSecret) {
    res.status(400).json({ success: false, error: 'App Key e App Secret são obrigatórios.' })
    return
  }

  try {
    // Testar a conexão antes de salvar
    const testResult = await testOmieConnection({ appKey, appSecret })
    if (!testResult.success) {
      res.status(400).json({ success: false, error: `Falha ao conectar: ${testResult.error}` })
      return
    }

    // Salvar as credenciais (serão encriptadas pelo config-store)
    await saveConfig({ omieAppKey: appKey, omieAppSecret: appSecret }, (req as any).supabase)

    res.json({
      success: true,
      message: 'Credenciais Omie salvas e testadas com sucesso!',
      empresa: testResult.empresa,
    })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.get('/status', async (_req, res) => {
  try {
    const result = await testOmieConnection()
    res.json(result)
  } catch (err: any) {
    res.json({ success: false, error: err.message })
  }
})

// ─── Config Multi-Empresa ───

omieRouter.post('/config/empresas', rateLimit(5, 60_000), async (req, res) => {
  const { empresas } = req.body

  if (!Array.isArray(empresas) || empresas.length === 0) {
    res.status(400).json({ success: false, error: 'Array de empresas é obrigatório.' })
    return
  }

  // Validar formato
  for (const e of empresas) {
    if (!e.nome || !e.appKey || !e.appSecret) {
      res.status(400).json({ success: false, error: `Empresa inválida: ${JSON.stringify(e)}` })
      return
    }
  }

  try {
    // Testar conexão de cada empresa
    const testes = []
    for (const e of empresas) {
      testes.push(testOmieConnection({ appKey: e.appKey, appSecret: e.appSecret }))
    }
    const resultados = await Promise.all(testes)

    const erros = resultados.filter(r => !r.success)
    if (erros.length > 0) {
      res.status(400).json({
        success: false,
        error: `Falha ao conectar ${erros.length} empresa(s): ${erros.map(e => e.error).join(', ')}`,
      })
      return
    }

    // Salvar configuração (Item F.17: autor registrado no log de alteração de empresas)
    const autor = (req as any).vendedor?.nome || (req as any).userEmail || 'não identificado'
    await saveConfig({
      omieEmpresas: empresas.map(e => ({
        nome: e.nome,
        appKey: e.appKey,
        appSecret: e.appSecret,
        ativo: e.ativo !== false,
      })),
    }, (req as any).supabase, autor)

    res.json({
      success: true,
      message: `${empresas.length} empresa(s) configuradas com sucesso!`,
      empresas: empresas.map(e => ({ nome: e.nome, appKey: '••••' + e.appKey.slice(-4) })),
    })
  } catch (err: any) {
    log.error({ err }, 'Erro ao salvar empresas Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.get('/config/empresas', async (req, res) => {
  try {
    const cfg = await loadConfig((req as any).supabase)
    // Item F.17: empresa de envio = primeira empresa ativa (recebe os pedidos do CRM)
    const empresaEnvio = cfg.omieEmpresas.find(e => e.ativo)?.nome || null
    res.json({
      success: true,
      empresaEnvio,
      empresas: cfg.omieEmpresas.map(e => ({
        nome: e.nome,
        appKey: '••••' + e.appKey.slice(-4),
        ativo: e.ativo,
      })),
      total: cfg.omieEmpresas.length,
    })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Módulos disponíveis ───

omieRouter.get('/modules', (_req, res) => {
  const modules: Record<string, any[]> = {}
  for (const [group, mods] of Object.entries(OMIE_MODULES)) {
    modules[group] = Object.entries(mods).map(([key, cfg]) => ({
      key,
      label: cfg.label,
      description: cfg.description,
      methods: Object.keys(cfg.methods),
    }))
  }
  res.json(modules)
})

// ─── Chamada genérica a qualquer módulo Omie ───

omieRouter.post('/call', rateLimit(60, 60_000), async (req, res) => {
  const { group, module, action, params } = req.body

  if (!group || !module || !action) {
    res.status(400).json({ success: false, error: 'group, module e action são obrigatórios.' })
    return
  }

  const moduleConfig = OMIE_MODULES[group]?.[module]
  if (!moduleConfig) {
    res.status(400).json({ success: false, error: `Módulo ${group}.${module} não encontrado.` })
    return
  }

  const callName = moduleConfig.methods[action]
  if (!callName) {
    res.status(400).json({ success: false, error: `Ação ${action} não disponível para ${group}.${module}. Ações: ${Object.keys(moduleConfig.methods).join(', ')}` })
    return
  }

  try {
    const result = await omieCall(moduleConfig.endpoint, callName, params ? [params] : [{}], { skipCache: false })
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err, group, module, action }, 'Erro na chamada Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Paginação completa ───

omieRouter.get('/tabelas-preco', rateLimit(30, 60_000), async (_req, res) => {
  try {
    const tabelas = await fetchTabelasPreco()
    const codigoA = await getCodigoTabelaPreco('A')
    const codigoB = await getCodigoTabelaPreco('B')
    res.json({
      success: true,
      tabelas: tabelas.map(t => ({ codigo: t.nCodTabPreco, nome: t.cNome, codigoExterno: t.cCodigo, ativa: t.cAtiva })),
      resolucao: { A: codigoA, B: codigoB },
    })
  } catch (err: any) {
    log.error({ err }, 'Erro ao buscar tabelas de preço')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/call-all', rateLimit(10, 60_000), async (req, res) => {
  const { group, module, action, params, resultKey } = req.body

  if (!group || !module || !action || !resultKey) {
    res.status(400).json({ success: false, error: 'group, module, action e resultKey são obrigatórios.' })
    return
  }

  const moduleConfig = OMIE_MODULES[group]?.[module]
  if (!moduleConfig) {
    res.status(400).json({ success: false, error: `Módulo ${group}.${module} não encontrado.` })
    return
  }

  const callName = moduleConfig.methods[action]
  if (!callName) {
    res.status(400).json({ success: false, error: `Ação ${action} não disponível.` })
    return
  }

  try {
    const result = await omieCallAllPages(moduleConfig.endpoint, callName, params || {}, resultKey)
    res.json({ success: true, data: result, total: result.length })
  } catch (err: any) {
    log.error({ err, group, module, action }, 'Erro na chamada paginada Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Pedidos Omie — Acompanhamento ───

omieRouter.get('/pedidos/acompanhamento', rateLimit(10, 60_000), async (_req, res) => {
  try {
    const data = await listarPedidosOmieAcompanhamento()
    res.json({ success: true, data })
  } catch (err: any) {
    log.error({ err }, 'Erro ao listar acompanhamento de pedidos Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.get('/pedidos/buscar', rateLimit(15, 60_000), async (req, res) => {
  const termo = String(req.query.q || '').trim()
  if (!termo) { res.status(400).json({ success: false, error: 'Parâmetro q obrigatório' }); return }

  try {
    const data = await buscarPedidoOmie(termo)
    res.json({ success: true, data })
  } catch (err: any) {
    log.error({ err, termo }, 'Erro ao buscar pedido no Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/pedidos/:id/consultar-entrega', rateLimit(30, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const data = await consultarEntregaOmie(pedidoId)
    res.json({ success: true, data })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao consultar entrega do pedido no Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Documentos do pedido (PDF pedido + NF-e XML/DANFE) ───
// Router próprio montado em /api/omie APENAS com requireAuth (sem requireGerente) —
// o service garante que vendedor só acessa pedidos dos quais é responsável.
export const omieDocsRouter = Router()

omieDocsRouter.get('/pedidos/:id/documentos', rateLimit(20, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const data = await obterDocumentosPedido(pedidoId, (req as any).userId)
    // XML completo (~11KB) só sai pelo endpoint de download dedicado
    const nfe = data.nfe ? { ...data.nfe, xml: null, temXml: !!data.nfe.xml } : null
    res.json({ success: true, data: { ...data, nfe } })
  } catch (err: any) {
    const status = err instanceof PedidoDocsError ? err.status : 500
    if (status >= 500) log.error({ err, pedidoId }, 'Erro ao obter documentos do pedido no Omie')
    res.status(status).json({ success: false, error: err.message })
  }
})

omieDocsRouter.get('/pedidos/:id/documentos/xml', rateLimit(20, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const { xml, chave } = await obterXmlNfePedido(pedidoId, (req as any).userId)
    const nomeArquivo = `nfe-${(chave || `pedido-${pedidoId}`).replace(/[^\w-]/g, '')}.xml`
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`)
    res.send(xml)
  } catch (err: any) {
    const status = err instanceof PedidoDocsError ? err.status : 500
    if (status >= 500) log.error({ err, pedidoId }, 'Erro ao obter XML da NF-e')
    res.status(status).json({ success: false, error: err.message })
  }
})

// ─── Painel de parâmetros do pedido no Omie (gerente) ───
// GET retorna a estrutura completa do pedido (ConsultarPedido);
// PUT regrava o pedido inteiro via AlterarPedidoVenda (edição deve
// partir da estrutura consultada — o Omie substitui tudo).

omieRouter.get('/pedidos/:id/estrutura', rateLimit(20, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  try {
    const estrutura = await obterEstruturaPedidoOmie(pedidoId)
    res.json({ success: true, data: estrutura })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao consultar estrutura do pedido no Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.put('/pedidos/:id/estrutura', rateLimit(10, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (isNaN(pedidoId)) { res.status(400).json({ success: false, error: 'ID inválido' }); return }

  const estrutura = req.body?.estrutura
  if (!estrutura || typeof estrutura !== 'object') {
    res.status(400).json({ success: false, error: 'Campo obrigatório: estrutura (objeto completo do pedido Omie)' })
    return
  }

  try {
    const response = await alterarPedidoOmie(pedidoId, estrutura)
    log.info({ pedidoId, response }, 'Pedido alterado no Omie via painel de parâmetros')
    res.json({ success: true, data: response })
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao alterar pedido no Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Parâmetros padrão de pedido Omie (template do gerente) ───
// GET retorna o template salvo; PUT salva os campos reutilizáveis
// extraídos de uma estrutura ConsultarPedido editada no painel.

omieRouter.get('/parametros-padrao', async (_req, res) => {
  try {
    const data = await obterParametrosPadrao()
    res.json({ success: true, data })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.put('/parametros-padrao', rateLimit(10, 60_000), async (req, res) => {
  const estrutura = req.body?.estrutura
  if (!estrutura || typeof estrutura !== 'object') {
    res.status(400).json({ success: false, error: 'Campo obrigatório: estrutura' })
    return
  }
  try {
    const template = await salvarParametrosPadrao(estrutura)
    res.json({ success: true, data: template })
  } catch (err: any) {
    log.error({ err }, 'Erro ao salvar parâmetros padrão Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Enviar Pedido ao Omie (quando gerente confirma venda) ───

omieRouter.post('/pedidos/:id/enviar', rateLimit(10, 60_000), async (req, res) => {
  const pedidoId = parseInt(req.params.id, 10)
  if (!pedidoId || isNaN(pedidoId)) {
    res.status(400).json({ success: false, error: 'ID do pedido inválido' })
    return
  }

  try {
    const result = await onPedidoAprovado(pedidoId)
    if (result.success) {
      res.json({ success: true, omie_codigo: result.omie_codigo, message: 'Pedido enviado ao Omie com sucesso!' })
    } else {
      res.status(400).json({ success: false, error: result.error })
    }
  } catch (err: any) {
    log.error({ err, pedidoId }, 'Erro ao enviar pedido para Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Sincronizar Números de Pedido Omie ───

omieRouter.post('/sync/numeros-pedido', rateLimit(3, 60_000), async (_req, res) => {
  try {
    const result = await syncOmieNumeros()
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro ao sincronizar números de pedido Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Financeiro Omie — Resumo ───

omieRouter.get('/financeiro/resumo', rateLimit(5, 60_000), async (_req, res) => {
  try {
    const data = await obterResumoFinanceiro()
    res.json({ success: true, data })
  } catch (err: any) {
    log.error({ err }, 'Erro ao obter resumo financeiro Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Sync Clientes ───

omieRouter.post('/sync/diff', rateLimit(5, 60_000), async (_req, res) => {
  try {
    const diff = await getSyncDiff()
    res.json({ success: true, data: diff })
  } catch (err: any) {
    log.error({ err }, 'Erro ao calcular diff Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/pull', rateLimit(3, 60_000), async (req, res) => {
  const { vendedorIdPadrao } = req.body || {}
  try {
    // Detecta se há múltiplas empresas configuradas
    const cfg = await loadConfig()
    const empresasAtivas = cfg.omieEmpresas.filter(e => e.ativo)

    let result
    if (empresasAtivas.length > 1) {
      log.info({ empresas: empresasAtivas.length }, 'Sync multi-empresa detectado')
      result = await syncPullClientesMultiEmpresa(vendedorIdPadrao)
    } else {
      result = await syncPullClientes(vendedorIdPadrao)
    }
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro no sync pull Omie → CRM')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/push', rateLimit(3, 60_000), async (_req, res) => {
  try {
    const result = await syncPushClientes()
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro no sync push CRM → Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/cliente/:id', rateLimit(10, 60_000), async (req, res) => {
  try {
    const clienteId = Number(req.params.id)
    if (!clienteId) { res.status(400).json({ success: false, error: 'ID inválido' }); return }
    const result = await syncPushSingleCliente(clienteId)
    res.json(result)
  } catch (err: any) {
    log.error({ err }, 'Erro ao enviar cliente ao Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/produtos', rateLimit(3, 60_000), async (req, res) => {
  try {
    const { syncPullProdutos } = await import('../omie/sync-produtos.js')
    const result = await syncPullProdutos()
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro no sync de produtos Omie → CRM')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/associar-por-cnpj', rateLimit(3, 60_000), async (_req, res) => {
  try {
    const result = await associarClientesPorCnpj()
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro na associação CRM ↔ Omie por CNPJ')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/sync/logistics', rateLimit(3, 60_000), async (_req, res) => {
  try {
    const result = await syncOmieLogistics()
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err }, 'Erro no sync logístico Omie')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Multi-Empresa: pedidos + rastreio (replica Apps Script) ───

omieRouter.get('/multi/empresas', (_req, res) => {
  const empresas = getEmpresas().map(e => ({ id: e.id, nome: e.nome }))
  res.json({ success: true, data: empresas })
})

omieRouter.post('/multi/listar-pedidos', rateLimit(30, 60_000), async (req, res) => {
  const { empresaId, filtro } = req.body
  if (!empresaId) {
    res.status(400).json({ success: false, error: 'empresaId obrigatório' })
    return
  }
  try {
    const pedidos = await listarPedidosEmpresa(empresaId, filtro || {})
    res.json({ success: true, data: pedidos, total: pedidos.length })
  } catch (err: any) {
    log.error({ err, empresaId }, 'Erro ao listar pedidos multi-empresa')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/multi/atualizar-rastreio', rateLimit(30, 60_000), async (req, res) => {
  const { empresaId, numero_pedido, codigo_rastreio } = req.body
  if (!empresaId || !numero_pedido || !codigo_rastreio) {
    res.status(400).json({ success: false, error: 'empresaId, numero_pedido e codigo_rastreio obrigatórios' })
    return
  }
  try {
    const result = await atualizarRastreioPedido(empresaId, Number(numero_pedido), String(codigo_rastreio))
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err, empresaId, numero_pedido }, 'Erro ao atualizar rastreio')
    res.status(500).json({ success: false, error: err.message })
  }
})

omieRouter.post('/multi/lancar-rastreio-por-nf', rateLimit(30, 60_000), async (req, res) => {
  const { empresaId, nota_fiscal, codigo_rastreio } = req.body
  if (!empresaId || !nota_fiscal || !codigo_rastreio) {
    res.status(400).json({ success: false, error: 'empresaId, nota_fiscal e codigo_rastreio obrigatórios' })
    return
  }
  try {
    const result = await lancarRastreioPorNF(empresaId, String(nota_fiscal), String(codigo_rastreio))
    res.json({ success: true, data: result })
  } catch (err: any) {
    log.error({ err, empresaId, nota_fiscal }, 'Erro ao lançar rastreio por NF')
    res.status(500).json({ success: false, error: err.message })
  }
})

// ─── Teste Fluxo Omie ───
omieRouter.post('/test-flow', async (req, res) => {
  try {
    console.log('=== INICIANDO TESTE FLUXO OMIE ===')
    
    const supabase = createClient(
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY!
    )
    
    // 1. Buscar credenciais Omie
    const creds = await getOmieCredentials()
    if (!creds) {
      return res.json({ 
        success: false, 
        error: 'Credenciais Omie não configuradas' 
      })
    }
    
    console.log('✅ Credenciais Omie encontradas')
    
    // 2. Testar conexão com Omie
    try {
      const testResult = await testOmieConnection(creds)
      console.log('✅ Conexão Omie OK:', testResult)
    } catch (err: any) {
      console.log('❌ Erro conexão Omie:', err.message)
      return res.json({ 
        success: false, 
        error: 'Erro na conexão Omie: ' + err.message 
      })
    }
    
    // 3. Buscar produto com código Omie
    const { data: produtos } = await supabase
      .from('produtos')
      .select('id, nome, omie_codigo')
      .not('omie_codigo', 'is', null)
      .limit(1)
    
    if (!produtos || produtos.length === 0) {
      return res.json({ 
        success: false, 
        error: 'Nenhum produto com código Omie encontrado' 
      })
    }
    
    const produto = produtos[0]
    console.log(`✅ Produto encontrado: ${produto.nome} (código: ${produto.omie_codigo})`)
    
    // 4. Verificar se produto existe no Omie
    try {
      const consulta = await omieCall(
        '/geral/produtos/',
        'ConsultarProduto',
        [{ codigo_produto: parseInt(produto.omie_codigo!) }],
        { credentials: creds, skipCache: true }
      )
      
      if (consulta?.codigo_produto) {
        console.log('✅ Produto encontrado no Omie:', consulta.codigo_produto)
        console.log('   Nome:', consulta.descricao)
        
        res.json({ 
          success: true, 
          message: 'Teste concluído com sucesso!',
          data: {
            produto: produto,
            omie: {
              codigo: consulta.codigo_produto,
              nome: consulta.descricao,
              preco: consulta.preco_venda
            }
          }
        })
      } else {
        console.log('❌ Produto não encontrado no Omie')
        res.json({ 
          success: false, 
          error: `Produto ${produto.omie_codigo} não encontrado no Omie` 
        })
      }
    } catch (err: any) {
      console.log('❌ Erro ao consultar produto Omie:', err.message)
      res.json({ 
        success: false, 
        error: 'Erro ao consultar produto Omie: ' + err.message 
      })
    }
    
  } catch (err: any) {
    console.error('❌ Erro geral no teste:', err)
    res.status(500).json({ 
      success: false, 
      error: err.message 
    })
  }
})
