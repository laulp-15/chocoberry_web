# ChocoBerry

Aplicación web de venta de fresas con chocolate con panel administrativo y un servicio de
recordatorios de carritos abandonados. El proyecto integra tres componentes:

- **Frontend:** React 19 + Vite.
- **Backend:** Express + MySQL, con envío de correos por Brevo.
- **QuickPy Cart:** servicio Python que detecta carritos abandonados y solicita
  los recordatorios al backend.

## Arquitectura

```text
React (Vite)  ──HTTP──>  Express + MySQL  ──HTTPS──>  Brevo
                              ▲
                              │ x-quickpy-key
                       QuickPy Cart (Python)
                              ▲
                              │ cron / ejecución manual
                       GitHub Actions
```

QuickPy Cart nunca se conecta a MySQL ni envía correos directamente. Solo llama
a los endpoints protegidos del backend con la clave de servicio.

## Estructura del repositorio

```text
backend/          API REST (Express, MySQL, correo, Cloudinary)
frontend/         Aplicación React (tienda y panel)
quickpy_cart/     Servicio Python de recordatorios
database/         Esquema, datos iniciales y migraciones
.github/          Workflow programado de QuickPy Cart
```

## Requisitos

- Node.js 18 o superior y npm.
- MySQL 8.
- Python 3.11 o superior.
- Cuenta de Brevo para envío real de correos (opcional en desarrollo).
- Cuenta de Cloudinary para imágenes y comprobantes.

## Base de datos

Para una base nueva:

```bash
mysql -u root -p < database/chocoberry_bd.sql
mysql -u root -p chocoberry < database/chocoberry_datos_iniciales.sql
```

Para una base existente, aplica en orden los archivos de
`database/migrations/`. Las migraciones propias de QuickPy Cart son:

```bash
mysql -u root -p chocoberry < database/migrations/016_quickpy_cart.sql
mysql -u root -p chocoberry < database/migrations/017_quickpy_recordatorio_usuario.sql
```

## Backend

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

En Linux o macOS usa `cp .env.example .env`.

Pruebas del backend:

```bash
cd backend
npm test
```

Variables principales de `backend/.env`:

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | `development`, `production` o `test` |
| `PORT` | Puerto del servidor (4000 por defecto) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión MySQL |
| `DB_SSL`, `DB_SSL_CA` | Conexión segura a bases en la nube |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Firma y vigencia de sesiones |
| `FRONTEND_URL` | Origen permitido por CORS y base de los enlaces del correo |
| `MAIL_PROVIDER` | `smtp` local o `brevo-api` en producción |
| `BREVO_API_KEY` | Clave de Brevo para `MAIL_PROVIDER=brevo-api` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` | SMTP local |
| `MAIL_FROM` | Remitente verificado |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Almacenamiento de imágenes |
| `QUICKPY_SERVICE_KEY` | Clave compartida con QuickPy Cart |
| `QUICKPY_UNSUBSCRIBE_SECRET` | Firma de los enlaces de baja |

`FRONTEND_URL` debe ser una URL pública en producción: se usa para los enlaces
al carrito y para el logo de los correos.

La referencia completa de la API está en `backend/README.md`.

## Frontend

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

En Linux o macOS usa `cp .env.example .env`.

El archivo `frontend/.env` solo requiere la URL del backend:

```env
VITE_API_URL=http://localhost:4000/api
```

Comandos disponibles:

```bash
npm run dev      # desarrollo
npm run build    # compilación de producción
npm run lint     # ESLint
npm run preview  # previsualizar el build
```

## QuickPy Cart

```bash
cd quickpy_cart
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# Linux o macOS
source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

Variables de `quickpy_cart/.env`:

| Variable | Obligatoria | Valor por defecto |
| --- | --- | --- |
| `QUICKPY_BACKEND_URL` | Sí | API del backend, por ejemplo `http://localhost:4000/api` |
| `QUICKPY_SERVICE_KEY` | Sí | Debe coincidir con la del backend |
| `REMINDER_1_HOURS` | No | `2` |
| `REMINDER_2_HOURS` | No | `72` |
| `REMINDER_3_HOURS` | No | `120` |
| `SEND_START_HOUR` | No | `8` (hora de Bogotá) |
| `SEND_END_HOUR` | No | `20` (hora de Bogotá) |
| `DAILY_EMAIL_LIMIT` | No | `200` |
| `CART_RETENTION_DAYS` | No | `14` |

Ejecución:

```bash
cd quickpy_cart

# Una sola pasada (producción y GitHub Actions)
python -m app.main --once

# Repetición cada hora con APScheduler (solo desarrollo)
python -m app.main --scheduled
```

Pruebas y cobertura:

```bash
cd quickpy_cart
pytest
pytest --cov=app --cov-report=term-missing
```

El detalle de módulos, reglas y contrato con el backend está en
`quickpy_cart/README.md`.

## Flujo de recordatorios

1. El cliente modifica su carrito y el backend guarda la fecha de modificación.
2. GitHub Actions ejecuta `python -m app.main --once`.
3. QuickPy Cart consulta los carritos elegibles y solicita el recordatorio que
   corresponde a cada uno.
4. El backend valida la solicitud, envía el correo con Brevo y registra el
   resultado como pendiente, enviado, fallido u omitido.
5. Al final de la pasada, QuickPy Cart solicita la limpieza de carritos
   inactivos según `CART_RETENTION_DAYS`.

## GitHub Actions

El workflow `.github/workflows/quickpy-reminder.yml`:

- Se ejecuta con el cron `0 0,1,13-23 * * *` (ventana de 08:00 a 20:00 en
  Bogotá).
- También admite ejecución manual con `workflow_dispatch`.
- Usa Python 3.11, instala `quickpy_cart/requirements.txt`, ejecuta `pytest` y
  luego `python -m app.main --once`.

Secrets requeridos en GitHub:

- `QUICKPY_BACKEND_URL`
- `QUICKPY_SERVICE_KEY`

Variables de GitHub:

- `REMINDER_1_HOURS`, `REMINDER_2_HOURS`, `REMINDER_3_HOURS`
- `SEND_START_HOUR`, `SEND_END_HOUR`
- `DAILY_EMAIL_LIMIT`
- `CART_RETENTION_DAYS`

## Verificación rápida

```bash
cd backend && npm test
cd ../quickpy_cart && pytest
cd ../frontend && npm run build && npm run lint
```

## Documentación

- `PROJECT_SPEC.md`: requisitos, reglas de negocio y criterios de aceptación.
- `PLAN.md`: arquitectura, módulos y fases del proyecto.
- `TASKS.md`: plan de tareas y estado de entrega.
- `CONSTITUTION.md`: principios, restricciones y reglas de trabajo.