# CONSTITUTION.md — ChocoBerry | QuickPy Cart
**Proyecto:** ChocoBerry  
**Funcionalidad:** QuickPy Cart  
**Versión:** 1.2  
**Responsables:** Laura Ulloa, Mariana Cardona y Ana María Mesa  
**Fecha:** 02/12/2026

## 1. Propósito
Este documento establece los principios, tecnologías, convenciones y restricciones que deben respetarse durante el desarrollo de QuickPy Cart.

Las reglas aplican tanto al equipo de desarrollo como a las herramientas de inteligencia artificial utilizadas.

## 2. Tecnologías obligatorias
| Tecnología | Uso dentro del proyecto |
|---|---|
| Python 3.11+ | Desarrollo del servicio de automatización de recordatorios. |
| APScheduler | Programación de tareas periódicas. |
| Requests | Comunicación entre Python y el backend mediante HTTP. |
| python-dotenv | Gestión de variables de entorno. |
| pytest | Pruebas del servicio en Python. |
| Node.js | Backend principal. |
| Express | Gestión de endpoints y operaciones del backend. |
| React | Interfaz del carrito de compras existente. |
| MySQL | Almacenamiento de la información del sistema. |
| SMTP | Envío de correos electrónicos. |
| Git y GitHub | Control de versiones y trabajo colaborativo. |
| GitHub Actions y Brevo | GitHub Actions ejecuta el servicio cada hora en producción (APScheduler solo en desarrollo); el backend envía los correos con Brevo y Python solo los solicita, por lo que sustituye al uso de SMTP. |

**Regla de integración:** el servicio Python NO se conecta directamente a MySQL; usa únicamente los endpoints de Express.

## 3. Principios de desarrollo
- **Organización:** respetar la estructura existente de ChocoBerry.
- **Distribución de responsabilidades:** asignar tareas específicas a cada integrante, evitando duplicidades.
- **Trabajo colaborativo:** mantener comunicación y coordinar la integración de avances.
- **Manejo de errores:** implementar validaciones y gestionar excepciones.
- **Documentación:** utilizar nombres descriptivos y documentar las funciones necesarias.
- **Pruebas y validación:** comprobar el funcionamiento con pytest antes de integrar cambios en `develop`.
- **Compatibilidad:** conservar el funcionamiento de las funcionalidades existentes.
- **Confiabilidad:** un mismo recordatorio no debe enviarse más de una vez; los fallos deben registrarse sin detener el servicio.

## 4. Convenciones de programación
### Nombres de archivos
- Python: `snake_case.py`.
- JavaScript: respetar las convenciones existentes.
- Componentes React: `PascalCase.jsx`.

### Nombres de variables y funciones
- Python: `snake_case`.
- Clases Python: `PascalCase`.
- JavaScript: mantener las convenciones existentes.

### Organización del código
- Separar los archivos según sus responsabilidades.
- Reutilizar componentes y servicios existentes.
- Evitar duplicar lógica y modificar archivos ajenos a QuickPy Cart.
- El servicio Python vive en su propia carpeta (`quickpy_cart/`), con entorno virtual y `requirements.txt` con versiones fijas.
- Python: seguir PEP 8 y usar la zona horaria `America/Bogota` en la programación de tareas.

### Comentarios y documentación
- Utilizar nombres descriptivos.
- Documentar funciones y procesos cuya lógica no sea evidente.
- Evitar comentarios innecesarios o redundantes.

## 5. Restricciones no negociables
El proyecto NO debe:
- Modificar, eliminar ni reorganizar módulos ajenos a QuickPy Cart.
- Alterar funcionalidades existentes de usuarios, autenticación, productos, pedidos, ventas y entregas.
- Modificar archivos compartidos sin necesidad justificada y autorización del equipo.
- Cambiar la arquitectura, tecnologías o convenciones establecidas.
- Duplicar funcionalidades o servicios existentes.
- Incorporar funcionalidades adicionales sin aprobación.
- Modificar la base de datos fuera de las migraciones necesarias para QuickPy Cart.
- Crear, modificar o eliminar archivos ajenos a la tarea asignada sin autorización previa.

**Alcance permitido sin autorización adicional** (únicamente archivos nuevos propios de QuickPy Cart):
- La carpeta `quickpy_cart/` con el servicio Python.
- Rutas, controladores y servicios nuevos en `backend/` necesarios para los endpoints de QuickPy Cart.
- Migraciones nuevas en `database/` exclusivas de QuickPy Cart.
- Cambios en el carrito de React solo si la especificación (`PROJECT_SPEC.md`) lo requiere.
- Cambios mínimos en `usuario` (dos campos para la autorización de recordatorios), en el registro, en «Mis datos» y en el vaciado del carrito al confirmar el pedido, solo los que exija `PROJECT_SPEC.md`.

## 6. Reglas de seguridad y privacidad
- Proteger los datos personales de los clientes y no incluirlos en los logs.
- No almacenar contraseñas, tokens ni credenciales en el código fuente.
- Utilizar variables de entorno para configuraciones sensibles.
- Incluir un archivo `.env.example` sin valores reales y mantener `.env` fuera del repositorio mediante `.gitignore`.
- Validar los datos recibidos y utilizar consultas SQL parametrizadas.
- Gestionar adecuadamente los errores de conexión y envío de correos.

## 7. Reglas para trabajar con IA
La IA debe:
1. Leer `CONSTITUTION.md`, `PROJECT_SPEC.md`, `PLAN.md` y `TASKS.md` antes de implementar.
2. Respetar las tecnologías definidas.
3. Seguir la arquitectura aprobada.
4. No inventar funcionalidades.
5. Implementar tareas de manera controlada.
6. Explicar los cambios realizados.
7. Informar dudas o contradicciones.
8. No declarar pruebas exitosas sin evidencia.

## 8. Control de versiones
**Herramientas:** Git y GitHub.  
**Metodología:** GitFlow.

**Reglas:**
- Cada integrante debe trabajar en su propia rama `feature/`, creada desde `develop`.
- Utilizar nombres descriptivos en inglés para las ramas.
- Integrar los cambios mediante Pull Requests hacia `develop`.
- No realizar cambios directamente sobre `main` y `develop`.
- Utilizar mensajes de commit descriptivos en inglés.
- Revisar y probar los cambios antes de aprobar su integración.

## 9. Gestión de cambios
Cuando sea necesario cambiar una regla:
1. Registrar el cambio propuesto.
2. Explicar la justificación.
3. Evaluar sus consecuencias.
4. Obtener aprobación.
5. Actualizar los documentos correspondientes.

## 10. Checklist de aprobación
- [x] Se definieron las tecnologías.
- [x] Se establecieron los principios de desarrollo.
- [x] Se documentaron las restricciones.
- [x] Se definieron las reglas para la IA.
- [x] Se identificaron consideraciones de seguridad.
- [x] La constitución fue revisada y aprobada.

**Estado:** Aprobado
**Cambios v1.2 (02/12/2026, aprobados por el equipo):** GitHub Actions y Brevo en la sección 2 (sustituyen a SMTP) y cambios mínimos autorizados en la sección 5; justificación: `PROJECT_SPEC.md` v1.4 y `PLAN.md` v1.0.