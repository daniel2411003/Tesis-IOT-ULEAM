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
                if (!Schema::hasColumn('node_sensor_metric', 'metric_unit_id')) {
                    $table->foreignId('metric_unit_id')->nullable()->after('metric_id')->constrained('metric_units')->onDelete('set null');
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
                if (Schema::hasColumn('node_sensor_metric', 'metric_unit_id')) {
                    $table->dropForeign(['metric_unit_id']);
                    $table->dropColumn('metric_unit_id');
                }
            });
        }
    }
};
