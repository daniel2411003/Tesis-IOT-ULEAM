<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plantilla extends Model
{
    use HasFactory;

    protected $table = 'plantillas';

    protected $fillable = [
        'nombre',
        'descripcion',
        'html_code',
        'css_code',
        'js_code'
    ];

    public function nodes(): HasMany
    {
        return $this->hasMany(Node::class, 'plantilla_id');
    }
}
