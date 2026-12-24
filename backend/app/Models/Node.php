<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Node extends Model
{
    protected $table = 'nodes';

    protected $fillable = [
        'nombre',
        'nombre_en',
        'serial_number',
        'categoria',
        'location_id',
        'estado',
        'protocolo',
        'url_api',
        'application_key',
        'api_key',
        'broker',
        'port',
        'topic_data',
        'client_id',
        'username',
        'password',
        'location_slug',
        'use_mqtt_v5',
        'is_simulated',
        'save_frequency',
        'live_frequency',
        'instability_alert_interval',
        'user_id'
    ];

    protected $casts = [
        'estado' => 'boolean',
        'use_mqtt_v5' => 'boolean',
        'is_simulated' => 'boolean'
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'location_id');
    }

    public function subvariables(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(SubvariableTemplate::class, 'node_subvariable_template', 'node_id', 'subvariable_template_id');
    }

    public function nodeSensorMetrics(): HasMany
    {
        return $this->hasMany(NodeSensorMetric::class, 'node_id');
    }

    public function lecturas(): HasMany
    {
        return $this->hasMany(Lectura::class, 'node_id');
    }

    public function latestLectura(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Lectura::class, 'node_id')->latestOfMany('created_at');
    }

    public function alerts(): HasMany
    {
        return $this->hasMany(NodeAlert::class, 'node_id');
    }

    public function getUsernameAttribute($value)
    {
        if (empty($value)) return $value;
        try {
            return \Illuminate\Support\Facades\Crypt::decryptString($value);
        } catch (\Throwable $e) {
            return $value;
        }
    }

    public function setUsernameAttribute($value)
    {
        if (empty($value)) {
            $this->attributes['username'] = null;
        } else {
            try {
                \Illuminate\Support\Facades\Crypt::decryptString($value);
                $this->attributes['username'] = $value;
            } catch (\Throwable $e) {
                $this->attributes['username'] = \Illuminate\Support\Facades\Crypt::encryptString($value);
            }
        }
    }

    public function getPasswordAttribute($value)
    {
        if (empty($value)) return $value;
        try {
            return \Illuminate\Support\Facades\Crypt::decryptString($value);
        } catch (\Throwable $e) {
            return $value;
        }
    }

    public function setPasswordAttribute($value)
    {
        if (empty($value)) {
            $this->attributes['password'] = null;
        } else {
            try {
                \Illuminate\Support\Facades\Crypt::decryptString($value);
                $this->attributes['password'] = $value;
            } catch (\Throwable $e) {
                $this->attributes['password'] = \Illuminate\Support\Facades\Crypt::encryptString($value);
            }
        }
    }
}