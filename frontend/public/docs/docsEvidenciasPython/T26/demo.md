# T26 - Demostración final

Fecha: 2026-12-10

## Objetivo

Guiar la demostración de ChocoBerry y QuickPy Cart usando las evidencias ya
aprobadas en T15, T16, T17, T18, T19, T20, T22, T23 y T24.

## Preparación

- Backend, frontend y servicio Python configurados con sus `.env` locales.
- Usar cuentas de prueba; no mostrar datos personales reales.
- No mostrar `QUICKPY_SERVICE_KEY`, credenciales SMTP ni contenido de `.env`.
- Tener abiertas las carpetas de evidencias para saltar a cada captura.

## Guion

### 1. Acceso y restricción de administrador (T18)

- Abrir `http://localhost:5173`.
- Sin sesión, intentar entrar a una ruta administrativa y verificar la
  redirección al login.
- Iniciar sesión y confirmar el regreso a la ruta solicitada.

Evidencias:
[T18-1](../../../img/evidenciasPython/T18-1-redirige-login.png) y
[T18-2](../../../img/evidenciasPython/T18-2-regresa-carrito.png).

### 2. Carrito persistente y cambio de cantidad (T15)

- Agregar productos al carrito, recargar la página y verificar que se mantienen.
- Cambiar la cantidad y confirmar que el carrito y el total se actualizan.

Evidencias:
[T15-A carrito](../../../img/evidenciasPython/T15-A-carrito.png),
[T15-A refleja cambio](../../../img/evidenciasPython/T15-A-refleja-cambio.png),
[T15-B cambio de cantidad](../../../img/evidenciasPython/T15-B-cambio-cantidad.png)
y [T15-B carrito](../../../img/evidenciasPython/T15-B-carrito.png).

### 3. Preferencias de recordatorios (T16)

- Mostrar el registro con la casilla marcada y desmarcada.
- En "Mis datos", activar y desactivar los recordatorios.
- Verificar el cambio en la base de datos.

Evidencias:
[T16 registro marcado](../../../img/evidenciasPython/T16-registro-casilla-marcada.png),
[T16 registro desmarcado](../../../img/evidenciasPython/T16-registro-casilla-desmarcada.png),
[T16 datos activados](../../../img/evidenciasPython/T16-mis-datos-activados.png),
[T16 datos desactivados](../../../img/evidenciasPython/T16-mis-datos-desactivados.png)
y [T16 base de datos](../../../img/evidenciasPython/T16-bd-preferencia.png).

### 4. Baja de recordatorios (T17)

- Abrir el enlace de baja válido.
- Confirmar la baja y verificar que el token queda usado y la base de datos
  refleja el cambio.

Evidencias:
[T17 vista de baja](../../../img/evidenciasPython/T17-vista-baja-valida.png),
[T17 baja confirmada](../../../img/evidenciasPython/T17-baja-confirmada.png)
y [T17 base de datos](../../../img/evidenciasPython/T17-bd-baja.png).

### 5. Correo en clientes (T23)

- Mostrar el correo en Gmail web, Gmail móvil y Outlook web.
- Señalar remitente, asunto, saludo, productos, cantidades, subtotal, total
  estimado, aviso de disponibilidad, botón, enlace al carrito y enlace de baja.
- Mencionar que el logo y el enlace usan `localhost` en el entorno local.

Evidencias:
[Resumen T23](../T23/resumen.md),
[Gmail web 1](../../../img/evidenciasPython/T23-gmail-web-1.png),
[Gmail web 2](../../../img/evidenciasPython/T23-gmail-web-2.png),
[Gmail móvil 1](../../../img/evidenciasPython/T23-gmail-movil-1.jpeg),
[Gmail móvil 2](../../../img/evidenciasPython/T23-gmail-movil-2.jpeg),
[Outlook web 3](../../../img/evidenciasPython/T23-outlook-web-3.png) y
[Outlook web 4](../../../img/evidenciasPython/T23-outlook-web-4.png).

### 6. Logs y cobertura (T23)

- Mostrar el log sin datos personales.
- Mostrar la cobertura Python de 84 % y las 50 pruebas aprobadas.

Evidencias: [Resumen T23](../T23/resumen.md).

### 7. Automatización (T19 y T20)

- Mostrar el workflow de GitHub Actions.
- Mostrar la ejecución manual exitosa y la pasada `--once`.

Evidencias:
[Workflow](../../../../../.github/workflows/quickpy-reminder.yml),
[Resumen T20](../T20/resumen.md) y
[Log de pasada](../T20/pasada-once.log).

### 8. Criterios de aceptación y regresión (T22 y T24)

- Mostrar la matriz con 29/29 criterios de aceptación y 37/37 casos de prueba.
- Mostrar el backend con 390/390 pruebas, Python con 50/50, build aprobado y
  lint con 0 errores y 7 advertencias documentadas.

Evidencias:
[Matriz T22](../T22/matriz-pruebas.md),
[Resumen T24](../T24/resumen.md),
[Regresión backend](../T24/regresion-backend.txt),
[Build frontend](../T24/frontend-build.txt) y
[Lint frontend](../T24/frontend-lint.txt).

## Cierre

- Recordar las limitaciones: logo y enlaces con `localhost`, capturas de
  Outlook con otro correo de prueba, 7 advertencias de lint, recordatorios con
  cron cada 60 días y entregas registradas de forma simulada.
- Entregar este guion junto con [resumen.md](resumen.md).
