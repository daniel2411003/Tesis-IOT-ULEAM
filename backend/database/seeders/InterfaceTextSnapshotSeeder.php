<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class InterfaceTextSnapshotSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/interface_texts.json');
        if (!file_exists($path)) {
            return;
        }

        $items = json_decode(file_get_contents($path), true) ?: [];

        foreach ($items as $item) {
            DB::table('interface_texts')->updateOrInsert(
                ['key' => $item['key']],
                [
                    'interface_id' => $item['interface_id'],
                    'text' => $item['text'],
                    'text_en' => $item['text_en'],
                    'updated_at' => now(),
                ]
            );
        }
    }
}
