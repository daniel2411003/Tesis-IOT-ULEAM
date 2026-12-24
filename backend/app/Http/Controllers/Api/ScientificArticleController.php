<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ScientificArticle;
use App\Services\TranslationService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class ScientificArticleController extends Controller
{
    private function handlePdfUploadFromFile(UploadedFile $file): ?string
    {
        $folder = public_path('uploads/pdf');
        if (!file_exists($folder)) {
            mkdir($folder, 0777, true);
        }

        $filename = 'articulo_' . time() . '_' . uniqid() . '.pdf';
        $file->move($folder, $filename);

        return '/uploads/pdf/' . $filename;
    }

    private function handlePdfUploadFromBase64(?string $base64Pdf): ?string
    {
        if (!$base64Pdf) return null;

        // If it's already a path or external url, return it
        if (!str_starts_with($base64Pdf, 'data:application/pdf;base64,') &&
            !str_starts_with($base64Pdf, 'data:application/x-pdf;base64,') &&
            !str_starts_with($base64Pdf, 'data:application/octet-stream;base64,')) {
            return $base64Pdf;
        }

        $data = substr($base64Pdf, strpos($base64Pdf, ',') + 1);
        $data = base64_decode($data);
        if ($data === false) {
            return null;
        }

        $folder = public_path('uploads/pdf');
        if (!file_exists($folder)) {
            mkdir($folder, 0777, true);
        }

        $filename = 'articulo_' . time() . '_' . uniqid() . '.pdf';
        $filePath = $folder . '/' . $filename;
        file_put_contents($filePath, $data);

        return '/uploads/pdf/' . $filename;
    }

    private function normalizePdfPath(?string $path): ?string
    {
        if (!$path) return null;
        $parsed = parse_url($path, PHP_URL_PATH);
        return $parsed ? $parsed : $path;
    }

    private function deletePhysicalPdf(?string $path): void
    {
        if (!$path) return;

        $parsedPath = parse_url($path, PHP_URL_PATH);
        if ($parsedPath && str_starts_with($parsedPath, '/uploads/pdf/')) {
            $fullPath = public_path(ltrim($parsedPath, '/'));
            if (file_exists($fullPath)) {
                @unlink($fullPath);
            }
        }
    }

    private function handleImageUploadFromFile($file): ?string
    {
        $folder = public_path('uploads/articulos/portadas');
        if (!file_exists($folder)) {
            mkdir($folder, 0777, true);
        }

        $extension = strtolower($file->getClientOriginalExtension()) ?: 'webp';
        if ($extension === 'jpeg') $extension = 'jpg';
        $filename = 'portada_' . time() . '_' . uniqid() . '.' . $extension;
        $file->move($folder, $filename);

        return '/uploads/articulos/portadas/' . $filename;
    }

    private function handleImageUploadFromBase64(?string $base64Image): ?string
    {
        if (!$base64Image) return null;

        if (!preg_match('/^data:image\/([\w\+\-\.]+);base64,/', $base64Image, $type)) {
            return $base64Image;
        }

        $data = substr($base64Image, strpos($base64Image, ',') + 1);
        $data = base64_decode($data);
        if ($data === false) {
            return null;
        }

        $folder = public_path('uploads/articulos/portadas');
        if (!file_exists($folder)) {
            mkdir($folder, 0777, true);
        }

        $rawType = strtolower($type[1] ?? 'webp');
        if (str_contains($rawType, 'svg')) {
            $extension = 'svg';
        } elseif (str_contains($rawType, 'jpeg')) {
            $extension = 'jpg';
        } elseif (str_contains($rawType, 'icon')) {
            $extension = 'ico';
        } else {
            $extension = $rawType;
        }

        $filename = 'portada_' . time() . '_' . uniqid() . '.' . $extension;
        $filePath = $folder . '/' . $filename;
        file_put_contents($filePath, $data);

        return '/uploads/articulos/portadas/' . $filename;
    }

    private function deletePhysicalImage(?string $path): void
    {
        if (!$path) return;

        $parsedPath = parse_url($path, PHP_URL_PATH);
        if ($parsedPath && str_starts_with($parsedPath, '/uploads/articulos/portadas/')) {
            $fullPath = public_path(ltrim($parsedPath, '/'));
            if (file_exists($fullPath)) {
                @unlink($fullPath);
            }
        }
    }

    private function localizeArticle(ScientificArticle $article, string $lang): array
    {
        $data = $article->toArray();
        if (str_starts_with(strtolower($lang), 'en')) {
            $transFields = ['titulo'];

            foreach ($transFields as $field) {
                $fieldEn = $field . '_en';
                if (empty($article->$fieldEn) && !empty($article->$field)) {
                    $trans = TranslationService::translate($article->$field, 'es', 'en');
                    $article->$fieldEn = !empty($trans) ? $trans : $article->$field;
                }
                if (!empty($article->$fieldEn)) {
                    $data[$field] = $article->$fieldEn;
                }
            }

            if ($article->isDirty()) {
                $article->save();
            }
        }

        return $data;
    }

    public function index(Request $request)
    {
        $lang = $request->query('lang', $request->header('Accept-Language', 'es'));
        $query = ScientificArticle::query();

        if ($request->has('estado') && !empty($request->query('estado'))) {
            $query->where('estado', $request->query('estado'));
        }

        if ($request->has('search') && !empty($request->query('search'))) {
            $rawSearch = trim($request->query('search'));
            $search = mb_strtolower($rawSearch, 'UTF-8');
            $searchNoAccents = strtr($search, [
                'á'=>'a', 'é'=>'e', 'í'=>'i', 'ó'=>'o', 'ú'=>'u', 'ñ'=>'n',
                'ü'=>'u', 'Á'=>'a', 'É'=>'e', 'Í'=>'i', 'Ó'=>'o', 'Ú'=>'u', 'Ñ'=>'n'
            ]);

            $targetField = ($lang === 'en') ? 'titulo_en' : 'titulo';

            $query->where(function($q) use ($targetField, $rawSearch, $search, $searchNoAccents, $lang) {
                $q->whereRaw("LOWER({$targetField}) LIKE ?", ["%{$search}%"])
                  ->orWhereRaw("LOWER({$targetField}) LIKE ?", ["%{$searchNoAccents}%"])
                  ->orWhere($targetField, 'like', "%{$rawSearch}%");

                if ($lang === 'en') {
                    $q->orWhere(function($sub) use ($search, $searchNoAccents, $rawSearch) {
                        $sub->where(function($isNull) {
                            $isNull->whereNull('titulo_en')->orWhere('titulo_en', '');
                        })->where(function($sub2) use ($search, $searchNoAccents, $rawSearch) {
                            $sub2->whereRaw("LOWER(titulo) LIKE ?", ["%{$search}%"])
                                 ->orWhereRaw("LOWER(titulo) LIKE ?", ["%{$searchNoAccents}%"])
                                 ->orWhere('titulo', 'like', "%{$rawSearch}%");
                        });
                    });
                }
            });
        }

        if ($request->has('year') && !empty($request->query('year')) && $request->query('year') !== 'todos') {
            $year = $request->query('year');
            $query->whereYear('created_at', $year);
        }

        if ($request->has('tipo') && !empty($request->query('tipo')) && $request->query('tipo') !== 'todos') {
            $tipoVal = $request->query('tipo');
            $query->where('tipo_registro', $tipoVal);
        } elseif ($request->has('tipo_registro') && !empty($request->query('tipo_registro')) && $request->query('tipo_registro') !== 'todos') {
            $tipoVal = $request->query('tipo_registro');
            $query->where('tipo_registro', $tipoVal);
        }

        $sort = $request->query('sort', 'recientes');
        if ($sort === 'antiguos') {
            $query->orderBy('created_at', 'asc');
        } elseif ($sort === 'alfa_asc') {
            $query->orderBy('titulo', 'asc');
        } elseif ($sort === 'alfa_desc') {
            $query->orderBy('titulo', 'desc');
        } else {
            $query->orderBy('created_at', 'desc');
        }

        $version = (int)Cache::get('scientific_articles_ver', 1);
        $cacheKey = 'scientific_articles_v' . $version . '_' . ($lang ?? 'es') . '_' . md5(json_encode($request->all()));

        $articles = Cache::remember($cacheKey, 86400, function () use ($query, $request, $lang) {
            if ($request->has('per_page') || $request->has('page')) {
                $perPage = (int) $request->query('per_page', 9);
                $paginated = $query->paginate($perPage);
                $paginated->getCollection()->transform(function ($article) use ($lang) {
                    return $this->localizeArticle($article, $lang);
                });
                return $paginated->toArray();
            }

            if ($request->has('limit') && !empty($request->query('limit'))) {
                $query->limit((int)$request->query('limit'));
            }

            return $query->get()->map(function ($article) use ($lang) {
                return $this->localizeArticle($article, $lang);
            })->values()->all();
        });

        return response()->json($articles, 200);
    }

    public function getYears()
    {
        $version = (int)Cache::get('scientific_articles_ver', 1);
        $years = Cache::remember('scientific_articles_years_v' . $version, 86400, function () {
            $driver = DB::connection()->getDriverName();
            $rawYear = match ($driver) {
                'pgsql' => 'EXTRACT(YEAR FROM created_at)::integer as year',
                'sqlite' => 'cast(strftime("%Y", created_at) as integer) as year',
                default => 'YEAR(created_at) as year',
            };

            return ScientificArticle::where('estado', 'Publicado')
                ->whereNotNull('created_at')
                ->selectRaw($rawYear)
                ->distinct()
                ->orderBy('year', 'desc')
                ->pluck('year')
                ->filter()
                ->map(fn($y) => (int)$y)
                ->values()
                ->all();
        });

        return response()->json($years, 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'titulo' => 'required|string',
            'autores' => 'required|string',
            'revista' => 'nullable|string',
            'lugar' => 'required|string|max:120',
            'anio' => 'required|digits:4',
            'imagen_portada' => 'nullable|string',
            'archivo_portada' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif,svg,bmp,jfif,avif,ico,tiff,tif,heic,heif|max:51200',
            'portada_base64' => 'nullable|string',
            'url_pdf' => 'nullable|string',
            'archivo_pdf' => 'nullable|file|mimes:pdf|max:51200',
            'pdf_base64' => 'nullable|string',
            'estado' => 'required|string',
            'tipo_registro' => 'nullable|string'
        ]);

        if ($request->hasFile('archivo_portada')) {
            $validated['imagen_portada'] = $this->handleImageUploadFromFile($request->file('archivo_portada'));
        } elseif (!empty($validated['portada_base64'])) {
            $uploadedImg = $this->handleImageUploadFromBase64($validated['portada_base64']);
            if ($uploadedImg) {
                $validated['imagen_portada'] = $uploadedImg;
            }
        }
        unset($validated['archivo_portada'], $validated['portada_base64']);

        if ($request->hasFile('archivo_pdf')) {
            $validated['url_pdf'] = $this->handlePdfUploadFromFile($request->file('archivo_pdf'));
        } elseif (!empty($validated['pdf_base64'])) {
            $uploadedPath = $this->handlePdfUploadFromBase64($validated['pdf_base64']);
            if ($uploadedPath) {
                $validated['url_pdf'] = $uploadedPath;
            }
        }
        unset($validated['archivo_pdf'], $validated['pdf_base64']);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $transFields = ['titulo'];

        foreach ($transFields as $field) {
            if (!empty($validated[$field])) {
                if ($isEn) {
                    $validated[$field . '_en'] = $validated[$field];
                    $translatedEs = TranslationService::translate($validated[$field], 'en', 'es');
                    $validated[$field] = !empty($translatedEs) ? $translatedEs : $validated[$field];
                } else {
                    $translatedEn = TranslationService::translate($validated[$field], 'es', 'en');
                    $validated[$field . '_en'] = !empty($translatedEn) ? $translatedEn : $validated[$field];
                }
            }
        }

        $article = ScientificArticle::create($validated);
        $this->invalidateCache();

        return response()->json($this->localizeArticle($article, $lang), 201);
    }

    public function show(Request $request, $id)
    {
        $article = ScientificArticle::findOrFail($id);
        $lang = $request->query('lang', $request->header('Accept-Language', 'es'));
        return response()->json($this->localizeArticle($article, $lang), 200);
    }

    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'titulo' => 'required|string',
            'autores' => 'required|string',
            'revista' => 'nullable|string',
            'lugar' => 'required|string|max:120',
            'anio' => 'required|digits:4',
            'imagen_portada' => 'nullable|string',
            'archivo_portada' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif,svg,bmp,jfif,avif,ico,tiff,tif,heic,heif|max:51200',
            'portada_base64' => 'nullable|string',
            'eliminar_portada' => 'nullable',
            'url_pdf' => 'nullable|string',
            'archivo_pdf' => 'nullable|file|mimes:pdf|max:51200',
            'pdf_base64' => 'nullable|string',
            'estado' => 'required|string',
            'tipo_registro' => 'nullable|string'
        ]);

        $article = ScientificArticle::findOrFail($id);
        $oldPdfNorm = $this->normalizePdfPath($article->url_pdf);
        $oldImgNorm = $this->normalizePdfPath($article->imagen_portada);

        // Portada handling
        if ($request->boolean('eliminar_portada') || $request->input('eliminar_portada') === 'true' || $request->input('eliminar_portada') === '1') {
            if ($oldImgNorm) {
                $this->deletePhysicalImage($oldImgNorm);
            }
            $validated['imagen_portada'] = null;
        } elseif ($request->hasFile('archivo_portada')) {
            $newImg = $this->handleImageUploadFromFile($request->file('archivo_portada'));
            if ($newImg) {
                if ($oldImgNorm && $oldImgNorm !== $newImg) {
                    $this->deletePhysicalImage($oldImgNorm);
                }
                $validated['imagen_portada'] = $newImg;
            }
        } elseif (!empty($validated['portada_base64'])) {
            $newImg = $this->handleImageUploadFromBase64($validated['portada_base64']);
            if ($newImg) {
                if ($oldImgNorm && $oldImgNorm !== $newImg) {
                    $this->deletePhysicalImage($oldImgNorm);
                }
                $validated['imagen_portada'] = $newImg;
            }
        }
        unset($validated['archivo_portada'], $validated['portada_base64'], $validated['eliminar_portada']);

        if ($request->hasFile('archivo_pdf')) {
            $validated['url_pdf'] = $this->handlePdfUploadFromFile($request->file('archivo_pdf'));
        } elseif (!empty($validated['pdf_base64'])) {
            $uploadedPath = $this->handlePdfUploadFromBase64($validated['pdf_base64']);
            if ($uploadedPath) {
                $validated['url_pdf'] = $uploadedPath;
            }
        }
        unset($validated['archivo_pdf'], $validated['pdf_base64']);

        if (array_key_exists('url_pdf', $validated)) {
            $newPdfNorm = $this->normalizePdfPath($validated['url_pdf']);
            if ($oldPdfNorm && $oldPdfNorm !== $newPdfNorm) {
                $stillUsed = ScientificArticle::where('id', '!=', $id)
                    ->where('url_pdf', $oldPdfNorm)
                    ->exists();
                if (!$stillUsed) {
                    $this->deletePhysicalPdf($oldPdfNorm);
                }
            }
        }

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $transFields = ['titulo'];

        foreach ($transFields as $field) {
            if (!empty($validated[$field])) {
                if ($isEn) {
                    $validated[$field . '_en'] = $validated[$field];
                    $translatedEs = TranslationService::translate($validated[$field], 'en', 'es');
                    $validated[$field] = !empty($translatedEs) ? $translatedEs : $validated[$field];
                } else {
                    $translatedEn = TranslationService::translate($validated[$field], 'es', 'en');
                    $validated[$field . '_en'] = !empty($translatedEn) ? $translatedEn : $validated[$field];
                }
            }
        }

        $article->update($validated);
        $this->invalidateCache();

        return response()->json($this->localizeArticle($article, $lang), 200);
    }

    public function truncateAll()
    {
        try {
            DB::beginTransaction();

            $driver = DB::getDriverName();

            if (Schema::hasTable('scientific_articles')) {
                DB::table('scientific_articles')->delete();
            }

            if ($driver === 'pgsql') {
                try {
                    DB::statement("SELECT setval(pg_get_serial_sequence('scientific_articles', 'id'), 1, false);");
                } catch (\Throwable $ignored) {
                    try {
                        DB::statement("ALTER SEQUENCE IF EXISTS scientific_articles_id_seq RESTART WITH 1;");
                    } catch (\Throwable $ignored2) {}
                }
            } elseif ($driver === 'mysql') {
                try {
                    DB::statement("ALTER TABLE `scientific_articles` AUTO_INCREMENT = 1;");
                } catch (\Throwable $ignored) {}
            } elseif ($driver === 'sqlite') {
                try {
                    DB::statement("DELETE FROM sqlite_sequence WHERE name = 'scientific_articles';");
                } catch (\Throwable $ignored) {}
            }

            DB::commit();

            // Limpiar archivos físicos de PDF
            $pdfDir = public_path('uploads/pdf');
            if (file_exists($pdfDir) && is_dir($pdfDir)) {
                $files = glob($pdfDir . '/*');
                foreach ($files as $file) {
                    if (is_file($file)) {
                        @unlink($file);
                    }
                }
            }

            // Limpiar imágenes físicas de portadas
            $portadasDir = public_path('uploads/portadas');
            if (file_exists($portadasDir) && is_dir($portadasDir)) {
                $files = glob($portadasDir . '/*');
                foreach ($files as $file) {
                    if (is_file($file)) {
                        @unlink($file);
                    }
                }
            }

            $this->invalidateCache();

            return response()->json([
                'success' => true,
                'message' => 'Todos los artículos científicos y sus archivos han sido eliminados correctamente.'
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error en truncateAll de ScientificArticleController: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'error'   => 'Error al vaciar artículos científicos: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        if (!is_array($ids) || count($ids) === 0) {
            return response()->json([
                'success' => false,
                'error'   => 'No se especificaron artículos para eliminar.'
            ], 200);
        }

        $articles = ScientificArticle::whereIn('id', $ids)->get();
        foreach ($articles as $article) {
            $norm = $this->normalizePdfPath($article->url_pdf);
            if ($norm) {
                $stillUsed = ScientificArticle::whereNotIn('id', $ids)
                    ->where('url_pdf', $norm)
                    ->exists();
                if (!$stillUsed) {
                    $this->deletePhysicalPdf($norm);
                }
            }

            $imgNorm = $this->normalizePdfPath($article->imagen_portada);
            if ($imgNorm) {
                $stillUsedImg = ScientificArticle::whereNotIn('id', $ids)
                    ->where('imagen_portada', $imgNorm)
                    ->exists();
                if (!$stillUsedImg) {
                    $this->deletePhysicalImage($imgNorm);
                }
            }

            $article->delete();
        }

        $this->invalidateCache();

        return response()->json([
            'success' => true,
            'message' => 'Artículos seleccionados eliminados correctamente.'
        ]);
    }

    public function destroy($id)
    {
        $article = ScientificArticle::findOrFail($id);

        $norm = $this->normalizePdfPath($article->url_pdf);
        if ($norm) {
            $stillUsed = ScientificArticle::where('id', '!=', $id)
                ->where('url_pdf', $norm)
                ->exists();
            if (!$stillUsed) {
                $this->deletePhysicalPdf($norm);
            }
        }

        $imgNorm = $this->normalizePdfPath($article->imagen_portada);
        if ($imgNorm) {
            $stillUsedImg = ScientificArticle::where('id', '!=', $id)
                ->where('imagen_portada', $imgNorm)
                ->exists();
            if (!$stillUsedImg) {
                $this->deletePhysicalImage($imgNorm);
            }
        }

        $article->delete();
        $this->invalidateCache();

        return response()->json(['message' => 'Artículo científico eliminado correctamente.'], 200);
    }

    private function invalidateCache(): void
    {
        if (!Cache::has('scientific_articles_ver')) {
            Cache::put('scientific_articles_ver', 1, 86400 * 365);
        }
        Cache::increment('scientific_articles_ver');
    }
}
