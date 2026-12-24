<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Node;
use App\Services\TranslationService;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    private function localizeCategory(Category $category, string $lang): array
    {
        $data = $category->toArray();
        $data['nombre_es'] = $category->nombre;
        $data['nombre_en'] = !empty($category->nombre_en) ? $category->nombre_en : $category->nombre;

        if (str_starts_with(strtolower($lang), 'en')) {
            if (empty($category->nombre_en) && !empty($category->nombre)) {
                $category->nombre_en = TranslationService::translate($category->nombre, 'es', 'en');
                $category->save();
                $data['nombre_en'] = $category->nombre_en;
            }
            $data['nombre'] = !empty($category->nombre_en) ? $category->nombre_en : $category->nombre;
        }
        return $data;
    }

    public function count()
    {
        $count = \Illuminate\Support\Facades\Cache::remember('categories_count', 86400, fn() => Category::count());
        return response()->json(['count' => $count]);
    }

    public function nodosCount()
    {
        $counts = \Illuminate\Support\Facades\Cache::remember('categories_nodos_counts', 86400, function () {
            $nodes = \App\Models\Node::all();
            $categories = Category::all();
            $counts = [];

            foreach ($categories as $cat) {
                $catName = strtolower(trim($cat->nombre));
                $catEn = !empty($cat->nombre_en) ? strtolower(trim($cat->nombre_en)) : '';
                $catEs = !empty($cat->nombre_es) ? strtolower(trim($cat->nombre_es)) : '';

                $count = $nodes->filter(function ($n) use ($catName, $catEn, $catEs) {
                    if (!$n->estado) return false;
                    $nCat = strtolower(trim($n->categoria ?? ''));
                    return $nCat === $catName || ($catEn && $nCat === $catEn) || ($catEs && $nCat === $catEs);
                })->count();

                $counts[$cat->id] = $count;
                $counts[$cat->nombre] = $count;
                if (!empty($cat->nombre_es)) $counts[$cat->nombre_es] = $count;
                if (!empty($cat->nombre_en)) $counts[$cat->nombre_en] = $count;
            }

            return $counts;
        });

        return response()->json(['counts' => $counts], 200);
    }

    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $cacheKey = 'categories_index_' . (str_starts_with($lang, 'en') ? 'en' : 'es');
        $categories = \Illuminate\Support\Facades\Cache::remember($cacheKey, 86400, function () use ($lang) {
            return Category::all()->map(function ($category) use ($lang) {
                return $this->localizeCategory($category, $lang);
            })->values()->all();
        });
        return response()->json($categories, 200);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nombre' => 'required|string|unique:categories,nombre',
            'color' => 'required|string',
            'colorHex' => 'required|string',
        ]);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        if ($isEn) {
            $validated['nombre_en'] = $validated['nombre'];
            $translatedEs = TranslationService::translate($validated['nombre'], 'en', 'es');
            $validated['nombre'] = !empty($translatedEs) ? $translatedEs : $validated['nombre'];
        } else {
            $validated['nombre_en'] = TranslationService::translate($validated['nombre'], 'es', 'en');
        }

        $category = Category::create($validated);
        $this->clearCategoryCache();

        return response()->json($this->localizeCategory($category, $lang), 201);
    }

    public function show(Request $request, $id)
    {
        $category = Category::findOrFail($id);
        $lang = $request->query('lang', $request->header('Accept-Language', 'es'));
        return response()->json($this->localizeCategory($category, $lang), 200);
    }

    public function update(Request $request, $id)
    {
        $category = Category::findOrFail($id);

        $validated = $request->validate([
            'nombre' => 'required|string|unique:categories,nombre,' . $id,
            'color' => 'required|string',
            'colorHex' => 'required|string',
        ]);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        if ($isEn) {
            $validated['nombre_en'] = $validated['nombre'];
            $translatedEs = TranslationService::translate($validated['nombre'], 'en', 'es');
            $validated['nombre'] = !empty($translatedEs) ? $translatedEs : $validated['nombre'];
        } else {
            $validated['nombre_en'] = TranslationService::translate($validated['nombre'], 'es', 'en');
        }

        $category->update($validated);
        $this->clearCategoryCache();

        return response()->json($this->localizeCategory($category, $lang), 200);
    }

    public function destroy($id)
    {
        $category = Category::findOrFail($id);

        $names = array_filter([$category->nombre, $category->nombre_en, $category->nombre_es]);
        $linkedNodes = Node::where(function($q) use ($names) {
            foreach ($names as $name) {
                if (!empty($name)) {
                    $q->orWhereRaw('LOWER(categoria) = ?', [mb_strtolower(trim($name), 'UTF-8')]);
                }
            }
        })->pluck('nombre')->unique()->toArray();

        if (count($linkedNodes) > 0) {
            $nodeNames = implode(', ', array_slice($linkedNodes, 0, 3));
            if (count($linkedNodes) > 3) $nodeNames .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se puede eliminar la categoría '{$category->nombre}' porque está siendo utilizada por uno o más nodos ({$nodeNames})."
            ], 200);
        }

        $category->delete();
        $this->clearCategoryCache();

        return response()->json(['success' => true, 'message' => 'Categoría eliminada con éxito.'], 200);
    }

    private function clearCategoryCache(): void
    {
        \Illuminate\Support\Facades\Cache::forget('categories_count');
        \Illuminate\Support\Facades\Cache::forget('categories_nodos_counts');
        \Illuminate\Support\Facades\Cache::forget('categories_index_es');
        \Illuminate\Support\Facades\Cache::forget('categories_index_en');
    }
}
