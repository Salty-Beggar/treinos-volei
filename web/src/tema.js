import cssEscuro from './tema-escuro.css?inline'

// O tema escuro é um CSS que entra por cima do claro. Aqui ele é ligado e
// desligado, e a escolha fica guardada no navegador.
const CHAVE = '@TreinoVolei:tema'

const folha = document.createElement('style')
folha.textContent = cssEscuro

export function lerTema() {
  try {
    return localStorage.getItem(CHAVE) === 'escuro' ? 'escuro' : 'claro'
  } catch {
    return 'claro'
  }
}

export function aplicarTema(tema) {
  // Fica no fim do <head> para valer por cima dos outros estilos.
  if (tema === 'escuro') document.head.append(folha)
  else folha.remove()

  // O index.html pinta o fundo antes de o site carregar; daqui em diante o CSS cuida disso.
  document.documentElement.style.background = ''

  try {
    localStorage.setItem(CHAVE, tema)
  } catch {
    // Sem espaço no navegador: o tema vale até a página ser recarregada.
  }
}
