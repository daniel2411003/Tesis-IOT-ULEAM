<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            AppInterfaceSeeder::class,
            UserSeeder::class,
            MetricSeeder::class,
            InterfaceContentSeeder::class,
            CatalogSeeder::class,
            SecurityMasterKeySeeder::class,
            NodeAndArticleSeeder::class,
        ]);
    }
}
