<?php

namespace App\Http\Controllers;

use App\Models\GrupoTreino;
use Illuminate\Http\Request;
use App\Models\Treino;

class GrupoTreinoController extends Controller
{
    public function index(){
        return GrupoTreino::where('user_id', auth()->id())->get();
    }

    public function show(string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->find($id);

        if(!$grupo){
            return response()->json(['message' => 'Grupo de treino não encontrado.'], 404);
        }

        $treinos = $grupo->treinos()->get();

        return response()->json(['grupo' => $grupo, 'treinos' => $treinos], 200);
    }
    
    public function store(Request $request){
        $dados = $request->validate([ 'nome' => ['required', 'string', 'max:255'],'descricao' => ['nullable', 'string'], ]);

        $grupo = GrupoTreino::create([ ...$dados, 'user_id' => auth()->id(),]);

        return response()->json($grupo, 201);    
    }

    public function update(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);

        if(!$grupo){
            return response()->json(['message' => 'Grupo de treino não encontrado.'],404);
        }

        $dados = $request->validate([ 'nome' => ['required', 'string', 'max:255'],'descricao' => ['nullable', 'string'], ]);

        if(!$grupo->update($dados)){
            return response()->json(['message' => 'Não foi possível atualizar o grupo de treino.'],500);
        }

        return response()->json($grupo, 200);
    }

    public function destroy(string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);

        if(!$grupo){
            return response()->json(['message' => 'Grupo de treino não encontrado.'],404);
        }
        if(!$grupo->delete()){
            return response()->json(['message' => 'Não foi possível excluir o grupo de treino.'],500);
        }

        return response()->json(null, 204);
    }

    public function addExerciseToGroup(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);

        if(!$grupo){
            return response()->json(['message' => 'Grupo de treino não encontrado.'],404);
        }

        $dados = $request->validate([ 'treino_id' => ['required', 'integer', 'exists:treinos,id'], ]);

        $treino = Treino::find($dados['treino_id']);

        if(!$treino){
            return response()->json(['message' => 'Treino não encontrado.'],404);
        }

        if($grupo->treinos()->where('treinos.id', $treino->id)->exists()){
            return response()->json(['message' => 'Este treino já está no grupo.'],409);
        }
        $grupo->treinos()->attach($dados['treino_id']);

        return response()->json(['message' => 'Exercício adicionado ao grupo com sucesso.'], 200);
    }

    public function removeExerciceFromGroup(Request $request, string $id){
        $grupo = GrupoTreino::where('user_id', auth()->id())->findOrFail($id);

        if(!$grupo){
            return response()->json(['message' => 'Grupo de treino não encontrado.'],404);
        }

        $dados = $request->validate([ 'treino_id' => ['required', 'integer', 'exists:treinos,id'], ]);
        
        $treino = Treino::find($dados['treino_id']);
        
        if(!$treino){
            return response()->json(['message' => 'Treino não encontrado.'],404);
        }

        $removidos = $grupo->treinos()->detach($treino->id);

        if($removidos === 0){
            return response()->json(['message' => 'Este treino não está no grupo.'],404);
        }

        return response()->json(['message' => 'Exercício removido do grupo com sucesso.'], 200);
    }
}
