<?php

namespace App\Http\Controllers;

use App\Models\GrupoTreino;
use Illuminate\Http\Request;

class GrupoTreinoController extends Controller
{
    public function index(){
        return GrupoTreino::where('user_id', auth()->id())->get();
    }

    public function show(string $id){//mostrar treinos relacionados ao grupo de treino
        $grupo = GrupoTreino::where('user_id', auth()->id())->find($id);
        if (!$grupo) {
            return response()->json(['message' => 'Grupo de treino não encontrado.'], 404);
        }
        $treinos = $grupo->treinos()->get();
        return response()->json(['grupo' => $grupo, 'treinos' => $treinos], 200);
    }
    
    public function store(Request $request){//funcionando
        $dados = $request->validate([ 'nome' => ['required', 'string', 'max:255'],'descricao' => ['nullable', 'string'], ]);
        $grupo = GrupoTreino::create([ ...$dados, 'user_id' => auth()->id(),]);
        return response()->json($grupo, 201);    
    }

    public function update(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);
        $dados = $request->validate([ 'nome' => ['required', 'string', 'max:255'],'descricao' => ['nullable', 'string'], ]);
        $grupo->update($dados);
        return response()->json($grupo, 200);
    }

    public function destroy(string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);
        $grupo->delete();
        return response()->json(null, 204);
    }

    public function addExerciseToGroup(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);
        $dados = $request->validate([ 'treino_id' => ['required', 'integer', 'exists:treinos,id'], ]);
        $grupo->treinos()->attach($dados['treino_id']);
        return response()->json(['message' => 'Exercício adicionado ao grupo com sucesso.'], 200);
    }

    public function removeExerciceFromGroup(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);
        $dados = $request->validate([ 'treino_id' => ['required', 'integer', 'exists:treinos,id'], ]);
        $grupo->treinos()->detach($dados['treino_id']);
        return response()->json(['message' => 'Exercício removido do grupo com sucesso.'], 200);
    }
}
