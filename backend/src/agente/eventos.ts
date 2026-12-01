// Log de auditoria em agente_eventos (custo de tokens, decisões, bloqueios)
export async function logEvento(e: {
  agente_id?: number | null
  agente_lead_id?: number | null
  rascunho_id?: number | null
  tipo: string
  payload?: Record<string, any>
  tokens_in?: number
  tokens_out?: number
}): Promise<void> {
  try {
    const { supabase } = await import('../supabase.js')
    await supabase.from('agente_eventos').insert({
      agente_id: e.agente_id ?? null,
      agente_lead_id: e.agente_lead_id ?? null,
      rascunho_id: e.rascunho_id ?? null,
      tipo: e.tipo,
      payload: e.payload || {},
      tokens_in: e.tokens_in || 0,
      tokens_out: e.tokens_out || 0,
    })
  } catch { /* auditoria nunca quebra o fluxo */ }
}
