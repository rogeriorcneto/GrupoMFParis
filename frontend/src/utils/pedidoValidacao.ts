import type { Cliente } from '../types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface FaltaFinanceiro {
  contatoFinanceiroNome: boolean
  contatoFinanceiroTelefone: boolean
  emailBoleto: boolean
  emailInvalido: boolean
}

/**
 * Trava de envio para aprovação (item 8, dez/2026):
 * pedido de VENDA só pode ir para aprovação se o cadastro tiver
 * Contato Financeiro (nome + telefone) e E-mail para boleto válidos.
 * Não se aplica a amostra/bonificação.
 */
export function verificarDadosFinanceiros(cliente: Cliente | null | undefined): FaltaFinanceiro | null {
  if (!cliente) return { contatoFinanceiroNome: true, contatoFinanceiroTelefone: true, emailBoleto: true, emailInvalido: false }
  const email = (cliente.emailBoleto || '').trim()
  const falta: FaltaFinanceiro = {
    contatoFinanceiroNome: !(cliente.contatoFinanceiroNome || '').trim(),
    contatoFinanceiroTelefone: !(cliente.contatoFinanceiroTelefone || '').trim(),
    emailBoleto: !email,
    emailInvalido: !!email && !EMAIL_RE.test(email),
  }
  return (falta.contatoFinanceiroNome || falta.contatoFinanceiroTelefone || falta.emailBoleto || falta.emailInvalido) ? falta : null
}

export const MSG_TRAVA_FINANCEIRO = 'Preencha o Contato Financeiro e o E-mail para boleto do cliente antes de enviar'

export function validarEmailBoleto(email: string): boolean {
  return EMAIL_RE.test((email || '').trim())
}
