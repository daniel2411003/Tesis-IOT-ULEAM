<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        // 1. Validar que vengan los datos correctos del formulario
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        // 2. Buscar al usuario en la base de datos por su correo
        $user = User::where('email', $request->email)->first();

        // 3. Verificar si el usuario existe y si la contraseña coincide con el Hash seguro
        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Las credenciales proporcionadas son incorrectas.'
            ], 401);
        }

        // 4. Generar el Token de acceso seguro en la base de datos
        $token = $user->createToken('auth_token')->plainTextToken;

        // 4.5. Cargar la relación del rol completo
        $user->load('role');

        // 5. Responder a React con el token y los datos del usuario
        return response()->json([
            'success' => true,
            'access_token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role_id' => $user->role_id,
                'role' => $user->role // objeto completo: {id, name, level_permission, color, description}
            ]
        ], 200);
    }

    public function logout(Request $request)
    {
        // Revocar/Borrar el token actual cuando el usuario salga del sistema
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Sesión cerrada correctamente en la base de datos.'
        ]);
    }

    public function getSecurityQuestion(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email'
        ]);

        $email = strtolower(trim($request->email));
        $user = User::where('email', $email)->first();

        if (!$user) {
            return response()->json([
                'message' => 'No existe una cuenta registrada con ese correo.'
            ], 404);
        }

        if (empty($user->security_question) || empty($user->security_answer)) {
            return response()->json([
                'has_question' => false,
                'message' => 'Usted no cuenta con el método para recuperar contraseña.'
            ], 200);
        }

        return response()->json([
            'has_question' => true,
            'security_question' => $user->security_question
        ], 200);
    }

    public function verifySecurityAnswer(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
            'security_answer' => 'required|string'
        ]);

        $email = strtolower(trim($request->email));
        $user = User::where('email', $email)->first();

        if (!$user || empty($user->security_answer)) {
            return response()->json([
                'valid' => false,
                'message' => 'No se pudo verificar la respuesta.'
            ], 404);
        }

        $isMatch = mb_strtoupper(trim($request->security_answer), 'UTF-8') === mb_strtoupper(trim($user->security_answer), 'UTF-8');

        if (!$isMatch) {
            return response()->json([
                'valid' => false,
                'message' => 'La respuesta de seguridad es incorrecta.'
            ], 422);
        }

        return response()->json([
            'valid' => true
        ], 200);
    }

    public function resetPasswordWithSecurity(Request $request)
    {
        $request->validate([
            'email' => 'required|string|email',
            'security_answer' => 'required|string',
            'password' => 'required|string|min:6|confirmed'
        ]);

        $email = strtolower(trim($request->email));
        $user = User::where('email', $email)->first();

        if (!$user || empty($user->security_answer)) {
            return response()->json([
                'message' => 'No se pudo restablecer la contraseña.'
            ], 404);
        }

        $isMatch = mb_strtoupper(trim($request->security_answer), 'UTF-8') === mb_strtoupper(trim($user->security_answer), 'UTF-8');
        if (!$isMatch) {
            return response()->json([
                'message' => 'La respuesta de seguridad es incorrecta.'
            ], 422);
        }

        $user->password = Hash::make($request->password);
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Contraseña actualizada correctamente. Inicia sesión con tu nueva clave.'
        ], 200);
    }
}