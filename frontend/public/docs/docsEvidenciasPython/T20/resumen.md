# T20 - Integración local

Fecha: 2026-12-10 05:55 (America/Bogota)

## Resultado

- Backend Express disponible en `http://localhost:4000/api`.
- Pasada ejecutada con `python -m app.main --once`.
- Resultado: **14 enviados, 0 fallidos, 0 omitidos, 0 carritos eliminados**.
- El carrito de prueba `785` recibió el recordatorio 1.

## Observaciones

- La prueba se ejecutó fuera de la ventana 08:00-20:00, por lo que se usó
  temporalmente `SEND_START_HOUR=0` y `SEND_END_HOUR=23` en el `.env` local.
  El horario real se validó por separado en T21.
- Los otros 13 envíos corresponden a usuarios de prueba con correo
  `@chocoberry.com`, no a clientes reales.
- El correo del carrito `785` se envió a la cuenta de prueba de Laura.
- Recepción confirmada por el usuario y capturada en T23 (Gmail web y móvil).

## Evidencia

- `pasada-once.log`: salida completa de la pasada.
- Recepción del correo: confirmada por el usuario.
- Capturas del correo: `T23-gmail-web-1.png` y `T23-gmail-web-2.png` en `frontend/public/img/evidenciasPython/`.
- Verificación en BD: el registro quedó en estado `enviado`.
