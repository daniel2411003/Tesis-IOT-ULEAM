<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NodeAlert;
use App\Models\NotificationRead;
use Illuminate\Http\Request;

class NodeAlertController extends Controller
{
    /**
     * Listar alertas con filtros opcionales.
     */
    public function index(Request $request)
    {
        $query = NodeAlert::with('node:id,nombre,serial_number,categoria,user_id')
            ->orderBy('created_at', 'desc');

        $authUser = $request->user();
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $query->whereHas('node', fn($q) => $q->where('user_id', $authUser->id));
            }
        }

        // Filtro por tipo
        if ($request->has('type') && $request->type !== 'all') {
            $query->where('type', $request->type);
        }

        $hiddenIds = $authUser
            ? NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->where('is_hidden', true)
                ->pluck('notifiable_id')
                ->all()
            : [];
        if (!empty($hiddenIds)) {
            $query->whereNotIn('id', $hiddenIds);
        }

        $readIds = $authUser
            ? NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->pluck('notifiable_id')
                ->all()
            : [];

        // Filtro por estado de lectura (por usuario)
        if ($request->has('status')) {
            if ($request->status === 'unread') {
                if (!empty($readIds)) {
                    $query->whereNotIn('id', $readIds);
                }
            } elseif ($request->status === 'read') {
                $query->whereIn('id', !empty($readIds) ? $readIds : [0]);
            }
        }

        // Filtro por nodo
        if ($request->has('node_id') && $request->node_id) {
            $query->where('node_id', $request->node_id);
        }

        // Búsqueda por texto (Case insensitive)
        if ($request->has('search') && $request->search) {
            $searchLower = strtolower($request->search);
            $query->where(function ($q) use ($searchLower) {
                $q->whereRaw('LOWER(title) LIKE ?', ["%{$searchLower}%"])
                  ->orWhereRaw('LOWER(message) LIKE ?', ["%{$searchLower}%"])
                  ->orWhereHas('node', function ($nq) use ($searchLower) {
                      $nq->whereRaw('LOWER(serial_number) LIKE ?', ["%{$searchLower}%"])
                         ->orWhereRaw('LOWER(nombre) LIKE ?', ["%{$searchLower}%"]);
                  });
            });
        }

        $alerts = $query->paginate($request->get('per_page', 20));

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $readLookup = array_flip($readIds);
        $alerts->getCollection()->transform(function ($alert) use ($isEn, $readLookup) {
            $alert->is_read = isset($readLookup[$alert->id]);
            $alert->title_es = $alert->title;
            $alert->message_es = $alert->message;
            if ($isEn && !empty($alert->title_en)) {
                $alert->title = $alert->title_en;
            }
            if ($isEn && !empty($alert->message_en)) {
                $alert->message = $alert->message_en;
            }
            return $alert;
        });

        return response()->json($alerts);
    }

    /**
     * Contador de alertas no leídas.
     */
    public function unreadCount()
    {
        $query = NodeAlert::query();
        $authUser = auth('sanctum')->user();
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $query->whereHas('node', fn($q) => $q->where('user_id', $authUser->id));
            }
            $hiddenIds = NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->where('is_hidden', true)
                ->pluck('notifiable_id')
                ->all();
            if (!empty($hiddenIds)) {
                $query->whereNotIn('id', $hiddenIds);
            }
            $readIds = NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->pluck('notifiable_id')
                ->all();
            if (!empty($readIds)) {
                $query->whereNotIn('id', $readIds);
            }
        }
        $count = $query->count();
        return response()->json(['count' => $count]);
    }

    /**
     * Últimas alertas (para el dropdown de la campanita).
     */
    public function latest(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $alertsQuery = NodeAlert::with('node:id,nombre,serial_number,categoria,user_id')
            ->orderBy('created_at', 'desc');

        $authUser = auth('sanctum')->user();
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $alertsQuery->whereHas('node', fn($q) => $q->where('user_id', $authUser->id));
            }
        }

        $hiddenIds = $authUser
            ? NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->where('is_hidden', true)
                ->pluck('notifiable_id')
                ->all()
            : [];
        if (!empty($hiddenIds)) {
            $alertsQuery->whereNotIn('id', $hiddenIds);
        }

        $readLookup = $authUser
            ? array_flip(
                NotificationRead::where('user_id', $authUser->id)
                    ->where('notifiable_type', 'node_alert')
                    ->pluck('notifiable_id')
                    ->all()
            )
            : [];

        $alerts = $alertsQuery
            ->limit(10)
            ->get()
            ->map(function ($alert) use ($isEn, $readLookup) {
                $alert->is_read = isset($readLookup[$alert->id]);
                $alert->title_es = $alert->title;
                $alert->message_es = $alert->message;
                if ($isEn && !empty($alert->title_en)) {
                    $alert->title = $alert->title_en;
                }
                if ($isEn && !empty($alert->message_en)) {
                    $alert->message = $alert->message_en;
                }
                return $alert;
            });

        return response()->json($alerts);
    }

    /**
     * Marcar una alerta como leída (por usuario).
     */
    public function markRead(Request $request, $id)
    {
        $alert = NodeAlert::findOrFail($id);
        $authUser = $request->user() ?? auth('sanctum')->user();
        if ($authUser) {
            NotificationRead::firstOrCreate(
                [
                    'user_id' => $authUser->id,
                    'notifiable_type' => 'node_alert',
                    'notifiable_id' => $alert->id,
                ],
                ['read_at' => now()]
            );
        }

        return response()->json(['message' => 'Alerta marcada como leída.']);
    }

    /**
     * Marcar todas las alertas como leídas (por usuario).
     */
    public function markAllRead(Request $request)
    {
        $authUser = $request->user() ?? auth('sanctum')->user();
        if ($authUser) {
            $alreadyRead = NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'node_alert')
                ->pluck('notifiable_id')
                ->all();

            $unreadIds = NodeAlert::when(!empty($alreadyRead), fn($q) => $q->whereNotIn('id', $alreadyRead))
                ->pluck('id');

            $now = now();
            $rows = $unreadIds->map(fn($alertId) => [
                'user_id' => $authUser->id,
                'notifiable_type' => 'node_alert',
                'notifiable_id' => $alertId,
                'read_at' => $now,
            ])->all();

            if (!empty($rows)) {
                NotificationRead::insertOrIgnore($rows);
            }
        }

        return response()->json(['message' => 'Todas las alertas marcadas como leídas.']);
    }

    /**
     * Eliminar múltiples alertas (para mí o para todos).
     */
    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        $scope = $request->input('scope', 'me');
        $authUser = $request->user() ?? auth('sanctum')->user();

        if (is_array($ids) && count($ids) > 0) {
            if ($scope === 'all' && $authUser && (int)$authUser->role_id === 1) {
                NodeAlert::whereIn('id', $ids)->delete();
                NotificationRead::where('notifiable_type', 'node_alert')->whereIn('notifiable_id', $ids)->delete();
            } elseif ($authUser) {
                foreach ($ids as $id) {
                    NotificationRead::updateOrCreate(
                        ['user_id' => $authUser->id, 'notifiable_type' => 'node_alert', 'notifiable_id' => $id],
                        ['is_hidden' => true, 'read_at' => now()]
                    );
                }
            }
        }
        return response()->json(['message' => 'Alertas eliminadas con éxito.']);
    }

    /**
     * Eliminar una alerta (para mí o para todos).
     */
    public function destroy(Request $request, $id)
    {
        $alert = NodeAlert::findOrFail($id);
        $scope = $request->input('scope') ?? $request->query('scope') ?? 'me';
        $authUser = $request->user() ?? auth('sanctum')->user();

        if ($scope === 'all' && $authUser && (int)$authUser->role_id === 1) {
            NotificationRead::where('notifiable_type', 'node_alert')->where('notifiable_id', $alert->id)->delete();
            $alert->delete();
        } elseif ($authUser) {
            NotificationRead::updateOrCreate(
                ['user_id' => $authUser->id, 'notifiable_type' => 'node_alert', 'notifiable_id' => $alert->id],
                ['is_hidden' => true, 'read_at' => now()]
            );
        }

        return response()->json(['message' => 'Alerta eliminada.']);
    }

    /**
     * Vaciar todas las alertas del sistema (solo Superusuario).
     */
    public function truncateAll()
    {
        NotificationRead::where('notifiable_type', 'node_alert')->delete();
        NodeAlert::query()->delete();
        return response()->json(['message' => 'Todas las alertas del sistema han sido vaciadas.']);
    }
}
