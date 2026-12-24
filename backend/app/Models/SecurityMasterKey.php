<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SecurityMasterKey extends Model
{
    protected $table = 'security_master_keys';

    protected $fillable = [
        'pin_hash',
        'birth_city_hash',
        'first_pet_hash',
        'childhood_nickname_hash',
    ];
}
