import React from 'react'
import { PlusIcon, XMarkIcon, ClockIcon, EnvelopeIcon, PhoneIcon, PencilIcon, ChatBubbleLeftIcon, DocumentTextIcon, CheckCircleIcon, SparklesIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline'
import type { Vendedor, Cliente } from '../../types'
import { fetchVendedorHistorico, updateVendedorCredentials, type VendedorHistoricoItem } from '../../lib/botApi'
import { formatTelefone } from '../../utils/validators'
import { fetchAcademiaData, estadoBloco, FASES } from '../../lib/academia'
import { useParametrosListas } from '../../lib/parametrosListas'

function getActiveSecs(id: number): number {
  const base = parseInt(localStorage.getItem(`crm_active_secs_${id}`) || '0', 10)
  const segStart = localStorage.getItem(`crm_segment_start_${id}`)
  if (!segStart) return base
  return base + Math.floor((Date.now() - new Date(segStart).getTime()) / 1000)
}

function formatSecs(secs: number): string {
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return h > 0
    ? `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
    : `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
}

function useOnlineStatus(vendedorIds: number[]): Record<number, boolean> {
  const [status, setStatus] = React.useState<Record<number, boolean>>(() => {
    const s: Record<number, boolean> = {}
    vendedorIds.forEach(id => { s[id] = !!localStorage.getItem(`crm_segment_start_${id}`) })
    return s
  })
  React.useEffect(() => {
    const update = () => {
      const s: Record<number, boolean> = {}
      vendedorIds.forEach(id => { s[id] = !!localStorage.getItem(`crm_segment_start_${id}`) })
      setStatus(s)
    }
    update()
    const tid = setInterval(update, 5000)
    return () => clearInterval(tid)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(vendedorIds)])
  return status
}

function useSessionTimer(vendedorId: number | null) {
  const [elapsed, setElapsed] = React.useState<number>(0)

  React.useEffect(() => {
    if (!vendedorId) { setElapsed(0); return }
    const tick = () => setElapsed(getActiveSecs(vendedorId))
    tick()
    const tid = setInterval(tick, 1000)
    return () => clearInterval(tid)
  }, [vendedorId])

  if (elapsed <= 0) return null
  return formatSecs(elapsed)
}

function AcademiaResumoVendedor({ vendedor }: { vendedor: Vendedor }) {
  const [resumo, setResumo] = React.useState<{ bloco: string; certificacoes: string; termo: string } | null>(null)
  React.useEffect(() => {
    let ativo = true
    fetchAcademiaData(vendedor.id).then(data => {
      if (!ativo) return
      const atual = data.blocos.find(b => ['disponivel', 'em_andamento', 'em_reforco'].includes(estadoBloco(data, b))) || data.blocos[data.blocos.length - 1]
      const concluidos = data.progresso.filter(p => p.estado === 'concluido').length
      setResumo({
        bloco: atual ? `${atual.ordem}. ${atual.nome}` : '—',
        certificacoes: `${concluidos} de ${data.blocos.length} blocos concluídos`,
        termo: vendedor.academiaTermoVersao || '—',
      })
    }).catch(() => setResumo(null))
    return () => { ativo = false }
  }, [vendedor.id, vendedor.academiaTermoVersao])
  return (
    <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-3">Academia (somente leitura)</h3>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
        <div className="p-3 bg-gray-50 rounded-apple"><p className="text-xs text-gray-500">Fase atual</p><b>{FASES[vendedor.academiaFase || 'reciclagem'] || 'Reciclagem'}</b></div>
        <div className="p-3 bg-gray-50 rounded-apple"><p className="text-xs text-gray-500">Bloco da trilha</p><b>{resumo?.bloco || 'Carregando...'}</b></div>
        <div className="p-3 bg-gray-50 rounded-apple"><p className="text-xs text-gray-500">Certificações</p><b>{resumo?.certificacoes || '—'}</b></div>
        <div className="p-3 bg-gray-50 rounded-apple"><p className="text-xs text-gray-500">Termo</p><b>{resumo?.termo || '—'}</b></div>
      </div>
    </div>
  )
}

const VendedoresView: React.FC<{
  vendedores: Vendedor[]
  clientes: Cliente[]
  loggedUser: Vendedor | null
  onAddVendedor: (email: string, senha: string, v: Omit<Vendedor, 'id' | 'usuario' | 'senha'>) => void
  onUpdateVendedor: (v: Vendedor) => void
}> = ({ vendedores, clientes, loggedUser, onAddVendedor, onUpdateVendedor }) => {
  const [selectedVendedorId, setSelectedVendedorId] = React.useState<number | null>(null)
  const [showModal, setShowModal] = React.useState(false)
  const [newNome, setNewNome] = React.useState('')
  const [newEmail, setNewEmail] = React.useState('')
  const [newTelefone, setNewTelefone] = React.useState('')
  const [newCargo, setNewCargo] = React.useState<Vendedor['cargo']>('vendedor')
  const [newFuncao, setNewFuncao] = React.useState('nao_definida')
  const [newVinculo, setNewVinculo] = React.useState('nao_definido')
  const [newStatusVendedor, setNewStatusVendedor] = React.useState('em_formacao')
  const [newDataEntrada, setNewDataEntrada] = React.useState('')
  const [newGestorId, setNewGestorId] = React.useState('')
  const [newMetaVendas, setNewMetaVendas] = React.useState('150000')
  const [newMetaLeads, setNewMetaLeads] = React.useState('10')
  const [newMetaConversao, setNewMetaConversao] = React.useState('15')
  const [newSenha, setNewSenha] = React.useState('')
  const [addError, setAddError] = React.useState('')
  const [isAdding, setIsAdding] = React.useState(false)

  const [editingMetas, setEditingMetas] = React.useState(false)
  const [editingDados, setEditingDados] = React.useState(false)
  const { parametros } = useParametrosListas()
  const opcoesDado = (key: 'funcao_vendedor' | 'vinculo_vendedor' | 'status_vendedor', atual?: string | null) => {
    const lista = [...((parametros.listas as any)[key] || [])].sort((a: any, b: any) => a.ordem - b.ordem)
    return lista.filter((o: any) => o.ativo || o.valor === atual).map((o: any) => <option key={o.valor} value={o.valor}>{o.label}</option>)
  }
  const labelDado = (key: 'funcao_vendedor' | 'vinculo_vendedor' | 'status_vendedor', valor?: string | null) => {
    if (!valor || valor === 'nao_definida' || valor === 'nao_definido') return 'Não definido'
    const o = ((parametros.listas as any)[key] || []).find((x: any) => x.valor === valor)
    return o ? o.label : valor
  }
  const [editMetaVendas, setEditMetaVendas] = React.useState('')
  const [editMetaLeads, setEditMetaLeads] = React.useState('')
  const [editMetaConversao, setEditMetaConversao] = React.useState('')
  const [editFuncao, setEditFuncao] = React.useState('vendedor_industria')
  const [editVinculo, setEditVinculo] = React.useState('clt')
  const [editStatusVendedor, setEditStatusVendedor] = React.useState('ativo')
  const [editDataEntrada, setEditDataEntrada] = React.useState('')
  const [editGestorId, setEditGestorId] = React.useState('')
  const [historico, setHistorico] = React.useState<VendedorHistoricoItem[]>([])
  const [historicoLoading, setHistoricoLoading] = React.useState(false)

  const [editingCredenciais, setEditingCredenciais] = React.useState(false)
  const [editEmail, setEditEmail] = React.useState('')
  const [editSenha, setEditSenha] = React.useState('')
  const [credenciaisError, setCredenciaisError] = React.useState('')
  const [credenciaisSaving, setCredenciaisSaving] = React.useState(false)
  const [credenciaisSuccess, setCredenciaisSuccess] = React.useState('')

  const isManager = loggedUser?.cargo === 'gerente' || loggedUser?.cargo === 'sdr'
  const sessionTimer = useSessionTimer(isManager && selectedVendedorId ? selectedVendedorId : null)
  const onlineStatus = useOnlineStatus(isManager ? vendedores.map(v => v.id) : [])

  const selectedVendedor = vendedores.find(v => v.id === selectedVendedorId) ?? null

  React.useEffect(() => {
    if (!selectedVendedorId) { setHistorico([]); return }
    setHistoricoLoading(true)
    fetchVendedorHistorico(selectedVendedorId)
      .then(res => setHistorico(res.atividades))
      .catch(() => setHistorico([]))
      .finally(() => setHistoricoLoading(false))
  }, [selectedVendedorId])

  const getVendedorMetrics = (vendedor: Vendedor) => {
    const cardsAtivos = clientes.filter(c => !c.arquivadoDuplicata && c.vendedorId === vendedor.id)
    const porChave = new Map<string, typeof cardsAtivos[number]>()
    for (const c of cardsAtivos) {
      const doc = (c.cnpj || c.cpf || '').replace(/\D/g, '')
      const ch = (doc.length === 14 || doc.length === 11) ? `doc:${doc}` : c.empresaFunilId ? `ef:${c.empresaFunilId}` : `id:${c.id}`
      if (!porChave.has(ch) || (porChave.get(ch)!.novoCiclo && !c.novoCiclo)) porChave.set(ch, c)
    }
    const clientesVendedor = Array.from(porChave.values())
    const totalLeads = clientesVendedor.length
    const valorPipeline = cardsAtivos.reduce((sum, c) => sum + (c.valorEstimado || 0), 0)
    const conversoes = cardsAtivos.filter(c => c.etapa === 'follow_up').length
    const taxaConversao = totalLeads > 0 ? (conversoes / totalLeads) * 100 : 0
    return { totalLeads, valorPipeline, conversoes, taxaConversao, clientesVendedor }
  }

  const vendedoresVisiveis = isManager ? vendedores : vendedores.filter(v => v.id === loggedUser?.id)
  const ranking = [...vendedoresVisiveis]
    .filter(v => v.ativo)
    .map(v => ({ ...v, metrics: getVendedorMetrics(v) }))
    .sort((a, b) => b.metrics.valorPipeline - a.metrics.valorPipeline)

  const getCargoLabel = (cargo: Vendedor['cargo']) => {
    switch (cargo) { case 'gerente': return 'Gerente'; case 'sdr': return 'SDR'; default: return 'Vendedor' }
  }
  const getCargoBadge = (cargo: Vendedor['cargo']) => {
    switch (cargo) { case 'gerente': return 'bg-purple-100 text-purple-800'; case 'sdr': return 'bg-blue-100 text-blue-800'; default: return 'bg-green-100 text-green-800' }
  }
  const getBarColor = (pct: number) => {
    if (pct >= 100) return 'bg-green-500'; if (pct >= 75) return 'bg-blue-500'; if (pct >= 50) return 'bg-yellow-500'; return 'bg-red-500'
  }

  const handleAddVendedor = async () => {
    if (!newNome.trim() || !newEmail.trim() || !newSenha.trim()) return
    if (newSenha.trim().length < 6) { setAddError('Senha deve ter pelo menos 6 caracteres'); return }
    setAddError('')
    setIsAdding(true)
    try {
      const initials = newNome.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
      await onAddVendedor(newEmail.trim(), newSenha.trim(), {
        nome: newNome.trim(), email: newEmail.trim(), telefone: newTelefone.trim(),
        cargo: newCargo, avatar: initials,
        metaVendas: Number(newMetaVendas) || 150000, metaLeads: Number(newMetaLeads) || 10,
        metaConversao: Number(newMetaConversao) || 15, ativo: true,
        funcao: newFuncao as any, vinculo: newVinculo as any, statusVendedor: newStatusVendedor as any, dataEntrada: newDataEntrada || null, gestorId: newGestorId ? Number(newGestorId) : null, academiaFase: 'formacao'
      })
      setNewNome(''); setNewEmail(''); setNewTelefone(''); setNewSenha(''); setShowModal(false)
    } catch (err: any) {
      setAddError(err?.message || 'Erro ao cadastrar vendedor')
    } finally {
      setIsAdding(false)
    }
  }

  const handleSaveMetas = () => {
    if (!selectedVendedor) return
    const atualizado = {
      ...selectedVendedor,
      metaVendas: Number(editMetaVendas) || selectedVendedor.metaVendas,
      metaLeads: Number(editMetaLeads) || selectedVendedor.metaLeads,
      metaConversao: Number(editMetaConversao) || selectedVendedor.metaConversao,
    }
    onUpdateVendedor(atualizado)
    setEditingMetas(false)
  }

  const handleSaveDados = () => {
    if (!selectedVendedor) return
    const atualizado = {
      ...selectedVendedor,
      funcao: editFuncao as any, vinculo: editVinculo as any, statusVendedor: editStatusVendedor as any,
      dataEntrada: editDataEntrada || null, gestorId: editGestorId ? Number(editGestorId) : null,
    }
    onUpdateVendedor(atualizado)
    setEditingDados(false)
  }

  const isGerente = loggedUser?.cargo === 'gerente'

  const handleSaveCredenciais = async () => {
    if (!selectedVendedor) return
    if (!editEmail.trim() && !editSenha.trim()) { setCredenciaisError('Informe um novo email e/ou senha'); return }
    if (editSenha.trim() && editSenha.trim().length < 6) { setCredenciaisError('Senha deve ter pelo menos 6 caracteres'); return }
    setCredenciaisError('')
    setCredenciaisSaving(true)
    try {
      await updateVendedorCredentials(selectedVendedor.id, {
        email: editEmail.trim() || undefined,
        senha: editSenha.trim() || undefined,
      })
      if (editEmail.trim() && editEmail.trim() !== selectedVendedor.email) {
        onUpdateVendedor({ ...selectedVendedor, email: editEmail.trim() })
      }
      setCredenciaisSuccess('Credenciais atualizadas com sucesso!')
      setEditSenha('')
      setEditingCredenciais(false)
      setTimeout(() => setCredenciaisSuccess(''), 4000)
    } catch (err: any) {
      setCredenciaisError(err?.message || 'Erro ao atualizar credenciais')
    } finally {
      setCredenciaisSaving(false)
    }
  }

  if (selectedVendedor) {
    const m = getVendedorMetrics(selectedVendedor)
    const pctVendas = Math.min((m.valorPipeline / selectedVendedor.metaVendas) * 100, 100)
    const pctLeads = Math.min((m.totalLeads / selectedVendedor.metaLeads) * 100, 100)
    const pctConversao = Math.min((m.taxaConversao / selectedVendedor.metaConversao) * 100, 100)

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedVendedorId(null)} className="px-3 py-2 bg-white border border-gray-300 rounded-apple hover:bg-gray-50 text-sm font-medium text-gray-700">← Voltar</button>
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Perfil do Vendedor</h1>
        </div>

        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xl sm:text-2xl font-bold text-primary-700">{selectedVendedor.avatar}</span>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">{selectedVendedor.nome}</h2>
              <div className="flex items-center gap-3 mt-1">
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getCargoBadge(selectedVendedor.cargo)}`}>{getCargoLabel(selectedVendedor.cargo)}</span>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${selectedVendedor.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{selectedVendedor.ativo ? 'Ativo' : 'Inativo'}</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-6 mt-3 text-sm text-gray-600">
                <span className="truncate inline-flex items-center gap-1.5"><EnvelopeIcon className="h-3.5 w-3.5 text-gray-400" /> {selectedVendedor.email}</span>
                <span className="inline-flex items-center gap-1.5"><PhoneIcon className="h-3.5 w-3.5 text-gray-400" /> {selectedVendedor.telefone}</span>
              </div>
            </div>
            {isManager && (
              <button onClick={() => onUpdateVendedor({ ...selectedVendedor, ativo: !selectedVendedor.ativo })} className={`px-4 py-2 rounded-apple text-sm font-semibold self-start ${selectedVendedor.ativo ? 'bg-red-50 text-red-700 border-2 border-red-200 hover:bg-red-100' : 'bg-green-600 text-white hover:bg-green-700'}`}>
                {selectedVendedor.ativo ? 'Desativar' : 'Ativar'}
              </button>
            )}
          </div>
        </div>

        {/* Session Timer — visible only to manager */}
        {isManager && (
          <div className={`rounded-apple border p-4 flex items-center justify-between ${
            sessionTimer
              ? 'bg-green-50 border-green-200'
              : 'bg-gray-50 border-gray-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                sessionTimer ? 'bg-green-500' : 'bg-gray-400'
              }`} />
              <div>
                <p className="text-sm font-semibold text-gray-800">⏱️ Tempo no CRM hoje</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {sessionTimer ? 'Sessão ativa agora' : 'Fora do sistema'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-bold font-mono tracking-tight ${
                sessionTimer ? 'text-green-700' : 'text-gray-400'
              }`}>
                {sessionTimer ?? '--:--'}
              </p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Credenciais de Acesso</h3>
            {isGerente && !editingCredenciais && (
              <button
                onClick={() => { setEditingCredenciais(true); setEditEmail(selectedVendedor.email); setEditSenha(''); setCredenciaisError('') }}
                className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50 font-medium"
              ><span className="inline-flex items-center gap-1.5"><PencilIcon className="h-3.5 w-3.5" /> Editar Login/Senha</span></button>
            )}
          </div>

          {credenciaisSuccess && (
            <div className="mb-4 p-3 rounded-apple bg-green-50 border border-green-200 text-sm text-green-700 font-medium">
              {credenciaisSuccess}
            </div>
          )}

          {editingCredenciais ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email (login)</label>
                  <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nova Senha</label>
                  <input type="password" value={editSenha} onChange={(e) => setEditSenha(e.target.value)} placeholder="Deixe em branco para não alterar" className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
              {credenciaisError && <p className="text-sm text-red-600 font-medium">{credenciaisError}</p>}
              <div className="flex gap-2">
                <button onClick={() => { setEditingCredenciais(false); setCredenciaisError('') }} disabled={credenciaisSaving} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50 disabled:opacity-50">Cancelar</button>
                <button onClick={handleSaveCredenciais} disabled={credenciaisSaving} className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-apple hover:bg-primary-700 disabled:opacity-50">{credenciaisSaving ? 'Salvando...' : 'Salvar'}</button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Email (login)</p><p className="text-sm font-semibold text-gray-900 mt-1">{selectedVendedor.email}</p></div>
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Senha</p><p className="text-sm font-semibold text-gray-900 mt-1">••••••••</p><p className="text-[10px] text-gray-400 mt-1">Gerenciada pelo Supabase Auth</p></div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-4"><p className="text-sm text-gray-600">Clientes</p><p className="text-2xl font-bold text-gray-900">{m.totalLeads}</p></div>
          <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-4"><p className="text-sm text-gray-600">Pipeline</p><p className="text-2xl font-bold text-gray-900">R$ {m.valorPipeline.toLocaleString('pt-BR')}</p></div>
          <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-4"><p className="text-sm text-gray-600">Conversões</p><p className="text-2xl font-bold text-green-600">{m.conversoes}</p></div>
          <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-4"><p className="text-sm text-gray-600">Taxa Conversão</p><p className="text-2xl font-bold text-purple-600">{m.taxaConversao.toFixed(1)}%</p></div>
        </div>

        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Dados do vendedor</h3>
            {!editingDados ? (
              isManager && <button onClick={() => { setEditingDados(true); setEditFuncao(selectedVendedor.funcao || 'nao_definida'); setEditVinculo(selectedVendedor.vinculo || 'nao_definido'); setEditStatusVendedor(selectedVendedor.statusVendedor || 'em_formacao'); setEditDataEntrada(selectedVendedor.dataEntrada || ''); setEditGestorId(String(selectedVendedor.gestorId || '')) }} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50 font-medium"><span className="inline-flex items-center gap-1.5"><PencilIcon className="h-3.5 w-3.5" /> Editar</span></button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setEditingDados(false)} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50">Cancelar</button>
                <button onClick={handleSaveDados} className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-apple hover:bg-primary-700">Salvar</button>
              </div>
            )}
          </div>
          {editingDados ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Função</label><select value={editFuncao} onChange={e=>setEditFuncao(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('funcao_vendedor', editFuncao)}</select></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Vínculo</label><select value={editVinculo} onChange={e=>setEditVinculo(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('vinculo_vendedor', editVinculo)}</select></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Status</label><select value={editStatusVendedor} onChange={e=>setEditStatusVendedor(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('status_vendedor', editStatusVendedor)}</select></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Data de entrada</label><input type="date" value={editDataEntrada} onChange={e=>setEditDataEntrada(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple"/></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Gestor</label><select value={editGestorId} onChange={e=>setEditGestorId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple"><option value="">—</option>{vendedores.map(v=><option key={v.id} value={v.id}>{v.nome}</option>)}</select></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Função</p><p className="text-sm font-semibold text-gray-900 mt-1">{labelDado('funcao_vendedor', selectedVendedor.funcao)}</p></div>
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Vínculo</p><p className="text-sm font-semibold text-gray-900 mt-1">{labelDado('vinculo_vendedor', selectedVendedor.vinculo)}</p></div>
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Status</p><p className="text-sm font-semibold text-gray-900 mt-1">{labelDado('status_vendedor', selectedVendedor.statusVendedor)}</p></div>
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Data de entrada</p><p className="text-sm font-semibold text-gray-900 mt-1">{selectedVendedor.dataEntrada ? new Date(selectedVendedor.dataEntrada + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}</p></div>
              <div className="p-3 rounded-apple border border-gray-200 bg-gray-50"><p className="text-xs text-gray-500">Gestor</p><p className="text-sm font-semibold text-gray-900 mt-1">{vendedores.find(v => v.id === selectedVendedor.gestorId)?.nome || '—'}</p></div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Metas Individuais</h3>
            {!editingMetas ? (
              isManager && <button onClick={() => { setEditingMetas(true); setEditMetaVendas(String(selectedVendedor.metaVendas)); setEditMetaLeads(String(selectedVendedor.metaLeads)); setEditMetaConversao(String(selectedVendedor.metaConversao)) }} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50 font-medium"><span className="inline-flex items-center gap-1.5"><PencilIcon className="h-3.5 w-3.5" /> Editar metas</span></button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setEditingMetas(false)} className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-apple hover:bg-gray-50">Cancelar</button>
                <button onClick={handleSaveMetas} className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-apple hover:bg-primary-700">Salvar</button>
              </div>
            )}
          </div>
          {editingMetas ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Meta Vendas (R$)</label><input type="number" value={editMetaVendas} onChange={(e) => setEditMetaVendas(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Meta Leads</label><input type="number" value={editMetaLeads} onChange={(e) => setEditMetaLeads(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Meta Conversão (%)</label><input type="number" value={editMetaConversao} onChange={(e) => setEditMetaConversao(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-apple border border-gray-200">
                <div className="flex items-center justify-between mb-2"><p className="text-sm font-medium text-gray-600">Vendas</p><p className="text-sm font-bold text-gray-900">R$ {m.valorPipeline.toLocaleString('pt-BR')} / {selectedVendedor.metaVendas.toLocaleString('pt-BR')}</p></div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden"><div className={`h-3 rounded-full transition-all duration-500 ${getBarColor(pctVendas)}`} style={{ width: `${pctVendas}%` }}></div></div>
                <p className="text-xs text-gray-500 mt-1">{pctVendas.toFixed(0)}% da meta</p>
              </div>
              <div className="p-4 rounded-apple border border-gray-200">
                <div className="flex items-center justify-between mb-2"><p className="text-sm font-medium text-gray-600">Leads</p><p className="text-sm font-bold text-gray-900">{m.totalLeads} / {selectedVendedor.metaLeads}</p></div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden"><div className={`h-3 rounded-full transition-all duration-500 ${getBarColor(pctLeads)}`} style={{ width: `${pctLeads}%` }}></div></div>
                <p className="text-xs text-gray-500 mt-1">{pctLeads.toFixed(0)}% da meta</p>
              </div>
              <div className="p-4 rounded-apple border border-gray-200">
                <div className="flex items-center justify-between mb-2"><p className="text-sm font-medium text-gray-600">Conversão</p><p className="text-sm font-bold text-gray-900">{m.taxaConversao.toFixed(1)}% / {selectedVendedor.metaConversao}%</p></div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden"><div className={`h-3 rounded-full transition-all duration-500 ${getBarColor(pctConversao)}`} style={{ width: `${pctConversao}%` }}></div></div>
                <p className="text-xs text-gray-500 mt-1">{pctConversao.toFixed(0)}% da meta</p>
              </div>
            </div>
          )}
        </div>

        <AcademiaResumoVendedor vendedor={selectedVendedor} />

        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200"><h3 className="text-lg font-semibold text-gray-900">Clientes Atribuídos ({m.clientesVendedor.length})</h3></div>
          <div className="p-6">
            {m.clientesVendedor.length === 0 ? <p className="text-gray-500 text-sm">Nenhum cliente atribuído a este vendedor.</p> : (
              <div className="space-y-2">
                {m.clientesVendedor.map(c => (
                  <div key={c.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-apple border border-gray-200">
                    <div><p className="font-medium text-sm text-gray-900">{c.razaoSocial}</p><p className="text-xs text-gray-500">{c.contatoNome} • {c.etapa}</p></div>
                    <div className="text-right"><p className="text-sm font-semibold text-gray-900">R$ {(c.valorEstimado || 0).toLocaleString('pt-BR')}</p><p className="text-xs text-gray-500">Score: {c.score || 0}</p></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Histórico de Atividades do Vendedor */}
        <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center gap-2">
            <ClockIcon className="h-5 w-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">Histórico de Atividades</h3>
            <span className="text-sm text-gray-500 ml-auto">{historico.length} ação(ões)</span>
          </div>
          <div className="p-6">
            {historicoLoading ? (
              <p className="text-gray-500 text-sm text-center py-4">Carregando histórico...</p>
            ) : historico.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-4">Nenhuma atividade registrada para este vendedor.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {historico.map(a => (
                  <div key={a.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-apple border border-gray-200">
                    <span className="flex-shrink-0 mt-0.5 text-gray-400">
                      {a.tipo === 'whatsapp' ? <ChatBubbleLeftIcon className="h-4 w-4" /> : a.tipo === 'email' ? <EnvelopeIcon className="h-4 w-4" /> : a.tipo === 'nota' ? <DocumentTextIcon className="h-4 w-4" /> : a.tipo === 'tarefa' ? <CheckCircleIcon className="h-4 w-4" /> : a.tipo === 'ia' ? <SparklesIcon className="h-4 w-4" /> : a.tipo === 'ligacao' ? <PhoneIcon className="h-4 w-4" /> : <ClipboardDocumentListIcon className="h-4 w-4" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">{a.descricao}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(a.timestamp).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Equipe de Vendas</h1>
          <p className="mt-1 text-sm text-gray-600">Gerencie sua equipe, acompanhe metas e performance individual</p>
        </div>
        {isManager && (
          <button onClick={() => setShowModal(true)} className="px-4 py-2.5 bg-primary-600 text-white rounded-apple hover:bg-primary-700 shadow-apple-sm flex items-center self-start">
            <PlusIcon className="h-4 w-4 mr-2" /> Novo Vendedor
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {vendedoresVisiveis.map(v => {
            const m = getVendedorMetrics(v)
            const pctVendas = Math.min((m.valorPipeline / v.metaVendas) * 100, 100)
            const isOnline = isManager && !!onlineStatus[v.id]
            return (
              <div key={v.id} onClick={() => setSelectedVendedorId(v.id)} className={`bg-white rounded-apple shadow-apple-sm border-2 p-6 hover:border-primary-300 transition-all cursor-pointer ${
                isOnline ? 'border-green-300' : 'border-gray-200'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${v.ativo ? 'bg-primary-100' : 'bg-gray-200'}`}>
                      <span className={`text-sm font-bold ${v.ativo ? 'text-primary-700' : 'text-gray-500'}`}>{v.avatar}</span>
                    </div>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{v.nome}</h3>
                    <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${getCargoBadge(v.cargo)}`}>{getCargoLabel(v.cargo)}</span>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-gray-600">Clientes</span><span className="font-semibold text-gray-900">{m.totalLeads}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-gray-600">Pipeline</span><span className="font-semibold text-gray-900">R$ {m.valorPipeline.toLocaleString('pt-BR')}</span></div>
                  <div>
                    <div className="flex justify-between text-xs mb-1"><span className="text-gray-500">Meta vendas</span><span className="font-semibold text-gray-700">{pctVendas.toFixed(0)}%</span></div>
                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden"><div className={`h-2 rounded-full ${getBarColor(pctVendas)}`} style={{ width: `${pctVendas}%` }}></div></div>
                  </div>
                </div>
                {isOnline && (
                  <p className="text-xs text-green-600 font-semibold mt-2 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full inline-block" />
                    Online agora
                  </p>
                )}
                {!v.ativo && <p className="text-xs text-red-500 mt-2 font-semibold">Inativo</p>}
              </div>
            )
          })}
      </div>

      <div className="bg-white rounded-apple shadow-apple-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200"><h3 className="text-lg font-semibold text-gray-900">Ranking da Equipe</h3></div>
        <div className="p-6">
          <div className="space-y-3">
            {ranking.map((v, index) => {
              const pos = index + 1
              return (
                <div key={v.id} className="flex items-center gap-4 p-4 rounded-apple border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-transparent transition-all hover:shadow-apple-sm">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${index === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' : index === 1 ? 'bg-gray-200 text-gray-600 dark:bg-white/10 dark:text-gray-300' : index === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400' : 'bg-gray-100 text-gray-400 dark:bg-white/5 dark:text-gray-500'}`}>{pos}</div>
                  <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center"><span className="text-sm font-bold text-primary-700">{v.avatar}</span></div>
                  <div className="flex-1"><p className="font-semibold text-gray-900">{v.nome}</p><p className="text-xs text-gray-500">{getCargoLabel(v.cargo)} • {v.metrics.totalLeads} clientes</p></div>
                  <div className="text-right"><p className="text-lg font-bold text-gray-900">R$ {v.metrics.valorPipeline.toLocaleString('pt-BR')}</p><p className="text-xs text-gray-500">Conversão: {v.metrics.taxaConversao.toFixed(1)}%</p></div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-apple shadow-apple-lg max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Novo Vendedor</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><XMarkIcon className="h-6 w-6" /></button>
            </div>
            <div className="space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Nome *</label><input value={newNome} onChange={(e) => setNewNome(e.target.value)} placeholder="Nome completo" className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Email *</label><input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="email@empresa.com" className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label><input type="tel" value={newTelefone} onChange={(e) => setNewTelefone(formatTelefone(e.target.value))} placeholder="(00) 99999-0000" maxLength={16} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
              </div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Cargo</label><select value={newCargo} onChange={(e) => setNewCargo(e.target.value as Vendedor['cargo'])} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500"><option value="vendedor">Vendedor</option><option value="sdr">SDR</option><option value="gerente">Gerente</option></select></div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Função</label><select value={newFuncao} onChange={e=>setNewFuncao(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('funcao_vendedor', newFuncao)}</select></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Vínculo</label><select value={newVinculo} onChange={e=>setNewVinculo(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('vinculo_vendedor', newVinculo)}</select></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Status</label><select value={newStatusVendedor} onChange={e=>setNewStatusVendedor(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple">{opcoesDado('status_vendedor', newStatusVendedor)}</select></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Data de entrada</label><input type="date" value={newDataEntrada} onChange={e=>setNewDataEntrada(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple"/></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Gestor</label><select value={newGestorId} onChange={e=>setNewGestorId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple"><option value="">—</option>{vendedores.map(v=><option key={v.id} value={v.id}>{v.nome}</option>)}</select></div>
              </div>
              <div className="border-t border-gray-200 pt-4">
                <p className="text-sm font-semibold text-gray-700 mb-3">Credenciais de Acesso</p>
                <p className="text-xs text-gray-500 mb-3">O email acima será o login. Defina a senha abaixo (mínimo 6 caracteres).</p>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Senha *</label>
                  <input type="password" value={newSenha} onChange={(e) => setNewSenha(e.target.value)} placeholder="Mínimo 6 caracteres" className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" />
                </div>
                {addError && <div className="mt-2 bg-red-50 border border-red-200 rounded-apple p-2 text-xs text-red-700">{addError}</div>}
              </div>
              <div className="border-t border-gray-200 pt-4">
                <p className="text-sm font-semibold text-gray-700 mb-3">Metas Mensais</p>
                <div className="grid grid-cols-3 gap-3">
                  <div><label className="block text-xs text-gray-600 mb-1">Vendas (R$)</label><input type="number" value={newMetaVendas} onChange={(e) => setNewMetaVendas(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" /></div>
                  <div><label className="block text-xs text-gray-600 mb-1">Leads</label><input type="number" value={newMetaLeads} onChange={(e) => setNewMetaLeads(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" /></div>
                  <div><label className="block text-xs text-gray-600 mb-1">Conversão (%)</label><input type="number" value={newMetaConversao} onChange={(e) => setNewMetaConversao(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-apple focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm" /></div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 bg-white border border-gray-300 rounded-apple hover:bg-gray-50">Cancelar</button>
              <button onClick={handleAddVendedor} disabled={isAdding || !newNome.trim() || !newEmail.trim() || !newSenha.trim()} className="px-4 py-2 bg-primary-600 text-white rounded-apple hover:bg-primary-700 disabled:bg-gray-400 shadow-apple-sm">{isAdding ? 'Cadastrando...' : 'Cadastrar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default VendedoresView
