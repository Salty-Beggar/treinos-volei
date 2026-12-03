
import { api } from './api.js';

// Histórico do usuário logado, do mais recente para o mais antigo.
export async function listarHistorico() {
    return await api.get('/historico');
}

// Registra no histórico do usuário logado um treino concluído.
// Recebe o resumo que o ExecucaoTreino monta ao finalizar e envia só o que a
// tabela historico_treino guarda. O usuário vem da sessão do login no back-end.
export async function registrarHistorico(resumo) {
    return await api.post('/historico', {
        nome: resumo.nome,
        duracao_minutos: resumo.duracao_minutos,
        data_execucao: resumo.data_execucao,
    });
}
