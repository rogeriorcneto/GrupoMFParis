import { useState } from 'react'
import type { Cliente, Interacao, Tarefa, Vendedor, FormData } from '../types'
import * as db from '../lib/database'
import { formatCNPJ, formatCPF, formatTelefone, validarCNPJ, validarCPF } from '../utils/validators'
import { mesmaEmpresaNoFunil } from '../utils/funil-logic'
import { logger } from '../utils/logger'
import { fetchCnpjViaBackend, sincronizarClienteOmie, checkCnpjsGlobais } from '../lib/botApi'

const emptyForm: FormData = {
  razaoSocial: '', nomeFantasia: '', cnpj: '', cpf: '', inscricaoEstadual: '', cnpj2: '', contatoNome: '',
  contatoTelefone: '', contatoCelular: '', contatoTelefoneFixo: '',
  contatoEmail: '',
  enderecoRua: '', enderecoNumero: '', enderecoComplemento: '',
  enderecoBairro: '', enderecoCidade: '', enderecoEstado: '', enderecoCep: '',
  enderecoRua2: '', enderecoNumero2: '', enderecoComplemento2: '',
  enderecoBairro2: '', enderecoCidade2: '', enderecoEstado2: '', enderecoCep2: '',
  cnaePrimario: '', cnaeSecundario: '', segmento: '', classeCliente: '',
  redesSociais: '',
  instagram: '', facebook: '', linkedin: '', website: '',
  contatoFinanceiroNome: '', contatoFinanceiroTelefone: '', contatoFinanceiroEmail: '',
  contatoComprasNome: '', contatoComprasTelefone: '', contatoComprasEmail: '', emailBoleto: '',
  valorEstimado: '',
  produtosInteresse: '', produtosQuantidades: {}, produtosQuantidadesMensais: {},
  vendedorId: '',
  statusCliente: '', grupoEconomicoId: '', descricao: ''
}

interface UseClienteFormParams {
  loggedUser: Vendedor | null
  clientes?: Cliente[]
  vendedores?: Vendedor[]
  setClientes: React.Dispatch<React.SetStateAction<Cliente[]>>
  setInteracoes: React.Dispatch<React.SetStateAction<Interacao[]>>
  setTarefas?: React.Dispatch<React.SetStateAction<Tarefa[]>>
  showToast: (tipo: 'success' | 'error', texto: string) => void
  onOpenExistingCliente?: (card: Cliente) => void
}

export function useClienteForm({ loggedUser, clientes = [], vendedores = [], setClientes, setInteracoes, setTarefas, showToast, onOpenExistingCliente }: UseClienteFormParams) {
  const [formData, setFormData] = useState<FormData>({ ...emptyForm })
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [isLoadingCnpj, setIsLoadingCnpj] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    let formatted = value
    if (name === 'cnpj' || name === 'cnpj2') formatted = formatCNPJ(value)
    if (name === 'cpf') formatted = formatCPF(value)
    if (name === 'contatoTelefone' || name === 'contatoCelular' || name === 'contatoTelefoneFixo') formatted = formatTelefone(value)
    if (name === 'enderecoCep' || name === 'enderecoCep2') formatted = value.replace(/\D/g, '').replace(/^(\d{5})(\d)/, '$1-$2').substring(0, 9)
    setFormData(prev => ({ ...prev, [name]: formatted }))
  }

  const buscarCep = async (cep: string) => {
    const digits = cep.replace(/\D/g, '')
    if (digits.length !== 8) return
    setIsLoadingCep(true)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      const data = await res.json()
      if (data.erro) { showToast('error', 'CEP não encontrado.'); return }
      setFormData(prev => ({
        ...prev,
        enderecoRua: data.logradouro || prev.enderecoRua,
        enderecoBairro: data.bairro || prev.enderecoBairro,
        enderecoCidade: data.localidade || prev.enderecoCidade,
        enderecoEstado: data.uf || prev.enderecoEstado,
      }))
    } catch { showToast('error', 'Erro ao buscar CEP.') } finally { setIsLoadingCep(false) }
  }

  const buscarCnpj = async (cnpj: string) => {
    const digits = cnpj.replace(/\D/g, '')
    if (digits.length !== 14) { showToast('error', 'Informe um CNPJ válido com 14 dígitos.'); return }
    // Antes de consultar a Receita: se o CNPJ já está cadastrado, avisar na hora e não preencher o formulário
    if (!editingCliente) {
      const existente = clientes.find(c => !c.arquivadoDuplicata && (c.cnpj || '').replace(/\D/g, '') === digits)
      if (existente) {
        const dono = vendedores.find(v => v.id === existente.vendedorId)?.nome || 'sem vendedor atribuído'
        showToast('error', `CNPJ já cadastrado: "${existente.razaoSocial}" (vendedor: ${dono}). Não é possível criar outro cadastro.`)
        if (onOpenExistingCliente) onOpenExistingCliente(existente)
        return
      }
    }
    setIsLoadingCnpj(true)
    try {
      const data = await fetchCnpjViaBackend(digits)

      if (!data) { showToast('error', 'CNPJ não encontrado na Receita Federal.'); return }

      setFormData(prev => ({
        ...prev,
        razaoSocial: data.razao_social || prev.razaoSocial,
        nomeFantasia: data.nome_fantasia || prev.nomeFantasia,
        enderecoRua: data.logradouro || prev.enderecoRua,
        enderecoNumero: data.numero || prev.enderecoNumero,
        enderecoComplemento: data.complemento || prev.enderecoComplemento,
        enderecoBairro: data.bairro || prev.enderecoBairro,
        enderecoCidade: data.municipio || prev.enderecoCidade,
        enderecoEstado: data.uf || prev.enderecoEstado,
        enderecoCep: data.cep ? data.cep.replace(/\D/g, '').replace(/^(\d{5})(\d)/, '$1-$2') : prev.enderecoCep,
        cnaePrimario: data.cnae_fiscal_descricao
          ? `${data.cnae_fiscal} - ${data.cnae_fiscal_descricao}`
          : prev.cnaePrimario,
        cnaeSecundario: data.cnaes_secundarios?.length
          ? data.cnaes_secundarios.slice(0, 3).map((c: { codigo: string; descricao: string }) => `${c.codigo} - ${c.descricao}`).join(' | ')
          : prev.cnaeSecundario,
      }))
      showToast('success', 'Dados preenchidos pela Receita Federal!')
    } catch (err: any) {
      if (err?.message === 'Não autenticado' || err?.message === 'AUTH_EXPIRED' || err?.message === 'AUTH_SESSION_TIMEOUT') {
        showToast('error', 'Sessão expirada ou lenta. Faça login novamente.')
      } else {
        showToast('error', 'Erro ao consultar CNPJ. Verifique a conexão com o servidor.')
      }
    } finally { setIsLoadingCnpj(false) }
  }

  const buildEnderecoCompleto = (f: FormData) =>
    [f.enderecoRua, f.enderecoNumero, f.enderecoComplemento, f.enderecoBairro, f.enderecoCidade, f.enderecoEstado, f.enderecoCep ? `CEP ${f.enderecoCep}` : '']
      .filter(Boolean).join(', ')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    const cnpjDigits = formData.cnpj.replace(/\D/g, '')
    const cpfDigits = formData.cpf.replace(/\D/g, '')
    if (!cnpjDigits && !cpfDigits) {
      showToast('error', 'Informe um CNPJ ou CPF.')
      return
    }
    if (cnpjDigits && !validarCNPJ(formData.cnpj)) {
      showToast('error', 'CNPJ inválido. Verifique os dígitos.')
      return
    }
    if (cpfDigits && !validarCPF(formData.cpf)) {
      showToast('error', 'CPF inválido. Verifique os dígitos.')
      return
    }

    const temTelefone = formData.contatoTelefone.trim() || formData.contatoCelular.trim() || formData.contatoTelefoneFixo.trim() || (formData.contatoComprasTelefone || '').trim()
    if (!temTelefone) {
      showToast('error', 'Informe ao menos um telefone de contato.')
      return
    }

    if (!formData.enderecoRua.trim()) {
      showToast('error', 'Endereço (rua) é obrigatório.')
      return
    }

    if (formData.contatoEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.contatoEmail.trim())) {
      showToast('error', 'Email de contato inválido.')
      return
    }

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if ((formData.contatoComprasEmail || '').trim() && !EMAIL_RE.test((formData.contatoComprasEmail || '').trim())) {
      showToast('error', 'E-mail do comprador inválido.')
      return
    }
    if ((formData.contatoFinanceiroEmail || '').trim() && !EMAIL_RE.test((formData.contatoFinanceiroEmail || '').trim())) {
      showToast('error', 'E-mail do financeiro inválido.')
      return
    }
    if ((formData.emailBoleto || '').trim() && !EMAIL_RE.test((formData.emailBoleto || '').trim())) {
      showToast('error', 'E-mail para envio de boleto inválido.')
      return
    }

    if (formData.valorEstimado && Number(formData.valorEstimado) < 0) {
      showToast('error', 'Valor estimado deve ser um número positivo.')
      return
    }

    // Item 5: se o CNPJ ou CPF já existe, bloquear SEMPRE o cadastro e avisar quem é o vendedor dono (sem transferência automática)
    const docInputDigits = cnpjDigits.length === 14 ? cnpjDigits : (formData.cpf || '').replace(/\D/g, '')
    if (!editingCliente && (docInputDigits.length === 14 || docInputDigits.length === 11)) {
      const localMatch = clientes.find(c => {
        if (c.arquivadoDuplicata) return false
        const dCnpj = (c.cnpj || '').replace(/\D/g, '')
        const dCpf = (c.cpf || '').replace(/\D/g, '')
        return dCnpj === docInputDigits || dCpf === docInputDigits
      })
      if (localMatch) {
        const donoLocal = vendedores.find(v => v.id === localMatch.vendedorId)?.nome || loggedUser?.nome || 'Vendedor'
        showToast('error', `Cadastro bloqueado: este ${docInputDigits.length === 14 ? 'CNPJ' : 'CPF'} já pertence a "${localMatch.razaoSocial}" (vendedor dono: ${donoLocal}).`)
        return
      }
      try {
        const global = await checkCnpjsGlobais([docInputDigits])
        const hit = global.find(g => g.exists)
        if (hit) {
          showToast('error', `Cadastro bloqueado: este ${docInputDigits.length === 14 ? 'CNPJ' : 'CPF'} já está cadastrado${hit.razaoSocial ? ` para "${hit.razaoSocial}"` : ''} (vendedor dono: ${hit.vendedorNome || 'outro vendedor'}).`)
          return
        }
      } catch (err) {
        logger.error('Erro na checagem global de CNPJ/CPF:', err)
      }
      if (cnpjDigits.length === 14) {
        try {
          const duplicado = await db.checkCnpjDuplicado(formData.cnpj)
          if (duplicado) {
            const donoDb = vendedores.find(v => v.id === duplicado.vendedorId)?.nome || 'outro vendedor'
            showToast('error', `Cadastro bloqueado: CNPJ já cadastrado para "${duplicado.razaoSocial}" (vendedor dono: ${donoDb}).`)
            return
          }
        } catch (err) {
          logger.error('Erro ao verificar CNPJ duplicado:', err)
        }
      }
    }
    const produtosArray = formData.produtosInteresse
      ? formData.produtosInteresse.split(',').map(p => p.trim()).filter(p => p)
      : []

    const enderecoCompleto = buildEnderecoCompleto(formData)

    const { vendedorId: vIdStr, produtosInteresse: _pi, produtosQuantidades: _pq, produtosQuantidadesMensais: _pqm, valorEstimado: _ve, statusCliente: _sc, grupoEconomicoId: _gei, classeCliente: _cc, descricao, ...restForm } = formData

    const vendedorResponsavelId = loggedUser?.cargo === 'gerente'
      ? (vIdStr ? Number(vIdStr) : undefined)
      : loggedUser?.id

    // Item 9: em cadastro por CPF (ou geral), usar o nome da pessoa como título do card — nenhum card pode ficar sem título
    const tituloCard = (formData.razaoSocial || '').trim() || (formData.nomeFantasia || '').trim() || (formData.contatoComprasNome || '').trim() || (formData.contatoNome || '').trim()
    if (!tituloCard) {
      showToast('error', 'Informe o nome completo (CPF) ou a Razão Social do cliente.')
      return
    }

    const clienteFields: Partial<Cliente> = {
      ...restForm,
      // Sincroniza Contato Comprador <-> contatoNome legado para retrocompatibilidade (Omie, buscas, etc.).
      contatoNome: formData.contatoComprasNome || formData.contatoNome,
      contatoComprasNome: formData.contatoComprasNome || formData.contatoNome,
      contatoComprasTelefone: formData.contatoComprasTelefone || formData.contatoCelular || formData.contatoTelefone || formData.contatoTelefoneFixo,
      contatoComprasEmail: formData.contatoComprasEmail || '',
      contatoFinanceiroEmail: formData.contatoFinanceiroEmail || '',
      contatoTelefone: formData.contatoTelefone || formData.contatoCelular || formData.contatoComprasTelefone || '',
      razaoSocial: tituloCard,
      endereco: enderecoCompleto,
      vendedorId: vendedorResponsavelId,
      produtosInteresse: produtosArray,
      produtosQuantidadesMensais: _pqm && Object.keys(_pqm).length > 0 ? _pqm : undefined,
      statusCliente: (_sc || undefined) as Cliente['statusCliente'],
      grupoEconomicoId: _gei ? Number(_gei) : undefined,
    }

    setIsSaving(true)
    try {
      if (editingCliente) {
        // Na edição, o dono da carteira não muda: só o gerente pode reatribuir
        // (via campo vendedorId do form). Um vendedor editando o cadastro não
        // pode "puxar" o cliente para a própria carteira.
        const updatedFields: Partial<Cliente> = {
          ...clienteFields,
          vendedorId: loggedUser?.cargo === 'gerente'
            ? (vendedorResponsavelId || editingCliente.vendedorId || loggedUser?.id)
            : (editingCliente.vendedorId || loggedUser?.id),
        }
        await db.updateCliente(editingCliente.id, updatedFields)
        setClientes(prev => prev.map(c => c.id === editingCliente.id ? { ...c, ...updatedFields } : c))
        try {
          const savedI = await db.insertInteracao({
            clienteId: editingCliente.id, tipo: 'nota', data: new Date().toISOString(),
            assunto: 'Dados atualizados', descricao: `Cliente atualizado: ${formData.razaoSocial}`, automatico: true
          })
          setInteracoes(prev => [savedI, ...prev])
        } catch (err) {
          logger.error('Cliente atualizado, mas não foi possível registrar a interação:', err)
        }
        if (descricao?.trim()) {
          try {
            const savedNota = await db.insertInteracao({
              clienteId: editingCliente.id, tipo: 'nota', data: new Date().toISOString(),
              assunto: 'Dados da empresa', descricao: descricao.trim(), automatico: true
            })
            setInteracoes(prev => [savedNota, ...prev])
          } catch (err) {
            logger.error('Não foi possível registrar nota com dados da empresa:', err)
          }
        }
        setEditingCliente(null)
        showToast('success', `Cliente "${formData.razaoSocial}" atualizado com sucesso!`)
        // Sync automático para o Omie quando há CNPJ/CPF (background)
        if (formData.cnpj?.trim() || formData.cpf?.trim()) {
          sincronizarClienteOmie(editingCliente.id).catch(err => logger.warn('Sync Omie falhou (edição):', err))
        }
      } else {
        // Item 4: se já existir card aberto em Proposta/Negociação (ou cadastro ativo) para este cliente, bloqueia e leva ao card existente
        const candidato = { ...clienteFields, id: -1, razaoSocial: formData.razaoSocial || '', etapa: 'prospecção' } as Cliente
        const cardComercialExistente = clientes.find(
          c => !c.arquivadoDuplicata && ['proposta', 'negociacao'].includes(c.etapa) && mesmaEmpresaNoFunil(c, candidato)
        ) || clientes.find(
          c => !c.arquivadoDuplicata && mesmaEmpresaNoFunil(c, candidato)
        )
        if (cardComercialExistente) {
          showToast('error', `Este cliente já possui card aberto (${cardComercialExistente.razaoSocial} — etapa ${cardComercialExistente.etapa}). Abrindo o card existente.`)
          setShowModal(false)
          onOpenExistingCliente?.(cardComercialExistente)
          return
        }
        const savedC = await db.insertCliente({
          ...clienteFields,
          etapa: 'prospecção',
          vendedorId: vendedorResponsavelId || loggedUser?.id,
          ultimaInteracao: new Date().toISOString().split('T')[0],
          diasInativo: 0,
          criadoPorNome: loggedUser?.nome || undefined,
        } as Omit<Cliente, 'id'>)
        setClientes(prev => [...prev, savedC])
        try {
          const tarefasIniciais = await db.criarTarefasAutomaticasNovoCliente(savedC, [...clientes, savedC])
          if (tarefasIniciais.length > 0 && setTarefas) {
            setTarefas(prev => [...tarefasIniciais, ...prev])
          }
        } catch (err) {
          logger.error('Cliente cadastrado, mas não foi possível criar tarefas iniciais automáticas:', err)
        }
        try {
          const savedI = await db.insertInteracao({
            clienteId: savedC.id, tipo: 'nota', data: new Date().toISOString(),
            assunto: 'Novo cliente', descricao: `Cliente cadastrado por ${loggedUser?.nome || 'Sistema'}: ${formData.razaoSocial}`, automatico: true
          })
          setInteracoes(prev => prev.some(i => i.id === savedI.id) ? prev : [savedI, ...prev])
        } catch (err) {
          logger.error('Cliente cadastrado, mas não foi possível registrar a interação:', err)
        }
        if (descricao?.trim()) {
          try {
            const savedNota = await db.insertInteracao({
              clienteId: savedC.id, tipo: 'nota', data: new Date().toISOString(),
              assunto: 'Dados da empresa', descricao: descricao.trim(), automatico: true
            })
            setInteracoes(prev => prev.some(i => i.id === savedNota.id) ? prev : [savedNota, ...prev])
          } catch (err) {
            logger.error('Não foi possível registrar nota com dados da empresa:', err)
          }
        }
        // Cadastro automático no Omie quando o cliente tem CNPJ/CPF (background)
        if (savedC.cnpj?.trim() || savedC.cpf?.trim()) {
          sincronizarClienteOmie(savedC.id).catch(err => logger.warn('Sync Omie falhou (cadastro):', err))
        }
      }
      setShowModal(false)
    } catch (err: any) {
      logger.error('Erro ao salvar cliente:', err)
      const detalhe = err?.message ? `: ${err.message}` : ''
      showToast('error', `Erro ao salvar cliente${detalhe}`)
    } finally { setIsSaving(false) }
  }

  const handleEditCliente = (cliente: Cliente) => {
    setEditingCliente(cliente)
    setFormData({
      razaoSocial: cliente.razaoSocial,
      nomeFantasia: cliente.nomeFantasia || '',
      cnpj: cliente.cnpj,
      cpf: cliente.cpf || '',
      cnpj2: cliente.cnpj2 || '',
      inscricaoEstadual: (cliente as any).inscricaoEstadual || '',
      contatoNome: cliente.contatoNome,
      contatoTelefone: cliente.contatoTelefone,
      contatoCelular: cliente.contatoCelular || '',
      contatoTelefoneFixo: cliente.contatoTelefoneFixo || '',
      contatoEmail: cliente.contatoEmail,
      enderecoRua: cliente.enderecoRua || '',
      enderecoNumero: cliente.enderecoNumero || '',
      enderecoComplemento: cliente.enderecoComplemento || '',
      enderecoBairro: cliente.enderecoBairro || '',
      enderecoCidade: cliente.enderecoCidade || '',
      enderecoEstado: cliente.enderecoEstado || '',
      enderecoCep: cliente.enderecoCep || '',
      enderecoRua2: cliente.enderecoRua2 || '',
      enderecoNumero2: cliente.enderecoNumero2 || '',
      enderecoComplemento2: cliente.enderecoComplemento2 || '',
      enderecoBairro2: cliente.enderecoBairro2 || '',
      enderecoCidade2: cliente.enderecoCidade2 || '',
      enderecoEstado2: cliente.enderecoEstado2 || '',
      enderecoCep2: cliente.enderecoCep2 || '',
      cnaePrimario: cliente.cnaePrimario || '',
      cnaeSecundario: cliente.cnaeSecundario || '',
      segmento: cliente.segmento || '',
      classeCliente: cliente.classeCliente || '',
      redesSociais: cliente.redesSociais || '',
      instagram: cliente.instagram || '',
      facebook: cliente.facebook || '',
      linkedin: cliente.linkedin || '',
      website: cliente.website || '',
      contatoFinanceiroNome: cliente.contatoFinanceiroNome || '',
      contatoFinanceiroTelefone: cliente.contatoFinanceiroTelefone || '',
      contatoFinanceiroEmail: cliente.contatoFinanceiroEmail || '',
      contatoComprasNome: cliente.contatoComprasNome || cliente.contatoNome || '',
      contatoComprasTelefone: cliente.contatoComprasTelefone || cliente.contatoCelular || cliente.contatoTelefone || '',
      contatoComprasEmail: cliente.contatoComprasEmail || '',
      emailBoleto: cliente.emailBoleto || '',
      produtosInteresse: cliente.produtosInteresse?.join(', ') || '',
      produtosQuantidades: {},
      produtosQuantidadesMensais: cliente.produtosQuantidadesMensais || {},
      valorEstimado: cliente.valorEstimado?.toString() || '',
      vendedorId: cliente.vendedorId?.toString() || '',
      statusCliente: cliente.statusCliente || '',
      grupoEconomicoId: cliente.grupoEconomicoId?.toString() || '',
      descricao: cliente.descricao || ''
    })
    setShowModal(true)
  }

  const openModal = () => {
    setEditingCliente(null)
    setFormData({ ...emptyForm })
    setShowModal(true)
  }

  return {
    formData, setFormData,
    editingCliente, isSaving,
    showModal, setShowModal,
    isLoadingCep, isLoadingCnpj,
    handleInputChange, handleSubmit,
    handleEditCliente, openModal,
    buscarCep, buscarCnpj,
  }
}
