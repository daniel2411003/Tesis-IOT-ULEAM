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
        // 1. Tabla sensors
        Schema::create('sensors', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('brand')->nullable();
            $table->timestamps();
        });

        // 2. Tabla metrics
        Schema::create('metrics', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('unit');
            $table->string('symbol_image')->default('/symbols/default.webp');
            $table->timestamps();
        });

        // 3. Tabla metric_json_keys
        Schema::create('metric_json_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('metric_id')->constrained('metrics')->onDelete('cascade');
            $table->string('key_name');
            $table->boolean('is_standard')->default(false);
            $table->timestamps();
        });

        // 4. Tabla intermedia metric_sensor
        Schema::create('metric_sensor', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sensor_id')->constrained('sensors')->onDelete('cascade');
            $table->foreignId('metric_id')->constrained('metrics')->onDelete('cascade');
            $table->timestamps();
        });

        // 5. Tabla asignación final node_sensor_metric
        Schema::create('node_sensor_metric', function (Blueprint $table) {
            $table->id();
            $table->foreignId('node_id')->constrained('nodes')->onDelete('cascade');
            $table->foreignId('sensor_id')->constrained('sensors')->onDelete('cascade');
            $table->foreignId('metric_id')->constrained('metrics')->onDelete('cascade');
            $table->string('json_key');
            $table->timestamps();
        });

        // 6. Actualizar lecturas para incluir node_sensor_metric_id
        if (Schema::hasTable('lecturas')) {
            Schema::table('lecturas', function (Blueprint $table) {
                if (!Schema::hasColumn('lecturas', 'node_sensor_metric_id')) {
                    $table->foreignId('node_sensor_metric_id')->nullable()->constrained('node_sensor_metric')->onDelete('cascade');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('lecturas', 'node_sensor_metric_id')) {
            Schema::table('lecturas', function (Blueprint $table) {
                $table->dropForeign(['node_sensor_metric_id']);
                $table->dropColumn('node_sensor_metric_id');
            });
        }

        Schema::dropIfExists('node_sensor_metric');
        Schema::dropIfExists('metric_sensor');
        Schema::dropIfExists('metric_json_keys');
        Schema::dropIfExists('metrics');
        Schema::dropIfExists('sensors');
    }
};
