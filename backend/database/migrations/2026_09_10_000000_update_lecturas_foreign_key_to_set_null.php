<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('lecturas') && Schema::hasColumn('lecturas', 'node_sensor_metric_id')) {
            DB::statement('ALTER TABLE lecturas DROP CONSTRAINT IF EXISTS lecturas_node_sensor_metric_id_foreign;');
            DB::statement('ALTER TABLE lecturas ADD CONSTRAINT lecturas_node_sensor_metric_id_foreign FOREIGN KEY (node_sensor_metric_id) REFERENCES node_sensor_metric(id) ON DELETE SET NULL;');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('lecturas') && Schema::hasColumn('lecturas', 'node_sensor_metric_id')) {
            DB::statement('ALTER TABLE lecturas DROP CONSTRAINT IF EXISTS lecturas_node_sensor_metric_id_foreign;');
            DB::statement('ALTER TABLE lecturas ADD CONSTRAINT lecturas_node_sensor_metric_id_foreign FOREIGN KEY (node_sensor_metric_id) REFERENCES node_sensor_metric(id) ON DELETE CASCADE;');
        }
    }
};
