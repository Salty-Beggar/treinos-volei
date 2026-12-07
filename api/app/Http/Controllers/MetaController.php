<?php

namespace App\Http\Controllers;

use App\Models\Meta;
use Illuminate\Http\Request;

/**
 * Metas de treino do usuário logado (ex.: "Treinar 5 vezes na semana").
 * A quantidade é o número de treinos por semana.
 */
class MetaController extends Controller
{
    public function index(Request $request)
    {
        $metas = $request->user()->metas()->orderBy('id')->get();

        return $this->response($metas);
    }

    public function store(Request $request)
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'max:100'],
            'quantidade' => ['required', 'integer', 'min:1', 'max:7'],
        ]);

        $meta = $request->user()->metas()->create($dados);

        return $this->response($meta, 'Meta cadastrada!')->setStatusCode(201);
    }

    public function update(Request $request, Meta $meta)
    {
        $this->garantirDono($request, $meta);

        $dados = $request->validate([
            'nome' => ['required', 'string', 'max:100'],
            'quantidade' => ['required', 'integer', 'min:1', 'max:7'],
        ]);

        $meta->update($dados);

        return $this->response($meta, 'Meta atualizada!');
    }

    public function destroy(Request $request, Meta $meta)
    {
        $this->garantirDono($request, $meta);

        $meta->delete();

        return $this->response(mensagem: 'Meta excluída!');
    }

    private function garantirDono(Request $request, Meta $meta): void
    {
        abort_if($meta->user_id !== $request->user()->id, 403, 'Essa meta não é sua.');
    }
}
