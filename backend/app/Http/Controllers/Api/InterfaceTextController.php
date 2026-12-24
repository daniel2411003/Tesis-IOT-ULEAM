<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppInterface;
use App\Models\InterfaceText;
use App\Services\TranslationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class InterfaceTextController extends Controller
{
    /**
     * Resolve all matching AppInterface IDs from the current URL path (es or en).
     */
    private function resolveInterfaceIds(?string $path): array
    {
        if (empty($path)) return [];

        $clean = strtok(rtrim($path, '/'), '?') ?: '/';
        $stripped = preg_replace('#^/(es|en)(/.*)?$#i', '$2', $clean) ?: '/';

        $softwareAliases = ['/software', '/es/software', '/en/software', '/acerca-de', '/es/acerca-de', '/about-us', '/en/about-us'];
        if (in_array($clean, $softwareAliases) || in_array($stripped, $softwareAliases)) {
            return AppInterface::whereIn('path_es', $softwareAliases)
                ->orWhereIn('path_en', $softwareAliases)
                ->orWhereIn('path', $softwareAliases)
                ->orWhere('name', 'like', '%Acerca%')
                ->orWhere('name', 'like', '%Software%')
                ->pluck('id')
                ->toArray();
        }

        return AppInterface::where('path_es', $clean)
            ->orWhere('path_en', $clean)
            ->orWhere('path', $clean)
            ->orWhere('path_es', $stripped)
            ->orWhere('path_en', $stripped)
            ->orWhere('path', $stripped)
            ->orWhere('path_es', '/es' . $stripped)
            ->orWhere('path_en', '/en' . $stripped)
            ->pluck('id')
            ->toArray();
    }

    /**
     * Helper to resolve the primary AppInterface model from path.
     */
    private function resolveInterface(?string $path): ?AppInterface
    {
        $ids = $this->resolveInterfaceIds($path);
        if (empty($ids)) return null;
        return AppInterface::find($ids[0]);
    }

    /**
     * Display a listing of interface texts as key-value pairs.
     * Optionally filtered by ?interface_id= or ?path= (current URL path).
     */
    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $interfaceIdFilter = $request->query('interface_id');
        $pathFilter = $request->query('path');

        $interfaceIds = [];
        if ($interfaceIdFilter) {
            $interfaceIds = [(int)$interfaceIdFilter];
        } else if ($pathFilter) {
            $interfaceIds = $this->resolveInterfaceIds($pathFilter);
        }

        // Obtener ID de la interfaz global (/global) para enviar siempre los textos globales a cualquier dispositivo
        $globalInterfaceId = AppInterface::where('path', '/global')
            ->orWhere('path_es', '/global')
            ->orWhere('path_en', '/global')
            ->value('id');

        $version = (int)Cache::get('iface_texts_ver', 1);
        $cacheKey = 'iface_texts_v' . $version . '_' . ($isEn ? 'en' : 'es') . '_' . md5(($pathFilter ?? '') . '_' . ($interfaceIdFilter ?? ''));

        $result = Cache::remember($cacheKey, 86400, function () use ($interfaceIds, $globalInterfaceId, $isEn) {
            $query = InterfaceText::query();

            if (!empty($interfaceIds)) {
                $query->where(function($q) use ($interfaceIds, $globalInterfaceId) {
                    $q->whereIn('interface_id', $interfaceIds)
                      ->orWhereNull('interface_id');
                    if ($globalInterfaceId) {
                        $q->orWhere('interface_id', $globalInterfaceId);
                    }
                });
            }

            $items = $query->get();
            $res = [];

            foreach ($items as $item) {
                if ($isEn) {
                    $res[$item->key] = !empty($item->text_en) ? $item->text_en : $item->text;
                } else {
                    $res[$item->key] = !empty($item->text) ? $item->text : $item->text_en;
                }
            }

            return $res;
        });

        return response()->json($result, 200, [], JSON_FORCE_OBJECT);
    }

    /**
     * Store or update an interface text with optional auto-translation.
     *
     * Rules:
     * - auto_translate = true:
     *   - Editing in ES -> text = user input, text_en = translated to EN.
     *   - Editing in EN -> text_en = user input, text = translated to ES.
     * - auto_translate = false:
     *   - Editing in ES -> update ONLY text (text_en remains untouched).
     *   - Editing in EN -> update ONLY text_en (text remains untouched).
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'key'            => 'required|string|max:255',
            'text'           => 'present|nullable|string',
            'interface_id'   => 'nullable|integer|exists:app_interfaces,id',
            'path'           => 'nullable|string',
            'auto_translate' => 'nullable|boolean',
        ]);

        $autoTranslate = $request->boolean('auto_translate', true);
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        // Resolve interface_id from path if not provided directly
        $interfaceId = $validated['interface_id'] ?? null;
        if (!$interfaceId && !empty($validated['path'])) {
            $iface = $this->resolveInterface($validated['path']);
            $interfaceId = $iface?->id;
        }

        $userText = trim($validated['text']);
        $updateData = ['interface_id' => $interfaceId];

        $isStructureKey = str_ends_with($validated['key'], '-socials') 
                       || str_ends_with($validated['key'], '-count') 
                       || str_ends_with($validated['key'], '-photo')
                       || str_starts_with($validated['key'], 'home_sections_')
                       || str_ends_with($validated['key'], '_paragraphs')
                       || str_ends_with($validated['key'], '_buttons')
                       || str_ends_with($validated['key'], '_side_images')
                       || str_ends_with($validated['key'], '_show_image')
                       || str_ends_with($validated['key'], '_show_socials')
                       || str_ends_with($validated['key'], '_img_pos')
                       || str_ends_with($validated['key'], '_img_mode')
                       || str_ends_with($validated['key'], '_html')
                       || str_ends_with($validated['key'], '_extra_paragraphs')
                       || str_ends_with($validated['key'], '_extra_cards');

        // Validaciones contextuales de longitud según el tipo de clave de interfaz
        $keyLower = strtolower($validated['key']);
        $maxAllowed = 120; // Valor por defecto

        if (str_starts_with($validated['key'], 'ticker_item_')) {
            $maxAllowed = 30;
        } else if ($validated['key'] === 'ticker_items') {
            $items = json_decode($userText, true);
            if (is_array($items)) {
                foreach ($items as $it) {
                    if (!empty($it['label']) && mb_strlen($it['label']) > 30) {
                        return response()->json([
                            'message' => 'El texto del carrusel no puede exceder los 30 caracteres.',
                            'errors'  => ['text' => ['El texto del carrusel no puede exceder los 30 caracteres.']]
                        ], 422);
                    }
                }
            }
        } else if (
            str_contains($keyLower, 'bio') ||
            str_contains($keyLower, 'desc') ||
            str_contains($keyLower, 'body') ||
            str_contains($keyLower, 'content') ||
            str_contains($keyLower, 'summary') ||
            str_contains($keyLower, 'paragraph') ||
            str_contains($keyLower, '_p_') ||
            str_contains($keyLower, '_b_') ||
            str_contains($keyLower, '_n_') ||
            str_contains($keyLower, '_h_')
        ) {
            $maxAllowed = 1000;
        } else if (
            str_contains($keyLower, 'subtitle') ||
            str_contains($keyLower, 'phrase') ||
            str_contains($keyLower, 'banner') ||
            str_contains($keyLower, 'sub') ||
            str_contains($keyLower, 'address') ||
            str_contains($keyLower, 'quote')
        ) {
            $maxAllowed = 250;
        } else if (
            str_contains($keyLower, 'title') ||
            str_contains($keyLower, 'name') ||
            str_contains($keyLower, 'role') ||
            str_contains($keyLower, 'heading') ||
            str_contains($keyLower, 'label') ||
            str_contains($keyLower, 'btn') ||
            str_contains($keyLower, 'author')
        ) {
            $maxAllowed = 70;
        }

        if (!$isStructureKey && !str_ends_with($validated['key'], '_html') && $validated['key'] !== 'ticker_items' && mb_strlen($userText) > $maxAllowed) {
            return response()->json([
                'message' => "El texto para la clave '{$validated['key']}' no puede exceder los {$maxAllowed} caracteres.",
                'errors'  => ['text' => ["El texto no puede exceder los {$maxAllowed} caracteres."]]
            ], 422);
        }

        if ($isStructureKey) {
            $updateData['text'] = $userText;
            $updateData['text_en'] = $userText;
            Log::info("InterfaceText [Structure Key Sync] key={$validated['key']} text={$userText}");
        } else if ($autoTranslate) {
            if ($isEn) {
                // User edited in English with auto-translate ON
                $translatedEs = TranslationService::translate($userText, 'en', 'es');
                $updateData['text_en'] = $userText;
                $updateData['text'] = (!empty($translatedEs) && $translatedEs !== $userText)
                    ? $translatedEs
                    : $userText;
                Log::info("InterfaceText [EN->ES Auto] key={$validated['key']} text_en={$userText} text={$updateData['text']}");
            } else {
                // User edited in Spanish with auto-translate ON
                $translatedEn = TranslationService::translate($userText, 'es', 'en');
                $updateData['text'] = $userText;
                $updateData['text_en'] = (!empty($translatedEn) && $translatedEn !== $userText)
                    ? $translatedEn
                    : $userText;
                Log::info("InterfaceText [ES->EN Auto] key={$validated['key']} text={$userText} text_en={$updateData['text_en']}");
            }
        } else {
            // Auto-translate OFF -> save the same text in both ES and EN
            $updateData['text'] = $userText;
            $updateData['text_en'] = $userText;
            Log::info("InterfaceText [No Translate Sync] key={$validated['key']} text={$userText}");
        }

        $interfaceText = InterfaceText::updateOrCreate(
            ['key' => $validated['key']],
            $updateData
        );

        // Bust ALL cache variants so the next GET always returns fresh data
        $this->bustAllCaches($interfaceId);

        // Return the text in the active language
        $responseText = $isEn
            ? (!empty($interfaceText->text_en) ? $interfaceText->text_en : $interfaceText->text)
            : (!empty($interfaceText->text) ? $interfaceText->text : $interfaceText->text_en);

        return response()->json([
            'id'           => $interfaceText->id,
            'key'          => $interfaceText->key,
            'text'         => $responseText,
            'text_es'      => $interfaceText->text,
            'text_en'      => $interfaceText->text_en,
            'interface_id' => $interfaceText->interface_id,
        ], 200);
    }

    public function destroyByPrefix($prefix)
    {
        if (empty($prefix) || !str_starts_with($prefix, 'custom_')) {
            return response()->json(['message' => 'Prefijo inválido.'], 422);
        }
        $deleted = InterfaceText::where('key', 'like', $prefix . '%')->delete();
        $this->clearCache();
        return response()->json(['deleted' => $deleted]);
    }

    /**
     * Clear all interface text cache keys.
     */
    private function bustAllCaches(?int $interfaceId = null): void
    {
        if (!Cache::has('iface_texts_ver')) {
            Cache::put('iface_texts_ver', 1, 86400 * 365);
        }
        Cache::increment('iface_texts_ver');

        Cache::forget('interface_texts_cache_es_all');
        Cache::forget('interface_texts_cache_en_all');
        Cache::forget('interface_texts_cache_es');
        Cache::forget('interface_texts_cache_en');
        Cache::forget('interface_texts_cache');

        if ($interfaceId) {
            Cache::forget("interface_texts_cache_es_iface_{$interfaceId}");
            Cache::forget("interface_texts_cache_en_iface_{$interfaceId}");
        }

        // Also bust ALL numbered interface caches (brute force)
        for ($i = 1; $i <= 50; $i++) {
            Cache::forget("interface_texts_cache_es_iface_{$i}");
            Cache::forget("interface_texts_cache_en_iface_{$i}");
        }
    }
}
