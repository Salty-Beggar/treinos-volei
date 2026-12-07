import { useEffect, useState } from 'react'
import axios from 'axios'
import './App.css'
import { login, register } from './services/login'
import EditarTreino, { BotaoEditarTreino } from './components/EditarTreino'
import { editarTreino } from './services/treino'
import ExecucaoTreino from './components/ExecucaoTreino'
import { cadastrarTreino, listarTreinos } from './services/treino'
import { registrarHistorico } from './services/historico'
import HistoricoTreinos from './components/HistoricoTreinos'
import Metas from './components/Metas'
import BotaoTema from './components/BotaoTema'
import { META_SEMANAL, contarTreinosDaSemana, useHistorico } from './hooks/useHistorico'

function BallMark({ small = false }) {
  return (
    <span className={small ? 'brand-mark brand-mark--small' : 'brand-mark'} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3" />
        <path d="M24 4c-2 8 1 13 7 17 5 3 10 4 13 4M9 12c7 2 12 7 15 12M24 44c-1-9 3-14 10-18M4 24c7-1 13 1 20 7M44 23c-7 1-12 5-14 13M15 39c5-8 12-10 20-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function Icon({ name }) {
  const paths = {
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    repeat: <><path d="M17 2l3 3-3 3" /><path d="M20 5H9a6 6 0 00-6 6v1M7 22l-3-3 3-3" /><path d="M4 19h11a6 6 0 006-6v-1" /></>,
    series: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
    timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6M12 2v3" /></>,
  }
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function createDemoTreinos(userId) {
  return [
    { id: `demo-${userId}-1`, user_id: userId, nome: 'Manchete na parede', tempo: 15, series: 3, intervalo: 45, repeticoes: 20, categoria: 'Fundamentos' },
    { id: `demo-${userId}-2`, user_id: userId, nome: 'Toque e controle de bola', tempo: 18, series: 4, intervalo: 40, repeticoes: 15, categoria: 'Levantamento' },
    { id: `demo-${userId}-3`, user_id: userId, nome: 'Saque flutuante por zonas', tempo: 25, series: 4, intervalo: 60, repeticoes: 10, categoria: 'Saque' },
    { id: `demo-${userId}-4`, user_id: userId, nome: 'Aproximação e ataque', tempo: 22, series: 3, intervalo: 50, repeticoes: 12, categoria: 'Ataque' },
    { id: `demo-${userId}-5`, user_id: userId, nome: 'Deslocamento para bloqueio', tempo: 20, series: 4, intervalo: 45, repeticoes: 8, categoria: 'Bloqueio' },
    { id: `demo-${userId}-6`, user_id: userId, nome: 'Defesa em mergulho', tempo: 16, series: 3, intervalo: 60, repeticoes: 10, categoria: 'Defesa' },
  ]
}

function getDemoTreinos(userId) {
  const storageKey = `@TreinoVolei:treinos_demo:${userId}`
  const storedTreinos = localStorage.getItem(storageKey)
  if (storedTreinos) return JSON.parse(storedTreinos)

  const demoTreinos = createDemoTreinos(userId)
  localStorage.setItem(storageKey, JSON.stringify(demoTreinos))
  return demoTreinos
}

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

// Treinos da API têm id numérico; os de demonstração ficam só neste navegador.
function treinoVemDaApi(treino) {
  return /^\d+$/.test(String(treino?.id ?? ''))
}

function App() {
  const [isLogin, setIsLogin] = useState(true)
  const [userType, setUserType] = useState('player')
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(localStorage.getItem('@TreinoVolei:token'))
  )
  const [currentUser, setCurrentUser] = useState(() =>
    JSON.parse(localStorage.getItem('@TreinoVolei:user')) || { id: null, name: 'Atleta', type: 'player' }
  )
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [treinos, setTreinos] = useState([])
  const [selectedTreino, setSelectedTreino] = useState(null)
  const [treinoEmEdicao, setTreinoEmEdicao] = useState(null)
  const [treinoRecemEditado, setTreinoRecemEditado] = useState(null)
  const [treinosLoading, setTreinosLoading] = useState(true)
  const [treinosError, setTreinosError] = useState('')
  const [treinosNotice, setTreinosNotice] = useState('')
  const [isAddTreinoOpen, setIsAddTreinoOpen] = useState(false)
  const [busca, setBusca] = useState('')
  const [registroHistorico, setRegistroHistorico] = useState(null)
  const historicoState = useHistorico(isAuthenticated, currentUser.id)
  const [metas, setMetas] = useState([])
  const [newTreino, setNewTreino] = useState({
    nome: '', categoria: 'Fundamentos', tempo: 20, series: 3, repeticoes: 10, intervalo: 60, descricao: '', video: ''
  })

  useEffect(() => {
    let isActive = true
    if (!isAuthenticated) {
      return () => {
        isActive = false
      }
    }

    const loadTreinos = async () => {
      if (!currentUser.id) {
        setTreinos(getDemoTreinos('demo'))
        setTreinosNotice('Exibindo treinos fictícios de demonstração, salvos apenas neste navegador.')
        setTreinosLoading(false)
        return
      }

      try {
        const response = await listarTreinos();
        const apiTreinos = Array.isArray(response.data)
          ? response.data
          : response.data?.data || []

        if (isActive) {
          const visibleTreinos = apiTreinos
          setTreinos(visibleTreinos);
          setTreinosNotice('')
          // if (visibleTreinos.length > 0) {
          //   setTreinos(visibleTreinos)
          //   setTreinosNotice('')
          // } else {
          //   setTreinos(getDemoTreinos(currentUser.id))
          //   setTreinosNotice('Exibindo treinos fictícios de demonstração, salvos apenas neste navegador.')
          // }
          setTreinosError('')
        }
      } catch {
        if (isActive) {
          setTreinos(getDemoTreinos(currentUser.id))
          setTreinosError('Não foi possível conectar à API. Exibindo os treinos locais.')
          setTreinosNotice('')
        }
      } finally {
        if (isActive) setTreinosLoading(false)
      }
    }

    loadTreinos()
    return () => {
      isActive = false
    }
  }, [isAuthenticated, currentUser.id])

  const toggleMode = (isLoginMode) => {
    setIsLogin(isLoginMode)
    setName('')
    setEmail('')
    setPassword('')
  }

  const handleLoginSubmit = async (event) => {
    event.preventDefault()
    await login({
      email,
      password,
    }).then((response) => {
      let currUser = response.data.data;
      currUser = {
        ...currUser,
        name: currUser.nome,
      };
      setCurrentUser(currUser);
      setTreinos(getDemoTreinos(currUser.id));
      setIsAuthenticated(true);
    }).catch((reason) => {
      alert('E-mail ou senha incorretos!!!')
    });
    // const usersDB = JSON.parse(localStorage.getItem('@TreinoVolei:users_db')) || []
    // const validUser = usersDB.find((user) =>
    //   user.email.trim().toLowerCase() === email.trim().toLowerCase() && user.password === password
    // )
    // if (validUser) {
    //   localStorage.setItem('@TreinoVolei:token', `mock-token-${validUser.id}-${Date.now()}`)
    //   localStorage.setItem('@TreinoVolei:user', JSON.stringify(validUser))
    //   setCurrentUser(validUser)
    //   setTreinos(getDemoTreinos(validUser.id))
    //   setIsAuthenticated(true)
    // } else {
    //   alert('E-mail ou senha incorretos!')
    // }
  }

  const handleRegister = async (event) => {
    event.preventDefault()
    await register({
      name,
      email,
      password,
    }).then((response) => {
      const newUser = response.data.data;
      toggleMode(true)
    });
    // const usersDB = JSON.parse(localStorage.getItem('@TreinoVolei:users_db')) || []
    // if (usersDB.some((user) => user.email.trim().toLowerCase() === email.trim().toLowerCase())) {
    //   alert('Este e-mail já está cadastrado!')
    //   return
    // }
    // const newUser = { id: Date.now(), name, email: email.trim(), password, type: userType }
    // usersDB.push(newUser)
    // localStorage.setItem('@TreinoVolei:users_db', JSON.stringify(usersDB))
    // localStorage.setItem('@TreinoVolei:token', `mock-token-${newUser.id}-${Date.now()}`)
    // localStorage.setItem('@TreinoVolei:user', JSON.stringify(newUser))
  }

  const handleLogout = () => {
    localStorage.removeItem('@TreinoVolei:token')
    localStorage.removeItem('@TreinoVolei:user')
    setSelectedTreino(null)
    setCurrentUser({ id: null, name: 'Atleta', type: 'player' })
    setIsAuthenticated(false)
    setName('')
    setEmail('')
    setPassword('')
  }

  const getCreatorName = (userId) => {
    const usersDB = JSON.parse(localStorage.getItem('@TreinoVolei:users_db')) || []
    return usersDB.find((user) => user.id === userId)?.name || 'Central de Treinos'
  }

  const handleEditTreino = async (dados) => {
    const original = treinoEmEdicao
    if (treinoVemDaApi(original)) await editarTreino(original.id, dados)

    const treinoEditado = { ...original, ...dados }
    const nextTreinos = treinos.map((treino) => (treino.id === original.id ? treinoEditado : treino))
    setTreinos(nextTreinos)
    if (selectedTreino?.id === original.id) setSelectedTreino(treinoEditado)
    try {
      localStorage.setItem(`@TreinoVolei:treinos_demo:${currentUser?.id || 'demo'}`, JSON.stringify(nextTreinos))
    } catch {
      // Sem espaço no navegador: a edição vale até a página ser recarregada.
    }

    setTreinoRecemEditado(original.id)
    setTimeout(() => setTreinoRecemEditado((atual) => (atual === original.id ? null : atual)), 3200)
  }

const handleAddTreino = async (event) => {
  event.preventDefault();

  const userId = currentUser?.id || 'demo';

  // const treinoAdicionado = {
  //   id: `local-${Date.now()}`,
  //   user_id: userId,
  //   nome: newTreino.nome.trim(),
  //   categoria: newTreino.categoria,
  //   tempo: Number(newTreino.tempo),
  //   series: Number(newTreino.series),
  //   repeticoes: Number(newTreino.repeticoes),
  //   intervalo: Number(newTreino.intervalo),
  //   descricao: newTreino.descricao.trim(),
  //   video: newTreino.video.trim(),
  // };

  await cadastrarTreino({
    // id: `local-${Date.now()}`,
    user_id: userId,
    nome: newTreino.nome.trim(),
    categoria: newTreino.categoria,
    tempo: Number(newTreino.tempo),
    series: Number(newTreino.series),
    repeticoes: Number(newTreino.repeticoes),
    intervalo: Number(newTreino.intervalo),
    descricao: newTreino.descricao.trim(),
    video: newTreino.video.trim(),
  }).then((response) => {
    const treinoAdicionado = response.data.data;

    setTreinos((prevTreinos) => {
      const nextTreinos = [treinoAdicionado, ...prevTreinos];
      const storageKey = `@TreinoVolei:treinos_demo:${userId}`;
      localStorage.setItem(storageKey, JSON.stringify(nextTreinos));
      return nextTreinos;
    });

    setTreinosError('');
    setIsAddTreinoOpen(false);
    setNewTreino({
      nome: '',
      categoria: 'Fundamentos',
      tempo: 20,
      series: 3,
      repeticoes: 10,
      intervalo: 60,
      descricao: '',
      video: '',
    });

    setTreinosNotice('Treino adicionado com sucesso!');
    setTimeout(() => {
      setTreinosNotice('');
    }, 3000);
  }).catch(reason => {
    alert('Algo deu errado no cadastro do treino!');
  });
};

  // Chamado pelo ExecucaoTreino quando o usuário finaliza um treino.
  // O componente já guarda o resumo no navegador; aqui ele vai para o histórico no servidor.
  const handleTreinoConcluido = async (resumo) => {
    try {
      await registrarHistorico(resumo)
      setRegistroHistorico({ treinoId: resumo.treino_id, tipo: 'info', texto: 'Treino registrado no seu histórico!' })
    } catch {
      setRegistroHistorico({
        treinoId: resumo.treino_id,
        tipo: 'warning',
        texto: 'Não foi possível salvar o treino no servidor. Ele ficou guardado apenas neste navegador.',
      })
    }
    historicoState.recarregar()
  }

  const buscaNormalizada = normalizeSearchText(busca)
  const treinosFiltrados = treinos.filter((treino) => {
    if (!buscaNormalizada) return true

    return [
      treino.nome,
      treino.categoria,
      treino.descricao,
    ].some((campo) => normalizeSearchText(campo).includes(buscaNormalizada))
  })

  if (isAuthenticated) {
    const typeLabel = currentUser.type === 'player' ? 'Atleta' : 'Coach'
    const treinosDaSemana = contarTreinosDaSemana(historicoState.historico)
    // Usa a primeira meta do usuário; sem meta, continua o padrão de 5 treinos.
    const metaSemanal = metas[0]?.quantidade || META_SEMANAL
    const progressoSemanal = `${Math.min(treinosDaSemana / metaSemanal, 1) * 100}%`
    return (
      <main className="dashboard-shell">
        <EditarTreino treino={treinoEmEdicao} salvaNaApi={treinoVemDaApi(treinoEmEdicao)} onSalvar={handleEditTreino} onFechar={() => setTreinoEmEdicao(null)} />
        <header className="topbar">
          <a className="brand" href="#" aria-label="Volei Training">
            <BallMark small /><span>VOLEI<span>TRAINING</span></span>
          </a>
          <div className="topbar-actions">
            <div className="profile">
              <span className="profile-avatar">{currentUser.name.charAt(0).toUpperCase()}</span>
              <span className="profile-copy"><strong>{currentUser.name}</strong><small>{typeLabel}</small></span>
            </div>
            <BotaoTema />
            <button type="button" className="logout-button" onClick={handleLogout} aria-label="Sair">
              <span>Sair</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" /></svg>
            </button>
          </div>
        </header>

        <section className="dashboard-content">
          {selectedTreino ? (
            <section className="workout-detail-view" aria-labelledby="workout-detail-title">
              <button type="button" className="workout-back-button" onClick={() => setSelectedTreino(null)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M10 17l-5-5 5-5" /></svg>
                Voltar para os treinos
              </button>
              <article className="workout-detail-card">
                <BotaoEditarTreino variante="detalhe" treino={selectedTreino} usuario={currentUser} onEditar={setTreinoEmEdicao} recemEditado={treinoRecemEditado === selectedTreino.id} />
                <div className="workout-detail-heading">
                  <span className="category">{selectedTreino.categoria || 'Treino'}</span>
                  <h1 id="workout-detail-title">{selectedTreino.nome}</h1>
                  <p>Preparado por {selectedTreino.creator?.nome || getCreatorName(selectedTreino.user_id)}</p>
                  {selectedTreino.descricao && <p className="workout-detail-description">{selectedTreino.descricao}</p>}
                </div>
                <div className="training-stats workout-detail-stats">
                  <div><Icon name="clock" /><span>Duração<strong>{selectedTreino.tempo} min</strong></span></div>
                  <div><Icon name="series" /><span>Séries<strong>{selectedTreino.series}x</strong></span></div>
                  <div><Icon name="repeat" /><span>Repetições<strong>{selectedTreino.repeticoes}</strong></span></div>
                  <div><Icon name="timer" /><span>Intervalo<strong>{selectedTreino.intervalo}s</strong></span></div>
                </div>
                {typeof selectedTreino.video === 'string' && /^https?:\/\//.test(selectedTreino.video) && (
                  <a className="workout-video-link" href={selectedTreino.video} target="_blank" rel="noreferrer">Assistir vídeo do treino</a>
                )}
              </article>
              <ExecucaoTreino key={`${selectedTreino.id}:${selectedTreino.series}`} treino={selectedTreino} userId={currentUser.id} onConcluir={handleTreinoConcluido} />
              {registroHistorico?.treinoId === selectedTreino.id && (
                <div className={`list-message list-message--${registroHistorico.tipo}`} role="status">{registroHistorico.texto}</div>
              )}
            </section>
          ) : (
            <>
              <div className="welcome-row">
                <div><h1>Olá, {currentUser.name.split(' ')[0]}</h1></div>
                <button type="button" className="add-training-button" onClick={() => setIsAddTreinoOpen(true)}>
                  <span>Adicionar treino</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
                <div className="progress-card"><div className="progress-ring" style={{ '--progress': progressoSemanal }}><span>{treinosDaSemana}</span></div><div><strong>Meta semanal</strong><small>{treinosDaSemana} de {metaSemanal} treinos</small></div></div>
              </div>

              <HistoricoTreinos {...historicoState} />

              <Metas onMudar={setMetas} />

              <div className="training-search">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="6" />
                  <path d="M16 16l4 4" />
                </svg>
                <input
                  type="search"
                  placeholder="Buscar por nome, categoria ou descrição..."
                  value={busca}
                  onChange={(event) => setBusca(event.target.value)}
                  aria-label="Buscar treinos"
                />
                {busca && (
                  <button type="button" onClick={() => setBusca('')} aria-label="Limpar busca">
                    Limpar
                  </button>
                )}
              </div>

              <div className="section-heading">
                <h2>Treinos disponíveis</h2>
                <span>
                  {busca.trim()
                    ? `${treinosFiltrados.length} de ${treinos.length} exercícios`
                    : `${treinos.length} exercícios`}
                </span>
              </div>
              {treinosError && <div className="list-message list-message--warning" role="status">{treinosError}</div>}
              {treinosNotice && <div className="list-message list-message--info" role="status">{treinosNotice}</div>}
              {treinosLoading ? (
                <div className="list-message" role="status">Carregando treinos...</div>
              ) : treinos.length === 0 ? (
                <div className="list-message" role="status">Nenhum treino disponível no momento.</div>
              ) : treinosFiltrados.length === 0 ? (
                <div className="list-message" role="status">
                  Nenhum treino encontrado para "{busca.trim()}".
                </div>
              ) : (
                <div className="training-grid">
                  {treinosFiltrados.map((treino, index) => (
                    <article className="training-card" key={treino.id}>
                      <div className="card-top"><span className="card-number">{String(index + 1).padStart(2, '0')}</span><span className="category">{treino.categoria || 'Treino'}</span></div>
                      <h3>{treino.nome}</h3>
                      <p>Criado por {treino.creator?.nome || getCreatorName(treino.user_id)}</p>
                      <div className="training-stats">
                        <div><Icon name="clock" /><span>Duração<strong>{treino.tempo} min</strong></span></div>
                        <div><Icon name="series" /><span>Séries<strong>{treino.series}x</strong></span></div>
                        <div><Icon name="repeat" /><span>Repetições<strong>{treino.repeticoes}</strong></span></div>
                        <div><Icon name="timer" /><span>Intervalo<strong>{treino.intervalo}s</strong></span></div>
                      </div>
                      <button type="button" className="start-button" onClick={() => setSelectedTreino(treino)}><span>Iniciar treino</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg></button>
                      <BotaoEditarTreino treino={treino} usuario={currentUser} onEditar={setTreinoEmEdicao} recemEditado={treinoRecemEditado === treino.id} />
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {isAddTreinoOpen && (
          <div className="training-modal-backdrop" role="presentation" onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsAddTreinoOpen(false)
          }}>
            <section className="training-modal" role="dialog" aria-modal="true" aria-labelledby="add-training-title">
              <div className="training-modal-header">
                <div><p>Novo treino</p><h2 id="add-training-title">Adicionar treino</h2></div>
                <button type="button" className="modal-close-button" onClick={() => setIsAddTreinoOpen(false)} aria-label="Fechar">
                  <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2"><path d="M2 2l12 12M14 2L2 14" /></svg>
                </button>
              </div>
              <form className="training-form" onSubmit={handleAddTreino}>
                <label className="training-form-wide"><span>Nome do treino</span><input value={newTreino.nome} onChange={(event) => setNewTreino({ ...newTreino, nome: event.target.value })} placeholder="Ex.: Aquecimento e saque" required /></label>
                <label className="training-form-wide"><span>Categoria</span><select value={newTreino.categoria} onChange={(event) => setNewTreino({ ...newTreino, categoria: event.target.value })}><option>Fundamentos</option><option>Levantamento</option><option>Saque</option><option>Ataque</option><option>Bloqueio</option><option>Defesa</option></select></label>
                <label><span>Duração (min)</span><input type="number" min="1" value={newTreino.tempo} onChange={(event) => setNewTreino({ ...newTreino, tempo: event.target.value })} required /></label>
                <label><span>Séries</span><input type="number" min="1" value={newTreino.series} onChange={(event) => setNewTreino({ ...newTreino, series: event.target.value })} required /></label>
                <label><span>Repetições</span><input type="number" min="1" value={newTreino.repeticoes} onChange={(event) => setNewTreino({ ...newTreino, repeticoes: event.target.value })} required /></label>
                <label><span>Intervalo (s)</span><input type="number" min="0" value={newTreino.intervalo} onChange={(event) => setNewTreino({ ...newTreino, intervalo: event.target.value })} required /></label>
                <label><span>Vídeo</span><input type="text" value={newTreino.video} onChange={(event) => setNewTreino({ ...newTreino, video: event.target.value })} required rows="3"/></label>
                <label className="training-form-wide"><span>Descrição</span><textarea value={newTreino.descricao} onChange={(event) => setNewTreino({ ...newTreino, descricao: event.target.value })} placeholder="Descreva os objetivos ou orientações do treino" rows="3" /></label>
                <div className="training-form-actions training-form-wide"><button type="button" className="modal-cancel-button" onClick={() => setIsAddTreinoOpen(false)}>Cancelar</button><button type="submit" className="modal-save-button">Adicionar treino</button></div>
              </form>
            </section>
          </div>
        )}
      </main>
    )
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand-panel">
        <div className="brand-panel-grid" />
        <a className="brand brand--light" href="#" aria-label="Volei Training"><BallMark /><span>VOLEI<span>TRAINING</span></span></a>
        <div className="brand-copy"><h1>Treinos de vôlei</h1><span>Cadastre seus treinos, faça série por série com o tempo de descanso e veja o histórico da semana.</span></div>
        <div className="court-lines" aria-hidden="true"><span className="court-line court-line--one" /><span className="court-line court-line--two" /><span className="court-net" /></div>
      </section>
      <section className="auth-form-panel">
        <BotaoTema />
        <div className="mobile-brand"><BallMark small /><span>VOLEI<span>TRAINING</span></span></div>
        <div className="auth-card">
          <div className="auth-heading"><h2>{isLogin ? 'Entrar' : 'Criar conta'}</h2></div>
          {isLogin ? (
            <form onSubmit={handleLoginSubmit} className="auth-form">
              <label><span>E-mail</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" autoComplete="email" required /></label>
              <label><span>Senha</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Digite sua senha" autoComplete="current-password" required /></label>
              <button type="submit" className="primary-button"><span>Entrar</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg></button>
              <p className="auth-switch">Ainda não tem conta? <button type="button" onClick={() => toggleMode(false)}>Cadastre-se</button></p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="auth-form">
              <div className="role-toggle" aria-label="Tipo de conta"><button type="button" className={userType === 'player' ? 'active' : ''} onClick={() => setUserType('player')}>Sou atleta</button><button type="button" className={userType === 'coach' ? 'active' : ''} onClick={() => setUserType('coach')}>Sou coach</button></div>
              <label><span>Nome completo</span><input type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="Como devemos chamar você?" autoComplete="name" required /></label>
              <label><span>E-mail</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" autoComplete="email" required /></label>
              <label><span>Senha</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo de 6 caracteres" autoComplete="new-password" minLength={6} required /></label>
              <button type="submit" className="primary-button"><span>Criar conta</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg></button>
              <p className="auth-switch">Já tem conta? <button type="button" onClick={() => toggleMode(true)}>Faça login</button></p>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
