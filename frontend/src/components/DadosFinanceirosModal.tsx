import React, { useState } from 'react'
import type { Cliente } from '../types'
import * as db from '../lib/database'
import { validarEmailBoleto } from '../utils/pedidoValidacao'

interface Props {
  cliente: Cliente
  onSalvo: (clienteAtualizado: Cliente) => void
  onCancelar: () => void
}

/** Item 8 (dez/2026): preenchimento inline do Contato Financeiro + E-mail para boleto,
 *  sem sair do pedido, quando a trava de envio para aprovação bloqueia. */
export function DadosFinanceirosModal({ cliente, onSalvo, onCancelar }: Props) {
  const [nome, setNome] = useState(cliente.contatoFinanceiroNome || '')
  const [telefone, setTelefone] = useState(cliente.contatoFinanceiroTelefone || '')
  const [email, setEmail] = useState(cliente.emailBoleto || '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const salvar = async () => {
    if (!nome.trim() || !telefone.trim() || !email.trim()) { setErro('Preencha nome, telefone e e-mail.'); return }
    if (!validarEmailBoleto(email)) { setErro('E-mail inválido — verifique o @ e o domínio.'); return }
    setSalvando(true)
    try {
      await db.updateCliente(cliente.id, {
        contatoFinanceiroNome: nome.trim(),
        contatoFinanceiroTelefone: telefone.trim(),
        emailBoleto: email.trim(),
      })
      onSalvo({ ...cliente, contatoFinanceiroNome: nome.trim(), contatoFinanceiroTelefone: telefone.trim(), emailBoleto: email.trim() })
    } catch (e: any) {
      setErro(e?.message || 'Erro ao salvar. Tente novamente.')
    } finally { setSalvando(false) }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-5">
        <h3 className="text-base font-bold text-gray-900 mb-1">Dados financeiros obrigatórios</h3>
        <p className="text-xs text-gray-600 mb-4">Preencha o Contato Financeiro e o E-mail para boleto de <strong>{cliente.razaoSocial}</strong> antes de enviar o pedido.</p>
        <label className="block text-xs font-medium text-gray-700 mb-1">Contato Financeiro — nome *</label>
        <input className="w-full border rounded-lg px-3 py-2 text-sm mb-3" value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex: João Silva" />
        <label className="block text-xs font-medium text-gray-700 mb-1">Contato Financeiro — telefone *</label>
        <input className="w-full border rounded-lg px-3 py-2 text-sm mb-3" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="Ex: (11) 99999-0000" />
        <label className="block text-xs font-medium text-gray-700 mb-1">E-mail para boleto *</label>
        <input className="w-full border rounded-lg px-3 py-2 text-sm mb-3" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="financeiro@empresa.com.br" />
        {erro && <p className="text-xs text-red-600 mb-2">{erro}</p>}
        <div className="flex gap-2 justify-end mt-2">
          <button onClick={onCancelar} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">Cancelar</button>
          <button onClick={salvar} disabled={salvando} className="px-4 py-2 text-sm rounded-lg bg-primary-600 text-white font-semibold hover:bg-primary-700 disabled:opacity-50">{salvando ? 'Salvando...' : 'Salvar e continuar'}</button>
        </div>
      </div>
    </div>
  )
}
