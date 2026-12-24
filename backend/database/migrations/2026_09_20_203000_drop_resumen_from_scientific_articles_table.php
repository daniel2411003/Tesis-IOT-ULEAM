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
                $cols = ['resumen', 'resumen_en'];
                $existing = array_filter($cols, fn($c) => Schema::hasColumn('scientific_articles', $c));
                if (!empty($existing)) {
                    $table->dropColumn(array_values($existing));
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
                $table->text('resumen')->nullable();
                $table->text('resumen_en')->nullable();
            });
        }
    }
};
