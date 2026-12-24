<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            [
                'name' => 'Administrador',
                'email' => 'admin@uleam.edu.ec',
                'password' => 'admin123',
                'role' => 'Superusuario',
            ],
            [
                'name' => 'Observador',
                'email' => 'observador@uleam.edu.ec',
                'password' => 'observador123',
                'role' => 'Observador',
            ],
            [
                'name' => 'Escritor',
                'email' => 'escritor@uleam.edu.ec',
                'password' => 'escritor123',
                'role' => 'Escritor',
            ],
            [
                'name' => 'Noticiero',
                'email' => 'noticiero@uleam.edu.ec',
                'password' => 'noticiero123',
                'role' => 'Noticiero',
            ],
            [
                'name' => 'Ubicador',
                'email' => 'ubicador@uleam.edu.ec',
                'password' => 'ubicador123',
                'role' => 'Ubicador',
            ],
            [
                'name' => 'estudiante',
                'email' => 'estudiante@uleam.edu.ec',
                'password' => 'estudiante123',
                'role' => 'estudiante',
            ],
            [
                'name' => 'Editor',
                'email' => 'editor@uleam.edu.ec',
                'password' => 'editor123',
                'role' => 'Editor',
            ],
        ];

        foreach ($users as $item) {
            $roleId = Role::whereRaw('LOWER(name) = ?', [strtolower($item['role'])])->value('id') ?? 2;

            User::updateOrCreate(
                ['email' => $item['email']],
                [
                    'name' => $item['name'],
                    'password' => Hash::make($item['password']),
                    'role_id' => $roleId,
                ]
            );
        }
    }
}
