<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notification_reads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->string('notifiable_type', 40); // 'node_alert' | 'contacto'
            $table->unsignedBigInteger('notifiable_id');
            $table->timestamp('read_at')->useCurrent();

            $table->unique(['user_id', 'notifiable_type', 'notifiable_id'], 'notif_reads_unique');
            $table->index(['user_id', 'notifiable_type'], 'notif_reads_user_type_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_reads');
    }
};
