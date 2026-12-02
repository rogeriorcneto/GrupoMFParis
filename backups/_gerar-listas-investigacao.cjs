// Gera as listas P1-P6 somente com leituras do banco/backups/planilha.
// Uso: node backups/_gerar-listas-investigacao.cjs
const fs = require('fs')
const path = require('path')
const xlsx = require('../backend/node_modules/xlsx')
require('../backend/node_modules/dotenv').config({ path: path.join(__dirname, '../backend/.env') })
const { createClient } = require('../backend/node_modules/@supabase/supabase-js')

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
const dir = __dirname
const PLAN = 'C:/Users/Rogério/Downloads/CARTEIRA_VENDA_COMPILADA_22-11-2026 (version 1) DISTRIBUIDA.xlsx'

const readJson = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const writeJson = (name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2))
const writeMd = (name, text) => fs.writeFileSync(path.join(dir, name), text)
const digits = s => String(s || '').replace(/\D/g, '')
const esc = v => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
const fmtDoc = d => {
  const x = digits(d)
  if (x.length === 14) return x.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  if (x.length === 11) return x.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  return String(d || '')
}
const fmtDate = d => d ? String(d).slice(0, 10) : '—'
const money = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
function table(headers, rows) {
  return [
    '| ' + headers.join(' | ') + ' |',
    '| ' + headers.map(() => '---').join(' | ') + ' |',
    ...rows.map(r => '| ' + r.map(esc).join(' | ') + ' |')
  ].join('\n')
}
async function fetchAll(tableName, select, orderCol = 'id') {
  const rows = []
  for (let from = 0; ; from += 1000) {
    let q = sb.from(tableName).select(select).range(from, from + 999)
    if (orderCol) q = q.order(orderCol)
    const { data, error } = await q
    if (error) throw new Error(`${tableName}: ${error.message}`)
    rows.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return rows
}
const normNome = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/s+/g, ' ').trim()

;(async () => {
  const geradoEm = new Date().toISOString()
  const arquivos = []

  // Dados compartilhados, somente leitura
  const clientesAll = await fetchAll('clientes', 'id,razao_social,nome_fantasia,cnpj,cpf,etapa,vendedor_id,arquivado_duplicata,motivo_perda,categoria_perda,data_perda,ciclo_numero,data_entrada_etapa,produtos_homologados,lote_importacao,atualizado_em')
  const vendedoresAll = await fetchAll('vendedores', 'id,nome,ativo')
  const produtosAll = await fetchAll('produtos', 'id,nome,sku')
  const vendNome = new Map(vendedoresAll.map(v => [Number(v.id), v.nome]))
  const clienteById = new Map(clientesAll.map(c => [Number(c.id), c]))
  const clientesPorDoc = new Map()
  for (const c of clientesAll) {
    for (const campo of [c.cnpj, c.cpf]) {
      const d = digits(campo)
      if (!d) continue
      if (!clientesPorDoc.has(d)) clientesPorDoc.set(d, [])
      clientesPorDoc.get(d).push(c)
    }
  }
  const principalPorDoc = doc => {
    const arr = (clientesPorDoc.get(doc) || []).filter(c => !c.arquivado_duplicata)
    return arr.sort((a, b) => Number(b.id) - Number(a.id))[0] || null
  }

  // P1 — 119 cancelados versus selo de 114
  {
    const backup = readJson('backup-item3-pedidos-falha-omie-2026-12-01T01-45-32.json')
    const lista = readJson('item3-lista-cancelados-2026-12-01T01-45-32.json')
    const listaPorNumero = new Map(lista.map(x => [x.numero, x]))
    const pedidos = backup.pedidos
    const dentroSelo = pedidos.filter(p => p.status === 'confirmado' && !p.omie_codigo && !!p.omie_erro)
    const extras = pedidos.filter(p => p.status === 'confirmado' && !!p.omie_codigo && !!p.omie_erro)
      .sort((a, b) => a.numero.localeCompare(b.numero))
      .map(p => {
        const l = listaPorNumero.get(p.numero) || {}
        return {
          pedidoId: p.id,
          numero: p.numero,
          cliente: l.cliente || null,
          vendedor: l.vendedor || null,
          tipo: p.tipo,
          valor: Number(p.total_valor || 0),
          kg: Number(l.kg || 0),
          dataCriacao: p.data_criacao,
          statusAntesDoCancelamento: p.status,
          omieCodigo: p.omie_codigo,
          omieNumero: p.omie_numero,
          erro: p.omie_erro,
          porQueEntrou: 'Tinha omie_erro preenchido e status confirmado, então foi capturado pelo WHERE amplo do item 3; mas já tinha omie_codigo/omie_numero, por isso não entrava no selo de falhas.'
        }
      })
    const outrosForaDoSelo = pedidos.filter(p => !(p.status === 'confirmado' && !p.omie_codigo && !!p.omie_erro) && !extras.some(e => e.pedidoId === p.id))
    const out = {
      geradoEm,
      fontes: [
        'backups/backup-item3-pedidos-falha-omie-2026-12-01T01-45-32.json',
        'backups/item3-lista-cancelados-2026-12-01T01-45-32.json',
        'frontend/src/components/views/AprovacaoView.tsx:194-195',
        'backend/scripts/_item3-backup-e-cancelar.cjs:19',
        'backend/scripts/_verifica_falhas114.cjs:5-6',
        'backend/scripts/_fix119.cjs',
        'backups/backup-fix119-pre-2026-12-01T14-26-28.json'
      ],
      criterioSeloOriginal: "status='confirmado' AND omie_codigo IS NULL AND omie_erro IS NOT NULL",
      criterioUsadoNoCancelamento: "omie_erro IS NOT NULL AND status NOT IN ('cancelado','recusado')",
      totais: {
        canceladosPeloItem3: pedidos.length,
        dentroDoSeloOriginal: dentroSelo.length,
        aMaisPorJaTerOmieCodigo: extras.length,
        outrosForaDoSelo: outrosForaDoSelo.length
      },
      conclusao: 'Foram exatamente 5 a mais, e são exatamente os 5 pedidos que já possuíam omie_codigo/omie_numero. Não há outra categoria de diferença: 114 sem código Omie + 5 com código Omie = 119.',
      cincoAMais: extras
    }
    writeJson('p1-cancelados-5-a-mais.json', out)
    const md = `# P1 — Os 5 cancelados a mais no item 3\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Resposta curta\n\n` +
      `O selo/contagem de falhas do Omie era **114** porque usa: \`status='confirmado' + sem omie_codigo + com omie_erro\` (` + '`frontend/src/components/views/AprovacaoView.tsx:194-195`' + `). ` +
      `O cancelamento do item 3 usou um filtro mais amplo: \`omie_erro IS NOT NULL AND status NOT IN ('cancelado','recusado')\` (` + '`backend/scripts/_item3-backup-e-cancelar.cjs:19`' + `), sem exigir \`omie_codigo IS NULL\`.\n\n` +
      `Assim, entraram **5 pedidos que já tinham sido enviados ao Omie** e por isso tinham \`omie_codigo\`/\`omie_numero\`, mas que também tinham \`omie_erro\` com a mensagem “já foi enviado ao Omie”. A partição do backup confirma: **114 sem código Omie + 5 com código Omie = 119**. Não há nenhum outro tipo de diferença.\n\n` +
      `## Lista dos 5\n\n` +
      table(['Pedido', 'ID', 'Cliente', 'Vendedor', 'Tipo', 'Valor', 'Kg', 'Código Omie', 'Nº Omie', 'Erro registrado', 'Por que entrou'],
        extras.map(x => [x.numero, x.pedidoId, x.cliente, x.vendedor, x.tipo, money(x.valor), num(x.kg), x.omieCodigo, x.omieNumero, x.erro, x.porQueEntrou])) +
      `\n\n## Observação\n\nOs 5 não eram “falhas pendentes” no sentido do selo: o erro informa justamente que uma tentativa posterior esbarrou no fato de o pedido já ter sido enviado. Eles foram cancelados porque a query operacional do item 3 não repetiu a condição \`omie_codigo IS NULL\` do selo.\n\n` +
      `## Papel do _fix119.cjs\n\n` + '`backend/scripts/_fix119.cjs`' + ` não participou da escolha dos 119: ele apenas releu a lista já cancelada, gravou backup e corrigiria para \`cancelado\` quem ainda estivesse \`recusado\`. No backup dele os 119 já constam como cancelados; portanto ele não explica a diferença 119-vs-114. A diferença nasce no filtro do item 3.\n`
    writeMd('p1-cancelados-5-a-mais.md', md)
    arquivos.push('backups/p1-cancelados-5-a-mais.json', 'backups/p1-cancelados-5-a-mais.md')
  }

  // P2 — trocas de vendedor simuladas x executadas
  {
    const sim = readJson('item28-relatorio-simulacao.json').mudancasVendedor.lista
    const final = readJson('itemE-piloto-2026-12-01T03-29-38.json')
    const piloto = readJson('itemE-piloto-2026-12-01T03-02-33.json')
    const full = final.detalhe.mudancaVendedor
    const pilotChanges = piloto.detalhe.mudancaVendedor
    const simDocs = new Set(sim.map(x => x.doc))
    const fullDocs = new Set(full.map(x => x.doc))
    const naoSimuladas = full.filter(x => !simDocs.has(x.doc)).map(x => {
      const principal = principalPorDoc(x.doc)
      return {
        ...x,
        cnpjFormatado: fmtDoc(x.doc),
        cardIdProvavel: principal?.id || null,
        explicacao: 'Não estava na simulação porque o destino era Banco de Clientes; a simulação só considerava troca quando o titular da planilha era diferente de Banco de Clientes.'
      }
    })
    const simuladasMasJaFeitasNoPiloto = sim.filter(x => !fullDocs.has(x.doc)).map(x => ({
      ...x,
      cnpjFormatado: fmtDoc(x.doc),
      explicacao: 'Estava na simulação, mas já tinha sido executada no piloto de Ítalo/Samara antes da rodada completa; por isso não reaparece no relatório de 105 trocas da rodada completa.'
    }))
    const { count: notasTrocaCount, error: notasErr } = await sb.from('interacoes')
      .select('id', { count: 'exact', head: true })
      .eq('tipo', 'nota').eq('assunto', 'Troca de vendedor titular').ilike('descricao', '%[LOTE:CARTEIRA1911]%')
    if (notasErr) throw new Error('interacoes: ' + notasErr.message)
    const out = {
      geradoEm,
      fontes: [
        'backups/item28-relatorio-simulacao.json',
        'backups/itemE-piloto-2026-12-01T03-02-33.json',
        'backups/itemE-piloto-2026-12-01T03-29-38.json',
        'backend/scripts/_item28-simulacao.cjs:101-108',
        'backend/scripts/_importar-carteira-completo.cjs:168-180',
        'tabela interacoes (somente contagem/verificação)'
      ],
      totais: {
        trocasNaSimulacao: sim.length,
        trocasNaRodadaCompleta: full.length,
        diferencaNumerica105Menos82: full.length - sim.length,
        trocasExecutadasQueNaoEstavamNaSimulacao: naoSimuladas.length,
        trocasSimuladasMasJaExecutadasNoPiloto: simuladasMasJaFeitasNoPiloto.length,
        notasTrocaVendedorComLoteCarteira1911NoBanco: notasTrocaCount
      },
      reconciliacao: 'Não existe uma lista row-a-row de exatamente 23: 105 - 82 = 23 é apenas a diferença líquida. A composição real é +26 trocas para Banco de Clientes que a simulação omitia, menos 3 trocas simuladas que já haviam sido executadas no piloto e por isso não foram repetidas na rodada completa. 26 - 3 = 23. No histórico há 108 notas (105 da rodada completa + 3 do piloto).',
      porQueNaoEstavamNaSimulacao: 'A simulação tem a condição tit !== Banco de Clientes antes de registrar mudança; logo ela nunca simulava transferências cujo destino fosse o Banco de Clientes. A execução não repetiu essa restrição: ela compara vendedor atual com titular da planilha, inclusive quando o titular é Banco de Clientes (vendedor_id null).',
      ondeFicamRegistradas: 'Não há tabela de transferências no fluxo da importação. Cada troca vira uma interação/nota com assunto “Troca de vendedor titular” e descrição iniciada por [LOTE:CARTEIRA1911]; o campo clientes.vendedor_id é atualizado.',
      trocasNaoSimuladas: naoSimuladas,
      compensacoesDoPiloto: simuladasMasJaFeitasNoPiloto
    }
    writeJson('p2-trocas-vendedor-diferencas.json', out)
    const md = `# P2 — Trocas de vendedor não simuladas\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Reconciliação importante\n\n` +
      `A simulação aprovada tinha **82** trocas e a rodada completa registrou **105**. A diferença aritmética é **23**, mas ela não corresponde a uma lista direta de 23 linhas. A composição real é:\n\n` +
      `- **26 trocas executadas que não estavam na simulação** — todas com destino **Banco de Clientes**;\n` +
      `- **3 trocas que estavam na simulação**, mas já tinham sido feitas no piloto Ítalo/Samara e não foram repetidas na rodada completa;\n` +
      `- portanto: **26 - 3 = 23** de diferença líquida;\n` +
      `- no histórico do banco há **${notasTrocaCount} notas** de troca do lote (105 + 3).\n\n` +
      `## Por que as 26 não estavam na simulação\n\n` +
      `A simulação só registrava mudança se o titular da planilha **não fosse** “Banco de Clientes” (` + '`backend/scripts/_item28-simulacao.cjs:101`' + `). A execução compara o titular efetivo da planilha com o vendedor atual inclusive quando o destino é Banco de Clientes (` + '`backend/scripts/_importar-carteira-completo.cjs:168-180`' + `).\n\n` +
      `## As 26 trocas não simuladas\n\n` +
      table(['Cliente', 'CNPJ/CPF', 'Vendedor anterior', 'Destino executado', 'Card provável', 'Explicação'],
        naoSimuladas.map(x => [x.cliente, x.cnpjFormatado, x.de, x.para, x.cardIdProvavel || '—', x.explicacao])) +
      `\n\n## As 3 compensações do piloto\n\n` +
      table(['Cliente', 'CNPJ/CPF', 'Vendedor anterior', 'Destino', 'Card', 'Explicação'],
        simuladasMasJaFeitasNoPiloto.map(x => [x.cliente, x.cnpjFormatado, x.de, x.para, x.cardId, x.explicacao])) +
      `\n\n## Onde ficaram registradas\n\n` +
      `Não há tabela específica de transferências nesse fluxo. A importação atualiza \`clientes.vendedor_id\` e grava uma nota em \`interacoes\` com assunto **Troca de vendedor titular** e descrição \`[LOTE:CARTEIRA1911] ...\`.\n`
    writeMd('p2-trocas-vendedor-diferencas.md', md)
    arquivos.push('backups/p2-trocas-vendedor-diferencas.json', 'backups/p2-trocas-vendedor-diferencas.md')
  }

  // P3 — item 8 / Banco de Prospectos
  {
    const lista = readJson('item8-lista-2026-12-01T02-14-27.json')
    const backup = readJson('backup-item8-inativos-2026-12-01T02-14-27.json')
    const backupById = new Map(backup.cards.map(x => [Number(x.id), x]))
    const rows = lista.map(x => {
      const antes = backupById.get(Number(x.id)) || {}
      const atual = clienteById.get(Number(x.id)) || null
      const migradoNoItem8 = antes.arquivado_duplicata !== true
      let situacaoAtualResumo
      if (!atual) situacaoAtualResumo = 'não encontrado'
      else if (atual.etapa === 'inativo' && atual.arquivado_duplicata) situacaoAtualResumo = 'ficou em Inativos por estar arquivado como duplicata'
      else if (atual.etapa === 'prospecção' && atual.vendedor_id == null) situacaoAtualResumo = 'está no Banco de Prospectos hoje'
      else if (atual.etapa === 'prospecção' && atual.vendedor_id != null) situacaoAtualResumo = 'foi para prospecção no item 8, mas hoje já tem vendedor atribuído'
      else situacaoAtualResumo = `está em ${atual.etapa}`
      return {
        id: Number(x.id),
        cliente: x.cliente,
        vendedorAntesId: antes.vendedor_id ?? null,
        vendedorAntes: antes.vendedor_id != null ? vendNome.get(Number(antes.vendedor_id)) || String(antes.vendedor_id) : 'Banco/sem vendedor',
        arquivadoDuplicataAntes: antes.arquivado_duplicata === true,
        migradoNoItem8,
        etapaAtual: atual?.etapa || null,
        vendedorAtualId: atual?.vendedor_id ?? null,
        vendedorAtual: atual?.vendedor_id != null ? vendNome.get(Number(atual.vendedor_id)) || String(atual.vendedor_id) : null,
        arquivadoDuplicataAtual: atual?.arquivado_duplicata === true,
        situacaoAtualResumo,
        atualizadoEm: atual?.atualizado_em || null
      }
    })
    const migrados = rows.filter(x => x.migradoNoItem8)
    const ficaram = rows.filter(x => !x.migradoNoItem8)
    const aindaBanco = migrados.filter(x => x.etapaAtual === 'prospecção' && x.vendedorAtualId == null)
    const depoisComVendedor = migrados.filter(x => x.etapaAtual === 'prospecção' && x.vendedorAtualId != null)
    const out = {
      geradoEm,
      fontes: ['backups/item8-lista-2026-12-01T02-14-27.json', 'backups/backup-item8-inativos-2026-12-01T02-14-27.json', 'backend/scripts/_item8-inativos.cjs:11-20', 'consulta atual à tabela clientes'],
      totais: {
        cardsInativosNoBackup: rows.length,
        migradosPeloItem8: migrados.length,
        ficaramEmInativos: ficaram.length,
        migradosQueAindaEstaoSemVendedorEmProspeccaoHoje: aindaBanco.length,
        migradosQueDepoisReceberamVendedor: depoisComVendedor.length
      },
      conclusao: 'O item 8 migrou de fato 61 cards para prospecção sem vendedor. Os 3 que ficaram eram duplicatas arquivadas e foram deliberadamente excluídos pelo filtro arquivado_duplicata IS NOT TRUE. Na consulta atual, 56 dos 61 ainda estão em prospecção sem vendedor; 5 continuam em prospecção, mas já receberam vendedor em operações posteriores.',
      ficaramEmInativos: ficaram,
      migradosQueDepoisReceberamVendedor: depoisComVendedor,
      listaCompleta: rows
    }
    writeJson('p3-item8-banco-prospectos.json', out)
    const md = `# P3 — Item 8: cards para o Banco de Prospectos\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Resumo\n\n` +
      `- Cards em \`inativo\` no backup: **${rows.length}**\n` +
      `- Migrados de fato pelo item 8 para \`prospecção\` sem vendedor: **${migrados.length}**\n` +
      `- Ficaram em \`inativo\`: **${ficaram.length}**\n` +
      `- Dos migrados, ainda estão hoje em prospecção sem vendedor (Banco de Prospectos): **${aindaBanco.length}**\n` +
      `- Dos migrados, estão em prospecção mas já receberam vendedor depois: **${depoisComVendedor.length}**\n\n` +
      `## Os 3 que ficaram\n\n` +
      table(['ID', 'Cliente', 'Etapa atual', 'Vendedor atual', 'Por que ficaram'],
        ficaram.map(x => [x.id, x.cliente, x.etapaAtual, x.vendedorAtual || '—', 'Já estavam marcados como arquivado_duplicata=true; o UPDATE do item 8 excluía duplicatas arquivadas.'])) +
      `\n\n## Migrados que hoje não estão mais “sem vendedor”\n\n` +
      table(['ID', 'Cliente', 'Etapa atual', 'Vendedor atual', 'Observação'],
        depoisComVendedor.map(x => [x.id, x.cliente, x.etapaAtual, x.vendedorAtual, 'O item 8 os migrou, mas operação posterior atribuiu titular.'])) +
      `\n\n## Lista completa dos 64 cards avaliados\n\n` +
      table(['ID', 'Cliente', 'Migrado no item 8?', 'Etapa atual', 'Vendedor atual', 'Situação atual'],
        rows.map(x => [x.id, x.cliente, x.migradoNoItem8 ? 'sim' : 'não', x.etapaAtual || '—', x.vendedorAtual || '—', x.situacaoAtualResumo])) + `\n`
    writeMd('p3-item8-banco-prospectos.md', md)
    arquivos.push('backups/p3-item8-banco-prospectos.json', 'backups/p3-item8-banco-prospectos.md')
  }

  // P4 — homologados ligados por correspondência de nome
  {
    const skuPorNome = new Map()
    const prodPorSku = new Map()
    for (const p of produtosAll) {
      if (!p.sku) continue
      const key = normNome(p.nome)
      if (!skuPorNome.has(key)) skuPorNome.set(key, String(p.sku))
      prodPorSku.set(String(p.sku), p)
    }
    const wb = xlsx.readFile(PLAN)
    const rowsXls = xlsx.utils.sheet_to_json(wb.Sheets['CARTEIRA'], { defval: '', raw: true })
    const blankCompradas = rowsXls.filter(r => String(r['CÓD. PRODUTO'] || '').trim() === '' && String(r['1ª COMPRA DO ITEM'] || '').trim() !== '')
    const semMatchNomes = new Set()
    const cand = new Map()
    for (const r of blankCompradas) {
      const nomePlan = String(r['PRODUTO'] || '').trim()
      const sku = skuPorNome.get(normNome(nomePlan))
      const doc = digits(r['CNPJ / CPF'])
      if (!sku) { semMatchNomes.add(nomePlan); continue }
      if (!doc) continue
      const key = `${doc}|${sku}`
      if (!cand.has(key)) {
        const prod = prodPorSku.get(String(sku))
        cand.set(key, {
          clientePlanilha: String(r['CLIENTE'] || '').trim(),
          doc,
          cnpjFormatado: fmtDoc(doc),
          produtoPlanilha: nomePlan,
          produtoCrmId: prod?.id || null,
          produtoCrm: prod?.nome || null,
          skuLigado: String(sku),
          linhasPlanilha: 0
        })
      }
      cand.get(key).linhasPlanilha++
    }
    const correspondencias = [...cand.values()].map(x => {
      const principal = principalPorDoc(x.doc)
      const hom = Array.isArray(principal?.produtos_homologados) ? principal.produtos_homologados : []
      const entrada = hom.find(h => String(h.sku) === String(x.skuLigado)) || null
      return {
        ...x,
        clienteId: principal?.id || null,
        clienteCrm: principal?.razao_social || null,
        presenteEmProdutosHomologados: !!entrada,
        entradaHomologado: entrada,
        criterio: 'linha sem CÓD. PRODUTO; SKU obtido por igualdade exata do nome após normalização de acentos/caixa'
      }
    }).sort((a, b) => a.clientePlanilha.localeCompare(b.clientePlanilha) || a.produtoPlanilha.localeCompare(b.produtoPlanilha))
    const out = {
      geradoEm,
      fontes: [PLAN, 'backend/scripts/_importar-carteira-completo.cjs:105-119', 'backend/scripts/_importar-carteira-completo.cjs:199-207', 'consulta atual às tabelas produtos/clientes'],
      logicaDeMatching: 'Somente linhas compradas com CÓD. PRODUTO vazio. O script monta skuPorNome com os produtos do CRM e busca o nome da planilha normalizado (sem acentos, maiúsculas, trim). Não é fuzzy matching nem similaridade aproximada: é igualdade exata após normalização.',
      totais: {
        linhasCompradasSemCodigoNaPlanilha: blankCompradas.length,
        correspondenciasClienteProdutoLigadas: correspondencias.length,
        clientesDistintos: new Set(correspondencias.map(x => x.doc)).size,
        produtosDistintosLigados: new Set(correspondencias.map(x => x.skuLigado)).size,
        nomesSemCodigoQueNaoCasaramENaoForamLigados: semMatchNomes.size,
        correspondenciasConfirmadasNoCadastroAtual: correspondencias.filter(x => x.presenteEmProdutosHomologados).length
      },
      correspondencias,
      nomesSemCodigoSemMatch: [...semMatchNomes].sort()
    }
    writeJson('p4-homologados-match-nome.json', out)
    const md = `# P4 — Homologados vinculados por correspondência de nome\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Lógica encontrada\n\n` +
      `A importação só usou nome quando a linha comprada estava **sem \`CÓD. PRODUTO\`**. Nesse caso buscou o nome no catálogo do CRM após normalização de acentos/caixa (` + '`backend/scripts/_importar-carteira-completo.cjs:105-119`' + `). Não foi fuzzy matching: foi igualdade exata depois da normalização. Os vínculos foram gravados em \`clientes.produtos_homologados\` com \`lote=CARTEIRA1911\` (` + '`linhas 199-207`' + `).\n\n` +
      `## Totais\n\n` +
      `- Linhas compradas sem código na planilha: **${blankCompradas.length}**\n` +
      `- Correspondências cliente+produto efetivamente ligadas por nome: **${correspondencias.length}**\n` +
      `- Clientes distintos: **${new Set(correspondencias.map(x => x.doc)).size}**\n` +
      `- Produtos distintos ligados: **${new Set(correspondencias.map(x => x.skuLigado)).size}**\n` +
      `- Confirmadas no cadastro atual: **${correspondencias.filter(x => x.presenteEmProdutosHomologados).length}**\n` +
      `- Nomes sem código que não casaram e não foram ligados: **${semMatchNomes.size}**\n\n` +
      `## Lista completa para conferência\n\n` +
      table(['Cliente (planilha)', 'CNPJ/CPF', 'Card CRM', 'Produto na planilha', 'Produto do CRM ligado', 'SKU ligado', 'Presente hoje?'],
        correspondencias.map(x => [x.clientePlanilha, x.cnpjFormatado, `${x.clienteId || '—'} · ${x.clienteCrm || '—'}`, x.produtoPlanilha, x.produtoCrm, x.skuLigado, x.presenteEmProdutosHomologados ? 'sim' : 'não'])) + `\n`
    writeMd('p4-homologados-match-nome.md', md)
    arquivos.push('backups/p4-homologados-match-nome.json', 'backups/p4-homologados-match-nome.md')
  }

  // P5 — 12 exceções do item 7 em formato legível
  {
    const excecoes = readJson('item7-excecoes-2026-12-01T02-03-05.json')
    const varredura = readJson('item7-varredura-duplicados.json')
    const nums = excecoes.map(e => (e.erro.match(/PED-\d+/) || [])[0]).filter(Boolean)
    const { data: pedidosExc, error: pedExcErr } = await sb.from('pedidos').select('id,numero,cliente_id,status,tipo,total_valor,data_criacao').in('numero', nums)
    if (pedExcErr) throw new Error('pedidos excecoes: ' + pedExcErr.message)
    const pedIds = (pedidosExc || []).map(p => p.id)
    const { data: itensExc, error: itExcErr } = await sb.from('itens_pedido').select('id,pedido_id').in('pedido_id', pedIds.length ? pedIds : [-1])
    if (itExcErr) throw new Error('itens excecoes: ' + itExcErr.message)
    const qtdItens = new Map()
    for (const it of itensExc || []) qtdItens.set(it.pedido_id, (qtdItens.get(it.pedido_id) || 0) + 1)
    const ordem = { negociacao: 5, proposta: 4, amostra: 3, 'prospecção': 2, leads: 1 }
    const lista = excecoes.map(e => {
      const grupo = varredura.find(g => g.cliente === e.cliente)
      const cardsOrdenados = grupo ? [...grupo.cards].sort((a, b) => {
        const d = (ordem[b.etapa] || 0) - (ordem[a.etapa] || 0)
        if (d !== 0) return d
        const ha = a.pedidos + a.propostas + a.tarefas
        const hb = b.pedidos + b.propostas + b.tarefas
        if (hb !== ha) return hb - ha
        return (b.vendedor ? 1 : 0) - (a.vendedor ? 1 : 0)
      }) : []
      const ficaRef = cardsOrdenados[0] || null
      const saiRef = cardsOrdenados.find(c => String(c.id) === String(e.card)) || null
      const ficaAtual = ficaRef ? clienteById.get(Number(ficaRef.id)) : null
      const saiAtual = clienteById.get(Number(e.card))
      const numeroPedido = (e.erro.match(/PED-\d+/) || [])[0]
      const ped = (pedidosExc || []).find(p => p.numero === numeroPedido)
      return {
        cliente: e.cliente,
        doc: grupo?.doc || null,
        cnpjFormatado: fmtDoc(grupo?.doc),
        cardQueSairia: {
          id: Number(e.card),
          etapaNaVarredura: e.etapa,
          ciclo: saiRef?.ciclo || null,
          etapaAtual: saiAtual?.etapa || null,
          vendedorAtual: saiAtual?.vendedor_id != null ? vendNome.get(Number(saiAtual.vendedor_id)) : null,
          arquivadoDuplicataAtual: saiAtual?.arquivado_duplicata === true,
          pedidosNaVarredura: saiRef?.pedidos ?? null,
          propostasNaVarredura: saiRef?.propostas ?? null,
          tarefasNaVarredura: saiRef?.tarefas ?? null
        },
        cardQueFicaria: ficaRef ? {
          id: Number(ficaRef.id),
          etapaNaVarredura: ficaRef.etapa,
          ciclo: ficaRef.ciclo,
          etapaAtual: ficaAtual?.etapa || null,
          vendedorAtual: ficaAtual?.vendedor_id != null ? vendNome.get(Number(ficaAtual.vendedor_id)) : null,
          arquivadoDuplicataAtual: ficaAtual?.arquivado_duplicata === true
        } : null,
        pedidoBloqueante: ped ? {
          id: ped.id,
          numero: ped.numero,
          status: ped.status,
          tipo: ped.tipo,
          valor: Number(ped.total_valor || 0),
          dataCriacao: ped.data_criacao,
          quantidadeItensAtual: qtdItens.get(ped.id) || 0
        } : { numero: numeroPedido || null },
        motivoLegivel: 'O merge automático tentou transferir os vínculos em transação, mas o pedido bloqueante não tem nenhum item em itens_pedido. A trava de integridade impediu o UPDATE de pedidos; a transação foi revertida e o card duplicado não pôde ser encerrado automaticamente.',
        erroOriginal: e.erro
      }
    })
    const out = {
      geradoEm,
      fontes: ['backups/item7-excecoes-2026-12-01T02-03-05.json', 'backups/item7-varredura-duplicados.json', 'backend/scripts/_item7-corrigir-v2.cjs:38-50', 'supabase/migrations/20261129000002_pedidos_integridade_atomica.sql:189-232', 'consulta atual a clientes/pedidos/itens_pedido'],
      total: lista.length,
      conclusaoComum: 'Nas 12 exceções, o pedido bloqueante está confirmado como bonificação e tem 0 itens. Por isso a trava de integridade impede mover o pedido de cliente; o rollback preserva os dois cards ativos.',
      excecoes: lista
    }
    writeJson('p5-item7-12-excecoes-legivel.json', out)
    const md = `# P5 — Item 7: as 12 exceções em forma legível\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Explicação comum\n\n` +
      `O script de deduplicação tentava migrar pedidos/propostas/tarefas/interações do card duplicado para o card principal dentro de uma transação (` + '`backend/scripts/_item7-corrigir-v2.cjs:38-50`' + `). Nessas 12 empresas, o primeiro passo falhou porque o pedido vinculado ao card que sairia **não possui nenhum item** em \`itens_pedido\`. A função \`pedido_integridade_erro\` retorna “pedido sem itens” e o trigger \`validar_pedido_integridade_trigger\` levanta exceção para pedidos enviados/confirmados (` + '`supabase/migrations/20261129000002_pedidos_integridade_atomica.sql:189-232`' + `). A operação sofreu rollback e nenhum merge foi feito.\n\n` +
      table(['Cliente', 'CNPJ', 'Card que sairia', 'Etapa atual dele', 'Card que ficaria', 'Etapa atual dele', 'Pedido bloqueante', 'Itens do pedido', 'Motivo'],
        lista.map(x => [
          x.cliente,
          x.cnpjFormatado,
          `${x.cardQueSairia.id} · ciclo ${x.cardQueSairia.ciclo || '—'}`,
          x.cardQueSairia.etapaAtual || x.cardQueSairia.etapaNaVarredura,
          x.cardQueFicaria ? `${x.cardQueFicaria.id} · ciclo ${x.cardQueFicaria.ciclo || '—'}` : '—',
          x.cardQueFicaria?.etapaAtual || x.cardQueFicaria?.etapaNaVarredura || '—',
          `${x.pedidoBloqueante.numero} · ${x.pedidoBloqueante.status || '—'} · ${x.pedidoBloqueante.tipo || '—'}`,
          x.pedidoBloqueante.quantidadeItensAtual ?? '—',
          x.motivoLegivel
        ])) + `\n\n## Estado atual\n\nTodos os pares continuam não arquivados e nas etapas originais (o card mais avançado em proposta e o duplicado em amostra), porque o rollback desfez a tentativa de merge.\n`
    writeMd('p5-item7-12-excecoes-legivel.md', md)
    arquivos.push('backups/p5-item7-12-excecoes-legivel.json', 'backups/p5-item7-12-excecoes-legivel.md')
  }

  // P6 — 26 duplicados encerrados como Perdido nos indicadores
  {
    const rel = readJson('item7-relatorio-2026-12-01T02-03-05.json')
    const ids = rel.map(x => Number(x.saiu.id))
    const atuais = new Map(clientesAll.filter(c => ids.includes(Number(c.id))).map(c => [Number(c.id), c]))
    const duplicados = rel.map(x => {
      const c = atuais.get(Number(x.saiu.id))
      return {
        cliente: x.cliente,
        doc: x.doc,
        cnpjFormatado: fmtDoc(x.doc),
        cardQueFicou: x.ficou,
        cardQueSaiu: x.saiu,
        etapaAtual: c?.etapa || null,
        motivoPerda: c?.motivo_perda || null,
        categoriaPerda: c?.categoria_perda || null,
        dataPerda: c?.data_perda || null,
        arquivadoDuplicata: c?.arquivado_duplicata === true,
        vendedorAtual: c?.vendedor_id != null ? vendNome.get(Number(c.vendedor_id)) : null
      }
    })
    const motivo = 'Duplicado — encerrado em 30/11'
    const comMotivo = clientesAll.filter(c => c.motivo_perda === motivo)
    const perdidosTodos = clientesAll.filter(c => c.etapa === 'perdido')
    const idsSet = new Set(ids)
    const varreduraP6 = readJson('item7-varredura-duplicados.json')
    const extrasComMotivo = comMotivo.filter(c => !idsSet.has(Number(c.id))).map(c => {
      const grupo = varreduraP6.find(g => (g.cards || []).some(card => String(card.id) === String(c.id)))
      const outro = grupo?.cards?.find(card => String(card.id) !== String(c.id))
      return {
        cliente: c.razao_social,
        doc: grupo?.doc || digits(c.cnpj || c.cpf),
        cnpjFormatado: fmtDoc(grupo?.doc || digits(c.cnpj || c.cpf)),
        cardQueFicou: outro ? { id: outro.id, etapa: outro.etapa } : null,
        cardQueSaiu: { id: String(c.id), etapa: grupo?.cards?.find(card => String(card.id) === String(c.id))?.etapa || null },
        etapaAtual: c.etapa,
        motivoPerda: c.motivo_perda,
        categoriaPerda: c.categoria_perda,
        dataPerda: c.data_perda,
        arquivadoDuplicata: c.arquivado_duplicata === true,
        observacao: 'Não está no relatório final de 26 porque foi processado na primeira execução interrompida das 02:02; consta no backup backup-item7-2026-12-01T02-02-10.json e foi pulado na segunda execução por já estar perdido.'
      }
    })
    const out = {
      geradoEm,
      fontes: [
        'backups/item7-relatorio-2026-12-01T02-03-05.json',
        'backend/scripts/_item7-corrigir-v2.cjs:43-49',
        'frontend/src/utils/relatoriosFase2.ts:289-297',
        'frontend/src/components/views/RelatoriosView.tsx:816-823',
        'frontend/src/components/views/RelatoriosView.tsx:908-925',
        'frontend/src/utils/relatoriosFase2.ts:889-905',
        'frontend/src/components/views/DashboardView.tsx:160,180-181,704-709',
        'backend/src/database.ts:473-485',
        'backend/src/ai-functions.ts:1054-1057,1123-1132'
      ],
      estadoAtual: {
        duplicadosNoRelatorioFinalItem7: duplicados.length,
        duplicadosExtrasProcessadosNaPrimeiraExecucao: extrasComMotivo.length,
        totalRealComMesmoMotivoNoBanco: comMotivo.length,
        aindaEtapaPerdidoRelatorio26: duplicados.filter(x => x.etapaAtual === 'perdido').length,
        comMotivoDuplicadoRelatorio26: duplicados.filter(x => x.motivoPerda === motivo).length,
        categoriaPerdaNulaRelatorio26: duplicados.filter(x => x.categoriaPerda == null).length,
        arquivadoDuplicataTrueRelatorio26: duplicados.filter(x => x.arquivadoDuplicata).length,
        documentosDistintosRelatorio26: new Set(duplicados.map(x => x.doc)).size,
        documentosDistintosIncluindoExtra: new Set(duplicados.concat(extrasComMotivo).map(x => x.doc)).size,
        totalClientesPerdidosNoBanco: perdidosTodos.length
      },
      resposta: 'Sim, entram nas contagens. Eles estão com etapa=perdido, motivo_perda preenchido, categoria_perda nula e arquivado_duplicata=false. Como os filtros dos indicadores removem apenas arquivado_duplicata (quando removem), mas não excluem motivo/categoria de duplicidade, esses cards aparecem como perdas e caem no motivo/categoria Outro. Achado adicional: além dos 26 do relatório final, há 1 card extra com o mesmo motivo (24532), processado na primeira execução interrompida; portanto o banco tem 27 cards com esse motivo, não 26.',
      impactos: [
        'Relatórios > Perdas: entram em cardsPerdidos e, por categoria_perda nula, inflam o grupo Outro.',
        'Relatórios > Perdidas (período): entram se data_perda estiver dentro do período; os 26 do relatório e o 1 extra têm data_perda=2026-12-01.',
        'Conversão do período: entram no conjunto de empresas perdidas usado no denominador ganhas ÷ (ganhas + perdidas), agrupados por empresa única. Como são 27 documentos distintos incluindo o extra, podem representar até +27 empresas perdidas no denominador.',
        'Dashboard clássico/IA: também contam como perdidos e como Outro; no Dashboard clássico a entrada no recorte depende primeiro de dataEntradaEtapa ou ultimaInteracao estar no período, pois o filtro não usa dataPerda.',
        'Não foram marcados arquivado_duplicata=true; portanto passam pelo filtro que exclui duplicatas arquivadas.'
      ],
      codigoDecisivo: [
        { arquivo: 'frontend/src/utils/relatoriosFase2.ts:296', trecho: 'clientesRaw.filter(c => !c.arquivadoDuplicata)', efeito: 'somente duplicatas arquivadas saem da consolidação; estes 26 não saem' },
        { arquivo: 'frontend/src/components/views/RelatoriosView.tsx:822', trecho: 'clientesProp.filter(c => !c.arquivadoDuplicata && ids.has(c.id))', efeito: 'mantém os 26 nos cards visíveis' },
        { arquivo: 'frontend/src/components/views/RelatoriosView.tsx:909-921', trecho: "filter(c => c.etapa === 'perdido'); categoriaPerda || 'outro'", efeito: 'conta como perda e classifica em Outro' },
        { arquivo: 'frontend/src/utils/relatoriosFase2.ts:889-895', trecho: "c.etapa !== 'perdido' ... dataPerda dentro da janela", efeito: 'inclui em Perdidas (período)' },
        { arquivo: 'frontend/src/utils/relatoriosFase2.ts:899-904', trecho: 'empresasPerdidasNoPeriodo entra no denominador da taxa de conversão', efeito: 'impacta conversão por empresa única' },
        { arquivo: 'frontend/src/components/views/DashboardView.tsx:181,704-709', trecho: "fc.filter(c => c.etapa === 'perdido')", efeito: 'dashboard clássico também conta, sem excluir motivo de duplicidade' },
        { arquivo: 'backend/src/ai-functions.ts:1124-1131', trecho: "clientes.filter(c => c.etapa === 'perdido' ...)", efeito: 'relatório de IA/backend também conta' }
      ],
      motivoUsadoNaDeduplicacao: motivo,
      duplicados,
      duplicadosForaDoRelatorioFinal: extrasComMotivo
    }
    writeJson('p6-item7-duplicados-indicadores.json', out)
    const md = `# P6 — Os 26 duplicados “Perdido” entram nos indicadores?\n\n` +
      `Gerado em: ${geradoEm}\n\n` +
      `## Resposta\n\n` +
      `**Sim, entram.** Os 26 cards do relatório final estão hoje com:\n\n` +
      `- \`etapa='perdido'\`\n` +
      `- \`motivo_perda='Duplicado — encerrado em 30/11'\`\n` +
      `- \`categoria_perda=null\`\n` +
      `- \`arquivado_duplicata=false\`\n` +
      `- \`data_perda=2026-12-01\`\n\n` +
      `A deduplicação encerrou assim em ` + '`backend/scripts/_item7-corrigir-v2.cjs:43-49`' + `. Como não marcou \`arquivado_duplicata=true\`, os indicadores não têm regra para excluí-los.\n\n` +
      `**Achado adicional:** o banco tem **${comMotivo.length}** cards com esse mesmo motivo, não só 26. O card extra é processado na primeira execução interrompida das 02:02 e ficou fora do relatório final porque a segunda execução o pulou por já estar perdido.\n\n` +
      `## Onde o código decide\n\n` +
      table(['Arquivo:linha', 'Regra', 'Efeito'],
        out.codigoDecisivo.map(x => [x.arquivo, '`' + x.trecho + '`', x.efeito])) +
      `\n\n## Impacto prático\n\n` +
      `- **Perdas / motivos de perda:** contam como cards perdidos; como \`categoria_perda\` está nula, entram em **Outro**.\n` +
      `- **Perdidas no período:** contam quando o período inclui **01/12/2026**.\n` +
      `- **Conversão do período:** entram no denominador \`ganhas ÷ (ganhas + perdidas)\`, mas agrupados por empresa única. São **${new Set(duplicados.concat(extrasComMotivo).map(x => x.doc)).size} documentos distintos** incluindo o extra, então podem representar até +${new Set(duplicados.concat(extrasComMotivo).map(x => x.doc)).size} empresas perdidas no denominador.\n` +
      `- **Dashboard clássico:** também não exclui motivo de duplicidade; porém o recorte de período é feito antes por \`dataEntradaEtapa\`/\`ultimaInteracao\`, não por \`dataPerda\`.\n` +
      `- **Relatório de IA/backend:** conta diretamente \`etapa='perdido'\` e agrupa categoria nula como **Outro**.\n\n` +
      `## Estado atual dos 26 do relatório final\n\n` +
      table(['Cliente', 'CNPJ/CPF', 'Card encerrado', 'Etapa atual', 'Motivo', 'Categoria', 'Data perda', 'Arquivado duplicata?'],
        duplicados.map(x => [x.cliente, x.cnpjFormatado, x.cardQueSaiu.id, x.etapaAtual, x.motivoPerda, x.categoriaPerda || 'Outro (nula)', x.dataPerda, x.arquivadoDuplicata ? 'sim' : 'não'])) +
      `\n\n## Extra com o mesmo motivo, fora do relatório final\n\n` +
      table(['Cliente', 'CNPJ/CPF', 'Card encerrado', 'Etapa atual', 'Motivo', 'Data perda', 'Observação'],
        extrasComMotivo.map(x => [x.cliente, x.cnpjFormatado, x.cardQueSaiu.id, x.etapaAtual, x.motivoPerda, x.dataPerda, x.observacao])) + `\n`
    writeMd('p6-item7-duplicados-indicadores.md', md)
    arquivos.push('backups/p6-item7-duplicados-indicadores.json', 'backups/p6-item7-duplicados-indicadores.md')
  }

  console.log(JSON.stringify({ ok: true, geradoEm, arquivos }, null, 2))
})().catch(e => {
  console.error('ERRO:', e.message)
  process.exit(1)
})
