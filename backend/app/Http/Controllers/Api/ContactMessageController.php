<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\NotificationRead;
use Illuminate\Http\Request;

class ContactMessageController extends Controller
{
    /**
     * Display a listing of the contact messages.
     * Automatically clears messages older than 3 days.
     */
    public function index(Request $request)
    {
        // Limpieza de mensajes con más de 3 días de antigüedad
        ContactMessage::where('created_at', '<', now()->subDays(3))->delete();

        $messages = ContactMessage::orderBy('created_at', 'desc')->get();
        $authUser = $request->user() ?? auth('sanctum')->user();
        if ($authUser) {
            $readLookup = array_flip(
                NotificationRead::where('user_id', $authUser->id)
                    ->where('notifiable_type', 'contacto')
                    ->pluck('notifiable_id')
                    ->all()
            );
            $messages->transform(function ($msg) use ($readLookup) {
                $msg->leido = isset($readLookup[$msg->id]);
                return $msg;
            });
        }
        return response()->json($messages, 200);
    }

    /**
     * Store a newly created contact message in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'nombre' => 'required|string|max:255',
            'correo' => 'required|email|max:255',
            'telefono' => 'required|string|max:40',
            'mensaje' => 'required|string|min:10',
        ]);

        $message = ContactMessage::create($validated);

        return response()->json($message, 201);
    }

    /**
     * Update the specified contact message in storage.
     * Mainly used to mark as read.
     */
    public function update(Request $request, $id)
    {
        $message = ContactMessage::findOrFail($id);

        $validated = $request->validate([
            'leido' => 'required|boolean',
        ]);

        $authUser = $request->user() ?? auth('sanctum')->user();
        if ($authUser) {
            if ($validated['leido']) {
                NotificationRead::firstOrCreate(
                    [
                        'user_id' => $authUser->id,
                        'notifiable_type' => 'contacto',
                        'notifiable_id' => $message->id,
                    ],
                    ['read_at' => now()]
                );
            } else {
                NotificationRead::where('user_id', $authUser->id)
                    ->where('notifiable_type', 'contacto')
                    ->where('notifiable_id', $message->id)
                    ->delete();
            }
            $message->leido = (bool) $validated['leido'];
        } else {
            $message->update($validated);
        }

        return response()->json($message, 200);
    }

    /**
     * Mark all contact messages as read (per user).
     */
    public function markAllRead(Request $request)
    {
        $authUser = $request->user() ?? auth('sanctum')->user();
        if ($authUser) {
            $alreadyRead = NotificationRead::where('user_id', $authUser->id)
                ->where('notifiable_type', 'contacto')
                ->pluck('notifiable_id')
                ->all();

            $unreadIds = ContactMessage::when(!empty($alreadyRead), fn($q) => $q->whereNotIn('id', $alreadyRead))
                ->pluck('id');

            $now = now();
            $rows = $unreadIds->map(fn($msgId) => [
                'user_id' => $authUser->id,
                'notifiable_type' => 'contacto',
                'notifiable_id' => $msgId,
                'read_at' => $now,
            ])->all();

            if (!empty($rows)) {
                NotificationRead::insertOrIgnore($rows);
            }
        }
        return response()->json(['message' => 'Todos los mensajes de contacto marcados como leídos.'], 200);
    }

    /**
     * Remove multiple contact messages from storage.
     */
    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        if (is_array($ids) && count($ids) > 0) {
            ContactMessage::whereIn('id', $ids)->delete();
        }
        return response()->json(['message' => 'Mensajes de contacto eliminados con éxito.'], 200);
    }

    /**
     * Remove the specified contact message from storage.
     */
    public function destroy($id)
    {
        $message = ContactMessage::findOrFail($id);
        $message->delete();

        return response()->json(['message' => 'Mensaje de contacto eliminado con éxito.'], 200);
    }
}
