<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InterfaceImage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class InterfaceImageController extends Controller
{
    /**
     * Return all interface images as key => { image_data, mime_type } pairs.
     */
    public function index()
    {
        $result = Cache::remember('interface_images_cache', 86400, function () {
            $images = InterfaceImage::all(['key', 'image_data', 'mime_type']);
            $res = [];
            foreach ($images as $img) {
                $imageData = $img->image_data;
                if ($imageData) {
                    $parsedPath = parse_url($imageData, PHP_URL_PATH);
                    if ($parsedPath && str_starts_with($parsedPath, '/uploads/')) {
                        $imageData = $parsedPath;
                    }
                }
                $res[$img->key] = [
                    'image_data' => $imageData,
                    'mime_type'  => $img->mime_type ?? 'image/webp',
                ];
            }
            return $res;
        });

        return response()->json($result, 200, [], JSON_FORCE_OBJECT);
    }

    /**
     * Store or update an interface image: saves as .webp file in public/uploads/interface/ and stores URL in DB.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'key'        => 'required|string|max:255',
            'image_data' => 'required|string',
            'mime_type'  => 'nullable|string|max:100',
        ]);

        $key = $validated['key'];
        $base64Input = $validated['image_data'];
        $finalUrlOrData = $base64Input;
        $mimeType = $validated['mime_type'] ?? 'image/jpeg';

        // Extract base64 if prefixed or raw
        $data = false;
        if (preg_match('/^data:image\/(\w+);base64,/', $base64Input, $type)) {
            $extFromPrefix = strtolower($type[1]);
            if ($extFromPrefix === 'png') $mimeType = 'image/png';
            elseif ($extFromPrefix === 'webp') $mimeType = 'image/webp';
            elseif (in_array($extFromPrefix, ['jpg', 'jpeg'])) $mimeType = 'image/jpeg';
            $data = substr($base64Input, strpos($base64Input, ',') + 1);
            $data = base64_decode($data);
        } else {
            // Try direct base64 decode
            $decoded = base64_decode($base64Input, true);
            if ($decoded !== false && strlen($decoded) > 50) {
                $data = $decoded;
            }
        }

        if ($data !== false) {
            $folder = public_path('uploads/interface');
            if (!file_exists($folder)) {
                if (!@mkdir($folder, 0775, true) && !is_dir($folder)) {
                    return response()->json([
                        'message' => 'Error de permisos: No se pudo crear la carpeta public/uploads/interface en el servidor.'
                    ], 500);
                }
            }

            if (!is_writable($folder)) {
                return response()->json([
                    'message' => 'Error de permisos: La carpeta public/uploads/interface no tiene permisos de escritura.'
                ], 500);
            }

            // Remove old files associated with this key
            $sanitizedKey = preg_replace('/[^a-zA-Z0-9_-]/', '_', $key);
            $oldFiles = glob($folder . '/' . $sanitizedKey . '*.*');
            if ($oldFiles) {
                foreach ($oldFiles as $oldFile) {
                    if (is_file($oldFile)) {
                        @unlink($oldFile);
                    }
                }
            }

            $convertedWebp = false;

            // Check if GD extension is loaded and functions exist
            if (function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
                $sourceImage = @imagecreatefromstring($data);
                if ($sourceImage !== false) {
                    $filename = $sanitizedKey . '_' . time() . '.webp';
                    $filePath = $folder . '/' . $filename;
                    if (@imagewebp($sourceImage, $filePath, 90)) {
                        $convertedWebp = true;
                        $mimeType = 'image/webp';
                    }
                    imagedestroy($sourceImage);
                }
            }

            if (!$convertedWebp) {
                $extension = 'jpg';
                if ($mimeType === 'image/png') {
                    $extension = 'png';
                } elseif ($mimeType === 'image/webp') {
                    $extension = 'webp';
                } elseif ($mimeType === 'image/gif') {
                    $extension = 'gif';
                } elseif ($mimeType === 'image/svg+xml') {
                    $extension = 'svg';
                }

                $filename = $sanitizedKey . '_' . time() . '.' . $extension;
                $filePath = $folder . '/' . $filename;
                file_put_contents($filePath, $data);
            }

            $finalUrlOrData = '/uploads/interface/' . $filename;
        }

        $img = InterfaceImage::updateOrCreate(
            ['key' => $key],
            [
                'image_data' => $finalUrlOrData,
                'mime_type'  => $mimeType,
            ]
        );

        Cache::forget('interface_images_cache');

        $parsedPath = parse_url($img->image_data, PHP_URL_PATH);
        $fullUrl = ($parsedPath && str_starts_with($parsedPath, '/uploads/')) ? $parsedPath : $img->image_data;

        return response()->json([
            'key'        => $img->key,
            'image_data' => $fullUrl,
            'mime_type'  => $img->mime_type,
        ], 200);
    }

    /**
     * Delete an interface image by key and remove file from disk.
     */
    public function destroy($key)
    {
        $img = InterfaceImage::where('key', $key)->first();
        if (!$img) {
            return response()->json(['message' => 'Imagen no encontrada'], 404);
        }

        if ($img->image_data && str_starts_with($img->image_data, '/uploads/')) {
            $filePath = public_path(ltrim($img->image_data, '/'));
            if (file_exists($filePath) && is_file($filePath)) {
                @unlink($filePath);
            }
        }

        $img->delete();
        Cache::forget('interface_images_cache');

        return response()->json(['message' => 'Imagen eliminada correctamente'], 200);
    }
}

