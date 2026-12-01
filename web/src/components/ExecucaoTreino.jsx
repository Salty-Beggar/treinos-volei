import { useEffect, useState } from 'react'
import './ExecucaoTreino.css'

const STORAGE_PREFIX = '@TreinoVolei:execucao:'
const HISTORICO_KEY = '@TreinoVolei:execucoes_concluidas'

function toNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.round(number) : fallback
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function createExecucao(totalSeries) {
  return {
    status: 'idle',
    serieAtual: 0,
    repeticoesPorSerie: Array(totalSeries).fill(0),
    iniciadoEm: null,
    finalizadoEm: null,
    descansoAte: null,
    observacoes: '',
  }
}

function loadExecucao(treinoId, totalSeries) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + treinoId))
    if (saved && Array.isArray(saved.repeticoesPorSerie) && saved.repeticoesPorSerie.length === totalSeries) {
      return saved
    }
  } catch {
    // Progresso salvo inválido: começa do zero.
  }
  return createExecucao(totalSeries)
}

function salvarNoHistoricoLocal(resumo) {
  const historico = JSON.parse(localStorage.getItem(HISTORICO_KEY)) || []
  historico.unshift(resumo)
  localStorage.setItem(HISTORICO_KEY, JSON.stringify(historico.slice(0, 50)))
}

function ExecucaoTreino({ treino, userId, onConcluir }) {
  const totalSeries = toNumber(treino.series, 1)
  const metaRepeticoes = toNumber(treino.repeticoes, 10)
  const intervalo = toNumber(treino.intervalo, 30)

  const [execucao, setExecucao] = useState(() => loadExecucao(treino.id, totalSeries))
  const [agora, setAgora] = useState(() => Date.now())

  const { status, serieAtual, repeticoesPorSerie, iniciadoEm, finalizadoEm, descansoAte, observacoes } = execucao
  const emAndamento = status === 'serie' || status === 'descanso'

  useEffect(() => {
    if (status === 'idle') {
      localStorage.removeItem(STORAGE_PREFIX + treino.id)
    } else {
      localStorage.setItem(STORAGE_PREFIX + treino.id, JSON.stringify(execucao))
    }
  }, [execucao, status, treino.id])

  useEffect(() => {
    if (!emAndamento) return undefined
    const timer = setInterval(() => {
      const instante = Date.now()
      setAgora(instante)
      setExecucao((atual) =>
        atual.status === 'descanso' && atual.descansoAte <= instante
          ? { ...atual, status: 'serie', descansoAte: null }
          : atual
      )
    }, 500)
    return () => clearInterval(timer)
  }, [emAndamento])

  const atualizar = (mudancas) => setExecucao((atual) => ({ ...atual, ...mudancas }))

  const iniciar = () => {
    const instante = Date.now()
    setAgora(instante)
    setExecucao({ ...createExecucao(totalSeries), status: 'serie', iniciadoEm: instante })
  }

  const alterarRepeticoes = (quantidade) => {
    setExecucao((atual) => {
      const repeticoes = [...atual.repeticoesPorSerie]
      repeticoes[atual.serieAtual] = Math.max(0, repeticoes[atual.serieAtual] + quantidade)
      return { ...atual, repeticoesPorSerie: repeticoes }
    })
  }

  const finalizar = (dadosAtuais) => {
    const instante = Date.now()
    const segundos = Math.round((instante - dadosAtuais.iniciadoEm) / 1000)
    const totalFeito = dadosAtuais.repeticoesPorSerie.reduce((soma, valor) => soma + valor, 0)
    const resumo = {
      treino_id: treino.id,
      user_id: userId,
      nome: treino.nome,
      duracao_minutos: Math.max(1, Math.round(segundos / 60)),
      duracao_segundos: segundos,
      data_execucao: new Date(instante).toISOString(),
      series_concluidas: dadosAtuais.repeticoesPorSerie.filter((valor) => valor > 0).length,
      series_planejadas: totalSeries,
      repeticoes_feitas: totalFeito,
      repeticoes_planejadas: totalSeries * metaRepeticoes,
      repeticoes_por_serie: dadosAtuais.repeticoesPorSerie,
      observacoes: dadosAtuais.observacoes.trim(),
    }
    salvarNoHistoricoLocal(resumo)
    if (onConcluir) onConcluir(resumo)
    setAgora(instante)
    setExecucao({ ...dadosAtuais, status: 'concluido', finalizadoEm: instante, descansoAte: null })
  }

  const concluirSerie = () => {
    if (serieAtual + 1 >= totalSeries) {
      finalizar(execucao)
      return
    }
    const instante = Date.now()
    setAgora(instante)
    atualizar({ status: 'descanso', serieAtual: serieAtual + 1, descansoAte: instante + intervalo * 1000 })
  }

  const pularDescanso = () => atualizar({ status: 'serie', descansoAte: null })

  const cancelar = () => {
    if (window.confirm('Deseja cancelar a execução? O progresso deste treino será perdido.')) {
      setExecucao(createExecucao(totalSeries))
    }
  }

  const totalFeito = repeticoesPorSerie.reduce((soma, valor) => soma + valor, 0)
  const totalPlanejado = totalSeries * metaRepeticoes
  const progresso = Math.min(100, Math.round((totalFeito / totalPlanejado) * 100))
  const tempoDecorrido = iniciadoEm ? ((finalizadoEm || agora) - iniciadoEm) / 1000 : 0
  const descansoRestante = descansoAte ? Math.ceil((descansoAte - agora) / 1000) : 0
  const repeticoesSerieAtual = repeticoesPorSerie[serieAtual] || 0

  if (status === 'idle') {
    return (
      <section className="execucao" aria-label="Execução do treino">
        <div className="execucao-intro">
          <div>
            <h2>Pronto para treinar?</h2>
            <p>
              {totalSeries} {totalSeries === 1 ? 'série' : 'séries'} de {metaRepeticoes} repetições, com {intervalo}s de descanso.
              Registre suas repetições enquanto executa.
            </p>
          </div>
          <button type="button" className="execucao-primary" onClick={iniciar}>Começar execução</button>
        </div>
      </section>
    )
  }

  if (status === 'concluido') {
    return (
      <section className="execucao execucao--concluida" aria-label="Resumo da execução">
        <p className="execucao-eyebrow">Treino concluído</p>
        <h2>Mandou bem!</h2>
        <div className="execucao-resumo">
          <div><span>Tempo total</span><strong>{formatTime(tempoDecorrido)}</strong></div>
          <div><span>Repetições</span><strong>{totalFeito}/{totalPlanejado}</strong></div>
          <div><span>Aproveitamento</span><strong>{progresso}%</strong></div>
        </div>
        <ul className="execucao-series-lista">
          {repeticoesPorSerie.map((valor, indice) => (
            <li key={indice}><span>Série {indice + 1}</span><strong>{valor} reps</strong></li>
          ))}
        </ul>
        {observacoes.trim() && <p className="execucao-obs-final">“{observacoes.trim()}”</p>}
        <button type="button" className="execucao-primary" onClick={iniciar}>Fazer novamente</button>
      </section>
    )
  }

  return (
    <section className="execucao" aria-label="Execução do treino">
      <div className="execucao-topo">
        <div>
          <p className="execucao-eyebrow">{status === 'descanso' ? 'Descanso' : 'Em execução'}</p>
          <h2>Série {serieAtual + 1} de {totalSeries}</h2>
        </div>
        <div className="execucao-cronometro" aria-label="Tempo de treino">{formatTime(tempoDecorrido)}</div>
      </div>

      <div className="execucao-progresso" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${progresso}%` }} />
      </div>
      <p className="execucao-progresso-texto">{totalFeito} de {totalPlanejado} repetições ({progresso}%)</p>

      {status === 'descanso' ? (
        <div className="execucao-descanso">
          <span>Próxima série em</span>
          <strong>{formatTime(descansoRestante)}</strong>
          <button type="button" className="execucao-secondary" onClick={pularDescanso}>Pular descanso</button>
        </div>
      ) : (
        <div className="execucao-contador">
          <span>Repetições nesta série (meta: {metaRepeticoes})</span>
          <div className="execucao-contador-controles">
            <button type="button" onClick={() => alterarRepeticoes(-1)} aria-label="Diminuir uma repetição" disabled={repeticoesSerieAtual === 0}>−</button>
            <strong className={repeticoesSerieAtual >= metaRepeticoes ? 'meta-batida' : ''}>{repeticoesSerieAtual}</strong>
            <button type="button" onClick={() => alterarRepeticoes(1)} aria-label="Adicionar uma repetição">+</button>
          </div>
          <div className="execucao-atalhos">
            <button type="button" onClick={() => alterarRepeticoes(5)}>+5</button>
            <button type="button" onClick={() => alterarRepeticoes(metaRepeticoes - repeticoesSerieAtual)} disabled={repeticoesSerieAtual >= metaRepeticoes}>Completar meta</button>
          </div>
          <button type="button" className="execucao-primary" onClick={concluirSerie}>
            {serieAtual + 1 >= totalSeries ? 'Finalizar treino' : 'Concluir série'}
          </button>
        </div>
      )}

      <ol className="execucao-series">
        {repeticoesPorSerie.map((valor, indice) => (
          <li key={indice} className={indice === serieAtual ? 'atual' : indice < serieAtual ? 'feita' : ''}>
            <span>S{indice + 1}</span><strong>{valor}</strong>
          </li>
        ))}
      </ol>

      <label className="execucao-observacoes">
        <span>Observações (opcional)</span>
        <textarea
          value={observacoes}
          onChange={(event) => atualizar({ observacoes: event.target.value })}
          placeholder="Ex.: senti o ombro na 3ª série, melhorar a postura..."
          rows={2}
          maxLength={300}
        />
      </label>

      <div className="execucao-rodape">
        <button type="button" className="execucao-link" onClick={cancelar}>Cancelar execução</button>
        <button type="button" className="execucao-link" onClick={() => finalizar(execucao)}>Encerrar agora</button>
      </div>
    </section>
  )
}

export default ExecucaoTreino
