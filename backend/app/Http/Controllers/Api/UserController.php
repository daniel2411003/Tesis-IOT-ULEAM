<?php

namespace App\Http\Controllers\Api;

use App\Events\UserSessionUpdated;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\SecurityMasterKey;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    /**
     * Retorna únicamente el conteo total de usuarios registrados en el sistema.
     */
    public function count()
    {
        return response()->json([
            'total_users' => User::count()
        ]);
    }

    /**
     * Devuelve el listado de todos los usuarios en la base de datos.
     */
    public function index()
    {
        return response()->json(User::with('role')->orderBy('id', 'asc')->get());
    }

    /**
     * Muestra el detalle de un usuario específico.
     */
    public function show($id)
    {
        $user = User::with('role')->findOrFail($id);
        return response()->json($user);
    }

    private function verifyMasterPin(?string $pin): bool
    {
        if (!$pin) return false;
        $record = SecurityMasterKey::first();
        if (!$record) return false;
        return Hash::check(trim($pin), $record->pin_hash);
    }

    public function changeMasterPin(Request $request)
    {
        $request->validate([
            'birth_city' => 'required|string',
            'first_pet' => 'required|string',
            'childhood_nickname' => 'required|string',
            'new_pin' => 'required|digits:4'
        ]);

        $record = SecurityMasterKey::first();
        if (!$record) {
            return response()->json(['message' => 'No hay clave maestra configurada.'], 404);
        }

        $cityOk = Hash::check(strtoupper(trim($request->birth_city)), $record->birth_city_hash);
        $petOk = Hash::check(strtoupper(trim($request->first_pet)), $record->first_pet_hash);
        $nickOk = Hash::check(strtoupper(trim($request->childhood_nickname)), $record->childhood_nickname_hash);

        if (!$cityOk || !$petOk || !$nickOk) {
            $invalidFields = [];
            if (!$cityOk) $invalidFields[] = 'birth_city';
            if (!$petOk) $invalidFields[] = 'first_pet';
            if (!$nickOk) $invalidFields[] = 'childhood_nickname';
            return response()->json([
                'message' => 'Las respuestas de seguridad no coinciden.',
                'invalid_fields' => $invalidFields,
            ], 403);
        }

        $record->update(['pin_hash' => Hash::make(trim($request->new_pin))]);

        return response()->json(['message' => 'Clave maestra actualizada correctamente.']);
    }

    /**
     * Registra un nuevo usuario cifrando su contraseña.
     */
    public function store(Request $request)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', '')))
        ]);

        $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/u'],
            'email' => [
                'required',
                'string',
                'max:255',
                'regex:/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/',
                'unique:users'
            ],
            'password' => 'required|string|min:6',
            'role_id' => 'required|integer|exists:roles,id',
            'master_pin' => 'nullable|string'
        ], [
            'email.unique' => 'Este correo ya está usado.',
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role_id' => $request->role_id
        ]);

        $user->load('role');

        return response()->json($user, 201);
    }

    /**
     * Actualiza los datos de un usuario y cifra su nueva contraseña si se proporciona.
     */
    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);

        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', '')))
        ]);

        $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/u'],
            'email' => [
                'required',
                'string',
                'max:255',
                'regex:/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/',
                'unique:users,email,' . $user->id
            ],
            'password' => 'nullable|string|min:6',
            'role_id' => 'required|integer|exists:roles,id',
            'master_pin' => 'nullable|string'
        ], [
            'email.unique' => 'Este correo ya está usado.',
        ]);

        $isSelf = $request->user() && (int)$request->user()->id === (int)$user->id;

        if (!$isSelf && (int)$user->role_id === 1 && !$this->verifyMasterPin($request->input('master_pin'))) {
            return response()->json(['message' => 'Clave maestra de 4 dígitos incorrecta o requerida para modificar un Superusuario.'], 403);
        }

        $userData = [
            'name' => $request->name,
            'email' => $request->email,
            'role_id' => $request->role_id
        ];

        $nameChanged = $user->name !== $request->name;
        $emailChanged = $user->email !== $request->email;
        $passwordChanged = $request->filled('password');

        if ($passwordChanged && Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'La contraseña nueva es igual que la actual, por favor coloque otra.'
            ], 422);
        }
        $roleChanged = (int)$user->role_id !== (int)$request->role_id;

        // Cifrar la nueva contraseña si fue completada
        if ($passwordChanged) {
            $userData['password'] = Hash::make($request->password);
        }

        $user->update($userData);

        $isSelf = $request->user() && (int)$request->user()->id === (int)$user->id;

        if ($emailChanged || $passwordChanged || $roleChanged) {
            if ($isSelf) {
                $currentTokenId = $request->user()->currentAccessToken()?->id;
                if ($currentTokenId) {
                    $user->tokens()->where('id', '!=', $currentTokenId)->delete();
                }
            } else {
                $user->tokens()->delete();
                try {
                    broadcast(new UserSessionUpdated($user->id, 'credentials_changed'));
                } catch (\Throwable $e) {
                    \Log::warning('Broadcast UserSessionUpdated failed: ' . $e->getMessage());
                }
            }
        } elseif ($nameChanged && !$isSelf) {
            try {
                broadcast(new UserSessionUpdated($user->id, 'name_updated', ['name' => $user->name]));
            } catch (\Throwable $e) {
                \Log::warning('Broadcast UserSessionUpdated failed: ' . $e->getMessage());
            }
        }
        $user->load('role');

        return response()->json($user);
    }

    /**
     * Permite al usuario autenticado actualizar su propio perfil (nombre, correo y contraseña).
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'No autenticado.'], 401);
        }

        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', '')))
        ]);

        $request->validate([
            'name' => ['required', 'string', 'max:255', 'regex:/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/u'],
            'email' => [
                'required',
                'string',
                'max:255',
                'regex:/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/',
                'unique:users,email,' . $user->id
            ],
            'password' => 'nullable|string|min:6|confirmed',
            'security_question' => 'nullable|string|max:255',
            'security_answer' => 'nullable|string|max:255',
            'avatar' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:4096',
            'remove_avatar' => 'nullable|boolean',
        ], [
            'email.unique' => 'Este correo ya está usado.',
        ]);

        $emailChanged = $user->email !== $request->email;
        $passwordChanged = $request->filled('password');

        if ($passwordChanged && Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'La contraseña nueva es igual que la actual, por favor coloque otra.'
            ], 422);
        }

        $securityQuestion = $request->filled('security_question') ? mb_strtoupper(trim($request->input('security_question')), 'UTF-8') : null;
        $securityAnswer = $request->filled('security_answer') ? mb_strtoupper(trim($request->input('security_answer')), 'UTF-8') : null;

        $userData = [
            'name' => $request->name,
            'email' => $request->email,
            'security_question' => $securityQuestion,
            'security_answer' => $securityAnswer,
        ];

        if ($request->boolean('remove_avatar')) {
            if ($user->avatar) {
                $oldPath = str_replace('/storage/', '', parse_url($user->avatar, PHP_URL_PATH) ?? $user->avatar);
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $userData['avatar'] = null;
        } elseif ($request->hasFile('avatar')) {
            if ($user->avatar) {
                $oldPath = str_replace('/storage/', '', parse_url($user->avatar, PHP_URL_PATH) ?? $user->avatar);
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $path = $request->file('avatar')->store('perfiles', 'public');
            $userData['avatar'] = '/storage/' . $path;
        }

        if ($passwordChanged) {
            $userData['password'] = Hash::make($request->password);
        }

        $user->update($userData);

        if ($emailChanged || $passwordChanged) {
            $currentTokenId = $user->currentAccessToken()?->id;
            if ($currentTokenId) {
                $user->tokens()->where('id', '!=', $currentTokenId)->delete();
            }
        }

        $user->load('role');

        return response()->json($user);
    }

    /**
     * Elimina un usuario de la base de datos.
     */
    public function destroy(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $isSelf = $request->user() && (int)$request->user()->id === (int)$user->id;
        if (!$isSelf && (int)$user->role_id === 1) {
            $pin = $request->input('master_pin') ?? $request->query('master_pin');
            if (!$this->verifyMasterPin($pin)) {
                return response()->json(['message' => 'Clave maestra de 4 dígitos incorrecta o requerida para eliminar un Superusuario.'], 403);
            }
        }
        $userId = (int)$user->id;
        $user->tokens()->delete();
        $user->delete();
        try {
            broadcast(new UserSessionUpdated($userId, 'deleted'));
        } catch (\Throwable $e) {
            \Log::warning('Broadcast UserSessionUpdated failed: ' . $e->getMessage());
        }

        return response()->json(['message' => 'Usuario eliminado con éxito.']);
    }

    /**
     * Verifica la clave maestra de 4 dígitos contra la base de datos.
     */
    public function verifyMasterPinEndpoint(Request $request)
    {
        $request->validate([
            'pin' => 'required|string',
        ]);

        if (!$this->verifyMasterPin($request->input('pin'))) {
            return response()->json(['message' => 'Clave maestra incorrecta.'], 403);
        }

        return response()->json(['valid' => true]);
    }
}
