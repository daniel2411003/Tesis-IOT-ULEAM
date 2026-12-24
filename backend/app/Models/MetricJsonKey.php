<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MetricJsonKey extends Model
{
    protected $table = 'metric_json_keys';

    protected $fillable = [
        'metric_id',
        'metric_unit_id',
        'key_name',
        'is_standard'
    ];

    protected $casts = [
        'is_standard' => 'boolean'
    ];

    public function metric(): BelongsTo
    {
        return $this->belongsTo(Metric::class, 'metric_id');
    }

    public function metricUnit(): BelongsTo
    {
        return $this->belongsTo(MetricUnit::class, 'metric_unit_id');
    }
}
