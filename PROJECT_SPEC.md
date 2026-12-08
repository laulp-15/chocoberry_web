# PROJECT_SPEC.md — ChocoBerry | QuickPy Cart
> **Etapa SDD:** 2. Especificación  
> **Propósito:** definir qué construir, para quién, con qué requisitos y cómo comprobarlo.

| Campo | Valor |
|---|---|
| Proyecto | ChocoBerry — QuickPy Cart |
| Versión | 1.6 |
| Responsable | Laura Ulloa, Mariana Cardona y Ana María Mesa |
| Fecha | 2026-12-06 |
| Estado | Para revisión final |

## 1. Descripción general
QuickPy Cart es un servicio en Python que se integra con la aplicación web ChocoBerry (Fresas Medellín) para detectar carritos de compra abandonados y enviarles una secuencia de recordatorios por correo electrónico para que retomen su pedido.
Resuelve la pérdida de ventas por carritos que los clientes dejan sin confirmar y reduce el seguimiento manual que hoy hace la emprendedora. Está dirigido a los clientes registrados de ChocoBerry y, como beneficiaria, a la administradora del negocio.
## 2. Objetivos
### Objetivo general
Desarrollar un servicio automatizado en Python que identifique carritos abandonados y envíe recordatorios por correo electrónico a los clientes registrados, sin alterar el funcionamiento actual del carrito, los pedidos ni las ventas de ChocoBerry.
### Objetivos específicos
1. Detectar periódicamente los carritos abandonados según reglas de inactividad configurables.
2. Enviar una secuencia limitada (máximo 3) de recordatorios claros y personalizados por correo a cada cliente elegible, sin duplicados y deteniéndola cuando el cliente actúe.
3. Registrar el resultado de cada recordatorio (enviado, fallido u omitido) para garantizar trazabilidad.
4. Proteger los datos personales de los clientes, enviar recordatorios solo a quienes los autorizan y permitirles dejar de recibirlos.
## 3. Usuarios y necesidades
- **Usuarios:** clientes registrados que usan el carrito (reciben el correo) y la administradora del negocio (beneficiaria).
- **Problema:** los clientes agregan productos al carrito y no confirman el pedido; el negocio no tiene forma automática de recordárselo.
- **Beneficio esperado:** más pedidos confirmados a partir de carritos abandonados y menos seguimiento manual por chat.
## 4. Alcance
### Incluye
- Persistencia del carrito en el backend (tablas y migración nuevas de QuickPy Cart) para poder detectar su abandono.
- Detección periódica de carritos abandonados.
- Envío de una secuencia de hasta 3 recordatorios por correo electrónico al cliente.
- Registro del resultado de cada recordatorio.
- Autorización para recibir recordatorios (casilla en el registro y en «Mis datos» de «Mi cuenta») y opción para que el cliente deje de recibirlos.
- Carga del carrito guardado al iniciar sesión y vaciado del carrito al confirmar el pedido.
- Eliminación de los carritos sin actividad durante más de 14 días (RF-07).
- Endpoints nuevos en el backend (Express) exclusivos de QuickPy Cart y su migración en MySQL.
### No incluye
- Recordatorios por WhatsApp, SMS o notificaciones push.
- Cupones, descuentos o promociones dentro del correo.
- Fotos de los productos en el correo (el correo lleva solo texto).
- Recordatorios a visitantes sin cuenta (el carrito solo se guarda para clientes registrados con sesión iniciada).
- Reportes o gráficas de recordatorios en el dashboard.
- Cambios en pedidos, pagos, ventas, entregas, usuarios (salvo los campos de autorización y baja y la casilla del registro) y autenticación existentes.
## 5. Requisitos funcionales
### RF-01 — Registrar la actividad del carrito
- **Descripción:** cuando un cliente autenticado agrega, modifica, elimina o vacía productos del carrito, el backend guarda el carrito y su fecha de última modificación. Al confirmar el pedido, el carrito queda vacío. Hoy el carrito no se guarda en la base de datos: esta funcionalidad agrega su persistencia mediante una migración nueva, el frontend debe informar al backend cada cambio del carrito y, al iniciar sesión, cargar el carrito guardado: el backend es la fuente de verdad y el cliente ve el mismo carrito en cualquier dispositivo.
- **Entrada:** acción del cliente sobre el carrito.
- **Salida:** carrito actualizado y fecha de última modificación registrada.
### RF-02 — Detectar carritos abandonados
- **Descripción:** de forma periódica, el servicio consulta al backend los carritos elegibles: con al menos un producto activo, de clientes activos con correo válido y autorización vigente para recibir recordatorios, cuya inactividad ya alcanzó el umbral del siguiente recordatorio de la secuencia (1.º a las 2 h, 2.º a las 72 h y 3.º a los 5 días) y que aún no lo han recibido, además de los recordatorios fallidos que aún pueden reintentarse (RF-04).
- **Entrada:** parámetros de la secuencia, del horario y del límite diario (ver RNF-04).
- **Salida:** lista de carritos elegibles, cada uno con su identificador, el número de recordatorio que le corresponde y la fecha de última modificación del carrito.
### RF-03 — Enviar el recordatorio por correo
- **Descripción:** por cada carrito elegible, el servicio Python solicita al backend el envío del recordatorio; el backend lo valida, arma el correo en español y lo envía con su servicio de correo existente (Brevo). El correo incluye el nombre del cliente, los productos (nombre, presentación, cantidad, subtotal), el total estimado, un enlace para volver al carrito y el enlace para dejar de recibir recordatorios. El correo no incluye fotos de los productos. El texto varía según el número de recordatorio y el 3.º indica que es el último aviso. El enlace al carrito lleva al inicio de sesión si el cliente no la tiene iniciada y, al ingresar, lo regresa al carrito.
- **Entrada:** identificador del carrito, número de recordatorio, fecha de última modificación recibida en la consulta y los umbrales usados en ella.
- **Salida:** correo enviado al cliente y resultado devuelto al servicio.
### RF-04 — Registrar el resultado del recordatorio
- **Descripción:** antes de enviar, el backend registra el recordatorio como *pendiente*; después lo actualiza a *enviado* o *fallido*. Si se omite por una regla de negocio, se registra como *omitido* con el motivo. Ante un fallo temporal se reintenta en las siguientes ejecuciones, hasta 3 intentos en total (campo `intentos`); un fallo permanente o el tercer intento fallido dejan el recordatorio como *fallido* definitivo y la secuencia continúa con el siguiente número en su momento. El registro no contiene datos sensibles.
- **Entrada:** resultado del intento de envío.
- **Salida:** registro del recordatorio con número, estado, fecha y motivo (si aplica).
### RF-05 — Validar antes de enviar
- **Descripción:** justo antes de cada envío el backend verifica de nuevo, en el momento del envío, que el carrito siga abandonado (no modificado, no convertido en pedido, sin que ese número de recordatorio ya se haya registrado). Si cambió, el recordatorio se omite.
- **Entrada:** carrito elegible.
- **Salida:** envío confirmado u omisión registrada.
### RF-06 — Gestionar la autorización y la baja de recordatorios
- **Descripción:** el cliente autoriza recibir recordatorios con una casilla (sin marcar por defecto) en el registro; los clientes existentes quedan sin autorización hasta aceptarla desde «Mi cuenta», en el apartado «Mis datos». Cada correo incluye un enlace seguro de baja que abre una vista con un botón de confirmación; el backend guarda la preferencia y la fecha del cambio, y el servicio deja de enviarle correos. Requiere dos campos nuevos en `usuario`, un cambio en el registro, la casilla en «Mis datos» y vistas nuevas en el frontend. El cliente puede volver a autorizar desde la misma casilla; la autorización solo la cambia el propio cliente.
- **Entrada:** aceptación de la casilla, o clic y confirmación en el enlace de baja.
- **Salida:** preferencia y fecha guardadas, y mensaje de confirmación al cliente.
### RF-07 — Eliminar carritos inactivos
- **Descripción:** de forma periódica, el servicio solicita al backend eliminar los carritos (con sus productos) cuya última modificación tenga más de 14 días, hayan recibido recordatorios o no. El plazo es un parámetro del servicio (ver RNF-04). No afecta pedidos ni ventas ya creados. Los registros de recordatorios se conservan según la sección 15 aunque se elimine el carrito.
- **Entrada:** plazo de conservación (14 días por defecto).
- **Salida:** carritos inactivos eliminados y cantidad eliminada registrada en el log (sin datos personales).
## 6. Requisitos no funcionales
- **RNF-01 (Rendimiento):** una ejecución completa con hasta 100 carritos elegibles debe terminar en menos de 5 minutos en el entorno de despliegue, sin superar el límite diario de correos asignado a QuickPy Cart (200 de los 300 diarios del plan gratuito de Brevo, compartidos con los correos del backend).
- **RNF-02 (Seguridad):** los endpoints de QuickPy Cart solo aceptan solicitudes del servicio mediante una clave guardada en variables de entorno; la clave de servicio y la configuración sensible no aparecen en el código ni en los logs (Python no maneja credenciales de correo); los logs no incluyen correos, nombres ni direcciones; las consultas SQL son parametrizadas.
- **RNF-03 (Usabilidad):** el correo es claro, tiene un solo llamado principal a la acción, se ve correctamente en móvil y tiene versión en texto plano.
- **RNF-04 (Mantenibilidad):** código con PEP 8; los secretos (clave de servicio y dirección del backend) se guardan como *Secrets* de GitHub Actions en producción y en `.env` en desarrollo; los parámetros de negocio (umbrales de la secuencia, horario, límite diario de 200 correos y días de conservación de carritos) se definen como *Variables* del repositorio de GitHub Actions, se leen por variables de entorno y tienen un valor por defecto en el código; **no se guardan en la base de datos** y cambiarlos no exige modificar el código; pruebas `pytest` con al menos 70 % de cobertura en las reglas de selección y reintentos, y una prueba por cada regla de negocio y criterio de aceptación.
- **RNF-05 (Compatibilidad):** Python 3.11+; funciona con el backend en Node/Express, MySQL y Brevo, el servicio de correo que ya usa el backend; en producción se ejecuta en modo de ejecución única, disparado cada hora por un workflow programado (`cron`) de GitHub Actions con `concurrency` activado para evitar ejecuciones simultáneas; el `cron` de GitHub puede retrasarse algunos minutos y se desactiva tras 60 días sin actividad en el repositorio, por lo que se debe vigilar; el modo programado (APScheduler) se usa solo en desarrollo.
- **RNF-06 (Confiabilidad):** el fallo al enviar un correo no detiene el procesamiento de los demás; ante fallos de conexión con el backend se reintenta hasta 3 veces con esperas de 5, 15 y 45 segundos (el backend puede tardar en responder si está en reposo); estos reintentos de conexión no cuentan como intentos de envío (RN-10).
## 7. Tecnologías
| Tecnología | Función | Obligatoria |
|---|---|---|
| Python 3.11+, APScheduler, Requests, python-dotenv y pytest | Servicio de recordatorios, programación periódica, comunicación HTTP con el backend, variables de entorno y pruebas | Sí |
| Node.js, Express y MySQL | Endpoints nuevos, validación y envío de correos del backend; almacenamiento (acceso solo mediante el backend) | Sí |
| Brevo (servicio de correo del backend) | Envío de correos, solicitado por Python al backend | Sí |
| GitHub Actions (cron, Variables y Secrets) | Ejecución horaria del servicio en producción (modo de ejecución única) y parámetros de configuración | Sí |
| React | Sincronización del carrito con el backend (RF-01) y vista de baja (RF-06) | Sí |
| Git y GitHub | Control de versiones | Sí |
## 8. Arquitectura propuesta
- **Estilo arquitectónico:** servicio independiente en Python que se comunica por HTTP con el backend existente (cliente-servidor).
- **Motivo:** cumple el requisito de usar Python, aísla la funcionalidad del resto del sistema y respeta la regla de no conectarse directamente a MySQL.
- **Reparto de responsabilidades:** Python decide cuándo (planificador, horario, ritmo de envío, reintentos y logs); el backend decide a quién (elegibilidad y validación en el momento del envío), arma y envía el correo, registra los resultados y lleva el conteo diario.
- **Componentes principales:** planificador (APScheduler) y cliente HTTP en Python; en el backend, los endpoints nuevos de Express, el armado del correo, el envío con el servicio de correo existente (Brevo) y el registro de resultados.
> La arquitectura técnica detallada se desarrolla en `PLAN.md`.
## 9. Estructura inicial de carpetas
```text
chocoberry/
├── CONSTITUTION.md, PROJECT_SPEC.md, PLAN.md, TASKS.md, README.md
├── backend/          # archivos nuevos de QuickPy Cart y la casilla de autorización en el registro
├── database/         # solo la migración de QuickPy Cart
├── frontend/         # solo sincronización del carrito (RF-01), casilla en registro y en «Mis datos», y vistas de baja (RF-06)
├── .github/workflows/ # ejecución horaria de QuickPy Cart con GitHub Actions
└── quickpy_cart/     # app/, tests/, requirements.txt y .env.example
```
## 10. Módulos
### Módulo 1 — Planificador
- **Responsabilidad:** ejecutar la detección de carritos en el intervalo configurado.
- **Funciones:** programar tareas con APScheduler (modo programado: desarrollo o servidor siempre activo) y ejecutar una sola pasada (modo de ejecución única: producción, disparado cada hora por GitHub Actions).
- **Requisitos relacionados:** RF-02, RNF-05.
### Módulo 2 — Cliente del backend
- **Responsabilidad:** comunicarse con los endpoints de QuickPy Cart.
- **Funciones:** consultar carritos elegibles, solicitar el envío de cada recordatorio, solicitar la limpieza de carritos inactivos, recibir el resultado y reintentar ante fallos de conexión.
- **Requisitos relacionados:** RF-02, RF-03, RF-07, RNF-06.
### Módulo 3 — Correo (en el backend)
- **Responsabilidad:** construir y enviar el recordatorio con el servicio de correo existente.
- **Funciones:** validar en el momento del envío, armar el contenido (HTML y texto plano), enviar con Brevo, controlar el límite diario y registrar el resultado.
- **Requisitos relacionados:** RF-03, RF-04, RF-05, RNF-03.
### Módulo 4 — Backend de QuickPy Cart (Express)
- **Responsabilidad:** exponer los datos y la persistencia que necesita el servicio.
- **Funciones:** guardar el carrito, listar carritos elegibles, registrar recordatorios, gestionar la baja, eliminar carritos inactivos.
- **Requisitos relacionados:** RF-01, RF-02, RF-04, RF-06, RF-07, RNF-02.
## 11. Entidades y datos principales
| Entidad o dato | Atributo | Tipo | Propósito |
|---|---|---|---|
| carrito (nueva) | id, id_usuario (único), fecha_ultima_modificacion | int, int, datetime | Un carrito por cliente y su última actividad; se elimina si se elimina el usuario o por inactividad de más de 14 días (RF-07) |
| productoCarrito (nueva) | id, id_carrito, id_producto, id_presentacion, cantidad_productos, letras_fresas, mensaje_tarjeta, id_color_glaseado | int, varchar | Productos del carrito con la misma personalización que `productoPedido`; no guarda precios (se calculan con la presentación vigente); sus relaciones no deben impedir que la administradora elimine o desactive productos, presentaciones o colores |
| recordatorioCarrito (nueva) | id, id_carrito, id_usuario, correo_destinatario, numero_recordatorio, intentos, fecha_modificacion_carrito, estado, motivo, fecha_envio | int, varchar, datetime | Trazabilidad, secuencia y control de duplicados (único por carrito, número y fecha de modificación); se conserva al menos 14 días aunque se elimine el carrito (RF-07) y guarda cliente y dirección para recordar el rechazo permanente (RN-13) |
| usuario (existente) | nombres, correo, estado, id_rol, acepta_recordatorios (nuevo, falso por defecto), fecha_cambio_recordatorios (nuevo) | varchar, boolean, datetime | Destinatario (rol Cliente), autorización y baja |
| producto (existente) | nombre, estado, id_categoria | varchar, boolean, int | Excluir productos inactivos del correo |
| categoria (existente) | nombre, estado | varchar, boolean | Excluir del correo los productos de categorías inactivas |
| presentacion (existente) | cantidad_fresas, precio, estado | int, decimal, boolean | Base del total estimado: precio × cantidad_productos; excluye presentaciones inactivas (las personalizaciones no tienen costo) |
| pedido (existente) | fecha, id_usuario | datetime, int | Detectar pedidos posteriores a la última modificación del carrito (RN-06) |
## 12. Gestión de estado
- **Estados que cambian:** el recordatorio pasa de *pendiente* a *enviado*, *fallido* (reintentable hasta 3 intentos en total) u *omitido*; el carrito avanza en la secuencia (0 a 3 recordatorios enviados) y vuelve a 0 si el cliente lo modifica.
- **Cómo se administrarán:** se guardan en MySQL mediante el backend; el servicio no guarda estado local, por lo que puede reiniciarse sin perder información.
- **Si no aplica:** no aplica gestión de estado en la interfaz salvo la confirmación de baja.
## 13. Interfaz de usuario
- **Tipo:** correo electrónico y una vista web mínima de confirmación de baja.
- **Pantalla o vista 1 (correo):** asunto, saludo con el nombre, lista de productos con cantidad y subtotal, total estimado, botón "Volver a mi carrito" y enlace para dejar de recibir recordatorios.
- **Pantalla o vista 2 (baja):** botón de confirmación y luego un mensaje que confirma que el cliente ya no recibirá recordatorios; si el enlace no es válido, muestra un aviso.
- **Elemento en el registro y en «Mis datos» de «Mi cuenta»:** casilla, sin marcar por defecto, "Acepto recibir recordatorios de mi carrito por correo".
- **Accesibilidad básica:** buen contraste, sin fotos de productos en el correo, tamaño de letra legible y versión en texto plano.
## 14. Navegación y flujo
1. El planificador se activa en el intervalo configurado.
2. El servicio consulta al backend los carritos elegibles.
3. Para cada carrito, solicita al backend el envío del recordatorio; el backend valida de nuevo y lo registra como *pendiente*.
4. El backend arma el correo, lo envía con Brevo, registra el resultado (*enviado* o *fallido*) y lo devuelve al servicio.
5. El cliente abre el correo, entra a su carrito (inicia sesión primero si no la tiene iniciada) y, si lo desea, continúa con el flujo normal de pedido.
6. Si el cliente no actúa, el ciclo se repite hasta completar 3 recordatorios; si confirma el pedido, vacía el carrito o se da de baja, la secuencia se detiene, y si modifica el carrito se reinicia.
7. Además, el servicio solicita al backend eliminar los carritos sin modificaciones en más de 14 días (RF-07).
## 15. Persistencia de datos
- **Datos que deben guardarse:** carrito y sus productos, registro de recordatorios y autorización o baja del cliente.
- **Ubicación:** base de datos MySQL, accedida únicamente por el backend.
- **Duración:** el registro de recordatorios se conserva mínimo 14 días, y los rechazos permanentes (RN-13) no se depuran; un carrito sin modificaciones durante más de 14 días se elimina (RF-07).
- **Protección:** sin datos personales en logs, acceso protegido por clave de servicio y consultas parametrizadas.
## 16. Reglas de negocio
- **RN-01:** solo se envían recordatorios a clientes (rol cliente) activos, con correo válido y que hayan autorizado recibirlos (sin baja).
- **RN-02:** un carrito está abandonado si tiene al menos un producto activo y no se modifica durante 2 horas (valor configurable).
- **RN-03:** cada carrito abandonado recibe como máximo 3 recordatorios: el 1.º a las 2 h, el 2.º a las 72 h y el 3.º a los 5 días desde su última modificación (valores configurables).
- **RN-04:** la secuencia se detiene si el cliente confirma el pedido, vacía el carrito o se da de baja, y se reinicia desde el 1.º recordatorio si modifica el carrito.
- **RN-05:** los productos, presentaciones o categorías inactivos no se incluyen en el correo ni en el total (un producto de una categoría inactiva se trata como inactivo, igual que en el catálogo); si el carrito queda sin productos activos, no se envía.
- **RN-06:** no se envía recordatorio si el cliente creó un pedido después de la última modificación del carrito, aunque el carrito no se haya vaciado por un fallo.
- **RN-07:** los correos solo se envían entre las 8:00 a. m. y las 8:00 p. m. (hora de Bogotá); si un recordatorio corresponde fuera de ese horario, queda en espera y se envía en la primera ejecución dentro del horario, tras validarlo de nuevo (RF-05). Los siguientes recordatorios siguen contando desde la última modificación del carrito. Las fechas se guardan en UTC y solo se convierten a hora de Bogotá para evaluar el horario.
- **RN-08:** el total del correo es estimado y no incluye domicilio; el correo no garantiza disponibilidad ni fecha de entrega, que se validan al confirmar el pedido.
- **RN-09:** un cliente no recibe más de un recordatorio en un periodo de 24 horas, aunque su secuencia se haya reiniciado.
- **RN-10:** un recordatorio con error temporal se reintenta hasta 3 intentos en total; un fallo permanente (por ejemplo, correo rechazado) no se reintenta; alcanzar el límite diario de correos no cuenta como intento fallido.
- **RN-11:** en cada ejecución se envía como máximo un recordatorio por carrito: el del umbral más alto que ya cumple. Los números anteriores que no se habían enviado (por una autorización tardía, una caída del servicio o un reintento pendiente) se registran como *omitidos* con el motivo «umbral superado» y no se envían después.
- **RN-12:** la autorización para recibir recordatorios solo la cambia el propio cliente; los administradores no pueden modificarla.
- **RN-13:** si el proveedor de correo rechaza una dirección de forma permanente, no se vuelven a enviar recordatorios a esa dirección. El rechazo se recuerda por cliente y dirección aunque se elimine el carrito; si el cliente cambia su correo, la dirección nueva no queda bloqueada.
- **RN-14:** un carrito sin modificaciones durante más de 14 días se elimina junto con sus productos; la limpieza no cuenta dentro del límite diario de correos ni afecta pedidos ni ventas.
## 17. Restricciones negativas
El sistema **NO** debe:
- Conectarse directamente a MySQL desde Python.
- Crear, modificar o cancelar pedidos, ni vaciar o alterar carritos por su cuenta, salvo eliminar los carritos inactivos por más de 14 días (RF-07).
- Incluir en el correo datos de pago, contraseñas, teléfono o dirección completa del cliente.
- Enviar más de 3 recordatorios por ciclo de abandono, repetir un mismo número de recordatorio ni escribir a clientes sin autorización, dados de baja, inactivos o sin correo válido.
- Registrar datos personales en logs ni guardar credenciales en el código.
- Modificar funcionalidades existentes de usuarios, autenticación, productos, pedidos, ventas y entregas, salvo los cambios mínimos del alcance (sección 4): campos y casilla de autorización, persistencia del carrito, vaciado del carrito al confirmar el pedido y eliminación de carritos inactivos.
- Permitir que alguien distinto del propio cliente cambie su autorización de recordatorios.
## 18. Manejo de errores
| Situación | Comportamiento esperado |
|---|---|
| El backend no responde o tarda en iniciar | Reintentar hasta 3 veces con espera creciente; si persiste, registrar el error y esperar la siguiente ejecución. |
| Falla temporal del envío de correo (Brevo no responde, tiempo de espera) | Marcar como *fallido*, sumar un intento, registrar el error sin datos personales y continuar con los demás; se reintenta en la siguiente ejecución hasta 3 intentos en total. |
| Fallo permanente del envío (correo rechazado) | Marcar como *fallido* definitivo sin reintentos, no volver a escribir a esa dirección (RN-13) y continuar; la secuencia sigue con el siguiente número. |
| Un recordatorio queda *pendiente* más de 30 minutos | Tratarlo como un intento fallido (la ejecución se interrumpió) para que no quede bloqueado. |
| Correo del cliente inválido o vacío | Omitir el recordatorio y registrar el motivo. |
| Respuesta del backend con formato inesperado | Descartar ese carrito, registrar el error y continuar. |
| Falta una variable de entorno obligatoria | El servicio no inicia y muestra un mensaje claro del dato faltante. |
| Se alcanza el límite diario de correos | Detener los envíos del día y retomarlos al día siguiente; no cuenta como intento fallido. |
| Dos ejecuciones simultáneas con el mismo carrito | El backend evita duplicados con la restricción de unicidad del registro; la segunda ejecución omite el recordatorio ya registrado. |
| Falla el registro del resultado tras enviar | Registrar una alerta en el log; no reenviar, porque el recordatorio *pendiente* ya evita duplicados. |
| Se cumplen varios umbrales a la vez (autorización tardía o servicio caído varios días) | Enviar solo el recordatorio del umbral más alto y registrar los anteriores como *omitidos* (RN-11). |
| El workflow programado deja de ejecutarse (GitHub lo desactiva tras 60 días sin actividad) | Revisar la pestaña Actions y reactivarlo; los recordatorios pendientes se envían en la siguiente ejecución, sujetos a RN-11. |
| Falla la limpieza de carritos inactivos | Registrar el error sin datos personales y reintentar en la siguiente ejecución; no afecta los envíos. |
| El cliente abre un enlace de baja inválido | Mostrar un mensaje de enlace no válido sin revelar datos del usuario. |
## 19. Criterios de aceptación
- **CA-01:** dado un carrito con productos activos sin modificaciones durante 2 horas, cuando se ejecuta el servicio, entonces el cliente recibe el 1.º recordatorio (un solo correo).
- **CA-02:** dado un carrito modificado hace menos de 2 horas, cuando se ejecuta el servicio, entonces no se envía correo.
- **CA-03:** dado un carrito que ya recibió el 1.º recordatorio, cuando se ejecuta el servicio antes de las 72 h, entonces no se envía otro correo; y cuando se cumplen las 72 h sin cambios, entonces recibe el 2.º.
- **CA-04:** dado un cliente que confirmó su pedido (carrito vacío), cuando se ejecuta el servicio, entonces no recibe recordatorio.
- **CA-05:** dado un carrito con productos activos e inactivos, cuando se envía el correo, entonces solo aparecen los productos activos (de categorías y presentaciones activas) y el total corresponde a ellos.
- **CA-06:** dado un cliente que usó el enlace de baja, cuando se ejecuta el servicio, entonces no recibe más recordatorios.
- **CA-07:** dado un fallo del envío de correo (Brevo), cuando se intenta enviar, entonces el recordatorio queda como *fallido*, el servicio sigue con los demás carritos y no se pierde la ejecución.
- **CA-08:** cada recordatorio enviado, fallido u omitido tiene un registro con número, estado, intentos y fecha.
- **CA-09:** dado un llamado a los endpoints de QuickPy Cart sin la clave de servicio, cuando se recibe la solicitud, entonces el backend responde "no autorizado" y no devuelve datos.
- **CA-10:** el correo contiene nombre, productos, cantidades, total estimado, enlace al carrito y enlace de baja, sin fotos de productos, y se visualiza correctamente en Gmail (web y móvil) y en un segundo cliente de correo.
- **CA-11:** dado un carrito que ya recibió los 3 recordatorios, cuando se ejecuta el servicio, entonces no recibe ninguno más.
- **CA-12:** dado un carrito con recordatorios enviados, cuando el cliente lo modifica, entonces la secuencia se reinicia y el siguiente correo es el 1.º a las 2 h; y si confirma el pedido, la secuencia se detiene.
- **CA-13:** dado un cliente que no autorizó recibir recordatorios o que se dio de baja, cuando se ejecuta el servicio, entonces no recibe ningún correo.
- **CA-14:** dado un fallo temporal de envío, cuando se ejecutan las siguientes pasadas, entonces el recordatorio se reintenta hasta 3 intentos en total y, si alguno tiene éxito, no se envían duplicados.
- **CA-15:** dado un recordatorio que corresponde fuera del horario permitido, cuando llega la primera ejecución dentro del horario, entonces se envía en ese momento.
- **CA-16:** dado un cliente sin sesión iniciada que abre el enlace al carrito, cuando inicia sesión, entonces llega a su carrito.
- **CA-17:** dado un cliente que agrega, modifica o elimina productos del carrito, cuando inicia sesión desde otro dispositivo, entonces ve el mismo carrito y el backend tiene la fecha de su última modificación.
- **CA-18:** dado un carrito con productos y un pedido creado después de su última modificación, cuando se ejecuta el servicio, entonces no se envía recordatorio.
- **CA-19:** dado que ya se enviaron 200 correos de QuickPy Cart en el día, cuando se ejecuta el servicio, entonces no se envían más hasta el día siguiente y los recordatorios pendientes conservan su lugar.
- **CA-20:** dadas dos ejecuciones simultáneas con el mismo carrito elegible, entonces el cliente recibe un solo correo.
- **CA-21:** dado un enlace de baja alterado o de otro cliente, cuando se abre, entonces no cambia ninguna preferencia y se muestra el aviso de enlace no válido.
- **CA-22:** el correo muestra el total estimado sin domicilio y aclara que la disponibilidad y la fecha de entrega se confirman al hacer el pedido.
- **CA-23:** los logs de una ejecución no contienen correos, nombres ni direcciones de clientes.
- **CA-24:** dado un correo rechazado de forma permanente, cuando se ejecuta el servicio de nuevo (aunque el carrito se haya eliminado), entonces no se vuelve a enviar a esa dirección.
- **CA-25:** dado un administrador, cuando intenta cambiar la autorización de recordatorios de un cliente, entonces el sistema no lo permite.
- **CA-26:** dado un carrito sin modificaciones hace más de 14 días, cuando se ejecuta la limpieza, entonces se elimina con sus productos; y uno modificado hace 13 días se conserva.
- **CA-27:** dado un carrito que ya cumple los umbrales del 1.º y del 2.º recordatorio, cuando se ejecuta el servicio, entonces el cliente recibe un solo correo (el 2.º) y el 1.º queda *omitido* con el motivo «umbral superado».
- **CA-28:** dado un cliente que marca o desmarca la casilla en «Mi cuenta» > «Mis datos», cuando guarda, entonces la preferencia y su fecha quedan registradas y se respetan en la siguiente ejecución.
- **CA-29:** dada una modificación de los parámetros (umbrales, horario, límite o plazo de conservación) en las Variables de GitHub Actions, cuando se ejecuta el servicio, entonces aplica los nuevos valores sin cambiar el código.
## 20. Casos de prueba
| ID | Requisito | Escenario | Resultado esperado |
|---|---|---|---|
| CP-01 | RF-02 | Carrito con 2 productos activos, 3 h sin cambios | Aparece en la lista de elegibles |
| CP-02 | RF-02 | Carrito modificado hace 1 h | No aparece en la lista |
| CP-03 | RF-03 | Carrito elegible con Brevo disponible | Se envía un correo con el contenido de CA-10 |
| CP-04 | RF-04 | Envío exitoso | Registro en estado *enviado* con fecha |
| CP-05 | RF-04 | Brevo no disponible | Registro en estado *fallido*; los demás carritos se procesan |
| CP-06 | RF-05 | El cliente modifica el carrito entre la consulta y el envío | Recordatorio omitido y registrado |
| CP-07 | RN-03 | Se ejecuta el servicio dos veces seguidas | Solo un correo por número de recordatorio |
| CP-08 | RN-03 | Carrito con el 1.º recordatorio enviado y 72 h sin cambios | Se envía el 2.º recordatorio |
| CP-09 | RN-05 | Carrito con un solo producto inactivo, o de una categoría inactiva | No se envía correo |
| CP-10 | RN-07 | Carrito elegible a las 11:00 p. m. | Se envía en la primera ejecución a partir de las 8:00 a. m. |
| CP-11 | RF-06 | Cliente abre el enlace de baja | Preferencia guardada y confirmación visible |
| CP-12 | RNF-02 | Solicitud sin clave de servicio | Respuesta "no autorizado" |
| CP-13 | RNF-06 | Backend sin respuesta | 3 reintentos y error registrado sin detener el servicio |
| CP-14 | RN-03 | Carrito con 3 recordatorios enviados y 10 días sin cambios | No se envía otro correo |
| CP-15 | RN-04 | Cliente modifica el carrito después del 2.º recordatorio | La secuencia se reinicia; el siguiente es el 1.º a las 2 h |
| CP-16 | RN-09 | Ciclo reiniciado y el cliente ya recibió un recordatorio hoy | No recibe otro en las siguientes 24 h |
| CP-17 | RF-06 | Cliente sin autorización con carrito abandonado | No recibe correo |
| CP-18 | RF-06 | Registro con la casilla marcada y sin marcar | Se guarda `acepta_recordatorios` verdadero o falso, con fecha |
| CP-19 | RN-10 | Falla el envío dos veces y funciona al tercer intento | Se envía un solo correo; queda *enviado* con 3 intentos |
| CP-20 | RN-10 | Tres intentos fallidos | Queda *fallido* definitivo y no se reintenta más |
| CP-21 | RF-03 | Cliente sin sesión abre el enlace al carrito | Va al login y, al ingresar, vuelve al carrito |
| CP-22 | RF-01 | Cliente agrega, modifica y elimina productos y luego inicia sesión en otro dispositivo | El backend refleja los cambios y la fecha; el otro dispositivo muestra el mismo carrito |
| CP-23 | RN-06 | Carrito con productos y pedido creado después de su última modificación | No se envía recordatorio |
| CP-24 | RN-02 | Un carrito modificado hace 1 h 59 min y otro hace 2 h 01 min | Solo el segundo es elegible |
| CP-25 | RN-03 | Carrito con el 1.º enviado, a las 71 h 59 min y a las 72 h 01 min | El 2.º solo se envía después de las 72 h |
| CP-26 | RNF-01 | Ya se enviaron 200 correos de QuickPy Cart en el día | No se envían más hasta el día siguiente; los pendientes conservan su lugar |
| CP-27 | RN-10 | Dos ejecuciones simultáneas con el mismo carrito elegible | Se envía un solo correo |
| CP-28 | RF-06 | Enlace de baja alterado o de otro cliente | No cambia ninguna preferencia; aviso de enlace no válido |
| CP-29 | RN-08 | Revisión del contenido del correo | Total estimado sin domicilio y aviso de que disponibilidad y fecha se confirman al pedir |
| CP-30 | RNF-02 | Revisión de los logs de una ejecución | No contienen correos, nombres ni direcciones |
| CP-31 | RN-12 | Un administrador intenta cambiar la autorización de un cliente | No se permite |
| CP-32 | RN-13 | Correo rechazado de forma permanente, aunque el carrito se haya eliminado | No se vuelve a enviar a esa dirección |
| CP-33 | RF-07 | Un carrito modificado hace 13 días y otro hace 15 días | Solo el segundo se elimina, con sus productos |
| CP-34 | RN-11 | Cliente que acepta los recordatorios con un carrito de 80 h sin cambios | Recibe solo el 2.º recordatorio; el 1.º queda *omitido* («umbral superado») |
| CP-35 | RN-11 | Servicio caído 4 días con carritos que cumplen varios umbrales | Un solo correo por carrito (el del umbral más alto) al volver |
| CP-36 | RF-06 | Cliente marca y luego desmarca la casilla en «Mis datos» | Se guarda cada cambio con fecha y se respeta en la siguiente ejecución |
| CP-37 | RNF-04 | Se cambia un umbral en las Variables de GitHub Actions | El servicio aplica el nuevo valor sin cambios de código |
## 21. Instrucciones para la IA
1. Leer `CONSTITUTION.md` y este documento.
2. Respetar el alcance y las tecnologías autorizadas.
3. No inventar funcionalidades ni dependencias.
4. Preguntar ante contradicciones.
5. Desarrollar tareas de `TASKS.md` una por una.
6. Explicar cambios y relacionarlos con requisitos.
7. Reportar pruebas ejecutadas y pendientes por separado.
8. Aplicar también las reglas de la sección 7 de `CONSTITUTION.md`.
## 22. Orden recomendado de implementación
1. Preparación: carpeta `quickpy_cart/`, entorno virtual, `.env.example` y migración de base de datos.
2. Endpoints nuevos en el backend (guardar y cargar el carrito, carritos elegibles, envío del recordatorio, baja, limpieza de carritos inactivos).
3. Servicio Python: cliente del backend y reglas de selección, con pruebas.
4. Correo en el backend: plantilla y envío con el servicio de correo existente (Brevo).
5. Planificador, workflow de GitHub Actions con sus Variables y Secrets, integración y vista de baja.
6. Pruebas completas y documentación (README y manual técnico).
## 23. Resultado esperado
Un servicio Python que, cada cierto tiempo, revisa los carritos de ChocoBerry y envía una secuencia de hasta 3 recordatorios por correo a los clientes que dejaron productos sin confirmar, registra el resultado de cada envío, respeta la baja del cliente y no altera el funcionamiento de pedidos, ventas ni entregas.
## 24. Definición de terminado
- [ ] Requisitos obligatorios implementados.
- [ ] Restricciones respetadas.
- [ ] Criterios de aceptación verificados.
- [ ] Casos de prueba documentados.
- [ ] Errores y limitaciones conocidos registrados.
- [ ] Código y documentación disponibles.
## 25. Registro de cambios
| Versión | Fecha | Modificación | Responsable |
|---|---|---|---|
| 1.0–1.3 | 2026-11-29 y 2026-11-30 | Especificación inicial; secuencia de recordatorios; persistencia del carrito; autorización y baja; reintentos; el backend envía los correos; reglas RN-11 a RN-13 | Laura Ulloa, Mariana Cardona y Ana María Mesa |
| 1.4 | 2026-12-01 | Parámetros en variables de GitHub Actions (sin tabla `configuracion`), ejecución con GitHub Actions, en RN-11 se omiten los recordatorios anteriores, conservación de carritos por 14 días (RF-07, RN-14), casilla en «Mis datos», categorías inactivas ocultas y correo sin fotos | Laura Ulloa, Mariana Cardona y Ana María Mesa |
| 1.5 | 2026-12-01 | Se condensa el formato (líneas unidas y sin espacios redundantes) para no superar las 300 líneas; el contenido no cambia | Laura Ulloa, Mariana Cardona y Ana María Mesa |
| 1.6 | 2026-12-06 | `recordatorioCarrito` guarda `id_usuario` y `correo_destinatario` (migración 017) para conservar el rechazo permanente (RN-13); la consulta de elegibles devuelve la fecha de modificación y el envío la recibe junto con los umbrales; CP-32 y CA-24 cubren el carrito eliminado | Laura Ulloa, Mariana Cardona y Ana María Mesa |