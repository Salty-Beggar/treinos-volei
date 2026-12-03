import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './ExecucaoTreino.css'

const STORAGE_PREFIX = '@TreinoVolei:execucao:'
const HISTORICO_KEY = '@TreinoVolei:execucoes_concluidas'
const PREPARO_MS = 3600
const DESCANSO_EXTRA_MS = 15000
const VALIDADE_PROGRESSO_MS = 6 * 60 * 60 * 1000
const FECHAR_MS = 240
const MAX_REPETICOES = 999
const MAX_SERIES = 50
const MAX_INTERVALO = 3600
const MAX_OBSERVACOES = 300

const ESFORCOS = [
  { valor: 'leve', rotulo: 'Leve' },
  { valor: 'moderado', rotulo: 'Moderado' },
  { valor: 'intenso', rotulo: 'Intenso' },
]

const CONFETE = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  atraso: (i % 9) * 0.08,
  giro: (i * 53) % 360,
  duracao: 2 + (i % 5) * 0.35,
  deriva: ((i % 7) - 3) * 18,
  cor: ['#c8ff3d', '#ffffff', '#9ddc16', '#eaffb3'][i % 4],
  redondo: i % 3 === 0,
}))

function toNumber(value, fallback, maximo) {
  // Arredonda antes de validar: 0.4 viraria 0 e quebraria as contas de progresso.
  const number = Math.round(Number(value))
  return Number.isFinite(number) && number > 0 ? Math.min(number, maximo) : fallback
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function lerJSON(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave))
  } catch {
    return null
  }
}

function gravarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // Armazenamento indisponível: o treino continua funcionando só na memória.
  }
}

function removerChave(chave) {
  try {
    localStorage.removeItem(chave)
  } catch {
    // Armazenamento indisponível.
  }
}

function createExecucao(totalSeries) {
  return {
    status: 'idle',
    serieAtual: 0,
    repeticoesPorSerie: Array(totalSeries).fill(0),
    iniciadoEm: null,
    finalizadoEm: null,
    preparoAte: null,
    descansoAte: null,
    descansoDuracao: 0,
    esforco: null,
    observacoes: '',
  }
}

function loadExecucao(treinoId, totalSeries) {
  const salvo = lerJSON(STORAGE_PREFIX + treinoId)
  const valido =
    salvo &&
    ['serie', 'descanso', 'concluido'].includes(salvo.status) &&
    Array.isArray(salvo.repeticoesPorSerie) &&
    salvo.repeticoesPorSerie.length === totalSeries &&
    Number.isFinite(salvo.iniciadoEm) &&
    salvo.iniciadoEm > 0
  if (!valido) return createExecucao(totalSeries)

  const concluido = salvo.status === 'concluido'
  const abandonado = !concluido && Date.now() - salvo.iniciadoEm > VALIDADE_PROGRESSO_MS
  // Sem um horário de término válido não dá para mostrar o tempo total do treino concluído.
  const semTermino = concluido && !(Number.isFinite(salvo.finalizadoEm) && salvo.finalizadoEm >= salvo.iniciadoEm)
  if (abandonado || semTermino) return createExecucao(totalSeries)

  // Descanso salvo sem horário de fim válido volta direto para a série.
  const emDescanso = salvo.status === 'descanso' && Number.isFinite(salvo.descansoAte)
  const descansoDuracao = Number(salvo.descansoDuracao)

  return {
    ...createExecucao(totalSeries),
    status: concluido ? 'concluido' : emDescanso ? 'descanso' : 'serie',
    serieAtual: Math.min(Math.max(0, Math.trunc(Number(salvo.serieAtual)) || 0), totalSeries - 1),
    repeticoesPorSerie: salvo.repeticoesPorSerie.map((valor) => Math.min(MAX_REPETICOES, Math.max(0, Math.trunc(Number(valor)) || 0))),
    iniciadoEm: salvo.iniciadoEm,
    finalizadoEm: concluido ? salvo.finalizadoEm : null,
    descansoAte: emDescanso ? salvo.descansoAte : null,
    descansoDuracao: emDescanso && Number.isFinite(descansoDuracao) && descansoDuracao > 0 ? descansoDuracao : 0,
    esforco: ESFORCOS.some((opcao) => opcao.valor === salvo.esforco) ? salvo.esforco : null,
    observacoes: typeof salvo.observacoes === 'string' ? salvo.observacoes.slice(0, MAX_OBSERVACOES) : '',
  }
}

function salvarNoHistoricoLocal(resumo) {
  const historico = lerJSON(HISTORICO_KEY)
  gravarJSON(HISTORICO_KEY, [resumo, ...(Array.isArray(historico) ? historico : [])].slice(0, 50))
}

function useContagem(alvo, duracao = 1200) {
  const [valor, setValor] = useState(0)
  useEffect(() => {
    let frame
    const inicio = performance.now()
    const passo = (instante) => {
      const t = Math.min(1, (instante - inicio) / duracao)
      setValor(Math.round(alvo * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(passo)
    }
    frame = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(frame)
  }, [alvo, duracao])
  return valor
}

function Icone({ nome }) {
  const caminhos = {
    play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
    seta: <path d="M5 12h14M13 6l6 6-6 6" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    fechar: <path d="M6 6l12 12M18 6L6 18" />,
    mais: <path d="M12 5v14M5 12h14" />,
    menos: <path d="M5 12h14" />,
    relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    repeticao: <><path d="M17 2l3 3-3 3" /><path d="M20 5H9a6 6 0 00-6 6v1M7 22l-3-3 3-3" /><path d="M4 19h11a6 6 0 006-6v-1" /></>,
    alvo: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    trofeu: <><path d="M8 4h8v5a4 4 0 01-8 0V4z" /><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M9.5 17h5" /></>,
  }
  return (
    <svg className="exec-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {caminhos[nome]}
    </svg>
  )
}

function BolaDecorativa() {
  return (
    <svg className="exec-bola" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M24 4c-2 8 1 13 7 17 5 3 10 4 13 4M9 12c7 2 12 7 15 12M24 44c-1-9 3-14 10-18M4 24c7-1 13 1 20 7M44 23c-7 1-12 5-14 13M15 39c5-8 12-10 20-8" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}

function Anel({ progresso, variante = 'lima' }) {
  const id = `exec-anel-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const raio = 88
  const circunferencia = 2 * Math.PI * raio
  const valor = Math.min(1, Math.max(0, progresso || 0))
  const cores = variante === 'descanso' ? ['#dff4ff', '#6cc8ff'] : ['#eaffb3', '#9ddc16']
  return (
    <svg className={`exec-anel exec-anel--${variante}`} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={cores[0]} />
          <stop offset="100%" stopColor={cores[1]} />
        </linearGradient>
      </defs>
      <circle className="exec-anel-trilha" cx="100" cy="100" r={raio} />
      <circle
        className="exec-anel-valor"
        cx="100"
        cy="100"
        r={raio}
        stroke={`url(#${id})`}
        strokeDasharray={circunferencia}
        strokeDashoffset={circunferencia * (1 - valor)}
        style={{ opacity: valor === 0 ? 0 : 1 }}
      />
    </svg>
  )
}

function Preparo({ treino, tituloId, msRestante, onPular }) {
  const contagem = msRestante > 600 ? Math.ceil((msRestante - 600) / 1000) : 0
  return (
    <section className="exec exec--painel exec--preparo">
      <BolaDecorativa />
      <p className="exec-eyebrow">Prepare-se</p>
      <h2 id={tituloId}>{treino.nome}</h2>
      <div className="exec-anel-caixa exec-anel-caixa--grande">
        <Anel progresso={msRestante / PREPARO_MS} />
        <div className="exec-anel-centro">
          <strong key={contagem} className={`exec-num exec-num--preparo ${contagem ? '' : 'vai'}`}>{contagem || 'Vai!'}</strong>
        </div>
      </div>
      <p className="exec-sub">A primeira série começa em instantes.</p>
      <button type="button" className="exec-link" onClick={onPular}>Pular contagem</button>
    </section>
  )
}

function ResumoFinal({ treino, tituloId, repeticoesPorSerie, metaRepeticoes, segundos, esforco, observacoes, onReiniciar, onFechar }) {
  const totalFeito = repeticoesPorSerie.reduce((soma, valor) => soma + valor, 0)
  const totalPlanejado = repeticoesPorSerie.length * metaRepeticoes
  const aproveitamento = Math.min(100, Math.round((totalFeito / totalPlanejado) * 100))
  const tempoAnimado = useContagem(Math.round(segundos))
  const repsAnimadas = useContagem(totalFeito)
  const aproveitamentoAnimado = useContagem(aproveitamento)
  const titulo = aproveitamento >= 100 ? 'Treino perfeito!' : aproveitamento >= 70 ? 'Mandou bem!' : 'Treino registrado!'
  const rotuloEsforco = ESFORCOS.find((opcao) => opcao.valor === esforco)?.rotulo

  return (
    <section className="exec exec--painel exec--fim">
      <div className="exec-confete" aria-hidden="true">
        {CONFETE.map((p, i) => (
          <span
            key={i}
            className={p.redondo ? 'redondo' : ''}
            style={{ left: `${p.x}%`, background: p.cor, animationDelay: `${p.atraso}s`, animationDuration: `${p.duracao}s`, '--giro': `${p.giro}deg`, '--deriva': `${p.deriva}px` }}
          />
        ))}
      </div>

      <div className="exec-fim-conteudo">
        <div className="exec-medalha"><Icone nome="trofeu" /></div>
        <p className="exec-eyebrow">Treino concluído</p>
        <h2 id={tituloId}>{titulo}</h2>
        <p className="exec-sub">{treino.nome}</p>

        <div className="exec-resumo">
          <div className="exec-stat" style={{ '--i': 0 }}>
            <Icone nome="relogio" />
            <span>Tempo total</span>
            <strong>{formatTime(tempoAnimado)}</strong>
          </div>
          <div className="exec-stat" style={{ '--i': 1 }}>
            <Icone nome="repeticao" />
            <span>Repetições</span>
            <strong>{repsAnimadas}<small>/{totalPlanejado}</small></strong>
          </div>
          <div className="exec-stat exec-stat--destaque" style={{ '--i': 2 }}>
            <Icone nome="alvo" />
            <span>Aproveitamento</span>
            <strong>{aproveitamentoAnimado}%</strong>
          </div>
        </div>

        <div className="exec-barras">
          <p className="exec-bloco-titulo">Desempenho por série</p>
          {repeticoesPorSerie.map((valor, indice) => {
            const pct = Math.min(100, Math.round((valor / metaRepeticoes) * 100))
            return (
              <div className="exec-barra" key={indice} style={{ '--i': indice }}>
                <span className="exec-barra-rotulo">Série {indice + 1}</span>
                <div className="exec-barra-trilha">
                  <div className={`exec-barra-valor ${pct >= 100 ? 'completa' : ''}`} style={{ width: `${Math.max(pct, 2)}%` }} />
                </div>
                <span className="exec-barra-num">{valor}<small>/{metaRepeticoes}</small></span>
              </div>
            )
          })}
        </div>

        {(rotuloEsforco || observacoes.trim()) && (
          <div className="exec-anotacoes">
            {rotuloEsforco && <span className="exec-etiqueta">Esforço {rotuloEsforco.toLowerCase()}</span>}
            {observacoes.trim() && <blockquote>{observacoes.trim()}</blockquote>}
          </div>
        )}

        <div className="exec-fim-acoes">
          <button type="button" className="exec-btn exec-btn--primario" onClick={onReiniciar}>
            Fazer novamente <Icone nome="seta" />
          </button>
          <button type="button" className="exec-btn exec-btn--fantasma" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </section>
  )
}

function ExecucaoTreino({ treino, userId, onConcluir }) {
  const totalSeries = toNumber(treino.series, 1, MAX_SERIES)
  const metaRepeticoes = toNumber(treino.repeticoes, 10, MAX_REPETICOES)
  const intervalo = toNumber(treino.intervalo, 30, MAX_INTERVALO)
  const tituloId = useId()
  const acaoId = useId()
  const esforcoId = useId()
  const caixaRef = useRef(null)
  const contadorFlutuante = useRef(0)

  const [execucao, setExecucao] = useState(() => loadExecucao(treino.id, totalSeries))
  const [agora, setAgora] = useState(() => Date.now())
  const [aberto, setAberto] = useState(false)
  // Enquanto a janela fecha, guarda o estado que deve valer depois da animação.
  const [saida, setSaida] = useState(null)
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(false)
  const [flutuantes, setFlutuantes] = useState([])

  const {
    status, serieAtual, repeticoesPorSerie, iniciadoEm, finalizadoEm,
    preparoAte, descansoAte, descansoDuracao, esforco, observacoes,
  } = execucao
  const emAndamento = status === 'serie' || status === 'descanso'
  const relogioAtivo = emAndamento || status === 'preparando'
  const modalVisivel = aberto && status !== 'idle'
  const fechando = saida !== null

  useEffect(() => {
    const chave = STORAGE_PREFIX + treino.id
    if (status === 'idle') removerChave(chave)
    else if (status !== 'preparando') gravarJSON(chave, execucao)
  }, [execucao, status, treino.id])

  useEffect(() => {
    if (!relogioAtivo) return undefined
    const timer = setInterval(() => {
      const instante = Date.now()
      setAgora(instante)
      setExecucao((atual) => {
        if (atual.status === 'preparando' && atual.preparoAte <= instante) {
          return { ...atual, status: 'serie', preparoAte: null, iniciadoEm: instante }
        }
        if (atual.status === 'descanso' && atual.descansoAte <= instante) {
          return { ...atual, status: 'serie', descansoAte: null }
        }
        return atual
      })
    }, 200)
    return () => clearInterval(timer)
  }, [relogioAtivo])

  useEffect(() => {
    if (!saida) return undefined
    const timer = setTimeout(() => {
      if (saida.proximoEstado) setExecucao(saida.proximoEstado)
      setAberto(false)
      setSaida(null)
      setConfirmandoCancelamento(false)
      setFlutuantes([])
    }, FECHAR_MS)
    return () => clearTimeout(timer)
  }, [saida])

  const fechar = () => {
    if (saida) return
    // Fechar durante a contagem inicial desiste do início e volta ao que estava salvo.
    setSaida({ proximoEstado: status === 'preparando' ? loadExecucao(treino.id, totalSeries) : null })
  }
  const aoApertarEsc = useEffectEvent(fechar)

  useEffect(() => {
    if (!modalVisivel) return undefined
    const { body, documentElement } = document
    const estiloAnterior = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
    const larguraBarra = window.innerWidth - documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (larguraBarra > 0) body.style.paddingRight = `${larguraBarra}px`

    const caixa = caixaRef.current
    const camada = caixa?.parentElement
    const inertes = Array.from(body.children).filter((elemento) => elemento !== camada && !elemento.inert)
    inertes.forEach((elemento) => { elemento.inert = true })
    caixa?.focus({ preventScroll: true })

    const aoApertarTecla = (event) => {
      if (event.key === 'Escape') aoApertarEsc()
    }
    document.addEventListener('keydown', aoApertarTecla)

    return () => {
      document.removeEventListener('keydown', aoApertarTecla)
      inertes.forEach((elemento) => { elemento.inert = false })
      body.style.overflow = estiloAnterior.overflow
      body.style.paddingRight = estiloAnterior.paddingRight
      document.getElementById(acaoId)?.focus({ preventScroll: true })
    }
  }, [modalVisivel, acaoId])

  const atualizar = (mudancas) => setExecucao((atual) => ({ ...atual, ...mudancas }))

  const iniciar = () => {
    const instante = Date.now()
    setAgora(instante)
    setSaida(null)
    setConfirmandoCancelamento(false)
    setFlutuantes([])
    setExecucao({ ...createExecucao(totalSeries), status: 'preparando', preparoAte: instante + PREPARO_MS })
    setAberto(true)
  }

  const abrir = () => {
    setAgora(Date.now())
    setSaida(null)
    setAberto(true)
  }

  const pularPreparo = () => {
    const instante = Date.now()
    setAgora(instante)
    setExecucao((atual) =>
      atual.status === 'preparando' ? { ...atual, status: 'serie', preparoAte: null, iniciadoEm: instante } : atual
    )
  }

  const alterarRepeticoes = (quantidade) => {
    if (quantidade === 0) return
    setExecucao((atual) => {
      const repeticoes = [...atual.repeticoesPorSerie]
      repeticoes[atual.serieAtual] = Math.min(MAX_REPETICOES, Math.max(0, repeticoes[atual.serieAtual] + quantidade))
      return { ...atual, repeticoesPorSerie: repeticoes }
    })
    contadorFlutuante.current += 1
    const id = contadorFlutuante.current
    const texto = quantidade > 0 ? `+${quantidade}` : `−${Math.abs(quantidade)}`
    setFlutuantes((lista) => [...lista.slice(-5), { id, texto, negativo: quantidade < 0 }])
  }

  const removerFlutuante = (id) => setFlutuantes((lista) => lista.filter((item) => item.id !== id))

  const finalizar = (dadosAtuais) => {
    const instante = Date.now()
    const segundos = Math.round((instante - dadosAtuais.iniciadoEm) / 1000)
    const feito = dadosAtuais.repeticoesPorSerie.reduce((soma, valor) => soma + valor, 0)
    const resumo = {
      treino_id: treino.id,
      user_id: userId,
      nome: treino.nome,
      duracao_minutos: Math.max(1, Math.round(segundos / 60)),
      duracao_segundos: segundos,
      data_execucao: new Date(instante).toISOString(),
      series_concluidas: dadosAtuais.repeticoesPorSerie.filter((valor) => valor > 0).length,
      series_planejadas: totalSeries,
      repeticoes_feitas: feito,
      repeticoes_planejadas: totalSeries * metaRepeticoes,
      repeticoes_por_serie: dadosAtuais.repeticoesPorSerie,
      esforco: dadosAtuais.esforco,
      observacoes: dadosAtuais.observacoes.trim(),
    }
    salvarNoHistoricoLocal(resumo)
    if (onConcluir) onConcluir(resumo)
    setAgora(instante)
    setConfirmandoCancelamento(false)
    setFlutuantes([])
    setExecucao({ ...dadosAtuais, status: 'concluido', finalizadoEm: instante, descansoAte: null })
  }

  const concluirSerie = () => {
    if (serieAtual + 1 >= totalSeries) {
      finalizar(execucao)
      return
    }
    const instante = Date.now()
    setAgora(instante)
    setFlutuantes([])
    atualizar({
      status: 'descanso',
      serieAtual: serieAtual + 1,
      descansoAte: instante + intervalo * 1000,
      descansoDuracao: intervalo * 1000,
    })
  }

  const pularDescanso = () => atualizar({ status: 'serie', descansoAte: null })

  const adicionarDescanso = () => {
    setExecucao((atual) =>
      atual.status === 'descanso'
        ? { ...atual, descansoAte: atual.descansoAte + DESCANSO_EXTRA_MS, descansoDuracao: atual.descansoDuracao + DESCANSO_EXTRA_MS }
        : atual
    )
  }

  const cancelar = () => setSaida({ proximoEstado: createExecucao(totalSeries) })

  const totalFeito = repeticoesPorSerie.reduce((soma, valor) => soma + valor, 0)
  const totalPlanejado = totalSeries * metaRepeticoes
  const progresso = Math.min(100, Math.round((totalFeito / totalPlanejado) * 100))
  const tempoDecorrido = iniciadoEm ? Math.max(0, ((finalizadoEm || agora) - iniciadoEm) / 1000) : 0
  const msPreparo = preparoAte ? Math.max(0, preparoAte - agora) : 0
  const msDescanso = descansoAte ? Math.max(0, descansoAte - agora) : 0
  const segundosDescanso = Math.ceil(msDescanso / 1000)
  const repeticoesSerieAtual = repeticoesPorSerie[serieAtual] || 0
  const metaBatida = repeticoesSerieAtual >= metaRepeticoes
  const emDescanso = status === 'descanso'
  const ultimaSerie = serieAtual + 1 >= totalSeries

  const anuncio =
    status === 'preparando' ? 'Prepare-se, o treino vai começar.'
      : status === 'descanso' ? `Descanso. A seguir, série ${serieAtual + 1} de ${totalSeries}.`
        : status === 'serie' ? `Série ${serieAtual + 1} de ${totalSeries}.`
          : status === 'concluido' ? 'Treino concluído.'
            : ''

  const cartao = (
    <section className="exec exec--cartao" aria-label="Execução do treino">
      <BolaDecorativa />
      <div className="exec-cartao-texto">
        {emAndamento ? (
          <>
            <p className="exec-eyebrow"><span className="exec-ao-vivo" />Treino em andamento</p>
            <h2>Série {serieAtual + 1} de {totalSeries}</h2>
            <p className="exec-sub">{totalFeito} de {totalPlanejado} repetições · {formatTime(tempoDecorrido)} de treino</p>
          </>
        ) : status === 'concluido' ? (
          <>
            <p className="exec-eyebrow"><Icone nome="check" />Última execução</p>
            <h2>{totalFeito} de {totalPlanejado} repetições</h2>
            <p className="exec-sub">Concluído em {formatTime(tempoDecorrido)}. Que tal mais uma rodada?</p>
          </>
        ) : (
          <>
            <p className="exec-eyebrow">Modo treino</p>
            <h2>Pronto para treinar?</h2>
            <p className="exec-sub">Registre cada repetição em tempo real e acompanhe sua evolução série a série.</p>
          </>
        )}
        <ul className="exec-plano">
          <li><strong>{totalSeries}</strong> {totalSeries === 1 ? 'série' : 'séries'}</li>
          <li><strong>{metaRepeticoes}</strong> repetições</li>
          <li><strong>{intervalo}s</strong> de descanso</li>
        </ul>
      </div>
      <div className="exec-cartao-acoes">
        <button id={acaoId} type="button" className="exec-btn-iniciar" onClick={emAndamento ? abrir : iniciar}>
          <span className="exec-btn-iniciar-icone"><Icone nome="play" /></span>
          {emAndamento ? 'Continuar treino' : status === 'concluido' ? 'Fazer novamente' : 'Começar execução'}
        </button>
        {status === 'concluido' && (
          <button type="button" className="exec-link" onClick={abrir}>Ver resumo</button>
        )}
      </div>
    </section>
  )

  const painelAtivo = (
    <section className={`exec exec--painel exec--ativa ${emDescanso ? 'exec--descanso' : ''}`}>
      <BolaDecorativa />
      <header className="exec-topo">
        <div className="exec-topo-texto">
          <p className="exec-eyebrow">
            <span className="exec-ao-vivo" />
            {emDescanso ? 'Descanso' : 'Em execução'}
            <span className="exec-eyebrow-nome">{treino.nome}</span>
          </p>
          <h2 id={tituloId} key={serieAtual} className="exec-titulo-serie">
            Série {serieAtual + 1} <span>de {totalSeries}</span>
          </h2>
        </div>
        <div className="exec-cronometro" aria-label="Tempo de treino">
          <Icone nome="relogio" />
          <span>{formatTime(tempoDecorrido)}</span>
        </div>
      </header>

      <div className="exec-progresso" role="progressbar" aria-label="Progresso do treino" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${progresso}%` }} />
      </div>
      <p className="exec-progresso-texto">
        <span><strong>{totalFeito}</strong> de {totalPlanejado} repetições</span>
        <span>{progresso}%</span>
      </p>

      <div className="exec-corpo">
        {emDescanso ? (
          <div className="exec-palco exec-palco--descanso" key="descanso">
            <p className="exec-palco-rotulo">Hora de recuperar</p>
            <div className="exec-anel-caixa">
              <span className="exec-respiro" />
              <Anel progresso={descansoDuracao ? msDescanso / descansoDuracao : 0} variante="descanso" />
              <div className="exec-anel-centro">
                <strong className={`exec-num exec-num--tempo ${segundosDescanso <= 3 ? 'urgente' : ''}`}>{formatTime(segundosDescanso)}</strong>
                <span>respire fundo</span>
              </div>
            </div>
            <p className="exec-proxima">A seguir: <strong>Série {serieAtual + 1} de {totalSeries}</strong></p>
            <div className="exec-palco-acoes">
              <button type="button" className="exec-btn exec-btn--fantasma" onClick={adicionarDescanso}>+15s</button>
              <button type="button" className="exec-btn exec-btn--primario" onClick={pularDescanso}>
                Pular descanso <Icone nome="seta" />
              </button>
            </div>
          </div>
        ) : (
          <div className="exec-palco" key={`serie-${serieAtual}`}>
            <p className="exec-palco-rotulo">Repetições nesta série</p>
            <div className="exec-contador">
              <button
                type="button"
                className="exec-redondo"
                onClick={() => alterarRepeticoes(-1)}
                aria-label="Diminuir uma repetição"
                disabled={repeticoesSerieAtual === 0}
              >
                <Icone nome="menos" />
              </button>
              <div className={`exec-anel-caixa ${metaBatida ? 'meta' : ''}`}>
                <Anel progresso={repeticoesSerieAtual / metaRepeticoes} />
                <div className="exec-anel-centro">
                  <strong key={repeticoesSerieAtual} className="exec-num">{repeticoesSerieAtual}</strong>
                  <span>de {metaRepeticoes} reps</span>
                </div>
                <div className="exec-flutuantes" aria-hidden="true">
                  {flutuantes.map((item) => (
                    <span
                      key={item.id}
                      className={item.negativo ? 'negativo' : ''}
                      style={{ '--dx': `${((item.id % 5) - 2) * 16}px` }}
                      onAnimationEnd={() => removerFlutuante(item.id)}
                    >
                      {item.texto}
                    </span>
                  ))}
                </div>
                {metaBatida && <span className="exec-selo"><Icone nome="check" />Meta batida</span>}
              </div>
              <button
                type="button"
                className="exec-redondo exec-redondo--mais"
                onClick={() => alterarRepeticoes(1)}
                aria-label="Adicionar uma repetição"
              >
                <Icone nome="mais" />
              </button>
            </div>
            <div className="exec-atalhos">
              <button type="button" onClick={() => alterarRepeticoes(5)}>+5</button>
              <button type="button" onClick={() => alterarRepeticoes(10)}>+10</button>
              <button type="button" onClick={() => alterarRepeticoes(metaRepeticoes - repeticoesSerieAtual)} disabled={metaBatida}>
                Completar meta
              </button>
            </div>
            <button
              type="button"
              className="exec-btn exec-btn--primario exec-btn--largo"
              onClick={concluirSerie}
              disabled={repeticoesSerieAtual === 0}
            >
              {ultimaSerie ? 'Finalizar treino' : 'Concluir série'}
              <Icone nome={ultimaSerie ? 'check' : 'seta'} />
            </button>
          </div>
        )}

        <aside className="exec-lateral">
          <div className="exec-bloco">
            <p className="exec-bloco-titulo">Séries</p>
            <ol className="exec-series">
              {repeticoesPorSerie.map((valor, indice) => {
                const estado = indice === serieAtual ? 'atual' : indice < serieAtual ? 'feita' : 'pendente'
                return (
                  <li key={indice} className={estado} style={{ '--i': indice }}>
                    <span className="exec-serie-marca">
                      {estado === 'feita' ? <Icone nome="check" /> : indice + 1}
                    </span>
                    <span className="exec-serie-nome">Série {indice + 1}</span>
                    <span className="exec-serie-barra">
                      <span style={{ width: `${Math.min(100, (valor / metaRepeticoes) * 100)}%` }} />
                    </span>
                    <strong>{valor}<small>/{metaRepeticoes}</small></strong>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="exec-bloco">
            <p className="exec-bloco-titulo" id={esforcoId}>Esforço percebido</p>
            <div className="exec-esforco" role="group" aria-labelledby={esforcoId}>
              {ESFORCOS.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  className={esforco === opcao.valor ? 'ativo' : ''}
                  aria-pressed={esforco === opcao.valor}
                  onClick={() => atualizar({ esforco: esforco === opcao.valor ? null : opcao.valor })}
                >
                  {opcao.rotulo}
                </button>
              ))}
            </div>
          </div>

          <label className="exec-bloco exec-observacoes">
            <span className="exec-bloco-titulo">Observações</span>
            <textarea
              value={observacoes}
              onChange={(event) => atualizar({ observacoes: event.target.value })}
              placeholder="Ex.: senti o ombro na 3ª série, melhorar a postura..."
              rows={2}
              maxLength={MAX_OBSERVACOES}
            />
          </label>
        </aside>
      </div>

      <footer className="exec-rodape">
        {confirmandoCancelamento ? (
          <div className="exec-confirmar" role="alert">
            <span>Cancelar e perder o progresso deste treino?</span>
            <div>
              <button type="button" className="exec-link exec-link--perigo" onClick={cancelar}>Sim, cancelar</button>
              <button type="button" className="exec-link exec-link--forte" onClick={() => setConfirmandoCancelamento(false)}>Continuar treinando</button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" className="exec-link" onClick={() => setConfirmandoCancelamento(true)}>Cancelar execução</button>
            <button type="button" className="exec-link" onClick={() => finalizar(execucao)} disabled={totalFeito === 0}>Encerrar agora</button>
          </>
        )}
      </footer>
    </section>
  )

  return (
    <>
      {cartao}
      {modalVisivel && createPortal(
        <div
          className={`exec-modal ${fechando ? 'exec-modal--fechando' : ''}`}
          onMouseDown={(event) => { if (event.target === event.currentTarget) fechar() }}
        >
          <div ref={caixaRef} className="exec-modal-caixa" role="dialog" aria-modal="true" aria-labelledby={tituloId} tabIndex={-1}>
            <button
              type="button"
              className="exec-modal-fechar"
              onClick={fechar}
              aria-label={emAndamento ? 'Minimizar treino' : 'Fechar'}
              title={emAndamento ? 'Minimizar (o treino continua salvo)' : 'Fechar'}
            >
              <Icone nome="fechar" />
            </button>
            <div className="exec-modal-rolagem">
              {status === 'preparando' && (
                <Preparo treino={treino} tituloId={tituloId} msRestante={msPreparo} onPular={pularPreparo} />
              )}
              {emAndamento && painelAtivo}
              {status === 'concluido' && (
                <ResumoFinal
                  treino={treino}
                  tituloId={tituloId}
                  repeticoesPorSerie={repeticoesPorSerie}
                  metaRepeticoes={metaRepeticoes}
                  segundos={tempoDecorrido}
                  esforco={esforco}
                  observacoes={observacoes}
                  onReiniciar={iniciar}
                  onFechar={fechar}
                />
              )}
            </div>
            <p className="exec-sr" aria-live="polite">{anuncio}</p>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

export default ExecucaoTreino
