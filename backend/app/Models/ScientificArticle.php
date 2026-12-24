<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ScientificArticle extends Model
{
    protected $table = 'scientific_articles';

    protected $fillable = [
        'titulo',
        'titulo_en',
        'autores',
        'revista',
        'lugar',
        'anio',
        'imagen_portada',
        'url_pdf',
        'estado',
        'tipo_registro'
    ];
}
