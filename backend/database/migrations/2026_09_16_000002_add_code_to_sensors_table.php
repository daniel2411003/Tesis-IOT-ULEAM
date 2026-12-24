<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('sensors', function (Blueprint $table) {
            $table->string('code')->nullable()->unique()->after('name');
        });

        // Generar códigos únicos para los registros existentes que no tengan código
        $sensors = DB::table('sensors')->whereNull('code')->get();
        foreach ($sensors as $sensor) {
            $baseSlug = Str::slug($sensor->name ?? 'SEN');
            $cleanPrefix = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $baseSlug), 0, 5));
            if (empty($cleanPrefix)) {
                $cleanPrefix = 'SEN';
            }

            do {
                $random = strtoupper(Str::random(4));
                $code = "{$cleanPrefix}-{$random}";
                $exists = DB::table('sensors')->where('code', $code)->exists();
            } while ($exists);

            DB::table('sensors')->where('id', $sensor->id)->update(['code' => $code]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sensors', function (Blueprint $table) {
            $table->dropColumn('code');
        });
    }
};
