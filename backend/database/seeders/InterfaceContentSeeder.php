<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class InterfaceContentSeeder extends Seeder
{
    public function run(): void
    {
        foreach (array (
  0 => 
  array (
    'id' => 3,
    'key' => 'home_hero_desc',
    'text' => 'Una plataforma diseñada para la automatización, monitorización de recursos y la investigación académica.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Advanced sensor node network for monitoring air quality, water, and weather parameters.',
    'interface_id' => 1,
  ),
  1 => 
  array (
    'id' => 4,
    'key' => 'home_hero_btn_live',
    'text' => 'Monitoreo en Vivo',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Explore Live Map',
    'interface_id' => 1,
  ),
  2 => 
  array (
    'id' => 5,
    'key' => 'home_about_badge',
    'text' => 'Smart Campus',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Smart Campus',
    'interface_id' => 1,
  ),
  3 => 
  array (
    'id' => 6,
    'key' => 'home_about_title',
    'text' => 'Sobre la Red IoT ULEAM',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'About the ULEAM IoT Network',
    'interface_id' => 1,
  ),
  4 => 
  array (
    'id' => 7,
    'key' => 'home_about_desc1',
    'text' => 'La plataforma de monitoreo IoT es un proyecto interdisciplinario liderado por la Facultad de Ciencias Informáticas (FACCI) y la Dirección de Innovación Tecnológica & Telecomunicaciones (DIT).',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'The IoT monitoring platform is an interdisciplinary project led by the Faculty of Computer Sciences (FACCI) and the Directorate of Technological Innovation & Telecommunications (DIT).',
    'interface_id' => 1,
  ),
  5 => 
  array (
    'id' => 8,
    'key' => 'home_about_desc2',
    'text' => 'El objetivo principal es proveer infraestructura tecnológica para la digitalización y el monitoreo ambiental del campus universitario.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'The main objective is to provide technological infrastructure for digitization and environmental monitoring of the university campus.',
    'interface_id' => 1,
  ),
  6 => 
  array (
    'id' => 9,
    'key' => 'home_bullet1',
    'text' => 'Optimización del uso de energía y recursos hídricos.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Optimization of energy and water resource usage.',
    'interface_id' => 1,
  ),
  7 => 
  array (
    'id' => 10,
    'key' => 'home_bullet2',
    'text' => 'Almacenamiento de datos históricos para análisis científico.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Historical data storage for scientific analysis.',
    'interface_id' => 1,
  ),
  8 => 
  array (
    'id' => 11,
    'key' => 'home_bullet3',
    'text' => 'Despliegue de sensores de hardware y software abierto.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Deployment of open hardware and software sensors.',
    'interface_id' => 1,
  ),
  9 => 
  array (
    'id' => 12,
    'key' => 'home_stat_title_1',
    'text' => 'Sensores Desplegados',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Active Sensors',
    'interface_id' => 1,
  ),
  10 => 
  array (
    'id' => 13,
    'key' => 'home_stat_desc_1',
    'text' => 'Puntos de control registrando variables físicas continuamente.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Control points continuously recording physical variables.',
    'interface_id' => 1,
  ),
  11 => 
  array (
    'id' => 14,
    'key' => 'home_stat_title_2',
    'text' => 'Áreas Clave',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Key Areas',
    'interface_id' => 1,
  ),
  12 => 
  array (
    'id' => 15,
    'key' => 'home_stat_desc_2',
    'text' => 'Sectores estratégicos bajo supervisión automatizada.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Strategic sectors under automated supervision.',
    'interface_id' => 1,
  ),
  13 => 
  array (
    'id' => 16,
    'key' => 'home_stat_num_3',
    'text' => '24/7',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => '24/7',
    'interface_id' => 1,
  ),
  14 => 
  array (
    'id' => 17,
    'key' => 'home_stat_title_3',
    'text' => 'Operatividad',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'System Status',
    'interface_id' => 1,
  ),
  15 => 
  array (
    'id' => 18,
    'key' => 'home_stat_desc_3',
    'text' => 'Servidor centralizado recopilando tramas de telemetría constantemente.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Centralized server constantly gathering telemetry frames.',
    'interface_id' => 1,
  ),
  16 => 
  array (
    'id' => 19,
    'key' => 'home_stat_num_4',
    'text' => 'FACCI',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'FACCI',
    'interface_id' => 1,
  ),
  17 => 
  array (
    'id' => 20,
    'key' => 'home_stat_title_4',
    'text' => 'Semillero Académico',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Academic Incubator',
    'interface_id' => 1,
  ),
  18 => 
  array (
    'id' => 21,
    'key' => 'home_stat_desc_4',
    'text' => 'Integrado en proyectos integradores y de tesis estudiantiles.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Integrated into capstone projects and student thesis research.',
    'interface_id' => 1,
  ),
  19 => 
  array (
    'id' => 22,
    'key' => 'home_infra_badge',
    'text' => 'Infraestructura',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Infrastructure',
    'interface_id' => 1,
  ),
  20 => 
  array (
    'id' => 23,
    'key' => 'home_infra_title',
    'text' => '¿Cómo Funciona la Red IoT?',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'How Does the IoT Network Work?',
    'interface_id' => 1,
  ),
  21 => 
  array (
    'id' => 24,
    'key' => 'home_infra_desc',
    'text' => 'La arquitectura de adquisición de datos del campus se divide en cuatro capas tecnológicas integradas.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'The campus data acquisition architecture is divided into four integrated technology layers.',
    'interface_id' => 1,
  ),
  22 => 
  array (
    'id' => 25,
    'key' => 'home_arch_title_0',
    'text' => 'Sensores Físicos',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Physical Sensors',
    'interface_id' => 1,
  ),
  23 => 
  array (
    'id' => 26,
    'key' => 'home_arch_desc_0',
    'text' => 'Puntos terminales calibrados de medición desplegados en campo.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Calibrated endpoint measuring stations deployed in the field.',
    'interface_id' => 1,
  ),
  24 => 
  array (
    'id' => 27,
    'key' => 'home_arch_title_1',
    'text' => 'Red Inalámbrica',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Wireless Network',
    'interface_id' => 1,
  ),
  25 => 
  array (
    'id' => 28,
    'key' => 'home_arch_desc_1',
    'text' => 'Transmisión de paquetes a través de gateways LoRaWAN dedicados y Wi-Fi.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Packet transmission through dedicated LoRaWAN gateways and Wi-Fi.',
    'interface_id' => 1,
  ),
  26 => 
  array (
    'id' => 29,
    'key' => 'home_arch_title_2',
    'text' => 'Broker & DB',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Broker & Database',
    'interface_id' => 1,
  ),
  27 => 
  array (
    'id' => 30,
    'key' => 'home_arch_desc_2',
    'text' => 'Recepción centralizada mediante broker MQTT y persistencia segura en base de datos.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Centralized reception via MQTT broker and secure database persistence.',
    'interface_id' => 1,
  ),
  28 => 
  array (
    'id' => 31,
    'key' => 'home_arch_title_3',
    'text' => 'Portal de Gestión',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Management Portal',
    'interface_id' => 1,
  ),
  29 => 
  array (
    'id' => 32,
    'key' => 'home_arch_desc_3',
    'text' => 'Interfaces web responsivas y paneles de control analíticos para toma de decisiones.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Responsive web interfaces and analytical dashboards for decision-making.',
    'interface_id' => 1,
  ),
  30 => 
  array (
    'id' => 33,
    'key' => 'home_news_badge',
    'text' => 'Actualizaciones',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Updates',
    'interface_id' => 1,
  ),
  31 => 
  array (
    'id' => 34,
    'key' => 'home_news_title',
    'text' => 'Hitos e Investigación IoT',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Milestones & IoT Research',
    'interface_id' => 1,
  ),
  32 => 
  array (
    'id' => 35,
    'key' => 'home_news_desc',
    'text' => 'Mantente al tanto del progreso de los despliegues de hardware y las publicaciones académicas asociadas al proyecto.',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-03 15:49:00',
    'text_en' => 'Stay up to date with hardware deployment progress and related academic publications.',
    'interface_id' => 1,
  ),
  33 => 
  array (
    'id' => 36,
    'key' => 'map_main_title',
    'text' => 'Monitoreo por Categorías',
    'created_at' => '2026-08-03 15:55:00',
    'updated_at' => '2026-08-03 15:55:00',
    'text_en' => 'Category Monitoring',
    'interface_id' => 2,
  ),
  34 => 
  array (
    'id' => 37,
    'key' => 'map_subtitle',
    'text' => 'Visualización en tiempo real y exploración analítica de variables de hardware en los campus ULEAM.',
    'created_at' => '2026-08-03 15:55:00',
    'updated_at' => '2026-08-03 15:55:00',
    'text_en' => 'Real-time visualization and analytical exploration of hardware variables across ULEAM campuses.',
    'interface_id' => 2,
  ),
  35 => 
  array (
    'id' => 38,
    'key' => 'map_choose_category',
    'text' => 'Elige una categoría de investigación',
    'created_at' => '2026-08-03 15:55:00',
    'updated_at' => '2026-08-03 15:55:00',
    'text_en' => 'Choose a research category',
    'interface_id' => 2,
  ),
  36 => 
  array (
    'id' => 39,
    'key' => 'map_view_network_nodes',
    'text' => 'Ver Nodos de Red',
    'created_at' => '2026-08-03 15:55:00',
    'updated_at' => '2026-08-03 15:55:00',
    'text_en' => 'View Network Nodes',
    'interface_id' => 2,
  ),
  37 => 
  array (
    'id' => 40,
    'key' => 'map_breadcrumb_categories',
    'text' => 'Categorías',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Categories',
    'interface_id' => 2,
  ),
  38 => 
  array (
    'id' => 41,
    'key' => 'map_category_label',
    'text' => 'Categoría',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Category',
    'interface_id' => 2,
  ),
  39 => 
  array (
    'id' => 42,
    'key' => 'map_tab_map',
    'text' => 'Mapa',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Map',
    'interface_id' => 2,
  ),
  40 => 
  array (
    'id' => 43,
    'key' => 'map_tab_history',
    'text' => 'Histórico',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Historical',
    'interface_id' => 2,
  ),
  41 => 
  array (
    'id' => 44,
    'key' => 'map_realtime_data',
    'text' => 'Datos en Tiempo Real',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Real-Time Data',
    'interface_id' => 2,
  ),
  42 => 
  array (
    'id' => 45,
    'key' => 'map_select_device_title',
    'text' => 'Selecciona un dispositivo para iniciar la visualización',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Select a device to start visualization',
    'interface_id' => 2,
  ),
  43 => 
  array (
    'id' => 46,
    'key' => 'map_select_device_desc',
    'text' => 'Elige uno de los nodos de hardware de la categoría en el selector para cargar la telemetría y gráficos históricos.',
    'created_at' => '2026-08-03 16:51:57',
    'updated_at' => '2026-08-03 16:51:57',
    'text_en' => 'Choose one of the hardware nodes in the selector to load telemetry and historical charts.',
    'interface_id' => 2,
  ),
  44 => 
  array (
    'id' => 48,
    'key' => 'map_check_unit',
    'text' => 'Marcar por unidad',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Check by unit',
    'interface_id' => 2,
  ),
  45 => 
  array (
    'id' => 49,
    'key' => 'map_check_unit_active',
    'text' => 'Marcar por unidad (Activo)',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Check by unit (Active)',
    'interface_id' => 2,
  ),
  46 => 
  array (
    'id' => 50,
    'key' => 'map_active_unit',
    'text' => 'Unidad activa',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Active unit',
    'interface_id' => 2,
  ),
  47 => 
  array (
    'id' => 51,
    'key' => 'map_different_units',
    'text' => 'Unidades de medida diferentes',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Different measurement units',
    'interface_id' => 2,
  ),
  48 => 
  array (
    'id' => 52,
    'key' => 'map_click_uncheck',
    'text' => 'Click para desmarcar variable',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Click to uncheck variable',
    'interface_id' => 2,
  ),
  49 => 
  array (
    'id' => 53,
    'key' => 'map_click_select',
    'text' => 'Click para seleccionar y comparar variable',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Click to select and compare variable',
    'interface_id' => 2,
  ),
  50 => 
  array (
    'id' => 54,
    'key' => 'map_show',
    'text' => 'Mostrar',
    'created_at' => '2026-08-03 18:49:25',
    'updated_at' => '2026-08-03 18:49:25',
    'text_en' => 'Show',
    'interface_id' => 2,
  ),
  51 => 
  array (
    'id' => 55,
    'key' => 'news_btn_back',
    'text' => 'Volver',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Back',
    'interface_id' => 4,
  ),
  52 => 
  array (
    'id' => 56,
    'key' => 'news_author_label',
    'text' => 'Investigador / Divulgador en IoT ULEAM',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Researcher / IoT ULEAM Communicator',
    'interface_id' => 4,
  ),
  53 => 
  array (
    'id' => 94,
    'key' => 'ad-method-1',
    'text' => 'Ágil (Scrum).',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Agile (Scrum).',
    'interface_id' => 6,
  ),
  54 => 
  array (
    'id' => 57,
    'key' => 'news_filter_year',
    'text' => 'Año',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Year',
    'interface_id' => 4,
  ),
  55 => 
  array (
    'id' => 58,
    'key' => 'news_filter_sort',
    'text' => 'Ordenar por',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Sort by',
    'interface_id' => 4,
  ),
  56 => 
  array (
    'id' => 59,
    'key' => 'news_sort_newest',
    'text' => 'Más recientes primero',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Newest first',
    'interface_id' => 4,
  ),
  57 => 
  array (
    'id' => 60,
    'key' => 'news_sort_oldest',
    'text' => 'Más antiguos primero',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Oldest first',
    'interface_id' => 4,
  ),
  58 => 
  array (
    'id' => 61,
    'key' => 'news_sort_az',
    'text' => 'Por A-Z',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'By A-Z',
    'interface_id' => 4,
  ),
  59 => 
  array (
    'id' => 62,
    'key' => 'news_sort_za',
    'text' => 'Por Z-A',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'By Z-A',
    'interface_id' => 4,
  ),
  60 => 
  array (
    'id' => 63,
    'key' => 'news_empty_message',
    'text' => 'No se encontraron noticias con los filtros establecidos.',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'No news found with the established filters.',
    'interface_id' => 4,
  ),
  61 => 
  array (
    'id' => 64,
    'key' => 'news_read_more',
    'text' => 'Leer más',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Read more',
    'interface_id' => 4,
  ),
  62 => 
  array (
    'id' => 65,
    'key' => 'art_btn_back',
    'text' => 'Volver',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Back',
    'interface_id' => 5,
  ),
  63 => 
  array (
    'id' => 66,
    'key' => 'paper_badge',
    'text' => 'Repositorio Institucional',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Institutional Repository',
    'interface_id' => 5,
  ),
  64 => 
  array (
    'id' => 67,
    'key' => 'paper_btn_pdf',
    'text' => 'Abrir Documento PDF Completo',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Open Full PDF Document',
    'interface_id' => 5,
  ),
  65 => 
  array (
    'id' => 68,
    'key' => 'articles_main_title',
    'text' => 'Artículos Científicos',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Scientific Articles',
    'interface_id' => 5,
  ),
  66 => 
  array (
    'id' => 69,
    'key' => 'art_empty_title',
    'text' => 'No se encontraron publicaciones',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'No publications found',
    'interface_id' => 5,
  ),
  67 => 
  array (
    'id' => 70,
    'key' => 'art_prepared_label',
    'text' => 'Autores',
    'created_at' => '2026-08-04 02:35:02',
    'updated_at' => '2026-08-04 02:35:02',
    'text_en' => 'Authors',
    'interface_id' => 5,
  ),
  68 => 
  array (
    'id' => 95,
    'key' => 'ad-method-2',
    'text' => 'Levantamiento de requerimientos, desarrollo, pruebas y despliegue.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Requirements gathering, development, testing, and deployment.',
    'interface_id' => 6,
  ),
  69 => 
  array (
    'id' => 96,
    'key' => 'ad-method-3',
    'text' => 'Ciclos iterativos con revisiones continuas',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Iterative cycles with continuous reviews',
    'interface_id' => 6,
  ),
  70 => 
  array (
    'id' => 97,
    'key' => 'ad-team-title',
    'text' => 'Equipo de Trabajo',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Work Team',
    'interface_id' => 6,
  ),
  71 => 
  array (
    'id' => 98,
    'key' => 'ad-dev-header',
    'text' => 'Estudiante a cargo del desarrollo de la plataforma',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Student in charge of platform development',
    'interface_id' => 6,
  ),
  72 => 
  array (
    'id' => 47,
    'key' => 'news_main_title',
    'text' => 'Noticias',
    'created_at' => '2026-08-03 17:28:22',
    'updated_at' => '2026-08-04 02:46:10',
    'text_en' => 'News',
    'interface_id' => 4,
  ),
  73 => 
  array (
    'id' => 71,
    'key' => 'ad-main-title',
    'text' => 'Acerca de IoT ULEAM',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'About IoT ULEAM',
    'interface_id' => 6,
  ),
  74 => 
  array (
    'id' => 72,
    'key' => 'ad-main-subtitle',
    'text' => 'Plataforma de Investigación Multidisciplinaria con IoT',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Multidisciplinary Research Platform with IoT',
    'interface_id' => 6,
  ),
  75 => 
  array (
    'id' => 73,
    'key' => 'ad-about-title',
    'text' => '¿De qué trata este proyecto?',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'What is this project about?',
    'interface_id' => 6,
  ),
  76 => 
  array (
    'id' => 74,
    'key' => 'ad-tech-title',
    'text' => 'Tecnologías Utilizadas',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Technologies Used',
    'interface_id' => 6,
  ),
  77 => 
  array (
    'id' => 76,
    'key' => 'ad-tech-2',
    'text' => 'Laravel',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Laravel',
    'interface_id' => 6,
  ),
  78 => 
  array (
    'id' => 77,
    'key' => 'ad-tech-3',
    'text' => 'PostgreSQL',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'PostgreSQL',
    'interface_id' => 6,
  ),
  79 => 
  array (
    'id' => 78,
    'key' => 'ad-tech-4',
    'text' => 'SCRUM',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'SCRUM',
    'interface_id' => 6,
  ),
  80 => 
  array (
    'id' => 79,
    'key' => 'ad-tech-5',
    'text' => 'Sensores IoT',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'IoT Sensors',
    'interface_id' => 6,
  ),
  81 => 
  array (
    'id' => 80,
    'key' => 'ad-tech-6',
    'text' => 'Gráficas ChartJS',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'ChartJS Graphics',
    'interface_id' => 6,
  ),
  82 => 
  array (
    'id' => 81,
    'key' => 'ad-tech-7',
    'text' => 'Mapas Leaflet.js',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Leaflet.js Maps',
    'interface_id' => 6,
  ),
  83 => 
  array (
    'id' => 82,
    'key' => 'ad-tech-8',
    'text' => 'Configuración Modular',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Modular Configuration',
    'interface_id' => 6,
  ),
  84 => 
  array (
    'id' => 83,
    'key' => 'ad-arch-title',
    'text' => 'Arquitectura IoT ULEAM',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'IoT ULEAM Architecture',
    'interface_id' => 6,
  ),
  85 => 
  array (
    'id' => 84,
    'key' => 'ad-obj-title',
    'text' => 'Objetivos del Proyecto',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Project Objectives',
    'interface_id' => 6,
  ),
  86 => 
  array (
    'id' => 85,
    'key' => 'ad-obj-item1',
    'text' => 'Desarrollar una plataforma web para la adquisición y análisis de datos en tiempo real.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Develop a web platform for real-time data acquisition and analysis.',
    'interface_id' => 6,
  ),
  87 => 
  array (
    'id' => 86,
    'key' => 'ad-obj-item2',
    'text' => 'Facilitar la investigación multidisciplinaria mediante el uso de tecnologías IoT e IA.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Facilitate multidisciplinary research through the use of IoT and AI technologies.',
    'interface_id' => 6,
  ),
  88 => 
  array (
    'id' => 87,
    'key' => 'ad-obj-item3',
    'text' => 'Promover la colaboración entre estudiantes, docentes e investigadores en diversas áreas del conocimiento.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Promote collaboration among students, teachers, and researchers in various areas of knowledge.',
    'interface_id' => 6,
  ),
  89 => 
  array (
    'id' => 88,
    'key' => 'ad-feat-title',
    'text' => 'Características Principales',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Main Features',
    'interface_id' => 6,
  ),
  90 => 
  array (
    'id' => 89,
    'key' => 'ad-feat-1',
    'text' => 'Integración de sensores IoT para la captura de datos ambientales.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Integration of IoT sensors for capturing environmental data.',
    'interface_id' => 6,
  ),
  91 => 
  array (
    'id' => 90,
    'key' => 'ad-feat-2',
    'text' => 'Presenta los datos con gráficos dinámicos y mapas interactivos.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Presents data with dynamic charts and interactive maps.',
    'interface_id' => 6,
  ),
  92 => 
  array (
    'id' => 91,
    'key' => 'ad-feat-3',
    'text' => 'Muestra la ubicación de los sensores con un resumen de los datos.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Shows sensor locations with a summary of the data.',
    'interface_id' => 6,
  ),
  93 => 
  array (
    'id' => 92,
    'key' => 'ad-feat-4',
    'text' => 'Procesamiento y almacenamiento de datos en una base de datos organizada por tiempo y ubicación.',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Data processing and storage in a database organized by time and location.',
    'interface_id' => 6,
  ),
  94 => 
  array (
    'id' => 93,
    'key' => 'ad-method-title',
    'text' => 'Metodología de Desarrollo',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Development Methodology',
    'interface_id' => 6,
  ),
  95 => 
  array (
    'id' => 99,
    'key' => 'ad-teachers-title',
    'text' => 'Docentes del grupo de investigación',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Teachers from the research group',
    'interface_id' => 6,
  ),
  96 => 
  array (
    'id' => 100,
    'key' => 'ad-collab-title',
    'text' => 'Colaboradores externos',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'External collaborators',
    'interface_id' => 6,
  ),
  97 => 
  array (
    'id' => 101,
    'key' => 'ad-students-title',
    'text' => 'Estudiantes',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Students',
    'interface_id' => 6,
  ),
  98 => 
  array (
    'id' => 102,
    'key' => 'ad-interns-title',
    'text' => 'Estudiantes de prácticas profesionales',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Internship students',
    'interface_id' => 6,
  ),
  99 => 
  array (
    'id' => 103,
    'key' => 'ad-cta-title',
    'text' => '¿Quieres saber más sobre IoT ULEAM?',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Want to know more about IoT ULEAM?',
    'interface_id' => 6,
  ),
  100 => 
  array (
    'id' => 104,
    'key' => 'ad-cta-btn',
    'text' => 'Contáctanos',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 02:46:32',
    'text_en' => 'Contact Us',
    'interface_id' => 6,
  ),
  101 => 
  array (
    'id' => 107,
    'key' => 'ad-cta-badge',
    'text' => '¿Tienes preguntas o te interesa colaborar?',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'Do you have questions or are you interested in collaborating?',
    'interface_id' => 6,
  ),
  102 => 
  array (
    'id' => 75,
    'key' => 'ad-tech-1',
    'text' => 'React',
    'created_at' => '2026-08-04 02:46:32',
    'updated_at' => '2026-08-04 14:00:33',
    'text_en' => 'React',
    'interface_id' => 6,
  ),
  103 => 
  array (
    'id' => 108,
    'key' => 'ad-cta-subtext',
    'text' => 'Ponte en contacto con nuestro equipo de investigación y desarrollo para conocer más sobre los nodos de monitoreo, alianzas científicas o proyectos de titulación.',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'Get in touch with our research and development team to learn more about monitoring nodes, scientific alliances, or graduation projects.',
    'interface_id' => 6,
  ),
  104 => 
  array (
    'id' => 143,
    'key' => 'contacto_social_desc',
    'text' => 'Sigue los canales oficiales del ecosistema de Internet de las Cosas.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Follow the official channels of the Internet of Things ecosystem.',
    'interface_id' => 8,
  ),
  105 => 
  array (
    'id' => 109,
    'key' => 'ad-dev-role',
    'text' => 'Desarrollador Full Stack',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'Full Stack Developer',
    'interface_id' => 6,
  ),
  106 => 
  array (
    'id' => 144,
    'key' => 'contacto_success_title',
    'text' => '¡Mensaje Registrado con Éxito!',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Message Successfully Registered!',
    'interface_id' => 8,
  ),
  107 => 
  array (
    'id' => 112,
    'key' => 'ad-lead1-role',
    'text' => 'Líder de Proyecto',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'Project Lead',
    'interface_id' => 6,
  ),
  108 => 
  array (
    'id' => 113,
    'key' => 'ad-lead1-email',
    'text' => 'willian.zamora@uleam.edu.ec',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'willian.zamora@uleam.edu.ec',
    'interface_id' => 6,
  ),
  109 => 
  array (
    'id' => 115,
    'key' => 'ad-lead2-role',
    'text' => 'Co-Líder del Proyecto',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'Project Co-Lead',
    'interface_id' => 6,
  ),
  110 => 
  array (
    'id' => 116,
    'key' => 'ad-lead2-email',
    'text' => 'mike.machuca@uleam.edu.ec',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-08-04 02:56:24',
    'text_en' => 'mike.machuca@uleam.edu.ec',
    'interface_id' => 6,
  ),
  111 => 
  array (
    'id' => 117,
    'key' => 'ad-students-count',
    'text' => '4',
    'created_at' => '2026-08-04 03:01:10',
    'updated_at' => '2026-08-04 03:01:10',
    'text_en' => '4',
    'interface_id' => 6,
  ),
  112 => 
  array (
    'id' => 118,
    'key' => 'ad-student1',
    'text' => 'Joseline Malena Cedeño Rivera.',
    'created_at' => '2026-08-04 03:01:17',
    'updated_at' => '2026-08-04 03:01:17',
    'text_en' => 'Joseline Malena Cedeño Rivera.',
    'interface_id' => 6,
  ),
  113 => 
  array (
    'id' => 119,
    'key' => 'ad-student2',
    'text' => 'Stefany Michelle Alonso Merizaldes.',
    'created_at' => '2026-08-04 03:01:21',
    'updated_at' => '2026-08-04 03:01:21',
    'text_en' => 'Stefany Michelle Alonzo Merizaldes.',
    'interface_id' => 6,
  ),
  114 => 
  array (
    'id' => 120,
    'key' => 'ad-student3',
    'text' => 'Tomy Arnol Anchundia Triviño.',
    'created_at' => '2026-08-04 03:01:25',
    'updated_at' => '2026-08-04 03:01:25',
    'text_en' => 'Tomy Arnol Anchundia Triviño.',
    'interface_id' => 6,
  ),
  115 => 
  array (
    'id' => 121,
    'key' => 'ad-student4',
    'text' => 'Luis Alfredo Sánchez Briones.',
    'created_at' => '2026-08-04 03:01:29',
    'updated_at' => '2026-08-04 03:01:29',
    'text_en' => 'Luis Alfredo Sánchez Briones.',
    'interface_id' => 6,
  ),
  116 => 
  array (
    'id' => 122,
    'key' => 'ad-intern1',
    'text' => 'Rómulo Manuel Palacios Rivas.',
    'created_at' => '2026-08-04 03:01:52',
    'updated_at' => '2026-08-04 03:01:52',
    'text_en' => 'Rómulo Manuel Palacios Rivas.',
    'interface_id' => 6,
  ),
  117 => 
  array (
    'id' => 123,
    'key' => 'ad-intern2',
    'text' => 'Antonio Adrián Zamora Villaruel.',
    'created_at' => '2026-08-04 03:01:56',
    'updated_at' => '2026-08-04 03:01:56',
    'text_en' => 'Anthony Adrian Zamora Villaruel.',
    'interface_id' => 6,
  ),
  118 => 
  array (
    'id' => 129,
    'key' => 'ad-collab1',
    'text' => 'Carlos Tavares Calafate.',
    'created_at' => '2026-08-04 03:02:25',
    'updated_at' => '2026-08-04 03:02:25',
    'text_en' => 'Carlos Tavares Calafate.',
    'interface_id' => 6,
  ),
  119 => 
  array (
    'id' => 130,
    'key' => 'ad-collab2',
    'text' => 'Pietro Manzoni.',
    'created_at' => '2026-08-04 03:02:30',
    'updated_at' => '2026-08-04 03:02:30',
    'text_en' => 'Pietro Manzoni.',
    'interface_id' => 6,
  ),
  120 => 
  array (
    'id' => 131,
    'key' => 'ad-about-description',
    'text' => 'IoT ULEAM es una plataforma desarrollada por estudiantes y docentes de la Universidad Laica Eloy Alfaro de Manabí, enfocada en la investigación multidisciplinaria mediante el uso de sensores inteligentes, redes inalámbricas y análisis de datos. Su objetivo es integrar áreas como ingeniería, salud, medio ambiente y educación a través de tecnologías IoT.',
    'created_at' => '2026-08-04 03:08:05',
    'updated_at' => '2026-08-04 03:08:05',
    'text_en' => 'IoT ULEAM is a platform developed by students and professors of the Universidad Laica Eloy Alfaro de Manabí, focused on multidisciplinary research through the use of smart sensors, wireless networks, and data analysis. Its goal is to integrate areas such as engineering, health, environment, and education through IoT technologies.',
    'interface_id' => 6,
  ),
  121 => 
  array (
    'id' => 106,
    'key' => 'ad-dev-email',
    'text' => 'e1314743814@live.uleam.edu.ec',
    'created_at' => '2026-08-04 02:48:24',
    'updated_at' => '2026-08-04 03:16:00',
    'text_en' => 'e1314743814@live.uleam.edu.ec',
    'interface_id' => 6,
  ),
  122 => 
  array (
    'id' => 132,
    'key' => 'contacto_hero_title',
    'text' => 'Contacto',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Contact',
    'interface_id' => 8,
  ),
  123 => 
  array (
    'id' => 133,
    'key' => 'contacto_correo_titulo',
    'text' => 'Correo Electrónico',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Email Address',
    'interface_id' => 8,
  ),
  124 => 
  array (
    'id' => 134,
    'key' => 'contacto_correo_detalle',
    'text' => 'dit@uleam.edu.ec',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'dit@uleam.edu.ec',
    'interface_id' => 8,
  ),
  125 => 
  array (
    'id' => 135,
    'key' => 'contacto_correo_sub',
    'text' => 'Consultas técnicas e investigación',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Technical inquiries and research',
    'interface_id' => 8,
  ),
  126 => 
  array (
    'id' => 136,
    'key' => 'contacto_telefono_titulo',
    'text' => 'Teléfono / Extensión',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Phone / Extension',
    'interface_id' => 8,
  ),
  127 => 
  array (
    'id' => 137,
    'key' => 'contacto_telefono_detalle',
    'text' => '+593 (5) 2623-026',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => '+593 (5) 2623-026',
    'interface_id' => 8,
  ),
  128 => 
  array (
    'id' => 138,
    'key' => 'contacto_telefono_sub',
    'text' => 'Ext. 2400 (Soporte DIT - Telecomunicaciones)',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Ext. 2400 (DIT Support - Telecommunications)',
    'interface_id' => 8,
  ),
  129 => 
  array (
    'id' => 139,
    'key' => 'contacto_ubicacion_titulo',
    'text' => 'Ubicación Física',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Physical Location',
    'interface_id' => 8,
  ),
  130 => 
  array (
    'id' => 140,
    'key' => 'contacto_ubicacion_detalle',
    'text' => 'Av. Circunvalación, Manta - Ecuador',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Av. Circunvalación, Manta - Ecuador',
    'interface_id' => 8,
  ),
  131 => 
  array (
    'id' => 141,
    'key' => 'contacto_ubicacion_sub',
    'text' => 'Edificio de Innovación y Tecnología (Planta Baja)',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Innovation and Technology Building (Ground Floor)',
    'interface_id' => 8,
  ),
  132 => 
  array (
    'id' => 142,
    'key' => 'contacto_social_titulo',
    'text' => 'Redes Sociales y Comunidad',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Social Networks & Community',
    'interface_id' => 8,
  ),
  133 => 
  array (
    'id' => 145,
    'key' => 'contacto_success_desc',
    'text' => 'Hemos guardado tu requerimiento en nuestra base de datos.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'We have saved your request in our database.',
    'interface_id' => 8,
  ),
  134 => 
  array (
    'id' => 146,
    'key' => 'contacto_success_btn',
    'text' => 'Enviar otro mensaje',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Send another message',
    'interface_id' => 8,
  ),
  135 => 
  array (
    'id' => 148,
    'key' => 'contacto_label_nombre',
    'text' => 'Nombre Completo *',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Full Name *',
    'interface_id' => 8,
  ),
  136 => 
  array (
    'id' => 149,
    'key' => 'contacto_label_correo',
    'text' => 'Correo Electrónico *',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Email Address *',
    'interface_id' => 8,
  ),
  137 => 
  array (
    'id' => 150,
    'key' => 'contacto_label_telefono',
    'text' => 'Teléfono de Contacto *',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Contact Phone *',
    'interface_id' => 8,
  ),
  138 => 
  array (
    'id' => 151,
    'key' => 'contacto_label_mensaje',
    'text' => 'Mensaje *',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Message *',
    'interface_id' => 8,
  ),
  139 => 
  array (
    'id' => 152,
    'key' => 'contacto_faq_badge',
    'text' => 'Centro de Ayuda',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Help Center',
    'interface_id' => 8,
  ),
  140 => 
  array (
    'id' => 153,
    'key' => 'contacto_faq_title',
    'text' => 'Preguntas Frecuentes (FAQ)',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Frequently Asked Questions (FAQ)',
    'interface_id' => 8,
  ),
  141 => 
  array (
    'id' => 154,
    'key' => 'contacto_faq_subtitle',
    'text' => 'Resuelve de forma rápida tus inquietudes sobre el funcionamiento del portal.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Quickly resolve your doubts about the portal operation.',
    'interface_id' => 8,
  ),
  142 => 
  array (
    'id' => 155,
    'key' => 'contacto_faq_q_0',
    'text' => '¿Cómo puedo solicitar acceso a las APIs de telemetría para una tesis?',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'How can I request access to telemetry APIs for a thesis?',
    'interface_id' => 8,
  ),
  143 => 
  array (
    'id' => 156,
    'key' => 'contacto_faq_a_0',
    'text' => 'Los estudiantes y docentes de la ULEAM pueden solicitar credenciales de lectura de la API mediante un correo institucional dirigido a dit@uleam.edu.ec.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'ULEAM students and teachers can request API read credentials via an institutional email to dit@uleam.edu.ec.',
    'interface_id' => 8,
  ),
  144 => 
  array (
    'id' => 126,
    'key' => 'ad-teacher3',
    'text' => 'Ing. Luis Mendoza Cuzmé.',
    'created_at' => '2026-08-04 03:02:12',
    'updated_at' => '2026-12-17 12:41:24',
    'text_en' => 'Luis Mendoza Cuzmé, Engineer.',
    'interface_id' => 6,
  ),
  145 => 
  array (
    'id' => 127,
    'key' => 'ad-teacher4',
    'text' => 'Henry Neurio Mero Briones.',
    'created_at' => '2026-08-04 03:02:16',
    'updated_at' => '2026-10-12 18:47:19',
    'text_en' => 'Luis Jacinto Mendoza Cuzme.',
    'interface_id' => 6,
  ),
  146 => 
  array (
    'id' => 128,
    'key' => 'ad-teacher5',
    'text' => '',
    'created_at' => '2026-08-04 03:02:20',
    'updated_at' => '2026-10-12 18:47:20',
    'text_en' => 'Henry Neurio Mero Briones.',
    'interface_id' => 6,
  ),
  147 => 
  array (
    'id' => 105,
    'key' => 'ad-dev-name',
    'text' => 'Daniel Cedeño Sornoza',
    'created_at' => '2026-08-04 02:48:12',
    'updated_at' => '2026-12-17 12:35:57',
    'text_en' => 'Daniel Cedeño Sornoza',
    'interface_id' => 6,
  ),
  148 => 
  array (
    'id' => 111,
    'key' => 'ad-lead1-name',
    'text' => 'Ing. Willian Zamora Macías',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-11-17 18:06:18',
    'text_en' => 'Ing. Willian Zamora Macías',
    'interface_id' => 6,
  ),
  149 => 
  array (
    'id' => 114,
    'key' => 'ad-lead2-name',
    'text' => 'Ing. Mike Machuca Avalos',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-11-17 18:06:10',
    'text_en' => 'Eng. Mike Machuca Avalos',
    'interface_id' => 6,
  ),
  150 => 
  array (
    'id' => 125,
    'key' => 'ad-teacher2',
    'text' => 'Ing. Óscar González López.',
    'created_at' => '2026-08-04 03:02:08',
    'updated_at' => '2026-12-17 12:39:21',
    'text_en' => 'Óscar González López, Engineer.',
    'interface_id' => 6,
  ),
  151 => 
  array (
    'id' => 157,
    'key' => 'contacto_faq_q_1',
    'text' => '¿Qué tecnologías inalámbricas utilizan los nodos sensores?',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'What wireless technologies do sensor nodes use?',
    'interface_id' => 8,
  ),
  152 => 
  array (
    'id' => 158,
    'key' => 'contacto_faq_a_1',
    'text' => 'Utilizamos una arquitectura híbrida con WiFi (protocolo MQTT) y tecnología LoRaWAN transmitiendo a gateways de grado industrial.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'We use a hybrid architecture with WiFi (MQTT protocol) and LoRaWAN technology transmitting to industrial-grade gateways.',
    'interface_id' => 8,
  ),
  153 => 
  array (
    'id' => 159,
    'key' => 'contacto_faq_q_2',
    'text' => '¿Es posible proponer una nueva ubicación para un nodo sensor?',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Is it possible to propose a new location for a sensor node?',
    'interface_id' => 8,
  ),
  154 => 
  array (
    'id' => 160,
    'key' => 'contacto_faq_a_2',
    'text' => '¡Sí! Si tu facultad o proyecto de investigación requiere monitorizar una zona específica, puedes enviar una propuesta en la sección de contacto.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Yes! If your faculty or research project requires monitoring a specific area, you can send a proposal in the contact section.',
    'interface_id' => 8,
  ),
  155 => 
  array (
    'id' => 161,
    'key' => 'contacto_faq_q_3',
    'text' => '¿Los datos recopilados son públicos?',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Is the collected data public?',
    'interface_id' => 8,
  ),
  156 => 
  array (
    'id' => 162,
    'key' => 'contacto_faq_a_3',
    'text' => 'Sí, todos los datos en tiempo real mostrados en el portal son de libre acceso para fines académicos y de divulgación.',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-04 03:24:26',
    'text_en' => 'Yes, all real-time data shown in the portal is freely accessible for academic and outreach purposes.',
    'interface_id' => 8,
  ),
  157 => 
  array (
    'id' => 168,
    'key' => 'ticker_section_title',
    'text' => 'TECNOLOGÍAS E INFRAESTRUCTURAS IOT',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'IOT TECHNOLOGIES & INFRASTRUCTURES',
    'interface_id' => 24,
  ),
  158 => 
  array (
    'id' => 169,
    'key' => 'ticker_item_ticker-1_label',
    'text' => 'Gateway LoRaWAN',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'LoRaWAN Gateway',
    'interface_id' => 24,
  ),
  159 => 
  array (
    'id' => 170,
    'key' => 'ticker_item_ticker-2_label',
    'text' => 'Base de Datos Histórica',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Historical Database',
    'interface_id' => 24,
  ),
  160 => 
  array (
    'id' => 171,
    'key' => 'ticker_item_ticker-3_label',
    'text' => 'Monitoreo Agrícola',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Agricultural Monitoring',
    'interface_id' => 24,
  ),
  161 => 
  array (
    'id' => 172,
    'key' => 'ticker_item_ticker-4_label',
    'text' => 'Nivel de Reservorios',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Reservoir Levels',
    'interface_id' => 24,
  ),
  162 => 
  array (
    'id' => 173,
    'key' => 'ticker_item_ticker-5_label',
    'text' => 'Eficiencia Energética',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Energy Efficiency',
    'interface_id' => 24,
  ),
  163 => 
  array (
    'id' => 174,
    'key' => 'ticker_item_ticker-6_label',
    'text' => 'Nodo Sensor IoT',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'IoT Sensor Node',
    'interface_id' => 24,
  ),
  164 => 
  array (
    'id' => 175,
    'key' => 'ticker_item_ticker-7_label',
    'text' => 'Paneles de Control',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Control Dashboards',
    'interface_id' => 24,
  ),
  165 => 
  array (
    'id' => 176,
    'key' => 'ticker_item_ticker-8_label',
    'text' => 'Variables Térmicas',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Thermal Variables',
    'interface_id' => 24,
  ),
  166 => 
  array (
    'id' => 177,
    'key' => 'ticker_item_ticker-9_label',
    'text' => 'Criptografía & Seguridad',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Cryptography & Security',
    'interface_id' => 24,
  ),
  167 => 
  array (
    'id' => 178,
    'key' => 'ticker_item_ticker-10_label',
    'text' => 'Redes Inalámbricas',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:32:04',
    'text_en' => 'Wireless Networks',
    'interface_id' => 24,
  ),
  168 => 
  array (
    'id' => 167,
    'key' => 'ticker_items',
    'text' => '[{"id":"ticker-1","iconIndex":1,"image_key":"ticker_img_1"},{"id":"ticker-2","iconIndex":2,"image_key":"ticker_img_2"},{"id":"ticker-3","iconIndex":3,"image_key":"ticker_img_3"},{"id":"ticker-4","iconIndex":4,"image_key":"ticker_img_4"},{"id":"ticker-5","iconIndex":5,"image_key":"ticker_img_5"},{"id":"ticker-6","iconIndex":0,"image_key":"ticker_img_6"},{"id":"ticker-7","iconIndex":6,"image_key":"ticker_img_7"},{"id":"ticker-8","iconIndex":7,"image_key":"ticker_img_8"},{"id":"ticker-9","iconIndex":8,"image_key":"ticker_img_9"},{"id":"ticker-10","iconIndex":9,"image_key":"ticker_img_10"}]',
    'created_at' => '2026-08-04 03:32:04',
    'updated_at' => '2026-08-04 03:34:02',
    'text_en' => '[{"id":"ticker-1","iconIndex":1,"image_key":"ticker_img_1"},{"id":"ticker-2","iconIndex":2,"image_key":"ticker_img_2"},{"id":"ticker-3","iconIndex": 3,"image_key":"ticker_img_3"},{"id":"ticker-4","iconIndex":4,"image_key":"ticker_img_4"},{"id":"ticker-5","iconIndex":5,"image_key":"ticker_img_5"}, {"id":"ticker-6","iconIndex":0,"image_key":"ticker_img_6"},{"id":"ticker-7","iconIndex":6,"image_key":"ticker_img_7"},{"id":"ticker-8","iconIndex":7 ,"image_key":"ticker_img_8"},{"id":"ticker-9","iconIndex":8,"image_key":"ticker_img_9"},{"id":"ticker-10","iconIndex":9,"image_key":"ticker_img_10"}]',
    'interface_id' => 24,
  ),
  169 => 
  array (
    'id' => 182,
    'key' => 'footer_brand_desc',
    'text' => 'Plataforma institucional de telemetría y automatización orientada a la eficiencia energética, gestión de recursos y desarrollo académico en los campus de la ULEAM.',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Institutional telemetry and automation platform oriented towards energy efficiency, resource management and academic development on ULEAM campuses.',
    'interface_id' => 24,
  ),
  170 => 
  array (
    'id' => 183,
    'key' => 'footer_links_title',
    'text' => 'Enlaces Rápidos',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Quick Links',
    'interface_id' => 24,
  ),
  171 => 
  array (
    'id' => 184,
    'key' => 'footer_link_1',
    'text' => 'Inicio',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Home',
    'interface_id' => 24,
  ),
  172 => 
  array (
    'id' => 185,
    'key' => 'footer_link_2',
    'text' => 'Monitoreo',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Monitoring',
    'interface_id' => 24,
  ),
  173 => 
  array (
    'id' => 186,
    'key' => 'footer_link_3',
    'text' => 'Noticias',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'News',
    'interface_id' => 24,
  ),
  174 => 
  array (
    'id' => 187,
    'key' => 'footer_link_4',
    'text' => 'Artículos',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Articles',
    'interface_id' => 24,
  ),
  175 => 
  array (
    'id' => 189,
    'key' => 'footer_dept_label',
    'text' => 'Departamento:',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Department:',
    'interface_id' => 24,
  ),
  176 => 
  array (
    'id' => 190,
    'key' => 'footer_dept_value',
    'text' => 'Dirección de Innovación Tecnológica & Telecomunicaciones',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Technological Innovation & Telecommunications Directorate',
    'interface_id' => 24,
  ),
  177 => 
  array (
    'id' => 191,
    'key' => 'footer_location_label',
    'text' => 'Ubicación:',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Location:',
    'interface_id' => 24,
  ),
  178 => 
  array (
    'id' => 192,
    'key' => 'footer_location_value',
    'text' => 'Av. Circunvalación, Manta - Ecuador',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Av. Circunvalación, Manta - Ecuador',
    'interface_id' => 24,
  ),
  179 => 
  array (
    'id' => 194,
    'key' => 'footer_email_value',
    'text' => 'dit@uleam.edu.ec',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'dit@uleam.edu.ec',
    'interface_id' => 24,
  ),
  180 => 
  array (
    'id' => 163,
    'key' => 'contacto_social_facebook',
    'text' => 'https://facebook.com/UleamEc',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-12 19:19:46',
    'text_en' => 'https://facebook.com/UleamEc',
    'interface_id' => 24,
  ),
  181 => 
  array (
    'id' => 166,
    'key' => 'contacto_social_github',
    'text' => 'https://github.com',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-26 12:59:24',
    'text_en' => 'https://github.com/',
    'interface_id' => 24,
  ),
  182 => 
  array (
    'id' => 188,
    'key' => 'footer_contact_title',
    'text' => 'Contáctenos',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-12 20:03:00',
    'text_en' => 'Contact Us',
    'interface_id' => 24,
  ),
  183 => 
  array (
    'id' => 195,
    'key' => 'footer_copyright',
    'text' => 'Universidad Laica Eloy Alfaro de Manabí © 2026 - Todos los derechos reservados',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Universidad Laica Eloy Alfaro de Manabí © 2026 - All rights reserved',
    'interface_id' => 24,
  ),
  184 => 
  array (
    'id' => 196,
    'key' => 'footer_system_ver',
    'text' => 'Sistema de Telemetría Distribuida - Campus Inteligente v2.4.1',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:39:28',
    'text_en' => 'Distributed Telemetry System - Smart Campus v2.4.1',
    'interface_id' => 24,
  ),
  185 => 
  array (
    'id' => 193,
    'key' => 'footer_email_label',
    'text' => 'Email:',
    'created_at' => '2026-08-04 03:39:28',
    'updated_at' => '2026-08-04 03:40:20',
    'text_en' => 'E-mail:',
    'interface_id' => 24,
  ),
  186 => 
  array (
    'id' => 197,
    'key' => 'visibility_home_about',
    'text' => 'visible',
    'created_at' => '2026-08-04 08:24:09',
    'updated_at' => '2026-08-04 08:24:49',
    'text_en' => 'visible',
    'interface_id' => 1,
  ),
  187 => 
  array (
    'id' => 181,
    'key' => 'ad-dev-socials',
    'text' => '{"main":"","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-08-04 03:33:14',
    'updated_at' => '2026-12-17 12:35:13',
    'text_en' => '{"main":"","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  188 => 
  array (
    'id' => 164,
    'key' => 'contacto_social_twitter',
    'text' => 'https://www.instagram.com/iot_uleam',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-12-17 12:44:51',
    'text_en' => 'https://www.instagram.com/iot_uleam',
    'interface_id' => 24,
  ),
  189 => 
  array (
    'id' => 1,
    'key' => 'home_hero_badge',
    'text' => 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-08-12 18:20:18',
    'text_en' => 'ELOY ALFARO LAY UNIVERSITY OF MANABÍ',
    'interface_id' => 1,
  ),
  190 => 
  array (
    'id' => 223,
    'key' => 'contacto_social_facebook_hide',
    'text' => '0',
    'created_at' => '2026-08-12 19:19:46',
    'updated_at' => '2026-08-12 19:20:00',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  191 => 
  array (
    'id' => 224,
    'key' => 'contacto_social_twitter_hide',
    'text' => '0',
    'created_at' => '2026-08-12 19:19:48',
    'updated_at' => '2026-08-12 19:20:02',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  192 => 
  array (
    'id' => 214,
    'key' => 'ad-intern3-socials',
    'text' => '',
    'created_at' => '2026-08-07 06:42:38',
    'updated_at' => '2026-08-12 22:05:11',
    'text_en' => '',
    'interface_id' => 6,
  ),
  193 => 
  array (
    'id' => 213,
    'key' => 'ad-intern3',
    'text' => '',
    'created_at' => '2026-08-07 06:42:38',
    'updated_at' => '2026-08-12 22:08:10',
    'text_en' => '',
    'interface_id' => 6,
  ),
  194 => 
  array (
    'id' => 227,
    'key' => 'footer_social_facebook_hide',
    'text' => '0',
    'created_at' => '2026-08-12 19:31:58',
    'updated_at' => '2026-08-12 19:31:58',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  195 => 
  array (
    'id' => 228,
    'key' => 'footer_social_twitter_hide',
    'text' => '0',
    'created_at' => '2026-08-12 19:32:01',
    'updated_at' => '2026-08-12 19:32:01',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  196 => 
  array (
    'id' => 215,
    'key' => 'ad-interns-count',
    'text' => '2',
    'created_at' => '2026-08-07 06:42:38',
    'updated_at' => '2026-08-12 22:08:10',
    'text_en' => '2',
    'interface_id' => 6,
  ),
  197 => 
  array (
    'id' => 231,
    'key' => 'footer_address_val',
    'text' => 'Av. Circunvalación Vía a San Mateo',
    'created_at' => '2026-08-12 19:40:40',
    'updated_at' => '2026-08-12 19:41:24',
    'text_en' => 'Av. Circunvalación Vía a San Mateo',
    'interface_id' => 24,
  ),
  198 => 
  array (
    'id' => 232,
    'key' => 'footer_social_title',
    'text' => 'Síguenos',
    'created_at' => '2026-08-12 19:41:32',
    'updated_at' => '2026-08-12 19:41:32',
    'text_en' => 'follow us',
    'interface_id' => 24,
  ),
  199 => 
  array (
    'id' => 235,
    'key' => 'global_social_facebook_hide',
    'text' => '0',
    'created_at' => '2026-08-12 22:41:37',
    'updated_at' => '2026-08-12 22:41:37',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  200 => 
  array (
    'id' => 236,
    'key' => 'global_social_twitter_hide',
    'text' => '0',
    'created_at' => '2026-08-12 22:41:44',
    'updated_at' => '2026-08-12 22:41:44',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  201 => 
  array (
    'id' => 238,
    'key' => 'global_social_github_hide',
    'text' => '0',
    'created_at' => '2026-08-12 22:41:54',
    'updated_at' => '2026-08-12 22:45:44',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  202 => 
  array (
    'id' => 216,
    'key' => 'ad-dev2-role',
    'text' => 'Desarrollador Full Stack',
    'created_at' => '2026-08-07 06:42:44',
    'updated_at' => '2026-08-12 22:10:07',
    'text_en' => 'Full Stack Developer',
    'interface_id' => 6,
  ),
  203 => 
  array (
    'id' => 147,
    'key' => 'contacto_form_title',
    'text' => 'Formulario de contacto',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-12 20:11:08',
    'text_en' => 'Contact Form',
    'interface_id' => 8,
  ),
  204 => 
  array (
    'id' => 205,
    'key' => 'ad-collab5',
    'text' => '',
    'created_at' => '2026-08-07 06:26:40',
    'updated_at' => '2026-08-07 06:42:22',
    'text_en' => '',
    'interface_id' => 6,
  ),
  205 => 
  array (
    'id' => 212,
    'key' => 'ad-collab5-socials',
    'text' => '',
    'created_at' => '2026-08-07 06:39:47',
    'updated_at' => '2026-08-07 06:42:22',
    'text_en' => '',
    'interface_id' => 6,
  ),
  206 => 
  array (
    'id' => 203,
    'key' => 'ad-collab4',
    'text' => '',
    'created_at' => '2026-08-07 06:02:00',
    'updated_at' => '2026-08-07 06:43:21',
    'text_en' => '',
    'interface_id' => 6,
  ),
  207 => 
  array (
    'id' => 206,
    'key' => 'ad-collab4-socials',
    'text' => '',
    'created_at' => '2026-08-07 06:26:49',
    'updated_at' => '2026-08-07 06:43:21',
    'text_en' => '',
    'interface_id' => 6,
  ),
  208 => 
  array (
    'id' => 200,
    'key' => 'ad-collab3',
    'text' => '',
    'created_at' => '2026-08-07 05:54:17',
    'updated_at' => '2026-08-07 06:43:24',
    'text_en' => '',
    'interface_id' => 6,
  ),
  209 => 
  array (
    'id' => 209,
    'key' => 'ad-dev2-socials',
    'text' => '{"web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"https://linkedin.com","youtube":""}',
    'created_at' => '2026-08-07 06:38:33',
    'updated_at' => '2026-08-12 22:11:07',
    'text_en' => '{"web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"https://linkedin.com","youtube":""}',
    'interface_id' => 6,
  ),
  210 => 
  array (
    'id' => 240,
    'key' => 'visibility_home_contest',
    'text' => 'visible',
    'created_at' => '2026-08-26 11:47:19',
    'updated_at' => '2026-08-26 11:47:38',
    'text_en' => 'visible.',
    'interface_id' => 1,
  ),
  211 => 
  array (
    'id' => 225,
    'key' => 'contacto_social_youtube_hide',
    'text' => '1',
    'created_at' => '2026-08-12 19:19:48',
    'updated_at' => '2026-08-12 22:47:06',
    'text_en' => '1',
    'interface_id' => 24,
  ),
  212 => 
  array (
    'id' => 202,
    'key' => 'ad-collab3-socials',
    'text' => '',
    'created_at' => '2026-08-07 05:54:49',
    'updated_at' => '2026-08-07 06:43:25',
    'text_en' => '',
    'interface_id' => 6,
  ),
  213 => 
  array (
    'id' => 201,
    'key' => 'ad-collabs-count',
    'text' => '2',
    'created_at' => '2026-08-07 05:54:18',
    'updated_at' => '2026-08-07 06:43:25',
    'text_en' => '2',
    'interface_id' => 6,
  ),
  214 => 
  array (
    'id' => 233,
    'key' => 'ad-teacher6-socials',
    'text' => '',
    'created_at' => '2026-08-12 22:11:54',
    'updated_at' => '2026-08-12 22:11:54',
    'text_en' => '',
    'interface_id' => 6,
  ),
  215 => 
  array (
    'id' => 198,
    'key' => 'ad-teacher6',
    'text' => '',
    'created_at' => '2026-08-07 05:53:59',
    'updated_at' => '2026-08-12 22:11:57',
    'text_en' => '',
    'interface_id' => 6,
  ),
  216 => 
  array (
    'id' => 204,
    'key' => 'ad-teacher7',
    'text' => 'Nuevo docente 7',
    'created_at' => '2026-08-07 06:11:22',
    'updated_at' => '2026-08-07 06:11:22',
    'text_en' => 'Nuevo docente 7',
    'interface_id' => 6,
  ),
  217 => 
  array (
    'id' => 226,
    'key' => 'contacto_social_github_hide',
    'text' => '1',
    'created_at' => '2026-08-12 19:19:49',
    'updated_at' => '2026-08-12 22:47:08',
    'text_en' => '1',
    'interface_id' => 24,
  ),
  218 => 
  array (
    'id' => 211,
    'key' => 'ad-dev3-socials',
    'text' => '',
    'created_at' => '2026-08-07 06:38:47',
    'updated_at' => '2026-08-07 06:42:46',
    'text_en' => '',
    'interface_id' => 6,
  ),
  219 => 
  array (
    'id' => 243,
    'key' => 'home_contest_btn',
    'text' => 'Ir a Inscripciones del Concurso',
    'created_at' => '2026-08-26 11:49:49',
    'updated_at' => '2026-08-26 11:49:49',
    'text_en' => 'Go to Contest Entries',
    'interface_id' => 1,
  ),
  220 => 
  array (
    'id' => 165,
    'key' => 'contacto_social_youtube',
    'text' => 'https://youtube.com',
    'created_at' => '2026-08-04 03:24:26',
    'updated_at' => '2026-08-26 12:59:17',
    'text_en' => 'https://youtube.com/',
    'interface_id' => 24,
  ),
  221 => 
  array (
    'id' => 237,
    'key' => 'global_social_youtube_hide',
    'text' => '0',
    'created_at' => '2026-08-12 22:41:48',
    'updated_at' => '2026-08-12 22:45:38',
    'text_en' => '0',
    'interface_id' => 24,
  ),
  222 => 
  array (
    'id' => 244,
    'key' => 'home_contest_badge',
    'text' => 'CONCURSO NACIONAL IOT',
    'created_at' => '2026-08-26 11:49:59',
    'updated_at' => '2026-08-26 11:54:38',
    'text_en' => 'Competition/ national',
    'interface_id' => 1,
  ),
  223 => 
  array (
    'id' => 241,
    'key' => 'home_contest_title',
    'text' => 'Concurso Nacional IoT - IEEE ULEAM',
    'created_at' => '2026-08-26 11:49:10',
    'updated_at' => '2026-08-26 11:57:41',
    'text_en' => 'National IoT Competition - IEEE ULEAM',
    'interface_id' => 1,
  ),
  224 => 
  array (
    'id' => 242,
    'key' => 'home_contest_desc',
    'text' => 'Participa en el Concurso de Internet de las Cosas (IoT) organizado por IEEE y ULEAM. 
Registra tu equipo, presenta proyectos de innovación tecnológica y compite con soluciones inteligentes.',
    'created_at' => '2026-08-26 11:49:38',
    'updated_at' => '2026-08-26 11:57:52',
    'text_en' => 'Participate in the Internet of Things (IoT) Contest organized by IEEE and ULEAM. 
Register your team, present technology innovation projects, and compete with smart solutions.',
    'interface_id' => 1,
  ),
  225 => 
  array (
    'id' => 245,
    'key' => 'home_contest_desc2',
    'text' => 'Obtén reconocimiento académico, mentores especializados y la oportunidad de implementar tus prototipos en el campus universitario.
Entra a la experiencia IoT: conoce las bases, elige tu nodo de impacto, conecta tu equipo y compite a nivel nacional.',
    'created_at' => '2026-08-26 11:58:14',
    'updated_at' => '2026-08-26 11:58:14',
    'text_en' => 'Gain academic recognition, specialized mentors, and the opportunity to implement your prototypes on campus.
Enter the IoT experience: know the basics, choose your impact node, connect your team and compete nationally.',
    'interface_id' => 1,
  ),
  226 => 
  array (
    'id' => 2,
    'key' => 'home_hero_title',
    'text' => 'Ecosistema IoT de Internet de las Cosas.uleam',
    'created_at' => '2026-08-03 15:15:29',
    'updated_at' => '2026-09-28 09:35:13',
    'text_en' => 'IoT ecosystem of the Internet of Things.uleam',
    'interface_id' => 1,
  ),
  227 => 
  array (
    'id' => 246,
    'key' => 'ad-leads-count',
    'text' => '3',
    'created_at' => '2026-10-12 18:26:37',
    'updated_at' => '2026-10-12 18:26:37',
    'text_en' => '3',
    'interface_id' => 6,
  ),
  228 => 
  array (
    'id' => 207,
    'key' => 'ad-devs-count',
    'text' => '3',
    'created_at' => '2026-08-07 06:38:24',
    'updated_at' => '2026-11-17 18:06:37',
    'text_en' => '3',
    'interface_id' => 6,
  ),
  229 => 
  array (
    'id' => 249,
    'key' => 'ad-lead3-role',
    'text' => 'Tutor de Investigación IoT',
    'created_at' => '2026-10-12 18:27:14',
    'updated_at' => '2026-10-12 18:27:14',
    'text_en' => 'IoT Research Tutor',
    'interface_id' => 6,
  ),
  230 => 
  array (
    'id' => 199,
    'key' => 'ad-teachers-count',
    'text' => '4',
    'created_at' => '2026-08-07 05:53:59',
    'updated_at' => '2026-10-12 18:47:20',
    'text_en' => '4',
    'interface_id' => 6,
  ),
  231 => 
  array (
    'id' => 247,
    'key' => 'ad-lead3-name',
    'text' => 'Ing. Roberth Moreira Centeno',
    'created_at' => '2026-10-12 18:26:38',
    'updated_at' => '2026-11-17 18:06:00',
    'text_en' => 'Ing. Roberth Moreira Centeno',
    'interface_id' => 6,
  ),
  232 => 
  array (
    'id' => 219,
    'key' => 'ad-dev3-role',
    'text' => 'Desarrollador Full Stack',
    'created_at' => '2026-08-07 06:42:45',
    'updated_at' => '2026-11-17 18:07:05',
    'text_en' => 'Full Stack Developer',
    'interface_id' => 6,
  ),
  233 => 
  array (
    'id' => 229,
    'key' => 'footer_social_youtube_hide',
    'text' => '1',
    'created_at' => '2026-08-12 19:32:04',
    'updated_at' => '2026-12-17 12:44:56',
    'text_en' => '1',
    'interface_id' => 24,
  ),
  234 => 
  array (
    'id' => 220,
    'key' => 'ad-dev3-email',
    'text' => 'e0803413111@live.uleam.edu.ec',
    'created_at' => '2026-08-07 06:42:46',
    'updated_at' => '2026-11-17 18:07:11',
    'text_en' => 'e0803413111@live.uleam.edu.ec',
    'interface_id' => 6,
  ),
  235 => 
  array (
    'id' => 248,
    'key' => 'ad-lead3-socials',
    'text' => '{"main":"","web":"https://dialnet.unirioja.es/servlet/autor?codigo=7028345","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-10-12 18:26:38',
    'updated_at' => '2026-12-17 12:35:01',
    'text_en' => '{"main":"","web":"https://dialnet.unirioja.es/servlet/autor?codigo=7028345","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  236 => 
  array (
    'id' => 208,
    'key' => 'ad-dev2-name',
    'text' => 'Lucas Zambrano Gabriele',
    'created_at' => '2026-08-07 06:38:25',
    'updated_at' => '2026-12-17 12:36:11',
    'text_en' => 'Lucas Zambrano Gabriele',
    'interface_id' => 6,
  ),
  237 => 
  array (
    'id' => 218,
    'key' => 'ad-dev2-bio',
    'text' => 'Estudiante de la ULEAM.
Desarrollador de la plataforma web. Encargado de todo el sistema backend con Laravel y la interfaz frontend con React.',
    'created_at' => '2026-08-07 06:42:44',
    'updated_at' => '2026-12-17 12:36:23',
    'text_en' => 'ULEAM student.
Developer of the web platform. Responsible for the entire backend system with Laravel and the frontend interface with React.',
    'interface_id' => 6,
  ),
  238 => 
  array (
    'id' => 217,
    'key' => 'ad-dev2-email',
    'text' => 'e1312782939@live.uleam.edu.ec',
    'created_at' => '2026-08-07 06:42:44',
    'updated_at' => '2026-12-17 12:36:31',
    'text_en' => 'e1312782939@live.uleam.edu.ec',
    'interface_id' => 6,
  ),
  239 => 
  array (
    'id' => 210,
    'key' => 'ad-dev3-name',
    'text' => 'Ing. Erick Toala Intriago',
    'created_at' => '2026-08-07 06:38:38',
    'updated_at' => '2026-12-17 12:37:27',
    'text_en' => 'Erick Toala Intriago, Engineer',
    'interface_id' => 6,
  ),
  240 => 
  array (
    'id' => 230,
    'key' => 'footer_social_github_hide',
    'text' => '1',
    'created_at' => '2026-08-12 19:32:18',
    'updated_at' => '2026-12-17 12:45:01',
    'text_en' => '1',
    'interface_id' => 24,
  ),
  241 => 
  array (
    'id' => 254,
    'key' => 'ad-teacher5-socials',
    'text' => '',
    'created_at' => '2026-10-12 18:47:20',
    'updated_at' => '2026-10-12 18:47:20',
    'text_en' => '',
    'interface_id' => 6,
  ),
  242 => 
  array (
    'id' => 250,
    'key' => 'ad-lead3-email',
    'text' => 'roberth.moreira@uleam.edu.ec',
    'created_at' => '2026-10-12 18:27:36',
    'updated_at' => '2026-11-17 18:06:33',
    'text_en' => 'roberth.moreira@uleam.edu.ec',
    'interface_id' => 6,
  ),
  243 => 
  array (
    'id' => 221,
    'key' => 'ad-dev3-bio',
    'text' => 'Estudiante graduado de la Universidad Laica Eloy Alfaro de Manabí.
Desarrollador de la plataforma web. version 1.',
    'created_at' => '2026-08-07 06:42:46',
    'updated_at' => '2026-11-17 18:12:00',
    'text_en' => 'Graduate student from the Universidad Laica Eloy Alfaro de Manabí.
Developer of the web platform. Version 1.',
    'interface_id' => 6,
  ),
  244 => 
  array (
    'id' => 222,
    'key' => 'ad-collab1-socials',
    'text' => '{"main":"","web":"https://grc.webs.upv.es/members/calafate/","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-08-12 14:23:37',
    'updated_at' => '2026-11-17 18:26:40',
    'text_en' => '{"main":"","web":"https://grc.webs.upv.es/members/calafate/","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  245 => 
  array (
    'id' => 255,
    'key' => 'ad-teacher4-bio',
    'text' => 'Profesor de Redes, Electrónica y Ciencias Exactas, Universidad Laica Eloy Alfaro de Manabi.',
    'created_at' => '2026-11-17 18:28:02',
    'updated_at' => '2026-11-17 18:28:02',
    'text_en' => 'Professor of Networks, Electronics and Exact Sciences, Eloy Alfaro Secular University of Manabi.',
    'interface_id' => 6,
  ),
  246 => 
  array (
    'id' => 252,
    'key' => 'ad-teacher2-socials',
    'text' => '{"main":"https://scholar.google.com/citations?hl=es&user=x-2vI1oAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-10-12 18:47:19',
    'updated_at' => '2026-12-17 12:40:15',
    'text_en' => '{"main":"https://scholar.google.com/citations?hl=es&user=x-2vI1oAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  247 => 
  array (
    'id' => 234,
    'key' => 'ad-teacher1-socials',
    'text' => '{"main":" https://scholar.google.com/citations?hl=es&user=27q6t-wAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-08-12 22:13:07',
    'updated_at' => '2026-12-17 12:40:47',
    'text_en' => '{"main":" https://scholar.google.com/citations?hl=es&user=27q6t-wAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  248 => 
  array (
    'id' => 256,
    'key' => 'ad-teacher4-role',
    'text' => 'henry.mero@uleam.edu.ec',
    'created_at' => '2026-11-17 18:30:15',
    'updated_at' => '2026-11-17 18:30:15',
    'text_en' => 'henry.mero@uleam.edu.ec',
    'interface_id' => 6,
  ),
  249 => 
  array (
    'id' => 261,
    'key' => 'ad-teacher3-role',
    'text' => 'luis.mendoza@uleam.edu.ec',
    'created_at' => '2026-12-17 12:41:32',
    'updated_at' => '2026-12-17 12:41:32',
    'text_en' => 'luis.mendoza@uleam.edu.ec',
    'interface_id' => 6,
  ),
  250 => 
  array (
    'id' => 262,
    'key' => 'ad-teacher3-bio',
    'text' => 'Profesor de Sistemas Eléctricos/ Electronicos, Universidad Laica Eloy Alfaro de Manabí.',
    'created_at' => '2026-12-17 12:41:49',
    'updated_at' => '2026-12-17 12:41:49',
    'text_en' => 'Professor of Electrical/Electronic Systems, Laica Eloy Alfaro University of Manabí.',
    'interface_id' => 6,
  ),
  251 => 
  array (
    'id' => 253,
    'key' => 'ad-teacher4-socials',
    'text' => '{"main":"https://scholar.google.com/citations?hl=es&user=R8QpvVUAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-10-12 18:47:19',
    'updated_at' => '2026-12-17 12:42:28',
    'text_en' => '{"main":"https://scholar.google.com/citations?hl=es&user=R8QpvVUAAAAJ","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  252 => 
  array (
    'id' => 239,
    'key' => 'ad-collab2-socials',
    'text' => '{"main":"https://share.google/c5SW2f13yvIMHBKwU","web":"https://share.google/c5SW2f13yvIMHBKwU","github":"https://share.google/c5SW2f13yvIMHBKwU","facebook":"https://share.google/c5SW2f13yvIMHBKwU","instagram":"https://share.google/c5SW2f13yvIMHBKwU","twitter":"https://share.google/c5SW2f13yvIMHBKwU","linkedin":"","youtube":""}',
    'created_at' => '2026-08-26 11:34:04',
    'updated_at' => '2026-11-17 18:41:06',
    'text_en' => '{"main":"https://share.google/c5SW2f13yvIMHBKwU","web":"https://share.google/c5SW2f13yvIMHBKwU","github":"https://share.google/c5SW2f13yvIMHBKwU","facebook":"https://share.google/c5SW2f13yvIMHBKwU","instagram":"https://share.google/c5SW2f13yvIMHBKwU","twitter":"https://share.google/c5SW2f13yvIMHBKwU","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  253 => 
  array (
    'id' => 251,
    'key' => 'ad-teacher3-socials',
    'text' => '{"main":"https://dialnet.unirioja.es/servlet/autor?codigo=5622694","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-10-12 18:47:19',
    'updated_at' => '2026-12-17 12:42:43',
    'text_en' => '{"main":"https://dialnet.unirioja.es/servlet/autor?codigo=5622694","web":"","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  254 => 
  array (
    'id' => 180,
    'key' => 'ad-lead1-socials',
    'text' => '{"main":"","web":"https://scholar.google.com/citations?user=DU-guhEAAAAJ&hl=es","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-08-04 03:33:01',
    'updated_at' => '2026-12-17 12:34:19',
    'text_en' => '{"main":"","web":"https://scholar.google.com/citations?user=DU-guhEAAAAJ&hl=es","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  255 => 
  array (
    'id' => 179,
    'key' => 'ad-lead2-socials',
    'text' => '{"main":"","web":"https://scholar.google.com/citations?user=wCGspWgAAAAJ&hl=es","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'created_at' => '2026-08-04 03:32:52',
    'updated_at' => '2026-12-17 12:34:41',
    'text_en' => '{"main":"","web":"https://scholar.google.com/citations?user=wCGspWgAAAAJ&hl=es","github":"","facebook":"","instagram":"","twitter":"","linkedin":"","youtube":""}',
    'interface_id' => 6,
  ),
  256 => 
  array (
    'id' => 110,
    'key' => 'ad-dev-bio',
    'text' => 'Estudiante de la ULEAM.
Desarrollador de la plataforma web. Encargado de todo el sistema backend con Laravel y la interfaz frontend con React.',
    'created_at' => '2026-08-04 02:56:24',
    'updated_at' => '2026-12-17 12:35:45',
    'text_en' => 'ULEAM student.
Developer of the web platform. Responsible for the entire backend system with Laravel and the frontend interface with React.',
    'interface_id' => 6,
  ),
  257 => 
  array (
    'id' => 257,
    'key' => 'ad-teacher1-role',
    'text' => 'edison.almeida@uleam.edu.ec',
    'created_at' => '2026-12-17 12:38:32',
    'updated_at' => '2026-12-17 12:38:32',
    'text_en' => 'edison.almeida@uleam.edu.ec',
    'interface_id' => 6,
  ),
  258 => 
  array (
    'id' => 124,
    'key' => 'ad-teacher1',
    'text' => 'Ing. Edison Almeida Zambrano.',
    'created_at' => '2026-08-04 03:02:04',
    'updated_at' => '2026-12-17 12:38:45',
    'text_en' => 'Edison Almeida Zambrano, Engineer.',
    'interface_id' => 6,
  ),
  259 => 
  array (
    'id' => 258,
    'key' => 'ad-teacher1-bio',
    'text' => 'Profesor de Aplicaciones de Sistemas Operativos, Universidad Laica Eloy Alfaro de Manabí.',
    'created_at' => '2026-12-17 12:39:01',
    'updated_at' => '2026-12-17 12:39:01',
    'text_en' => 'Professor of Operating Systems Applications, Laica Eloy Alfaro University of Manabí.',
    'interface_id' => 6,
  ),
  260 => 
  array (
    'id' => 259,
    'key' => 'ad-teacher2-role',
    'text' => 'oscar.gonzalez@uleam.edu.ec',
    'created_at' => '2026-12-17 12:39:30',
    'updated_at' => '2026-12-17 12:39:30',
    'text_en' => 'oscar.gonzalez@uleam.edu.ec',
    'interface_id' => 6,
  ),
  261 => 
  array (
    'id' => 260,
    'key' => 'ad-teacher2-bio',
    'text' => 'Profesor de Inteligencia Artificial, Universidad Laica Eloy Alfaro de Manabí.',
    'created_at' => '2026-12-17 12:39:53',
    'updated_at' => '2026-12-17 12:39:53',
    'text_en' => 'Professor of Artificial Intelligence, Laica Eloy Alfaro University of Manabí.',
    'interface_id' => 6,
  ),
  262 => 
  array (
    'id' => 263,
    'key' => 'ad-collab1-bio',
    'text' => 'Catedrático de Ingeniería Informática en la Universidad Politécnica de Valencia (UPV), España.',
    'created_at' => '2026-12-17 12:43:06',
    'updated_at' => '2026-12-17 12:43:06',
    'text_en' => 'Professor of Computer Engineering at the Polytechnic University of Valencia (UPV), Spain.',
    'interface_id' => 6,
  ),
  263 => 
  array (
    'id' => 264,
    'key' => 'ad-collab2-bio',
    'text' => 'Catedrático de Ingeniería Informática en la Universidad Politécnica de Valencia (UPV), España.',
    'created_at' => '2026-12-17 12:43:58',
    'updated_at' => '2026-12-17 12:43:58',
    'text_en' => 'Professor of Computer Engineering at the Polytechnic University of Valencia (UPV), Spain.',
    'interface_id' => 6,
  ),
) as $row) {
            $row['interface_id'] = null;
            DB::table('interface_texts')->updateOrInsert(['id' => $row['id']], $row);
        }
        foreach (array (
  0 => 
  array (
    'id' => 12,
    'key' => 'ad-dev-photo',
    'image_data' => '/uploads/interface/ad-dev-photo_1797526387.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 11:53:07',
    'updated_at' => '2026-12-17 11:53:07',
  ),
  1 => 
  array (
    'id' => 4,
    'key' => 'ad-tech-icon-1',
    'image_data' => '/uploads/interface/ad-tech-icon-1_1797527270.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-08-07 05:43:13',
    'updated_at' => '2026-12-17 12:07:50',
  ),
  2 => 
  array (
    'id' => 16,
    'key' => 'ad-tech-icon-2',
    'image_data' => '/uploads/interface/ad-tech-icon-2_1797527319.png',
    'mime_type' => 'image/png',
    'created_at' => '2026-12-17 12:08:39',
    'updated_at' => '2026-12-17 12:08:39',
  ),
  3 => 
  array (
    'id' => 17,
    'key' => 'ad-lead1-photo',
    'image_data' => '/uploads/interface/ad-lead1-photo_1797527360.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:09:20',
    'updated_at' => '2026-12-17 12:09:20',
  ),
  4 => 
  array (
    'id' => 13,
    'key' => 'home_contest_img',
    'image_data' => '/uploads/interface/home_contest_img_1797528676.png',
    'mime_type' => 'image/png',
    'created_at' => '2026-12-17 11:57:15',
    'updated_at' => '2026-12-17 12:31:16',
  ),
  5 => 
  array (
    'id' => 19,
    'key' => 'ad-lead2-photo',
    'image_data' => '/uploads/interface/ad-lead2-photo_1797528734.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:32:14',
    'updated_at' => '2026-12-17 12:32:14',
  ),
  6 => 
  array (
    'id' => 20,
    'key' => 'ad-lead3-photo',
    'image_data' => '/uploads/interface/ad-lead3-photo_1797528784.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:33:04',
    'updated_at' => '2026-12-17 12:33:04',
  ),
  7 => 
  array (
    'id' => 21,
    'key' => 'ad-dev2-photo',
    'image_data' => '/uploads/interface/ad-dev2-photo_1797529029.png',
    'mime_type' => 'image/png',
    'created_at' => '2026-12-17 12:37:09',
    'updated_at' => '2026-12-17 12:37:09',
  ),
  8 => 
  array (
    'id' => 22,
    'key' => 'ad-dev3-photo',
    'image_data' => '/uploads/interface/ad-dev3-photo_1797529060.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:37:40',
    'updated_at' => '2026-12-17 12:37:40',
  ),
  9 => 
  array (
    'id' => 23,
    'key' => 'ad-teacher1-photo',
    'image_data' => '/uploads/interface/ad-teacher1-photo_1797529100.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:38:20',
    'updated_at' => '2026-12-17 12:38:20',
  ),
  10 => 
  array (
    'id' => 24,
    'key' => 'ad-teacher2-photo',
    'image_data' => '/uploads/interface/ad-teacher2-photo_1797529233.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:40:33',
    'updated_at' => '2026-12-17 12:40:33',
  ),
  11 => 
  array (
    'id' => 25,
    'key' => 'ad-teacher3-photo',
    'image_data' => '/uploads/interface/ad-teacher3-photo_1797529273.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:41:13',
    'updated_at' => '2026-12-17 12:41:13',
  ),
  12 => 
  array (
    'id' => 26,
    'key' => 'ad-teacher4-photo',
    'image_data' => '/uploads/interface/ad-teacher4-photo_1797529331.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:42:11',
    'updated_at' => '2026-12-17 12:42:11',
  ),
  13 => 
  array (
    'id' => 27,
    'key' => 'ad-collab1-photo',
    'image_data' => '/uploads/interface/ad-collab1-photo_1797529405.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:43:25',
    'updated_at' => '2026-12-17 12:43:25',
  ),
  14 => 
  array (
    'id' => 28,
    'key' => 'ad-collab2-photo',
    'image_data' => '/uploads/interface/ad-collab2-photo_1797529456.jpg',
    'mime_type' => 'image/jpeg',
    'created_at' => '2026-12-17 12:44:16',
    'updated_at' => '2026-12-17 12:44:16',
  ),
) as $row) {
            unset($row['interface_id']);
            DB::table('interface_images')->updateOrInsert(['id' => $row['id']], $row);
        }
    }
}
