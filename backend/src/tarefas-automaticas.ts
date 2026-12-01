import { supabase as defaultSupabase } from './supabase.js'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Chave master da geração automática de tarefas.
 *
 * Fonte da verdade: o mesmo snapshot JSON de `store:parametros_listas`
 * consumido pela tela de Parâmetros do frontend. O padrão seguro é DESLIGADO:
 * somente `geracaoAutomaticaTarefas === true` habilita os pontos autônomos.
 *
 * O cache é curto para que uma alteração feita pelo gerente passe a valer sem
 * reiniciar o backend, mas sem consultar o banco em cada evento do cron/sync.
 */
const STORE_TIPO = 'store:parametros_listas'
const CACHE_TTL_MS = 5_000

let cache: { valor: boolean; lidoEm: number } | null = null

export function interpretarGeracaoAutomaticaTarefas(raw: any): boolean {
  return raw?.geracaoAutomaticaTarefas === true
}

export function invalidarCacheGeracaoAutomaticaTarefas(): void {
  cache = null
}

export async function geracaoAutomaticaTarefasAtiva(client?: SupabaseClient): Promise<boolean> {
  if (cache && Date.now() - cache.lidoEm < CACHE_TTL_MS) return cache.valor
  const supabase = client || defaultSupabase
  try {
    const { data, error } = await supabase
      .from('atividades')
      .select('descricao')
      .eq('tipo', STORE_TIPO)
      .order('id', { ascending: false })
      .limit(1)
    if (error || !data || data.length === 0) {
      cache = { valor: false, lidoEm: Date.now() }
      return false
    }
    let parsed: any = null
    try { parsed = JSON.parse(data[0].descricao || '{}') } catch { parsed = null }
    const valor = interpretarGeracaoAutomaticaTarefas(parsed)
    cache = { valor, lidoEm: Date.now() }
    return valor
  } catch {
    // Fail-closed: se não foi possível comprovar que a chave está ligada, não gera tarefa autônoma.
    cache = { valor: false, lidoEm: Date.now() }
    return false
  }
}
