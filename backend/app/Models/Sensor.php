<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Sensor extends Model
{
    protected $table = 'sensors';

    protected $fillable = [
        'name',
        'name_en',
        'code',
        'description',
        'brand',
        'image'
    ];

    public function metrics(): BelongsToMany
    {
        return $this->belongsToMany(Metric::class, 'metric_sensor', 'sensor_id', 'metric_id')
                    ->withTimestamps();
    }

    public function nodeSensorMetrics(): HasMany
    {
        return $this->hasMany(NodeSensorMetric::class, 'sensor_id');
    }
}
