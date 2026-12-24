<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('scientific_articles', function (Blueprint $table) {
            $table->string('lugar', 120)->nullable()->after('institution');
            $table->string('anio', 10)->nullable()->after('lugar');
        });
    }

    public function down(): void
    {
        Schema::table('scientific_articles', function (Blueprint $table) {
            $table->dropColumn(['lugar', 'anio']);
        });
    }
};
