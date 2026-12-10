<?php

use App\Http\Controllers\HistoricoTreinoController;
use App\Http\Controllers\GrupoTreinoController;
use App\Http\Controllers\TreinoController;
use App\Http\Controllers\userController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {return view('login');});
Route::get('/criaConta', function () {return view('criaConta');});
Route::post('/login', [userController::class, 'login']);
Route::post('/register', [userController::class, 'register']);

Route::middleware('auth')->group(function () {
    Route::get('/treinos', [TreinoController::class, 'index']);
    Route::get('/treinos/{id}', [TreinoController::class, 'show']);
    Route::post('/treinos/create', [TreinoController::class, 'create']);
    Route::put('/treinos/update/{id}', [TreinoController::class, 'update']);
    Route::delete('/treinos/delete/{id}', [TreinoController::class, 'delete']);

    Route::get('/grupos-treinos', [GrupoTreinoController::class, 'index']);//funcionando
    Route::get('/grupos-treinos/{id}', [GrupoTreinoController::class, 'show']);//funcionando
    Route::post('/grupos-treinos', [GrupoTreinoController::class, 'store']);//funcionando
    Route::put('/grupos-treinos/{id}', [GrupoTreinoController::class, 'update']);//funcionando
    Route::delete('/grupos-treinos/{id}', [GrupoTreinoController::class, 'destroy']);//funcionando
    Route::post('/grupos-treinos/{id}/add-exercise', [GrupoTreinoController::class, 'addExerciseToGroup']);//funcionando
    Route::post('/grupos-treinos/{id}/remove-exercise', [GrupoTreinoController::class, 'removeExerciceFromGroup']);//funcionando

    Route::apiResource('historico', HistoricoTreinoController::class)
        ->missing(fn () => response()->json(['message' => 'Registro do histórico não encontrado.'], 404));
});
