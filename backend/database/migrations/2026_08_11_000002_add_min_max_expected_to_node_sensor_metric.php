<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('node_sensor_metric', function (Blueprint $table) {
            if (!Schema::hasColumn('node_sensor_metric', 'min_expected')) {
                $table->double('min_expected')->nullable()->after('json_key');
            }
            if (!Schema::hasColumn('node_sensor_metric', 'max_expected')) {
                $table->double('max_expected')->nullable()->after('min_expected');
            }
        });
    }

    public function down(): void
    {
        Schema::table('node_sensor_metric', function (Blueprint $table) {
            if (Schema::hasColumn('node_sensor_metric', 'min_expected')) {
                $table->dropColumn('min_expected');
            }
            if (Schema::hasColumn('node_sensor_metric', 'max_expected')) {
                $table->dropColumn('max_expected');
            }
        });
    }
};
