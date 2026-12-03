import { useState } from 'react'

// Fica no topo do dashboard: mostra só os mais recentes para não empurrar a lista de treinos.
const ITENS_INICIAIS = 3

function formatarDuracao(minutos) {
  if (minutos < 60) return `${minutos} min`
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return resto ? `${horas}h ${resto}min` : `${horas}h`
}

function mesmoDia(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}

// "Hoje, 18:30", "Ontem, 07:15" ou "Segunda-feira, 23/11, 19:00".
function formatarQuando(dataIso) {
  const data = new Date(dataIso)
  const hoje = new Date()
  const ontem = new Date(hoje)
  ontem.setDate(ontem.getDate() - 1)
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  if (mesmoDia(data, hoje)) return `Hoje, ${hora}`
  if (mesmoDia(data, ontem)) return `Ontem, ${hora}`

  const dia = data.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${hora}`
}

function ClockIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  )
}

function HistoricoTreinos({ historico, loading, aviso }) {
  const [mostrarTodos, setMostrarTodos] = useState(false)
  const visiveis = mostrarTodos ? historico : historico.slice(0, ITENS_INICIAIS)
  const totalMinutos = historico.reduce((total, treino) => total + Number(treino.duracao_minutos || 0), 0)
  const resumo = `${historico.length} ${historico.length === 1 ? 'treino' : 'treinos'} · ${formatarDuracao(totalMinutos)}`

  return (
    <section className="history-section" aria-labelledby="historico-titulo">
      <div className="section-heading">
        <h2 id="historico-titulo">Histórico de treinos</h2>
        {!loading && historico.length > 0 && <span>{resumo}</span>}
      </div>

      {aviso && <div className="list-message list-message--warning" role="status">{aviso}</div>}

      {loading ? (
        <div className="list-message" role="status">Carregando histórico...</div>
      ) : historico.length === 0 ? (
        <div className="list-message" role="status">Você ainda não concluiu nenhum treino. Finalize um treino para ele aparecer aqui.</div>
      ) : (
        <>
          <ol className="history-list">
            {visiveis.map((treino) => {
              const data = new Date(treino.data_execucao)
              return (
                <li className="history-item" key={treino.id}>
                  <time className="history-date" dateTime={treino.data_execucao}>
                    <strong>{data.toLocaleDateString('pt-BR', { day: '2-digit' })}</strong>
                    <span>{data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
                  </time>
                  <div className="history-info">
                    <h3>{treino.nome}</h3>
                    <p>{formatarQuando(treino.data_execucao)}</p>
                  </div>
                  <span className="history-duration">
                    <ClockIcon />{formatarDuracao(Number(treino.duracao_minutos))}
                  </span>
                </li>
              )
            })}
          </ol>
          {historico.length > ITENS_INICIAIS && (
            <button type="button" className="history-more" onClick={() => setMostrarTodos((atual) => !atual)}>
              {mostrarTodos ? 'Mostrar menos' : `Ver todos (${historico.length})`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default HistoricoTreinos
