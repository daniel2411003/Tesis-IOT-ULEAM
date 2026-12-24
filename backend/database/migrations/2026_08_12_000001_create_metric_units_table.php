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
        // 1. Tabla metric_units
        if (!Schema::hasTable('metric_units')) {
            Schema::create('metric_units', function (Blueprint $table) {
                $table->id();
                $table->foreignId('metric_id')->constrained('metrics')->onDelete('cascade');
                $table->string('name');
                $table->string('name_en')->nullable();
                $table->string('unit');
                $table->double('min_expected')->nullable();
                $table->double('max_expected')->nullable();
                $table->timestamps();
            });
        }

        // 2. Modificar metric_json_keys para ligar a metric_units opcionalmente
        if (Schema::hasTable('metric_json_keys')) {
            Schema::table('metric_json_keys', function (Blueprint $table) {
                if (!Schema::hasColumn('metric_json_keys', 'metric_unit_id')) {
                    $table->foreignId('metric_unit_id')->nullable()->after('metric_id')->constrained('metric_units')->onDelete('cascade');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('metric_json_keys', 'metric_unit_id')) {
            Schema::table('metric_json_keys', function (Blueprint $table) {
                $table->dropForeign(['metric_unit_id']);
                $table->dropColumn('metric_unit_id');
            });
        }

        Schema::dropIfExists('metric_units');
    }
};
