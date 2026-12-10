# T23 - Revision del correo, logs y cobertura

Fecha: 2026-12-10

## Resultado

- Cobertura Python: **84 %** (50 pruebas aprobadas).
- Log revisado: **sin datos personales**.
- Correo verificado en Gmail web, Gmail movil y Outlook web.

Los tres chequeos de T23 quedan aprobados.

## Cobertura

Archivo: `cobertura.txt`.

| Modulo | Cobertura |
|---|---:|
| `app/config.py` | 100 % |
| `app/schedule_rules.py` | 100 % |
| `app/log_setup.py` | 97 % |
| `app/backend_client.py` | 91 % |
| `app/main.py` | 74 % |
| `app/reminder_runner.py` | 72 % |
| **Total** | **84 %** |

Supera el minimo requerido de 70 %.

## Logs

Archivo: `log-revisado.txt`.

El log solo contiene IDs internos de carrito, numero de recordatorio y estado.
No contiene correos, nombres, direcciones ni telefonos.

## Correo en clientes

Capturas en `frontend/public/img/evidenciasPython/`.

| Cliente | Captura | Verificacion |
|---|---|---|
| Gmail web | `T23-gmail-web-1.png` | Remitente, asunto, saludo a Laura Paredes y primer producto (Caja Aniversario, 12 fresas, cantidad 1, subtotal $55.000). |
| Gmail web | `T23-gmail-web-2.png` | Segundo producto (Detalle Poder), total estimado $110.000 sin domicilio, aviso de disponibilidad y fecha, boton, enlace al carrito y enlace de baja. |
| Gmail movil | `T23-gmail-movil-1.jpeg` | Encabezado, saludo y productos del mismo correo. |
| Gmail movil | `T23-gmail-movil-2.jpeg` | Total, aviso, boton, enlace y pie del mismo correo. |
| Outlook web | `T23-outlook-web-3.png` | Segundo cliente: asunto, saludo a Laura Ulloa y productos (Caja Fiesta, cantidad 2, subtotal $90.000). |
| Outlook web | `T23-outlook-web-4.png` | Caja Romance, total estimado $125.000, aviso, boton, enlace y enlace de baja. |

Contenido de CA-10 y CP-29: nombre, productos, cantidades, subtotal, total
estimado sin domicilio, aviso de disponibilidad y fecha, enlace al carrito y
enlace de baja; sin fotos de productos.

## Observaciones

- El logo del correo (`/img/Logo/chocoberry_blanco.png`) se construye con
  `FRONTEND_URL=http://localhost:5173`, por lo que Gmail y Outlook no pueden
  cargarlo desde la prueba local y muestran el icono de imagen rota. En un
  despliegue con `FRONTEND_URL` accesible desde Internet, la imagen cargaria;
  se acepta y se documenta como limitacion del entorno local.
- El enlace al carrito (`http://localhost:5173/carrito/recordatorio`) tambien
  apunta a localhost por la misma razon.
- Las capturas de Outlook corresponden a otro correo de prueba (Laura Ulloa),
  no al mismo mensaje de Gmail; validan la visualizacion en un segundo cliente.
- Las capturas moviles estan en formato `.jpeg`.
