# T21 - Pruebas del backend QuickPy Cart

Fecha: 2026-12-10

## Resultado

- Suite focalizada de QuickPy: **72/72 pruebas aprobadas**.
- Pruebas nuevas de elegibilidad: **14/14 aprobadas**.
- Pruebas de horario en Python: **28/28 aprobadas**.
- Suite completa del backend: **389/390 aprobadas**.

## Pruebas agregadas

- `RN-13`: permite el correo nuevo después de un rechazo permanente del correo anterior.
- `CP-14`: no vuelve a ser elegible después de tres recordatorios enviados.

Archivo modificado: `backend/tests/quickpyElegibles.test.js`.

## RN-07

El horario de envío se implementa y prueba en Python, no en Jest:

- `quickpy_cart/tests/test_schedule_rules.py`
- `quickpy_cart/tests/test_reminder_runner.py`

## Fallo ajeno a QuickPy

La suite completa reporta un fallo en `backend/tests/capacidad.test.js`:
la prueba espera `18/12/2026` como siguiente fecha disponible, pero el servicio
responde `16/12/2026`. No pertenece a QuickPy Cart; queda registrado para T24.

## Archivos de evidencia

- `jest-report-quickpy.txt`: suite QuickPy aprobada.
- `jest-quickpyElegibles.txt`: pruebas focalizadas aprobadas.
- `pytest-horario.txt`: reglas de horario aprobadas.
- `jest-report.txt`: suite completa, incluye el fallo de capacidad.
