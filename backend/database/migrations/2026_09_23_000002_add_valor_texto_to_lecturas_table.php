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
        Schema::table('lecturas', function (Blueprint $table) {
            if (!Schema::hasColumn('lecturas', 'valor_texto')) {
                $table->text('valor_texto')->nullable()->after('valor');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('lecturas', function (Blueprint $table) {
            if (Schema::hasColumn('lecturas', 'valor_texto')) {
                $table->dropColumn('valor_texto');
            }
        });
    }
};
