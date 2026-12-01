// ============================================================
// Validação de configuração do agente (invariantes de segurança).
// Rodada no create/update do agente — config inválida é rejeitada.
// ============================================================

import type { AgenteIA } from './types.js'

/**
 * Retorna lista de problemas. Vazia = config válida.
 * AJUSTE 3: whatsapp_primeiro_toque só pode ser TRUE em modo_teste
 * (WhatsApp como primeiro toque frio = risco de ban — só com números permitidos).
 */
export function validarConfigAgente(cfg: Partial<AgenteIA>): string[] {
  const problemas: string[] = []

  if (cfg.whatsapp_primeiro_toque === true && cfg.modo_teste !== true) {
    problemas.push('whatsapp_primeiro_toque exige modo_teste=true')
  }
  if (cfg.modo_teste === true && (!cfg.numeros_permitidos || cfg.numeros_permitidos.length === 0)) {
    problemas.push('modo_teste ligado sem numeros_permitidos — nada será enviado')
  }
  if (cfg.limiar_similaridade !== undefined && (cfg.limiar_similaridade < 0.2 || cfg.limiar_similaridade > 1)) {
    problemas.push('limiar_similaridade fora da faixa segura (0.2–1.0)')
  }
  return problemas
}
