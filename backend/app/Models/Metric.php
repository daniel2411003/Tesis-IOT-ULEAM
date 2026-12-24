<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Metric extends Model
{
    protected $table = 'metrics';

    protected $fillable = [
        'name',
        'name_en',
        'unit',
        'base_unit',
        'symbol_image',
        'min_expected',
        'max_expected',
        'plantilla_id'
    ];

    public function plantilla(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Plantilla::class, 'plantilla_id');
    }

    public function jsonKeys(): HasMany
    {
        return $this->hasMany(MetricJsonKey::class, 'metric_id');
    }

    public function units(): HasMany
    {
        return $this->hasMany(MetricUnit::class, 'metric_id');
    }

    public function sensors(): BelongsToMany
    {
        return $this->belongsToMany(Sensor::class, 'metric_sensor', 'metric_id', 'sensor_id')
                    ->withTimestamps();
    }
}
