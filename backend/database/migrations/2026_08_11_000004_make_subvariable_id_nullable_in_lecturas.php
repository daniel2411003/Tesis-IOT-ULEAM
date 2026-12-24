<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('lecturas') && Schema::hasColumn('lecturas', 'subvariable_id')) {
            DB::statement("ALTER TABLE lecturas ALTER COLUMN subvariable_id DROP NOT NULL;");
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('lecturas') && Schema::hasColumn('lecturas', 'subvariable_id')) {
            DB::statement("ALTER TABLE lecturas ALTER COLUMN subvariable_id SET NOT NULL;");
        }
    }
};
