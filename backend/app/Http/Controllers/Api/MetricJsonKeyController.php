<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MetricJsonKey;
use App\Models\Metric;
use Illuminate\Http\Request;

class MetricJsonKeyController extends Controller
{
    public function index(Request $request)
    {
        $keys = MetricJsonKey::select('id', 'metric_id', 'metric_unit_id', 'key_name', 'is_standard')
            ->orderBy('key_name', 'asc')
            ->get();
        return response()->json($keys);
    }

    public function store(Request $request)
    {
        $request->validate([
            'metric_id'      => 'required|exists:metrics,id',
            'metric_unit_id' => 'nullable|exists:metric_units,id',
            'key_name'       => 'required|string|max:100',
            'is_standard'    => 'nullable|boolean'
        ]);

        $keyName = trim($request->key_name);
        $keyName = preg_replace('/\s+/', '_', $keyName);
        $keyName = preg_replace('/[^a-zA-Z0-9_.\-]/', '', $keyName);

        $unitId = $request->metric_unit_id;

        $jsonKey = MetricJsonKey::where('metric_id', $request->metric_id)
            ->whereRaw('LOWER(key_name) = ?', [strtolower($keyName)])
            ->first();

        if ($jsonKey) {
            $jsonKey->update([
                'key_name' => $keyName,
                'metric_unit_id' => $unitId ?: $jsonKey->metric_unit_id
            ]);
        } else {
            $jsonKey = MetricJsonKey::create([
                'metric_id'      => $request->metric_id,
                'metric_unit_id' => $unitId,
                'key_name'       => $keyName,
                'is_standard'    => $request->boolean('is_standard', false)
            ]);
        }

        return response()->json($jsonKey, 201);
    }

    /**
     * Set a specific key as the standard for its metric.
     * All other keys for the same metric become non-standard.
     */
    public function setStandard(Request $request, $id)
    {
        $jsonKey = MetricJsonKey::findOrFail($id);

        // Unset all standards for this metric
        MetricJsonKey::where('metric_id', $jsonKey->metric_id)
            ->update(['is_standard' => false]);

        // Set this one as standard
        $jsonKey->update(['is_standard' => true]);

        $jsonKey->refresh();
        return response()->json($jsonKey);
    }

    /**
     * Delete a json key.
     */
    public function destroy($id)
    {
        $jsonKey = MetricJsonKey::findOrFail($id);
        $jsonKey->delete();
        return response()->json(['message' => 'Clave eliminada correctamente.']);
    }
}

