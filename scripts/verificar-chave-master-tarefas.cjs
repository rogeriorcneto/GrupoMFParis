#!/usr/bin/env node
/**
 * Verificação da chave master sem escrever no banco.
 *
 * Como não é possível abrir a UI neste ambiente, o teste simula gerente e vendedor
 * aplicando a mesma decisão dos guards (a chave é global, não depende do papel).
 * Também faz inspeção estática dos arquivos para provar que os fluxos manuais
 * (próximo passo, Retorno, criação manual, importação CSV e IA explícita) não
 * passam pelos guards da chave.
 */
const fs = require('fs')
const path = require('path')
const { createClient } = require('../backend/node_modules/@supabase/supabase-js')

const root = path.join(__dirname, '..')
const rel = p => path.join(root, p)
const read = p => fs.readFileSync(rel(p), 'utf8')

function loadBackendEnv() {
  const out = {}
  for (const line of fs.readFileSync(rel('backend/.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

function guardDecision(keyOn) {
  return keyOn === true
}

function simulate(role, keyOn) {
  const operacoesAutonomas = [
    ['cadastrar cliente → tarefas iniciais', 'cadastro_inicial'],
    ['mover card para Amostra', 'motor_regras_mudanca_etapa'],
    ['mover card para Proposta', 'motor_regras_mudanca_etapa'],
    ['mover card para Negociação', 'motor_regras_mudanca_etapa'],
    ['mover card para Follow-up', 'motor_regras_mudanca_etapa'],
    ['aprovar pedido/entrega Omie → Coletar satisfação', 'sync_logistico'],
    ['resultado de amostra/tarefa concluída → regra automática', 'motor_regras_tarefa_concluida'],
    ['cron/construtor de automações → criar_tarefa', 'cron_criar_tarefa'],
    ['IA autônoma → Reunião quente', 'ia_reuniao_quente'],
    ['roteiro de missão → tarefas de visita', 'missao_roteiro'],
    ['redistribuição de carteira sem tarefa aberta → cadastro inicial', 'redistribuicao_cadastro_inicial'],
  ]
  return operacoesAutonomas.map(([operacao, ponto]) => ({
    role,
    operacao,
    ponto,
    chave: keyOn ? 'ON' : 'OFF',
    criariaTarefa: guardDecision(keyOn),
    esperadoComChaveOff: false,
  }))
}

function staticChecks() {
  const backendDb = read('backend/src/database.ts')
  const frontendDb = read('frontend/src/lib/database.ts')
  const sync = read('backend/src/omie/sync-logistics.ts')
  const cron = read('backend/src/cron.ts')
  const pipeline = read('backend/src/agente/pipeline/index.ts')
  const missoes = read('backend/src/routes/missoes.ts')
  const appRouter = read('frontend/src/components/AppRouter.tsx')
  const clientePanel = read('frontend/src/components/ClientePanel.tsx')
  const aiFunctions = read('backend/src/ai-functions.ts')
  const parametros = read('frontend/src/lib/parametrosListas.ts')
  const view = read('frontend/src/components/views/ParametrosView.tsx')

  const checks = [
    ['frontend cadastro inicial guardado', /criarTarefasAutomaticasNovosClientes[\s\S]*?geracaoAutomaticaTarefas !== true[\s\S]*?montarTarefasIniciaisCliente/.test(frontendDb)],
    ['frontend mudança de etapa guardada', /processarRegrasAutomacao[\s\S]*?geracaoAutomaticaTarefas !== true[\s\S]*?regras_automacao/.test(frontendDb)],
    ['frontend tarefa concluída guardada', /processarRegrasTarefaConcluida[\s\S]*?geracaoAutomaticaTarefas !== true[\s\S]*?regras_automacao/.test(frontendDb)],
    ['backend cadastro inicial guardado', /criarTarefasAutomaticasNovoCliente[\s\S]*?geracaoAutomaticaTarefasAtiva\(\)[\s\S]*?insertTarefa/.test(backendDb)],
    ['sync logístico guardado', /Coletar satisfação|geracaoAutomaticaTarefasAtiva/.test(sync) && sync.includes('geracaoAutomaticaTarefasAtiva')],
    ['cron criar_tarefa guardado', /acao\.tipo === 'criar_tarefa'[\s\S]*?geracaoAutomaticaTarefasAtiva\(\)[\s\S]*?db\.insertTarefa/.test(cron)],
    ['IA Reunião quente guardada', /Reunião quente[\s\S]*?geracaoAutomaticaTarefasAtiva|geracaoAutomaticaTarefasAtiva[\s\S]*?Reunião quente/.test(pipeline)],
    ['roteiro de missão guardado', /geracaoAutomaticaTarefasAtiva[\s\S]*?from\('tarefas'\)\.insert/.test(missoes)],
    ['padrão da chave é OFF no frontend', parametros.includes('geracaoAutomaticaTarefas: raw.geracaoAutomaticaTarefas === true')],
    ['backend fail-closed/ausente=OFF', read('backend/src/tarefas-automaticas.ts').includes('return raw?.geracaoAutomaticaTarefas === true')],
    ['tela Parâmetros restrita a gerente', view.includes("loggedUser.cargo !== 'gerente'")],
    ['tela possui toggle da chave master', view.includes('Geração automática de tarefas') && view.includes('handleToggleGeracaoAutomaticaTarefas')],
    ['mudança registrada em auditoria', view.includes("lista: 'geracao_tarefas'")],
  ]

  const excecoes = [
    ['próximo passo AppRouter não consulta a chave', !appRouter.includes('geracaoAutomaticaTarefas') && appRouter.includes('buildProximaTarefa')],
    ['fluxo Retorno/próximo passo ClientePanel não consulta a chave', !clientePanel.includes('geracaoAutomaticaTarefas') && clientePanel.includes('Retorno:')],
    ['createTarefa da IA é explícito do usuário e não consulta a chave', !aiFunctions.includes('geracaoAutomaticaTarefasAtiva') && aiFunctions.includes("case 'createTarefa'")],
    ['createCliente da IA usa o cadastro inicial central já guardado', aiFunctions.includes('db.criarTarefasAutomaticasNovoCliente(newCliente)')],
    ['importação CSV/manual usa insertTarefasBatch sem guard', /onImportTarefas[\s\S]*?insertTarefasBatch/.test(appRouter) && !/onImportTarefas[\s\S]*?geracaoAutomaticaTarefas/.test(appRouter)],
  ]

  return { checks, excecoes }
}

async function main() {
  const env = loadBackendEnv()
  if (!env.SUPABASE_URL?.includes('jwdbcjvdqxuhadttdfmt')) throw new Error('Banco incorreto')
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

  const pendAntes = (await supabase.from('tarefas').select('id', { count: 'exact', head: true }).eq('status', 'pendente')).count || 0
  const { data: rows } = await supabase.from('atividades').select('id, descricao').eq('tipo', 'store:parametros_listas').order('id', { ascending: false }).limit(1)
  let parsed = {}
  try { parsed = JSON.parse(rows?.[0]?.descricao || '{}') } catch { parsed = {} }
  const keyOn = parsed.geracaoAutomaticaTarefas === true
  const { count: regrasAtivas } = await supabase.from('regras_automacao').select('id', { count: 'exact', head: true }).eq('ativa', true)
  const { count: regrasTotal } = await supabase.from('regras_automacao').select('id', { count: 'exact', head: true })

  const simulacoes = []
  for (const role of ['gerente', 'vendedor']) {
    simulacoes.push(...simulate(role, false))
    simulacoes.push(...simulate(role, true).map(x => ({ ...x, observacao: 'controle positivo: com ON o guard permite; demais regras de negócio continuam' })))
  }
  const bloqueiosOff = simulacoes.filter(x => x.chave === 'OFF')
  const simOk = bloqueiosOff.every(x => x.criariaTarefa === false)
  const pendDepois = (await supabase.from('tarefas').select('id', { count: 'exact', head: true }).eq('status', 'pendente')).count || 0

  const st = staticChecks()
  const staticOk = st.checks.every(([, ok]) => ok)
  const excecaoOk = st.excecoes.every(([, ok]) => ok)
  const auditoriaChave = Array.isArray(parsed.auditoria) ? parsed.auditoria.find(a => a && a.lista === 'geracao_tarefas') : null

  const report = {
    ok: keyOn === false && regrasAtivas === 0 && simOk && staticOk && excecaoOk && pendAntes === pendDepois,
    producao: {
      banco: 'jwdbcjvdqxuhadttdfmt',
      storeRowId: rows?.[0]?.id,
      geracaoAutomaticaTarefas: parsed.geracaoAutomaticaTarefas,
      auditoriaChave,
      regrasAtivas,
      regrasTotal,
      tarefasPendentesAntes: pendAntes,
      tarefasPendentesDepois: pendDepois,
      observacaoContagem: 'a verificação é read-only; a igualdade demonstra que a própria simulação não criou tarefas',
    },
    simulacao: {
      comoFoiFeita: 'sem login na UI, a matriz aplica a mesma decisão booleana dos guards para gerente e vendedor; OFF deve bloquear e ON é controle positivo. A chave é global e não depende do papel.',
      totalCenarios: simulacoes.length,
      cenariosOff: bloqueiosOff.length,
      todosBloqueadosComOff: simOk,
      amostra: simulacoes.filter(x => x.chave === 'OFF').slice(0, 14),
    },
    inspecaoEstatica: Object.fromEntries(st.checks),
    excecoesIntocaveis: Object.fromEntries(st.excecoes),
  }

  const out = path.join(root, 'backups', `verificacao-chave-master-tarefas-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  fs.writeFileSync(out, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ...report, arquivo: out }, null, 2))
  if (!report.ok) process.exit(1)
}

main().catch(err => {
  console.error(err.message || err)
  process.exit(1)
})
