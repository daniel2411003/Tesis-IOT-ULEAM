<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\MetricTemplateController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\NodeController;
use App\Http\Controllers\Api\LecturaController;
use App\Http\Controllers\Api\PublicLecturaController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\NewsArticleController;
use App\Http\Controllers\Api\ScientificArticleController;
use App\Http\Controllers\Api\ContactMessageController;
use App\Http\Controllers\Api\InterfaceTextController;
use App\Http\Controllers\Api\InterfaceImageController;
use App\Http\Controllers\Api\NodeAlertController;
use App\Http\Controllers\Api\NodeHealthController;
use App\Http\Controllers\Api\SensorController;
use App\Http\Controllers\Api\MetricController;
use App\Http\Controllers\Api\MetricJsonKeyController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\AppInterfaceController;
use App\Http\Controllers\PlantillaController;

/*
|--------------------------------------------------------------------------
| Rutas Públicas (Sin Autenticación Requerida)
|--------------------------------------------------------------------------
*/

// Autenticación de usuario protegida contra fuerza bruta (máximo 6 intentos por minuto)
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1');
Route::post('/recuperar/pregunta', [AuthController::class, 'getSecurityQuestion']);
Route::post('/recuperar/verificar', [AuthController::class, 'verifySecurityAnswer']);
Route::post('/recuperar/restablecer', [AuthController::class, 'resetPasswordWithSecurity']);

// Envío de mensajes de contacto por visitantes del sitio (máximo 5 por minuto)
Route::post('/contactos', [ContactMessageController::class, 'store'])->middleware('throttle:5,1');

// Lectura de contenidos públicos (noticias, artículos científicos, imágenes y textos editables)
Route::get('/noticias', [NewsArticleController::class, 'index']);
Route::get('/noticias/anios', [NewsArticleController::class, 'getYears']);
Route::get('/noticias/{id}', [NewsArticleController::class, 'show']);

Route::get('/articulos', [ScientificArticleController::class, 'index']);
Route::get('/articulos/anios', [ScientificArticleController::class, 'getYears']);
Route::get('/articulos/{id}', [ScientificArticleController::class, 'show']);

Route::get('/interface-texts', [InterfaceTextController::class, 'index']);
Route::get('/interface-images', [InterfaceImageController::class, 'index']);

// Lectura pública de nodos, categorías, ubicaciones y plantillas de métricas para el mapa y portal
Route::get('/nodos/count', [NodeController::class, 'count']);
Route::get('/nodos', [NodeController::class, 'index']);
Route::get('/nodos/internal', [NodeController::class, 'internalIndex']);
Route::get('/nodos/{id}', [NodeController::class, 'show']);

Route::get('/categorias/count', [CategoryController::class, 'count']);
Route::get('/categorias/nodos-count', [CategoryController::class, 'nodosCount']);
Route::get('/categorias', [CategoryController::class, 'index']);
Route::get('/categorias/{id}', [CategoryController::class, 'show']);

Route::get('/ubicaciones', [LocationController::class, 'index']);
Route::get('/ubicaciones/{id}', [LocationController::class, 'show']);

Route::get('/metricas', [MetricController::class, 'index']);
Route::get('/metricas/{id}', [MetricController::class, 'show']);
Route::get('/metricas-presets', [MetricTemplateController::class, 'index']);
Route::get('/metric-json-keys', [MetricJsonKeyController::class, 'index']);

Route::get('/sensors', [SensorController::class, 'index']);
Route::get('/sensors/{id}', [SensorController::class, 'show']);

Route::get('/plantillas', [PlantillaController::class, 'index']);
Route::get('/plantillas/{id}', [PlantillaController::class, 'show']);

// Rutas de telemetría e ingesta de sensores IoT / Monitoreo (protegidas por X-Internal-Secret e IP de servicio)
Route::post('/lecturas', [LecturaController::class, 'store']);
Route::get('/lecturas', [LecturaController::class, 'index']);
Route::get('/lecturas/ultimas', [LecturaController::class, 'latest']);
Route::get('/lecturas/recientes', [LecturaController::class, 'recent']);
Route::get('/lecturas/dia-completo', [LecturaController::class, 'diaCompleto']);
Route::post('/lecturas/live-history', [LecturaController::class, 'liveHistory']);
Route::get('/public/lecturas/historico', [PublicLecturaController::class, 'historico']);
Route::post('/node-health/check', [NodeHealthController::class, 'check']);


/*
|--------------------------------------------------------------------------
| Rutas Protegidas por Autenticación (Sanctum)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    // Cierre de sesión
    Route::post('/logout', [AuthController::class, 'logout']);

    // Gestión de mensajes de contacto recibidos y alertas del sistema
    Route::middleware('rbac:/admin/notificaciones')->group(function () {
        Route::get('/contactos', [ContactMessageController::class, 'index']);
        Route::delete('/contactos/truncate', [ContactMessageController::class, 'truncateAll'])->middleware('superadmin');
        Route::put('/contactos/mark-all-read', [ContactMessageController::class, 'markAllRead']);
        Route::delete('/contactos/bulk-delete', [ContactMessageController::class, 'destroyBatch']);
        Route::get('/contactos/{id}', [ContactMessageController::class, 'show']);
        Route::put('/contactos/{id}', [ContactMessageController::class, 'update']);
        Route::delete('/contactos/{id}', [ContactMessageController::class, 'destroy']);

        Route::put('/node-alerts/mark-all-read', [NodeAlertController::class, 'markAllRead']);
        Route::delete('/node-alerts/truncate', [NodeAlertController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/node-alerts/bulk-delete', [NodeAlertController::class, 'destroyBatch']);
        Route::put('/node-alerts/{id}/read', [NodeAlertController::class, 'markRead']);
        Route::delete('/node-alerts/{id}', [NodeAlertController::class, 'destroy']);
    });

    // Operaciones de escritura para Nodos y Sensores
    Route::middleware('rbac:/admin/nodos')->group(function () {
        Route::post('/nodos', [NodeController::class, 'store']);
        Route::put('/nodos/{id}', [NodeController::class, 'update']);
        Route::delete('/nodos/{id}', [NodeController::class, 'destroy']);
        Route::delete('/lecturas/purge', [LecturaController::class, 'purgeLecturas']);
        Route::post('/nodos/{id}/poll-api', [NodeController::class, 'pollApiNode']);

        Route::post('/sensors', [SensorController::class, 'store']);
        Route::put('/sensors/{id}', [SensorController::class, 'update']);
        Route::delete('/sensors/bulk-delete', [SensorController::class, 'destroyBatch']);
        Route::delete('/sensors/truncate', [SensorController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/sensors/{id}', [SensorController::class, 'destroy']);
    });

    // Operaciones de escritura para Categorías
    Route::middleware('rbac:/admin/categorias')->group(function () {
        Route::post('/categorias', [CategoryController::class, 'store']);
        Route::put('/categorias/{id}', [CategoryController::class, 'update']);
        Route::delete('/categorias/{id}', [CategoryController::class, 'destroy']);
    });

    // Operaciones de escritura para Ubicaciones
    Route::middleware('rbac:/admin/ubicaciones')->group(function () {
        Route::post('/ubicaciones', [LocationController::class, 'store']);
        Route::put('/ubicaciones/{id}', [LocationController::class, 'update']);
        Route::delete('/ubicaciones/bulk-delete', [LocationController::class, 'destroyBatch']);
        Route::delete('/ubicaciones/truncate', [LocationController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/ubicaciones/{id}', [LocationController::class, 'destroy']);
    });

    // Operaciones de escritura para Métricas y Plantillas
    Route::middleware('rbac:/admin/metricas')->group(function () {
        Route::post('/metricas', [MetricController::class, 'store']);
        Route::put('/metricas/{id}', [MetricController::class, 'update']);
        Route::delete('/metricas/bulk-delete', [MetricController::class, 'destroyBatch']);
        Route::delete('/metricas/truncate', [MetricController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/metricas/{id}', [MetricController::class, 'destroy']);
        Route::post('/metricas/{id}/upload-symbol', [MetricController::class, 'uploadSymbol']);

        Route::post('/metricas-presets', [MetricTemplateController::class, 'store']);
        Route::put('/metricas-presets/{id}', [MetricTemplateController::class, 'update']);
        Route::delete('/metricas-presets/{id}', [MetricTemplateController::class, 'destroy']);

        Route::post('/plantillas', [PlantillaController::class, 'store']);
        Route::put('/plantillas/{id}', [PlantillaController::class, 'update']);
        Route::delete('/plantillas/{id}', [PlantillaController::class, 'destroy']);

        Route::post('/metric-json-keys', [MetricJsonKeyController::class, 'store']);
        Route::put('/metric-json-keys/{id}/set-standard', [MetricJsonKeyController::class, 'setStandard']);
        Route::delete('/metric-json-keys/{id}', [MetricJsonKeyController::class, 'destroy']);
    });

    // Operaciones de escritura para Noticias
    Route::middleware('rbac:/admin/noticias')->group(function () {
        Route::post('/noticias', [NewsArticleController::class, 'store']);
        Route::put('/noticias/{id}', [NewsArticleController::class, 'update']);
        Route::delete('/noticias/bulk-delete', [NewsArticleController::class, 'destroyBatch']);
        Route::delete('/noticias/truncate', [NewsArticleController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/noticias/{id}', [NewsArticleController::class, 'destroy']);
    });

    // Operaciones de escritura para Artículos Científicos
    Route::middleware('rbac:/admin/articulos')->group(function () {
        Route::post('/articulos', [ScientificArticleController::class, 'store']);
        Route::match(['put', 'post'], '/articulos/{id}', [ScientificArticleController::class, 'update']);
        Route::delete('/articulos/bulk-delete', [ScientificArticleController::class, 'destroyBatch']);
        Route::delete('/articulos/truncate', [ScientificArticleController::class, 'truncateAll'])->middleware('superadmin');
        Route::delete('/articulos/{id}', [ScientificArticleController::class, 'destroy']);
    });

    // Operaciones de edición para Textos e Imágenes de Interfaz (Modo Edición)
    Route::middleware('rbac:/modo-edicion')->group(function () {
        Route::post('/interface-texts', [InterfaceTextController::class, 'store']);
        Route::delete('/interface-texts/prefix/{prefix}', [InterfaceTextController::class, 'destroyByPrefix']);
        Route::post('/interface-images', [InterfaceImageController::class, 'store']);
        Route::delete('/interface-images/{key}', [InterfaceImageController::class, 'destroy']);
    });

    // Alertas y notificaciones del sistema (Lectura para panel administrativo)
    Route::get('/node-alerts', [NodeAlertController::class, 'index']);
    Route::get('/node-alerts/unread-count', [NodeAlertController::class, 'unreadCount']);
    Route::get('/node-alerts/latest', [NodeAlertController::class, 'latest']);

    // Consulta básica de Usuarios, Roles e Interfaces por parte de personal autenticado
    Route::get('/users/count', [UserController::class, 'count']);
    Route::get('/users', [UserController::class, 'index']);
    Route::get('/users/{id}', [UserController::class, 'show']);
    Route::put('/mi-perfil', [UserController::class, 'updateProfile']);

    Route::get('/roles', [RoleController::class, 'index']);
    Route::get('/roles/{id}', [RoleController::class, 'show']);

    Route::get('/interfaces', [AppInterfaceController::class, 'index']);
    Route::get('/interfaces/{id}', [AppInterfaceController::class, 'show']);

    /*
    |--------------------------------------------------------------------------
    | Rutas de Administración Elevada (Requieren Rol Superusuario)
    |--------------------------------------------------------------------------
    */
    Route::middleware('superadmin')->group(function () {
        // Gestión de usuarios
        Route::post('/users', [UserController::class, 'store']);
        Route::put('/users/{id}', [UserController::class, 'update']);
        Route::delete('/users/{id}', [UserController::class, 'destroy']);

        // Gestión de roles
        Route::post('/roles', [RoleController::class, 'store']);
        Route::put('/roles/{id}', [RoleController::class, 'update']);
        Route::delete('/roles/{id}', [RoleController::class, 'destroy']);

        // Gestión de permisos de interfaces
        Route::post('/interfaces', [AppInterfaceController::class, 'store']);
Route::post('/security/verify-master-pin', [UserController::class, 'verifyMasterPinEndpoint'])->middleware('auth:sanctum');
Route::post('/security/change-master-pin', [UserController::class, 'changeMasterPin'])->middleware('auth:sanctum');
        Route::put('/interfaces/{id}', [AppInterfaceController::class, 'update']);
        Route::delete('/interfaces/{id}', [AppInterfaceController::class, 'destroy']);
    });
});