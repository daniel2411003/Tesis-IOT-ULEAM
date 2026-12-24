<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE nodes ALTER COLUMN password TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN username TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN api_key TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN application_key TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN url_api TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN broker TYPE TEXT');
        DB::statement('ALTER TABLE nodes ALTER COLUMN topic_data TYPE TEXT');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('ALTER TABLE nodes ALTER COLUMN password TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN username TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN api_key TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN application_key TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN url_api TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN broker TYPE VARCHAR(255)');
        DB::statement('ALTER TABLE nodes ALTER COLUMN topic_data TYPE VARCHAR(255)');
    }
};
