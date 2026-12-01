import React from 'react'
import { PaperAirplaneIcon, Cog6ToothIcon, SparklesIcon } from '@heroicons/react/24/outline'
import AutomacoesView from './AutomacoesView'
import ConfiguracaoTarefasView from './ConfiguracaoTarefasView'
import CriarAutomacaoView from './CriarAutomacaoView'
import type { Cliente, Interacao, Vendedor, TemplateMsg } from '../../types'

export type AbaAutomacao = 'disparos' | 'regras' | 'construtor'

interface AutomacoesUnificadoViewProps {
  abaInicial?: AbaAutomacao
  clientes: Cliente[]
  vendedores: Vendedor[]
  templates: TemplateMsg[]
  loggedUser: Vendedor | null
  showToast: (tipo: 'success' | 'error', texto: string) => void
  onAction: (cliente: Cliente, canal: Interacao['tipo'], tipo: 'propaganda' | 'contato') => void
}

const abas: Array<{ id: AbaAutomacao; label: string; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }> = [
  { id: 'disparos', label: 'Disparos', icon: PaperAirplaneIcon },
  { id: 'regras', label: 'Regras de Tarefas', icon: Cog6ToothIcon },
  { id: 'construtor', label: 'Construtor', icon: SparklesIcon },
]

const AutomacoesUnificadoView: React.FC<AutomacoesUnificadoViewProps> = ({
  abaInicial = 'disparos', clientes, vendedores, templates, loggedUser, showToast, onAction,
}) => {
  const [aba, setAba] = React.useState<AbaAutomacao>(abaInicial)
  const [montadas, setMontadas] = React.useState<Set<AbaAutomacao>>(new Set([abaInicial]))

  React.useEffect(() => {
    setMontadas(prev => prev.has(aba) ? prev : new Set(prev).add(aba))
  }, [aba])

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {abas.map(a => {
          const Icon = a.icon
          const ativa = aba === a.id
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                ativa ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {a.label}
            </button>
          )
        })}
      </div>

      {/* Componentes montados uma única vez e alternados por visibilidade,
          preservando estado interno ao trocar de aba */}
      <div className={aba === 'disparos' ? '' : 'hidden'}>
        {montadas.has('disparos') && <AutomacoesView
          clientes={clientes}
          vendedores={vendedores}
          templates={templates}
          loggedUser={loggedUser}
          showToast={showToast}
          onAction={onAction}
        />}
      </div>
      <div className={aba === 'regras' ? '' : 'hidden'}>
        {montadas.has('regras') && <ConfiguracaoTarefasView loggedUser={loggedUser} />}
      </div>
      <div className={aba === 'construtor' ? '' : 'hidden'}>
        {montadas.has('construtor') && <CriarAutomacaoView loggedUser={loggedUser} />}
      </div>
    </div>
  )
}

export default AutomacoesUnificadoView
