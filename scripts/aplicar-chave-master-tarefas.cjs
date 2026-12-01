#!/usr/bin/env node
/**
 * Rollout da chave master "Geração automática de tarefas".
 *
 * Produção alvo: somente backend/.env (jwdbcjvdqxuhadttdfmt).
 * - grava geracaoAutomaticaTarefas=false no snapshot store:parametros_listas
 * - registra a mudança no histórico/auditoria do próprio snapshot (padrão existente)
 * - faz backup fresco de todas as regras e inativa as que ainda estiverem ativas
 * - NÃO altera nenhuma tarefa existente
 */
const fs = require('fs')
const path = require('path')
const { createClient } = require('../backend/node_modules/@supabase/supabase-js')

function loadBackendEnv() {
  const envPath = path.join(__dirname, '..', 'backend', '.env')
  const out = {}
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-')
}

async function main() {
  const env = loadBackendEnv()
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes em backend/.env')
  if (!env.SUPABASE_URL.includes('jwdbcjvdqxuhadttdfmt')) throw new Error('Banco incorreto: esperado jwdbcjvdqxuhadttdfmt em backend/.env')
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const backupDir = path.join(__dirname, '..', 'backups')
  fs.mkdirSync(backupDir, { recursive: true })
  const ts = stamp()

  // 1) Backup e gravação da chave master no mesmo store consumido por frontend/backend.
  const { data: rows, error: storeErr } = await supabase
    .from('atividades')
    .select('id, descricao, created_at')
    .eq('tipo', 'store:parametros_listas')
    .order('id', { ascending: false })
    .limit(1)
  if (storeErr) throw new Error(`Erro lendo store:parametros_listas: ${storeErr.message}`)

  const paramsBackup = path.join(backupDir, `item2-pre-chave-master-parametros-${ts}.json`)
  fs.writeFileSync(paramsBackup, JSON.stringify(rows || [], null, 2))

  let row = rows && rows[0]
  let parsed = {}
  if (row?.descricao) {
    try { parsed = JSON.parse(row.descricao) } catch { parsed = {} }
  }
  const valorAnterior = parsed.geracaoAutomaticaTarefas === true
  const agora = new Date().toISOString()
  const auditoriaAnterior = Array.isArray(parsed.auditoria) ? parsed.auditoria : []
  const novoParsed = {
    ...parsed,
    geracaoAutomaticaTarefas: false,
    auditoria: [
      {
        data: agora,
        usuario: 'deploy chave master',
        lista: 'geracao_tarefas',
        acao: 'desativar',
        detalhe: `Geração automática de tarefas ${valorAnterior ? 'LIGADA' : 'DESLIGADA'} → DESLIGADA (rollout da chave master)`,
      },
      ...auditoriaAnterior,
    ].slice(0, 300),
  }

  if (row?.id) {
    const { error } = await supabase
      .from('atividades')
      .update({ descricao: JSON.stringify(novoParsed) })
      .eq('id', row.id)
    if (error) throw new Error(`Erro gravando chave master: ${error.message}`)
  } else {
    const { data: created, error } = await supabase
      .from('atividades')
      .insert({ tipo: 'store:parametros_listas', descricao: JSON.stringify(novoParsed), vendedor_nome: 'deploy chave master' })
      .select('id')
      .single()
    if (error) throw new Error(`Erro criando store:parametros_listas: ${error.message}`)
    row = created
  }

  // 2) Backup fresco de todas as regras e inativação apenas do que ainda estiver ativo.
  const { data: regras, error: regrasErr } = await supabase.from('regras_automacao').select('*').order('id', { ascending: true })
  if (regrasErr) throw new Error(`Erro lendo regras_automacao: ${regrasErr.message}`)
  const regrasBackup = path.join(backupDir, `item2-pre-inativar-regras-${ts}.json`)
  fs.writeFileSync(regrasBackup, JSON.stringify(regras || [], null, 2))

  const ativasAntes = (regras || []).filter(r => r.ativa === true).length
  let inativadas = 0
  if (ativasAntes > 0) {
    const { data: updated, error: updErr } = await supabase
      .from('regras_automacao')
      .update({ ativa: false })
      .eq('ativa', true)
      .select('id')
    if (updErr) throw new Error(`Erro inativando regras: ${updErr.message}`)
    inativadas = (updated || []).length
  }

  const { count: ativasDepois } = await supabase.from('regras_automacao').select('id', { count: 'exact', head: true }).eq('ativa', true)
  const { data: depoisRows } = await supabase
    .from('atividades')
    .select('descricao')
    .eq('tipo', 'store:parametros_listas')
    .order('id', { ascending: false })
    .limit(1)
  let chaveDepois = null
  try { chaveDepois = JSON.parse(depoisRows?.[0]?.descricao || '{}').geracaoAutomaticaTarefas } catch { /* ignore */ }

  console.log(JSON.stringify({
    ok: true,
    storeRowId: row.id,
    valorAnterior,
    chaveDepois,
    regrasTotal: (regras || []).length,
    regrasAtivasAntes: ativasAntes,
    regrasInativadasAgora: inativadas,
    regrasAtivasDepois: ativasDepois,
    backups: { paramsBackup, regrasBackup },
    tarefasAlteradas: 0,
  }, null, 2))
}

main().catch(err => {
  console.error(err.message || err)
  process.exit(1)
})
