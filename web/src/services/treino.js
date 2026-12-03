
import { api } from './api.js';

export async function listarTreinos(signal) {
    console.log(signal);
    return await api.get('/treinos');
}

export async function cadastrarTreino(signal) {
    console.log(signal);
    return await api.post('/treinos/create', {
        ...signal
    });
}