<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use App\Models\AppInterface;

class CheckInterfacePermission
{
    /**
     * Valida si el usuario autenticado tiene permisos asignados para interactuar
     * con la interfaz asociada a la ruta de la API (RBAC dinámico según app_interfaces).
     */
    public function handle(Request $request, Closure $next, string $interfacePath): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'No autenticado.'
            ], 401);
        }

        if (! $user->relationLoaded('role')) {
            $user->load('role');
        }

        // 1. Superusuario siempre tiene acceso total incondicional
        $isSuper = ($user->role_id === 1) || 
                   ($user->role && $user->role->name === 'Superusuario');

        if ($isSuper) {
            return $next($request);
        }

        // 2. Buscar la interfaz en la base de datos
        $cleanPath = trim($interfacePath);
        $cleanBase = ltrim($cleanPath, '/'); // ej: "admin/nodos"

        $interface = AppInterface::where('path', $cleanPath)
            ->orWhere('path_es', $cleanPath)
            ->orWhere('path', 'like', "%{$cleanBase}%")
            ->orWhere('path_es', 'like', "%{$cleanBase}%")
            ->first();

        if (! $interface) {
            return response()->json([
                'message' => 'Acceso denegado. La interfaz asociada a esta operación no está configurada.'
            ], 403);
        }

        $allowedRoles = $interface->allowed_roles ?? [];
        if (is_string($allowedRoles)) {
            $allowedRoles = json_decode($allowedRoles, true) ?? [];
        }
        if (! is_array($allowedRoles)) {
            $allowedRoles = [];
        }

        $userRoleId = $user->role_id;
        $userRoleName = $user->role ? $user->role->name : null;
        $userLevel = $user->role ? ($user->role->level_permission ?? 1) : 1;

        // Comprobar coincidencia por ID de rol o por Nombre de rol
        $hasRole = in_array($userRoleId, $allowedRoles) ||
                   in_array((string)$userRoleId, array_map('strval', $allowedRoles)) ||
                   ($userRoleName && in_array($userRoleName, $allowedRoles));

        if (! $hasRole) {
            return response()->json([
                'message' => 'Acceso denegado. Tu rol no tiene acceso a esta sección.'
            ], 403);
        }

        // Si la petición es una operación de escritura (CRUD), requerir privilegio de Editor
        $isWriteOperation = in_array(strtoupper($request->method()), ['POST', 'PUT', 'PATCH', 'DELETE']);
        $isEditor = $userLevel >= 2;

        if ($isWriteOperation && ! $isEditor) {
            return response()->json([
                'message' => 'Acceso denegado. Tu rol cuenta con permisos de solo lectura (Lector) y no puede realizar modificaciones ni crear registros.'
            ], 403);
        }

        return $next($request);
    }
}
