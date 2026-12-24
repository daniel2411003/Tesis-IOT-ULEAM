<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Lectura extends Model
{
    protected $table = 'lecturas';

    protected $fillable = [
        'node_id',
        'subvariable_id',
        'node_sensor_metric_id',
        'valor',
        'valor_texto',
        'created_at',
        'updated_at'
    ];

    /**
     * Accesor para soportar datos de texto o crudos (ej. métrica String).
     */
    public function getValorAttribute($value)
    {
        if (isset($this->attributes['valor_texto']) && $this->attributes['valor_texto'] !== null && $this->attributes['valor_texto'] !== '') {
            return $this->attributes['valor_texto'];
        }
        return $value;
    }

    /**
     * Relación con el Nodo.
     */
    public function node(): BelongsTo
    {
        return $this->belongsTo(Node::class, 'node_id');
    }

    /**
     * Relación con la Subvariable (Métrica individual legacy).
     */
    public function subvariable(): BelongsTo
    {
        return $this->belongsTo(SubvariableTemplate::class, 'subvariable_id');
    }

    /**
     * Relación con la métrica/sensor del nodo.
     */
    public function nodeSensorMetric(): BelongsTo
    {
        return $this->belongsTo(NodeSensorMetric::class, 'node_sensor_metric_id');
    }
}
