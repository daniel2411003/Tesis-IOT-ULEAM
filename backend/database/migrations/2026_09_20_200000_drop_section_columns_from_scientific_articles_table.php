<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('scientific_articles')) {
            Schema::table('scientific_articles', function (Blueprint $table) {
                $columnsToDrop = [
                    'introduccion',
                    'introduccion_en',
                    'introduccion_imagen',
                    'introduccion_imagen_descripcion',
                    'introduccion_imagen_descripcion_en',
                    'metodologia',
                    'metodologia_en',
                    'metodologia_imagen',
                    'metodologia_imagen_descripcion',
                    'metodologia_imagen_descripcion_en',
                    'resultados',
                    'resultados_en',
                    'resultados_imagen',
                    'resultados_imagen_descripcion',
                    'resultados_imagen_descripcion_en',
                    'conclusiones',
                    'conclusiones_en',
                    'conclusiones_imagen',
                    'conclusiones_imagen_descripcion',
                    'conclusiones_imagen_descripcion_en',
                    'referencias'
                ];

                $existingColumns = array_filter($columnsToDrop, fn($col) => Schema::hasColumn('scientific_articles', $col));
                if (!empty($existingColumns)) {
                    $table->dropColumn(array_values($existingColumns));
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('scientific_articles')) {
            Schema::table('scientific_articles', function (Blueprint $table) {
                $table->text('introduccion')->nullable();
                $table->text('introduccion_en')->nullable();
                $table->text('introduccion_imagen')->nullable();
                $table->text('introduccion_imagen_descripcion')->nullable();
                $table->text('introduccion_imagen_descripcion_en')->nullable();

                $table->text('metodologia')->nullable();
                $table->text('metodologia_en')->nullable();
                $table->text('metodologia_imagen')->nullable();
                $table->text('metodologia_imagen_descripcion')->nullable();
                $table->text('metodologia_imagen_descripcion_en')->nullable();

                $table->text('resultados')->nullable();
                $table->text('resultados_en')->nullable();
                $table->text('resultados_imagen')->nullable();
                $table->text('resultados_imagen_descripcion')->nullable();
                $table->text('resultados_imagen_descripcion_en')->nullable();

                $table->text('conclusiones')->nullable();
                $table->text('conclusiones_en')->nullable();
                $table->text('conclusiones_imagen')->nullable();
                $table->text('conclusiones_imagen_descripcion')->nullable();
                $table->text('conclusiones_imagen_descripcion_en')->nullable();

                $table->text('referencias')->nullable();
            });
        }
    }
};
