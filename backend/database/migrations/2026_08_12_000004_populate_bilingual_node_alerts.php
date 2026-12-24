<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\NodeAlert;
use App\Services\TranslationService;

return new class extends Migration
{
    public function up(): void
    {
        $alerts = NodeAlert::whereNull('title_en')->orWhereNull('message_en')->get();
        foreach ($alerts as $a) {
            if (empty($a->title_en) && !empty($a->title)) {
                if (str_contains($a->title, 'Inestabilidad detectada:')) {
                    $a->title_en = str_replace('Inestabilidad detectada:', 'Instability detected:', $a->title);
                } elseif (str_contains($a->title, 'Nodo sin conexión:')) {
                    $a->title_en = str_replace('Nodo sin conexión:', 'Node offline:', $a->title);
                } else {
                    $a->title_en = TranslationService::translate($a->title, 'es', 'en') ?: $a->title;
                }
            }

            if (empty($a->message_en) && !empty($a->message)) {
                $msg = $a->message;
                if (preg_match('/^El nodo "(.*?)" \((.*?)\) presenta inestabilidad en: (.*?)\.$/s', $msg, $m)) {
                    $nodeName = $m[1];
                    $sn = $m[2];
                    $details = $m[3];
                    $detailsEn = str_replace(['fuera de rango', 'Temperatura', 'Humedad Relativa', 'Calidad del Aire', 'Humedad del Suelo'], ['out of range', 'Temperature', 'Relative Humidity', 'Air Quality', 'Soil Moisture'], $details);
                    $a->message_en = "Node \"{$nodeName}\" ({$sn}) shows instability in: {$detailsEn}.";
                } elseif (preg_match('/^El nodo "(.*?)" \((.*?)\) no ha enviado datos en los últimos (\d+) minutos\.(.*)$/s', $msg, $m)) {
                    $nodeName = $m[1];
                    $sn = $m[2];
                    $mins = $m[3];
                    $rest = $m[4];
                    $restEn = str_replace(['Última lectura:', 'Nunca'], ['Last reading:', 'Never'], $rest);
                    $a->message_en = "Node \"{$nodeName}\" ({$sn}) has not sent data in the last {$mins} minutes.{$restEn}";
                } else {
                    $a->message_en = TranslationService::translate($msg, 'es', 'en') ?: $msg;
                }
            }
            $a->save();
        }
    }

    public function down(): void
    {
    }
};
