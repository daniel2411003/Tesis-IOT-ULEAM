<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationRead extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'notifiable_type',
        'notifiable_id',
        'read_at',
        'is_hidden',
    ];
}
