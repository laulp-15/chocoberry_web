# T26 - Entrega final

Fecha: 2026-12-10

## Resultado

- T26 cerrada con la definición de terminado de `PROJECT_SPEC.md` §24 completa.
- Evidencia final reutilizada de T22, T23 y T24; no se repitieron las suites.
- Entrega sin tag, por decisión del equipo.
- Rama `feature/final-documentation` con T25 y T26 lista para el PR a `develop`
  y, después, el PR de `develop` a `main`.
- Pendiente únicamente la integración remota; no quedan cambios funcionales.

## Verificación final

| Área | Resultado | Evidencia |
|---|---|---|
| Backend | 390/390 pruebas, 26 suites | `../T24/regresion-backend.txt` |
| Python | 50/50 pruebas y 84 % de cobertura | `../T23/resumen.md` |
| Frontend build | aprobado | `../T24/frontend-build.txt` |
| Frontend lint | 0 errores y 7 advertencias | `../T24/frontend-lint.txt` |
| Criterios de aceptación | 29/29 aprobados | `../T22/matriz-pruebas.md` |
| Casos de prueba | 37/37 aprobados | `../T22/matriz-pruebas.md` |
| Automatización | ejecución manual exitosa | `../T20/resumen.md` |
| Correo | Gmail web, Gmail móvil y Outlook web | `../T23/resumen.md` |
| Repositorio | sin `.env`, secretos ni `desktop.ini` rastreados | revisión local |

## Criterios de cierre

- `TASKS.md` §12: 6/6 ítems completados.
- `PROJECT_SPEC.md` §24: 6/6 ítems completados.
- `PLAN.md` §15: 9/9 criterios completados.
- Restricciones respetadas: Python sin acceso directo a MySQL, sin archivos
  ajenos modificados y secretos solo en `.env`.
- Errores pendientes: 0.

## Limitaciones conocidas

- El logo del correo y el enlace al carrito se construyen con
  `FRONTEND_URL=http://localhost:5173`; en local Gmail y Outlook muestran el
  logo roto y el enlace no es accesible desde Internet.
- Las capturas de Outlook corresponden a otro correo de prueba; validan la
  visualización en un segundo cliente.
- Quedan 7 advertencias de `react-hooks/exhaustive-deps` documentadas en T24.
- El cron de recordatorios se ejecuta cada 60 días.
- Las entregas se registran de forma simulada.

## Entrega

- Guion de demostración: [demo.md](demo.md).
- Integración: PR de `feature/final-documentation` a `develop` y, después, PR
  de `develop` a `main`.
- No se crea tag `v1.0.0`.
- Las suites no se repitieron en T26; se reutilizó la evidencia aprobada de
  T22, T23 y T24.
