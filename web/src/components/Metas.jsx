import { useEffect, useState } from 'react'
import { cadastrarMeta, editarMeta, excluirMeta, listarMetas } from '../services/meta'
import './Metas.css'

const FORM_VAZIO = { nome: '', quantidade: 3 }

// Lista, cadastro, edição e exclusão das metas do usuário.
// Sempre que a lista muda, avisa o App pelo onMudar (para atualizar a "Meta semanal").
function Metas({ onMudar }) {
  const [metas, setMetas] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [form, setForm] = useState(FORM_VAZIO)
  const [editandoId, setEditandoId] = useState(null)

  const atualizarLista = (lista) => {
    setMetas(lista)
    onMudar(lista)
  }

  useEffect(() => {
    listarMetas()
      .then((response) => {
        const lista = response.data.data || []
        setMetas(lista)
        onMudar(lista)
      })
      .catch(() => setErro('Não foi possível carregar as metas.'))
      .finally(() => setLoading(false))
  }, [onMudar])

  const handleSalvar = async (event) => {
    event.preventDefault()
    const dados = { nome: form.nome.trim(), quantidade: Number(form.quantidade) }

    try {
      if (editandoId) {
        const response = await editarMeta(editandoId, dados)
        atualizarLista(metas.map((meta) => (meta.id === editandoId ? response.data.data : meta)))
      } else {
        const response = await cadastrarMeta(dados)
        atualizarLista([...metas, response.data.data])
      }
      setForm(FORM_VAZIO)
      setEditandoId(null)
      setErro('')
    } catch {
      setErro('Não foi possível salvar a meta. Confira o nome e a quantidade (de 1 a 7).')
    }
  }

  const handleEditar = (meta) => {
    setEditandoId(meta.id)
    setForm({ nome: meta.nome, quantidade: meta.quantidade })
  }

  const handleCancelar = () => {
    setEditandoId(null)
    setForm(FORM_VAZIO)
  }

  const handleExcluir = async (meta) => {
    if (!confirm(`Excluir a meta "${meta.nome}"?`)) return

    try {
      await excluirMeta(meta.id)
      atualizarLista(metas.filter((item) => item.id !== meta.id))
      if (editandoId === meta.id) handleCancelar()
    } catch {
      setErro('Não foi possível excluir a meta.')
    }
  }

  return (
    <section className="metas-section" aria-labelledby="metas-titulo">
      <div className="section-heading">
        <h2 id="metas-titulo">Minhas metas</h2>
        {metas.length > 0 && <span>A primeira meta vale para o progresso da semana</span>}
      </div>

      {erro && <div className="list-message list-message--warning" role="status">{erro}</div>}

      <form className="metas-form" onSubmit={handleSalvar}>
        <input
          type="text"
          placeholder="Ex.: Treinar 4 vezes na semana"
          value={form.nome}
          onChange={(event) => setForm({ ...form, nome: event.target.value })}
          maxLength={100}
          required
          aria-label="Nome da meta"
        />
        <label>
          Treinos por semana
          <input
            type="number"
            min="1"
            max="7"
            value={form.quantidade}
            onChange={(event) => setForm({ ...form, quantidade: event.target.value })}
            required
          />
        </label>
        <button type="submit" className="metas-salvar">{editandoId ? 'Salvar' : 'Adicionar'}</button>
        {editandoId && <button type="button" className="metas-botao" onClick={handleCancelar}>Cancelar</button>}
      </form>

      {loading ? (
        <div className="list-message" role="status">Carregando metas...</div>
      ) : metas.length === 0 ? (
        <div className="list-message" role="status">Você ainda não tem metas. Sem meta, o padrão é 5 treinos por semana.</div>
      ) : (
        <ul className="metas-list">
          {metas.map((meta) => (
            <li className="metas-item" key={meta.id}>
              <div>
                <h3>{meta.nome}</h3>
                <p>{meta.quantidade} {meta.quantidade === 1 ? 'treino' : 'treinos'} por semana</p>
              </div>
              <button type="button" className="metas-botao" onClick={() => handleEditar(meta)}>Editar</button>
              <button type="button" className="metas-botao metas-botao--excluir" onClick={() => handleExcluir(meta)}>Excluir</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Metas
