import { useState } from 'react'
import { aplicarTema, lerTema } from '../tema'
import './BotaoTema.css'

// Botão de lua/sol que troca entre o tema claro e o escuro.
function BotaoTema() {
  const [tema, setTema] = useState(lerTema)
  const escuro = tema === 'escuro'
  const rotulo = escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'

  const alternar = () => {
    const novo = escuro ? 'claro' : 'escuro'
    aplicarTema(novo)
    setTema(novo)
  }

  return (
    <button type="button" className="tema-botao" onClick={alternar} aria-label={rotulo} title={rotulo}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {escuro ? (
          <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
        ) : (
          <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />
        )}
      </svg>
    </button>
  )
}

export default BotaoTema
