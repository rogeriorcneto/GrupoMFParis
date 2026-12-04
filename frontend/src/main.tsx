import React from 'react'
import ReactDOM from 'react-dom/client'
import GrupoParisShell from './GrupoParisShell'
import AcademiaCandidatoView from './components/AcademiaCandidatoView'
import ErrorBoundary from './components/ErrorBoundary'
import './styles/globals.css'

// /academia?token=... → ambiente do candidato, sem login no CRM
const isAcademiaCandidato = window.location.pathname === '/academia'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isAcademiaCandidato ? <AcademiaCandidatoView /> : <GrupoParisShell />}
    </ErrorBoundary>
  </React.StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// Auto-atualizacao: quando o Netlify publica uma versao nova, o buildTime muda.
// Recarrega o app quando a aba estiver em segundo plano (nao interrompe trabalho visivel).
if (import.meta.env.PROD) {
  let buildAtual: string | null = null
  let atualizacaoPendente = false
  const verificarVersao = async () => {
    try {
      const res = await fetch('/version.json', { cache: 'no-store' })
      if (!res.ok) return
      const dados = await res.json()
      if (buildAtual === null) {
        buildAtual = dados.buildTime || ''
        return
      }
      if (dados.buildTime && dados.buildTime !== buildAtual) {
        atualizacaoPendente = true
        if (document.hidden) window.location.reload()
      }
    } catch { /* offline ou erro de rede: tenta de novo no proximo ciclo */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && atualizacaoPendente) window.location.reload()
  })
  verificarVersao()
  window.setInterval(verificarVersao, 3 * 60 * 1000)
}
