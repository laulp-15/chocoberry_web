# T22 - Matriz de pruebas funcionales y de errores

Fecha: 2026-12-10

Entorno: backend local, MySQL de desarrollo, Brevo y frontend React.

## Resumen de ejecucion

| Conjunto | Resultado | Evidencia |
|---|---|---|
| Jest focalizado QuickPy | 72/72 aprobadas | `../T21/jest-report-quickpy.txt` |
| Nuevas pruebas de elegibilidad | 14/14 aprobadas | `../T21/jest-quickpyElegibles.txt` |
| Python QuickPy | 50/50 aprobadas | `../T23/cobertura.txt` |
| Flujo real backend - Python - Brevo | 14 enviados, 0 fallidos | `../T20/pasada-once.log` |
| Suite completa backend | 390/390 aprobadas | `../T24/regresion-backend.txt` |

La suite completa quedo en 390/390 tras corregir la expectativa de capacidad de
`backend/tests/capacidad.test.js` en T24.

## Criterios de aceptacion

| ID | Evidencia / prueba | Resultado |
|---|---|---|
| CA-01 | `quickpyElegibles.test.js` (umbral 2 h) + `test_reminder_runner.py` | Aprobado |
| CA-02 | `quickpyElegibles.test.js` (CP-24: 1 h 59 min no elegible) | Aprobado |
| CA-03 | `quickpyElegibles.test.js` (72 h) + `test_schedule_rules.py` | Aprobado |
| CA-04 | `carrito.test.js` (vacia carrito al confirmar) + filtro de productos | Aprobado |
| CA-05 | `quickpyElegibles.test.js` (productos, presentaciones y categorias activas) | Aprobado |
| CA-06 | `quickpyBaja.test.js` + `quickpyElegibles.test.js` (sin autorizacion) | Aprobado |
| CA-07 | `quickpyRecordatorios.test.js` (fallo de proveedor y continuidad) | Aprobado |
| CA-08 | `quickpyRecordatorios.test.js` (numero, estado, intentos y fecha) | Aprobado |
| CA-09 | `quickpyAuth.test.js` + `quickpyElegibles.test.js` sin clave | Aprobado |
| CA-10 | `emailService.test.js` + T23: capturas Gmail web/movil y Outlook | Aprobado |
| CA-11 | `quickpyElegibles.test.js` (CP-14: maximo 3) | Aprobado |
| CA-12 | `quickpyElegibles.test.js` (reinicio de ciclo) + `carrito.test.js` | Aprobado |
| CA-13 | `quickpyElegibles.test.js` (inactivo, sin autorizacion, sin correo) | Aprobado |
| CA-14 | `quickpyRecordatorios.test.js` + `test_backend_client.py` (reintentos) | Aprobado |
| CA-15 | `test_schedule_rules.py` + `test_reminder_runner.py` (fuera de ventana) | Aprobado |
| CA-16 | T18: `T18-1-redirige-login.png`, `T18-2-regresa-carrito.png` | Aprobado |
| CA-17 | T15: `T15-A-carrito.png`, `T15-B-carrito.png`, `T15-B-cambio-cantidad.png` + `carrito.test.js` | Aprobado |
| CA-18 | `quickpyElegibles.test.js` (RN-06: pedido posterior) | Aprobado |
| CA-19 | `quickpyEmail.test.js` (limite diario 200) | Aprobado |
| CA-20 | `quickpyRecordatorios.test.js` (solicitudes simultaneas, CP-27) | Aprobado |
| CA-21 | `quickpyBaja.test.js` (token alterado) + T17 | Aprobado |
| CA-22 | `emailService.test.js` (total sin domicilio y aviso) | Aprobado |
| CA-23 | T23: `log-revisado.txt` sin datos personales | Aprobado |
| CA-24 | `quickpyElegibles.test.js` + `quickpyLimpieza.test.js` (rechazo permanente) | Aprobado |
| CA-25 | `quickpyPreferencias.test.js` (admin no modifica) + T16 | Aprobado |
| CA-26 | `quickpyLimpieza.test.js` (borde de 14 dias) | Aprobado |
| CA-27 | `quickpyElegibles.test.js` (RN-11: umbral mas alto y omitidos) | Aprobado |
| CA-28 | `quickpyPreferencias.test.js` + capturas T16 | Aprobado |
| CA-29 | `test_config.py` + workflow T19 (`quickpy-reminder.yml`, ejecucion manual exitosa) | Aprobado |

## Casos de prueba

| ID | Evidencia / prueba | Resultado |
|---|---|---|
| CP-01 | `quickpyElegibles.test.js` (carrito con productos activos y 3 h) | Aprobado |
| CP-02 | `quickpyElegibles.test.js` (CP-24: 1 h no elegible) | Aprobado |
| CP-03 | T20 (`pasada-once.log`) + `emailService.test.js` | Aprobado |
| CP-04 | `quickpyRecordatorios.test.js` (estado enviado con fecha) | Aprobado |
| CP-05 | `quickpyRecordatorios.test.js` (fallo del proveedor; continua) | Aprobado |
| CP-06 | `quickpyRecordatorios.test.js` (carrito cambia antes del envio) | Aprobado |
| CP-07 | `quickpyRecordatorios.test.js` (duplicados y terminales) | Aprobado |
| CP-08 | `quickpyElegibles.test.js` (segundo recordatorio a 72 h) | Aprobado |
| CP-09 | `quickpyElegibles.test.js` (producto o categoria inactiva) | Aprobado |
| CP-10 | `test_schedule_rules.py` + `test_reminder_runner.py` (11 p. m. a 8 a. m.) | Aprobado |
| CP-11 | `quickpyBaja.test.js` + `T17-baja-confirmada.png` | Aprobado |
| CP-12 | `quickpyAuth.test.js` (sin clave devuelve no autorizado) | Aprobado |
| CP-13 | `test_backend_client.py` (3 reintentos y error registrado) | Aprobado |
| CP-14 | `quickpyElegibles.test.js` (tres enviados, no elegible) | Aprobado |
| CP-15 | `quickpyElegibles.test.js` (ciclo reiniciado tras modificacion) | Aprobado |
| CP-16 | `quickpyElegibles.test.js` (RN-09, ventana de 24 h) | Aprobado |
| CP-17 | `quickpyElegibles.test.js` (sin autorizacion) | Aprobado |
| CP-18 | `quickpyPreferencias.test.js` + capturas T16 | Aprobado |
| CP-19 | `quickpyRecordatorios.test.js` (fallos temporales y tercer intento) | Aprobado |
| CP-20 | `quickpyRecordatorios.test.js` (tres fallos, fallido definitivo) | Aprobado |
| CP-21 | T18: `T18-1-redirige-login.png`, `T18-2-regresa-carrito.png` | Aprobado |
| CP-22 | T15 (dos dispositivos) + `carrito.test.js` | Aprobado |
| CP-23 | `quickpyElegibles.test.js` (pedido posterior al carrito) | Aprobado |
| CP-24 | `quickpyElegibles.test.js` (1 h 59 min / 2 h 01 min) | Aprobado |
| CP-25 | `quickpyElegibles.test.js` (71 h 59 min / 72 h 01 min) | Aprobado |
| CP-26 | `quickpyEmail.test.js` (limite 200 y pendientes) | Aprobado |
| CP-27 | `quickpyRecordatorios.test.js` (dos ejecuciones simultaneas) | Aprobado |
| CP-28 | `quickpyBaja.test.js` (token alterado) + T17 | Aprobado |
| CP-29 | `emailService.test.js` + T23: capturas Gmail web/movil y Outlook | Aprobado |
| CP-30 | T23: `log-revisado.txt` | Aprobado |
| CP-31 | `quickpyPreferencias.test.js` (admin rechazado) | Aprobado |
| CP-32 | `quickpyElegibles.test.js` + `quickpyLimpieza.test.js` | Aprobado |
| CP-33 | `quickpyLimpieza.test.js` (13 / 15 dias) | Aprobado |
| CP-34 | `quickpyElegibles.test.js` (umbral mas alto; 1.º omitido) | Aprobado |
| CP-35 | `quickpyElegibles.test.js` + `quickpyRecordatorios.test.js` (umbral 2/3) | Aprobado |
| CP-36 | `quickpyPreferencias.test.js` + capturas T16 | Aprobado |
| CP-37 | `test_config.py` + workflow T19 con Variables de GitHub | Aprobado |

## Observaciones de T23

- Capturas del correo documentadas en `../T23/resumen.md`; archivos en `frontend/public/img/evidenciasPython/`.
- El logo del correo apunta a `localhost` en la prueba local y no carga en
  Gmail/Outlook; la limitacion quedo documentada en `../T23/resumen.md`.
- Outlook corresponde a otro correo de prueba y valida el render en un segundo
  cliente.
