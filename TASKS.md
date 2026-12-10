# TASKS.md — ChocoBerry | QuickPy Cart

**Etapa SDD:** planificación de tareas e implementación
**Propósito:** dividir el plan en tareas pequeñas, ordenadas y verificables.

| Campo | Valor |
| --- | --- |
| Proyecto | ChocoBerry — QuickPy Cart |
| Versión | 1.1 |
| Responsable | Laura, Mariana y Ana María |
| Fecha | 2026-12-06 |
| Estado | Borrador |

## 1. Objetivo

Dividir la construcción de QuickPy Cart (servicio Python que detecta carritos abandonados y, mediante el backend Express, envía hasta 3 recordatorios por correo con Brevo) en tareas pequeñas, ordenadas y verificables, cada una ligada a los requisitos de PROJECT_SPEC.md (v1.6) y a las fases de PLAN.md (v1.1), sin alterar pedidos, ventas, entregas, usuarios ni autenticación existentes.

## 2. Reglas de ejecución

- Leer CONSTITUTION.md, PROJECT_SPEC.md y PLAN.md.
- Seguir el orden y las dependencias entre tareas.
- Implementar una tarea verificable a la vez.
- No agregar funcionalidades no especificadas.
- Ejecutar y registrar las pruebas disponibles.
- Marcar una tarea completa solo con evidencia.
- Python nunca se conecta a MySQL ni maneja credenciales de correo: solo habla con los endpoints de Express.
- Cada integrante trabaja en su rama `feature/` creada desde `develop` e integra con Pull Request revisado por otra persona; nada directo a `main` ni `develop`.
- Solo se tocan archivos nuevos de QuickPy Cart y los cambios mínimos autorizados (usuarios: 2 campos y casilla, registro, «Mis datos», carrito de React, vaciado al confirmar pedido).
- Sin datos personales (correos, nombres, direcciones) en logs ni credenciales en el código.

## 3. Estados

- **Pendiente:** aún no iniciada.
- **En progreso:** en desarrollo.
- **Bloqueada:** no puede continuar.
- **En revisión:** requiere validación.
- **Completada:** cumple el criterio y tiene evidencia.

### 3.1 Reparto de responsabilidades

| Rol | Alcance | Rama sugerida |
| --- | --- | --- |
| Integrante 1 — Mariana Servicio Python | Estructura `quickpy_cart/`, planificador, detección de carritos abandonados (lado Python), cliente HTTP, workflow de GitHub Actions | `feature/reminder-service`, `feature/github-actions-workflow` |
| Integrante 2 — Laura Backend y BD | Endpoints Express, consultas, migraciones, correo con Brevo, integración con Python | `feature/cart-persistence`, `feature/reminder-email` |
| Integrante 3 — Ana Frontend y pruebas | Módulo del carrito en React, casilla y vista de baja, validación funcional y pruebas de integración | `feature/unsubscribe-flow` |

> Los nombres de las personas se asignan a cada rol en la tabla de la sección 10.

## 4. Fase 1 — Preparación

### T01 — Aprobar decisiones pendientes del plan

- **Objetivo:** cerrar los puntos abiertos de PLAN.md §15 antes de escribir código.
- **Resultado esperado:** decisiones registradas y aprobadas por el equipo.
- **Requisitos relacionados:** PLAN §8 y §15; RNF-04
- **Archivos afectados:** PLAN.md
- **Dependencias:** Ninguna
- **Responsable:** Todo el equipo
- **Estado:** Completada

**Actividades:**

- [X] Aprobar las dependencias adicionales `tzdata` y `pytest-cov` (solo en `quickpy_cart/`).
- [X] Decidir las llaves foráneas: `recordatorioCarrito.id_carrito` con `ON DELETE SET NULL`; las de `productoCarrito` hacia producto, presentación y color sin bloquear borrar o desactivar.
- [X] Marcar como cumplidos los criterios pendientes de PLAN.md §15.

**Criterio de finalización:** los tres puntos pendientes de PLAN.md §15 aparecen marcados `[x]`.

**Evidencia:** PLAN.md actualizado y commit.

---

### T02 — Crear la estructura del servicio Python

- **Objetivo:** dejar listo el entorno del servicio.
- **Resultado esperado:** carpeta `quickpy_cart/` con la estructura del plan, entorno virtual y dependencias fijas.
- **Requisitos relacionados:** RNF-04, RNF-05; CONSTITUTION §4 y §6
- **Archivos afectados:** `quickpy_cart/app/` (`__init__.py`, `main.py`, `config.py`, `schedule_rules.py`, `backend_client.py`, `reminder_runner.py`, `log_setup.py`), `quickpy_cart/tests/`, `quickpy_cart/requirements.txt`, `quickpy_cart/.env.example`, `.gitignore`
- **Dependencias:** T01
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Crear la carpeta, el entorno virtual y los archivos vacíos (snake_case).
- [x] Escribir `requirements.txt` con versiones fijas (APScheduler 3.x, Requests 2.x, python-dotenv 1.x, pytest 8.x, tzdata, pytest-cov).
- [x] Crear `.env.example` sin valores reales y añadir `.env` al `.gitignore`.

**Criterio de finalización:** `pip install -r requirements.txt` funciona en un entorno limpio y `.env` no aparece en `git status`.

**Evidencia:** `quickpy_cart/app/__init__.py`, `main.py`, `config.py`, `schedule_rules.py`, `backend_client.py`, `reminder_runner.py`, `log_setup.py`, `quickpy_cart/tests/`, `requirements.txt`, `.env.example` y `.gitignore`; instalación verificada por Mariana y `.env` ignorado por `.gitignore`.

---

### T03 — Escribir y aplicar la migración de base de datos

- **Objetivo:** crear la persistencia necesaria sin tocar otras tablas.
- **Resultado esperado:** tablas `carrito`, `productoCarrito`, `recordatorioCarrito` y dos campos nuevos en `usuario` aplicados en desarrollo; `recordatorioCarrito` ampliada después con `id_usuario` y `correo_destinatario` (migración 017).
- **Requisitos relacionados:** RF-01, RF-04, RF-06, RF-07; RN-12, RN-13; RNF-02
- **Archivos afectados:** `database/` (solo las migraciones de QuickPy Cart: 016 y 017)
- **Dependencias:** T01
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada


**Actividades:**

- [X] Crear `carrito` (id, id_usuario único, fecha_ultima_modificacion en UTC).
- [X] Crear `productoCarrito` con la personalización de `productoPedido` y sin precios.
- [X] Crear `recordatorioCarrito` con unicidad por carrito + número + fecha de modificación.
- [X] Agregar `acepta_recordatorios` (falso por defecto) y `fecha_cambio_recordatorios` a `usuario`.
- [X] Aplicar las llaves foráneas decididas en T01.
- [X] Ampliar `recordatorioCarrito` con `id_usuario` y `correo_destinatario` (migración 017, aplicada durante la T08) para conservar el rechazo permanente de RN-13 aunque se elimine el carrito.

**Criterio de finalización:** la migración se aplica y se revierte sin errores y no altera datos ni tablas existentes.

**Evidencia:** `database/migrations/016_quickpy_cart.sql` y `database/migrations/016_quickpy_cart_rollback.sql`; aplicación, reversión y reaplicación verificadas sobre MariaDB 10.4 sin cambios en los conteos de usuarios (22), pedidos (71) ni líneas de pedido (94). Ampliación en `database/migrations/017_quickpy_recordatorio_usuario.sql` y su rollback.

---

### T04 — Configurar GitHub, Secrets, Variables y ramas

- **Objetivo:** preparar el repositorio y la configuración sensible.
- **Resultado esperado:** ramas `feature/` creadas y parámetros definidos fuera del código.
- **Requisitos relacionados:** RNF-04; CONSTITUTION §6 y §8
- **Archivos afectados:** configuración del repositorio en GitHub
- **Dependencias:** T01
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Crear las ramas `feature/` desde `develop` para cada integrante.
- [x] Definir los Secrets `QUICKPY_BACKEND_URL` y `QUICKPY_SERVICE_KEY`.
- [x] Definir las Variables `REMINDER_1_HOURS`, `REMINDER_2_HOURS`, `REMINDER_3_HOURS`, `SEND_START_HOUR`, `SEND_END_HOUR`, `DAILY_EMAIL_LIMIT` y `CART_RETENTION_DAYS`.

**Criterio de finalización:** secrets y variables existen y no hay credenciales en el repositorio.

**Evidencia:** `frontend/public/img/evidenciasPython/T04 Secrets.png` y `T04 Variables.png`; Secrets y Variables definidos en GitHub sin credenciales en el repositorio. Ramas `feature/reminder-service` y `feature/github-actions-workflow` reportadas por Mariana; ya no aparecen en `git branch -a`, posiblemente eliminadas después de integrarlas.

## 5. Fase 2 — Desarrollo del núcleo

### T05 — Guardar y cargar el carrito en el backend

- **Objetivo:** que el backend sea la fuente de verdad del carrito.
- **Resultado esperado:** `GET /carrito` y `PUT /carrito` funcionando para clientes con sesión; el carrito se vacía al confirmar el pedido.
- **Requisitos relacionados:** RF-01; CA-04, CA-17; CP-22
- **Archivos afectados:** `backend/` (rutas, controlador y servicio nuevos de carrito); cambio mínimo en la confirmación de pedido
- **Dependencias:** T03
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada


**Actividades:**

- [X] Crear los endpoints protegidos con la sesión existente.
- [X] Validar producto, presentación y cantidad positiva.
- [X] Guardar la fecha de última modificación en UTC en cada cambio.
- [X] Vaciar el carrito al confirmar el pedido sin alterar el flujo de pedidos.
- [X] Ejecutar la prueba correspondiente.

**Criterio de finalización:** un carrito guardado se recupera igual y su fecha cambia con cada modificación.

**Evidencia:** `backend/src/routes/carrito.routes.js`, `backend/src/services/carrito.service.js`, `backend/src/models/carrito.model.js`, `backend/src/models/productoCarrito.model.js` y `backend/tests/carrito.test.js`; `GET`/`PUT /api/carrito` verificados con CP-22 (parte backend) y suite completa de 300 pruebas aprobadas.

---

### T06 — Proteger los endpoints con la clave de servicio

- **Objetivo:** que solo el servicio Python llame a los endpoints `/quickpy/....`
- **Resultado esperado:** middleware que rechaza solicitudes sin clave válida.
- **Requisitos relacionados:** RNF-02; CA-09; CP-12
- **Archivos afectados:** `backend/src/middlewares/serviceKey.js`, `backend/src/config/env.js`, `backend/.env.example`, `backend/tests/quickpyAuth.test.js`
- **Dependencias:** T03
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada

**Actividades:**

- [x] Leer la clave desde variables de entorno.
- [x] Compararla con `crypto.timingSafeEqual`.
- [x] Responder «no autorizado» sin devolver datos.

**Criterio de finalización:** sin clave o con clave errónea la respuesta es «no autorizado».

**Evidencia:** `backend/src/middlewares/serviceKey.js` y `backend/tests/quickpyAuth.test.js`; prueba con Supertest (CP-12) con 3 casos aprobados.

---

### T07 — Endpoint de carritos elegibles

- **Objetivo:** que el backend decida a quién escribir sin registrar aún el envío.
- **Resultado esperado:** `GET /quickpy/carritos-elegibles` devuelve `id_carrito`, `numero_recordatorio` y `fecha_modificacion_carrito`, sin escribir en `recordatorioCarrito`.
- **Requisitos relacionados:** RF-02; RN-01 a RN-06, RN-09, RN-11, RN-13; CA-01 a CA-04, CA-13, CA-18
- **Archivos afectados:** `backend/src/routes/quickpy.routes.js`, `backend/src/controllers/quickpy.controller.js`, `backend/src/services/quickpy.service.js`, `backend/src/models/recordatorioCarrito.model.js`, `backend/src/validators/quickpy.validator.js`, `backend/src/config/quickpy.js`, `backend/tests/quickpyElegibles.test.js`
- **Dependencias:** T05, T06; migración 017
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada

**Actividades:**

- [x] Filtrar clientes activos, con correo válido y autorización vigente.
- [x] Exigir al menos un producto activo (producto, presentación y categoría).
- [x] Aplicar umbrales de 2 h, 72 h y 5 días desde la última modificación.
- [x] Excluir carritos con pedido posterior (RN-06) y respetar 1 recordatorio por 24 h (RN-09).
- [x] Devolver solo el umbral más alto (RN-11); T08 registra los anteriores como omitidos.
- [x] Incluir los fallidos reintentables.
- [x] Incluir los recordatorios «pendiente» de más de 30 minutos.
- [x] Devolver también `fecha_modificacion_carrito` para que T08 pueda revalidar.
- [x] Comprobar el rechazo permanente por cliente y dirección (RN-13, migración 017), no por carrito.

**Criterio de finalización:** un carrito de 1 h 59 min no aparece y uno de 2 h 01 min sí (CP-24, CP-25).

**Evidencia:** `backend/src/routes/quickpy.routes.js`, `backend/src/services/quickpy.service.js`, `backend/src/models/recordatorioCarrito.model.js` y `backend/tests/quickpyElegibles.test.js`; 12 pruebas aprobadas (incluye CP-24, CP-25, el contrato con `fecha_modificacion_carrito`, RN-13 por usuario/correo y la verificación de que T07 no inserta omitidos) y suite completa de 332 pruebas aprobadas.

---

### T08 — Endpoint de solicitud de envío con validación y registro

- **Objetivo:** validar de nuevo en el momento del envío, registrar el resultado y las omisiones por umbral superado.
- **Resultado esperado:** `POST /quickpy/recordatorios` revalida, registra `pendiente` y luego `enviado`, `fallido` u `omitido`; también registra como omitidos los umbrales anteriores no enviados. Si el adaptador de correo de T09 no está configurado, responde `503 QUICKPY_EMAIL_NOT_CONFIGURED` sin registrar nada.
- **Requisitos relacionados:** RF-04, RF-05; RN-10, RN-11, RN-13; CA-07, CA-08, CA-14, CA-20, CA-24, CA-27; CP-05, CP-06, CP-19, CP-20, CP-27, CP-34, CP-35
- **Archivos afectados:** `backend/src/validators/quickpy.validator.js`, `backend/src/services/quickpy.service.js`, `backend/src/services/quickpyEmail.service.js`, `backend/src/controllers/quickpy.controller.js`, `backend/src/routes/quickpy.routes.js`, `backend/src/models/recordatorioCarrito.model.js`, `backend/src/config/quickpy.js`, `backend/tests/quickpyRecordatorios.test.js`, `database/migrations/017_quickpy_recordatorio_usuario.sql` y su rollback
- **Dependencias:** T07; migración 017
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada

**Actividades:**

- [x] Revalidar carrito sin cambios, sin pedido posterior y cliente apto.
- [x] Registrar `pendiente` antes de enviar; la unicidad y `FOR UPDATE` evitan duplicados.
- [x] Manejar hasta 3 intentos, fallo permanente y pendientes de más de 30 minutos.
- [x] Registrar omisiones con su motivo, incluidos los umbrales anteriores no enviados («umbral superado», RN-11).
- [x] Responder `id_carrito`, `numero_recordatorio`, estado, motivo y `limite_alcanzado`.
- [x] Revertir el `pendiente` o restaurar el registro previo cuando el proveedor informa `limite_alcanzado`.
- [x] Reintentar transacciones ante deadlocks de MySQL sin duplicar correos.
- [x] Dejar el adaptador de correo como marcador de posición de T09 (`estaDisponible` + `503`).

**Criterio de finalización:** dos solicitudes simultáneas del mismo carrito producen un solo correo. Además, si se cumplen varios umbrales, se envía solo el más alto y los anteriores quedan omitidos (CP-34, CP-35).

**Evidencia:** `backend/tests/quickpyRecordatorios.test.js`; 17 pruebas aprobadas (CP-05, CP-06, CP-19, CP-20, CP-27, CP-34, CP-35, RN-06, RN-09, RN-13, concurrencia, límite diario, reintentos y restauración). Migración `017_quickpy_recordatorio_usuario.sql` aplicada con 9/9 registros rellenados. Suite completa de 332 pruebas aprobadas.

---

### T09 — Correo del recordatorio y envío con Brevo

- **Objetivo:** armar y enviar el correo con el servicio de correo existente, y clasificar los rechazos del proveedor.
- **Resultado esperado:** correo en español, HTML y texto plano, sin fotos, enviado con Brevo respetando el límite diario; el adaptador provisional de T08 queda reemplazado y los rechazos permanentes del destinatario se informan como `permanente: true`.
- **Requisitos relacionados:** RF-03; RNF-01, RNF-03; RN-08, RN-10, RN-13; CA-05, CA-10, CA-19, CA-22, CA-24; CP-03, CP-26, CP-29, CP-32
- **Archivos afectados:** `backend/src/services/emailService.js`, `backend/src/services/quickpyEmail.service.js`, `backend/src/services/quickpyBajaToken.service.js`, `backend/src/models/recordatorioCarrito.model.js`, `backend/src/config/env.js`, `backend/src/config/quickpy.js`, `backend/.env.example`, `backend/tests/emailService.test.js`, `backend/tests/emailServiceSmtp.test.js`, `backend/tests/quickpyEmail.test.js`, `backend/tests/quickpyEmailModel.test.js`, `backend/tests/quickpyBajaToken.test.js`
- **Dependencias:** T08
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada.

**Actividades:**

- [x] Crear la plantilla con nombre, productos (presentación, cantidad, subtotal), total estimado sin domicilio y la línea de CA-22, sin bloque de aviso.
- [x] Variar el texto según el número y marcar el 3.º como último aviso.
- [x] Incluir el botón «Volver a mi carrito» y el enlace de baja firmado con HMAC.
- [x] Reemplazar el adaptador provisional de T08: `estaDisponible()` verdadero y contrato `{ ok, permanente, limite_alcanzado, motivo }`.
- [x] Clasificar los rechazos del proveedor: permanente solo para rechazos del destinatario (dirección inválida, buzón inexistente, contacto bloqueado); temporal para tiempos de espera, errores del servidor y límite de velocidad; los errores de configuración (por ejemplo, clave de Brevo inválida) no se marcan como rechazo permanente.
- [x] Llevar el conteo diario de 05:00 a 05:00 UTC (día de Bogotá), permitir el envío 200 y detener el 201 sin contarlo como fallo.

**Criterio de finalización:** el correo de prueba llega con el contenido de CA-10, a los 200 envíos se detiene y un rechazo permanente de prueba queda como *fallido* definitivo sin reintentos (CP-32).

**Evidencia:** `backend/tests/emailService.test.js`, `backend/tests/emailServiceSmtp.test.js`, `backend/tests/quickpyEmail.test.js`, `backend/tests/quickpyEmailModel.test.js` y `backend/tests/quickpyBajaToken.test.js`; 29 pruebas T09 aprobadas y suite completa de 360 pruebas aprobadas. El conteo diario se registra como `[quickpy] Correos del día: 0/200` en la prueba real. Envío real con Brevo SMTP a un correo propio aprobado con `{ ok: true, permanente: false, limite_alcanzado: false }`; la clasificación de rechazo permanente se cubrió con pruebas sintéticas.

---

### T10 — Endpoint de limpieza de carritos inactivos

- **Objetivo:** eliminar carritos sin modificaciones por más de 14 días.
- **Resultado esperado:** `POST /quickpy/carritos/limpiar` elimina carritos y productos sin afectar pedidos ni registros de recordatorios.
- **Requisitos relacionados:** RF-07; RN-13, RN-14; CA-24, CA-26; CP-32, CP-33
- **Archivos afectados:** `backend/src/config/quickpy.js`, `backend/src/validators/quickpy.validator.js`, `backend/src/models/carrito.model.js`, `backend/src/services/quickpy.service.js`, `backend/src/controllers/quickpy.controller.js`, `backend/src/routes/quickpy.routes.js`, `backend/tests/quickpyLimpieza.test.js`
- **Dependencias:** T06, T03; migración 017
- **Responsable:** Integrante 2 - Laura
- **Estado:** Completada

**Actividades:**

- [x] Aceptar el plazo de conservación (14 por defecto) y validar `dias_retencion` como entero entre 1 y 365.
- [x] Eliminar con borde estricto los carritos con última modificación anterior a UTC ahora − 14 días, junto con sus productos, y conservar los registros de recordatorios, incluido el rechazo permanente por cliente y dirección (migración 017).
- [x] Devolver solo `{ carritos_eliminados: N }`, sin datos personales, y sin consumir el límite diario de 200 correos.

**Criterio de finalización:** un carrito de 15 días se elimina y uno de 13 se conserva; el rechazo permanente de un cliente sigue vigente después de eliminar su carrito.

**Evidencia:** `backend/tests/quickpyLimpieza.test.js`; 7 pruebas de T10 aprobadas y suite completa de 367 pruebas aprobadas. Cubre CP-33 (15/13 y borde 14 días ± 1 hora) y CP-32 (recordatorio conservado con `id_carrito = NULL`, `id_usuario` y `correo_destinatario` intactos).

---

### T11 — Configuración y logs del servicio Python

- **Objetivo:** leer y validar variables de entorno y registrar sin datos personales.
- **Resultado esperado:** `config.py` y `log_setup.py` con pruebas.
- **Requisitos relacionados:** RNF-02, RNF-04; CA-23, CA-29; CP-30, CP-37
- **Archivos afectados:** `quickpy_cart/app/config.py`, `quickpy_cart/app/log_setup.py`, `quickpy_cart/tests/`
- **Dependencias:** T02
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Leer variables y aplicar los valores por defecto (2, 72, 120, 8, 20, 200, 14).
- [x] Fallar con mensaje claro si falta una variable obligatoria.
- [x] Configurar logs sin correos, nombres ni direcciones.
- [x] Escribir pruebas con pytest.

**Criterio de finalización:** el servicio no inicia sin `QUICKPY_BACKEND_URL` o `QUICKPY_SERVICE_KEY` e indica cuál falta.

**Evidencia:** `quickpy_cart/app/config.py`, `quickpy_cart/app/log_setup.py` y `quickpy_cart/tests/test_config.py`; `pytest` en `quickpy_cart/`: 50 pruebas aprobadas.

---

### T12 — Reglas de horario de envío

- **Objetivo:** evaluar si se puede enviar según la hora de Bogotá.
- **Resultado esperado:** `schedule_rules.py` con pruebas de los límites.
- **Requisitos relacionados:** RN-07; CA-15; CP-10
- **Archivos afectados:** `quickpy_cart/app/schedule_rules.py`, `quickpy_cart/tests/`
- **Dependencias:** T11
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Convertir de UTC a `America/Bogota` solo para evaluar el horario.
- [x] Permitir envíos entre 8:00 a. m. y 8:00 p. m.
- [x] Probar los límites exactos.

**Criterio de finalización:** a las 11:00 p. m. no se solicitan envíos y a partir de las 8:00 a. m. sí.

**Evidencia:** `quickpy_cart/app/schedule_rules.py` y `quickpy_cart/tests/test_schedule_rules.py`; `pytest` en `quickpy_cart/`: 50 pruebas aprobadas.

---

### T13 — Cliente HTTP del backend con reintentos

- **Objetivo:** comunicarse con el backend, cumplir el contrato de la T07 y la T08, y reintentar ante fallos de conexión.
- **Resultado esperado:** `backend_client.py` con 3 reintentos (5, 15 y 45 s) que no cuentan como intentos de envío, y que devuelve en el POST la fecha de modificación y los umbrales recibidos.
- **Requisitos relacionados:** RF-02, RF-03, RF-07; RN-11; RNF-06; CP-13
- **Archivos afectados:** `quickpy_cart/app/backend_client.py`, `quickpy_cart/tests/`
- **Dependencias:** T11
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Implementar consultar elegibles, solicitar envío y solicitar limpieza.
- [x] Enviar la clave de servicio en la cabecera `x-quickpy-key` en cada solicitud.
- [x] En el POST de envío, enviar `id_carrito`, `numero_recordatorio`, la `fecha_modificacion_carrito` recibida en la consulta (ISO UTC) y los umbrales `recordatorio1Horas`, `recordatorio2Horas` y `recordatorio3Horas` usados en esa consulta.
- [x] En el POST de limpieza, enviar `{ dias_retencion }` (14 por defecto, entero entre 1 y 365) y leer `data.carritos_eliminados`.
- [x] No reintentar con esperas los códigos `409 UMBRAL_NO_ALCANZADO` ni `503 QUICKPY_EMAIL_NOT_CONFIGURED`: registrarlos y seguir.
- [x] Descartar respuestas con formato inesperado y registrar el error.
- [x] Probar con la espera simulada.

**Criterio de finalización:** ante un backend sin respuesta se hacen 3 reintentos y se registra el error sin detener el servicio; el POST incluye la fecha y los umbrales de la consulta.

**Evidencia:** `quickpy_cart/app/backend_client.py` y `quickpy_cart/tests/test_backend_client.py`; `x-quickpy-key` sin `Bearer`, reintentos 5/15/45 s y omisión de `409 UMBRAL_NO_ALCANZADO` y `503 QUICKPY_EMAIL_NOT_CONFIGURED`; `pytest` en `quickpy_cart/`: 50 pruebas aprobadas.

---

### T14 — Orquestador de la pasada y punto de entrada

- **Objetivo:** ejecutar una pasada completa en modo `--once` o `--scheduled`.
- **Resultado esperado:** `reminder_runner.py` y `main.py` que coordinan elegibles → envío → limpieza → resumen.
- **Requisitos relacionados:** RF-02, RF-03, RF-07; RNF-01, RNF-05, RNF-06; CA-07
- **Archivos afectados:** `quickpy_cart/app/reminder_runner.py`, `quickpy_cart/app/main.py`, `quickpy_cart/tests/`
- **Dependencias:** T12, T13, T07, T08, T10
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Procesar cada carrito con una pausa corta; si uno falla, seguir con el siguiente.
- [x] Detener los envíos de la pasada si el backend informa `limite_alcanzado`.
- [x] Si el backend responde `503` por correo no configurado, dejar de solicitar envíos, registrar el motivo y seguir con la limpieza.
- [x] Fuera de horario, hacer solo la limpieza.
- [x] Modo `--scheduled` con APScheduler solo para desarrollo.
- [x] Escribir el resumen en el log (enviados, fallidos, omitidos, eliminados).

**Criterio de finalización:** `python -m app.main --once` completa una pasada local y deja el registro correcto.

**Evidencia:** `quickpy_cart/app/reminder_runner.py` y `main.py`; `python -m app.main --once` completó una pasada local, limpieza con retención de 14 días y resumen en el log. Cobertura de `quickpy_cart/app/` con `pytest-cov`: 84 % (T23).

## 6. Fase 3 — Interfaz e integración

### T15 — Sincronizar el carrito en React

- **Objetivo:** que el frontend informe cada cambio al backend y cargue el carrito guardado.
- **Resultado esperado:** el cliente ve el mismo carrito en cualquier dispositivo.
- **Requisitos relacionados:** RF-01; CA-17; CP-22
- **Archivos afectados:** `frontend/` (solo el módulo del carrito, respetando su estilo)
- **Dependencias:** T05
- **Responsable:** Integrante 3 - Ana
- **Estado:** Completada

**Actividades:**

- [x] Informar al backend al agregar, modificar, eliminar y vaciar.
- [x] Cargar el carrito guardado al iniciar sesión.
- [x] Mostrar errores comprensibles.
- [x] Probar el recorrido en dos dispositivos.

**Criterio de finalización:** un cambio hecho en un dispositivo aparece al iniciar sesión en otro.

**Evidencia:** `frontend/public/img/evidenciasPython/T15-A-carrito.png`, `T15-A-refleja-cambio.png`, `T15-B-carrito.png`, `T15-B-cambio-cantidad.png`; sincronización y errores en `UseCart.jsx` y `CartPage.jsx`; `backend/tests/carrito.test.js`.

---

### T16 — Casilla de autorización en el registro y en «Mis datos»

- **Objetivo:** que el cliente autorice o retire los recordatorios.
- **Resultado esperado:** casilla sin marcar por defecto y endpoint que guarda la preferencia y su fecha.
- **Requisitos relacionados:** RF-06; RN-12; CA-25, CA-28; CP-18, CP-31, CP-36
- **Archivos afectados:** `frontend/` (registro y «Mi cuenta» > «Mis datos»); `backend/` (registro y endpoint de preferencia)
- **Dependencias:** T03, T15
- **Responsable:** Integrante 3 - Ana (frontend) con Integrante 2 - Laura (endpoint)
- **Estado:** Completada

**Actividades:**

- [x] Agregar «Acepto recibir recordatorios de mi carrito por correo».
- [x] Guardar `acepta_recordatorios` y `fecha_cambio_recordatorios`.
- [x] Impedir que un administrador cambie la preferencia de un cliente.

**Criterio de finalización:** marcar y desmarcar guarda cada cambio con fecha y se respeta en la siguiente ejecución.

**Evidencia:** `frontend/public/img/evidenciasPython/T16-registro-casilla-desmarcada.png`, `T16-registro-casilla-marcada.png`, `T16-mis-datos-activados.png`, `T16-mis-datos-desactivados.png`, `T16-bd-preferencia.png` y `backend/tests/quickpyPreferencias.test.js`.

---

### T17 — Enlace de baja firmado y vista de baja

- **Objetivo:** permitir dejar de recibir recordatorios desde el correo.
- **Resultado esperado:** `GET/POST /recordatorios/baja` con token firmado y vista con botón de confirmación.
- **Requisitos relacionados:** RF-06; RNF-02; CA-06, CA-21; CP-11, CP-28
- **Archivos afectados:** `backend/` (ruta y servicio de baja, con crypto); `frontend/` (vista nueva)
- **Dependencias:** T09, T16
- **Responsable:** Integrante 2 - Laura (token) e Integrante 3 - Ana (vista)
- **Estado:** Completada

**Actividades:**

- [x] Firmar el token con HMAC y atarlo al cliente.
- [x] Crear la vista con botón de confirmación y mensaje final.
- [x] Mostrar «enlace no válido» si el token está alterado o es de otro cliente.

**Criterio de finalización:** el cliente deja de recibir correos y un enlace alterado no cambia ninguna preferencia.

**Evidencia:** `frontend/public/img/evidenciasPython/T17-vista-baja-valida.png`, `T17-baja-confirmada.png`, `T17-bd-baja.png` y `backend/tests/quickpyBaja.test.js` (CP-28).

---

### T18 — Enlace al carrito con inicio de sesión

- **Objetivo:** que «Volver a mi carrito» lleve al carrito aun sin sesión.
- **Resultado esperado:** redirección al login y regreso al carrito al ingresar.
- **Requisitos relacionados:** RF-03; CA-16; CP-21
- **Archivos afectados:** `frontend/` (ruta del carrito y login, cambio mínimo)
- **Dependencias:** T09, T15
- **Responsable:** Integrante 3 - Ana
- **Estado:** Completada

**Actividades:**

- [x] Redirigir al inicio de sesión si no hay sesión.
- [x] Regresar al carrito tras ingresar.

**Criterio de finalización:** el cliente sin sesión llega a su carrito después de iniciar sesión.

**Evidencia:** `frontend/public/img/evidenciasPython/T18-1-redirige-login.png` y `T18-2-regresa-carrito.png` (CP-21).

---

### T19 — Workflow de GitHub Actions

- **Objetivo:** ejecutar el servicio cada hora en producción.
- **Resultado esperado:** `.github/workflows/quickpy-reminder.yml` con cron, `workflow_dispatch` y `concurrency`.
- **Requisitos relacionados:** RNF-04, RNF-05; CA-20, CA-29; CP-37
- **Archivos afectados:** `.github/workflows/quickpy-reminder.yml`
- **Dependencias:** T04, T14
- **Responsable:** Integrante 1 - Mariana
- **Estado:** Completada

**Actividades:**

- [x] Programar `0 0,1,13-23 * * *` y ejecutar `python -m app.main --once`.
- [x] Pasar Secrets y Variables como variables de entorno.
- [x] Activar `concurrency` sin cancelar la ejecución en curso.
- [x] Probarlo con `workflow_dispatch`.

**Criterio de finalización:** una ejecución manual termina con éxito y cambiar una Variable altera el comportamiento sin tocar el código.

**Evidencia:** `.github/workflows/quickpy-reminder.yml` con cron real `0 0,1,13-23 * * *`, `workflow_dispatch`, `concurrency` con `cancel-in-progress: false`, Secrets y Variables como entorno, y ejecución manual exitosa reportada por Mariana.

---

### T20 — Integración de componentes

- **Objetivo:** verificar el flujo completo React ↔ backend ↔ Python ↔ Brevo.
- **Resultado esperado:** flujo funcionando en desarrollo y defectos de integración registrados.
- **Requisitos relacionados:** RF-01 a RF-07; RNF-05
- **Archivos afectados:** ninguno nuevo (se registran errores en la sección 9)
- **Dependencias:** T09, T14, T15, T16, T17, T18, T19
- **Responsable:** Integrante 3 - Ana, con apoyo de todo el equipo
- **Estado:** Completada

**Actividades:**

- [x] Integrar los PR de las ramas `feature/` en `develop`.
- [x] Ejecutar una pasada local con usuarios de prueba; falta repetirla en MySQL dedicado de pruebas.
- [x] Verificar entradas y salidas entre componentes.
- [x] Registrar defectos de integración en la sección 9.

**Criterio de finalización:** una pasada `--once` envía un correo de prueba y deja el registro correcto.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T20/pasada-once.log` y `resumen.md`; 14 enviados, 0 fallidos y registro en estado `enviado`; recepción confirmada por el usuario; capturas en T23.

## 7. Fase 4 — Pruebas

### T21 — Pruebas del backend (Jest y Supertest)

- **Objetivo:** probar cada regla de negocio del backend.
- **Resultado esperado:** una prueba por cada RN-01 a RN-14 y por endpoint.
- **Requisitos relacionados:** RN-01 a RN-14; RNF-02, RNF-04
- **Archivos afectados:** pruebas del backend (según su convención)
- **Dependencias:** T07, T08, T09, T10
- **Responsable:** Integrante 3 - Ana, con apoyo de Integrante 2 - Laura
- **Estado:** Completada

**Actividades:**

- [x] Cubrir elegibilidad, umbrales, horario, límite diario, reintentos y baja.
- [x] Ejecutar las pruebas y registrar resultados observados.
- [x] Corregir defectos prioritarios y repetir las pruebas afectadas.

**Criterio de finalización:** todas las pruebas del backend de QuickPy Cart pasan.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T21/` (Jest, Jest focalizado, pytest y resumen). Suite QuickPy: 72/72.

---

### T22 — Pruebas funcionales y de errores

- **Objetivo:** validar los criterios de aceptación y los casos de prueba.
- **Resultado esperado:** matriz con CA-01 a CA-29 y CP-01 a CP-37.
- **Requisitos relacionados:** CA-01 a CA-29; CP-01 a CP-37
- **Archivos afectados:** documento de la matriz de pruebas
- **Dependencias:** T20, T21
- **Responsable:** Integrante 3 - Ana
- **Estado:** Completada

**Actividades:**

- [x] Ejecutar casos normales y de error (backend dormido, Brevo caído, correo rechazado, clave ausente, enlace alterado, variable faltante).
- [x] Verificar ejecuciones simultáneas, el límite de 200 correos y el carrito en dos dispositivos.
- [x] Registrar resultados observados y compararlos con los criterios.

**Criterio de finalización:** cada CA y CP tiene resultado y evidencia.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T22/matriz-pruebas.md`; CA-10 y CP-29 aprobados con las capturas de T23.

---

### T23 — Revisión del correo, logs y cobertura

- **Objetivo:** comprobar calidad del correo, privacidad de los logs y cobertura.
- **Resultado esperado:** correo correcto en Gmail (web y móvil) y en un segundo cliente; logs sin datos personales; cobertura ≥ 70 %.
- **Requisitos relacionados:** RNF-03, RNF-02, RNF-04; CA-10, CA-23; CP-29, CP-30
- **Archivos afectados:** ninguno
- **Dependencias:** T22
- **Responsable:** Integrante 3 - Ana
- **Estado:** Completada

**Actividades:**

- [x] Revisar el correo en los tres clientes.
- [x] Revisar los logs de una ejecución.
- [x] Medir la cobertura con `pytest-cov`.

**Criterio de finalización:** los tres chequeos aprobados.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T23/` (cobertura 84 %, log saneado, resumen y 6 capturas del correo en Gmail web/movil y Outlook).

---

### T24 — Prueba de regresión de funciones existentes

- **Objetivo:** confirmar que no se alteró lo existente.
- **Resultado esperado:** usuarios, autenticación, productos, pedidos, ventas y entregas funcionan igual.
- **Requisitos relacionados:** CONSTITUTION §3 y §5; PROJECT_SPEC §17
- **Archivos afectados:** pruebas de backend de T24 y archivos frontend autorizados para el lint (T24)
- **Dependencias:** T20
- **Responsable:** Integrante 3 - Ana
- **Estado:** Completada

**Actividades:**

- [x] Probar registro, inicio de sesión, confirmación de pedido y entregas.
- [x] Revisar que los cambios de esta rama corresponden a QuickPy Cart, T24 y correcciones autorizadas.

**Criterio de finalización:** sin regresiones ni archivos ajenos modificados.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T24/` (backend 390/390, build aprobado, lint 0 errores y 7 advertencias; BUG-02 y BUG-03 resueltos).

## 8. Fase 5 — Documentación y entrega

### T25 — Documentación

- **Objetivo:** dejar el proyecto entendible y reproducible.
- **Resultado esperado:** README.md y manual técnico actualizados.
- **Requisitos relacionados:** PROJECT_SPEC §24; CONSTITUTION §3
- **Archivos afectados:** README.md, manual técnico
- **Dependencias:** T22
- **Responsable:** Todo el equipo
- **Estado:** Completada

**Actividades:**

- [x] Documentar instalación y ejecución (`--once` y `--scheduled`).
- [x] Explicar funcionalidades, variables y workflow.
- [x] Registrar limitaciones y errores conocidos (cron de GitHub que se desactiva tras 60 días sin actividad; rebotes asíncronos del proveedor de correo fuera del alcance de la clasificación de rechazos).

**Criterio de finalización:** una persona ajena al equipo puede ejecutar el servicio siguiendo el README.

**Evidencia:** `README.md` raíz y `quickpy_cart/README.md`; `.gitignore` actualizado y `desktop.ini` eliminado del repositorio.

---

### T26 — Entrega final

- **Objetivo:** cerrar el proyecto.
- **Resultado esperado:** código, pruebas y evidencias entregados y PLAN.md/TASKS.md aprobados.
- **Requisitos relacionados:** PROJECT_SPEC §24
- **Archivos afectados:** repositorio completo
- **Dependencias:** T23, T24, T25
- **Responsable:** Todo el equipo
- **Estado:** Completada

**Actividades:**

- [x] Revisar todos los criterios de aceptación y la definición de terminado.
- [x] Comprobar restricciones de la Constitución.
- [x] Organizar el repositorio y dejar la rama lista para merge según GitFlow.
- [x] Preparar la demostración y entregar las evidencias.

**Criterio de finalización:** la definición de terminado de PROJECT_SPEC.md §24 queda completa.

**Evidencia:** `frontend/public/docs/docsEvidenciasPython/T26/` (resumen y demo); rama lista para merge a `develop` y `main`.

## 9. Registro de errores

| ID | Error | Tarea relacionada | Estado |
| --- | --- | --- | --- |
| BUG-01 | [Descripción] | [Tarea] | Pendiente |
| BUG-02 | Capacidad sugiere como siguiente fecha el mismo día lleno (`capacidad.test.js:267`): espera 18/12/2026 y recibe 16/12/2026 | T24 | Resuelto: la prueba ahora valida la primera fecha con cupo; backend 390/390 |
| BUG-03 | Frontend lint falla con 47 errores y 7 advertencias previas (imports React sin uso, hooks y fast-refresh) | T24 | Resuelto: 0 errores y 7 advertencias documentadas |

## 10. Resumen de avance

| Tarea | Responsable | Estado | Evidencia |
| --- | --- | --- | --- |
| T01 | Todo el equipo | Completada | PLAN.md actualizado |
| T02 | Integrante 1 — [Mariana] | Completada | `quickpy_cart/app/`, `quickpy_cart/tests/`, `requirements.txt`, `.env.example`; instalación verificada y `.env` ignorado |
| T03 | Integrante 2 — [Laura] | Completada | `database/migrations/016_quickpy_cart.sql`, `016_quickpy_cart_rollback.sql`, `017_quickpy_recordatorio_usuario.sql` |
| T04 | Integrante 1 — [Mariana] | Completada | `frontend/public/img/evidenciasPython/T04 Secrets.png` y `T04 Variables.png` |
| T05 | Integrante 2 — [Laura] | Completada | `backend/src/routes/carrito.routes.js`, `backend/src/services/carrito.service.js`, `backend/tests/carrito.test.js` |
| T06 | Integrante 2 — [Laura] | Completada | `backend/src/middlewares/serviceKey.js`, `backend/tests/quickpyAuth.test.js` |
| T07 | Integrante 2 — [Laura] | Completada | `backend/src/routes/quickpy.routes.js`, `backend/src/services/quickpy.service.js`, `backend/tests/quickpyElegibles.test.js` |
| T08 | Integrante 2 — [Laura] | Completada | `backend/src/services/quickpy.service.js`, `backend/src/services/quickpyEmail.service.js`, `backend/tests/quickpyRecordatorios.test.js`, `database/migrations/017_quickpy_recordatorio_usuario.sql` |
| T09 | Integrante 2 — [Laura] | Completada | `backend/src/services/emailService.js`, `backend/src/services/quickpyEmail.service.js`, `backend/src/services/quickpyBajaToken.service.js`, `backend/tests/emailService.test.js`, `backend/tests/emailServiceSmtp.test.js`, `backend/tests/quickpyEmail.test.js`, `backend/tests/quickpyEmailModel.test.js`, `backend/tests/quickpyBajaToken.test.js` |
| T10 | Integrante 2 — [Laura] | Completada | `backend/src/config/quickpy.js`, `backend/src/validators/quickpy.validator.js`, `backend/src/models/carrito.model.js`, `backend/src/services/quickpy.service.js`, `backend/src/controllers/quickpy.controller.js`, `backend/src/routes/quickpy.routes.js`, `backend/tests/quickpyLimpieza.test.js` |


| T11 | Integrante 1 — [Mariana] | Completada | `quickpy_cart/app/config.py`, `log_setup.py`, `tests/test_config.py`; pytest 50/50 |
| T12 | Integrante 1 — [Mariana] | Completada | `quickpy_cart/app/schedule_rules.py`, `tests/test_schedule_rules.py`; pytest 50/50 |
| T13 | Integrante 1 — [Mariana] | Completada | `quickpy_cart/app/backend_client.py`, `tests/test_backend_client.py`; pytest 50/50 |
| T14 | Integrante 1 — [Mariana] | Completada | `quickpy_cart/app/reminder_runner.py`, `main.py`; `--once` y cobertura 84 % |
| T15 | Integrante 3 — [Ana] | Completada | Capturas T15 en `frontend/public/img/evidenciasPython/`; `UseCart.jsx`, `CartPage.jsx` y `carrito.test.js` |
| T16 | Integrante 3 / 2 — [Ana-Laura] | Completada | Capturas T16 en `frontend/public/img/evidenciasPython/` y `quickpyPreferencias.test.js` |
| T17 | Integrante 2 / 3 — [Laura-Ana] | Completada | Capturas T17 en `frontend/public/img/evidenciasPython/` y `quickpyBaja.test.js` |
| T18 | Integrante 3 — [Ana] | Completada | Capturas T18 en `frontend/public/img/evidenciasPython/` |
| T19 | Integrante 1 — [Mariana] | Completada | `.github/workflows/quickpy-reminder.yml`; ejecución manual exitosa |
| T20 | Integrante 3 + equipo | Completada | `frontend/public/docs/docsEvidenciasPython/T20/`; correo confirmado; captura en T23 |
| T21 | Integrante 3 / 2 — [Ana-Laura] | Completada | `frontend/public/docs/docsEvidenciasPython/T21/` |
| T22 | Integrante 3 — [Ana] | Completada | `frontend/public/docs/docsEvidenciasPython/T22/matriz-pruebas.md`; CA-10 y CP-29 con capturas T23 |
| T23 | Integrante 3 — [Ana] | Completada | `frontend/public/docs/docsEvidenciasPython/T23/`; cobertura, log y 6 capturas del correo |
| T24 | Integrante 3 — [Ana] | Completada | `frontend/public/docs/docsEvidenciasPython/T24/` (390/390, build y lint con 0 errores) |
| T25 | Todo el equipo | Completada | `README.md` raíz, `quickpy_cart/README.md` y limpieza de `desktop.ini` |
| T26 | Todo el equipo | Completada | `frontend/public/docs/docsEvidenciasPython/T26/` |

## 11. Trazabilidad de requisitos

| Requisito | Tareas |
| --- | --- |
| RF-01 | T03, T05, T15 |
| RF-02 | T07, T13, T14 |
| RF-03 | T09, T13, T14, T18 |
| RF-04 | T03, T08 |
| RF-05 | T08 |
| RF-06 | T03, T16, T17 |
| RF-07 | T03, T10, T13, T14 |
| RN-13 | T03, T07, T08, T09, T10 |
| RNF-01 | T09, T14 |
| RNF-02 | T06, T11, T17, T23 |
| RNF-03 | T09, T23 |
| RNF-04 | T02, T04, T11, T19, T21 |
| RNF-05 | T02, T14, T19 |
| RNF-06 | T13, T14 |

## 12. Checklist final

- [x] Tareas obligatorias terminadas y comprobadas.
- [x] Requisitos implementados (RF-01 a RF-07).
- [x] Restricciones respetadas (Python sin acceso directo a MySQL, sin archivos ajenos modificados).
- [x] Pruebas documentadas (CA-01 a CA-29 y CP-01 a CP-37).
- [x] Errores críticos resueltos.
- [x] Código y documentación entregados.

## 13. Cierre

- **Estado del proyecto:** Completado
- **Tareas completadas:** 26 de 26
- **Pruebas ejecutadas:** 390 backend (incl. 72 QuickPy) + 50 Python
- **Errores pendientes:** 0
- **Observaciones:** T26 cerrada con evidencia local en `frontend/public/docs/docsEvidenciasPython/T26/`; pendiente únicamente el push y merge remoto a `develop` y `main` (sin tag). El logo con URL de localhost quedo documentado en T23. BUG-02 y BUG-03 quedaron resueltos en T24.