<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        foreach (array (
  0 => 
  array (
    'id' => 1,
    'name' => 'Superusuario',
    'description' => 'Rol principal con acceso total al sistema',
    'color' => '#10b981',
    'level_permission' => 10,
    'created_at' => '2026-08-03 14:48:48',
    'updated_at' => '2026-08-03 18:03:09',
    'name_en' => 'Superuser',
    'description_en' => 'Primary role with full system access',
  ),
  1 => 
  array (
    'id' => 4,
    'name' => 'Observador',
    'description' => 'Puede observar el monitor en vivo e histórico agregado administrativo.',
    'color' => '#9d00ff',
    'level_permission' => 1,
    'created_at' => '2026-08-04 08:39:00',
    'updated_at' => '2026-09-21 22:05:23',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
  2 => 
  array (
    'id' => 3,
    'name' => 'Escritor',
    'description' => 'Usuario con la posibilidad de crear y/o editar artículos.',
    'color' => '#3b82f6',
    'level_permission' => 2,
    'created_at' => '2026-08-04 08:38:04',
    'updated_at' => '2026-09-21 22:05:23',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
  3 => 
  array (
    'id' => 5,
    'name' => 'Noticiero',
    'description' => 'Encargado de las noticias',
    'color' => '#000000',
    'level_permission' => 2,
    'created_at' => '2026-08-04 08:56:19',
    'updated_at' => '2026-09-21 22:05:23',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
  4 => 
  array (
    'id' => 2,
    'name' => 'Editor',
    'description' => 'Editor de interfaces!',
    'color' => '#2fff00',
    'level_permission' => 2,
    'created_at' => '2026-08-04 07:46:14',
    'updated_at' => '2026-09-21 22:05:23',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
  5 => 
  array (
    'id' => 6,
    'name' => 'Ubicador',
    'description' => 'Ubicador',
    'color' => '#f00a47',
    'level_permission' => 2,
    'created_at' => '2026-08-07 03:59:04',
    'updated_at' => '2026-09-21 22:05:23',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
  6 => 
  array (
    'id' => 7,
    'name' => 'estudiante',
    'description' => 'Propietario del nodo',
    'color' => '#3b82f6',
    'level_permission' => 2,
    'created_at' => '2026-12-15 21:02:50',
    'updated_at' => '2026-12-15 21:02:50',
    'name_en' => NULL,
    'description_en' => NULL,
  ),
) as $row) {
            DB::table('roles')->updateOrInsert(['id' => $row['id']], $row);
        }
    }
}
