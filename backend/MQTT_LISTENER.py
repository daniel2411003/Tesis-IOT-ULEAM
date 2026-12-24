import os
import time
import json
import random
import threading

_api_rest_cache = {}
_api_rest_cache_lock = threading.Lock()
from datetime import datetime, timezone, timedelta
import base64
import struct
import threading
import requests
import random
import threading

_api_rest_cache = {}
_api_rest_cache_lock = threading.Lock()
import socket
import re
import hashlib
import hmac
from paho.mqtt.client import Client as MQTTClient
from paho.mqtt.properties import Properties
from paho.mqtt.packettypes import PacketTypes

try:
    from paho.mqtt.enums import CallbackAPIVersion
    HAS_PAHO_V2 = True
except ImportError:
    HAS_PAHO_V2 = False
    CallbackAPIVersion = None

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# IP y puerto centralizados para la comunicación con la API
API_HOST = os.getenv("API_HOST", "127.0.0.1")
API_PORT = os.getenv("API_PORT", "8000")

API_BASE_URL = f"http://{API_HOST}:{API_PORT}/api"
API_URL_NODOS = f"{API_BASE_URL}/nodos/internal"
API_URL_LECTURAS = f"{API_BASE_URL}/lecturas"
DEFAULT_REGION = "us915_0"

MQTT_RC_MESSAGES = {
    0: "Conexión exitosa",
    1: "Conexión rechazada: Versión de protocolo MQTT incorrecta o no soportada",
    2: "Conexión rechazada: Identificador de cliente (client_id) no válido",
    3: "Conexión rechazada: Servidor broker no disponible o fuera de servicio",
    4: "Conexión rechazada: Usuario o contraseña incorrectos",
    5: "Conexión rechazada: No autorizado para acceder al broker",
    128: "Error no especificado (MQTT v5)",
    134: "Usuario o contraseña inválidos (MQTT v5)",
    135: "No autorizado (MQTT v5)",
    142: "Sesión no válida (MQTT v5)",
}

# ============================================================
#  ESQUEMAS DE DECODIFICACIÓN BINARIA POR ESTACIÓN
# ============================================================
# Clave: puede ser el 'devEUI', 'deviceName' o el 'serial_number' de la Web (en minúsculas).
# Formato struct: '>h' (int16 Big-Endian), '>H' (uint16), '>i' (int32), '>I' (uint32), '>f' (float32)
#                 Usa '<' en lugar de '>' si el sensor es Little-Endian.
ESQUEMAS_BINARIOS = {
    "radio-boya": [
        {"campo": "temperatura",   "offset": 0, "fmt": ">h", "escala": 100.0, "centinela": -32768},
        {"campo": "conductividad", "offset": 2, "fmt": ">I", "escala": 10.0,  "centinela": 0xFFFFFFFF},
        {"campo": "oxigeno",       "offset": 6, "fmt": ">h", "escala": 100.0, "centinela": -32768},
    ],
    # Ejemplo para agregar otra estación en el futuro:
    # "estacion-viento-02": [
    #     {"campo": "velocidad_viento", "offset": 0, "fmt": ">H", "escala": 10.0, "centinela": 0xFFFF},
    #     {"campo": "direccion_viento", "offset": 2, "fmt": ">H", "escala": 1.0,  "centinela": 0xFFFF},
    # ],
}


def get_rc_description(rc):
    if isinstance(rc, int):
        return MQTT_RC_MESSAGES.get(rc, f"Código de retorno/razón no estándar (rc={rc})")
    return str(rc)


def decodificar_binario_generico(raw_str, esquema):
    """Decodifica cualquier payload Base64 o Hex según el esquema de la estación."""
    if not raw_str or not esquema:
        return {}

    try:
        if all(c in "0123456789abcdefABCDEF" for c in raw_str) and len(raw_str) % 2 == 0:
            crudo = bytes.fromhex(raw_str)
        else:
            crudo = base64.b64decode(raw_str)
    except Exception:
        return {}

    resultado = {}
    for regla in esquema:
        fmt = regla["fmt"]
        offset = regla["offset"]
        size = struct.calcsize(fmt)

        if offset + size > len(crudo):
            continue

        valor_raw = struct.unpack_from(fmt, crudo, offset)[0]

        if regla.get("centinela") is not None and valor_raw == regla["centinela"]:
            resultado[regla["campo"]] = None
        else:
            escala = regla.get("escala", 1.0)
            resultado[regla["campo"]] = round(valor_raw / escala, 2) if escala != 1.0 else valor_raw

    return resultado


def buscar_esquema(payload_bruto, serial_esperado):
    """Busca si existe un esquema binario para este devEUI, deviceName o serial."""
    candidatos = [
        payload_bruto.get("devEUI"),
        payload_bruto.get("deveui"),
        payload_bruto.get("deviceName"),
        serial_esperado,
    ]
    for c in candidatos:
        if c and str(c).strip().lower() in ESQUEMAS_BINARIOS:
            return ESQUEMAS_BINARIOS[str(c).strip().lower()]
    return None


def normalizar_payload(payload_bruto, serial_esperado):
    """
    Analiza un JSON entrante y valida contra la configuración dinámica establecida en la Web:
    1. Si viene decodificado por gateway (ChirpStack / Milesight codec), extrae todo automáticamente.
    2. Si viene en binario crudo ('data', 'payload', 'frmPayload', 'rawData'), aplica su esquema si existe.
    3. Si es JSON normal, lo pasa limpio.
    4. Elimina nulos y objetos/listas anidados para evitar Error 500 en Laravel.
    """
    if not isinstance(payload_bruto, dict):
        return None

    payload_limpio = {"Sensor": serial_esperado}

    # 1. ¿Viene ya decodificado por el gateway (ChirpStack v4 / Milesight Codec)?
    objeto_decodificado = None
    if "deviceInfo" in payload_bruto and "object" in payload_bruto:
        dev_eui = str(payload_bruto["deviceInfo"].get("devEui", "")).strip()
        if dev_eui and dev_eui.lower() != str(serial_esperado).strip().lower():
            return None
        objeto_decodificado = payload_bruto.get("object")
    else:
        for clave_obj in ("object", "decoded", "objectJSON"):
            val = payload_bruto.get(clave_obj)
            if isinstance(val, dict) and val:
                objeto_decodificado = val
                break
            elif isinstance(val, str) and val.strip().startswith("{"):
                try:
                    objeto_decodificado = json.loads(val)
                    break
                except Exception:
                    pass

    if isinstance(objeto_decodificado, dict) and objeto_decodificado:
        payload_limpio.update(objeto_decodificado)

    # 2. ¿Viene un payload binario crudo y tenemos esquema registrado?
    else:
        esquema = buscar_esquema(payload_bruto, serial_esperado)
        raw_data = next(
            (payload_bruto[k] for k in ("data", "payload", "frmPayload", "rawData") if k in payload_bruto),
            None
        )

        if esquema and isinstance(raw_data, str):
            payload_limpio.update(decodificar_binario_generico(raw_data, esquema))

        # 3. Formato con clave "Sensor" explícita en el JSON
        elif "Sensor" in payload_bruto:
            sensor_recibido = str(payload_bruto["Sensor"]).strip()
            if sensor_recibido.lower() != str(serial_esperado).strip().lower():
                return None
            payload_limpio.update(payload_bruto)
            payload_limpio["Sensor"] = serial_esperado

        # 4. Formato genérico (sin clave "Sensor" en el JSON, llega directo al Topic de la Web)
        else:
            for k, v in payload_bruto.items():
                if k != "Sensor":
                    payload_limpio[k] = v

    # 5. Filtro anti-null, anti-objetos anidados (evita Error 500 en Laravel) y normalización de fecha
    payload_filtrado = {}
    for clave, valor in payload_limpio.items():
        if valor is not None and not isinstance(valor, (dict, list)):
            payload_filtrado[clave] = valor

    if "dateTime" in payload_filtrado and isinstance(payload_filtrado["dateTime"], str):
        dt_str = payload_filtrado["dateTime"].strip()
        if "/" in dt_str:
            try:
                parts = dt_str.split(" ")
                date_parts = parts[0].split("/")
                if len(date_parts) == 3:
                    d, m, y = date_parts[0], date_parts[1], date_parts[2]
                    time_part = parts[1] if len(parts) > 1 else "00:00:00"
                    payload_filtrado["dateTime"] = f"{y}-{m.zfill(2)}-{d.zfill(2)} {time_part}"
            except Exception:
                pass

    return payload_filtrado if len(payload_filtrado) >= 1 else None


class NodeListener(threading.Thread):
    def __init__(self, node_data):
        super().__init__()
        self.node_data = node_data
        self.is_running = True
        self.client = None
        # Prefix client_id to avoid collision with simulators
        self.client_id = f"listener-{node_data.get('serial_number')}-{random.randint(100,999)}" if node_data.get('serial_number') else f"listener-{random.randint(1000,9999)}"
        self.broker = node_data.get('broker') or 'broker.hivemq.com'
        self.port = int(node_data.get('port') or 1883)
        loc_slug = node_data.get('location_slug') if (node_data.get('location_slug') and isinstance(node_data.get('location_slug'), str)) else (node_data.get('serial_number') or 'general')
        self.topic_data = node_data.get('topic_data') or f"iot_uleam/{loc_slug}"
        self.use_v5 = bool(node_data.get('use_mqtt_v5', False))
        self.username = node_data.get('username')
        self.password = node_data.get('password')
        self.region = node_data.get('region') or DEFAULT_REGION
        self.allowed_json_keys = {
            str(l.get('json_key') or l.get('data_type')).strip().lower()
            for l in (node_data.get('lecturas') or [])
            if (l.get('json_key') or l.get('data_type'))
        }

    def on_connect(self, client, userdata, flags, reason_code, properties=None):
        node_name = self.node_data.get('nombre', 'Desconocido')
        if reason_code == 0:
            print(f"✅ [{node_name}] LISTENER Conectado exitosamente a {self.broker}:{self.port}")
            if self.topic_data:
                macro_topic = self.topic_data.strip().rstrip('/')
                self.client.subscribe(macro_topic)
                self.client.subscribe(f"{macro_topic}/#")
                print(f"👂 [{node_name}] Suscrito a topic macro '{macro_topic}' y subtopics '{macro_topic}/#'")
            else:
                print(f"⚠️ [{node_name}] Conectado pero no tiene 'topic_data' configurado para suscribirse.")

            # Si tiene métricas individuales con is_simulated=True, iniciar hilo periódico solo mientras esté conectado
            lecturas = self.node_data.get('lecturas', [])
            sim_lecturas = [l for l in lecturas if l.get('is_simulated') and l.get('data_type')]
            if sim_lecturas and not getattr(self, '_sim_thread_started', False):
                self._sim_thread_started = True
                def _mqtt_sim_loop():
                    freq = int(self.node_data.get('live_frequency') or 60)
                    while getattr(self, 'running', True):
                        if self.client.is_connected():
                            sim_payload = {
                                'serial_number': self.node_data.get('serial_number', ''),
                                'Sensor': self.node_data.get('serial_number', ''),
                                'dateTime': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                            }
                            for _lec in sim_lecturas:
                                _min = float(_lec.get('min_expected') if _lec.get('min_expected') is not None else 0)
                                _max = float(_lec.get('max_expected') if _lec.get('max_expected') is not None else 100)
                                if _min >= _max:
                                    _max = _min + 10.0
                                sim_payload[_lec['data_type']] = round(random.uniform(_min, _max), 2)
                            try:
                                res = requests.post(
                                    API_URL_LECTURAS,
                                    json=sim_payload,
                                    headers={'X-Node-Serial': self.node_data.get('serial_number', ''), 'Content-Type': 'application/json'},
                                    timeout=5
                                )
                                if res.status_code in [200, 201]:
                                    print(f"🎲 [{node_name}] (MQTT Simulado) Enviado y guardado: {sim_payload}")
                                else:
                                    print(f"❌ [{node_name}] Error API Simulación ({res.status_code}): {res.text}")
                            except Exception as _sim_err:
                                print(f"⚠️ [{node_name}] Error enviando simulación MQTT: {_sim_err}")
                        time.sleep(freq)
                threading.Thread(target=_mqtt_sim_loop, daemon=True).start()
        else:
            reason_desc = get_rc_description(reason_code)
            print(
                f"❌ [{node_name}] LISTENER Fallo de conexión MQTT con {self.broker}:{self.port}\n"
                f"   ➔ Código rc: {reason_code}\n"
                f"   ➔ Diagnóstico: {reason_desc}\n"
                f"   ➔ Configuración: MQTT v{5 if self.use_v5 else 4}, Usuario: '{self.username or 'Sin usuario'}'"
            )

    def on_disconnect(self, client, userdata, *args, **kwargs):
        node_name = self.node_data.get('nombre', 'Desconocido')
        reason_code = args[1] if len(args) > 1 else (args[0] if len(args) > 0 else 0)
        if reason_code == 0:
            print(f"ℹ️ [{node_name}] LISTENER Desconectado limpiamente del broker ({self.broker}).")
        else:
            reason_desc = get_rc_description(reason_code)
            print(
                f"⚠️ [{node_name}] LISTENER Desconexión imprevista del broker {self.broker}:{self.port}\n"
                f"   ➔ Código rc: {reason_code} ({reason_desc})"
            )

    def on_message(self, client, userdata, msg):
        try:
            payload_bruto = json.loads(msg.payload.decode('utf-8'))
            serial_number = self.node_data.get('serial_number')

            # Pasamos el JSON por el normalizador
            payload_normalizado = normalizar_payload(payload_bruto, serial_number)

            if not payload_normalizado:
                print(
                    f"⚠️ [{self.node_data['nombre']}] "
                    f"Mensaje ignorado o no reconocido en {msg.topic}: {payload_bruto}"
                )
                return

            if not payload_normalizado.get('region'):
                payload_normalizado['region'] = self.region

            # Registrar el topic MQTT de procedencia para diferenciar subtopics
            payload_normalizado['topic'] = msg.topic
            payload_normalizado['_mqtt_topic'] = msg.topic

            # Formatear hora local (UTC-5 Ecuador) y filtrar solo claves JSON configuradas en el nodo
            raw_time = payload_normalizado.get('time') or payload_normalizado.get('dateTime')
            ecu_time_str = datetime.now(timezone(timedelta(hours=-5))).strftime('%H:%M:%S')
            if isinstance(raw_time, str) and raw_time.strip():
                try:
                    dt_parsed = datetime.fromisoformat(raw_time.strip().replace('Z', '+00:00'))
                    if dt_parsed.tzinfo is None:
                        dt_parsed = dt_parsed.replace(tzinfo=timezone.utc)
                    ecu_time_str = dt_parsed.astimezone(timezone(timedelta(hours=-5))).strftime('%H:%M:%S')
                except Exception:
                    pass

            ignored_meta = {'sensor', 'deveui', 'devicename', 'time', 'datetime', 'region', 'topic', '_mqtt_topic', 'rssi', 'snr', 'sf', 'fcnt'}
            if self.allowed_json_keys:
                filtered_log = {
                    k: v for k, v in payload_normalizado.items()
                    if str(k).strip().lower() in self.allowed_json_keys
                }
            else:
                filtered_log = {
                    k: v for k, v in payload_normalizado.items()
                    if str(k).strip().lower() not in ignored_meta and not any(str(k).lower().startswith(p) for p in ('rssi-', 'snr-', 'sf-', 'fcnt-'))
                }

            print(f"📥 [{self.node_data['nombre']}] ({msg.topic}) ({ecu_time_str}) {filtered_log}")

            secret = os.getenv("INTERNAL_API_SECRET", "tesis_iot_internal_secret_2026")
            headers = {
                'Content-Type': 'application/json',
                'X-Internal-Secret': secret
            }

            # Inyectar valores aleatorios para métricas individuales marcadas con is_simulated
            for _lec in self.node_data.get('lecturas', []):
                if _lec.get('is_simulated') and _lec.get('data_type'):
                    _sub = (_lec.get('subtopic') or '').strip()
                    if not _sub or _sub == str(msg.topic).strip():
                        _min_v = float(_lec['min_expected']) if _lec.get('min_expected') is not None else 0.0
                        _max_v = float(_lec['max_expected']) if _lec.get('max_expected') is not None else 100.0
                        if _min_v > _max_v:
                            _min_v, _max_v = _max_v, _min_v
                        payload_normalizado[_lec['data_type']] = round(random.uniform(_min_v, _max_v), 2)

            res = requests.post(
                API_URL_LECTURAS,
                json=payload_normalizado,
                headers=headers,
                timeout=5
            )

            if res.status_code in [200, 201]:
                print("   ✅ Datos guardados y emitidos vía WebSocket.")
            else:
                print(
                    f"   ❌ Error API Backend: "
                    f"{res.status_code} - {res.text}"
                )

        except json.JSONDecodeError as e:
            print(f"   ❌ Payload MQTT no es JSON válido: {e}")

        except requests.RequestException as e:
            print(f"   ❌ Error comunicando con la API: {e}")

        except Exception as e:
            print(f"   ❌ Error procesando mensaje MQTT: {e}")

    def run(self):
        node_name = self.node_data.get('nombre', 'Desconocido')
        print(f"🔄 [{node_name}] Intentando conectar a broker MQTT {self.broker}:{self.port}...")
        try:
            protocol = 5 if self.use_v5 else 4

            if HAS_PAHO_V2 and CallbackAPIVersion:
                self.client = MQTTClient(CallbackAPIVersion.VERSION2, client_id=self.client_id, protocol=protocol)
            else:
                self.client = MQTTClient(client_id=self.client_id, protocol=protocol)

            if self.username and self.password:
                self.client.username_pw_set(self.username, self.password)

            self.client.on_connect = self.on_connect
            self.client.on_disconnect = self.on_disconnect
            self.client.on_message = self.on_message

            if self.use_v5:
                properties = Properties(PacketTypes.CONNECT)
                properties.SessionExpiryInterval = 3600
                self.client.connect(self.broker, self.port, keepalive=60, properties=properties)
            else:
                self.client.connect(self.broker, self.port, keepalive=60)

            self.client.loop_start()
            while self.is_running:
                time.sleep(1)
        except socket.gaierror as e:
            print(
                f"❌ [{node_name}] Error de resolución DNS / Dominio invalido:\n"
                f"   ➔ Servidor broker '{self.broker}' no pudo ser localizado.\n"
                f"   ➔ Detalle del sistema: {e}"
            )
        except ConnectionRefusedError as e:
            print(
                f"❌ [{node_name}] Conexión rechazada en socket:\n"
                f"   ➔ El broker en '{self.broker}:{self.port}' rechazó la conexión (¿Broker no iniciado o puerto incorrecto?).\n"
                f"   ➔ Detalle del sistema: {e}"
            )
        except TimeoutError as e:
            print(
                f"❌ [{node_name}] Tiempo de espera de red agotado (Timeout):\n"
                f"   ➔ El broker '{self.broker}:{self.port}' no respondió a tiempo (¿Red inalcanzable o puerto bloqueado?).\n"
                f"   ➔ Detalle del sistema: {e}"
            )
        except Exception as e:
            print(
                f"❌ [{node_name}] Error al iniciar conexión listener:\n"
                f"   ➔ Tipo de excepción: {type(e).__name__}\n"
                f"   ➔ Detalle: {e}"
            )

    def stop(self):
        self.is_running = False
        if self.client:
            try:
                self.client.loop_stop()
                self.client.disconnect()
            except Exception:
                pass
        print(f"⏹️ [{self.node_data.get('nombre', 'Desconocido')}] Listener detenido.")


class ApiRestPoller(threading.Thread):
    def __init__(self, node_data):
        super().__init__()
        self.node_data = node_data
        self.is_running = True

    def poll_external_api(self):
        url_api = self.node_data.get('url_api')
        if not url_api:
            return

        node_name = self.node_data.get('nombre', 'Nodo API REST')
        serial_number = self.node_data.get('serial_number')
        api_key = self.node_data.get('api_key') or ''
        application_key = self.node_data.get('application_key') or ''

        target_fetch_url = url_api
        mac_to_match = None
        headers = {}
        params = {}

        url_lower = url_api.lower()
        is_weatherlink = "weatherlink.com" in url_lower
        is_ambient = "ambientweather.net" in url_lower

        if is_weatherlink:
            api_secret = application_key or api_key

            # Extraer api-key de la URL si no viene en api_key
            effective_api_key = api_key
            m_key = re.search(r'[?&]api-key=([^&]+)', url_api, re.IGNORECASE)
            if m_key:
                effective_api_key = m_key.group(1)

            if api_secret:
                headers['X-Api-Secret'] = api_secret

                # Cálculo de firma HMAC para WeatherLink v2
                t = int(time.time())
                params['t'] = t

                m_station = re.search(r'/v2/current/(\d+)', url_api, re.IGNORECASE)
                if m_station and effective_api_key:
                    station_id = m_station.group(1)
                    msg_to_hash = f"api-key{effective_api_key}station-id{station_id}t{t}"
                    sig = hmac.new(api_secret.encode('utf-8'), msg_to_hash.encode('utf-8'), hashlib.sha256).hexdigest()
                    params['api-signature'] = sig

            if effective_api_key and 'api-key=' not in url_api:
                params['api-key'] = effective_api_key

        elif is_ambient:
            mac_match = re.search(r'([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})', url_api)
            if mac_match:
                mac_to_match = mac_match.group(0).upper().replace('-', ':')
            target_fetch_url = "https://rt.ambientweather.net/v1/devices"

            if api_key and 'apiKey=' not in target_fetch_url:
                params['apiKey'] = api_key
            if application_key and 'applicationKey=' not in target_fetch_url:
                params['applicationKey'] = application_key
        else:
            # API REST Genérica
            if api_key and 'apiKey=' not in url_api and 'api-key=' not in url_api:
                params['apiKey'] = api_key
            if application_key and 'applicationKey=' not in url_api and 'secret=' not in url_api:
                params['applicationKey'] = application_key

        try:
            cache_key = f"{target_fetch_url}|{json.dumps(params, sort_keys=True)}"
            now_ts = time.time()
            json_data = None

            with _api_rest_cache_lock:
                cached = _api_rest_cache.get(cache_key)
                if cached and (now_ts - cached[0]) < 50:
                    json_data = cached[1]
                else:
                    res = requests.get(target_fetch_url, params=params, headers=headers, timeout=10)
                    if res.status_code != 200:
                        print(f"⚠️ [{node_name}] (API REST: {target_fetch_url}) HTTP {res.status_code}: {res.text[:150]}")
                        return

                    json_data = res.json()
                    if not json_data:
                        print(f"⚠️ [{node_name}] Respuesta vacía desde API REST ({target_fetch_url})")
                        return

                    _api_rest_cache[cache_key] = (time.time(), json_data)

            readings_map = {}

            # 1. Estructura Davis WeatherLink (sensors -> data -> [ { temp: ..., hum: ... } ])
            if isinstance(json_data, dict) and 'sensors' in json_data and isinstance(json_data['sensors'], list):
                for sensor in json_data['sensors']:
                    if isinstance(sensor, dict) and 'data' in sensor and isinstance(sensor['data'], list):
                        for reading in sensor['data']:
                            if isinstance(reading, dict):
                                readings_map.update(reading)
            # 2. Estructura Ambient Weather o lista de dispositivos
            elif isinstance(json_data, list):
                if len(json_data) > 0:
                    matched_obj = json_data[0]
                    if mac_to_match:
                        for dev in json_data:
                            if isinstance(dev, dict) and dev.get('macAddress', '').upper() == mac_to_match:
                                matched_obj = dev
                                break
                    if isinstance(matched_obj, dict):
                        readings_map = matched_obj.get('lastData', matched_obj.get('last_data', matched_obj))
            # 3. Objeto con lastData o data directo
            elif isinstance(json_data, dict):
                if 'lastData' in json_data or 'data' in json_data:
                    sub = json_data.get('lastData', json_data.get('data'))
                    if isinstance(sub, list) and len(sub) > 0 and isinstance(sub[0], dict):
                        readings_map = sub[0]
                    elif isinstance(sub, dict):
                        readings_map = sub
                    else:
                        readings_map = json_data
                else:
                    readings_map = json_data

            if not readings_map or not isinstance(readings_map, dict):
                print(f"⚠️ [{node_name}] Estructura de datos no válida recibida desde API REST ({target_fetch_url})")
                return

            # Extraer únicamente las claves de métricas (json_key) registradas para este nodo
            configured_keys = set()
            for item in self.node_data.get('lecturas', []):
                dt = item.get('data_type')
                if dt:
                    configured_keys.add(str(dt).strip().lower())

            # Si lecturas venía vacío en node_data, consultar las métricas del nodo desde el backend
            if not configured_keys and self.node_data.get('id'):
                try:
                    res_node = requests.get(f"{API_BASE_URL}/nodos/{self.node_data.get('id')}", timeout=5)
                    if res_node.status_code == 200:
                        n_data = res_node.json()
                        for card in n_data.get('sensor_cards', []):
                            for m in card.get('metrics', []):
                                if m.get('json_key'):
                                    configured_keys.add(str(m.get('json_key')).strip().lower())
                except Exception:
                    pass

            if not configured_keys:
                print(f"⚠️ [{node_name}] No hay métricas con json_key configuradas en la BD para este nodo.")
                return

            payload = {'Sensor': serial_number}
            for k, v in readings_map.items():
                if v is None or isinstance(v, (dict, list)):
                    continue
                norm_k = str(k).strip().lower()

                # Coincidencia estricta con las métricas registradas para el nodo
                is_matched = False
                for ck in configured_keys:
                    if norm_k == ck:
                        is_matched = True
                        break

                if is_matched:
                    payload[k] = v

            if len(payload) <= 1:
                keys_found = list(readings_map.keys())[:6]
                print(
                    f"ℹ️ [{node_name}] API REST devolvió datos (HTTP 200), pero ninguna clave del JSON {keys_found} "
                    f"coincidió con las métricas registradas en la BD: {list(configured_keys)}"
                )
                return

            secret = os.getenv("INTERNAL_API_SECRET", "Ul34m$2026%")
            headers = {
                'Content-Type': 'application/json',
                'X-Internal-Secret': secret
            }

            # Inyectar valores aleatorios para métricas individuales marcadas con is_simulated
            for _lec in self.node_data.get('lecturas', []):
                if _lec.get('is_simulated') and _lec.get('data_type'):
                    _min_v = float(_lec['min_expected']) if _lec.get('min_expected') is not None else 0.0
                    _max_v = float(_lec['max_expected']) if _lec.get('max_expected') is not None else 100.0
                    if _min_v > _max_v:
                        _min_v, _max_v = _max_v, _min_v
                    payload[_lec['data_type']] = round(random.uniform(_min_v, _max_v), 2)
                    print(f"🎲 [{node_name}] Simulado: {_lec['data_type']} = {payload[_lec['data_type']]}", flush=True)

            post_res = requests.post(API_URL_LECTURAS, json=payload, headers=headers, timeout=5)
            if post_res.status_code not in [200, 201]:
                print(f"⚠️ [{node_name}] Error enviando a Laravel API: {post_res.status_code} - {post_res.text[:150]}")

        except Exception as e:
            print(f"❌ [{node_name}] Error consultando API REST ({target_fetch_url}): {e}")

    def run(self):
        node_name = self.node_data.get('nombre', 'Nodo API REST')
        url_api = self.node_data.get('url_api', '')

        # Polling fijo de API REST cada 60 segundos (live_frequency se usa solo para alertas de inactividad)
        live_freq = 60
        poll_interval = max(10, live_freq)
        print(f"🌐 [{node_name}] Poller de API REST iniciado (Frecuencia en vivo: {poll_interval}s) -> {url_api}")

        while self.is_running:
            self.poll_external_api()
            for _ in range(poll_interval):
                if not self.is_running:
                    break
                time.sleep(1)

    def stop(self):
        self.is_running = False
        print(f"⏹️ [{self.node_data.get('nombre', 'Nodo API REST')}] Poller API REST detenido.")


class ApiRestListener(threading.Thread):
    def __init__(self, host="127.0.0.1", port=8005):
        super().__init__()
        self.host = host
        self.port = port
        self.is_running = True
        self.sock = None

    def run(self):
        try:
            self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            self.sock.bind((self.host, self.port))
            self.sock.settimeout(2.0)
            print(f"🌐 [API REST] Listener iniciado en UDP {self.host}:{self.port} (Escuchando peticiones HTTP POST)...")

            while self.is_running:
                try:
                    data, _ = self.sock.recvfrom(65535)
                    if not data:
                        continue
                    payload = json.loads(data.decode('utf-8'))
                    node_name = payload.get('nombre') or payload.get('Sensor') or 'Nodo API REST'
                    url_api = payload.get('url_api') or 'http://127.0.0.1:8000/api/lecturas'
                    readings_data = payload.get('data', payload)
                    # Limpiar claves internas de mapeo (nsm_*, sensor_*, etc.) para mostrar un log limpio en consola
                    clean_readings = {}
                    if isinstance(readings_data, dict):
                        for k, v in readings_data.items():
                            if k.startswith('nsm_') or k.startswith('sensor_') or k in ['region', 'url_api', 'shortTime', 'timestamp']:
                                continue
                            clean_readings[k] = round(v, 2) if isinstance(v, float) else v
                    else:
                        clean_readings = readings_data

                    print(
                        f"🌐 [{node_name}] (API REST: {url_api}) Recibido y Traducido: {clean_readings}\n"
                        f"   ✅ Datos guardados y emitidos vía WebSocket."
                    )
                except socket.timeout:
                    continue
                except Exception:
                    pass
        except Exception as e:
            print(f"⚠️ No se pudo activar el receptor UDP de API REST en puerto {self.port}: {e}")

    def stop(self):
        self.is_running = False
        if self.sock:
            try:
                self.sock.close()
            except Exception:
                pass
        print("⏹️ [API REST] Listener finalizado.")


class MqttListenerManager:
    def __init__(self):
        self.active_listeners = {}
        self.api_rest_listener = ApiRestListener()
        self.api_rest_listener.start()

    def fetch_active_nodes(self):
        try:
            res = requests.get(API_URL_NODOS, timeout=10)
            if res.status_code == 200:
                nodes = res.json()
                if not isinstance(nodes, list):
                    return []
                # Nodos activos (MQTT y API REST)
                active_nodes = [n for n in nodes if n.get('estado') == True]
                return active_nodes
            else:
                print(f"⚠️ Error API Backend ({API_URL_NODOS}): HTTP {res.status_code} - {res.text[:200]}")
        except requests.exceptions.ConnectionError as e:
            print(f"⚠️ No se pudo conectar al API de Laravel ({API_URL_NODOS}): Servidor inalcanzable ({e})")
        except requests.exceptions.Timeout:
            print(f"⚠️ Tiempo de espera agotado al consultar API de Laravel ({API_URL_NODOS})")
        except Exception as e:
            print(f"⚠️ Error inesperado consultando API de Laravel ({API_URL_NODOS}): {e}")
        return []

    def sync_listeners(self):
        print("🔄 Sincronizando oyentes (MQTT + API REST) desde la BD...")
        nodes = self.fetch_active_nodes()

        current_node_ids = {str(n['id']): n for n in nodes}

        # 1. Iniciar nuevos listeners/pollers o ACTUALIZAR los existentes
        for node_id, node_data in current_node_ids.items():
            protocol = node_data.get('protocolo', 'mqtt')

            if node_id not in self.active_listeners:
                if protocol == 'api_rest':
                    print(f"🌐 Iniciando Poller API REST para nodo: {node_data['nombre']}")
                    listener = ApiRestPoller(node_data)
                else:
                    print(f"➕ Iniciando listener MQTT para nodo: {node_data['nombre']}")
                    listener = NodeListener(node_data)
                self.active_listeners[node_id] = listener
                listener.start()
            else:
                existing_listener = self.active_listeners[node_id]
                if existing_listener.node_data != node_data:
                    print(f"✏️ Cambios detectados en el nodo {node_data['nombre']}. Reiniciando su proceso...")
                    existing_listener.stop()
                    if protocol == 'api_rest':
                        new_listener = ApiRestPoller(node_data)
                    else:
                        new_listener = NodeListener(node_data)
                    self.active_listeners[node_id] = new_listener
                    new_listener.start()

        # 2. Detener listeners de nodos eliminados o desactivados
        ids_to_remove = []
        for node_id, listener in self.active_listeners.items():
            if node_id not in current_node_ids:
                print(f"➖ Deteniendo oyente (nodo eliminado o desactivado): {listener.node_data['nombre']}")
                listener.stop()
                ids_to_remove.append(node_id)

        for i in ids_to_remove:
            del self.active_listeners[i]

    def run(self):
        print("🚀 INICIANDO LISTENER MANAGER (MQTT + API REST)...")
        try:
            while True:
                self.sync_listeners()
                time.sleep(30)
        except KeyboardInterrupt:
            print("\n⛔ Apagando todos los listeners...")
            if self.api_rest_listener:
                self.api_rest_listener.stop()
            for l in self.active_listeners.values():
                l.stop()
            print("👋 Adiós.")


if __name__ == '__main__':
    manager = MqttListenerManager()
    manager.run()