<?php

use App\Http\Controllers\HistoricoTreinoController;
use App\Http\Controllers\MetaController;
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
    
    Route::apiResource('historico', HistoricoTreinoController::class)
        ->missing(fn () => response()->json(['message' => 'Registro do histórico não encontrado.'], 404));

    Route::get('/metas', [MetaController::class, 'index']);
    Route::post('/metas', [MetaController::class, 'store']);
    Route::put('/metas/{meta}', [MetaController::class, 'update']);
    Route::delete('/metas/{meta}', [MetaController::class, 'destroy']);
});
