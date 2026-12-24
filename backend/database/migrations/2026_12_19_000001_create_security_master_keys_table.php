<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('security_master_keys', function (Blueprint $table) {
            $table->id();
            $table->string('pin_hash');
            $table->string('birth_city_hash');
            $table->string('first_pet_hash');
            $table->string('childhood_nickname_hash');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('security_master_keys');
    }
};
