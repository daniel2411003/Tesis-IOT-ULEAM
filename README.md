# Plataforma de Monitoreo IoT — ULEAM

Sistema web para la gestión, monitoreo en tiempo real, alertas y divulgación científica de estaciones y sensores IoT.

---

## Requisitos Previos
Programas usados + versión usada:
- **PHP** v8.5
- **Composer** v2.11.4​
- **Node.js** v24.24.0​
- **Python** v3.15.3​
- **PostgreSQL** v18.7-4​
- **Visual Studio Code** v1.151.0​
- **Git** v2.56.2.1​ 


---

## Archivos que NO se suben a GitHub (`.gitignore`)

Al clonar el repositorio desde cero, estas carpetas/archivos no existen y deben generarse con los pasos de instalación:
- `backend/vendor/` (dependencias de PHP)
- `backend/.env` (variables de entorno y conexión a PostgreSQL)
- `frontend/node_modules/` (dependencias de Node)
- `frontend/.env` (si aplica)
- `backend/public/storage` (enlace simbólico de archivos subidos)

---

## INSTALAR PHP (RECOMENDADO DESDE WINDOWSPOWERSHELL)

Ejecutar el siguiente comando
```bash
winget install PHP.PHP.8.5
```

Habilitar scripts para tu usuario 
```bash
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## INSTALAR PROGRAMAS DESDE SU SITIO OFICIAL

- NODE JS (DAR en todas las opciones "Next")
- COMPOSER (Necesario PHP antes de instalar este programa)
- PYTHON (MARCAR AL INICIO LA OPCÓN DE "Add python.exe to PATH")
- GIT (DAR en todas las opciones "Next")
- NODE JS (DAR en todas las opciones "Next")
- VISUAL STUDIO CODE (DAR en todas las opciones "Next")
- POSTGRESQL (Definir clave maestra bien)

---


## 1. Configuración del Backend (Laravel)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan storage:link
```

Edita `backend/.env` con los datos de tu base de datos PostgreSQL:
Dentro de PostgreSQL debe estar creado la base de datos, ademas ajustar los campos según las credenciales de la base de datos por ejemplo:
```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=iotlocal
DB_USERNAME=postgres
DB_PASSWORD=tu_password
```

Luego ejecuta migraciones, seeders y el enlace de almacenamiento:
```bash
php artisan migrate
php artisan db:seed​​
```

Inicia el servidor API y el servidor WebSocket (Reverb) en terminales separadas:
```bash
php artisan serve
```
```bash
php artisan reverb:start
```

---
PUESTO QUE SE EJECUTARON SEEDERS, HAY QUE SINCRONIZAR LA SECUENCIA DE ESTOS, EJECUTANDO EL SIGUIENTE COMANDO:
```bash
'foreach (DB::select("SELECT tablename FROM pg_tables WHERE schemaname = ''public''") as $t) { try { $seq = DB::selectOne("SELECT pg_get_serial_sequence(?, ''id'') as s", [$t->tablename]); if ($seq && $seq->s) { DB::statement("SELECT setval(?, COALESCE((SELECT MAX(id) FROM \"{$t->tablename}\"), 1))", [$seq->s]); } } catch (\Throwable $e) {} } echo "ALL_SYNCED\n";' | php artisan tinker

```

## 2. Configuración del Listener IoT (Python)

En otra terminal, dentro de `backend/`:
```bash
cd backend
#Nota si por alguna razón la terminal de Visual Studio Code no deja instalar los paquetes, se recomienda hacerlo desde cmd o windows powershell ingreso a este mismo directorio del proyecto /backend:
pip install paho-mqtt requests psycopg2-binary python-dotenv
python MQTT_LISTENER.py
```
No

---

## 3. Configuración del Frontend (React + Vite)

En otra terminal, dentro de `frontend/`:
```bash
cd frontend
npm install
npm run dev
```

La aplicación quedará disponible en `http://localhost:5173`.

---

## Credenciales por Defecto (Seeders)

- **Superusuario:** `admin@uleam.edu.ec` / `admin123`
- **Clave Maestra (4 dígitos):** `1234` (Recuperación: Ciudad `MANTA`, Mascota `FIRULAYS`, Apodo `IOTULEAM`)
- **Otros roles:** `observador@uleam.edu.ec` (`observador123`), `escritor@uleam.edu.ec` (`escritor123`), `noticiero@uleam.edu.ec` (`noticiero123`), `ubicador@uleam.edu.ec` (`ubicador123`), `estudiante@uleam.edu.ec` (`estudiante123`), `editor@uleam.edu.ec` (`editor123`).

---

## Compilación para Producción (Servidor)

```bash
cd frontend
npm run build
```
