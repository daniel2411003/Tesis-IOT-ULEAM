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
        // 1. Eliminar columna plantilla_id de nodes si existe
        if (Schema::hasTable('nodes') && Schema::hasColumn('nodes', 'plantilla_id')) {
            Schema::table('nodes', function (Blueprint $table) {
                $table->dropForeign(['plantilla_id']);
                $table->dropColumn('plantilla_id');
            });
        }

        // 2. Agregar plantilla_id a node_sensor_metric
        if (Schema::hasTable('node_sensor_metric') && !Schema::hasColumn('node_sensor_metric', 'plantilla_id')) {
            Schema::table('node_sensor_metric', function (Blueprint $table) {
                $table->foreignId('plantilla_id')->nullable()->constrained('plantillas')->nullOnDelete();
            });
        }

        // 3. Agregar plantilla_id a metrics
        if (Schema::hasTable('metrics') && !Schema::hasColumn('metrics', 'plantilla_id')) {
            Schema::table('metrics', function (Blueprint $table) {
                $table->foreignId('plantilla_id')->nullable()->constrained('plantillas')->nullOnDelete();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('metrics') && Schema::hasColumn('metrics', 'plantilla_id')) {
            Schema::table('metrics', function (Blueprint $table) {
                $table->dropForeign(['plantilla_id']);
                $table->dropColumn('plantilla_id');
            });
        }

        if (Schema::hasTable('node_sensor_metric') && Schema::hasColumn('node_sensor_metric', 'plantilla_id')) {
            Schema::table('node_sensor_metric', function (Blueprint $table) {
                $table->dropForeign(['plantilla_id']);
                $table->dropColumn('plantilla_id');
            });
        }

        if (Schema::hasTable('nodes') && !Schema::hasColumn('nodes', 'plantilla_id')) {
            Schema::table('nodes', function (Blueprint $table) {
                $table->foreignId('plantilla_id')->nullable()->constrained('plantillas')->nullOnDelete();
            });
        }
    }
};
