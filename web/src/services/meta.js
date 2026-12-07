
import { api } from './api.js';

// Metas de treino do usuário logado.
export async function listarMetas() {
    return await api.get('/metas');
}

export async function cadastrarMeta(meta) {
    return await api.post('/metas', {
        nome: meta.nome,
        quantidade: meta.quantidade,
    });
}

export async function editarMeta(id, meta) {
    return await api.put(`/metas/${id}`, {
        nome: meta.nome,
        quantidade: meta.quantidade,
    });
}

export async function excluirMeta(id) {
    return await api.delete(`/metas/${id}`);
}
