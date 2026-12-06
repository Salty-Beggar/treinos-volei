<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;


class GrupoTreino extends Model
{
    protected $table = 'grupo_treinos';
    protected $fillable = ['user_id', 'nome', 'descricao',];

    public function treinos(): BelongsToMany{
        return $this->belongsToMany(
            Treino::class,       // model relacionado
            'grupo_treino_itens', // tabela de ligação
            'grupo_treino_id',    // coluna que aponta para este grupo
            'treino_id'            // coluna que aponta para o treino
        )->withTimestamps();
    }

}