<?php

namespace App\Http\Controllers;

use App\Models\Plantilla;
use Illuminate\Http\Request;

class PlantillaController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $plantillas = Plantilla::orderBy('created_at', 'desc')->get();
        return response()->json($plantillas);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'nombre' => 'required|string|max:255',
            'descripcion' => 'nullable|string',
            'html_code' => 'required|string',
            'css_code' => 'nullable|string',
            'js_code' => 'nullable|string',
        ]);

        $plantilla = Plantilla::create($validated);

        return response()->json([
            'message' => 'Plantilla creada con éxito',
            'plantilla' => $plantilla
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        $plantilla = Plantilla::findOrFail($id);
        return response()->json($plantilla);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $id)
    {
        $plantilla = Plantilla::findOrFail($id);

        $validated = $request->validate([
            'nombre' => 'sometimes|required|string|max:255',
            'descripcion' => 'nullable|string',
            'html_code' => 'sometimes|required|string',
            'css_code' => 'nullable|string',
            'js_code' => 'nullable|string',
        ]);

        $plantilla->update($validated);

        return response()->json([
            'message' => 'Plantilla actualizada con éxito',
            'plantilla' => $plantilla
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        $plantilla = Plantilla::findOrFail($id);
        $plantilla->delete();

        return response()->json([
            'message' => 'Plantilla eliminada con éxito'
        ]);
    }
}
