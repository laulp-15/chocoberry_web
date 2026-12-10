# QuickPy Cart

Servicio Python que detecta carritos abandonados y solicita al backend el envío
de recordatorios por correo. No accede a MySQL ni gestiona credenciales de
correo: toda la persistencia y el envío pasan por la API de ChocoBerry.

## Responsabilidades

- Consultar los carritos elegibles según los umbrales configurados.
- Solicitar un único recordatorio por carrito en cada pasada.
- Respetar la ventana horaria, el límite diario y la autorización del cliente.
- Solicitar la limpieza de carritos inactivos al final de cada pasada.
- Registrar errores y resultados sin datos personales.

## Módulos

| Archivo | Responsabilidad |
| --- | --- |
| `app/main.py` | Punto de entrada y modos `--once` / `--scheduled` |
| `app/config.py` | Lectura y validación de variables de entorno |
| `app/schedule_rules.py` | Ventana horaria y umbrales en `America/Bogota` |
| `app/backend_client.py` | Cliente HTTP del backend, reintentos y clave de servicio |
| `app/reminder_runner.py` | Orquestación de una pasada completa |
| `app/log_setup.py` | Logging sin datos personales y filtrado de la clave |
| `tests/` | Pruebas unitarias y de integración con dobles del backend |

## Requisitos

- Python 3.11 o superior.
- Backend de ChocoBerry en ejecución.
- `QUICKPY_SERVICE_KEY` válida y registrada en el backend.

## Instalación

```bash
cd quickpy_cart
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# Linux o macOS
source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

En Linux o macOS usa `cp .env.example .env`.

## Configuración

| Variable | Obligatoria | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `QUICKPY_BACKEND_URL` | Sí | — | URL base de la API, por ejemplo `http://localhost:4000/api` |
| `QUICKPY_SERVICE_KEY` | Sí | — | Clave compartida con el backend para el header `x-quickpy-key` |
| `REMINDER_1_HOURS` | No | `2` | Horas de inactividad para el primer recordatorio |
| `REMINDER_2_HOURS` | No | `72` | Horas de inactividad para el segundo recordatorio |
| `REMINDER_3_HOURS` | No | `120` | Horas de inactividad para el tercer recordatorio |
| `SEND_START_HOUR` | No | `8` | Inicio de la ventana de envío en hora de Bogotá |
| `SEND_END_HOUR` | No | `20` | Fin de la ventana de envío en hora de Bogotá |
| `DAILY_EMAIL_LIMIT` | No | `200` | Máximo de correos solicitados por pasada |
| `CART_RETENTION_DAYS` | No | `14` | Días sin cambios para eliminar un carrito |

Los umbrales deben ser crecientes: `REMINDER_1_HOURS < REMINDER_2_HOURS <
REMINDER_3_HOURS`.

## Contrato con el backend

Todas las solicitudes usan el header `x-quickpy-key` con el valor de
`QUICKPY_SERVICE_KEY`.

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/api/quickpy/carritos-elegibles` | Lista de carritos con el número de recordatorio que les corresponde |
| `POST` | `/api/quickpy/recordatorios` | Solicita el envío de un recordatorio |
| `POST` | `/api/quickpy/carritos/limpiar` | Elimina carritos inactivos según `dias_retencion` |

La consulta de elegibles recibe los umbrales como query params:
`recordatorio1Horas`, `recordatorio2Horas` y `recordatorio3Horas`.

La solicitud de recordatorio envía:

```json
{
  "id_carrito": 123,
  "numero_recordatorio": 1,
  "fecha_modificacion_carrito": "2026-12-10T15:00:00Z",
  "recordatorio1Horas": 2,
  "recordatorio2Horas": 72,
  "recordatorio3Horas": 120
}
```

La limpieza envía:

```json
{
  "dias_retencion": 14
}
```

## Ejecución

Una sola pasada y termina. Es el modo usado en producción y en GitHub Actions:

```bash
cd quickpy_cart
python -m app.main --once
```

Repetición cada hora con APScheduler. Es un modo de desarrollo:

```bash
cd quickpy_cart
python -m app.main --scheduled
```

## Reglas de la pasada

1. Si la hora actual está fuera de la ventana de envío, no se solicitan
   recordatorios.
2. Se consulta una sola vez la lista de carritos elegibles.
3. Por cada carrito se solicita como máximo un recordatorio: el del umbral más
   alto que ya se cumple.
4. Se detiene el envío al alcanzar `DAILY_EMAIL_LIMIT`.
5. Los errores de un carrito no detienen la pasada; se registran y se continúa.
6. Al finalizar, se solicita la limpieza de carritos sin cambios durante
   `CART_RETENTION_DAYS`.
7. El resumen de la pasada informa enviados, fallidos, omitidos y eliminados.

El backend es la autoridad final: valida de nuevo el carrito, evita duplicados,
aplica los reintentos y registra cada recordatorio.

## Logs y privacidad

`app/log_setup.py` configura el logging y filtra la clave de servicio. Los
mensajes solo incluyen IDs internos de carrito, número de recordatorio y estado.
No se registran correos, nombres, direcciones ni teléfonos.

## Pruebas

```bash
cd quickpy_cart
pytest
pytest --cov=app --cov-report=term-missing
```

Las pruebas cubren configuración, reglas horarias, cliente del backend,
orquestación, limpieza, autorización por clave y manejo de errores.

## GitHub Actions

El workflow `.github/workflows/quickpy-reminder.yml` ejecuta el servicio en
producción:

- Cron `0 0,1,13-23 * * *`, equivalente a la ventana de 08:00 a 20:00 en
  Bogotá.
- Ejecución manual con `workflow_dispatch`.
- Instala Python 3.11, ejecuta `pytest` y luego `python -m app.main --once`.
- Toma `QUICKPY_BACKEND_URL` y `QUICKPY_SERVICE_KEY` de los Secrets del
  repositorio, y los parámetros de negocio de las Variables de GitHub.
