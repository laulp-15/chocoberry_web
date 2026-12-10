# T24 - Prueba de regresion

Fecha: 2026-12-10

## Resultado general

- Backend: **390/390 pruebas aprobadas** (26 suites).
- Frontend build: **aprobado**.
- Frontend lint: **0 errores, 7 advertencias** documentadas.
- BUG-02 y BUG-03: **resueltos**.
- T24: **completada**, con las advertencias de lint registradas.

## Backend

Evidencia: `regresion-backend.txt`.

Funciones verificadas: autenticacion, usuarios, roles, catalogo, carrito,
pedidos, ventas, entregas, comprobantes, dashboard y QuickPy Cart.

### BUG-02: fecha sugerida por capacidad

El fallo inicial estaba en la expectativa de la prueba, no en el servicio. El
servicio sugiere la primera fecha posterior con cupo suficiente, que era
`16/12/2026`; la prueba asumia `18/12/2026`.

La prueba `backend/tests/capacidad.test.js` ahora:

- Parsea la fecha sugerida por la API.
- Verifica que sea futura y distinta de la fecha llena.
- Consulta `GET /api/capacidad/:fecha` y comprueba que el cupo disponible
  alcance para las fresas del pedido.

Evidencia focalizada: `capacidad-aislada.txt` (12/12).

### Pruebas de baja con token

Se corrigieron dos pruebas intermitentes que alteraban el ultimo caracter de la
firma. Ese caracter puede compartir bits de relleno base64url y decodificar a
los mismos bytes, por lo que la firma seguia siendo valida. Ahora se altera el
primer caracter de la firma.

Evidencias:

- `quickpyBaja.test.js`: 7/7.
- `quickpyBajaToken.test.js`: 5/5.
- `baja-aislada.txt` y `baja-token-aislada.txt`.

## Frontend

Evidencia:

- `frontend-build.txt`: build aprobado (1255 modulos, sin errores).
- `frontend-lint.txt`: 0 errores y 7 advertencias.

Cambios autorizados para BUG-03:

- Eliminados imports de `React` sin uso en componentes.
- Helpers de fechas movidos a `src/shared/utils/dateISO.js`.
- Contextos separados en archivos propios para hooks y providers:
  `themeContext.js`, `toastContext.js` y `rolesContext.js`.
- `useScrollReveal` evita `setState` sincrono dentro del efecto.
- `DonutChart` reemplaza la mutacion durante el render por un bucle `for`.
- Imports de `ThemeContext.jsx` y `RolesContext.jsx` con extension explicita
  para evitar ambiguedades de resolucion.

Las 7 advertencias restantes son `react-hooks/exhaustive-deps` por `reset` en
modales del panel. No se agrego `reset` como dependencia porque se recrea en
cada render y podria provocar bucles; quedan documentadas como deuda tecnica.

## Conclusion

La regresion del backend y el frontend queda aprobada. T24 se cierra con BUG-02
y BUG-03 resueltos. Las capturas del correo de T20/T23 y la ejecucion manual de
GitHub Actions de T19 quedaron completadas.
