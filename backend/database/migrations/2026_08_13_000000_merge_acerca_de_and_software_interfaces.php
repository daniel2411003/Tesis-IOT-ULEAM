<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Reasignar cualquier texto de la interfaz 7 a la interfaz 6
        DB::table('interface_texts')
            ->where('interface_id', 7)
            ->update(['interface_id' => 6]);

        // 2. Actualizar la interfaz 6 para usar las rutas oficial /es/software y /en/software
        DB::table('app_interfaces')
            ->where('id', 6)
            ->update([
                'name'        => 'Acerca de Nosotros / Software',
                'name_es'     => 'Acerca de Nosotros / Software',
                'name_en'     => 'About Us / Software',
                'path'        => '/es/software',
                'path_es'     => '/es/software',
                'path_en'     => '/en/software',
                'description' => 'Información sobre el equipo, arquitectura e infraestructura del proyecto'
            ]);

        // 3. Eliminar la interfaz redundante 7
        DB::table('app_interfaces')
            ->where('id', 7)
            ->delete();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // No es necesario revertir
    }
};
