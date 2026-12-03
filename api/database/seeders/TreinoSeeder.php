<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class TreinoSeeder extends Seeder
{
    public function run(): void
    {
        $userIds = User::orderBy('id')->pluck('id');

        if ($userIds->isEmpty()) {
            $this->command->warn('Nenhum usuário encontrado. Cadastre um antes de rodar o seeder.');
            return;
        }

        $treinos = [
            ['Treino Superiores Completo', 50, 4, 60, 12, 'https://www.youtube.com/watch?v=exemplo1'],
            ['Cardio HIIT', 20, 6, 30, 20, 'https://www.youtube.com/watch?v=exemplo2'],
            ['Treino Inferiores Foco em Glúteos', 60, 5, 90, 15, 'https://www.youtube.com/watch?v=exemplo3'],
            ['Full Body Iniciante', 40, 3, 45, 12, 'https://www.youtube.com/watch?v=exemplo4'],
            ['Abdômen e Core', 25, 3, 30, 20, null],
            ['Impulsão para Vôlei', 35, 4, 90, 8, null],
        ];

        foreach ($userIds as $userId) {
            foreach ($treinos as [$nome, $tempo, $series, $intervalo, $repeticoes, $video]) {
                DB::table('treino')->updateOrInsert(
                    ['user_id' => $userId, 'nome' => $nome],
                    compact('tempo', 'series', 'intervalo', 'repeticoes', 'video')
                );
            }
        }
    }
}