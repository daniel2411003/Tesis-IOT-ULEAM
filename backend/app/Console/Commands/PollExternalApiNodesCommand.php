<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Node;
use App\Services\ExternalApiIngestionService;

class PollExternalApiNodesCommand extends Command
{
    /**
     * El nombre y firma del comando en consola.
     *
     * @var string
     */
    protected $signature = 'node:poll-external-api {node_id? : ID opcional del nodo a consultar}';

    /**
     * La descripción del comando.
     *
     * @var string
     */
    protected $description = 'Consulta las APIs REST externas de nodos registrados (ej. Ambient Weather) e ingesta sus lecturas con conversión de unidades';

    /**
     * Ejecuta el comando de consola.
     */
    public function handle()
    {
        $nodeId = $this->argument('node_id');

        if ($nodeId) {
            $node = Node::find($nodeId);
            if (!$node) {
                $this->error("Nodo con ID {$nodeId} no encontrado.");
                return 1;
            }
            $this->info("Consultando API REST para el nodo: {$node->nombre} ({$node->serial_number})...");
            $res = ExternalApiIngestionService::pollNode($node);
            $this->info("Resultado: " . json_encode($res));
            return 0;
        }

        $apiNodes = Node::where('protocolo', 'api_rest')
            ->where('estado', true)
            ->whereNotNull('url_api')
            ->get();

        if ($apiNodes->isEmpty()) {
            $this->info("No hay nodos API REST activos configurados con URL API.");
            return 0;
        }

        $this->info("Encontrados {$apiNodes->count()} nodos API REST para consultar.");

        foreach ($apiNodes as $node) {
            $this->info(" -> Consultando nodo: {$node->nombre} ({$node->serial_number}) - URL: {$node->url_api}");
            $res = ExternalApiIngestionService::pollNode($node);
            $this->line("    Estado: " . ($res['status'] ?? 'unknown') . " | Lecturas: " . ($res['readings_processed'] ?? 0));
        }

        $this->info("Proceso de polling finalizado.");
        return 0;
    }
}
