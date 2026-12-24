<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MetricUnit extends Model
{
    use HasFactory;

    protected $table = 'metric_units';

    protected $fillable = [
        'metric_id',
        'name',
        'name_en',
        'unit',
        'input_formula',
        'output_formula',
        'min_expected',
        'max_expected'
    ];

    public function metric()
    {
        return $this->belongsTo(Metric::class, 'metric_id');
    }

    public function jsonKeys()
    {
        return $this->hasMany(MetricJsonKey::class, 'metric_unit_id');
    }
}
