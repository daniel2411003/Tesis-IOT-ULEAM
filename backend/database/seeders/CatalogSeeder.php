<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        foreach (array (
  0 => 
  array (
    'id' => 2,
    'nombre' => 'Acuicultura / Camaroneras',
    'color' => 'gold',
    'colorHex' => '#ca8a04',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 15:11:27',
    'nombre_en' => 'Aquaculture / Shrimp Farms',
  ),
  1 => 
  array (
    'id' => 3,
    'nombre' => 'Agricultura Inteligente',
    'color' => 'green',
    'colorHex' => '#16a34a',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 15:11:27',
    'nombre_en' => 'Smart Agriculture',
  ),
  2 => 
  array (
    'id' => 4,
    'nombre' => 'Sistemas Ambientales',
    'color' => 'purple',
    'colorHex' => '#9333ea',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 15:11:28',
    'nombre_en' => 'Environmental Systems',
  ),
  3 => 
  array (
    'id' => 5,
    'nombre' => 'Calidad del Agua',
    'color' => '#1d2533',
    'colorHex' => '#1d2533',
    'created_at' => '2026-08-03 15:23:14',
    'updated_at' => '2026-08-03 17:17:52',
    'nombre_en' => 'Water Quality',
  ),
  4 => 
  array (
    'id' => 7,
    'nombre' => 'Calidad del Aire',
    'color' => '#94C11F',
    'colorHex' => '#94C11F',
    'created_at' => '2026-09-21 16:13:44',
    'updated_at' => '2026-09-21 16:13:44',
    'nombre_en' => 'Air quality',
  ),
  5 => 
  array (
    'id' => 8,
    'nombre' => 'Estación Meteorologica',
    'color' => '#94C11F',
    'colorHex' => '#94C11F',
    'created_at' => '2026-09-23 17:08:10',
    'updated_at' => '2026-09-23 17:08:10',
    'nombre_en' => 'Weather Station',
  ),
) as $row) {
            DB::table('categories')->updateOrInsert(['id' => $row['id']], $row);
        }
        foreach (array (
  0 => 
  array (
    'id' => 1,
    'nombre' => 'Campus Central ULEAM (Manta)',
    'descripcion' => 'Campus principal de la Universidad Laica Eloy Alfaro de Manabí',
    'latitud' => '-0.95213600',
    'longitud' => '-80.74233700',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 18:03:04',
    'nombre_en' => 'ULEAM Central Campus (Manta)',
    'descripcion_en' => 'Main campus of the Eloy Alfaro Secular University of Manabí',
  ),
  1 => 
  array (
    'id' => 2,
    'nombre' => 'Campus Chone ULEAM',
    'descripcion' => 'Extensión Chone de la Universidad Laica Eloy Alfaro de Manabí',
    'latitud' => '-0.69742400',
    'longitud' => '-80.09887700',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 18:03:05',
    'nombre_en' => 'Campus Chone ULEAM',
    'descripcion_en' => 'Chone Extension of the Eloy Alfaro Lay University of Manabí',
  ),
  2 => 
  array (
    'id' => 3,
    'nombre' => 'Campus Pedernales ULEAM',
    'descripcion' => 'Extensión Pedernales - Monitoreo Costero',
    'latitud' => '0.07185000',
    'longitud' => '-80.05260000',
    'created_at' => '2026-08-03 14:48:49',
    'updated_at' => '2026-08-03 18:03:05',
    'nombre_en' => 'Campus Pedernales ULEAM',
    'descripcion_en' => 'Pedernales Extension - Coastal Monitoring',
  ),
  3 => 
  array (
    'id' => 5,
    'nombre' => 'Universidad Laica Eloy Alfaro de Manabí',
    'descripcion' => 'Facultad Ciencias del Mar',
    'latitud' => '-0.95041300',
    'longitud' => '-80.74581300',
    'created_at' => '2026-11-11 19:12:53',
    'updated_at' => '2026-11-11 19:12:53',
    'nombre_en' => 'Eloy Alfaro Secular University of Manabí',
    'descripcion_en' => 'Faculty of Marine Sciences',
  ),
) as $row) {
            DB::table('locations')->updateOrInsert(['id' => $row['id']], $row);
        }
        foreach (array (
  0 => 
  array (
    'id' => 25,
    'titulo' => '¡LA ULEAM HACE HISTORIA EN EL IEEEXtreme 20.0!',
    'autor' => 'IEEE ULEAM',
    'contenido' => '[{"id":1793931748786,"type":"text","value":"<span style=\\"color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">La Universidad Laica Eloy Alfaro de Manabí (ULEAM) marcó un precedente en su trayectoria académica al participar por primera vez en el </span><span style=\\"color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">IEEEXtreme 20.0</span><span style=\\"color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">, la maratón internacional de programación competitiva organizada por el Institute of Electrical and Electronics Engineers (IEEE).</span>"},{"id":1793931821445.2944,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845ee64.webp"},{"id":1793931827110.1667,"type":"text","value":"<p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">En esta edición, 8.698 equipos de más de 70 países se enfrentaron durante 24 horas consecutivas a desafíos algorítmicos, matemáticos y computacionales. En Ecuador, la competencia reunió a delegaciones de más de 20 universidades, entre ellas ESPOL, EPN, USFQ, Yachay Tech, UPS y otras instituciones de reconocido prestigio académico y tecnológico.</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">En este exigente escenario, la ULEAM estuvo representada por cuatro equipos de las carreras de Ingeniería en Tecnologías de la Información e Ingeniería en Software, alcanzando resultados destacados en las clasificaciones nacional e internacional:</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\"><span style=\\"font-weight: bolder;\\">Resultados de los equipos Uleam</span></p><ul class=\\"wp-block-list\\" style=\\"margin-top: 0px; margin-bottom: 1rem; list-style: none; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\"><li><span style=\\"font-weight: bolder;\\">BRATZCODE:</span> puesto 17 en Ecuador y 236 a nivel mundial. Líder: Mildreth Guanoluisa Moreira.</li><li><span style=\\"font-weight: bolder;\\">HANSOLO:</span> puesto 20 en Ecuador y 270 a nivel mundial. Líder: Joel Molina.</li><li><span style=\\"font-weight: bolder;\\">TRICODEEVOLUTION:</span> puesto 35 en Ecuador y 599 a nivel mundial. Líder: Anthony Josué Solórzano Roldán, junto a Mario Andrés Soriano Gutiérrez y George Joseph Paredes Carrillo.</li><li><span style=\\"font-weight: bolder;\\">COMPANY69:</span> puesto 36 en Ecuador y alrededor del puesto 600 a nivel mundial. Líder: Jorge Eduardo Karpite Zambrano, junto a Santiago Joel Álvarez Mendoza y Erick Ramiro Vilela Cevallos.</li></ul><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">Uno de los resultados más significativos fue posicionar a dos equipos entre los 20 mejores de Ecuador, mientras BRATZCODE alcanzó el puesto 236 mundial, compitiendo frente a miles de equipos de todo el planeta. Durante la jornada, tres de nuestros equipos también llegaron a ubicarse entre los diez mejores del país.</p>"},{"id":1793931846592.3955,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845f307.webp"},{"id":1793931852897.4065,"type":"text","value":"<p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\"><b>Una iniciativa impulsada por IEEE Uleam</b></p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">Esta primera participación institucional fue promovida por la Rama Estudiantil IEEE ULEAM, a través de su Capítulo Estudiantil de Computer Society, que impulsó la convocatoria, motivó a los estudiantes y coordinó la conformación de los equipos representantes de la universidad.</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">La iniciativa fue liderada por Mildreth Guanoluisa Moreira, Chair de la Rama Estudiantil IEEE ULEAM y Embajadora Oficial de IEEEXtreme, quien también participó como líder del equipo BRATZCODE.</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">Se contó con el acompañamiento de la Ing. Maholy Velásquez, Advisor de Women in Engineering (WIE) IEEE ULEAM, y la supervisión del Ing. Willian Zamora, Proctor y Advisor, docentes de la Carrera de Software y Tecnologías de la Información, quienes respaldaron el desarrollo de esta experiencia bajo los lineamientos oficiales de IEEE.</p>"},{"id":1793931889212.7517,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845f690.webp"},{"id":1793931892949.9019,"type":"text","value":"<p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\"><span style=\\"font-weight: bolder;\\">Un primer paso hacia nuevos escenarios internacionales</span></p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">Más allá de las posiciones alcanzadas, esta experiencia permitió a nuestros estudiantes fortalecer sus capacidades de programación, pensamiento lógico, resolución de problemas y trabajo en equipo bajo presión, representando a la ULEAM en uno de los escenarios más exigentes de la tecnología a nivel mundial.</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">Desde la Rama Estudiantil IEEE ULEAM se reafirma el compromiso de continuar generando oportunidades de formación, innovación y participación internacional, motivando a más estudiantes y universidades a sumarse a estos espacios de crecimiento tecnológico.</p><p class=\\"wp-block-paragraph\\" style=\\"margin-bottom: 1rem; color: rgb(33, 37, 41); font-family: Montserrat, sans-serif; font-size: 16px; text-align: justify;\\">La primera participación de la ULEAM en IEEEXtreme 20.0 no solo deja resultados históricos, sino que abre el camino para futuras generaciones que llevarán el talento de nuestra universidad a nuevos desafíos globales.</p>"}]',
    'imagen_url' => '/uploads/noticias/noticia_1793931908_6aed3a845da96.webp',
    'estado' => 'Publicado',
    'created_at' => '2026-11-05 21:25:16',
    'updated_at' => '2026-11-05 21:48:39',
    'titulo_en' => 'ULEAM MAKES HISTORY IN IEEEXtreme 20.0!',
    'contenido_en' => '[{"id":1793931748786,"type":"text","value":"QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS"},{"id":1793931821445.2944,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845ee64.webp"},{"id":1793931827110.1667,"type":"text","value":"QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS"},{"id":1793931846592.3955,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845f307.webp"},{"id":1793931852897.4065,"type":"text","value":"QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS"},{"id":1793931889212.7517,"type":"image","value":"/uploads/noticias/noticia_1793931908_6aed3a845f690.webp"},{"id":1793931892949.9019,"type":"text","value":"QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS"}]',
  ),
) as $row) {
            DB::table('news_articles')->updateOrInsert(['id' => $row['id']], $row);
        }
    }
}
