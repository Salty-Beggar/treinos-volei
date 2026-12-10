<?php

namespace Database\Seeders;

use App\Models\GrupoTreino;
use App\Models\Treino;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class GruposTreinoSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            // Cria o usuário somente se o e-mail ainda não existir.
            $usuario = User::firstOrCreate(
                ['email' => 'teste.grupos@exemplo.com'],
                [
                    'nome' => 'Usuário de teste',
                    'senha' => Hash::make('123456'),
                ]
            );

            // Treinos pertencentes ao usuário de teste.
            $toque = Treino::firstOrCreate(
                [
                    'user_id' => $usuario->id,
                    'nome' => 'Toque controlado',
                ],
                [
                    'tempo' => 600,
                    'series' => 3,
                    'intervalo' => 30,
                    'repeticoes' => 30,
                    'video' => 'https://example.com/toque',
                ]
            );

            $manchete = Treino::firstOrCreate(
                [
                    'user_id' => $usuario->id,
                    'nome' => 'Manchete na parede',
                ],
                [
                    'tempo' => 600,
                    'series' => 3,
                    'intervalo' => 30,
                    'repeticoes' => 30,
                    'video' => 'https://example.com/manchete',
                ]
            );

            $saque = Treino::firstOrCreate(
                [
                    'user_id' => $usuario->id,
                    'nome' => 'Saque',
                ],
                [
                    'tempo' => 900,
                    'series' => 3,
                    'intervalo' => 45,
                    'repeticoes' => 15,
                    'video' => 'https://example.com/saque',
                ]
            );

            // Cria os grupos, sem duplicá-los ao executar o seeder novamente.
            $fundamentos = GrupoTreino::firstOrCreate(
                [
                    'user_id' => $usuario->id,
                    'nome' => 'Fundamentos em casa',
                ],
                [
                    'descricao' => 'Treino de toque e manchete.',
                ]
            );

            $completo = GrupoTreino::firstOrCreate(
                [
                    'user_id' => $usuario->id,
                    'nome' => 'Treino completo',
                ],
                [
                    'descricao' => 'Treino de toque, manchete e saque.',
                ]
            );

            // Adiciona as ligações que faltam sem remover as já existentes.
            $fundamentos->treinos()->syncWithoutDetaching([
                $toque->id,
                $manchete->id,
            ]);

            $completo->treinos()->syncWithoutDetaching([
                $toque->id,
                $manchete->id,
                $saque->id,
            ]);
        });
    }
}