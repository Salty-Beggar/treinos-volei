<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    public function login(Request $request)
    {
        $email = $request->input('email');
        $senha = $request->input('password');

        if (!$email || !$senha) {
            return response()->json(['message' => 'Preencha todos os campos.'], 400);
        }

        $user = User::where('email', $email)->first();

        if ($user && Hash::check($senha, $user->senha)) {
            auth()->login($user);

            if ($request->hasSession()) {
                $request->session()->regenerate();
            }

            return response()->json(['message' => 'Login realizado com sucesso!', 'data' => $user]);
        }

        return response()->json(['message' => 'Usuário ou senha incorretos.'], 401);
    }

    public function register(Request $request)
    {
        $nome = $request->input('name');
        $email = $request->input('email');
        $senha = $request->input('password');

        if (!$nome || !$email || !$senha) {
            return response()->json(['message' => 'Preencha todos os campos.'], 400);
        }

        if (User::where('email', $email)->exists()) {
            return response()->json(['message' => 'O e-mail informado já está em uso.'], 400);
        }

        if (User::where('nome', $nome)->exists()) {
            return response()->json(['message' => 'O nome de usuário informado já está em uso.'], 400);
        }

        $user = User::create([
            'nome' => $nome,
            'email' => $email,
            'senha' => Hash::make($senha),
        ]);

        return response()->json(['message' => 'Usuário cadastrado com sucesso!', 'data' => $user]);
    }
}