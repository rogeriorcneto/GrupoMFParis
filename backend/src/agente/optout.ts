// ============================================================
// Opt-out determinístico — REGRA 2 (prioridade absoluta)
// Roda ANTES de qualquer chamada ao LLM.
// ============================================================

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')       // remove acentos
    .replace(/[!?.,;:'"()]/g, ' ') // remove pontuação
    .replace(/\s+/g, ' ')
    .trim()
}

// Padrões tolerantes a erros/sem acento. Cada regex casa a frase inteira ou
// trechos inequívocos de pedido de remoção.
const PADROES: RegExp[] = [
  // comandos curtos de parada
  /^\s*(para|pare|sai|sair|chega|basta|stop|unsubscribe)\s*$/,
  // pedidos explícitos de remoção/descadastro
  /\b(me\s+)?(tira|tirar|remove|remover|retira|retirar|exclui|excluir|apaga|apagar)\b.*\b(da|do|de|dessa|desse|desta|deste)?\s*(lista|base|cadastro|contato|grupo|sistema|banco)\b/,
  /\b(descadastr|desinscrev|cancelar?\s+(inscricao|cadastro|contato))\w*\b/,
  /\b(nao\s+quero|nao\s+tenho)\s+(mais\s+)?(interesse|contato|mensagens?|retorno)\b/,
  /\bnao\s+quero\s+(mais\s+)?(receber|ouvir|ver|ler)\s+(mensagens?|isso|nada|contato|propaganda)\b/,
  /\b(cancela|cancelar|cancele)\s+(meu|minha|o|a|esse|essa|isso)?\s*(cadastro|inscricao|contato)\b/,
  /\b(numero|telefone|contato)\s+(errado|incorreto|trocado)\b/,
  /\bpara\s+(de\s+)?(me\s+|nos\s+|ficar\s+)?(mandar|enviar|incomodar|ligar|chamar|procurar|falar|escrever|perturbar|enchendo)\b/,
  /\bpare\s+(de\s+)?(me\s+|nos\s+|ficar\s+)?(mandar|enviar|incomodar|ligar|chamar|procurar|falar|escrever|perturbar|enchendo)\b/,
  /\bnao\s+(me\s+)?(mande?|envie?)\s+(mais\s+)?(mensagens?|msg|nada|isso)\b/,
  /\b(me\s+)?(deixa|deixe)\s+(em\s+paz|quieto|so)\b/,
  /\bnunca\s+mais\s+(me\s+)?(mande?|envie?|ligue?|procure?|contate?)\b/,
  /\bnao\s+tenho\s+interesse\b/,
  /\bsem\s+interesse\b/,
  /\bn[ãa]o\s+me\s+interessa\b/i, // captura "não me interessa" antes de normalizar duplo
  /\bme\s+interessa\s+nao\b/,
  /\bnao\s+adoro\b/,                                    // tolerante a typo raro
  /\b(erro|errado|engano)\s+(de\s+)?(numero|contato|pessoa)\b/, // número errado → remover
  /\bquem\s+(e|eh|é)\s+voc(e|ê)?\s+que\s+(fica|ta|esta)\s+(mandando|falando)\b/, // hostil
  /\b(bloquear|bloqueio|vou\s+denunciar|denuncia|spam|processo|processar|advogado|policia)\b/,
]

const PADROES_HOSTIS_EXTRA: RegExp[] = [
  /\bme\s+interessa\b/, // pós-normalizado "nao me interessa"
]

export function detectarOptOut(textoBruto: string): { optOut: boolean; gatilho: string | null } {
  if (!textoBruto || !textoBruto.trim()) return { optOut: false, gatilho: null }
  const raw = textoBruto.toLowerCase()
  const txt = normalizar(textoBruto)

  for (const re of PADROES) {
    if (re.test(txt) || re.test(raw)) {
      return { optOut: true, gatilho: textoBruto.slice(0, 200) }
    }
  }
  // "não me interessa" já com acento na frase original
  if (/n[aã]o\s+me\s+interessa/.test(raw)) {
    return { optOut: true, gatilho: textoBruto.slice(0, 200) }
  }
  for (const re of PADROES_HOSTIS_EXTRA) {
    if (/\bnao\b/.test(txt) && re.test(txt)) {
      return { optOut: true, gatilho: textoBruto.slice(0, 200) }
    }
  }
  return { optOut: false, gatilho: null }
}

// ── Registrar opt-out na blacklist global ────────────────────
export async function registrarOptOutGlobal(opts: {
  telefone: string
  cnpj_basico?: string | null
  email?: string | null
  canal?: string
  origem?: string
  mensagem_gatilho?: string | null
  agente_id?: number | null
}): Promise<void> {
  const { supabase } = await import('../supabase.js')
  await supabase.from('optouts_globais').upsert({
    telefone_normalizado: opts.telefone,
    cnpj_basico: opts.cnpj_basico || null,
    email: opts.email || null,
    canal: opts.canal || 'whatsapp',
    origem: opts.origem || 'lead',
    mensagem_gatilho: opts.mensagem_gatilho || null,
    agente_id: opts.agente_id || null,
  }, { onConflict: 'telefone_normalizado' })
}

// ── Consulta blacklist global — CRUZA CANAIS: por telefone,
//    cnpj_basico OU e-mail (REGRA 2). ─────────────────────────
export async function estaNaBlacklist(
  telefone: string,
  cnpj_basico?: string | null,
  email?: string | null,
): Promise<boolean> {
  const { supabase } = await import('../supabase.js')
  const r1 = await supabase.from('optouts_globais').select('id').eq('telefone_normalizado', telefone).limit(1)
  if (r1.data && r1.data.length > 0) return true
  if (cnpj_basico) {
    const r2 = await supabase.from('optouts_globais').select('id').eq('cnpj_basico', cnpj_basico).limit(1)
    if (r2.data && r2.data.length > 0) return true
  }
  if (email) {
    const r3 = await supabase.from('optouts_globais').select('id').eq('email', email.toLowerCase().trim()).limit(1)
    if (r3.data && r3.data.length > 0) return true
  }
  return false
}
