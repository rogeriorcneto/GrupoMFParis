import { omieCall, getOmieCredentials, getOmieEmpresas } from './client.js'
import { supabase } from '../supabase.js'
import { log } from '../logger.js'
import { geracaoAutomaticaTarefasAtiva } from '../tarefas-automaticas.js'

// ============================================
// Sync Omie Logistics → CRM (orientado a PEDIDOS)
// Cada pedido do CRM tem codigo_pedido_integracao = 'CRM-PED-{id}' ou
// 'CRM-AMT-{id}' (bonificação) e guarda omie_codigo/omie_numero.
// Para cada pedido vinculado ao Omie, consulta o pedido EXATO e atualiza:
//   - pedidos.omie_status / status
//   - clientes.status_follow_up (pedido de venda) ou status_amostra (bonificação)
//   - omie_status_logistico, rastreio, NF, faturamento, previsão de entrega
// Roda para TODAS as empresas Omie configuradas (multi-empresa).
// ============================================

export interface SyncLogisticsResult {
  atualizados: number
  semPedidoOmie: number
  naoEncontrados: number
  erros: { pedidoId: number; erro: string }[]
}

// ============================================
// Tradução de etapas Omie PELO NOME (tabela aprovada — item 6)
// O kanban de pedidos da DMS usa nomes customizados:
//   10 "Pedidos"             → Análise Financeira
//   20 "Faturar"             → Faturar
//   50 "Separado no Estoque" → Separado no Estoque
//   60 "Faturado"            → Faturado
//   70 "Coletado"            → Coletado
//   80 "Entregue"            → Entregue
//   00/90/99                 → cancelado/proposta (inativos)
// A tradução primária é pelo NOME da etapa (se o nome customizado mudar no
// Omie, o CRM segue o nome); o código numérico é fallback para nomes
// desconhecidos. Valores canônicos gravados em pedidos.omie_status:
// analise_financeiro / faturar / separado_no_estoque / faturado / coletado /
// entregue / cancelado.
// ============================================

function normalizeEtapaTexto(s: string): string {
  return s.trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[\s\-/.]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
}

/** Nome da etapa (normalizado) → status canônico CRM */
const ETAPA_NOME_TO_STATUS: Record<string, string> = {
  pedidos: 'analise_financeiro',
  pedido_de_venda: 'analise_financeiro',
  analise_financeira: 'analise_financeiro',
  analise_financeiro: 'analise_financeiro',
  faturar: 'faturar',
  separado_no_estoque: 'separado_no_estoque',
  separar_estoque: 'separado_no_estoque',
  faturado: 'faturado',
  coletado: 'coletado',
  entrega: 'coletado',
  entregue: 'entregue',
  proposta: 'cancelado',
}

/** Código numérico → status canônico CRM (fallback para nomes desconhecidos) */
const ETAPA_CODIGO_TO_STATUS: Record<string, string> = {
  '10': 'analise_financeiro',
  '20': 'faturar',
  '50': 'separado_no_estoque',
  '60': 'faturado',
  '70': 'coletado',
  '80': 'entregue',
  '00': 'cancelado',
  '90': 'cancelado',
  '99': 'cancelado',
}

/** Resolve status canônico: prioriza o NOME da etapa; cai no código se desconhecido */
export function resolveOmieStatusCanonico(etapaCodigo: string, etapaNome?: string): string | null {
  const nome = normalizeEtapaTexto(etapaNome || '')
  if (nome && ETAPA_NOME_TO_STATUS[nome]) return ETAPA_NOME_TO_STATUS[nome]
  const cod = (etapaCodigo || '').trim()
  if (ETAPA_CODIGO_TO_STATUS[cod]) return ETAPA_CODIGO_TO_STATUS[cod]
  if (nome) {
    // heurística final por texto livre
    if (nome.includes('faturad') || nome.includes('faturar')) return 'faturado'
    if (nome.includes('separ') || nome.includes('produ')) return 'separado_no_estoque'
    if (nome.includes('exped') || nome.includes('transit') || nome.includes('coletad')) return 'coletado'
    if (nome.includes('entreg') || nome.includes('finaliz') || nome.includes('encerr')) return 'entregue'
  }
  return null
}

/** Status canônico → sub-status do card (funil follow-up) */
const CANONICO_TO_FOLLOWUP: Record<string, string> = {
  analise_financeiro: 'pedido_aprovado',
  faturar: 'em_producao',
  separado_no_estoque: 'em_producao',
  faturado: 'faturado',
  coletado: 'expedido',
  entregue: 'entregue',
}

/** Mapeia etapa Omie (código + nome) → sub-status do card */
function mapEtapaFollowUp(etapa: string, etapaNome?: string): string | null {
  const canonico = resolveOmieStatusCanonico(etapa, etapaNome)
  if (!canonico || canonico === 'cancelado') return null
  return CANONICO_TO_FOLLOWUP[canonico] || null
}

function mapEtapaAmostra(etapa: string, etapaNome?: string): string | null {
  const f = mapEtapaFollowUp(etapa, etapaNome)
  if (f === 'em_producao') return 'liberada'
  if (f === 'pedido_aprovado') return 'liberada'
  return f // faturado / expedido / entregue valem igual em amostra
}

const CANCELADO = (e: string) => ['00', '90', '99'].includes(e.trim())

/** Omie devolve datas em DD/MM/YYYY — colunas date/timestamp exigem ISO */
function brToIso(d?: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(d || '')
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

export async function syncOmieLogistics(): Promise<SyncLogisticsResult> {
  // Multi-empresa: todas as credenciais ativas; fallback para credencial única
  const empresas = await getOmieEmpresas()
  const credList = empresas.length > 0
    ? empresas
    : [await getOmieCredentials()].filter(Boolean) as { appKey: string; appSecret: string }[]

  if (credList.length === 0) {
    log.warn('syncOmieLogistics: Credenciais Omie não configuradas, pulando')
    return { atualizados: 0, semPedidoOmie: 0, naoEncontrados: 0, erros: [] }
  }

  // Pedidos do CRM vinculados ao Omie e ainda não finalizados
  const { data: pedidos, error } = await supabase
    .from('pedidos')
    .select('id, numero, cliente_id, tipo, status, omie_codigo, omie_numero, omie_status')
    .not('omie_codigo', 'is', null)
    .not('status', 'in', '("cancelado")')
    .not('omie_status', 'in', '("entregue","cancelado","nao_encontrado")')

  if (error) {
    log.error({ error }, 'syncOmieLogistics: Erro ao buscar pedidos')
    return { atualizados: 0, semPedidoOmie: 0, naoEncontrados: 0, erros: [{ pedidoId: 0, erro: error.message }] }
  }
  if (!pedidos || pedidos.length === 0) {
    return { atualizados: 0, semPedidoOmie: 0, naoEncontrados: 0, erros: [] }
  }

  let atualizados = 0
  let naoEncontrados = 0
  const erros: { pedidoId: number; erro: string }[] = []

  // Mapa código → nome customizado da etapa (ListarEtapasFaturamento), 1x por execução.
  // Os nomes são customizáveis por empresa; mescla os cadastros de todas as empresas
  // ativas (o kanban de pedidos de venda é o mesmo conjunto de códigos).
  const etapaNomes = new Map<string, string>()
  for (const creds of credList) {
    try {
      const r = await omieCall<any>(
        '/produtos/etapafat/',
        'ListarEtapasFaturamento',
        [{ pagina: 1, registros_por_pagina: 100 }],
        { credentials: creds, skipCache: true }
      )
      // ListarEtapasFaturamento devolve cadastros por tipo de documento (serviço,
      // compra, devolução...). O kanban de PEDIDOS é o cadastro "Venda de Produto"
      // (cCodOperacao 11); fallback: cadastro cuja etapa 10 tem padrão "Pedido de Venda".
      const cadastros = r?.cadastros || []
      const cadPedidoVenda = cadastros.find((c: any) => String(c?.cCodOperacao || c?.keys?.cCodOperacao || '') === '11')
        || cadastros.find((c: any) => (c?.etapas || []).some((e: any) => e?.cCodigo === '10' && /pedido de venda/i.test(e?.cDescrPadrao || '')))
      for (const et of (cadPedidoVenda?.etapas || [])) {
        const cod = String(et?.cCodigo || '').trim()
        const nome = String(et?.cDescricao || et?.cDescrPadrao || '').trim()
        if (cod && nome && nome !== '<disponível>' && !etapaNomes.has(cod)) {
          etapaNomes.set(cod, nome)
        }
      }
    } catch (e: any) {
      log.warn({ erro: e?.message }, 'syncOmieLogistics: falha ao listar etapas de faturamento — seguindo com fallback por código')
    }
  }

  for (const pedido of pedidos) {
    try {
      // Consulta o pedido EXATO em cada empresa até encontrar.
      // StatusPedido é a fonte primária: traz etapa real + ListaNfe (NF).
      // ConsultarPedido fica como fallback para dados complementares.
      let omiePedido: any = null
      let statusPedido: any = null
      let soNaoCadastrado = true
      for (const creds of credList) {
        try {
          const st = await omieCall<any>(
            '/produtos/pedido/',
            'StatusPedido',
            [{ codigo_pedido: Number(pedido.omie_codigo) }],
            { credentials: creds, skipCache: true }
          )
          if (st?.codigo_pedido) statusPedido = st
        } catch (e: any) {
          if (!/n[ãa]o cadastrado|n[ãa]o encontrado|not found/i.test(e?.message || '')) {
            soNaoCadastrado = false
          }
        }
        try {
          const r = await omieCall<any>(
            '/produtos/pedido/',
            'ConsultarPedido',
            [{ codigo_pedido: Number(pedido.omie_codigo) }],
            { credentials: creds, skipCache: true }
          )
          const p = r?.pedido_venda_produto || r
          if (p?.cabecalho?.codigo_pedido) { omiePedido = p; break }
        } catch (e: any) {
          if (!/n[ãa]o cadastrado|n[ãa]o encontrado|not found/i.test(e?.message || '')) {
            soNaoCadastrado = false
          }
        }
      }

      if (!omiePedido && statusPedido) {
        // StatusPedido encontrou mas ConsultarPedido falhou — usa dados mínimos do status
        omiePedido = { cabecalho: { codigo_pedido: statusPedido.codigo_pedido, etapa: statusPedido.etapa }, infoCadastro: {}, transporte: {} }
      }

      if (!omiePedido) {
        if (soNaoCadastrado) {
          // Pedido realmente não existe no Omie — tira da fila (Omie bloqueia após erros seguidos)
          naoEncontrados++
          await supabase.from('pedidos').update({ omie_status: 'nao_encontrado' }).eq('id', pedido.id)
          log.warn({ pedidoId: pedido.id, omie: pedido.omie_codigo }, 'syncOmieLogistics: pedido não existe no Omie — marcado nao_encontrado')
        } else {
          erros.push({ pedidoId: pedido.id, erro: 'Falha transitória ao consultar Omie — tentará no próximo ciclo' })
        }
        continue
      }

      const cab = omiePedido.cabecalho || {}
      const info = omiePedido.infoCadastro || {}
      const tr = omiePedido.transporte || {}
      // Etapa: StatusPedido é a fonte primária; ConsultarPedido é fallback
      const etapa = String(statusPedido?.etapa || cab.etapa || info.cEtapa || '').trim()
      // Nome customizado da etapa na DMS (ListarEtapasFaturamento)
      const etapaNome = etapaNomes.get(etapa) || ''
      const rastreio = tr.codigo_rastreio || cab.codigo_rastreio || ''
      // NF real: vem de StatusPedido.ListaNfe[0].numero_nfe (os campos
      // infoCadastro.nNumeroNF/cabecalho.numero_nf não existem na API)
      const nfLista = Array.isArray(statusPedido?.ListaNfe) ? statusPedido.ListaNfe : []
      const nf = nfLista.length > 0 && nfLista[0]?.numero_nfe ? String(nfLista[0].numero_nfe) : ''
      const dataFat = brToIso(nfLista[0]?.data_fatura || info.dDataFaturamento || info.dDtFat || '')
      const dataPrev = brToIso(cab.data_previsao || '')
      // Pedido cancelado no Omie mantém a etapa original (ex.: 60 faturado) —
      // o cancelamento vem em infoCadastro.cancelado/denegado ou StatusPedido.cancelada, não na etapa.
      const cancelado = CANCELADO(etapa) || info.cancelado === 'S' || info.denegado === 'S' || statusPedido?.cancelada === 'S'

      // Status canônico do pedido no CRM — derivado do NOME da etapa (fallback: código)
      const canonico = resolveOmieStatusCanonico(etapa, etapaNome)
      const followUpStatus = mapEtapaFollowUp(etapa, etapaNome)
      const amostraStatus = mapEtapaAmostra(etapa, etapaNome)
      const omieStatusLabel = cancelado ? 'cancelado' : (canonico || pedido.omie_status || 'enviado')

      // 1) Atualizar o pedido no CRM
      const pedUpdates: Record<string, any> = {}
      if (omieStatusLabel !== pedido.omie_status) pedUpdates.omie_status = omieStatusLabel
      if (etapa) pedUpdates.omie_etapa = etapa
      if (etapaNome) pedUpdates.omie_etapa_nome = etapaNome
      if (nf) pedUpdates.omie_nota_fiscal = nf
      if (cancelado && pedido.status !== 'cancelado') pedUpdates.status = 'cancelado'
      if (Object.keys(pedUpdates).length > 0) {
        const { error: e1 } = await supabase.from('pedidos').update(pedUpdates).eq('id', pedido.id)
        if (e1) throw new Error(`pedido: ${e1.message}`)
      }
      // Fase 1: guarda o faturamento no próprio pedido para cálculo de lead time.
      // Update separado porque a coluna pode ainda não existir antes da migração.
      if (dataFat) {
        await supabase.from('pedidos').update({ data_faturamento: dataFat }).eq('id', pedido.id)
      }

      // 2) Atualizar o card do cliente vinculado ao pedido
      if (pedido.cliente_id) {
        const { data: cli } = await supabase
          .from('clientes')
          .select('id, etapa, status_follow_up, status_amostra, omie_status_logistico, omie_codigo_rastreio, omie_nota_fiscal, omie_data_faturamento, vendedor_id')
          .eq('id', pedido.cliente_id)
          .maybeSingle()

        if (cli) {
          const isAmostra = pedido.tipo === 'bonificacao' && cli.etapa === 'amostra'
          const novoStatus = cancelado
            ? (isAmostra ? null : 'cancelado') // card mostra "Cancelado (Omie)" em vez de status obsoleto
            : (isAmostra ? amostraStatus : followUpStatus)

          const cliUpdates: Record<string, any> = {}
          if (etapa && etapa !== cli.omie_status_logistico) cliUpdates.omie_status_logistico = etapa
          if (rastreio && rastreio !== cli.omie_codigo_rastreio) cliUpdates.omie_codigo_rastreio = rastreio
          if (nf && nf !== cli.omie_nota_fiscal) cliUpdates.omie_nota_fiscal = nf
          if (dataFat && dataFat !== cli.omie_data_faturamento) cliUpdates.omie_data_faturamento = dataFat
          if (dataPrev) cliUpdates.data_entrega_prevista = dataPrev
          if (novoStatus && novoStatus !== (isAmostra ? cli.status_amostra : cli.status_follow_up)) {
            if (isAmostra) cliUpdates.status_amostra = novoStatus
            else cliUpdates.status_follow_up = novoStatus
          }

          if (Object.keys(cliUpdates).length > 0) {
            const { error: e2 } = await supabase.from('clientes').update(cliUpdates).eq('id', cli.id)
            if (e2) throw new Error(`cliente: ${e2.message}`)

            // Notificação + tarefa de satisfação ao entregar
            const labelField = isAmostra ? 'status_amostra' : 'status_follow_up'
            if (cliUpdates[labelField]) {
              const { data: cliFull } = await supabase.from('clientes').select('razao_social').eq('id', cli.id).single()
              const label = novoStatus === 'entregue' ? 'Entregue' : novoStatus === 'expedido' ? 'Expedido' : novoStatus === 'faturado' ? 'Faturado' : novoStatus
              try {
                await supabase.from('notificacoes').insert({
                  tipo: novoStatus === 'entregue' ? 'success' : 'info',
                  titulo: `📦 ${isAmostra ? 'Amostra' : 'Pedido'} ${label}`,
                  mensagem: `${cliFull?.razao_social || 'Cliente'}: ${label}${nf ? ` (NF ${nf})` : ''} — status real do Omie.`,
                  cliente_id: cli.id, vendedor_id: cli.vendedor_id || null,
                  lida: false, created_at: new Date().toISOString(),
                })
              } catch { /* non-critical */ }
              if (novoStatus === 'entregue' && !isAmostra) {
                // Pesquisa de satisfação via WhatsApp SAC (não bloqueia o sync)
                import('../sac.js').then(({ enviarPesquisaSac }) =>
                  enviarPesquisaSac(pedido.id, cli.id, pedido.numero)
                ).catch(err => log.warn({ err, pedidoId: pedido.id }, 'SAC: falha ao disparar pesquisa'))
                try {
                  // Chave master: satisfação pós-entrega é tarefa autônoma do sync.
                  // Com a chave OFF não cria a tarefa; a pesquisa SAC/notificação acima continuam ativas.
                  if (await geracaoAutomaticaTarefasAtiva()) {
                    const { data: existente } = await supabase
                      .from('tarefas')
                      .select('id')
                      .eq('cliente_id', cli.id)
                      .ilike('titulo', 'Coletar satisfação:%')
                      .in('status', ['pendente', 'em_andamento'])
                      .limit(1)
                    if (!existente || existente.length === 0) {
                      await supabase.from('tarefas').insert({
                        titulo: `Coletar satisfação: ${cliFull?.razao_social || 'cliente'}`,
                        descricao: 'Pedido entregue — coletar feedback de satisfação do cliente.',
                        cliente_id: cli.id, vendedor_id: cli.vendedor_id || null,
                        tipo: 'ligacao', objetivo: 'pos_venda', origem: 'automatica', criado_por: 'Automação',
                        prioridade: 'alta', status: 'pendente',
                        data: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                      })
                    }
                  }
                } catch { /* non-critical */ }
              }
            }
          }
        }
      }

      atualizados++
      log.info({ pedidoId: pedido.id, omie: pedido.omie_codigo, etapa, nf, rastreio }, 'syncOmieLogistics: pedido sincronizado')
    } catch (err: any) {
      erros.push({ pedidoId: pedido.id, erro: err.message })
      log.error({ err, pedidoId: pedido.id }, 'syncOmieLogistics: erro ao processar pedido')
    }
  }

  log.info({ atualizados, naoEncontrados, erros: erros.length, total: pedidos.length }, 'syncOmieLogistics: concluído')
  return { atualizados, semPedidoOmie: 0, naoEncontrados, erros }
}
