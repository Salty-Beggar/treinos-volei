import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './EditarTreino.css'

const CATEGORIAS = ['Fundamentos', 'Levantamento', 'Saque', 'Ataque', 'Bloqueio', 'Defesa']
const FECHAR_MS = 220
const SUCESSO_MS = 750
const AVISO_MS = 3200
const NOME_MAX = 255
const DESCRICAO_MAX = 500
// Mesma chave que o ExecucaoTreino usa para guardar uma execução em andamento.
const CHAVE_EXECUCAO = '@TreinoVolei:execucao:'

const NUMERICOS = [
  { campo: 'tempo', rotulo: 'Duração (min)', curto: 'Duração', icone: 'relogio', min: 1, max: 9999, sufixo: ' min' },
  { campo: 'series', rotulo: 'Séries', curto: 'Séries', icone: 'series', min: 1, max: 50, sufixo: 'x' },
  { campo: 'repeticoes', rotulo: 'Repetições', curto: 'Repetições', icone: 'repeticao', min: 1, max: 999, sufixo: '' },
  { campo: 'intervalo', rotulo: 'Intervalo (s)', curto: 'Intervalo', icone: 'cronometro', min: 0, max: 3600, sufixo: 's' },
]

function valoresDoTreino(treino) {
  const texto = (valor) => (valor === null || valor === undefined ? '' : String(valor))
  return {
    nome: texto(treino.nome),
    categoria: texto(treino.categoria),
    tempo: texto(treino.tempo),
    series: texto(treino.series),
    repeticoes: texto(treino.repeticoes),
    intervalo: texto(treino.intervalo),
    video: texto(treino.video),
    descricao: texto(treino.descricao),
  }
}

function numero(texto) {
  const limpo = String(texto).trim()
  return limpo === '' ? NaN : Number(limpo)
}

function ehNumerico(campo) {
  return NUMERICOS.some((item) => item.campo === campo)
}

// Deixa o valor comparável: "03" e "3" são o mesmo número, "Saque " e "Saque" o mesmo texto.
function normalizar(campo, valor) {
  return ehNumerico(campo) ? String(numero(valor)) : String(valor).trim()
}

function validar(valores, exigeVideo) {
  const erros = {}
  if (valores.nome.trim() === '') erros.nome = 'Dê um nome ao treino.'
  for (const { campo, min, max } of NUMERICOS) {
    const valor = numero(valores[campo])
    if (Number.isNaN(valor)) erros[campo] = 'Preencha com um número.'
    else if (!Number.isInteger(valor)) erros[campo] = 'Use um número inteiro.'
    else if (valor < min) erros[campo] = `O mínimo é ${min}.`
    else if (valor > max) erros[campo] = `O máximo é ${max}.`
  }
  if (exigeVideo && valores.video.trim() === '') erros.video = 'Informe o link do vídeo.'
  return erros
}

// Transforma o erro da API em um recado que qualquer pessoa entende.
function traduzirErro(motivo) {
  const status = motivo?.response?.status
  if (status === 403) return 'Você não tem permissão para editar este treino.'
  if (status === 404) return 'Este treino não existe mais no servidor. Recarregue a página para atualizar a lista.'
  if (status === 401 || status === 419) return 'Sua sessão expirou. Saia e entre de novo para salvar.'
  if (status) return 'Não foi possível salvar o treino. Tente de novo; se o erro continuar, saia e entre novamente.'
  if (motivo?.request || motivo?.isAxiosError) {
    return 'Não foi possível conectar ao servidor. Suas alterações continuam aqui: confira a conexão e tente de novo.'
  }
  return 'Não foi possível salvar o treino. Tente de novo.'
}

function temExecucaoEmAndamento(treinoId) {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_EXECUCAO + treinoId))
    return salvo?.status === 'serie' || salvo?.status === 'descanso'
  } catch {
    return false
  }
}

function Icone({ nome }) {
  const caminhos = {
    lapis: <><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></>,
    fechar: <path d="M6 6l12 12M18 6L6 18" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    desfazer: <><path d="M4 9h10a5 5 0 010 10H9" /><path d="M8 5L4 9l4 4" /></>,
    mais: <path d="M12 5v14M5 12h14" />,
    menos: <path d="M5 12h14" />,
    alerta: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
    seta: <path d="M5 12h14M13 6l6 6-6 6" />,
    relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    series: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
    repeticao: <><path d="M17 2l3 3-3 3" /><path d="M20 5H9a6 6 0 00-6 6v1M7 22l-3-3 3-3" /><path d="M4 19h11a6 6 0 006-6v-1" /></>,
    cronometro: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6M12 2v3" /></>,
  }
  return (
    <svg className="editar-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {caminhos[nome]}
    </svg>
  )
}

// Botão que abre a edição. Só aparece para quem é dono do treino.
export function BotaoEditarTreino({ treino, usuario, onEditar, variante = 'cartao', recemEditado = false }) {
  const dono = String(treino.user_id) === String(usuario?.id ?? 'demo')
  if (!dono) return null

  return (
    <button
      type="button"
      className={`editar-atalho editar-atalho--${variante} ${recemEditado ? 'editar-atalho--salvo' : ''}`}
      onClick={() => onEditar(treino)}
      aria-label={`Editar treino ${treino.nome}`}
      title="Editar treino"
    >
      <Icone nome={recemEditado ? 'check' : 'lapis'} />
      {variante === 'detalhe' && <span>Editar treino</span>}
    </button>
  )
}

function AvisoFlutuante({ texto, onFim }) {
  const aoTerminar = useEffectEvent(onFim)

  useEffect(() => {
    const timer = setTimeout(() => aoTerminar(), AVISO_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="editar-aviso" aria-hidden="true">
      <span className="editar-aviso-icone"><Icone nome="check" /></span>
      {texto}
      <span className="editar-aviso-tempo" />
    </div>
  )
}

function CampoNumero({ item, valor, erro, alterado, bloqueado, indice, idErro, onMudar, onPasso, onDesfazer }) {
  const { campo, rotulo, min, max } = item
  const atual = numero(valor)

  return (
    <div className={`editar-campo ${alterado ? 'alterado' : ''} ${erro ? 'invalido' : ''}`} style={{ '--i': indice }}>
      <div className="editar-rotulo">
        <label htmlFor={`${idErro}-campo`}>{rotulo}</label>
        {alterado && (
          <button type="button" className="editar-desfazer" onClick={onDesfazer} disabled={bloqueado} aria-label={`Desfazer alteração em ${rotulo}`} title="Desfazer">
            <Icone nome="desfazer" />
          </button>
        )}
      </div>
      <div className="editar-passos">
        <button type="button" onClick={() => onPasso(-1)} disabled={bloqueado || (Number.isFinite(atual) && atual <= min)} aria-label={`Diminuir ${rotulo}`} tabIndex={-1}>
          <Icone nome="menos" />
        </button>
        <input
          id={`${idErro}-campo`}
          name={campo}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step="1"
          value={valor}
          onChange={(event) => onMudar(event.target.value)}
          disabled={bloqueado}
          aria-invalid={erro ? 'true' : undefined}
          aria-describedby={erro ? idErro : undefined}
        />
        <button type="button" onClick={() => onPasso(1)} disabled={bloqueado || (Number.isFinite(atual) && atual >= max)} aria-label={`Aumentar ${rotulo}`} tabIndex={-1}>
          <Icone nome="mais" />
        </button>
      </div>
      {erro && <p className="editar-erro-campo" id={idErro}>{erro}</p>}
    </div>
  )
}

function JanelaEdicao({ treino, salvaNaApi, onSalvar, onFechar, onConcluido }) {
  const tituloId = useId()
  const baseId = useId()
  const camadaRef = useRef(null)
  const caixaRef = useRef(null)
  const emEnvio = useRef(false)

  const [originais] = useState(() => valoresDoTreino(treino))
  const [valores, setValores] = useState(originais)
  const [execucaoEmAndamento] = useState(() => temExecucaoEmAndamento(treino.id))
  const [mostrarErros, setMostrarErros] = useState(false)
  const [tremor, setTremor] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erroGeral, setErroGeral] = useState('')
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false)
  // Enquanto a janela se fecha, guarda o que fazer no fim da animação.
  const [saida, setSaida] = useState(null)

  // A API só guarda nome, números e vídeo: categoria e descrição ficam fora quando o treino é dela.
  const campos = salvaNaApi
    ? ['nome', 'tempo', 'series', 'repeticoes', 'intervalo', 'video']
    : ['nome', 'categoria', 'tempo', 'series', 'repeticoes', 'intervalo', 'video', 'descricao']
  const erros = validar(valores, salvaNaApi)
  const alterados = campos.filter((campo) => normalizar(campo, valores[campo]) !== normalizar(campo, originais[campo]))
  const temAlteracao = alterados.length > 0
  const bloqueado = salvando || salvo || saida !== null
  const errosVisiveis = mostrarErros ? erros : {}
  const idDe = (campo) => `${baseId}-${campo}`

  const categorias = [...CATEGORIAS]
  if (originais.categoria && !categorias.includes(originais.categoria)) categorias.unshift(originais.categoria)

  const series = numero(valores.series)
  const repeticoes = numero(valores.repeticoes)
  const totalValido = Number.isInteger(series) && Number.isInteger(repeticoes) && series > 0 && repeticoes > 0
  const mudouSeries = alterados.includes('series')

  const mudar = (campo, valor) => {
    setValores((atuais) => ({ ...atuais, [campo]: valor }))
    setErroGeral('')
  }

  const desfazer = (campo) => mudar(campo, originais[campo])

  const passo = (item, delta) => {
    const atual = numero(valores[item.campo])
    const base = Number.isFinite(atual) ? Math.round(atual) + delta : item.min
    mudar(item.campo, String(Math.min(item.max, Math.max(item.min, base))))
  }

  const pedirFechar = () => {
    if (bloqueado) return
    if (temAlteracao && !confirmandoDescarte) {
      setConfirmandoDescarte(true)
      return
    }
    setSaida('fechar')
  }

  const salvar = async (event) => {
    event.preventDefault()
    if (bloqueado || emEnvio.current || !temAlteracao) return

    if (Object.keys(erros).length > 0) {
      setMostrarErros(true)
      setTremor((vezes) => vezes + 1)
      const primeiro = campos.find((campo) => erros[campo])
      document.getElementById(`${idDe(primeiro)}-campo`)?.focus()
      return
    }

    const dados = {
      nome: valores.nome.trim(),
      tempo: numero(valores.tempo),
      series: numero(valores.series),
      repeticoes: numero(valores.repeticoes),
      intervalo: numero(valores.intervalo),
      video: valores.video.trim(),
    }
    if (!salvaNaApi) {
      dados.categoria = valores.categoria
      dados.descricao = valores.descricao.trim()
    }

    emEnvio.current = true
    setSalvando(true)
    setErroGeral('')
    setConfirmandoDescarte(false)
    try {
      await onSalvar(dados)
      setSalvo(true)
    } catch (motivo) {
      setErroGeral(traduzirErro(motivo))
      setTremor((vezes) => vezes + 1)
    } finally {
      emEnvio.current = false
      setSalvando(false)
    }
  }

  const aoFechar = useEffectEvent(onFechar)
  const aoConcluir = useEffectEvent(onConcluido)
  const aoApertarEsc = useEffectEvent(() => {
    if (confirmandoDescarte) setConfirmandoDescarte(false)
    else pedirFechar()
  })

  // Depois de salvar, mostra o "Salvo!" por um instante e então fecha.
  useEffect(() => {
    if (!salvo) return undefined
    const timer = setTimeout(() => setSaida('concluir'), SUCESSO_MS)
    return () => clearTimeout(timer)
  }, [salvo])

  useEffect(() => {
    if (!saida) return undefined
    const timer = setTimeout(() => {
      if (saida === 'concluir') aoConcluir()
      else aoFechar()
    }, FECHAR_MS)
    return () => clearTimeout(timer)
  }, [saida])

  // Trava a página de trás, prende o foco na janela e devolve o foco ao botão que a abriu.
  useEffect(() => {
    const { body, documentElement } = document
    const quemAbriu = document.activeElement
    const estiloAnterior = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
    const larguraBarra = window.innerWidth - documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (larguraBarra > 0) body.style.paddingRight = `${larguraBarra}px`

    const camada = camadaRef.current
    const inertes = Array.from(body.children).filter((elemento) => elemento !== camada && !elemento.inert)
    inertes.forEach((elemento) => { elemento.inert = true })

    // No celular, focar um campo abriria o teclado por cima da janela logo de cara.
    const toque = window.matchMedia('(pointer: coarse)').matches
    const campoNome = camada?.querySelector('input[name="nome"]')
    if (toque || !campoNome) caixaRef.current?.focus({ preventScroll: true })
    else campoNome.focus({ preventScroll: true })

    const aoApertarTecla = (event) => {
      if (event.key === 'Escape') aoApertarEsc()
    }
    document.addEventListener('keydown', aoApertarTecla)

    return () => {
      document.removeEventListener('keydown', aoApertarTecla)
      inertes.forEach((elemento) => { elemento.inert = false })
      body.style.overflow = estiloAnterior.overflow
      body.style.paddingRight = estiloAnterior.paddingRight
      if (quemAbriu instanceof HTMLElement && quemAbriu.isConnected) quemAbriu.focus({ preventScroll: true })
    }
  }, [])

  const rotuloAlteracoes = !temAlteracao
    ? 'Nenhuma alteração ainda'
    : alterados.length === 1 ? '1 alteração' : `${alterados.length} alterações`

  const cabecalhoDoCampo = (campo, rotulo) => (
    <div className="editar-rotulo">
      <label htmlFor={`${idDe(campo)}-campo`}>{rotulo}</label>
      {alterados.includes(campo) && (
        <button type="button" className="editar-desfazer" onClick={() => desfazer(campo)} disabled={bloqueado} aria-label={`Desfazer alteração em ${rotulo}`} title="Desfazer">
          <Icone nome="desfazer" />
        </button>
      )}
    </div>
  )

  const classeDoCampo = (campo, extra = '') =>
    `editar-campo ${extra} ${alterados.includes(campo) ? 'alterado' : ''} ${errosVisiveis[campo] ? 'invalido' : ''}`

  return (
    <div
      ref={camadaRef}
      className={`training-modal-backdrop editar-fundo ${saida ? 'editar-fundo--saindo' : ''}`}
      onMouseDown={(event) => { if (event.target === event.currentTarget) pedirFechar() }}
    >
      <section
        ref={caixaRef}
        className={`training-modal editar-janela ${salvo ? 'editar-janela--salva' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
      >
        <header className="training-modal-header editar-topo">
          <div className="editar-topo-texto">
            <p>Editar treino</p>
            <h2 id={tituloId}>{valores.nome.trim() || originais.nome || 'Treino sem nome'}</h2>
          </div>
          <button type="button" className="modal-close-button editar-fechar" onClick={pedirFechar} disabled={bloqueado} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </header>

        <form className="editar-form" onSubmit={salvar} noValidate>
          <div className="editar-corpo">
            <div className="editar-resumo" aria-hidden="true">
              <p className="editar-resumo-titulo">Como vai ficar</p>
              <div className="editar-resumo-itens">
                {NUMERICOS.map(({ campo, curto, icone, sufixo }) => {
                  const valor = numero(valores[campo])
                  const antes = numero(originais[campo])
                  const mudou = alterados.includes(campo)
                  return (
                    <div key={campo} className={`editar-resumo-item ${mudou ? 'mudou' : ''}`}>
                      <Icone nome={icone} />
                      <span>
                        {curto}
                        <strong key={valores[campo]}>{Number.isFinite(valor) ? `${valor}${sufixo}` : '—'}</strong>
                      </span>
                      {mudou && Number.isFinite(antes) && <small>antes {antes}{sufixo}</small>}
                    </div>
                  )
                })}
              </div>
              <p className="editar-resumo-total">
                {totalValido
                  ? <>{series} {series === 1 ? 'série' : 'séries'} × {repeticoes} {repeticoes === 1 ? 'repetição' : 'repetições'} = <strong key={series * repeticoes}>{series * repeticoes} no total</strong></>
                  : 'Preencha séries e repetições para ver o total.'}
              </p>
            </div>

            <fieldset className="training-form editar-campos" disabled={bloqueado}>
              <legend className="editar-sr">Dados do treino</legend>

              <div className={classeDoCampo('nome', 'training-form-wide')} style={{ '--i': 0 }}>
                {cabecalhoDoCampo('nome', 'Nome do treino')}
                <input
                  id={`${idDe('nome')}-campo`}
                  name="nome"
                  type="text"
                  value={valores.nome}
                  onChange={(event) => mudar('nome', event.target.value)}
                  placeholder="Ex.: Aquecimento e saque"
                  maxLength={NOME_MAX}
                  autoComplete="off"
                  aria-invalid={errosVisiveis.nome ? 'true' : undefined}
                  aria-describedby={errosVisiveis.nome ? idDe('nome') : undefined}
                />
                {errosVisiveis.nome && <p className="editar-erro-campo" id={idDe('nome')}>{errosVisiveis.nome}</p>}
              </div>

              {!salvaNaApi && (
                <div className={classeDoCampo('categoria', 'training-form-wide')} style={{ '--i': 1 }}>
                  {cabecalhoDoCampo('categoria', 'Categoria')}
                  <select id={`${idDe('categoria')}-campo`} name="categoria" value={valores.categoria} onChange={(event) => mudar('categoria', event.target.value)}>
                    {!originais.categoria && <option value="">Sem categoria</option>}
                    {categorias.map((categoria) => <option key={categoria} value={categoria}>{categoria}</option>)}
                  </select>
                </div>
              )}

              {NUMERICOS.map((item, posicao) => (
                <CampoNumero
                  key={item.campo}
                  item={item}
                  valor={valores[item.campo]}
                  erro={errosVisiveis[item.campo]}
                  alterado={alterados.includes(item.campo)}
                  bloqueado={bloqueado}
                  indice={posicao + 2}
                  idErro={idDe(item.campo)}
                  onMudar={(valor) => mudar(item.campo, valor)}
                  onPasso={(delta) => passo(item, delta)}
                  onDesfazer={() => desfazer(item.campo)}
                />
              ))}

              {execucaoEmAndamento && mudouSeries && (
                <p className="editar-nota training-form-wide" role="status">
                  <Icone nome="alerta" />
                  Este treino tem uma execução em andamento. Ao mudar o número de séries, ela recomeça do zero.
                </p>
              )}

              <div className={classeDoCampo('video', 'training-form-wide')} style={{ '--i': 6 }}>
                {cabecalhoDoCampo('video', salvaNaApi ? 'Vídeo' : 'Vídeo (opcional)')}
                <input
                  id={`${idDe('video')}-campo`}
                  name="video"
                  type="text"
                  inputMode="url"
                  value={valores.video}
                  onChange={(event) => mudar('video', event.target.value)}
                  placeholder="https://..."
                  maxLength={NOME_MAX}
                  autoComplete="off"
                  aria-invalid={errosVisiveis.video ? 'true' : undefined}
                  aria-describedby={errosVisiveis.video ? idDe('video') : undefined}
                />
                {errosVisiveis.video && <p className="editar-erro-campo" id={idDe('video')}>{errosVisiveis.video}</p>}
              </div>

              {!salvaNaApi && (
                <div className={classeDoCampo('descricao', 'training-form-wide')} style={{ '--i': 7 }}>
                  {cabecalhoDoCampo('descricao', 'Descrição')}
                  <textarea
                    id={`${idDe('descricao')}-campo`}
                    name="descricao"
                    value={valores.descricao}
                    onChange={(event) => mudar('descricao', event.target.value)}
                    placeholder="Descreva os objetivos ou orientações do treino"
                    rows={3}
                    maxLength={DESCRICAO_MAX}
                  />
                </div>
              )}
            </fieldset>
          </div>

          {erroGeral && (
            <p className="editar-erro-geral" role="alert">
              <Icone nome="alerta" />
              {erroGeral}
            </p>
          )}

          <footer className="editar-rodape">
            {confirmandoDescarte ? (
              <div className="editar-descarte" role="alert">
                <span>Descartar as alterações deste treino?</span>
                <div>
                  <button type="button" className="modal-cancel-button" onClick={() => setConfirmandoDescarte(false)}>Continuar editando</button>
                  <button type="button" className="modal-cancel-button editar-btn-perigo" onClick={() => setSaida('fechar')}>Descartar</button>
                </div>
              </div>
            ) : (
              <>
                <p className={`editar-contagem ${temAlteracao ? 'ativa' : ''}`} aria-live="polite">
                  <span className="editar-contagem-ponto" />
                  {rotuloAlteracoes}
                </p>
                <div className="editar-acoes">
                  <button type="button" className="modal-cancel-button" onClick={pedirFechar} disabled={bloqueado}>Cancelar</button>
                  <button
                    key={tremor}
                    type="submit"
                    className={`modal-save-button editar-btn-salvar ${salvando ? 'salvando' : ''} ${salvo ? 'salvo' : ''} ${tremor ? 'tremer' : ''}`}
                    disabled={!temAlteracao || bloqueado}
                  >
                    {salvando && <span className="editar-girando" aria-hidden="true" />}
                    {salvo && <Icone nome="check" />}
                    <span>{salvando ? 'Salvando...' : salvo ? 'Salvo!' : 'Salvar alterações'}</span>
                  </button>
                </div>
              </>
            )}
          </footer>
        </form>
      </section>
    </div>
  )
}

function EditarTreino({ treino, salvaNaApi = false, onSalvar, onFechar }) {
  const [aviso, setAviso] = useState(null)

  const concluir = () => {
    setAviso((anterior) => ({ id: (anterior?.id ?? 0) + 1, texto: 'Treino atualizado com sucesso!' }))
    onFechar()
  }

  return (
    <>
      {treino && createPortal(
        <JanelaEdicao
          key={treino.id}
          treino={treino}
          salvaNaApi={salvaNaApi}
          onSalvar={onSalvar}
          onFechar={onFechar}
          onConcluido={concluir}
        />,
        document.body
      )}
      {aviso && createPortal(
        <AvisoFlutuante key={aviso.id} texto={aviso.texto} onFim={() => setAviso(null)} />,
        document.body
      )}
      <p className="editar-sr" role="status">{aviso ? aviso.texto : ''}</p>
    </>
  )
}

export default EditarTreino
