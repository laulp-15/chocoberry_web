#  ChocoBerry — QuickPy Cart

**QuickPy Cart** es un módulo funcional integrado dentro del proyecto **ChocoBerry**. No es un proyecto independiente: se construyó sobre la tienda existente (usuarios, productos, pedidos, ventas, entregas y autenticación) sin alterar las funcionalidades operativas previas.

El objectivo del servicio QuickPy Cart: detecta carritos de compra  abandonados y envía hasta **3 recordatorios automáticos por correo electrónico** mediante Brevo,incentivando al cliente a retomar y finalizar su compra.

---

## 👥 Equipo de trabajo

| Integrante | Rol | Alcance principal |
| :--- | :--- | :--- |
| **Mariana** | Integrante 1 — Servicio Python | Estructura `quickpy_cart/`, planificador, detección de carritos abandonados (lado Python), cliente HTTP y workflow de GitHub Actions. |
| **Laura** | Integrante 2 — Backend y BD | Endpoints Express, consultas SQL, migraciones, envío de correos con Brevo e integración con el servicio Python. |
| **Ana María** | Integrante 3 — Frontend y Pruebas | Módulo del carrito en React, casilla y vista de baja, validación funcional y pruebas de integración. |

* **Repositorio:** [laulp-15/chocoberry_web](https://github.com/laulp-15/chocoberry_web)
* **Rama de integración:** `develop`
* **Rama de producción/entrega:** `main`

---

## ⚙️ ¿Cómo funciona QuickPy Cart?

1. **Sincronización:** El cliente agrega productos al carrito desde React y el backend almacena el estado en **MySQL** como única fuente de verdad (lo agregado en un dispositivo se refleja al iniciar sesión en otro).
2. **Detección periódica:** El servicio en Python consulta cada hora los carritos elegibles a través de la API REST de Express.
3. **Evaluación de umbrales:** Si un carrito supera **2 h**, **72 h** o **120 h** sin modificaciones, el backend dispara el correo correspondiente.
4. **Contenido del correo:** Incluye el listado de productos, total estimado (sin domicilio), botón **Volver a mi carrito** (redirecciona al login si no hay sesión activa y luego retorna al carrito) y un enlace de baja firmado criptográficamente con **HMAC**.
5. **Mantenimiento automático:** Los carritos inactivos por más de **14 días** se limpian automáticamente sin eliminar pedidos históricos ni registros de recordatorios enviados.

### Funcionalidades del cliente
* **Casilla de consentimiento:** Disponible en el formulario de registro y en *Mi cuenta > Mis datos* (desmarcada por defecto). Registra `acepta_recordatorios` y `fecha_cambio_recordatorios`.
* **Gestión de baja (`GET` / `POST /recordatorios/baja`):** Valida el token HMAC; si el enlace fue alterado, rechaza la solicitud sin modificar las preferencias del usuario.

---

## 🛡️ Reglas de negocio clave

* **Frecuencia máxima:** Solo se envía **1 recordatorio cada 24 horas** por usuario.
* **Prioridad de umbrales:** Si se cumplen múltiples umbrales simultáneamente, se envía únicamente el más alto y los anteriores se marcan como *omitidos*.
* **Franja horaria:** Los envíos solo ocurren entre las **8:00 a.m. y las 8:00 p.m.** (hora de Bogotá, UTC-5).
* **Cuota diaria:** Límite máximo de **200 correos enviados por día**.
* **Arquitectura desacoplada:** Python **nunca** se conecta directamente a MySQL ni almacena credenciales SMTP; toda comunicación pasa por endpoints autenticados de Express.
* **Seguridad y privacidad:** Prohibido registrar datos personales (PII) en los logs o exponer credenciales en el código fuente.

---

## 🛠️ Stack tecnológico

* **Frontend:** React + Vite
* **Backend:** Node.js + Express + MySQL
* **Servicio de tareas:** Python 3.11 + APScheduler + Requests + pytest
* **Servicio de correo:** Brevo SMTP
* **CI/CD:** GitHub Actions

---

## 📂 Estructura del proyecto

```text
chocoberry_web/
├── backend/                     # API Express, rutas, servicios y pruebas con Jest
├── frontend/                    # Interfaz React (carrito, registro, Mis datos, baja)
├── quickpy_cart/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # Punto de entrada CLI (--once / --scheduled)
│   │   ├── config.py            # Carga y validación de variables de entorno
│   │   ├── schedule_rules.py    # Reglas de umbrales, ventanas horarias y límites
│   │   ├── backend_client.py    # Cliente HTTP hacia Express
│   │   ├── reminder_runner.py   # Orquestador de ejecución
│   │   └── log_setup.py         # Configuración de logs seguros (sin PII)
│   ├── tests/                   # Suite de pruebas unitarias con pytest
│   ├── requirements.txt
│   └── .env.example
├── database/
│   └── migrations/
│       ├── 016_quickpy_cart.sql
│       └── 017_quickpy_recordatorio_usuario.sql
├── .github/
│   └── workflows/
│       └── quickpy-reminder.yml # Cron de ejecución automatizada
├── CONSTITUTION.md              # Reglas y restricciones del proyecto
├── PLAN.md                      # Fases y decisiones de arquitectura
├── PROJECT_SPEC.md              # Requisitos funcionales, no funcionales y casos de prueba
└── TASKS.md                     # Trazabilidad de tareas (T01 - T26) y evidencias

# 🚀 Instalación y configuración

## 1. Base de datos

Ejecuta las siguientes migraciones en **MySQL Workbench**, sobre la base de datos local `chocoberry`, respetando estrictamente el siguiente orden:

1. `database/migrations/016_quickpy_cart.sql`
2. `database/migrations/017_quickpy_recordatorio_usuario.sql`

## 2. Backend

Abre una terminal y ejecuta:

```bash
cd backend
npm install
Copy-Item .env.example .env
```

Completa las credenciales locales de MySQL, `QUICKPY_SERVICE_KEY`, las credenciales de Brevo y el secreto HMAC dentro del archivo `backend/.env`.

## 3. Frontend

Abre otra terminal y ejecuta:

```bash
cd frontend
npm install
npm run dev
```

La aplicación estará disponible en:

http://localhost:5173/

## 4. Servicio Python

Desde la raíz del proyecto, ejecuta:

```powershell
cd quickpy_cart
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

# 🔐 Variables de entorno

**Importante:** Nunca subas archivos `.env` al repositorio. Utiliza únicamente `.env.example` como plantilla, sin valores reales ni credenciales privadas.

## Servicio Python (`quickpy_cart/.env`)

Configura las siguientes variables:

```env
QUICKPY_BACKEND_URL=http://localhost:3000
QUICKPY_SERVICE_KEY=tu_clave_local

REMINDER_1_HOURS=2
REMINDER_2_HOURS=72
REMINDER_3_HOURS=120

SEND_START_HOUR=8
SEND_END_HOUR=20

DAILY_EMAIL_LIMIT=200
CART_RETENTION_DAYS=14
```

### Descripción de las variables

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `QUICKPY_BACKEND_URL` | URL base de la API de Express. | `http://localhost:3000` |
| `QUICKPY_SERVICE_KEY` | Token compartido para autenticar peticiones internas. | Configuración local |
| `REMINDER_1_HOURS` | Horas de inactividad para el primer recordatorio. | `2` |
| `REMINDER_2_HOURS` | Horas de inactividad para el segundo recordatorio. | `72` |
| `REMINDER_3_HOURS` | Horas de inactividad para el tercer recordatorio. | `120` |
| `SEND_START_HOUR` | Hora inicial permitida para envíos (hora Bogotá). | `8` |
| `SEND_END_HOUR` | Hora final permitida para envíos (hora Bogotá). | `20` |
| `DAILY_EMAIL_LIMIT` | Límite máximo de correos diarios. | `200` |
| `CART_RETENTION_DAYS` | Días máximos de retención de carritos inactivos. | `14` |

## Backend (`backend/.env`)

Consulta el archivo `backend/.env.example` para configurar:

- Credenciales de conexión a MySQL.
- `QUICKPY_SERVICE_KEY`.
- Credenciales SMTP de Brevo.
- Llave secreta para firmar los enlaces HMAC.

# ▶️ Ejecución y pruebas

## Ejecución del servicio Python

**Ejecución única (una pasada):**

```bash
python -m app.main --once
```

**Modo planificador continuo (solo desarrollo local):**

```bash
python -m app.main --scheduled
```

## Ejecución de pruebas

### Python (con reporte de cobertura)

```bash
cd quickpy_cart
pytest
pytest --cov=app --cov-report=term-missing
```

### Backend (Jest)

```bash
cd backend
npm test
```

### Frontend (verificación de compilación)

```bash
cd frontend
npm run build
```

# 🤖 Automatización con GitHub Actions

El workflow `.github/workflows/quickpy-reminder.yml` (Tarea T19) automatiza la ejecución periódica del servicio en producción.

### Programación (cron)

```yaml
0 0,1,13-23 * * *
```

Se ejecuta cada hora dentro de la ventana de envío de 8:00 a. m. a 8:00 p. m. (hora de Bogotá), correspondiente al horario UTC configurado.

### Características

- **Ejecución manual:** Habilitada mediante `workflow_dispatch` (Actions > QuickPy Cart Reminder > Run workflow).
- **Control de concurrencia:** `cancel-in-progress: false`, para evitar interrumpir procesos de envío en curso.
- **Secrets requeridos:**
  - `QUICKPY_BACKEND_URL`
  - `QUICKPY_SERVICE_KEY`

### Variables configurables

- `REMINDER_1_HOURS`
- `REMINDER_2_HOURS`
- `REMINDER_3_HOURS`
- `SEND_START_HOUR`
- `SEND_END_HOUR`
- `DAILY_EMAIL_LIMIT`
- `CART_RETENTION_DAYS`

# 🌿 Flujo de trabajo con Git

Para mantener una correcta organización y trazabilidad del desarrollo, se deben seguir estas reglas:

1. Crear siempre una rama de trabajo (`feature/...`) partiendo de `develop`.
2. Realizar commits atómicos asociados al identificador de la tarea.
3. Integrar los cambios mediante Pull Request hacia `develop`.
4. La revisión de otro integrante del equipo es obligatoria.
5. No realizar pushes directos a `main` ni a `develop`.

### Comandos Git

```bash
git checkout develop
git pull origin develop
git checkout -b feature/nombre-tarea
git push -u origin feature/nombre-tarea
```

### Ejemplo de commit

```bash
git commit -m "T19: add GitHub Actions workflow for QuickPy reminder"
```

# 📚 Documentación técnica y estado

El proyecto cuenta con los siguientes documentos de referencia:

| Archivo | Descripción |
|---|---|
| `PROJECT_SPEC.md` | Especificación completa de requisitos (RF-01 a RF-07), reglas de negocio (RN-01 a RN-14), criterios de aceptación (CA-01 a CA-29) y casos de prueba (CP-01 a CP-37). |
| `PLAN.md` | Fases de desarrollo y decisiones técnicas. |
| `TASKS.md` | Seguimiento detallado de tareas (T01 a T26), evidencias de ejecución y registro de errores. |
| `CONSTITUTION.md` | Lineamientos, estándares y restricciones del proyecto. |

## Limitaciones conocidas

- GitHub Actions desactiva automáticamente los flujos programados (`cron`) si el repositorio permanece sin actividad durante 60 días.
- Los rebotes asíncronos generados por servidores de correo externos están fuera del alcance de la clasificación de rechazos del sistema.
- El módulo de entregas continúa operando de forma simulada y no fue alterado en esta iteración.

## 📌 Estado actual del proyecto

**Proyecto:** ChocoBerry .

**Etapa:** SDD.

**Estado de integración:** La funcionalidad QuickPy Cart se encuentra integrada en la rama `develop`.

Para consultar el avance detallado, las evidencias por tarea y el registro de errores, revisa la sección 10 del archivo `TASKS.md`.

---

*ChocoBerry – Desarrollo de software SENA.*
