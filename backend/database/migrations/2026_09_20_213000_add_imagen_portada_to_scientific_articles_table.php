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
                if (!Schema::hasColumn('scientific_articles', 'imagen_portada')) {
                    $table->string('imagen_portada')->nullable()->after('revista');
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
                if (Schema::hasColumn('scientific_articles', 'imagen_portada')) {
                    $table->dropColumn('imagen_portada');
                }
            });
        }
    }
};
