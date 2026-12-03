<?php

use App\Http\Controllers\HistoricoTreinoController;
use App\Http\Controllers\TreinoController;
use App\Http\Controllers\userController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {return view('login');});
Route::get('/criaConta', function () {return view('criaConta');});


Route::post('/login', [userController::class, 'login']);
Route::post('/register', [userController::class, 'register']);

Route::get('/treinos', [TreinoController::class, 'index']);
Route::get('/treinos/{id}', [TreinoController::class, 'show']);
Route::post('/treinos/create', [TreinoController::class, 'create']);
Route::put('/treinos/update/{id}', [TreinoController::class, 'update']);
Route::delete('/treinos/delete/{id}', [TreinoController::class, 'delete']);

// Histórico de treinos do usuário logado (o front chama em /api/historico; o proxy do Vite tira o /api):
//   GET    /historico        lista o histórico
//   POST   /historico        registra um treino concluído
//   GET    /historico/{id}   mostra um registro
//   PUT    /historico/{id}   edita um registro
//   DELETE /historico/{id}   apaga um registro
Route::middleware('auth')->group(function () {
    Route::apiResource('historico', HistoricoTreinoController::class)
        ->missing(fn () => response()->json(['message' => 'Registro do histórico não encontrado.'], 404));
});
