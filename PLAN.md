# PLAN.md — ChocoBerry | QuickPy Cart

> **Etapa SDD:** 4. Planificación  
> **Propósito:** explicar cómo se implementarán los requisitos aprobados.

| Campo | Valor |
|---|---|
| Proyecto | ChocoBerry — QuickPy Cart |
| Versión | 1.0 |
| Responsable | Laura Ulloa, Mariana Cardona y Ana María Mesa |
| Fecha | 2026-12-01 |
| Estado | Borrador |

## 1. Objetivo del plan

Construir QuickPy Cart con una arquitectura sencilla de **dos piezas que hablan por HTTP**: un servicio en Python que decide **cuándo** actuar y el backend de ChocoBerry (Node/Express) que decide **a quién** y envía el correo. Python nunca toca MySQL ni maneja credenciales de correo.

El resultado final es un servicio que, cada hora, revisa los carritos abandonados de ChocoBerry, envía hasta 3 recordatorios por correo a los clientes que lo autorizaron, registra cada resultado, respeta la baja del cliente y elimina los carritos inactivos por más de 14 días, sin alterar pedidos, ventas ni entregas.

La estrategia es construirlo de adentro hacia afuera: primero la base de datos y los endpoints del backend, luego el servicio Python, y al final la interfaz (sincronización del carrito, casilla y vista de baja) y el workflow de GitHub Actions.

## 2. Documentos de referencia

- `CONSTITUTION.md` — versión 1.2
- `PROJECT_SPEC.md` — versión 1.5
- Decisiones aprobadas en la clarificación (2026-12-01):
  - El backend envía los correos con Brevo y Python solo los solicita.
  - Producción se ejecuta con GitHub Actions cada hora; los parámetros van como Variables del repositorio, no en la base de datos (sin tabla `configuracion`).
  - Si se cumplen varios umbrales a la vez, se envía solo el más alto y los anteriores quedan *omitidos* (RN-11).
  - Los carritos inactivos se conservan 14 días (RF-07).
  - La casilla de autorización vive en el registro y en «Mi cuenta» > «Mis datos».
  - Los productos de categorías inactivas también se ocultan; el correo no lleva fotos.

## 3. Tecnologías y dependencias

| Tecnología | Uso | Versión acordada |
|---|---|---|
| Python | Servicio de recordatorios | 3.11 o superior |
| APScheduler | Programación periódica (solo modo desarrollo) | 3.x, versión fija en `requirements.txt` |
| Requests | Llamadas HTTP al backend | 2.x, versión fija en `requirements.txt` |
| python-dotenv | Variables de entorno en desarrollo | 1.x, versión fija en `requirements.txt` |
| pytest | Pruebas del servicio | 8.x, versión fija en `requirements.txt` |
| Node.js y Express | Endpoints nuevos y envío de correos | La del backend actual |
| Jest y Supertest | Pruebas del backend (reglas de negocio y endpoints) | Los que ya usa el backend |
| MySQL | Almacenamiento (solo mediante el backend) | La actual |
| Brevo | Envío de correos (ya usado por el backend) | El servicio existente |
| React | Sincronizar el carrito, casilla, vista de baja | La del frontend actual |
| GitHub Actions | Ejecución horaria en producción | Runner `ubuntu-latest` |

- **Dependencias adicionales (de desarrollo, solo en `quickpy_cart/`):** `tzdata` y `pytest-cov`.
- **Justificación:** `tzdata` hace que la zona horaria `America/Bogota` funcione igual en Windows, Linux y GitHub Actions (lo exige la Constitución, sección 4). `pytest-cov` mide la cobertura mínima del 70 % que pide RNF-04. Ninguna es una tecnología nueva del sistema; el equipo las aprobó el 2026-12-02.
- **Sin dependencias nuevas en el backend:** la firma del enlace de baja y la comparación de la clave de servicio usan el módulo `crypto` que ya trae Node.
- **Las pruebas con datos falsos** usan `unittest.mock` de la biblioteca estándar, sin instalar nada más.

## 4. Arquitectura técnica

- **Arquitectura:** cliente-servidor en dos piezas, con responsabilidades separadas («Python decide cuándo, el backend decide a quién»).
- **Justificación:** es la más simple que cumple las reglas: usa Python, no duplica el servicio de correo, respeta que Python no se conecta a MySQL y aísla QuickPy Cart del resto de ChocoBerry. Cada pieza se puede probar por separado.
- **Componentes:**
  1. **Servicio Python (`quickpy_cart/`):** planificador, reglas de horario, cliente HTTP con reintentos y orquestación de cada ejecución.
  2. **Backend Express:** endpoints nuevos, reglas de elegibilidad, armado y envío del correo, registro de resultados y limpieza.
  3. **MySQL:** tablas nuevas `carrito`, `productoCarrito`, `recordatorioCarrito` y dos campos nuevos en `usuario`.
  4. **Frontend React:** sincroniza el carrito con el backend, agrega la casilla y la vista de baja.
  5. **GitHub Actions:** dispara el servicio cada hora en producción.
- **Comunicación entre componentes:**

```text
GitHub Actions (cron cada hora)
        │ ejecuta
        ▼
 Servicio Python ──HTTP + clave de servicio──▶ Backend Express ──SQL──▶ MySQL
                                                   │
                                                   └──▶ Brevo ──▶ correo del cliente

 React (cliente) ──HTTP + sesión──▶ Backend Express   (guardar/cargar carrito, casilla, baja)
```

- **Dos formas de ejecutar el servicio Python:**
  - `--once` (producción): hace una sola pasada y termina. Lo dispara GitHub Actions.
  - `--scheduled` (desarrollo): se queda encendido y repite la pasada con APScheduler.
- **Ejemplo del workflow** (`.github/workflows/quickpy-cart.yml`; los nombres exactos se ajustan al implementar):

```yaml
name: QuickPy Cart
on:
  schedule:
    - cron: "0 * * * *"      # cada hora (GitHub usa UTC; el horario de envío lo evalúa Python en hora de Bogotá)
  workflow_dispatch: {}       # permite ejecutarlo a mano para pruebas
concurrency:
  group: quickpy-cart
  cancel-in-progress: false   # evita ejecuciones simultáneas
jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.11" }
      - run: pip install -r quickpy_cart/requirements.txt
      - run: python -m app.main --once
        working-directory: quickpy_cart
        env:
          QUICKPY_BACKEND_URL: ${{ secrets.QUICKPY_BACKEND_URL }}
          QUICKPY_SERVICE_KEY: ${{ secrets.QUICKPY_SERVICE_KEY }}
          REMINDER_1_HOURS: ${{ vars.REMINDER_1_HOURS }}
          REMINDER_2_HOURS: ${{ vars.REMINDER_2_HOURS }}
          REMINDER_3_HOURS: ${{ vars.REMINDER_3_HOURS }}
          SEND_START_HOUR: ${{ vars.SEND_START_HOUR }}
          SEND_END_HOUR: ${{ vars.SEND_END_HOUR }}
          DAILY_EMAIL_LIMIT: ${{ vars.DAILY_EMAIL_LIMIT }}
          CART_RETENTION_DAYS: ${{ vars.CART_RETENTION_DAYS }}
```

## 5. Estructura de carpetas

```text
chocoberry/
├── CONSTITUTION.md
├── PROJECT_SPEC.md
├── PLAN.md
├── TASKS.md
├── README.md
├── backend/                  # archivos nuevos de QuickPy Cart (rutas, controladores, servicios, plantilla del correo)
├── database/                 # solo la migración de QuickPy Cart
├── frontend/                 # sincronización del carrito, casilla en registro y «Mis datos», vista de baja
├── .github/
│   └── workflows/
│       └── quickpy-cart.yml  # ejecución horaria
└── quickpy_cart/
    ├── app/
    │   ├── __init__.py
    │   ├── main.py             # punto de entrada: --once o --scheduled
    │   ├── config.py           # lee y valida variables de entorno
    │   ├── schedule_rules.py   # ¿estamos dentro del horario de envío? (hora de Bogotá)
    │   ├── backend_client.py   # llamadas HTTP al backend y reintentos de conexión
    │   ├── reminder_runner.py  # una pasada completa: elegibles → solicitar envío → limpieza → resumen
    │   └── log_setup.py        # logs sin datos personales
    ├── tests/
    ├── requirements.txt
    └── .env.example
```

**Cambios respecto a `PROJECT_SPEC.md`:** ninguno en las carpetas principales. Solo se detalla el contenido de `quickpy_cart/app/` (seis archivos pequeños, uno por responsabilidad) y el nombre del archivo del workflow. No se crea carpeta `docs/` propia: la documentación va en `README.md` y el manual técnico del proyecto.

> Los nombres de archivos del backend y del frontend se ajustan a las convenciones que ya tienen esas carpetas (Constitución, sección 4).

## 6. Módulos y responsabilidades

### Módulo 1 — Planificador (Python: `main.py`, `schedule_rules.py`)

- **Responsabilidad:** decidir cuándo corre una pasada y si se puede enviar en ese momento.
- **Entradas:** argumento `--once` o `--scheduled`; hora actual; `SEND_START_HOUR` y `SEND_END_HOUR`.
- **Procesamiento:** en modo `--once` ejecuta una pasada y termina; en `--scheduled` la repite cada hora con APScheduler. Antes de enviar convierte la hora a `America/Bogota`: fuera de 8:00 a. m. a 8:00 p. m. no solicita envíos (los recordatorios quedan en espera, RN-07).
- **Salidas:** una pasada ejecutada o, fuera de horario, una pasada que solo hace la limpieza.
- **Requisitos relacionados:** RF-02, RN-07, RNF-05.

### Módulo 2 — Cliente del backend (Python: `backend_client.py`, `config.py`, `reminder_runner.py`)

- **Responsabilidad:** hablar con el backend y coordinar una pasada completa.
- **Entradas:** `QUICKPY_BACKEND_URL`, `QUICKPY_SERVICE_KEY` y los parámetros de negocio leídos de las variables de entorno.
- **Procesamiento:**
  1. Valida que existan las variables obligatorias; si falta una, no inicia y dice cuál.
  2. Pide al backend los carritos elegibles enviándole los parámetros (umbrales, límite diario).
  3. Por cada uno, solicita el envío y guarda el resultado, con una pausa corta entre solicitudes. Si uno falla, sigue con el siguiente.
  4. Si el backend informa que se alcanzó el límite diario, detiene los envíos de esa pasada.
  5. Solicita la limpieza de carritos inactivos (RF-07).
  6. Ante un fallo de conexión reintenta hasta 3 veces con esperas de 5, 15 y 45 segundos (RNF-06). Estos reintentos **no** cuentan como intentos de envío.
- **Salidas:** un resumen en el log (cantidad de enviados, fallidos, omitidos y carritos eliminados), sin correos, nombres ni direcciones.
- **Requisitos relacionados:** RF-02, RF-03, RF-07, RNF-02, RNF-04, RNF-06.

### Módulo 3 — Correo y reglas de envío (Backend)

- **Responsabilidad:** decidir a quién escribir, validar, armar el correo y enviarlo.
- **Entradas:** `id_carrito`, `numero_recordatorio`, `fecha_modificacion_carrito` y los umbrales usados por Python (`recordatorio1Horas`, `recordatorio2Horas`, `recordatorio3Horas`).
- **Procesamiento:**
  1. Vuelve a validar en el momento del envío (RF-05): carrito sin cambios, sin pedido posterior (RN-06), cliente activo, con correo válido y autorizado, productos/presentaciones/categorías activos (RN-05).
  2. Aplica RN-11: si ya se cumplieron varios umbrales, envía solo el más alto y registra los anteriores como *omitidos* («umbral superado»). Si el número solicitado es menor que el actual responde *omitido* sin escribir; si es mayor responde `409 UMBRAL_NO_ALCANZADO`.
  3. Si el adaptador de correo no está configurado (T09), responde `503 QUICKPY_EMAIL_NOT_CONFIGURED` antes de registrar el *pendiente*.
  4. Registra el recordatorio como *pendiente*; la restricción de unicidad y el bloqueo `FOR UPDATE` evitan duplicados.
  5. Arma el correo (HTML y texto plano, sin fotos) con nombre, productos, cantidades, subtotales, total estimado sin domicilio, enlace al carrito y enlace de baja.
  6. Lo envía con Brevo, respetando el límite de 200 diarios y las reglas RN-09, RN-10 y RN-13. Si se alcanza el límite diario, revierte el *pendiente* (o restaura el registro previo) y responde `limite_alcanzado: true`.
  7. Actualiza el registro a *enviado*, *fallido* u *omitido* y responde a Python.
- **Salidas:** correo enviado y resultado del recordatorio (`id_carrito`, `numero_recordatorio`, `estado`, `motivo`, `limite_alcanzado`).
- **Requisitos relacionados:** RF-03, RF-04, RF-05, RN-01 a RN-13, RNF-03.

### Módulo 4 — Backend de QuickPy Cart (Express + MySQL)

- **Responsabilidad:** guardar el carrito, exponer los datos al servicio, gestionar la baja y limpiar.
- **Entradas:** cambios del carrito (React), solicitudes de Python con la clave de servicio, clic en el enlace de baja.
- **Procesamiento:** ver endpoints propuestos:

| Endpoint (nombres propuestos) | Quién lo llama | Protección |
|---|---|---|
| `GET /carrito` y `PUT /carrito` | React (cliente con sesión) | Sesión existente |
| `GET /quickpy/carritos-elegibles` | Python | Clave de servicio |
| `POST /quickpy/recordatorios` | Python | Clave de servicio |
| `POST /quickpy/carritos/limpiar` | Python | Clave de servicio |
| `GET` y `POST /recordatorios/baja` | Cliente (desde el correo) | Token firmado |
| Cambio de la preferencia en «Mis datos» | React (el propio cliente) | Sesión; los administradores no pueden cambiarla (RN-12) |

- **Salidas:** respuestas JSON, registros en MySQL y carritos eliminados.
- **Requisitos relacionados:** RF-01, RF-02, RF-04, RF-06, RF-07, RNF-02.

### Módulo 5 — Interfaz en React (Frontend)

- **Responsabilidad:** mantener el carrito en el backend y dar al cliente control de sus recordatorios.
- **Entradas:** acciones del cliente (agregar, modificar, eliminar, vaciar, confirmar pedido), casilla, clic en el enlace de baja.
- **Procesamiento:** informa cada cambio del carrito al backend; al iniciar sesión carga el carrito guardado; muestra la casilla (sin marcar por defecto) en el registro y en «Mis datos»; muestra la vista de baja con botón de confirmación.
- **Salidas:** carrito igual en cualquier dispositivo y preferencia guardada con su fecha.
- **Requisitos relacionados:** RF-01, RF-06.

## 7. Flujo técnico

**A. Cuando el cliente usa el carrito**

1. El cliente agrega, modifica o elimina productos.
2. React informa el cambio al backend.
3. El backend valida (producto, presentación y cantidad válidos) y guarda el carrito y su fecha de última modificación en UTC.
4. Al iniciar sesión en otro dispositivo, React carga el carrito guardado.
5. Al confirmar el pedido, el backend crea el pedido y vacía el carrito (RN-06 protege si falla).

**B. Cada hora (ejecución del servicio)**

1. GitHub Actions inicia el servicio con `--once`.
2. Python lee las variables y valida que no falte ninguna.
3. Python revisa el horario en hora de Bogotá.
4. Dentro del horario, pide al backend los carritos elegibles y recibe una lista con `id_carrito`, `numero_recordatorio` y `fecha_modificacion_carrito`.
5. Por cada carrito solicita el envío enviando también `fecha_modificacion_carrito` y los umbrales. El backend revalida, registra *pendiente*, arma el correo y lo envía con Brevo.
6. El backend registra *enviado*, *fallido* u *omitido* y responde a Python. Python anota el resultado y sigue con el siguiente.
7. Python solicita la limpieza de carritos con más de 14 días sin cambios.
8. Python escribe el resumen en el log y termina.

**C. Cuando el cliente recibe el correo**

1. El cliente abre el correo y pulsa «Volver a mi carrito». Si no tiene sesión, pasa por el inicio de sesión y llega a su carrito.
2. Si pulsa el enlace de baja, ve una vista con un botón de confirmación; al confirmar, el backend guarda la preferencia y la fecha, y no recibe más correos.

## 8. Diseño de datos

| Dato | Tipo | Origen | Destino |
|---|---|---|---|
| `carrito` (id_usuario único, fecha_ultima_modificacion) | int, datetime (UTC) | React → backend | MySQL |
| `productoCarrito` (producto, presentación, cantidad_productos, letras_fresas, mensaje_tarjeta, id_color_glaseado) | int, varchar | React → backend | MySQL (sin precios) |
| `recordatorioCarrito` (id_carrito, id_usuario, numero_recordatorio, intentos, fecha_modificacion_carrito, estado, motivo, fecha_envio, correo_destinatario) | int, datetime, varchar | Backend | MySQL |
| `usuario.acepta_recordatorios` y `fecha_cambio_recordatorios` | boolean, datetime | React (cliente) → backend | MySQL |
| Lista de carritos elegibles | JSON: `id_carrito`, `numero_recordatorio`, `fecha_modificacion_carrito` | Backend | Python |
| Solicitud de envío | JSON: `id_carrito`, `numero_recordatorio`, `fecha_modificacion_carrito`, umbrales opcionales | Python | Backend |
| Resultado del envío | JSON: `id_carrito`, `numero_recordatorio`, estado, motivo, `limite_alcanzado` | Backend | Python |
| Parámetros del servicio | Texto en variables de entorno | Variables y Secrets de GitHub (o `.env` en desarrollo) | Python (que los pasa al backend cuando la consulta los necesita) |
| Token de baja | Texto firmado (HMAC) | Backend (en el correo) | Backend (al abrir el enlace) |

- **Persistencia:** MySQL, accedida únicamente por el backend; el servicio Python no guarda nada. Un reinicio no pierde información. Los recordatorios se conservan al menos 14 días y los carritos sin cambios durante más de 14 días se eliminan.
- **Parámetros y valores por defecto (definidos en el código y sobrescribibles con Variables):** `REMINDER_1_HOURS=2`, `REMINDER_2_HOURS=72`, `REMINDER_3_HOURS=120`, `SEND_START_HOUR=8`, `SEND_END_HOUR=20`, `DAILY_EMAIL_LIMIT=200`, `CART_RETENTION_DAYS=14`.
- **Validaciones:** correo válido, cantidades positivas, producto/presentación/categoría activos, clave de servicio presente, token de baja con firma correcta y que pertenezca al cliente, consultas SQL parametrizadas, fechas en UTC y conversión a Bogotá solo para evaluar el horario.
- **Decisión de base de datos (aprobada):** `recordatorioCarrito` apunta a `carrito`. Si la llave foránea borrara en cascada, la limpieza de 14 días eliminaría registros que se deben conservar. Por eso se usa `ON DELETE SET NULL` en `id_carrito` (la restricción de unicidad lo tolera); el registro se conserva sin enlace al carrito y sirve para auditoría y conteos. Además, `id_usuario` y `correo_destinatario` permiten conservar el rechazo permanente de RN-13 aunque se elimine el carrito; `id_usuario` usa `ON DELETE SET NULL`. En `productoCarrito`, las llaves hacia producto, presentación y color deben permitir borrar o desactivar sin bloquear (borrado en cascada).

## 9. Diseño de interfaz

- **Tipo:** web (React) y correo electrónico; el servicio Python no tiene interfaz (solo logs).
- **Pantallas:**
  1. Correo de recordatorio.
  2. Vista de baja (confirmación y mensaje final; aviso si el enlace no es válido).
  3. Casilla en el registro y en «Mi cuenta» > «Mis datos».
  4. El carrito existente, sin cambios visuales.
- **Controles principales:**
  - Correo: botón «Volver a mi carrito» y enlace «Dejar de recibir recordatorios».
  - Baja: botón de confirmación.
  - Casilla: «Acepto recibir recordatorios de mi carrito por correo» (sin marcar por defecto).
- **Interacciones:** correo → enlace al carrito (con inicio de sesión si hace falta) → flujo normal de pedido; correo → enlace de baja → confirmación → mensaje.
- **Estilo:** los estilos deben seguir los que ya están en el proyecto, junto con sus íconos.

## 10. Fases de implementación

### Fase 1 — Preparación

- **Objetivo:** dejar listo el entorno y la base de datos.
- **Actividades:**
  - Crear la carpeta `quickpy_cart/`, el entorno virtual, `requirements.txt` con versiones fijas y `.env.example`.
  - Escribir la migración de `carrito`, `productoCarrito`, `recordatorioCarrito` y los dos campos de `usuario`, resolviendo las llaves foráneas de la sección 8.
  - Configurar Secrets y Variables en GitHub y proteger `.env` con `.gitignore`.
  - Crear las ramas `feature/` desde `develop`.
- **Entregable:** estructura creada, migración aplicada en desarrollo y variables de ejemplo documentadas.

### Fase 2 — Núcleo funcional

- **Objetivo:** que el backend y el servicio Python completen una pasada de recordatorios en desarrollo.
- **Actividades:**
  - Backend: guardar y cargar carrito, carritos elegibles (RN-01 a RN-06, RN-09, RN-11), solicitud de envío con validación y registro, y limpieza (RF-07).
  - Correo: plantilla HTML y texto, y envío con Brevo respetando el límite diario.
  - Python: `config.py`, `schedule_rules.py`, `backend_client.py` con reintentos y `reminder_runner.py`, cada uno con sus pruebas.
- **Entregable:** una pasada local completa con `--once` que envía un correo de prueba y deja el registro correcto.

### Fase 3 — Interfaz e integración

- **Objetivo:** conectar el frontend y dejar la ejecución automática en GitHub Actions.
- **Actividades:**
  - React: sincronizar el carrito, cargarlo al iniciar sesión, vaciarlo al confirmar el pedido, agregar la casilla (registro y «Mis datos») y la vista de baja.
  - Backend: preferencia en «Mis datos» (los administradores no pueden cambiarla) y enlace de baja firmado.
  - Crear el workflow `quickpy-cart.yml` con `concurrency` y probarlo con `workflow_dispatch`.
- **Entregable:** flujo completo funcionando entre React, backend, Python y Brevo, con el workflow ejecutándose.

### Fase 4 — Validación y entrega

- **Objetivo:** comprobar todos los criterios y dejar la documentación.
- **Actividades:**
  - Ejecutar las pruebas completas y verificar CA-01 a CA-29 y CP-01 a CP-37.
  - Revisar el correo en Gmail (web y móvil) y en un segundo cliente de correo.
  - Revisar los logs (sin datos personales) y la cobertura de pytest.
  - Redactar el `README.md` y el manual técnico, y registrar errores y limitaciones conocidos.
- **Entregable:** funcionalidad aprobada, pruebas documentadas y manual técnico actualizado.

## 11. Estrategia de pruebas

- **Unitarias (Python, `pytest`):**
  - `config.py`: falla con mensaje claro si falta una variable obligatoria y usa los valores por defecto.
  - `schedule_rules.py`: horario de 8:00 a 20:00 en hora de Bogotá, incluidos los límites.
  - `backend_client.py`: 3 reintentos con esperas de 5, 15 y 45 s (con la espera simulada para que la prueba sea rápida); los reintentos de conexión no cuentan como intentos de envío.
  - `reminder_runner.py`: un fallo no detiene a los demás, se respeta el límite diario y fuera de horario solo se limpia.
- **Unitarias (backend):** cada regla de negocio RN-01 a RN-14, con Jest y Supertest, que el backend ya usa.
- **Integración:** Python ↔ backend local ↔ MySQL de pruebas, con Brevo en modo de prueba o con direcciones propias del equipo (nunca con clientes reales).
- **Funcionales:** escenarios de los criterios de aceptación CA-01 a CA-29, en especial dos ejecuciones simultáneas, el límite de 200, la baja y el carrito en dos dispositivos.
- **Errores:** backend dormido o sin respuesta, Brevo caído, correo rechazado, clave de servicio ausente, enlace de baja alterado, variable de entorno faltante y respuestas con formato inesperado.
- **Cobertura:** mínimo 70 % medido con `pytest-cov` sobre `quickpy_cart/app/`. Como la selección de carritos vive en el backend, sus reglas se prueban allí y las pruebas de Python cubren horario, reintentos y orquestación.

| Requisito | Prueba | Evidencia |
|---|---|---|
| RF-01 | CP-22: cambios del carrito y sesión en otro dispositivo | Registro de la prueba y captura del carrito en ambos dispositivos |
| RF-02 | CP-01, CP-02, CP-24: umbrales de 2 h | Informe de pytest y respuesta del endpoint |
| RF-03 | CP-03, CP-21, CP-29: contenido y enlaces del correo | Capturas en Gmail web, móvil y un segundo cliente |
| RF-04 | CP-04, CP-05, CP-19, CP-20: estados e intentos | Registros de `recordatorioCarrito` |
| RF-05 | CP-06, CP-23: carrito modificado o con pedido posterior | Informe de pruebas y registro de *omitido* |
| RF-06 | CP-11, CP-17, CP-18, CP-28, CP-31, CP-36: casilla y baja | Capturas y registros de `usuario` |
| RF-07 | CP-33: carritos de 13 y 14 días | Resultado de la prueba y cantidad en el log |
| RN-11 | CP-34, CP-35: umbrales múltiples | Registros con estado *omitido* («umbral superado») |
| RN-03 / RN-09 | CP-07, CP-08, CP-14, CP-16, CP-25 | Informe de pytest |
| RNF-01 | CP-26: límite de 200 correos | Log del conteo diario |
| RNF-02 | CP-12, CP-30: clave de servicio y logs sin datos personales | Prueba del endpoint y revisión del log |
| RNF-04 | CP-37: cambio de una Variable de GitHub | Log de una ejecución con el valor nuevo |
| RNF-06 | CP-13: reintentos de conexión | Informe de pytest |

## 12. Seguridad y errores

- **Riesgos:**
  - Filtrar la clave de servicio o datos personales en los logs.
  - Que alguien llame los endpoints de QuickPy Cart sin permiso.
  - Enlaces de baja manipulados o de otro cliente.
  - Escribir a clientes sin autorización o dados de baja.
- **Validaciones:**
  - Clave de servicio comparada con `crypto.timingSafeEqual` y guardada solo como Secret de GitHub o en `.env` (fuera del repositorio).
  - Token de baja firmado y atado al cliente.
  - Consultas SQL parametrizadas.
  - Logs con identificadores, nunca con correos, nombres ni direcciones.
  - La casilla solo la cambia el propio cliente (RN-12).
- **Respuesta ante fallos:**

| Situación | Comportamiento |
|---|---|
| Backend dormido o sin respuesta | 3 reintentos (5, 15 y 45 s); si persiste, se registra el error y se espera la siguiente hora |
| Falla temporal de Brevo | Recordatorio *fallido*, se sigue con los demás y se reintenta en la siguiente ejecución hasta 3 intentos |
| Correo rechazado de forma permanente | *Fallido* definitivo y no se vuelve a escribir a esa dirección (RN-13) |
| Se alcanza el límite diario | Se detienen los envíos del día; no cuenta como fallo |
| Recordatorio *pendiente* por más de 30 minutos | Se trata como intento fallido para que no quede bloqueado |
| Falta una variable de entorno | El servicio no inicia y dice cuál falta |
| Enlace de baja inválido | Aviso de «enlace no válido» sin mostrar datos del cliente |
| Falla el registro del resultado tras enviar | Alerta en el log y no se reenvía (el *pendiente* ya evita duplicados) |

## 13. Riesgos técnicos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| GitHub retrasa el `cron` o lo desactiva tras 60 días sin actividad en el repositorio | Alto | `concurrency` y restricción de unicidad evitan duplicados; revisar la pestaña Actions de vez en cuando; `workflow_dispatch` para ejecutarlo a mano |
| Backend en reposo tarda en responder | Medio | Reintentos de 5, 15 y 45 s (RNF-06) |
| Brevo comparte el plan gratuito de 300 correos diarios con activación y recuperación de contraseña | Alto | Límite de 200 para QuickPy Cart y no reintentar direcciones rechazadas |
| Cambios mínimos en usuarios, registro y carrito rompen funciones existentes | Alto | Cambios acotados, pruebas de regresión y revisión por Pull Request |
| La limpieza borra registros de recordatorios | Medio | `ON DELETE SET NULL` en `id_carrito` (aprobado) y prueba CP-33 |
| Las llaves foráneas de `productoCarrito` bloquean borrar o desactivar productos, presentaciones o colores | Alto | Borrado en cascada y revisión de la migración |
| Errores de zona horaria | Medio | Fechas en UTC, conversión a Bogotá solo para el horario y pruebas de los límites (CP-10) |
| Correos que caen en spam y afectan la reputación del remitente compartido | Medio | Correo con un solo llamado a la acción, versión en texto plano, enlace de baja y solo clientes autorizados |
| Dos ejecuciones simultáneas duplican correos | Alto | Unicidad en `recordatorioCarrito`, registro *pendiente* previo y `concurrency` |

## 14. Control de versiones

- **Repositorio:** repositorio de ChocoBerry en GitHub (la URL la agrega el equipo).
- **Rama principal:** `main` (versiones estables), con integración en `develop`.
- **Estrategia de integración:** GitFlow. Cada integrante trabaja en su propia rama `feature/` creada desde `develop`, por ejemplo `feature/cart-persistence`, `feature/reminder-service`, `feature/reminder-email`, `feature/unsubscribe-flow` y `feature/github-actions-workflow`. Se integra con Pull Requests hacia `develop`.
- **Reglas para commits y revisiones:** commits descriptivos y ramas en inglés; no se hacen cambios directos en `main` ni en `develop`; cada Pull Request lo revisa otra persona del equipo, con las pruebas pasando y sin archivos ajenos a la tarea.

## 15. Criterios para iniciar la implementación

- [x] Constitución aprobada.
- [x] Especificación revisada (versión 1.5, sin puntos por confirmar).
- [x] Preguntas críticas de clarificación resueltas.
- [x] Arquitectura y dependencias aprobadas (incluidas `tzdata` y `pytest-cov`).
- [x] Cambios de `CONSTITUTION.md` aprobados por el equipo (versión 1.2, sección 2).
- [x] Decisión sobre las llaves foráneas de `recordatorioCarrito` y `productoCarrito` (sección 8).
- [x] Framework de pruebas del backend confirmado (Jest y Supertest).
- [x] Responsabilidades de módulos asignadas a cada integrante (se definen en `TASKS.md`).
- [x] Estrategia de pruebas definida.

## 16. Decisiones técnicas

| Fecha | Decisión | Justificación | Responsable |
|---|---|---|---|
| 2026-12-01 | El backend envía los correos con Brevo y Python solo los solicita | Evita duplicar servicios y deja a Python sin credenciales de correo | Equipo |
| 2026-12-01 | Producción con GitHub Actions cada hora, en modo de ejecución única y con `concurrency` | Sin servidores adicionales ni costos, y sin ejecuciones simultáneas | Equipo |
| 2026-12-01 | Parámetros como Variables de GitHub Actions con valores por defecto en el código; sin tabla `configuracion` | Más simple para el equipo y sin crear endpoints ni pantallas de administración | Equipo |
| 2026-12-01 | RN-11 opción B: se envía solo el recordatorio del umbral más alto y los anteriores quedan *omitidos* | Evita correos seguidos al cliente que acepta tarde o tras una caída del servicio | Equipo |
| 2026-12-01 | Los carritos inactivos se eliminan a los 14 días (RF-07) | Protección de datos y menos información acumulada | Equipo |
| 2026-12-01 | La casilla va en el registro y en «Mi cuenta» > «Mis datos» | Ya existe la pantalla de cuenta | Equipo |
| 2026-12-01 | Los productos de categorías inactivas se ocultan; el correo no lleva fotos | Coherencia con el catálogo y correo más ligero | Equipo |
| 2026-12-01 | Python con 6 archivos pequeños y sin base de datos propia | Fácil de entender, probar y mantener para principiantes | Equipo |
| 2026-12-01 | Enlace de baja y clave de servicio con el módulo `crypto` de Node | No agrega dependencias al backend | Equipo |
| 2026-12-02 | `ON DELETE SET NULL` en `recordatorioCarrito.id_carrito` y borrado en cascada en `productoCarrito` | Conserva el historial de recordatorios tras la limpieza de 14 días sin bloquear la gestión de productos | Equipo |
| 2026-12-02 | Se aprueban las dependencias de desarrollo `tzdata` y `pytest-cov` | Zona horaria de Bogotá en cualquier sistema y medición del 70 % de cobertura | Equipo |
| 2026-12-06 | `recordatorioCarrito` conserva `id_usuario` y `correo_destinatario` con `ON DELETE SET NULL` en el usuario | El rechazo permanente de RN-13 sobrevive a la limpieza del carrito y a la baja del usuario | Equipo |

## 17. Resultado esperado

Al terminar habrá un servicio `quickpy_cart/` que GitHub Actions ejecuta cada hora. En cada pasada, el servicio pide al backend los carritos abandonados y le solicita el envío de cada recordatorio. El backend revalida, envía por Brevo, registra el resultado y responde.

Los clientes verán su mismo carrito en cualquier dispositivo, podrán autorizar o dejar de recibir recordatorios desde «Mis datos» o el enlace del correo, y recibirán como máximo 3 correos por cada ciclo de abandono, sin duplicados ni mensajes seguidos. Los carritos con más de 14 días sin cambios se eliminan, y pedidos, ventas y entregas siguen funcionando igual que antes.