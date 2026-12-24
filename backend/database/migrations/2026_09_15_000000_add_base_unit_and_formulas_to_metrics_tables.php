<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Agregar base_unit a la tabla metrics
        if (Schema::hasTable('metrics')) {
            Schema::table('metrics', function (Blueprint $table) {
                if (!Schema::hasColumn('metrics', 'base_unit')) {
                    $table->string('base_unit')->nullable()->after('unit');
                }
            });
        }

        // 2. Agregar input_formula y output_formula a la tabla metric_units
        if (Schema::hasTable('metric_units')) {
            Schema::table('metric_units', function (Blueprint $table) {
                if (!Schema::hasColumn('metric_units', 'input_formula')) {
                    $table->text('input_formula')->nullable()->after('unit');
                }
                if (!Schema::hasColumn('metric_units', 'output_formula')) {
                    $table->text('output_formula')->nullable()->after('input_formula');
                }
            });
        }

        // 3. Compatibilidad con tablas plantilla legacy si existen
        if (Schema::hasTable('metric_templates')) {
            Schema::table('metric_templates', function (Blueprint $table) {
                if (!Schema::hasColumn('metric_templates', 'base_unit')) {
                    $table->string('base_unit')->nullable();
                }
            });
        }

        if (Schema::hasTable('subvariable_templates')) {
            Schema::table('subvariable_templates', function (Blueprint $table) {
                if (!Schema::hasColumn('subvariable_templates', 'input_formula')) {
                    $table->text('input_formula')->nullable();
                }
                if (!Schema::hasColumn('subvariable_templates', 'output_formula')) {
                    $table->text('output_formula')->nullable();
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('metrics') && Schema::hasColumn('metrics', 'base_unit')) {
            Schema::table('metrics', function (Blueprint $table) {
                $table->dropColumn('base_unit');
            });
        }

        if (Schema::hasTable('metric_units')) {
            Schema::table('metric_units', function (Blueprint $table) {
                if (Schema::hasColumn('metric_units', 'input_formula')) {
                    $table->dropColumn('input_formula');
                }
                if (Schema::hasColumn('metric_units', 'output_formula')) {
                    $table->dropColumn('output_formula');
                }
            });
        }

        if (Schema::hasTable('metric_templates') && Schema::hasColumn('metric_templates', 'base_unit')) {
            Schema::table('metric_templates', function (Blueprint $table) {
                $table->dropColumn('base_unit');
            });
        }

        if (Schema::hasTable('subvariable_templates')) {
            Schema::table('subvariable_templates', function (Blueprint $table) {
                if (Schema::hasColumn('subvariable_templates', 'input_formula')) {
                    $table->dropColumn('input_formula');
                }
                if (Schema::hasColumn('subvariable_templates', 'output_formula')) {
                    $table->dropColumn('output_formula');
                }
            });
        }
    }
};
