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
        if (Schema::hasTable('sensors')) {
            Schema::table('sensors', function (Blueprint $table) {
                if (!Schema::hasColumn('sensors', 'name_en')) {
                    $table->string('name_en')->nullable()->after('name');
                }
            });
        }

        if (Schema::hasTable('metrics')) {
            Schema::table('metrics', function (Blueprint $table) {
                if (!Schema::hasColumn('metrics', 'name_en')) {
                    $table->string('name_en')->nullable()->after('name');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('sensors', 'name_en')) {
            Schema::table('sensors', function (Blueprint $table) {
                $table->dropColumn('name_en');
            });
        }

        if (Schema::hasColumn('metrics', 'name_en')) {
            Schema::table('metrics', function (Blueprint $table) {
                $table->dropColumn('name_en');
            });
        }
    }
};
