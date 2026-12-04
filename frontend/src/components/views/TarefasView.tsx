import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import WhatsAppIcon from '../icons/WhatsAppIcon'
import {
  XMarkIcon, PlusIcon, SparklesIcon, PhoneIcon, EnvelopeIcon,
  ChatBubbleLeftIcon, DevicePhoneMobileIcon, RocketLaunchIcon,
  CheckCircleIcon, ClockIcon, FireIcon, CalendarDaysIcon,
  ChevronDownIcon, ChevronUpIcon, ChevronLeftIcon, ChevronRightIcon, FunnelIcon, BoltIcon,
  ExclamationTriangleIcon, ArrowPathIcon, BuildingOfficeIcon,
  EllipsisHorizontalIcon, InboxIcon, ArrowDownTrayIcon, ArrowUpTrayIcon, UserGroupIcon, UserIcon, MapPinIcon, LinkIcon,
  ArrowUturnRightIcon, ClipboardDocumentListIcon, ArrowTopRightOnSquareIcon, PencilIcon, TrashIcon
} from '@heroicons/react/24/outline'
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid'
import type { Tarefa, TarefaReagendamento, Cliente, Vendedor, Interacao, Pedido, Produto } from '../../types'
import { logger } from '../../utils/logger'
import { formatBrazilianPhone } from '../../utils/validators'
import { insertInteracao, insertAtividade, deleteTarefa } from '../../lib/database'
import { useParametrosListas } from '../../lib/parametrosListas'
import { temJustificativaAtiva } from '../../utils/cadastroCompleto'
import TaskCommPanel from '../TaskCommPanel'
import WhatsAppUserPanel from '../WhatsAppUserPanel'
import Workspace from '../Workspace'
import TimePicker5Min, { isDataHoraNoPassado, arredondarHora5Min } from '../TimePicker5Min'
import FinalizarTarefaInline from '../FinalizarTarefaInline'
import {
  CANAIS_TAREFA,
  CANAL_LABEL,
  clienteJaTemOutraTarefaAberta,
  ehTarefaIncluirProdutos,
  exigeJustificativaPrazoLongo,
  inferirOrigemTarefa,
  OBJETIVO_LABEL,
  OBJETIVOS_TAREFA,
  ObjetivoTarefa,
  obterSaudacaoBrasilia,
  validarFinalizacaoTarefa,
  validarReagendamentoPrazo,
} from '../../utils/tarefaFluxo'
import * as XLSX from 'xlsx'

// ─── Sub-componente: TarefaCard ───────────────────────────────────────────────
const TIPO_CONFIG: Record<string, { Icon: React.ComponentType<{ className?: string }>; label: string; color: string; ring: string }> = {
  ligacao:   { Icon: PhoneIcon,                label: 'Ligação',   color: 'bg-violet-50 border-violet-200', ring: 'ring-violet-400' },
  reuniao:   { Icon: UserGroupIcon,            label: 'Reunião',   color: 'bg-blue-50 border-blue-200',    ring: 'ring-blue-400' },
  email:     { Icon: EnvelopeIcon,             label: 'E-mail',    color: 'bg-sky-50 border-sky-200',      ring: 'ring-sky-400' },
  whatsapp:  { Icon: ChatBubbleLeftIcon,       label: 'WhatsApp',  color: 'bg-green-50 border-green-200',  ring: 'ring-green-400' },
  visita:    { Icon: BuildingOfficeIcon,       label: 'Visita',    color: 'bg-teal-50 border-teal-200',     ring: 'ring-teal-400' },
  'follow-up':{ Icon: ArrowPathIcon,           label: 'Follow-up', color: 'bg-amber-50 border-amber-200', ring: 'ring-amber-400' },
  outro:     { Icon: ClipboardDocumentListIcon, label: 'Outro',    color: 'bg-gray-50 border-gray-200',    ring: 'ring-gray-400' },
}

const PRIORIDADE_CONFIG = {
  alta:  { label: 'Urgente', dot: 'bg-red-500',    text: 'text-red-600',    badge: 'bg-red-100 text-red-700 border-red-200' },
  media: { label: 'Normal',  dot: 'bg-amber-400',  text: 'text-amber-600',  badge: 'bg-amber-100 text-amber-700 border-amber-200' },
  baixa: { label: 'Baixa',   dot: 'bg-gray-300',   text: 'text-gray-500',   badge: 'bg-gray-100 text-gray-600 border-gray-200' },
}

// ─── Sub-componentes do novo layout (dez/2026) ──────────────────────────────

interface TarefaLinhaProps {
  tarefa: Tarefa
  cliente?: Cliente
  vendedor?: Vendedor
  selecionada: boolean
  hojeISO: string
  diasSemContato?: number
  modoConcluida?: boolean
  onSelect: (t: Tarefa) => void
  onFinalizarClick: (t: Tarefa) => void
  fmtDataCurta: (iso?: string) => string
  diasDeAtraso: (data: string) => number
  descricaoLinha: (t: Tarefa, c?: Cliente) => string
  iniciaisVendedor: (nome?: string) => string
}

const TarefaLinha: React.FC<TarefaLinhaProps> = ({
  tarefa, cliente, vendedor, selecionada, hojeISO, diasSemContato, modoConcluida,
  onSelect, onFinalizarClick, fmtDataCurta, diasDeAtraso, descricaoLinha, iniciaisVendedor,
}) => {
  const atrasada = !modoConcluida && tarefa.data && tarefa.data < hojeISO
  const atrasoDias = atrasada ? diasDeAtraso(tarefa.data) : 0
  const tipoLabel = (TIPO_CONFIG[tarefa.tipo] || TIPO_CONFIG.outro).label
  const nReagendamentos = tarefa.reagendamentos?.length || 0
  const done = tarefa.status === 'concluida'

  return (
    <div
      onClick={() => onSelect(tarefa)}
      className={`flex items-center gap-3 px-3 py-2 cursor-pointer border-b border-[#F2F4F7] transition-colors min-h-[64px] ${
        selecionada ? 'bg-[#F5F8FF] border-l-[3px] border-l-[#26407A] pl-[9px]' : 'hover:bg-gray-50 border-l-[3px] border-l-transparent pl-[9px]'
      }`}
    >
      {/* Coluna 1 — botão finalizar */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onFinalizarClick(tarefa) }}
        className="w-7 h-7 flex-shrink-0 rounded-full border-2 border-gray-300 flex items-center justify-center text-gray-400 hover:border-green-500 hover:text-green-600 hover:bg-green-50 transition-colors"
        title={done ? 'Reabrir tarefa' : 'Finalizar tarefa'}
      >
        {done
          ? <CheckCircleSolid className="h-4 w-4 text-green-500" />
          : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="h-3.5 w-3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
        }
      </button>

      {/* Coluna 2 — prazo (duas linhas) */}
      <div className="w-[118px] flex-shrink-0 leading-tight">
        {modoConcluida ? (
          <>
            <p className="text-[14px] font-bold text-gray-700">{fmtDataCurta((tarefa.concluidaEm || '').slice(0, 10) || tarefa.data)}</p>
            <p className="text-[12px] text-[#667085]">concluída · {tipoLabel}</p>
          </>
        ) : atrasada ? (
          <>
            <p className="text-[14px] font-bold text-[#B42318]">{atrasoDias}d atraso</p>
            <p className="text-[12px] text-[#667085]">{fmtDataCurta(tarefa.data)} · {tipoLabel}</p>
          </>
        ) : (
          <>
            <p className="text-[14px] font-bold text-[#26407A]">{tarefa.hora ? tarefa.hora.slice(0, 5) : 'Sem hora'}</p>
            <p className="text-[12px] text-[#667085]">{fmtDataCurta(tarefa.data)} · {tipoLabel}</p>
          </>
        )}
      </div>

      {/* Coluna 3 — cliente e o que fazer */}
      <div className="flex-1 min-w-0 leading-tight">
        {cliente ? (
          <p className="text-[14px] font-bold text-[#101828] truncate" title={cliente.razaoSocial}>{cliente.razaoSocial}</p>
        ) : (
          <p className="text-[14px] text-[#667085] italic">Sem cliente</p>
        )}
        <p className="text-[13px] text-[#475467] truncate">{descricaoLinha(tarefa, cliente)}</p>
      </div>

      {/* Coluna 4 — etiquetas */}
      <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end max-w-[260px]">
        {tarefa.objetivo ? (
          <span className="hidden lg:inline-block px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#EEF2FA] text-[#26407A]">{OBJETIVO_LABEL[tarefa.objetivo] || tarefa.objetivo}</span>
        ) : (
          <span className="hidden lg:inline-block px-2 py-0.5 text-[11px] font-medium rounded-full bg-gray-100 text-gray-500">Sem objetivo</span>
        )}
        {nReagendamentos > 0 && (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF0C7] text-[#B54708]">Reagendada {nReagendamentos}x</span>
        )}
        {tarefa.prioridade === 'alta' && !done && (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF3F2] text-[#B42318]">Urgente</span>
        )}
        {typeof diasSemContato === 'number' && diasSemContato > 60 && (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF3F2] text-[#B42318]">Sem contato {diasSemContato}d</span>
        )}
      </div>

      {/* Coluna 5 — vendedor */}
      <div
        className="w-[30px] h-[30px] flex-shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-[11px] font-bold text-gray-600 uppercase"
        title={vendedor?.nome || 'Sem responsável'}
      >
        {iniciaisVendedor(vendedor?.nome)}
      </div>
    </div>
  )
}

// ─── Painel de detalhe ───────────────────────────────────────────────────────

interface PainelDetalheProps {
  tarefa: Tarefa
  cliente?: Cliente
  vendedor?: Vendedor
  interacoesCliente: Interacao[]
  hojeISO: string
  isGerente: boolean
  outraTarefaAberta?: Tarefa
  exigeProdutosInteresse?: boolean
  produtosCatalogo?: Produto[]
  vendedorLogadoNome: string
  finalizarTick: number
  etapaLabel?: string
  onFechar?: () => void
  onFinalizar: (tarefa: Tarefa, finalizacao: import('../../utils/tarefaFluxo').FinalizacaoTarefaInput) => Promise<void>
  onReagendar: (tarefa: Tarefa, motivo: string, novaData: string, novaHora: string) => void
  onUpdateNota: (tarefa: Tarefa, nota: string) => void
  onDeleteTarefa?: (tarefa: Tarefa) => void
  onAbrirCard?: (cliente: Cliente) => void
  fmtDataCurta: (iso?: string) => string
  diasDeAtraso: (data: string) => number
  tituloSemCliente: (t: Tarefa, c?: Cliente) => string
}

const PainelDetalheTarefa: React.FC<PainelDetalheProps> = ({
  tarefa, cliente, vendedor, interacoesCliente, hojeISO, isGerente, outraTarefaAberta,
  exigeProdutosInteresse, produtosCatalogo, vendedorLogadoNome, finalizarTick, etapaLabel,
  onFechar, onFinalizar, onReagendar, onUpdateNota, onDeleteTarefa, onAbrirCard,
  fmtDataCurta, diasDeAtraso, tituloSemCliente,
}) => {
  const [finalizarOpen, setFinalizarOpen] = useState(false)
  const [reagendarOpen, setReagendarOpen] = useState(false)
  const [editandoNota, setEditandoNota] = useState(false)
  const [nota, setNota] = useState(tarefa.descricao || '')
  const [motivoReag, setMotivoReag] = useState('')
  const [novaDataReag, setNovaDataReag] = useState(tarefa.data)
  const [novaHoraReag, setNovaHoraReag] = useState(tarefa.hora || '')
  const [completing, setCompleting] = useState(false)

  useEffect(() => {
    if (finalizarTick > 0) {
      setFinalizarOpen(true)
      setReagendarOpen(false)
    }
  }, [finalizarTick])

  useEffect(() => {
    setNota(tarefa.descricao || '')
    setNovaDataReag(tarefa.data)
    setNovaHoraReag(tarefa.hora || '')
    setFinalizarOpen(false)
    setReagendarOpen(false)
    setEditandoNota(false)
  }, [tarefa.id])

  const atrasada = tarefa.data && tarefa.data < hojeISO && tarefa.status === 'pendente'
  const atrasoDias = atrasada ? diasDeAtraso(tarefa.data) : 0
  const nReagendamentos = tarefa.reagendamentos?.length || 0
  const ultimoReag = nReagendamentos > 0 ? tarefa.reagendamentos![nReagendamentos - 1] : null
  const tipoLabel = (TIPO_CONFIG[tarefa.tipo] || TIPO_CONFIG.outro).label
  const origemTarefa = inferirOrigemTarefa(tarefa)
  const corContexto = atrasada ? 'text-[#B42318]' : nReagendamentos > 0 ? 'text-[#B54708]' : 'text-[#26407A]'

  const handleConfirmFinalizar = async (finalizacao: import('../../utils/tarefaFluxo').FinalizacaoTarefaInput) => {
    setCompleting(true)
    try {
      await onFinalizar(tarefa, finalizacao)
      setFinalizarOpen(false)
    } finally {
      setCompleting(false)
    }
  }

  const handleConfirmReagendar = () => {
    if (!motivoReag.trim() || !novaDataReag) return
    onReagendar(tarefa, motivoReag.trim(), novaDataReag, novaHoraReag)
    setMotivoReag('')
    setReagendarOpen(false)
  }

  return (
    <div className="bg-white rounded-xl border border-[#EAECF0] overflow-hidden">
      <div className="p-4 space-y-3">
        {onFechar && (
          <button onClick={onFechar} className="flex items-center gap-1 text-sm font-semibold text-[#26407A] mb-1">
            <ChevronLeftIcon className="h-4 w-4" /> Voltar
          </button>
        )}

        {/* Linha de contexto */}
        <p className={`text-[12px] font-bold uppercase tracking-wide ${corContexto}`}>
          {fmtDataCurta(tarefa.data)}{tarefa.hora ? ` · ${tarefa.hora.slice(0, 5)}` : ''} · {tipoLabel}
          {atrasada ? ` · ${atrasoDias}D ATRASO` : ''}
        </p>

        {/* Cliente */}
        {cliente ? (
          <button
            onClick={() => onAbrirCard?.(cliente)}
            className="text-[18px] font-bold text-[#101828] hover:text-[#26407A] text-left leading-tight"
          >
            {cliente.razaoSocial}
          </button>
        ) : (
          <p className="text-[18px] font-bold text-[#667085] italic">Sem cliente</p>
        )}
        <p className="text-[12px] text-[#667085]">
          {[cliente?.enderecoCidade, vendedor?.nome, etapaLabel ? `Card em ${etapaLabel}` : ''].filter(Boolean).join(' · ')}
        </p>

        {/* O que fazer */}
        <div>
          <p className="text-[11px] font-bold text-[#667085] uppercase tracking-wide mb-1">O que fazer</p>
          <p className="text-[14px] font-semibold text-[#101828]">{tituloSemCliente(tarefa, cliente)}</p>
          {editandoNota ? (
            <div className="mt-1 space-y-1.5">
              <textarea
                value={nota}
                onChange={e => setNota(e.target.value)}
                rows={3}
                className="w-full text-[13px] text-[#475467] border border-gray-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 resize-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => { onUpdateNota(tarefa, nota); setEditandoNota(false) }}
                  className="px-3 py-1 text-xs font-semibold text-white bg-[#26407A] rounded-lg"
                >Salvar</button>
                <button onClick={() => { setNota(tarefa.descricao || ''); setEditandoNota(false) }} className="px-3 py-1 text-xs font-semibold text-gray-600 bg-gray-100 rounded-lg">Cancelar</button>
              </div>
            </div>
          ) : (
            tarefa.descricao && <p className="text-[13px] text-[#475467] mt-0.5 whitespace-pre-line">{tarefa.descricao}</p>
          )}
        </div>

        {/* Etiquetas */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {tarefa.objetivo ? (
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#EEF2FA] text-[#26407A]">{OBJETIVO_LABEL[tarefa.objetivo] || tarefa.objetivo}</span>
          ) : (
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-gray-100 text-gray-500">Sem objetivo</span>
          )}
          <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-gray-100 text-gray-500">{origemTarefa === 'automatica' ? 'Automática' : 'Manual'}</span>
          {nReagendamentos > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF0C7] text-[#B54708]">Reagendada {nReagendamentos}x</span>
          )}
          {tarefa.prioridade === 'alta' && tarefa.status === 'pendente' && (
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF3F2] text-[#B42318]">Urgente</span>
          )}
        </div>

        {/* Último motivo de reagendamento */}
        {ultimoReag && (
          <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2">
            <p className="text-[11px] font-bold text-[#B54708] uppercase tracking-wide">Último motivo de reagendamento</p>
            <p className="text-[13px] text-[#475467] mt-0.5">{ultimoReag.motivo}</p>
            <p className="text-[11px] text-[#667085] mt-0.5">
              {fmtDataCurta((ultimoReag.reagendadoEm || '').slice(0, 10))}{ultimoReag.alteradoPor ? ` · por ${ultimoReag.alteradoPor}` : ''} · era {fmtDataCurta(ultimoReag.dataOriginal)}
            </p>
          </div>
        )}

        {/* Últimos contatos */}
        {interacoesCliente.length > 0 && (
          <div>
            <p className="text-[11px] font-bold text-[#667085] uppercase tracking-wide mb-1">Últimos contatos</p>
            <div className="space-y-1.5">
              {interacoesCliente.slice(0, 3).map((it, i) => (
                <div key={i} className="text-[12px] text-[#475467] leading-snug">
                  <span className="font-semibold text-[#101828]">{fmtDataCurta((it.data || '').slice(0, 10))}</span>
                  {' · '}{it.tipo}{it.assunto ? ` — ${it.assunto}` : ''}
                </div>
              ))}
            </div>
            {cliente && onAbrirCard && (
              <button onClick={() => onAbrirCard(cliente)} className="text-[12px] font-semibold text-[#26407A] hover:underline mt-1">
                Ver histórico completo
              </button>
            )}
          </div>
        )}

        {/* Ações */}
        {tarefa.status === 'pendente' && (
          <div className="space-y-2 pt-1">
            {!finalizarOpen ? (
              <button
                onClick={() => { setFinalizarOpen(true); setReagendarOpen(false) }}
                className="w-full h-[44px] rounded-lg bg-[#067647] text-white text-sm font-bold hover:bg-green-800 transition-colors"
              >
                Finalizar e agendar próximo passo
              </button>
            ) : (
              <div className="border border-green-200 rounded-lg p-2 bg-green-50/40">
                <FinalizarTarefaInline
                  tarefa={tarefa}
                  outraTarefaAberta={outraTarefaAberta}
                  cliente={cliente}
                  produtosCatalogo={produtosCatalogo}
                  exigeProdutosInteresse={exigeProdutosInteresse}
                  vendedorNome={vendedorLogadoNome}
                  loading={completing}
                  onConfirm={handleConfirmFinalizar}
                  onCancel={() => setFinalizarOpen(false)}
                />
              </div>
            )}

            {!finalizarOpen && (
              <div className="flex gap-2">
                <button
                  onClick={() => setReagendarOpen(v => !v)}
                  className="flex-1 h-[40px] rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Reagendar
                </button>
                {cliente && onAbrirCard && (
                  <button
                    onClick={() => onAbrirCard(cliente)}
                    className="flex-1 h-[40px] rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Abrir card
                  </button>
                )}
              </div>
            )}

            {reagendarOpen && !finalizarOpen && (
              <div className="border border-amber-200 rounded-lg p-3 bg-amber-50/40 space-y-2">
                <p className="text-[12px] font-bold text-[#B54708]">Reagendar com motivo</p>
                <input
                  value={motivoReag}
                  onChange={e => setMotivoReag(e.target.value)}
                  placeholder="Motivo do reagendamento *"
                  className="w-full text-[13px] border border-gray-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={novaDataReag}
                    onChange={e => setNovaDataReag(e.target.value)}
                    onClick={e => (e.target as HTMLInputElement).showPicker?.()}
                    className="flex-1 text-[13px] border border-gray-300 rounded-lg px-2.5 py-2 cursor-pointer"
                  />
                  <div className="flex-1">
                    <TimePicker5Min value={novaHoraReag} onChange={setNovaHoraReag} ariaLabelPrefix="Nova hora" className="w-full" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleConfirmReagendar}
                    disabled={!motivoReag.trim() || !novaDataReag}
                    className="flex-1 py-2 text-xs font-bold text-white bg-[#B54708] rounded-lg disabled:bg-gray-300"
                  >Confirmar</button>
                  <button onClick={() => setReagendarOpen(false)} className="flex-1 py-2 text-xs font-semibold text-gray-600 bg-gray-100 rounded-lg">Cancelar</button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-4 pt-1">
              <button onClick={() => setEditandoNota(v => !v)} className="text-[12px] font-semibold text-[#26407A] hover:underline">
                Editar
              </button>
              {isGerente && onDeleteTarefa && (
                <button onClick={() => onDeleteTarefa(tarefa)} className="text-[12px] font-semibold text-[#B42318] hover:underline">
                  Excluir
                </button>
              )}
            </div>
          </div>
        )}

        {/* Rodapé discreto */}
        <p className="text-[11px] text-[#667085] pt-1 border-t border-[#F2F4F7]">
          {tarefa.criadoEm ? `Criada em ${fmtDataCurta(tarefa.criadoEm.slice(0, 10))}` : ''}
          {tarefa.criadoPor ? ` por ${tarefa.criadoPor}` : ''}
        </p>
      </div>
    </div>
  )
}


interface TarefaCardProps {
  tarefa: Tarefa
  cliente?: Cliente
  vendedor?: Vendedor
  outraTarefaAberta?: Tarefa
  produtosCatalogo?: Produto[]
  exigeProdutosInteresse?: boolean
  vendedorLogadoNome?: string
  isGerente: boolean
  onToggle: (t: Tarefa) => void
  onWhatsApp: (c: Cliente) => void
  onBot: (c: Cliente) => void
  onEmail: (c: Cliente) => void
  onCall: (c: Cliente) => void
  onUpdateNota: (tarefa: Tarefa, nota: string) => void
  onReagendar: (tarefa: Tarefa, motivo: string, novaData: string, novaHora: string) => void
  isOverdue: boolean
  isToday: boolean
  onVerNoFunil?: (cliente: Cliente) => void
  onOpenClientePanel?: (cliente: Cliente) => void
  onDeleteTarefa?: (tarefa: Tarefa) => void
  onVerRegraAutomacao?: (regraId: number) => void
  highlightTarefaId?: number
}

const TarefaCard: React.FC<TarefaCardProps> = ({
  tarefa, cliente, vendedor, outraTarefaAberta, produtosCatalogo, exigeProdutosInteresse, vendedorLogadoNome, isGerente,
  onToggle, onWhatsApp, onBot, onEmail, onCall, onUpdateNota, onReagendar,
  isOverdue, isToday, onVerNoFunil, onOpenClientePanel, onDeleteTarefa, onVerRegraAutomacao, highlightTarefaId
}) => {
  const isHighlighted = highlightTarefaId === tarefa.id
  const cardRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(isHighlighted)

  useEffect(() => {
    if (isHighlighted && cardRef.current) {
      setExpanded(true)
      setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150)
    }
  }, [isHighlighted])
  const [completing, setCompleting] = useState(false)
  const [nota, setNota] = useState(tarefa.descricao || '')
  const [notaSaved, setNotaSaved] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [novaData, setNovaData] = useState(tarefa.data)
  const [novaHora, setNovaHora] = useState(tarefa.hora || '')
  const [reagendarOpen, setReagendarOpen] = useState(false)
  const [finalizarOpen, setFinalizarOpen] = useState(false)

  const handleSaveNota = () => {
    if (nota !== (tarefa.descricao || '')) {
      onUpdateNota(tarefa, nota)
      setNotaSaved(true)
      setTimeout(() => setNotaSaved(false), 2000)
    }
  }

  const handleConfirmReagendar = () => {
    if (!motivo.trim() || !novaData) return
    onReagendar(tarefa, motivo.trim(), novaData, novaHora)
    setMotivo('')
    setNovaData(tarefa.data)
    setNovaHora(tarefa.hora || '')
    setReagendarOpen(false)
  }
  const cfg = TIPO_CONFIG[tarefa.tipo] || TIPO_CONFIG.outro
  const pri = PRIORIDADE_CONFIG[tarefa.prioridade]
  const done = tarefa.status === 'concluida'
  const origemTarefa = inferirOrigemTarefa(tarefa)

  const handleConfirmFinalizar = async (finalizacao: import('../../utils/tarefaFluxo').FinalizacaoTarefaInput) => {
    setCompleting(true)
    try {
      await onToggle({ ...tarefa, finalizacao })
      setFinalizarOpen(false)
    } finally {
      setCompleting(false)
    }
  }

  const handleToggle = async () => {
    if (done) { onToggle(tarefa); return }
    setFinalizarOpen(o => !o)
    if (reagendarOpen) setReagendarOpen(false)
  }

  return (
    <div
      ref={cardRef}
      className={`
        group relative rounded-2xl border transition-all duration-300 overflow-hidden dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100
        ${done
          ? cfg.color + ' shadow-sm'
          : isOverdue
            ? 'bg-red-50 border-red-300 shadow-sm shadow-red-100'
            : cfg.color + ' shadow-sm hover:shadow-md'
        }
        ${completing ? 'scale-95 opacity-50' : 'scale-100 opacity-100'}
        ${isHighlighted ? 'ring-2 ring-primary-500 ring-offset-2 dark:ring-sky-400 dark:ring-offset-slate-950' : ''}
      `}
    >
      {/* Barra lateral de prioridade */}
      {!done && (
        <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl ${
          isOverdue ? 'bg-red-500' : 'bg-green-500'
        }`} />
      )}

      <div className="pl-4 pr-4 pt-3 pb-3">
        {/* LINHA 1 (topo): meta info à esquerda + data/badge à direita */}
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <div className="flex items-center gap-3 flex-wrap text-xs text-gray-500 dark:text-slate-300">
            {vendedor && (
              <span className="flex items-center gap-1">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3.5 w-3.5 flex-shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                {vendedor.nome}
              </span>
            )}
            {tarefa.criadoEm && (
              <span className="flex items-center gap-1">
                <ClipboardDocumentListIcon className="h-3.5 w-3.5 flex-shrink-0" />
                Criado em {new Date(tarefa.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
              </span>
            )}
            {cliente && (
              <button
                onClick={(e) => { e.stopPropagation(); onOpenClientePanel?.(cliente) }}
                className="flex items-center gap-1 truncate max-w-[200px] text-primary-700 hover:text-primary-800 hover:underline"
                title={tarefa.clienteId ? 'Abrir card do cliente' : 'Cliente identificado pelo texto (não vinculado ao card)'}
              >
                <BuildingOfficeIcon className="h-3.5 w-3.5 flex-shrink-0" />
                {cliente.razaoSocial}
                {tarefa.clienteId ? (
                  <LinkIcon className="h-3 w-3 text-green-600" />
                ) : (
                  <ExclamationTriangleIcon className="h-3 w-3 text-amber-500" />
                )}
              </button>
            )}
            {!cliente && tarefa.clienteId && (
              <span className="text-xs text-red-500">Cliente não encontrado</span>
            )}
          </div>
          {/* Data + badge à direita */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold ${
              isOverdue && !done
                ? 'bg-red-100 text-red-700 border border-red-200'
                : isToday && !done
                  ? 'bg-amber-100 text-amber-700 border border-amber-200'
                  : 'bg-gray-100 text-gray-700 border border-gray-200'
            }`}>
              <CalendarDaysIcon className="h-3 w-3" />
              {new Date(tarefa.data + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
              {tarefa.hora && ` às ${tarefa.hora.slice(0, 5)}`}
            </span>
            {done ? (
              <span className="text-xs px-2 py-0.5 rounded-full border font-medium bg-green-100 text-green-700 border-green-200">
                ✓ Concluído
              </span>
            ) : (
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${pri.badge}`}>
                <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${pri.dot}`} />
                {pri.label}
              </span>
            )}
            {tarefa.reagendamentos && tarefa.reagendamentos.length > 0 && (() => {
              const total = tarefa.reagendamentos.length
              const ultimo = tarefa.reagendamentos[total - 1]
              return (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-100 text-orange-700 text-xs font-medium rounded-full border border-orange-200 cursor-help"
                  title={`Último motivo: ${ultimo.motivo}\nTotal de reagendamentos: ${total}`}
                >
                  <ArrowUturnRightIcon className="h-3 w-3" />
                  Reagendada
                </span>
              )
            })()}
            {isOverdue && !done && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full border border-red-200">
                <ExclamationTriangleIcon className="h-3 w-3" />
                Atrasada
              </span>
            )}
          </div>
        </div>

        {/* LINHA 2: ícone + título da tarefa */}
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div
                  className="flex items-center gap-2 flex-wrap cursor-pointer hover:bg-primary-50 rounded px-1 -ml-1 transition-colors"
                  onClick={() => cliente && onOpenClientePanel?.(cliente)}
                  title={cliente ? 'Abrir card do cliente' : ''}
                >
                  <cfg.Icon className="h-4 w-4 text-gray-500 flex-shrink-0" />
                  <h4 className={`font-semibold text-gray-900 leading-snug ${done ? 'text-gray-500' : ''}`}>
                    {(() => {
                      const titulo = tarefa.titulo
                      if (cliente) {
                        const idx = titulo.lastIndexOf(' - ')
                        if (idx > 0) return titulo.slice(0, idx)
                      }
                      return titulo
                    })()}
                  </h4>
                  {tarefa.origemAutomacaoId && onVerRegraAutomacao && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onVerRegraAutomacao(tarefa.origemAutomacaoId!) }}
                      className="flex items-center gap-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-medium rounded-full border border-purple-200 hover:bg-purple-200 transition-colors"
                      title="Ver regra de automação"
                    >
                      <BoltIcon className="h-3 w-3" />
                      Automática
                    </button>
                  )}
                </div>

                {/* HORA DE EXECUÇÃO (se concluída) */}
                {done && tarefa.concluidaEm && (
                  <div className="mt-1">
                    <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-green-100 text-green-700 border border-green-200 inline-flex">
                      <CheckCircleIcon className="h-3.5 w-3.5" />
                      Executada: {new Date(tarefa.concluidaEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} às {new Date(tarefa.concluidaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZoneName: undefined })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Área expandida */}
            {expanded && (
              <div className="mt-3 pt-3 border-t border-black/5 space-y-3 animate-in slide-in-from-top-1 duration-200">
                {/* Histórico de reagendamentos */}
                {tarefa.reagendamentos && tarefa.reagendamentos.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1 flex items-center gap-1">
                      <ArrowUturnRightIcon className="h-3.5 w-3.5" />
                      Histórico de tentativas ({tarefa.reagendamentos.length})
                    </p>
                    <div className="space-y-1.5">
                      {tarefa.reagendamentos.map((r, i) => (
                        <div key={i} className="bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5 text-xs">
                          <p className="font-semibold text-orange-700">{r.motivo}</p>
                          <p className="text-gray-400 mt-0.5">
                            Era: {r.dataOriginal}{r.horaOriginal ? ` às ${r.horaOriginal}` : ''} · Registrado em {new Date(r.reagendadoEm).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {cliente && (
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
                    {cliente.contatoNome && <span className="inline-flex items-center gap-1"><UserIcon className="h-3 w-3 text-gray-400" /> {cliente.contatoNome}</span>}
                    {(cliente.contatoTelefone || cliente.contatoCelular) && (
                      <span className="inline-flex items-center gap-1"><PhoneIcon className="h-3 w-3 text-gray-400" /> {cliente.contatoTelefone || cliente.contatoCelular}</span>
                    )}
                    {cliente.contatoEmail && <span className="col-span-2 inline-flex items-center gap-1"><EnvelopeIcon className="h-3 w-3 text-gray-400" /> {cliente.contatoEmail}</span>}
                    {cliente.etapa && (
                      <span className="col-span-2 inline-flex items-center gap-1"><MapPinIcon className="h-3 w-3 text-gray-400" /> Etapa: <strong>{cliente.etapa}</strong></span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Observação da tarefa — read-only display */}
            {tarefa.descricao && (
              <div className="mt-3">
                <div className="w-full text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 min-h-[2.5rem]">
                  {tarefa.descricao}
                </div>
              </div>
            )}
            {/* Metadados do novo fluxo */}
            {(tarefa.objetivo || tarefa.canalUsado || origemTarefa) && (
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                {tarefa.objetivo && <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">Objetivo: {OBJETIVO_LABEL[tarefa.objetivo] || tarefa.objetivo}</span>}
                {tarefa.canalUsado && <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">Canal usado: {CANAL_LABEL[tarefa.canalUsado] || tarefa.canalUsado}</span>}
                {origemTarefa && <span className={`px-2 py-0.5 rounded-full border ${origemTarefa === 'automatica' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>Origem: {origemTarefa === 'automatica' ? 'Automática' : 'Manual'}</span>}
              </div>
            )}
            {tarefa.justificativaPrazoLongo && (
              <div className="mt-2 px-2.5 py-1.5 bg-orange-50 border border-orange-100 rounded-lg text-xs text-orange-800">
                <span className="font-semibold">Justificativa de prazo longo:</span> {tarefa.justificativaPrazoLongo}
              </div>
            )}

            {/* Conclusão registrada */}
            {done && tarefa.conclusao && (
              <div className="mt-2 px-2.5 py-1.5 bg-green-50 border border-green-100 rounded-lg text-xs text-green-800">
                <span className="font-semibold">Conclusão:</span> {tarefa.conclusao}
              </div>
            )}

            {/* Finalização obrigatória com canal, conclusão e próximo passo (quando necessário) */}
            {finalizarOpen && !done && (
              <FinalizarTarefaInline
                tarefa={tarefa}
                outraTarefaAberta={outraTarefaAberta}
                cliente={cliente}
                produtosCatalogo={produtosCatalogo}
                exigeProdutosInteresse={exigeProdutosInteresse}
                vendedorNome={vendedorLogadoNome}
                loading={completing}
                onConfirm={handleConfirmFinalizar}
                onCancel={() => setFinalizarOpen(false)}
              />
            )}

            {/* Caixa de reagendamento */}
            {reagendarOpen && !done && (
              <div className="mt-3 p-3 bg-orange-50/80 border border-orange-100 rounded-xl space-y-2 animate-in slide-in-from-top-1 duration-200">
                <p className="text-xs font-semibold text-orange-700 flex items-center gap-1">
                  <ArrowUturnRightIcon className="h-3.5 w-3.5" />
                  Reagendar tarefa
                </p>
                <textarea
                  value={motivo}
                  onChange={e => setMotivo(e.target.value)}
                  rows={2}
                  placeholder="Motivo/justificativa do reagendamento (ex: cliente não atendeu)"
                  className="w-full text-xs text-gray-600 bg-white border border-gray-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-300 placeholder:text-gray-400"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={novaData}
                    onChange={e => setNovaData(e.target.value)}
                    onClick={e => (e.target as HTMLInputElement).showPicker?.()}
                    className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-200 bg-white cursor-pointer"
                  />
                  <TimePicker5Min value={novaHora} onChange={setNovaHora} ariaLabelPrefix="Novo horário" />
                </div>
              </div>
            )}

            {/* Rodapé: Finalizar + Ver no Funil + Editar + Excluir */}
            <div className="flex items-center justify-between gap-2 mt-2">
              <div className="flex items-center gap-1.5">
                {/* Quando reagendar está aberto: mostrar Confirmar/Cancelar no lugar dos outros botões */}
                {reagendarOpen && !done ? (
                  <>
                    <button
                      onClick={handleConfirmReagendar}
                      disabled={!motivo.trim() || !novaData}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-orange-500 text-white rounded-xl hover:bg-orange-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all hover:shadow-sm active:scale-95"
                    >
                      <ArrowUturnRightIcon className="h-3.5 w-3.5" />
                      Confirmar Reagendamento
                    </button>
                    <button
                      onClick={() => setReagendarOpen(false)}
                      className="px-2 py-1.5 text-xs text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <>
                    {!done && (
                      <button
                        onClick={handleToggle}
                        disabled={completing}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all hover:shadow-sm active:scale-95 disabled:opacity-50 ${
                          finalizarOpen
                            ? 'bg-green-100 text-green-700 border border-green-300'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        {completing ? 'Finalizando...' : 'Finalizar Tarefa'}
                      </button>
                    )}
                    {!done && (
                      <button
                        onClick={() => { setReagendarOpen(o => !o); if (finalizarOpen) setFinalizarOpen(false) }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all hover:shadow-sm active:scale-95 bg-white hover:bg-orange-50 text-orange-700 border border-orange-200"
                      >
                        <ArrowUturnRightIcon className="h-3.5 w-3.5" />
                        Reagendar
                      </button>
                    )}
                    {onVerNoFunil && cliente && (
                      <button
                        onClick={() => onVerNoFunil(cliente)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-primary-50 text-primary-700 border border-primary-200 rounded-xl transition-all hover:shadow-sm active:scale-95"
                        title="Ir para este cliente no funil"
                      >
                        <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
                        Ver Card
                      </button>
                    )}
                  </>
                )}
              </div>
              {(!done || (isGerente && onDeleteTarefa)) && (
              <div className="flex items-center gap-1">
                {!done && (
                <button
                  onClick={() => setExpanded(e => !e)}
                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  title={expanded ? 'Recolher' : 'Editar tarefa'}
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
                )}
                {isGerente && onDeleteTarefa && (
                  <button
                    onClick={() => { if (confirm('Tem certeza que deseja excluir esta tarefa?')) onDeleteTarefa(tarefa) }}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Excluir tarefa"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Componente Calendário ───────────────────────────────────────────────────
interface CalendarioViewProps {
  tarefas: Tarefa[]
  clientes: Cliente[]
  onTarefaClick: (tarefa: Tarefa) => void
  onDateClick: (date: string) => void
}

const CalendarioView: React.FC<CalendarioViewProps> = ({ tarefas, clientes, onTarefaClick, onDateClick }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  // Navegação entre meses
  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
    setSelectedDate(null)
  }

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
    setSelectedDate(null)
  }

  const goToToday = () => {
    const today = new Date()
    setCurrentDate(today)
    setSelectedDate(today.toISOString().split('T')[0])
  }

  // Calcular dias do calendário
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)
  const daysInMonth = lastDayOfMonth.getDate()
  const startingDayOfWeek = firstDayOfMonth.getDay() // 0 = Domingo

  // Organizar tarefas por data
  const tarefasPorData = useMemo(() => {
    const map: Record<string, Tarefa[]> = {}
    tarefas.forEach(t => {
      if (t.data) {
        if (!map[t.data]) map[t.data] = []
        map[t.data].push(t)
      }
    })
    return map
  }, [tarefas])

  // Nomes dos meses em português
  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ]

  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  // Gerar array de dias para o calendário
  const calendarDays = []
  
  // Dias vazios antes do início do mês
  for (let i = 0; i < startingDayOfWeek; i++) {
    calendarDays.push(null)
  }
  
  // Dias do mês
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    calendarDays.push({
      day,
      date: dateStr,
      tarefas: tarefasPorData[dateStr] || [],
      isToday: dateStr === new Date().toISOString().split('T')[0]
    })
  }

  const selectedTarefas = selectedDate ? tarefasPorData[selectedDate] || [] : []

  return (
    <div className="space-y-4">
      {/* Header do Calendário */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold text-gray-900">
              {monthNames[month]} {year}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={prevMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronLeftIcon className="h-5 w-5 text-gray-600" />
              </button>
              <button
                onClick={nextMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronRightIcon className="h-5 w-5 text-gray-600" />
              </button>
            </div>
          </div>
          <button
            onClick={goToToday}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            Hoje
          </button>
        </div>

        {/* Dias da semana */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekDays.map(day => (
            <div key={day} className="text-center text-xs font-semibold text-gray-500 py-2">
              {day}
            </div>
          ))}
        </div>

        {/* Grade do calendário */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((dayInfo, index) => (
            <div key={index} className="aspect-square">
              {dayInfo ? (
                <button
                  onClick={() => {
                    setSelectedDate(dayInfo.date)
                    if (dayInfo.tarefas.length === 0) {
                      onDateClick(dayInfo.date)
                    }
                  }}
                  className={`w-full h-full rounded-xl border transition-all flex flex-col items-start p-2 ${
                    selectedDate === dayInfo.date
                      ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200'
                      : dayInfo.isToday
                        ? 'border-primary-400 bg-primary-50/50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <span className={`text-sm font-semibold ${
                    dayInfo.isToday ? 'text-primary-700' : 'text-gray-700'
                  }`}>
                    {dayInfo.day}
                  </span>
                  
                  {/* Indicadores de tarefas */}
                  {dayInfo.tarefas.length > 0 && (
                    <div className="flex-1 w-full flex flex-col justify-end gap-0.5">
                      <div className="flex gap-0.5 flex-wrap">
                        {dayInfo.tarefas.slice(0, 3).map((t, i) => (
                          <button
                            key={i}
                            onClick={(e) => {
                              e.stopPropagation()
                              onTarefaClick(t)
                            }}
                            className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${
                              t.prioridade === 'alta' ? 'bg-red-500' :
                              t.prioridade === 'media' ? 'bg-amber-500' :
                              'bg-blue-500'
                            }`}
                          />
                        ))}
                        {dayInfo.tarefas.length > 3 && (
                          <span className="text-[8px] text-gray-500 leading-none">+{dayInfo.tarefas.length - 3}</span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-500 truncate w-full text-left">
                        {dayInfo.tarefas.length} tarefa{dayInfo.tarefas.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </button>
              ) : (
                <div className="w-full h-full" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Lista de tarefas do dia selecionado */}
      {selectedDate && selectedTarefas.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Tarefas de {new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR', { 
                weekday: 'long', 
                day: 'numeric', 
                month: 'long' 
              })}
            </h3>
            <button
              onClick={() => onDateClick(selectedDate)}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              Ver no modo listagem →
            </button>
          </div>
          <div className="space-y-2">
            {selectedTarefas.map(tarefa => {
              const cliente = clientes.find(c => c.id === tarefa.clienteId)
              const cfg = TIPO_CONFIG[tarefa.tipo] || TIPO_CONFIG.outro
              return (
                <button
                  key={tarefa.id}
                  onClick={() => onTarefaClick(tarefa)}
                  className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <cfg.Icon className="h-5 w-5 text-gray-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{(() => {
                        const titulo = tarefa.titulo
                        if (cliente) { const idx = titulo.lastIndexOf(' - '); if (idx > 0) return titulo.slice(0, idx) }
                        return titulo
                      })()}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                        {tarefa.hora && <span className="inline-flex items-center gap-1"><ClockIcon className="h-3 w-3 text-gray-400" /> {tarefa.hora}</span>}
                        {cliente && <span className="inline-flex items-center gap-1"><BuildingOfficeIcon className="h-3 w-3 text-gray-400" /> {cliente.razaoSocial}</span>}
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                          tarefa.prioridade === 'alta' ? 'bg-red-100 text-red-700' :
                          tarefa.prioridade === 'media' ? 'bg-amber-100 text-amber-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {tarefa.prioridade}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Estado vazio quando não há tarefas no mês */}
      {Object.keys(tarefasPorData).length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <CalendarDaysIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Nenhuma tarefa neste período</p>
          <p className="text-gray-400 text-sm mt-1">
            Navegue para outro mês ou ajuste os filtros
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
const TarefasView: React.FC<{
  tarefas: Tarefa[]
  clientes: Cliente[]
  vendedores: Vendedor[]
  loggedUser: Vendedor | null
  interacoes?: Interacao[]
  pedidos?: Pedido[]
  produtos?: Produto[]
  onUpdateTarefa: (t: Tarefa) => void
  onAddTarefa: (t: Tarefa) => void | Promise<void>
  onImportTarefas?: (novas: Omit<Tarefa, 'id'>[]) => Promise<Tarefa[]>
  showToast?: (tipo: 'success' | 'error', texto: string) => void
  onVerNoFunil?: (cliente: Cliente) => void
  onOpenClientePanel?: (cliente: Cliente) => void
  onDeleteTarefa?: (tarefa: Tarefa) => void
  highlightTarefaId?: number
}> = ({ tarefas, clientes, vendedores, loggedUser, interacoes = [], pedidos = [], produtos = [], onUpdateTarefa, onAddTarefa, onImportTarefas, showToast, onVerNoFunil, onOpenClientePanel, onDeleteTarefa, highlightTarefaId }) => {
  const { parametros } = useParametrosListas()
  const [showModal, setShowModal] = useState(false)
  const [commCliente, setCommCliente] = useState<Cliente | null>(null)
  const [filterStatus, setFilterStatus] = useState<'hoje' | 'todas' | 'concluida'>('hoje')
  // Filtros de data estilo Agendor
  const [dateFilter, setDateFilter] = useState<'todas' | 'semana' | 'hoje' | 'definir'>('todas')
  const [statusFilter, setStatusFilter] = useState<'pendentes' | 'finalizadas' | 'todos'>('pendentes')
  const [viewMode, setViewMode] = useState<'listagem' | 'calendario'>('listagem')
  const [activeTab, setActiveTab] = useState<'tarefas' | 'historico'>('tarefas')
  // Estado para pesquisa
  const [searchTerm, setSearchTerm] = useState('')
  const [searchTermHistorico, setSearchTermHistorico] = useState('')
  const [historyLimit, setHistoryLimit] = useState(20)
  useEffect(() => { setHistoryLimit(20) }, [searchTermHistorico, activeTab])
  const [dateRange, setDateRange] = useState<{start: string, end: string} | null>(null)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [importStatus, setImportStatus] = useState<string | null>(null)
  const [showMoreActions, setShowMoreActions] = useState(false)

  // Quando uma tarefa é destacada via notificação, mostrar todas as datas para garantir visibilidade
  useEffect(() => {
    if (highlightTarefaId) {
      setDateFilter('todas')
      setStatusFilter('pendentes')
      setActiveTab('tarefas')
    }
  }, [highlightTarefaId])
  const [showWhatsApp, setShowWhatsApp] = useState(false)
  const [waCliente, setWaCliente] = useState<Cliente | null>(null)
  const [showWorkspace, setShowWorkspace] = useState(false)
  const [wsCliente, setWsCliente] = useState<Cliente | null>(null)

  const normalizarEmpresa = (s: string) => s.toLowerCase().trim()
    .replace(/\b(ltda|me|epp|eireli|s\.?a\.?|s\/a|cia|comercio|comércio|industria|indústria|distribui(dora|cao|ção)?|com\.?|ind\.?|imp\.?|exp\.?)\b/gi, '')
    .replace(/[.\-/\/,()]/g, ' ').replace(/\s+/g, ' ').trim()

  const extrairEmpresaImportada = (tarefa: Tarefa) => {
    const texto = `${tarefa.titulo || ''}\n${tarefa.descricao || ''}`
    const match = texto.match(/\[Empresa:\s*([^\]]+)\]/i)
    if (!match) return { nome: '', codigo: '' }
    const ref = match[1].trim()
    const codigo = ref.match(/(?:código|codigo):?\s*(\d+)/i)?.[1] || (/^\d+$/.test(ref) ? ref : '')
    const nome = ref.replace(/\s*-\s*(?:código|codigo):?\s*\d+\s*$/i, '').replace(/^(?:código|codigo)\s+\d+$/i, '').trim()
    return { nome, codigo }
  }

  const clienteIndex = useMemo(() => {
    const porId = new Map<number, Cliente>()
    const porCodigo = new Map<string, Cliente>()
    const porRazao = new Map<string, Cliente>()
    const porFantasia = new Map<string, Cliente>()
    const todos: { cliente: Cliente; razaoNorm: string; fantasiaNorm: string }[] = []
    for (const c of clientes) {
      porId.set(c.id, c)
      const codigo = (c.agendorCodigo || '').trim()
      if (codigo) porCodigo.set(codigo, c)
      const razaoNorm = normalizarEmpresa(c.razaoSocial || '')
      const fantasiaNorm = c.nomeFantasia ? normalizarEmpresa(c.nomeFantasia) : ''
      if (razaoNorm) porRazao.set(razaoNorm, c)
      if (fantasiaNorm) porFantasia.set(fantasiaNorm, c)
      todos.push({ cliente: c, razaoNorm, fantasiaNorm })
    }
    return { porId, porCodigo, porRazao, porFantasia, todos }
  }, [clientes])

  const getClienteDaTarefa = (tarefa: Tarefa) => {
    if (tarefa.clienteId) {
      const porId = clienteIndex.porId.get(tarefa.clienteId)
      if (porId) return porId
    }
    const { nome, codigo } = extrairEmpresaImportada(tarefa)
    if (codigo) {
      const porCodigo = clienteIndex.porCodigo.get(codigo)
      if (porCodigo) return porCodigo
    }
    if (nome) {
      const nomeNorm = normalizarEmpresa(nome)
      const porRazao = clienteIndex.porRazao.get(nomeNorm)
      if (porRazao) return porRazao
      const porFantasia = clienteIndex.porFantasia.get(nomeNorm)
      if (porFantasia) return porFantasia
      for (const { cliente, razaoNorm, fantasiaNorm } of clienteIndex.todos) {
        if (nomeNorm.length >= 4 && razaoNorm.length >= 4 && (razaoNorm.includes(nomeNorm) || nomeNorm.includes(razaoNorm))) return cliente
        if (nomeNorm.length >= 4 && fantasiaNorm.length >= 4 && (fantasiaNorm.includes(nomeNorm) || nomeNorm.includes(fantasiaNorm))) return cliente
      }
    }
    return undefined
  }

  const handleExportTarefas = () => {
    const tarefasVisiveis = [...atrasadas, ...deHoje, ...futuras, ...concluidas]
    if (tarefasVisiveis.length === 0) { alert('Nenhuma tarefa para exportar.'); return }
    const header = ['ID', 'Título', 'Descrição', 'Data', 'Hora', 'Tipo', 'Status', 'Prioridade', 'Cliente', 'Vendedor']
    const rows = tarefasVisiveis.map(t => [
      t.id,
      `"${(t.titulo || '').replace(/"/g, '""')}"`,
      `"${(t.descricao || '').replace(/"/g, '""')}"`,
      t.data,
      t.hora || '',
      t.tipo,
      t.status,
      t.prioridade,
      `"${(getClienteDaTarefa(t)?.razaoSocial || '').replace(/"/g, '""')}"`,
      `"${(vendedores.find(v => v.id === t.vendedorId)?.nome || '').replace(/"/g, '""')}"`
    ])
    const csv = [header.join(';'), ...rows.map(r => r.join(';'))].join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tarefas_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportTarefas = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !onImportTarefas) return
    e.target.value = ''
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        let text = ''
        let records: string[][] = []
        const isExcel = /\.xlsx?$/i.test(file.name)

        if (isExcel) {
          const workbook = XLSX.read(ev.target?.result as ArrayBuffer, { type: 'array' })
          const sheet = workbook.Sheets[workbook.SheetNames[0]]
          records = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
            .map(row => row.map(value => String(value ?? '')))
        } else {
          text = ev.target?.result as string
        }
        const firstLine = text.split(/\r?\n/)[0] || ''
        if (!isExcel && !firstLine.trim()) { alert('Arquivo vazio'); return }

        // Auto-detect separator a partir do cabeçalho
        const sep = firstLine.includes('\t') ? '\t' : firstLine.split(';').length > firstLine.split(',').length ? ';' : ','

        // Parser CSV que respeita aspas e campos multi-linha (descrições do Agendor)
        const parseCsv = (raw: string): string[][] => {
          const records: string[][] = []
          let field = '', record: string[] = [], inQuotes = false
          for (let k = 0; k < raw.length; k++) {
            const ch = raw[k]
            if (inQuotes) {
              if (ch === '"') {
                if (raw[k + 1] === '"') { field += '"'; k++ }
                else inQuotes = false
              } else field += ch
            } else if (ch === '"') {
              inQuotes = true
            } else if (ch === sep) {
              record.push(field); field = ''
            } else if (ch === '\n' || ch === '\r') {
              if (ch === '\r' && raw[k + 1] === '\n') k++
              record.push(field); field = ''
              if (record.some(c => c.trim() !== '')) records.push(record)
              record = []
            } else field += ch
          }
          if (field !== '' || record.length > 0) {
            record.push(field)
            if (record.some(c => c.trim() !== '')) records.push(record)
          }
          return records
        }

        if (!isExcel) records = parseCsv(text)
        if (records.length < 2) { alert('Nenhuma tarefa encontrada no arquivo'); return }
        const headers = records[0].map(h => h.trim().replace(/^"|"$/g, '').toLowerCase())

        const getIdx = (keys: string[]) => headers.findIndex(h => keys.some(k => h.includes(k)))
        const idxDescricao = getIdx(['descrição', 'descricao', 'description'])
        const idxDataAgendamento = getIdx(['data de agendamento', 'agendamento'])
        const idxTipo = getIdx(['tipo de tarefa', 'tipo'])
        const idxEmpresa = getIdx(['empresa relacionada', 'empresa'])
        const idxCodigoEmpresa = getIdx(['código da empresa', 'codigo da empresa'])
        const idxResponsavel = getIdx(['usuários responsáveis', 'usuarios responsaveis', 'responsáveis', 'responsaveis'])
        const idxDataCadastro = getIdx(['data de cadastro'])
        const idxDataFinalizacao = getIdx(['data de finalização', 'data de finalizacao'])
        const idxUsuarioFinalizou = getIdx(['usuário que finalizou', 'usuario que finalizou'])

        if (idxDescricao === -1) { alert('Coluna "Descrição" não encontrada no CSV'); return }

        // Parse date "DD/MM/AAAA HH:MM:SS" ou "DD/MM/AA" → YYYY-MM-DD (descarta horário)
        const parseDate = (s: string): string => {
          const hoje = new Date().toISOString().split('T')[0]
          if (!s || !s.trim()) return hoje
          const clean = s.trim().replace(/^"|"$/g, '').split(/[\sT]/)[0]
          if (!clean) return hoje
          if (clean.includes('/')) {
            const parts = clean.split('/')
            if (parts.length === 3) {
              let [d, m, y] = parts
              if (y.length === 2) y = (Number(y) > 50 ? '19' : '20') + y
              const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
              return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : hoje
            }
            return hoje
          }
          if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean
          const dt = new Date(clean)
          return isNaN(dt.getTime()) ? hoje : dt.toISOString().split('T')[0]
        }

        // Extrai a hora "HH:MM" de "DD/MM/AAAA HH:MM:SS" (se houver)
        const parseHora = (s: string): string => {
          if (!s) return ''
          const m = s.match(/(\d{1,2}):(\d{2})/)
          return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
        }

        // Map tipo de tarefa Agendor → CRM
        const mapTipo = (t: string): Tarefa['tipo'] => {
          const tl = t.toLowerCase().trim()
          if (tl.includes('whatsapp') || tl.includes('whats')) return 'whatsapp'
          if (tl.includes('ligaç') || tl.includes('ligac') || tl.includes('telefone') || tl.includes('ligar')) return 'ligacao'
          if (tl.includes('email') || tl.includes('e-mail')) return 'email'
          if (tl.includes('reunião') || tl.includes('reuniao')) return 'reuniao'
          if (tl.includes('visita')) return 'visita'
          if (tl.includes('follow') || tl.includes('retorno')) return 'follow-up'
          return 'outro'
        }

        // Normalize for fuzzy matching
        const normalize = (s: string) => s.toLowerCase().trim()
          .replace(/\b(ltda|me|epp|eireli|s\.?a\.?|s\/a|cia|comercio|comércio|industria|indústria|distribui(dora|cao|ção)?|com\.?|ind\.?|imp\.?|exp\.?)\b/gi, '')
          .replace(/[.\-\/,()]/g, ' ').replace(/\s+/g, ' ').trim()

        const novasTarefas: Omit<Tarefa, 'id'>[] = []
        const hoje = new Date().toISOString().split('T')[0]
        let semCliente = 0

        for (let i = 1; i < records.length; i++) {
          const vals = records[i].map(v => v.trim().replace(/^"|"$/g, ''))
          const descricao = (vals[idxDescricao] || '').trim()
          if (!descricao) continue

          const dataRaw = idxDataAgendamento >= 0 ? vals[idxDataAgendamento] : (idxDataCadastro >= 0 ? vals[idxDataCadastro] : '')
          const dataAgendamento = parseDate(dataRaw)
          const hora = parseHora(dataRaw)
          const tipoRaw = idxTipo >= 0 ? vals[idxTipo] || '' : ''
          const empresaRaw = idxEmpresa >= 0 ? (vals[idxEmpresa] || '').trim() : ''
          const codigoEmpresaRaw = idxCodigoEmpresa >= 0 ? (vals[idxCodigoEmpresa] || '').trim() : ''
          const responsavelRaw = idxResponsavel >= 0 ? vals[idxResponsavel] || '' : ''

          // Match cliente por Código da Empresa do Agendor (exato); fallback por nome apenas se não houver match por código
          let clienteId: number | undefined
          if (codigoEmpresaRaw) {
            const matchCodigo = clientes.find(c => (c.agendorCodigo || '').trim() === codigoEmpresaRaw)
            if (matchCodigo) clienteId = matchCodigo.id
          }
          if (!clienteId && empresaRaw) {
            const empNorm = normalize(empresaRaw)
            const match = clientes.find(c => {
              const razaoNorm = normalize(c.razaoSocial)
              const fantasiaNorm = c.nomeFantasia ? normalize(c.nomeFantasia) : ''
              if (razaoNorm === empNorm || fantasiaNorm === empNorm) return true
              if (empNorm.length >= 4 && razaoNorm.length >= 4) {
                if (razaoNorm.includes(empNorm) || empNorm.includes(razaoNorm)) return true
                if (fantasiaNorm && (fantasiaNorm.includes(empNorm) || empNorm.includes(fantasiaNorm))) return true
              }
              return false
            })
            if (match) clienteId = match.id
          }
          if (!clienteId) semCliente++

          // Match vendedor by name
          let vendedorId: number | undefined
          if (responsavelRaw) {
            const respLower = responsavelRaw.toLowerCase().trim()
            const vMatch = vendedores.find(v => v.nome.toLowerCase().includes(respLower) || respLower.includes(v.nome.toLowerCase()))
            if (vMatch) vendedorId = vMatch.id
          }
          // Tarefas sem responsável no Agendor ficam visíveis para o usuário atual.
          if (!vendedorId && !isGerente) vendedorId = loggedUser?.id

          // Status pelo CSV: só concluída se tiver Data de finalização ou Usuário que finalizou
          const finalizacaoRaw = idxDataFinalizacao >= 0 ? (vals[idxDataFinalizacao] || '') : ''
          const finalizadorRaw = idxUsuarioFinalizou >= 0 ? (vals[idxUsuarioFinalizou] || '') : ''
          const concluida = !!(finalizacaoRaw.trim() || finalizadorRaw.trim())
          const empresaRef = empresaRaw || (codigoEmpresaRaw ? `Código ${codigoEmpresaRaw}` : '')
          const empresaPrefixo = empresaRaw && codigoEmpresaRaw
            ? `[Empresa: ${empresaRaw} - Código: ${codigoEmpresaRaw}]`
            : empresaRef
              ? `[Empresa: ${empresaRef}]`
              : ''
          // Preservar referência da empresa quando não casou com um cliente
          const descricaoFinal = (!clienteId && empresaPrefixo)
            ? `${empresaPrefixo}\n${descricao}`
            : descricao
          const tituloBase = descricaoFinal.split('\n')[0]

          novasTarefas.push({
            titulo: tituloBase.length > 100 ? tituloBase.substring(0, 100) + '...' : tituloBase,
            descricao: descricaoFinal,
            data: dataAgendamento,
            hora: hora || undefined,
            tipo: mapTipo(tipoRaw),
            status: concluida ? 'concluida' : 'pendente',
            concluidaEm: concluida ? `${dataAgendamento}T12:00:00` : undefined,
            prioridade: 'media',
            clienteId,
            vendedorId,
          })
        }

        if (novasTarefas.length === 0) { alert('Nenhuma tarefa encontrada no CSV'); return }

        const comCliente = novasTarefas.filter(t => t.clienteId).length
        const comVendedor = novasTarefas.filter(t => t.vendedorId).length
        const pendentes = novasTarefas.filter(t => t.status === 'pendente').length
        const concluidas = novasTarefas.length - pendentes

        setImportStatus(`Importando ${novasTarefas.length} tarefas...`)
        const saved = await onImportTarefas(novasTarefas)
        setDateFilter('todas')
        setDateRange(null)
        setStatusFilter('todos')
        setImportStatus(`${saved.length} de ${novasTarefas.length} tarefas salvas · ${comCliente} com cliente (${semCliente} sem) · ${comVendedor} com vendedor · ${concluidas} concluídas / ${pendentes} pendentes`)
        setTimeout(() => setImportStatus(null), 8000)
      } catch (err) {
        logger.error('Erro ao importar tarefas:', err)
        alert(`Erro ao processar/importar CSV de tarefas: ${err instanceof Error ? err.message : 'verifique o formato.'}`)
        setImportStatus(null)
      }
    }
    if (/\.xlsx?$/i.test(file.name)) reader.readAsArrayBuffer(file)
    else reader.readAsText(file, 'UTF-8')
  }
  const [newTitulo, setNewTitulo] = useState('')
  const [newDescricao, setNewDescricao] = useState('')
  const [newData, setNewData] = useState(new Date().toISOString().split('T')[0])
  const [newHora, setNewHora] = useState('')
  const [newTipo, setNewTipo] = useState<Tarefa['tipo']>('ligacao')
  const [newObjetivo, setNewObjetivo] = useState<ObjetivoTarefa>('relacionamento')
  const [newPrioridade, setNewPrioridade] = useState<Tarefa['prioridade']>('media')
  const [newClienteId, setNewClienteId] = useState<number | ''>('')
  const [newVendedorId, setNewVendedorId] = useState<number | ''>(loggedUser?.id ?? '')
  const [clienteSearch, setClienteSearch] = useState('')
  const [showClienteList, setShowClienteList] = useState(false)
  const [filterTipo, setFilterTipo] = useState<string>('todos')
  const [filtroVendedorId, setFiltroVendedorId] = useState<number | 'todos' | 'bancos'>('todos')
  const [showConcluidas, setShowConcluidas] = useState(true)
  const [limiteAtrasadas, setLimiteAtrasadas] = useState(50)
  const [limiteFuturas, setLimiteFuturas] = useState(60)
  const isGerente = loggedUser?.cargo === 'gerente'

  const hoje = new Date().toISOString().split('T')[0]
  const amanha = new Date(Date.now() + 86400000).toISOString().split('T')[0]

  const registerCall = useCallback(async (cliente: Cliente) => {
    const numero = cliente.contatoTelefone || cliente.contatoCelular || ''
    try {
      await insertInteracao({
        clienteId: cliente.id,
        tipo: 'ligacao',
        data: new Date().toISOString(),
        assunto: `Ligação para ${cliente.contatoNome || cliente.razaoSocial}`,
        descricao: `Ligação realizada para ${numero} — ${cliente.razaoSocial}`,
        automatico: false,
      })
      await insertAtividade({
        tipo: 'ligacao',
        descricao: `Ligação para ${cliente.razaoSocial} (${numero})`,
        vendedorNome: loggedUser?.nome || 'Vendedor',
        timestamp: new Date().toISOString(),
      })
      showToast?.('success', `Ligação registrada para ${cliente.razaoSocial}`)
    } catch (err) {
      logger.error('Erro ao registrar ligação:', err)
    }
  }, [loggedUser, showToast])

  const meusClientes = useMemo(() =>
    clientes.filter(c => !c.arquivadoDuplicata && (isGerente || c.vendedorId === loggedUser?.id))
  , [clientes, isGerente, loggedUser?.id])

  const minhasTarefas = useMemo(() =>
    tarefas.filter(t => {
      // Tarefas sem responsável pertencem aos cards nos Bancos e não entram na fila de nenhum vendedor nem do gestor
      if (!isGerente) return t.vendedorId === loggedUser?.id
      if (filtroVendedorId === 'bancos') return !t.vendedorId
      if (filtroVendedorId !== 'todos') return t.vendedorId === filtroVendedorId
      return Boolean(t.vendedorId)
    })
  , [tarefas, isGerente, loggedUser?.id, filtroVendedorId])

  // Calcular datas da semana
  const inicioSemana = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    const day = d.getDay()
    const diff = d.getDate() - day
    return new Date(d.setDate(diff)).toISOString().split('T')[0]
  }, [hoje])

  const fimSemana = useMemo(() => {
    const d = new Date(inicioSemana)
    d.setDate(d.getDate() + 6)
    return d.toISOString().split('T')[0]
  }, [inicioSemana])

  // Filtros de data estilo Agendor
  const tarefasFiltradas = useMemo(() => {
    let filtered = minhasTarefas

    // Aplicar filtro de pesquisa
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase()
      filtered = filtered.filter(t => {
        const cliente = getClienteDaTarefa(t)
        const clienteNome = cliente?.razaoSocial.toLowerCase() || ''
        const titulo = t.titulo.toLowerCase()
        const descricao = t.descricao?.toLowerCase() || ''
        const tipo = t.tipo.toLowerCase()
        
        const cnpjDigitos = (cliente?.cnpj || '').replace(/\D/g, '')
        const buscaDigitos = searchTerm.replace(/\D/g, '')
        return (
          titulo.includes(searchLower) ||
          descricao.includes(searchLower) ||
          clienteNome.includes(searchLower) ||
          tipo.includes(searchLower) ||
          (buscaDigitos.length >= 4 && cnpjDigitos.includes(buscaDigitos))
        )
      })
    }

    // Aplicar filtro de status
    if (statusFilter === 'pendentes') {
      filtered = filtered.filter(t => t.status === 'pendente')
    } else if (statusFilter === 'finalizadas') {
      filtered = filtered.filter(t => t.status === 'concluida')
    }
    // 'todos' não filtra por status

    // Aplicar filtro de data
    if (dateFilter === 'hoje') {
      filtered = filtered.filter(t => t.data === hoje)
    } else if (dateFilter === 'semana') {
      filtered = filtered.filter(t => t.data >= inicioSemana && t.data <= fimSemana)
    } else if (dateFilter === 'definir') {
      filtered = filtered.filter(t => !t.data || t.data === '')
    }
    // 'todas' não filtra por data

    // Aplicar filtro de período customizado
    if (dateRange) {
      filtered = filtered.filter(t => t.data >= dateRange.start && t.data <= dateRange.end)
    }

    return filtered
  }, [minhasTarefas, dateFilter, statusFilter, dateRange, searchTerm, hoje, inicioSemana, fimSemana])

  // Segmentar tarefas filtradas
  const { atrasadas, deHoje, futuras, concluidas } = useMemo(() => {
    const pendentes = tarefasFiltradas.filter(t => t.status === 'pendente')

    const applyTipoFilter = (arr: Tarefa[]) =>
      filterTipo === 'todos' ? arr : arr.filter(t => t.tipo === filterTipo)

    const sortByHora = (arr: Tarefa[]) =>
      [...arr].sort((a, b) => {
        const horaA = a.hora || '23:59'
        const horaB = b.hora || '23:59'
        return horaA.localeCompare(horaB)
      })

    // concluidas sempre de minhasTarefas (ignora statusFilter) — ordenadas por data de conclusão decrescente
    const concBase = minhasTarefas.filter(t => t.status === 'concluida')
    const concFiltradas = dateRange
      ? concBase.filter(t => t.data >= dateRange.start && t.data <= dateRange.end)
      : dateFilter === 'hoje'
        ? concBase.filter(t => t.data === hoje)
        : dateFilter === 'semana'
          ? concBase.filter(t => t.data >= inicioSemana && t.data <= fimSemana)
          : concBase

    return {
      atrasadas: applyTipoFilter(sortByHora(pendentes.filter(t => t.data < hoje))),
      deHoje: applyTipoFilter(sortByHora(pendentes.filter(t => t.data === hoje))),
      futuras: applyTipoFilter(
        pendentes
          .filter(t => t.data > hoje)
          .sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''))
      ),
      concluidas: applyTipoFilter(
        [...concFiltradas]
          .sort((a, b) => (b.concluidaEm || b.data).localeCompare(a.concluidaEm || a.data))
          .slice(0, 50)
      ),
    }
  }, [tarefasFiltradas, minhasTarefas, hoje, filterTipo, dateFilter, dateRange, inicioSemana, fimSemana])

  // Stats do dia
  const totalHoje = deHoje.length
  const concluidasHoje = minhasTarefas.filter(t => t.status === 'concluida' && t.data === hoje).length
  const progressoHoje = totalHoje + concluidasHoje > 0
    ? Math.round((concluidasHoje / (totalHoje + concluidasHoje)) * 100)
    : 0

  const toggleStatus = useCallback((tarefa: Tarefa) => {
    const novoConcluida = tarefa.status === 'pendente'
    if (!novoConcluida) {
      onUpdateTarefa({ ...tarefa, status: 'pendente', concluidaEm: undefined, concluidaPor: undefined })
      return
    }
    const finalizacao = tarefa.finalizacao
    if (!finalizacao) {
      showToast?.('error', 'Para finalizar, informe canal usado e conclusão.')
      return
    }
    const clienteAlvo = tarefa.clienteId ? clientes.find(c => c.id === tarefa.clienteId) : undefined
    const outraAberta = clienteJaTemOutraTarefaAberta(tarefa, tarefas, clientes)
    const exigeProdutos = !!clienteAlvo
      && ehTarefaIncluirProdutos(tarefa, parametros.tarefasPadraoCadastro?.incluirProdutos)
      && !temJustificativaAtiva(clienteAlvo, 'produtos_interesse', clientes)
    const erro = validarFinalizacaoTarefa(finalizacao, new Date(), {
      exigeProximoPasso: !outraAberta,
      exigeProdutosInteresse: exigeProdutos,
    })
    if (erro) {
      showToast?.('error', erro)
      return
    }
    const justPrazoLongo = finalizacao.proximoPasso && exigeJustificativaPrazoLongo(finalizacao.proximoPasso.data)
      ? finalizacao.proximoPasso.justificativaPrazoLongo
      : tarefa.justificativaPrazoLongo
    onUpdateTarefa({
      ...tarefa,
      status: 'concluida',
      concluidaEm: new Date().toISOString(),
      concluidaPor: loggedUser?.nome || 'Vendedor',
      canalUsado: finalizacao.canalUsado,
      conclusao: finalizacao.conclusao,
      justificativaPrazoLongo: justPrazoLongo,
      finalizacao,
    })
  }, [onUpdateTarefa, showToast, loggedUser?.nome, clientes, tarefas, parametros.tarefasPadraoCadastro?.incluirProdutos])

  const taskCreationRef = useRef(false)

  const handleAddTarefa = async () => {
    if (!newTitulo.trim() || !newObjetivo || taskCreationRef.current) return
    const horaNormalizada = newHora.trim() ? arredondarHora5Min(newHora) : ''
    if (isDataHoraNoPassado(newData, horaNormalizada || undefined)) {
      showToast?.('error', 'Não é permitido agendar tarefa com data ou horário anterior ao momento atual.')
      return
    }
    taskCreationRef.current = true
    try {
      await onAddTarefa({
        id: Date.now(),
        titulo: newTitulo.trim(),
        descricao: newDescricao.trim() || undefined,
        data: newData,
        hora: horaNormalizada || undefined,
        tipo: newTipo,
        objetivo: newObjetivo,
        origem: 'manual',
        criadoPor: loggedUser?.nome || 'Vendedor',
        status: 'pendente',
        prioridade: newPrioridade,
        clienteId: typeof newClienteId === 'number' ? newClienteId : undefined,
        vendedorId: typeof newVendedorId === 'number' ? newVendedorId : undefined
      })
      setNewTitulo('')
      setNewDescricao('')
      setNewHora('')
      setNewVendedorId(loggedUser?.id ?? '')
      setNewClienteId('')
      setClienteSearch('')
      setShowModal(false)
    } finally {
      taskCreationRef.current = false
    }
  }

  const formatDataLabel = (data: string) => {
    if (data === hoje) return 'Hoje'
    if (data === amanha) return 'Amanhã'
    return new Date(data + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
  }

  // Agrupar futuras visíveis por data (paginado progressivamente para resposta instantânea)
  const futurasVisiveis = useMemo(() => futuras.slice(0, limiteFuturas), [futuras, limiteFuturas])
  const futurasPorData = useMemo(() => {
    const map: Record<string, Tarefa[]> = {}
    for (const t of futurasVisiveis) {
      if (!map[t.data]) map[t.data] = []
      map[t.data].push(t)
    }
    return map
  }, [futurasVisiveis])

  const handleUpdateNota = useCallback((tarefa: Tarefa, nota: string) => {
    onUpdateTarefa({ ...tarefa, descricao: nota })
  }, [onUpdateTarefa])

  const handleReagendar = useCallback((tarefa: Tarefa, motivo: string, novaData: string, novaHora: string) => {
    const horaNorm = novaHora ? arredondarHora5Min(novaHora) : tarefa.hora
    if (isDataHoraNoPassado(novaData, horaNorm)) {
      showToast?.('error', 'Não é permitido reagendar tarefa para data ou horário no passado.')
      return
    }
    const erroPrazo = validarReagendamentoPrazo(novaData, motivo)
    if (erroPrazo && novaData !== tarefa.data) {
      showToast?.('error', erroPrazo)
      return
    }
    // Item 4.6: se a data não mudou, apenas atualiza o horário/nota sem contar como reagendamento
    if (novaData === tarefa.data) {
      onUpdateTarefa({
        ...tarefa,
        hora: horaNorm,
        status: 'pendente',
      })
      showToast?.('success', 'Horário da tarefa atualizado.')
      return
    }
    const reagendamento: TarefaReagendamento = {
      dataOriginal: tarefa.data,
      horaOriginal: tarefa.hora,
      motivo,
      reagendadoEm: new Date().toISOString(),
      alteradoPor: loggedUser?.nome || 'Vendedor',
    }
    const prazoLongo = exigeJustificativaPrazoLongo(novaData)
    onUpdateTarefa({
      ...tarefa,
      data: novaData,
      hora: horaNorm,
      status: 'pendente',
      reagendamentos: [...(tarefa.reagendamentos || []), reagendamento],
      justificativaPrazoLongo: prazoLongo ? motivo.trim() : undefined,
    })
    showToast?.('success', `Tarefa reagendada para ${new Date(novaData + 'T00:00:00').toLocaleDateString('pt-BR')}`)
  }, [onUpdateTarefa, showToast, loggedUser])

  // ─── NOVO LAYOUT (dez/2026): estados e memos da visão em seções ──────────
  const [filtroObjetivo, setFiltroObjetivo] = useState<string>('todos')
  const [indicadorAtivo, setIndicadorAtivo] = useState<'atrasadas' | 'hoje' | '7dias' | 'semtarefa' | null>(null)
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null)
  const [finalizarTick, setFinalizarTick] = useState(0)
  const [secaoVisivel, setSecaoVisivel] = useState<Record<string, number>>({})

  const hojeMais7 = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().split('T')[0]
  }, [hoje])

  // Lista base da visão nova: tarefasFiltradas (busca/vendedor/status/período) + tipo + objetivo
  const tarefasLista = useMemo(() => tarefasFiltradas.filter(t =>
    (filterTipo === 'todos' || t.tipo === filterTipo) &&
    (filtroObjetivo === 'todos' || (filtroObjetivo === 'sem' ? !t.objetivo : t.objetivo === filtroObjetivo))
  ), [tarefasFiltradas, filterTipo, filtroObjetivo])

  const cmpHoraSemFim = useCallback((a: Tarefa, b: Tarefa) => (a.hora || '99:99').localeCompare(b.hora || '99:99'), [])

  const secoes = useMemo(() => {
    const pendentes = tarefasLista.filter(t => t.status === 'pendente')
    const porDataHora = (a: Tarefa, b: Tarefa) => a.data.localeCompare(b.data) || cmpHoraSemFim(a, b)
    return {
      atrasadas: pendentes.filter(t => t.data && t.data < hoje).sort(porDataHora),
      hoje: pendentes.filter(t => t.data === hoje).sort(cmpHoraSemFim),
      amanha: pendentes.filter(t => t.data === amanha).sort(cmpHoraSemFim),
      proximos7: pendentes.filter(t => t.data > amanha && t.data <= hojeMais7).sort(porDataHora),
      depois: pendentes.filter(t => t.data > hojeMais7).sort(porDataHora),
      aDefinir: pendentes.filter(t => !t.data),
      concluidas: tarefasLista
        .filter(t => t.status === 'concluida')
        .sort((a, b) => (b.concluidaEm || b.data).localeCompare(a.concluidaEm || a.data)),
    }
  }, [tarefasLista, hoje, amanha, hojeMais7, cmpHoraSemFim])

  // Contagens dos indicadores: independentes do filtro de status da lista (sempre sobre tarefas abertas)
  const baseAbertasIndicador = useMemo(() => minhasTarefas.filter(t =>
    t.status === 'pendente' &&
    (filterTipo === 'todos' || t.tipo === filterTipo) &&
    (filtroObjetivo === 'todos' || (filtroObjetivo === 'sem' ? !t.objetivo : t.objetivo === filtroObjetivo))
  ), [minhasTarefas, filterTipo, filtroObjetivo])

  const qtdAtrasadasInd = baseAbertasIndicador.filter(t => t.data && t.data < hoje).length
  const qtdProx7Ind = baseAbertasIndicador.filter(t => t.data >= amanha && t.data <= hojeMais7).length

  // Clientes no escopo do vendedor ativo (mesma lógica de minhasTarefas aplicada ao cliente)
  const clientesEscopo = useMemo(() => clientes.filter(c => {
    if (c.arquivadoDuplicata) return false
    if (!isGerente) return c.vendedorId === loggedUser?.id
    if (filtroVendedorId === 'bancos') return !c.vendedorId
    if (filtroVendedorId !== 'todos') return c.vendedorId === filtroVendedorId
    return Boolean(c.vendedorId)
  }), [clientes, isGerente, loggedUser?.id, filtroVendedorId])

  // "Clientes sem tarefa aberta": cards ativos no funil (não lead/perdido/arquivado) sem nenhuma tarefa pendente
  const clientesSemTarefa = useMemo(() => {
    const etapasAtivas = new Set(['prospecção', 'prospeccao', 'proposta', 'negociacao', 'amostra', 'amostra_perdida', 'follow_up'])
    const comTarefa = new Set(tarefas.filter(t => t.status === 'pendente' && t.clienteId).map(t => t.clienteId))
    return clientesEscopo.filter(c => etapasAtivas.has(c.etapa) && !comTarefa.has(c.id))
  }, [clientesEscopo, tarefas])

  // Dias sem contato por cliente: mesmo cálculo do Dashboard (dias desde a última tarefa concluída)
  const diasSemContatoPorCliente = useMemo(() => {
    const ultimaConcluidaPorCliente = new Map<number, string>()
    for (const t of tarefas) {
      if (t.status !== 'concluida' || !t.clienteId) continue
      const quando = t.concluidaEm || t.data
      if (!quando) continue
      const atual = ultimaConcluidaPorCliente.get(t.clienteId)
      if (!atual || quando > atual) ultimaConcluidaPorCliente.set(t.clienteId, quando)
    }
    const mapa = new Map<number, number>()
    const hojeMs = new Date(hoje + 'T00:00:00').getTime()
    ultimaConcluidaPorCliente.forEach((quando, clienteId) => {
      const ms = new Date(quando.slice(0, 10) + 'T00:00:00').getTime()
      mapa.set(clienteId, Math.floor((hojeMs - ms) / 86400000))
    })
    return mapa
  }, [tarefas, hoje])

  const fmtDataCurta = (iso?: string) => {
    if (!iso) return ''
    const [y, m, d] = iso.slice(0, 10).split('-')
    return `${d}/${m}/${y.slice(2)}`
  }

  const diasDeAtraso = (data: string) => {
    const ms = new Date(hoje + 'T00:00:00').getTime() - new Date(data + 'T00:00:00').getTime()
    return Math.max(0, Math.floor(ms / 86400000))
  }

  const tituloSemCliente = (t: Tarefa, cliente?: Cliente) => {
    const base = (t.descricao?.trim() ? t.titulo : t.titulo) || ''
    let tituloExib = base
    if (cliente) {
      const idx = tituloExib.lastIndexOf(' — ' + cliente.razaoSocial)
      if (idx > 0) tituloExib = tituloExib.slice(0, idx)
      const idx2 = tituloExib.lastIndexOf(' - ' + cliente.razaoSocial)
      if (idx2 > 0) tituloExib = tituloExib.slice(0, idx2)
    }
    return tituloExib
  }

  const descricaoLinha = (t: Tarefa, cliente?: Cliente) => {
    let texto = (t.descricao || '').trim() || tituloSemCliente(t, cliente)
    if (cliente) {
      texto = texto.replace(' — ' + cliente.razaoSocial, '').replace(' - ' + cliente.razaoSocial, '')
    }
    return texto.split('\n')[0]
  }

  const ETAPA_PAINEL: Record<string, string> = {
    lead: 'Leads', 'prospecção': 'Prospecção', prospeccao: 'Prospecção', proposta: 'Proposta',
    negociacao: 'Negociação', amostra: 'Amostra', amostra_perdida: 'Amostra perdida',
    follow_up: 'Follow-up', perdido: 'Perdido', arquivado: 'Arquivado', ganho: 'Ganho',
  }

  const iniciaisVendedor = (nome?: string) => {
    if (!nome) return '?'
    const partes = nome.trim().split(/\s+/)
    return (partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')
  }

  const tarefaSelecionada = useMemo(() =>
    selecionadaId != null ? tarefas.find(t => t.id === selecionadaId) || null : null
  , [selecionadaId, tarefas])

  // Lista plana das linhas visíveis (para navegação por setas)
  const listaPlanaVisivel = useMemo(() => {
    if (statusFilter === 'finalizadas') return secoes.concluidas
    const arr: Tarefa[] = []
    const incluir = (key: string, lista: Tarefa[]) => {
      const limite = secaoVisivel[key] || 10
      arr.push(...lista.slice(0, limite))
    }
    const mostrarTodas = !indicadorAtivo
    if (mostrarTodas || indicadorAtivo === 'atrasadas') incluir('atrasadas', secoes.atrasadas)
    if (mostrarTodas || indicadorAtivo === 'hoje') incluir('hoje', secoes.hoje)
    if (mostrarTodas || indicadorAtivo === '7dias') { incluir('amanha', secoes.amanha); incluir('proximos7', secoes.proximos7) }
    if (mostrarTodas) { incluir('depois', secoes.depois); incluir('aDefinir', secoes.aDefinir) }
    if (statusFilter === 'todos') arr.push(...secoes.concluidas.slice(0, secaoVisivel.concluidas || 10))
    return arr
  }, [secoes, indicadorAtivo, statusFilter, secaoVisivel])

  // Seleção inicial: primeira tarefa visível
  useEffect(() => {
    if (selecionadaId == null && listaPlanaVisivel.length > 0 && activeTab === 'tarefas') {
      setSelecionadaId(listaPlanaVisivel[0].id)
    }
  }, [listaPlanaVisivel, selecionadaId, activeTab])

  // Se a tarefa selecionada saiu da lista (finalizada/reagendada), seleciona a próxima
  useEffect(() => {
    if (selecionadaId != null && activeTab === 'tarefas' && viewMode === 'listagem') {
      const aindaVisivel = listaPlanaVisivel.some(t => t.id === selecionadaId)
      const aindaExiste = minhasTarefas.some(t => t.id === selecionadaId && t.status === 'pendente')
      if (!aindaVisivel && !aindaExiste && listaPlanaVisivel.length > 0) {
        setSelecionadaId(listaPlanaVisivel[0].id)
      }
    }
  }, [listaPlanaVisivel, selecionadaId, activeTab, viewMode, minhasTarefas])

  const handleKeyNavLista = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return
    const alvo = e.target as HTMLElement
    if (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT') return
    if (e.key === 'Enter') {
      if (tarefaSelecionada) {
        const cli = getClienteDaTarefa(tarefaSelecionada)
        if (cli) onOpenClientePanel?.(cli)
      }
      return
    }
    e.preventDefault()
    if (listaPlanaVisivel.length === 0) return
    const idxAtual = listaPlanaVisivel.findIndex(t => t.id === selecionadaId)
    const delta = e.key === 'ArrowDown' ? 1 : -1
    const proximo = idxAtual === -1
      ? (delta === 1 ? 0 : listaPlanaVisivel.length - 1)
      : Math.min(listaPlanaVisivel.length - 1, Math.max(0, idxAtual + delta))
    setSelecionadaId(listaPlanaVisivel[proximo].id)
  }

  const handleSugerirIA = () => {
    const sugeridas: Tarefa[] = [
      { id: Date.now() + 1, clienteId: meusClientes.find(c => c.diasInativo && c.diasInativo > 7)?.id, vendedorId: loggedUser?.id, titulo: 'Follow-up com clientes inativos', descricao: 'Clientes sem interação há mais de 7 dias', data: hoje, hora: '10:00', tipo: 'ligacao', objetivo: 'relacionamento', origem: 'manual', criadoPor: loggedUser?.nome || 'Vendedor', status: 'pendente', prioridade: 'alta' },
      { id: Date.now() + 2, clienteId: meusClientes.find(c => c.etapa === 'negociacao')?.id, vendedorId: loggedUser?.id, titulo: 'Enviar proposta comercial', data: hoje, hora: '14:00', tipo: 'email', objetivo: 'oferta_venda', origem: 'manual', criadoPor: loggedUser?.nome || 'Vendedor', status: 'pendente', prioridade: 'alta' },
    ]
    sugeridas.forEach(t => onAddTarefa(t))
    showToast?.('success', 'IA adicionou tarefas sugeridas para hoje!')
  }

  const handleConfirmarFinalizacao = async (tarefa: Tarefa, finalizacao: import('../../utils/tarefaFluxo').FinalizacaoTarefaInput) => {
    await toggleStatus({ ...tarefa, finalizacao })
  }

  const toggleIndicador = (ind: 'atrasadas' | 'hoje' | '7dias' | 'semtarefa') => {
    setIndicadorAtivo(atual => atual === ind ? null : ind)
    if (statusFilter !== 'pendentes') setStatusFilter('pendentes')
  }


  const [painelMobileAberto, setPainelMobileAberto] = useState(false)

  // Navegação por teclado (setas mudam seleção, Enter abre o card do cliente)
  useEffect(() => {
    if (activeTab !== 'tarefas' || viewMode !== 'listagem') return
    const handler = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable)) return
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return
      if (e.key === 'Enter') {
        if (tarefaSelecionada) {
          const cli = getClienteDaTarefa(tarefaSelecionada)
          if (cli) onOpenClientePanel?.(cli)
        }
        return
      }
      if (listaPlanaVisivel.length === 0) return
      e.preventDefault()
      const idxAtual = listaPlanaVisivel.findIndex(t => t.id === selecionadaId)
      const delta = e.key === 'ArrowDown' ? 1 : -1
      const proximo = idxAtual === -1
        ? (delta === 1 ? 0 : listaPlanaVisivel.length - 1)
        : Math.min(listaPlanaVisivel.length - 1, Math.max(0, idxAtual + delta))
      setSelecionadaId(listaPlanaVisivel[proximo].id)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeTab, viewMode, listaPlanaVisivel, selecionadaId, tarefaSelecionada])

  const handleFinalizarClickLinha = useCallback((tarefa: Tarefa) => {
    if (tarefa.status === 'concluida') {
      // mesmo comportamento do card antigo: clique no check de concluída reabre a tarefa
      toggleStatus(tarefa)
      return
    }
    setSelecionadaId(tarefa.id)
    setPainelMobileAberto(true)
    setFinalizarTick(t => t + 1)
  }, [toggleStatus])

  const renderLinha = (tarefa: Tarefa, modoConcluida: boolean) => {
    const cliente = getClienteDaTarefa(tarefa)
    const vendedor = vendedores.find(v => v.id === tarefa.vendedorId)
    return (
      <TarefaLinha
        key={tarefa.id}
        tarefa={tarefa}
        cliente={cliente}
        vendedor={vendedor}
        selecionada={selecionadaId === tarefa.id}
        hojeISO={hoje}
        diasSemContato={tarefa.clienteId ? diasSemContatoPorCliente.get(tarefa.clienteId) : undefined}
        modoConcluida={modoConcluida}
        onSelect={(t) => { setSelecionadaId(t.id); setPainelMobileAberto(true) }}
        onFinalizarClick={handleFinalizarClickLinha}
        fmtDataCurta={fmtDataCurta}
        diasDeAtraso={diasDeAtraso}
        descricaoLinha={descricaoLinha}
        iniciaisVendedor={iniciaisVendedor}
      />
    )
  }

  const renderPainel = (tarefa: Tarefa, mobile = false) => {
    const cliente = getClienteDaTarefa(tarefa)
    const vendedor = vendedores.find(v => v.id === tarefa.vendedorId)
    const isPendente = tarefa.status === 'pendente'
    const outraAberta = isPendente ? clienteJaTemOutraTarefaAberta(tarefa, tarefas, clientes) : undefined
    const exigeProdutos = isPendente && !!cliente
      && ehTarefaIncluirProdutos(tarefa, parametros.tarefasPadraoCadastro?.incluirProdutos)
      && !temJustificativaAtiva(cliente, 'produtos_interesse', clientes)
    const interacoesCliente = cliente
      ? interacoes
          .filter(i => i.clienteId === cliente.id)
          .sort((a, b) => (b.data || '').localeCompare(a.data || ''))
      : []
    return (
      <PainelDetalheTarefa
        key={tarefa.id}
        tarefa={tarefa}
        cliente={cliente}
        vendedor={vendedor}
        interacoesCliente={interacoesCliente}
        hojeISO={hoje}
        isGerente={isGerente}
        outraTarefaAberta={outraAberta}
        exigeProdutosInteresse={exigeProdutos}
        produtosCatalogo={produtos}
        vendedorLogadoNome={loggedUser?.nome || 'Vendedor'}
        finalizarTick={finalizarTick}
        etapaLabel={cliente ? ETAPA_PAINEL[cliente.etapa] : undefined}
        onFechar={mobile ? () => setPainelMobileAberto(false) : undefined}
        onFinalizar={handleConfirmarFinalizacao}
        onReagendar={handleReagendar}
        onUpdateNota={handleUpdateNota}
        onDeleteTarefa={isGerente ? onDeleteTarefa : undefined}
        onAbrirCard={onOpenClientePanel}
        fmtDataCurta={fmtDataCurta}
        diasDeAtraso={diasDeAtraso}
        tituloSemCliente={tituloSemCliente}
      />
    )
  }


  const renderCard = (tarefa: Tarefa, overdue = false) => {
    const cliente = getClienteDaTarefa(tarefa)
    const vendedor = vendedores.find(v => v.id === tarefa.vendedorId)
    const isPendente = tarefa.status === 'pendente'
    const outraAberta = isPendente ? clienteJaTemOutraTarefaAberta(tarefa, tarefas, clientes) : undefined
    const exigeProdutos = isPendente && !!cliente
      && ehTarefaIncluirProdutos(tarefa, parametros.tarefasPadraoCadastro?.incluirProdutos)
      && !temJustificativaAtiva(cliente, 'produtos_interesse', clientes)
    return (
      <TarefaCard
        key={tarefa.id}
        tarefa={tarefa}
        cliente={cliente}
        vendedor={vendedor}
        outraTarefaAberta={outraAberta}
        produtosCatalogo={produtos}
        exigeProdutosInteresse={exigeProdutos}
        vendedorLogadoNome={loggedUser?.nome || 'Vendedor'}
        isGerente={isGerente}
        onToggle={toggleStatus}
        onVerRegraAutomacao={(regraId) => {
          // Redirecionar para página de configuração de tarefas
          window.open(`/configuracao-tarefas?regra=${regraId}`, '_blank')
        }}
        onWhatsApp={(c) => { setWaCliente(c); setShowWhatsApp(true) }}
        onBot={(c) => setCommCliente(c)}
        onEmail={(c) => setCommCliente(c)}
        onCall={(c) => registerCall(c)}
        onUpdateNota={handleUpdateNota}
        onReagendar={handleReagendar}
        isOverdue={overdue}
        isToday={tarefa.data === hoje}
        onVerNoFunil={cliente && onVerNoFunil ? async (c) => {
          if (tarefa.clienteId !== c.id) {
            await onUpdateTarefa({ ...tarefa, clienteId: c.id })
          }
          onVerNoFunil(c)
        } : undefined}
        onOpenClientePanel={onOpenClientePanel}
        onDeleteTarefa={isGerente ? onDeleteTarefa : undefined}
        highlightTarefaId={highlightTarefaId}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] dark:bg-gray-950">
      {/* ── HEADER (novo layout dez/2026) ────────────────────────────────── */}
      <div className="bg-white border-b border-[#EAECF0]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3 flex-wrap">

            {/* Título + abas segmentadas */}
            <div className="flex items-center gap-4 flex-wrap">
              <h1 className="text-2xl font-bold text-[#101828]">Tarefas</h1>
              <div className="flex bg-[#F5F6F8] rounded-lg p-0.5 border border-[#EAECF0]">
                <button
                  onClick={() => setActiveTab('tarefas')}
                  className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all ${
                    activeTab === 'tarefas' ? 'bg-white text-[#101828] shadow-sm' : 'text-[#667085] hover:text-gray-800'
                  }`}
                >
                  Minhas tarefas
                </button>
                <button
                  onClick={() => setActiveTab('historico')}
                  className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all ${
                    activeTab === 'historico' ? 'bg-white text-[#101828] shadow-sm' : 'text-[#667085] hover:text-gray-800'
                  }`}
                >
                  Histórico
                </button>
              </div>
            </div>

            {/* Ações */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setViewMode(viewMode === 'calendario' ? 'listagem' : 'calendario')}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                  viewMode === 'calendario'
                    ? 'border-[#26407A] text-[#26407A] bg-[#EEF2FA]'
                    : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
                }`}
              >
                <CalendarDaysIcon className="h-4 w-4" />
                Calendário
              </button>
              <button
                onClick={handleSugerirIA}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 transition-colors"
              >
                <SparklesIcon className="h-4 w-4" />
                Sugerir com IA
              </button>
              {(isGerente || onImportTarefas) && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoreActions(v => !v)}
                    className="p-2 bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 rounded-lg transition-all"
                    title="Mais opções"
                    aria-label="Mais opções"
                  >
                    <EllipsisHorizontalIcon className="h-5 w-5" />
                  </button>
                  {showMoreActions && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setShowMoreActions(false)} />
                      <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-lg border border-gray-200 z-40 py-1 overflow-hidden">
                        {isGerente && (
                          <button
                            type="button"
                            onClick={() => { setShowMoreActions(false); handleExportTarefas() }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left"
                          >
                            <ArrowDownTrayIcon className="h-4 w-4 text-gray-400" />
                            Exportar
                          </button>
                        )}
                        {onImportTarefas && (
                          <label
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left cursor-pointer"
                            onClick={() => setShowMoreActions(false)}
                            title="Importar tarefas"
                          >
                            <input type="file" accept=".csv,.txt,.xls,.xlsx" className="hidden" onChange={handleImportTarefas} />
                            <ArrowUpTrayIcon className="h-4 w-4 text-gray-400" />
                            Upload
                          </label>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
              <button
                onClick={() => setShowModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold rounded-lg bg-[#26407A] text-white hover:bg-[#1d3263] transition-colors shadow-sm"
              >
                <PlusIcon className="h-4 w-4" />
                Nova tarefa
              </button>
            </div>
          </div>
        </div>
      </div>



      {/* ── CONTEÚDO ─────────────────────────────────────── */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 space-y-4">

        {/* ── ABA HISTÓRICO ─────────────────────────── */}
        {activeTab === 'historico' && (() => {
          // Aplicar filtro de pesquisa no histórico
          let todas = minhasTarefas.filter(t => t.status === 'concluida')
          if (searchTermHistorico.trim()) {
            const searchLower = searchTermHistorico.toLowerCase()
            todas = todas.filter(t => {
              const cliente = getClienteDaTarefa(t)
              const clienteNome = cliente?.razaoSocial.toLowerCase() || ''
              const titulo = t.titulo.toLowerCase()
              const descricao = t.descricao?.toLowerCase() || ''
              const tipo = t.tipo.toLowerCase()
              
              return (
                titulo.includes(searchLower) ||
                descricao.includes(searchLower) ||
                clienteNome.includes(searchLower) ||
                tipo.includes(searchLower)
              )
            })
          }
          todas = todas.sort((a, b) => (b.concluidaEm || b.data).localeCompare(a.concluidaEm || a.data))
          const todasExibidas = todas.slice(0, historyLimit)
          const comReagendamento = minhasTarefas.filter(t => t.reagendamentos && t.reagendamentos.length > 0)
          return (
            <>
              {/* Barra de Pesquisa do Histórico */}
              <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <FunnelIcon className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={searchTermHistorico}
                    onChange={e => setSearchTermHistorico(e.target.value)}
                    placeholder="Pesquisar no histórico por título, descrição, cliente ou tipo..."
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                  {searchTermHistorico && (
                    <button
                      onClick={() => setSearchTermHistorico('')}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    >
                      <XMarkIcon className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                    </button>
                  )}
                </div>
              </div>

              {/* KPIs rápidos (estilo Apple) */}
              <div className="grid grid-cols-3 gap-3 tabular-nums">
                <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] shadow-apple-sm rounded-2xl p-4 text-center">
                  <p className="text-2xl font-semibold tracking-tight text-gray-900">{todas.length}</p>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">Concluídas</p>
                </div>
                <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] shadow-apple-sm rounded-2xl p-4 text-center">
                  <p className="text-2xl font-semibold tracking-tight text-gray-900">{comReagendamento.length}</p>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">Reagendadas</p>
                </div>
                <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] shadow-apple-sm rounded-2xl p-4 text-center">
                  <p className="text-2xl font-semibold tracking-tight text-gray-900">
                    {todas.length + comReagendamento.length > 0
                      ? Math.round((todas.length / (todas.length + comReagendamento.length)) * 100)
                      : 0}%
                  </p>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">Taxa de conclusão</p>
                </div>
              </div>

              {todas.length === 0 && comReagendamento.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <ClipboardDocumentListIcon className="h-12 w-12 text-gray-300 mb-3" />
                  <p className="text-gray-500 font-medium">Nenhuma tarefa no histórico ainda</p>
                  <p className="text-gray-400 text-sm mt-1">As tarefas concluídas e reagendadas aparecerão aqui.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {todasExibidas.map(t => {
                    const cliente = getClienteDaTarefa(t)
                    return (
                      <div key={t.id} className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-apple-sm p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className="flex items-center gap-2 cursor-pointer hover:text-primary-700 transition-colors"
                            onClick={() => cliente && onOpenClientePanel?.(cliente)}
                            title={cliente ? 'Abrir card do cliente' : ''}
                          >
                            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                            <span className="font-semibold text-gray-900 text-sm">{(() => { const idx = t.titulo.lastIndexOf(' - '); return cliente && idx > 0 ? t.titulo.slice(0, idx) : t.titulo })()}</span>
                          </div>
                          <span className="flex-shrink-0 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[11px] font-medium rounded-full border border-emerald-200/80">Concluída</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-xs text-gray-500 flex-wrap tabular-nums">
                          {cliente && (
                            <button
                              onClick={(e) => { e.stopPropagation(); onOpenClientePanel?.(cliente) }}
                              className="text-gray-800 hover:text-primary-700 hover:underline font-medium"
                            >
                              {cliente.razaoSocial}
                            </button>
                          )}
                          {!cliente && t.clienteId && <span className="text-red-500">Cliente não encontrado</span>}
                          <span>Prazo: {new Date(t.data + 'T00:00:00').toLocaleDateString('pt-BR')}{t.hora ? ` ${t.hora}` : ''}</span>
                          {t.concluidaEm && (
                            <span>· Concluída em {new Date(t.concluidaEm).toLocaleDateString('pt-BR')} {new Date(t.concluidaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                          )}
                          {t.objetivo && (
                            <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] dark:bg-[#262629] text-gray-600 font-medium">
                              {OBJETIVO_LABEL[t.objetivo] || t.objetivo}
                            </span>
                          )}
                          {t.canalUsado && (
                            <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] dark:bg-[#262629] text-gray-600 font-medium">
                              Canal: {CANAL_LABEL[t.canalUsado] || t.canalUsado}
                            </span>
                          )}
                          {(() => {
                            const orig = inferirOrigemTarefa(t)
                            return (
                              <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-[#F5F5F7] dark:bg-[#262629] text-gray-500">
                                {orig === 'automatica' ? 'Automática' : 'Manual'}
                              </span>
                            )
                          })()}
                        </div>
                        {t.descricao && (
                          <p className="text-xs text-gray-600 bg-[#F5F5F7] dark:bg-[#262629] rounded-lg px-3 py-2">{t.descricao}</p>
                        )}
                        {t.conclusao && (
                          <p className="text-xs text-gray-800 border-l-2 border-l-emerald-500 bg-[#F7F9F8] dark:bg-emerald-500/10 rounded-r-lg px-3 py-2"><span className="font-semibold text-emerald-700">Conclusão:</span> {t.conclusao}</p>
                        )}
                        {t.justificativaPrazoLongo && (
                          <p className="text-xs text-gray-800 border-l-2 border-l-orange-400 bg-orange-50/50 dark:bg-orange-500/10 rounded-r-lg px-3 py-2"><span className="font-semibold text-orange-700">Justificativa de prazo longo:</span> {t.justificativaPrazoLongo}</p>
                        )}
                        {t.reagendamentos && t.reagendamentos.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-gray-500">{t.reagendamentos.length} reagendamento(s) anterior(es):</p>
                            {t.reagendamentos.map((r, i) => (
                              <div key={i} className="bg-[#F5F5F7] dark:bg-[#262629] rounded-lg px-2.5 py-1.5 text-xs">
                                <span className="font-medium text-gray-700">{r.motivo}</span>
                                <span className="text-gray-400 ml-2 tabular-nums">· Era {r.dataOriginal}{r.horaOriginal ? ` ${r.horaOriginal}` : ''}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {todas.length > historyLimit && (
                    <button
                      onClick={() => setHistoryLimit(prev => prev + 20)}
                      className="w-full py-2 text-sm text-primary-700 font-medium bg-white border border-primary-200 rounded-xl hover:bg-primary-50 transition-colors"
                    >
                      Mostrar mais 20
                    </button>
                  )}
                </div>
              )}
            </>
          )
        })()}

        {activeTab === 'tarefas' && (
          <>
            {importStatus && (
              <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4" />
                {importStatus}
              </div>
            )}

            {/* WhatsApp Panel */}
            {showWhatsApp && (
              <WhatsAppUserPanel
                loggedUser={loggedUser}
                cliente={waCliente}
                onClose={() => { setShowWhatsApp(false); setWaCliente(null) }}
                showToast={showToast}
                compact
              />
            )}

            {/* ── INDICADORES (4 cartões clicáveis) ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                onClick={() => toggleIndicador('atrasadas')}
                className={`text-left bg-white rounded-xl border p-3.5 transition-all ${indicadorAtivo === 'atrasadas' ? 'ring-2 ring-[#B42318] border-[#FDA29B]' : 'border-[#EAECF0] hover:border-[#FDA29B]'}`}
                style={{ backgroundColor: '#FEF3F2', borderColor: indicadorAtivo === 'atrasadas' ? '#FDA29B' : '#FDA29B' }}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#B42318]">Atrasadas</p>
                <p className="text-2xl font-bold text-[#B42318] tabular-nums">{qtdAtrasadasInd}</p>
                <p className="text-[11px] text-[#B42318]/70">resolver primeiro</p>
              </button>
              <button
                onClick={() => toggleIndicador('hoje')}
                className={`text-left bg-white rounded-xl border border-[#EAECF0] p-3.5 transition-all ${indicadorAtivo === 'hoje' ? 'ring-2 ring-[#26407A]' : 'hover:border-gray-300'}`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#667085]">Hoje</p>
                <p className="text-2xl font-bold text-[#101828] tabular-nums">{deHoje.length}</p>
                <p className="text-[11px] text-[#667085]">
                  {totalHoje + concluidasHoje === 0
                    ? 'nenhuma tarefa para hoje'
                    : `${concluidasHoje} de ${totalHoje + concluidasHoje} concluídas (${progressoHoje}%)`}
                </p>
              </button>
              <button
                onClick={() => toggleIndicador('7dias')}
                className={`text-left bg-white rounded-xl border border-[#EAECF0] p-3.5 transition-all ${indicadorAtivo === '7dias' ? 'ring-2 ring-[#26407A]' : 'hover:border-gray-300'}`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#667085]">Próximos 7 dias</p>
                <p className="text-2xl font-bold text-[#101828] tabular-nums">{qtdProx7Ind}</p>
                <p className="text-[11px] text-[#667085]">de amanhã até {fmtDataCurta(hojeMais7)}</p>
              </button>
              <button
                onClick={() => toggleIndicador('semtarefa')}
                className={`text-left rounded-xl border p-3.5 transition-all ${indicadorAtivo === 'semtarefa' ? 'ring-2 ring-[#B54708]' : ''}`}
                style={{ backgroundColor: '#FFFAEB', borderColor: '#FEDF89' }}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#B54708]">Clientes sem tarefa aberta</p>
                <p className="text-2xl font-bold text-[#B54708] tabular-nums">{clientesSemTarefa.length}</p>
                <p className="text-[11px] text-[#B54708]/70">precisam de próximo passo</p>
              </button>
            </div>

            {/* ── BARRA DE FILTROS ── */}
            <div className="bg-white rounded-xl border border-[#EAECF0] p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* Busca */}
                <div className="relative flex-1 min-w-[220px] w-full sm:w-auto">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <FunnelIcon className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar cliente, CNPJ ou tarefa"
                    className="block w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 focus:border-[#26407A]"
                  />
                  {searchTerm && (
                    <button onClick={() => setSearchTerm('')} className="absolute inset-y-0 right-0 pr-2.5 flex items-center">
                      <XMarkIcon className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                    </button>
                  )}
                </div>

                {/* Vendedor (só gestor) */}
                {isGerente && (
                  <select
                    value={filtroVendedorId}
                    onChange={(e) => setFiltroVendedorId(e.target.value === 'todos' ? 'todos' : e.target.value === 'bancos' ? 'bancos' : Number(e.target.value))}
                    className="px-2.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 bg-white"
                    title="Filtrar por vendedor"
                  >
                    <option value="todos">Todos os vendedores</option>
                    {vendedores.filter(v => v.ativo).map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                    <option value="bancos">Sem responsável</option>
                  </select>
                )}

                {/* Tipo */}
                <select
                  value={filterTipo}
                  onChange={(e) => setFilterTipo(e.target.value)}
                  className="px-2.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 bg-white"
                >
                  <option value="todos">Todos os tipos</option>
                  <option value="ligacao">Ligações</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">E-mails</option>
                  <option value="reuniao">Reuniões</option>
                  <option value="visita">Visitas</option>
                  <option value="follow-up">Follow-ups</option>
                  <option value="outro">Outros</option>
                </select>

                {/* Objetivo */}
                <select
                  value={filtroObjetivo}
                  onChange={(e) => setFiltroObjetivo(e.target.value)}
                  className="px-2.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 bg-white"
                >
                  <option value="todos">Todos os objetivos</option>
                  <option value="relacionamento">Relacionamento</option>
                  <option value="oferta_venda">Oferta/Venda</option>
                  <option value="cotacao">Cotação</option>
                  <option value="pos_venda">Pós-venda</option>
                  <option value="cobranca">Cobrança</option>
                  <option value="sem">Sem objetivo</option>
                </select>

                {/* Status segmentado */}
                <div className="flex bg-[#F5F6F8] rounded-lg p-0.5 border border-[#EAECF0]">
                  {([['pendentes', 'Abertas'], ['finalizadas', 'Concluídas'], ['todos', 'Todas']] as const).map(([valor, label]) => (
                    <button
                      key={valor}
                      onClick={() => { setStatusFilter(valor); if (valor !== 'pendentes') setIndicadorAtivo(null) }}
                      className={`px-3 py-1.5 text-[13px] font-semibold rounded-md transition-all ${
                        statusFilter === valor ? 'bg-white text-[#101828] shadow-sm' : 'text-[#667085] hover:text-gray-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Período */}
                <button
                  onClick={() => setShowDatePicker(!showDatePicker)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                    dateRange ? 'border-[#B54708] text-[#B54708] bg-[#FFFAEB]' : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
                  }`}
                >
                  <CalendarDaysIcon className="h-4 w-4" />
                  {dateRange ? `${fmtDataCurta(dateRange.start)} – ${fmtDataCurta(dateRange.end)}` : 'Período'}
                </button>
                {dateRange && (
                  <button
                    onClick={() => setDateRange(null)}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                    title="Limpar período"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Date Range Picker */}
              {showDatePicker && (
                <div className="flex flex-wrap items-center gap-3 p-3 bg-[#F5F6F8] rounded-lg">
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-600">De:</label>
                    <input
                      type="date"
                      value={dateRange?.start || ''}
                      onChange={(e) => setDateRange(prev => ({ start: e.target.value, end: prev?.end || e.target.value }))}
                      onClick={e => (e.target as HTMLInputElement).showPicker?.()}
                      className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-600">Até:</label>
                    <input
                      type="date"
                      value={dateRange?.end || ''}
                      onChange={(e) => setDateRange(prev => ({ start: prev?.start || e.target.value, end: e.target.value }))}
                      onClick={e => (e.target as HTMLInputElement).showPicker?.()}
                      className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#26407A]/30 cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={() => { setDateRange(null); setShowDatePicker(false) }}
                    className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => setShowDatePicker(false)}
                    className="px-3 py-1.5 text-sm bg-[#26407A] text-white rounded-lg hover:bg-[#1d3263] transition-colors"
                  >
                    Aplicar
                  </button>
                </div>
              )}
            </div>

            {/* VISUALIZAÇÃO DE CALENDÁRIO */}
            {viewMode === 'calendario' && (
              <CalendarioView
                tarefas={tarefasFiltradas}
                clientes={clientes}
                onTarefaClick={(tarefa) => {
                  setViewMode('listagem')
                  setSelecionadaId(tarefa.id)
                }}
                onDateClick={(date) => {
                  setDateRange({ start: date, end: date })
                  setViewMode('listagem')
                }}
              />
            )}

            {/* VISUALIZAÇÃO DE LISTAGEM */}
            {viewMode === 'listagem' && (
              <div className="flex gap-4 items-start" onKeyDown={handleKeyNavLista}>
                {/* Coluna esquerda — seções */}
                <div className="flex-1 min-w-0 space-y-4">
                  {indicadorAtivo === 'semtarefa' ? (
                    <div className="bg-white rounded-xl border border-[#EAECF0] overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#F2F4F7]">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#B54708' }} />
                        <h2 className="text-sm font-bold text-[#101828]">Clientes sem tarefa aberta</h2>
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">{clientesSemTarefa.length}</span>
                        <div className="flex-1" />
                        <span className="text-[11px] text-[#667085]">cards ativos no funil sem nenhuma tarefa pendente</span>
                      </div>
                      {clientesSemTarefa.length === 0 ? (
                        <p className="text-sm text-gray-400 p-4 text-center">Todos os clientes ativos têm tarefa aberta.</p>
                      ) : (
                        clientesSemTarefa.slice(0, secaoVisivel.semtarefa || 10).map(c => (
                          <div
                            key={c.id}
                            onClick={() => onOpenClientePanel?.(c)}
                            className="flex items-center gap-3 px-4 py-2.5 cursor-pointer border-b border-[#F2F4F7] hover:bg-gray-50 min-h-[44px]"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] font-bold text-[#101828] truncate">{c.razaoSocial}</p>
                              <p className="text-[12px] text-[#667085] truncate">
                                {[c.enderecoCidade, vendedores.find(v => v.id === c.vendedorId)?.nome, ETAPA_PAINEL[c.etapa] ? `Card em ${ETAPA_PAINEL[c.etapa]}` : ''].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <span className="text-[12px] font-semibold text-[#26407A] flex-shrink-0">Abrir card</span>
                          </div>
                        ))
                      )}
                      {clientesSemTarefa.length > (secaoVisivel.semtarefa || 10) && (
                        <button
                          type="button"
                          onClick={() => setSecaoVisivel(prev => ({ ...prev, semtarefa: (prev.semtarefa || 10) + 50 }))}
                          className="w-full py-2.5 text-[13px] font-semibold text-[#26407A] hover:bg-gray-50 transition-colors"
                        >
                          Ver mais ({clientesSemTarefa.length - (secaoVisivel.semtarefa || 10)} restantes)
                        </button>
                      )}
                    </div>
                  ) : statusFilter === 'finalizadas' ? (
                    /* ── Status Concluídas: seção única ── */
                    (() => {
                      const visivel = secaoVisivel.concluidas || 10
                      return (
                        <div className="bg-white rounded-xl border border-[#EAECF0] overflow-hidden">
                          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#F2F4F7]">
                            <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                            <h2 className="text-sm font-bold text-[#101828]">Concluídas</h2>
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">{secoes.concluidas.length}</span>
                            <div className="flex-1" />
                            <span className="text-[11px] text-[#667085]">mais recentes primeiro</span>
                          </div>
                          {secoes.concluidas.length === 0 ? (
                            <p className="text-sm text-gray-400 p-4 text-center">Nenhuma tarefa concluída neste filtro.</p>
                          ) : (
                            secoes.concluidas.slice(0, visivel).map(t => renderLinha(t, true))
                          )}
                          {secoes.concluidas.length > visivel && (
                            <button
                              type="button"
                              onClick={() => setSecaoVisivel(prev => ({ ...prev, concluidas: visivel + 50 }))}
                              className="w-full py-2.5 text-[13px] font-semibold text-[#26407A] hover:bg-gray-50 transition-colors"
                            >
                              Ver mais ({secoes.concluidas.length - visivel} restantes)
                            </button>
                          )}
                        </div>
                      )
                    })()
                  ) : (
                    /* ── Status Abertas/Todas: seções ── */
                    (() => {
                      const renderSecao = (key: string, titulo: string, cor: string, lista: Tarefa[], hint: string) => {
                        if (lista.length === 0) return null
                        const visivel = secaoVisivel[key] || 10
                        return (
                          <div key={key} className="bg-white rounded-xl border border-[#EAECF0] overflow-hidden">
                            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#F2F4F7]">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cor }} />
                              <h2 className="text-sm font-bold text-[#101828]">{titulo}</h2>
                              <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">{lista.length}</span>
                              <div className="flex-1" />
                              <span className="text-[11px] text-[#667085]">{hint}</span>
                            </div>
                            <div>
                              {lista.slice(0, visivel).map(t => renderLinha(t, false))}
                            </div>
                            {lista.length > visivel && (
                              <button
                                type="button"
                                onClick={() => setSecaoVisivel(prev => ({ ...prev, [key]: visivel + 50 }))}
                                className="w-full py-2.5 text-[13px] font-semibold text-[#26407A] hover:bg-gray-50 transition-colors border-t border-[#F2F4F7]"
                              >
                                Ver as {lista.length} {key === 'atrasadas' ? 'atrasadas' : key === 'hoje' ? 'de hoje' : 'tarefas'} (+{Math.min(50, lista.length - visivel)})
                              </button>
                            )}
                          </div>
                        )
                      }

                      const mostrarTodas = !indicadorAtivo
                      const amanhaHint = new Date(amanha + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }) + ', ' + fmtDataCurta(amanha)
                      const algumaSecao =
                        (mostrarTodas || indicadorAtivo === 'atrasadas' ? secoes.atrasadas.length : 0) +
                        (mostrarTodas || indicadorAtivo === 'hoje' ? secoes.hoje.length : 0) +
                        (mostrarTodas || indicadorAtivo === '7dias' ? secoes.amanha.length + secoes.proximos7.length : 0) +
                        (mostrarTodas ? secoes.depois.length + secoes.aDefinir.length : 0) +
                        (statusFilter === 'todos' ? secoes.concluidas.length : 0)

                      return (
                        <>
                          {(mostrarTodas || indicadorAtivo === 'atrasadas') && renderSecao('atrasadas', 'Atrasadas', '#B42318', secoes.atrasadas, 'mais antigas primeiro')}
                          {(mostrarTodas || indicadorAtivo === 'hoje') && renderSecao('hoje', 'Hoje', '#26407A', secoes.hoje, 'por horário')}
                          {(mostrarTodas || indicadorAtivo === '7dias') && renderSecao('amanha', 'Amanhã', '#667085', secoes.amanha, amanhaHint)}
                          {(mostrarTodas || indicadorAtivo === '7dias') && renderSecao('proximos7', 'Próximos 7 dias', '#667085', secoes.proximos7, 'por data e horário')}
                          {mostrarTodas && renderSecao('depois', 'Depois', '#667085', secoes.depois, 'por data')}
                          {mostrarTodas && renderSecao('aDefinir', 'A definir', '#667085', secoes.aDefinir, 'sem data')}
                          {statusFilter === 'todos' && renderSecao('concluidas', 'Concluídas', '#067647', secoes.concluidas, 'mais recentes primeiro')}
                          {algumaSecao === 0 && (
                            <div className="bg-white rounded-xl border border-[#EAECF0] p-10 text-center">
                              <CheckCircleIcon className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                              <p className="text-[#475467] font-medium">Nenhuma tarefa aberta neste filtro.</p>
                            </div>
                          )}
                        </>
                      )
                    })()
                  )}
                </div>

                {/* Coluna direita — painel de detalhe (desktop) */}
                <div className="hidden lg:block w-[380px] flex-shrink-0 sticky top-4">
                  {tarefaSelecionada ? renderPainel(tarefaSelecionada) : (
                    <div className="bg-white rounded-xl border border-[#EAECF0] p-8 text-center">
                      <p className="text-sm text-[#667085]">Selecione uma tarefa para ver os detalhes.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Painel em tela cheia (mobile/tablet) */}
            {viewMode === 'listagem' && tarefaSelecionada && painelMobileAberto && (
              <div className="lg:hidden fixed inset-0 z-50 bg-[#F5F6F8] overflow-y-auto p-3">
                {renderPainel(tarefaSelecionada, true)}
              </div>
            )}
          </>
        )}

      {/* fim activeTab tarefas */}
    </div>

      {/* ── MODAIS ───────────────────────────────────────── */}

      {commCliente && (
        <TaskCommPanel
          cliente={commCliente}
          loggedUser={loggedUser}
          onClose={() => setCommCliente(null)}
          showToast={showToast}
        />
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Nova Tarefa</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Tipo — botões visuais */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Tipo *</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(TIPO_CONFIG).filter(([key]) => (CANAIS_TAREFA as string[]).includes(key)).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewTipo(key as Tarefa['tipo'])}
                      className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border-2 text-xs font-semibold transition-all ${
                        newTipo === key
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <cfg.Icon className="h-5 w-5 text-gray-400 flex-shrink-0 mt-0.5" />
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Objetivo *</label>
                <select value={newObjetivo} onChange={(e) => setNewObjetivo(e.target.value as ObjetivoTarefa)} className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm">
                  {OBJETIVOS_TAREFA.map(o => <option key={o} value={o}>{OBJETIVO_LABEL[o]}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Título *</label>
                <input
                  value={newTitulo}
                  onChange={(e) => setNewTitulo(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTarefa()}
                  placeholder="Ex: Ligar para João da Panificadora"
                  autoFocus
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Data *</label>
                  <input type="date" value={newData} onChange={(e) => setNewData(e.target.value)} onClick={e => (e.target as HTMLInputElement).showPicker?.()} className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm cursor-pointer" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Hora</label>
                  <TimePicker5Min value={newHora} onChange={setNewHora} ariaLabelPrefix="Hora da tarefa" className="w-full" />
                </div>
              </div>

              {/* Prioridade — visual */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Prioridade</label>
                <div className="flex gap-2">
                  {(['baixa', 'media', 'alta'] as const).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewPrioridade(p)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border-2 transition-all ${
                        newPrioridade === p
                          ? p === 'alta' ? 'border-red-400 bg-red-50 text-red-700'
                            : p === 'media' ? 'border-amber-400 bg-amber-50 text-amber-700'
                            : 'border-gray-400 bg-gray-50 text-gray-700'
                          : 'border-gray-200 text-gray-500 hover:border-gray-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${p === 'alta' ? 'bg-red-500' : p === 'media' ? 'bg-amber-400' : 'bg-gray-300'}`} />{p === 'alta' ? 'Urgente' : p === 'media' ? 'Normal' : 'Baixa'}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cliente */}
              <div className="relative">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Cliente</label>
                <input
                  type="text"
                  value={clienteSearch}
                  onChange={(e) => { setClienteSearch(e.target.value); setShowClienteList(true); if (!e.target.value) setNewClienteId('') }}
                  onFocus={() => setShowClienteList(true)}
                  placeholder="Buscar cliente..."
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm"
                />
                {newClienteId && (
                  <button type="button" onClick={() => { setNewClienteId(''); setClienteSearch('') }} className="absolute right-3 top-9 text-gray-400 hover:text-gray-600 text-xs">✕</button>
                )}
                {showClienteList && clienteSearch.length >= 2 && (
                  <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                    {meusClientes
                      .filter(c => c.razaoSocial.toLowerCase().includes(clienteSearch.toLowerCase()) || (c.nomeFantasia || '').toLowerCase().includes(clienteSearch.toLowerCase()))
                      .slice(0, 15)
                      .map(c => (
                        <button key={c.id} type="button"
                          onClick={() => { setNewClienteId(c.id); setClienteSearch(c.razaoSocial); setShowClienteList(false) }}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary-50 border-b border-gray-50 last:border-0 transition-colors"
                        >
                          <span className="font-medium text-gray-900">{c.razaoSocial}</span>
                          {c.etapa && <span className="text-xs text-gray-400 ml-2">· {c.etapa}</span>}
                        </button>
                      ))
                    }
                  </div>
                )}
              </div>

              {isGerente && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Responsável</label>
                  <select value={newVendedorId} onChange={(e) => setNewVendedorId(e.target.value ? Number(e.target.value) : '')} className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm">
                    <option value="">Sem responsável</option>
                    {vendedores.filter(v => v.ativo).map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Observações</label>
                <textarea value={newDescricao} onChange={(e) => setNewDescricao(e.target.value)} rows={2} placeholder="Contexto ou notas..." className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm resize-none" />
              </div>
            </div>

            <div className="p-5 pt-0 flex gap-3">
              <button onClick={() => setShowModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-colors">
                Cancelar
              </button>
              <button
                onClick={handleAddTarefa}
                disabled={!newTitulo.trim()}
                className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed shadow-sm hover:shadow-md transition-all active:scale-95"
              >
                Criar Tarefa
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => { setShowWorkspace(true); setWsCliente(null) }}
        className="fixed bottom-24 right-3.5 z-30 w-9 h-9 rounded-full bg-white/90 dark:bg-[#242428]/90 backdrop-blur-xl border border-black/[0.10] dark:border-white/[0.14] text-gray-700 dark:text-gray-200 hover:text-primary-700 dark:hover:text-white shadow-apple flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95"
        title="Workspace"
        aria-label="Workspace"
      >
        <RocketLaunchIcon className="h-4 w-4" />
      </button>

      {showWorkspace && (
        <Workspace
          loggedUser={loggedUser}
          clientes={meusClientes}
          vendedores={vendedores}
          interacoes={interacoes}
          pedidos={pedidos}
          tarefas={tarefas}
          cliente={wsCliente}
          onClose={() => { setShowWorkspace(false); setWsCliente(null) }}
          showToast={showToast}
          onAddTarefa={onAddTarefa}
          onUpdateTarefa={onUpdateTarefa}
        />
      )}
    </div>
  )
}

export default TarefasView
