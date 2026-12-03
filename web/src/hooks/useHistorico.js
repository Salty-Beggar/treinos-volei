import { useEffect, useState } from 'react'
import { listarHistorico } from '../services/historico'

export const META_SEMANAL = 5

// Mesma chave em que o ExecucaoTreino guarda os treinos concluídos no navegador.
const HISTORICO_LOCAL_KEY = '@TreinoVolei:execucoes_concluidas'

const AVISO_LOCAL = 'Não foi possível carregar o histórico do servidor. Exibindo os treinos concluídos neste navegador.'

function lerHistoricoLocal(userId) {
  try {
    const salvo = JSON.parse(localStorage.getItem(HISTORICO_LOCAL_KEY))
    if (!Array.isArray(salvo)) return []
    return salvo
      .filter((treino) => String(treino.user_id) === String(userId))
      .map((treino, index) => ({
        id: `local-${index}`,
        nome: treino.nome,
        duracao_minutos: treino.duracao_minutos,
        data_execucao: treino.data_execucao,
      }))
  } catch {
    return []
  }
}

// Carrega o histórico do usuário. Se a API falhar, usa o que o navegador guardou.
// recarregar() busca de novo (ex.: depois de registrar um treino concluído).
export function useHistorico(isAuthenticated, userId) {
  const [historico, setHistorico] = useState([])
  const [loading, setLoading] = useState(true)
  const [aviso, setAviso] = useState('')
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let isActive = true
    if (!isAuthenticated) {
      return () => {
        isActive = false
      }
    }

    const carregar = async () => {
      try {
        const response = await listarHistorico()
        const lista = Array.isArray(response.data)
          ? response.data
          : response.data?.data || []

        if (isActive) {
          setHistorico(lista)
          setAviso('')
        }
      } catch {
        if (isActive) {
          setHistorico(lerHistoricoLocal(userId))
          setAviso(AVISO_LOCAL)
        }
      } finally {
        if (isActive) setLoading(false)
      }
    }

    carregar()
    return () => {
      isActive = false
    }
  }, [isAuthenticated, userId, versao])

  const recarregar = () => setVersao((atual) => atual + 1)

  return { historico, loading, aviso, recarregar }
}

// Quantos treinos do histórico foram feitos desde segunda-feira, 00:00.
export function contarTreinosDaSemana(historico, agora = new Date()) {
  const inicio = new Date(agora)
  inicio.setHours(0, 0, 0, 0)
  inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7))
  return historico.filter((treino) => new Date(treino.data_execucao) >= inicio).length
}
