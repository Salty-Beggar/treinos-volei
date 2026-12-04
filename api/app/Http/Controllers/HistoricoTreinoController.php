<?php

namespace App\Http\Controllers;

use App\Models\HistoricoTreino;
use Illuminate\Http\Request;

/**
 * Gerenciamento do histórico de treinos do usuário logado.
 *
 * As rotas ficam atrás do middleware auth (sessão criada no /login), então
 * $request->user() é sempre quem está usando o app.
 */
class HistoricoTreinoController extends Controller
{
    /**
     * Histórico do usuário logado, do mais recente para o mais antigo.
     */
    public function index(Request $request)
    {
        $historico = $request->user()->historicoTreinos()
            ->orderByDesc('data_execucao')
            ->orderByDesc('id')
            ->get();

        return $this->response($historico);
    }

    /**
     * Registra um treino concluído. Sem data_execucao, o banco usa a data/hora atual.
     */
    public function store(Request $request)
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'max:100'],
            'duracao_minutos' => ['required', 'integer', 'min:1'],
            'data_execucao' => ['sometimes', 'date'],
        ]);

        // refresh() recarrega o registro para trazer a data preenchida pelo banco.
        $registro = $request->user()->historicoTreinos()->create($dados)->refresh();

        return $this->response($registro, 'Treino registrado no histórico!')
            ->setStatusCode(201);
    }

    public function show(Request $request, HistoricoTreino $historico)
    {
        $this->garantirDono($request, $historico);

        return $this->response($historico);
    }

    /**
     * Edita nome, duração e/ou data. O dono do registro (user_id) não muda.
     */
    public function update(Request $request, HistoricoTreino $historico)
    {
        $this->garantirDono($request, $historico);

        $dados = $request->validate([
            'nome' => ['sometimes', 'string', 'max:100'],
            'duracao_minutos' => ['sometimes', 'integer', 'min:1'],
            'data_execucao' => ['sometimes', 'date'],
        ]);

        $historico->update($dados);

        return $this->response($historico, 'Registro do histórico atualizado!');
    }

    public function destroy(Request $request, HistoricoTreino $historico)
    {
        $this->garantirDono($request, $historico);

        $historico->delete();

        return $this->response(mensagem: 'Registro removido do histórico!');
    }

    private function garantirDono(Request $request, HistoricoTreino $historico): void
    {
        abort_if(
            $historico->user_id !== $request->user()->id,
            403,
            'Você não tem permissão para acessar este registro do histórico.'
        );
    }
}
