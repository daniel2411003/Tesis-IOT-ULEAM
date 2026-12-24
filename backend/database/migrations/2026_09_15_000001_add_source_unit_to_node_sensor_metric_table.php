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
        if (Schema::hasTable('node_sensor_metric')) {
            Schema::table('node_sensor_metric', function (Blueprint $table) {
                if (!Schema::hasColumn('node_sensor_metric', 'source_unit')) {
                    $table->string('source_unit')->nullable()->default('Normal')->after('metric_unit_id');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('node_sensor_metric')) {
            Schema::table('node_sensor_metric', function (Blueprint $table) {
                if (Schema::hasColumn('node_sensor_metric', 'source_unit')) {
                    $table->dropColumn('source_unit');
                }
            });
        }
    }
};
