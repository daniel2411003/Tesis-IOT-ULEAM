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
        Schema::table('nodes', function (Blueprint $table) {
            if (!Schema::hasColumn('nodes', 'application_key')) {
                $table->string('application_key')->nullable()->after('protocolo');
            }
            if (!Schema::hasColumn('nodes', 'api_key')) {
                $table->string('api_key')->nullable()->after('application_key');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('nodes', function (Blueprint $table) {
            if (Schema::hasColumn('nodes', 'application_key')) {
                $table->dropColumn('application_key');
            }
            if (Schema::hasColumn('nodes', 'api_key')) {
                $table->dropColumn('api_key');
            }
        });
    }
};
