<?php

namespace Database\Seeders;

use App\Models\SecurityMasterKey;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class SecurityMasterKeySeeder extends Seeder
{
    public function run(): void
    {
        SecurityMasterKey::updateOrCreate(
            ['id' => 1],
            [
                'pin_hash' => Hash::make('1234'),
                'birth_city_hash' => Hash::make('MANTA'),
                'first_pet_hash' => Hash::make('FIRULAYS'),
                'childhood_nickname_hash' => Hash::make('IOTULEAM'),
            ]
        );
    }
}
