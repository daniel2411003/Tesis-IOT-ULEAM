<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class NodeSensorMetric extends Model
{
    protected $table = 'node_sensor_metric';

    protected $fillable = [
        'node_id',
        'sensor_id',
        'metric_id',
        'metric_unit_id',
        'source_unit',
        'json_key',
        'subtopic',
        'alias',
        'description',
        'min_expected',
        'max_expected',
        'plantilla_id',
        'is_simulated'
    ];

    protected $casts = [
        'is_simulated' => 'boolean',
    ];

    public function node(): BelongsTo
    {
        return $this->belongsTo(Node::class, 'node_id');
    }

    public function plantilla(): BelongsTo
    {
        return $this->belongsTo(Plantilla::class, 'plantilla_id');
    }

    public function sensor(): BelongsTo
    {
        return $this->belongsTo(Sensor::class, 'sensor_id');
    }

    public function metric(): BelongsTo
    {
        return $this->belongsTo(Metric::class, 'metric_id');
    }

    public function metricUnit(): BelongsTo
    {
        return $this->belongsTo(MetricUnit::class, 'metric_unit_id');
    }

    public function lecturas(): HasMany
    {
        return $this->hasMany(Lectura::class, 'node_sensor_metric_id');
    }

    public function latestLectura(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Lectura::class, 'node_sensor_metric_id')->latestOfMany('created_at');
    }
}
