# SABI — Tecnología

## Tecnologías actualmente implementadas
- Frontend: React 18, TypeScript 5.4, Vite 5, Tailwind CSS 3, React Router 6,
  Axios, Recharts, react-hot-toast, lucide-react, date-fns.
- Backend: Python 3.11 (imagen Docker) / 3.12 (entorno local previo),
  FastAPI 0.111, SQLAlchemy 2.x con psycopg2-binary, Pydantic v2,
  pydantic-settings (instalado, aún sin uso), ReportLab, openpyxl,
  python-dateutil.
- Base de datos: PostgreSQL nativo 18 en Windows, base `sabi_db`, localhost:5432.
- Despliegue definido: docker-compose con servicios db, backend y frontend
  (no usado para la base de datos en desarrollo local).

## Decisiones técnicas aprobadas
- El PostgreSQL canónico del desarrollo es el servicio nativo de PostgreSQL 18
  de Windows con la base existente `sabi_db`. El contenedor PostgreSQL de
  docker-compose no se usa en local para evitar conflicto del puerto 5432 y
  bases divergentes; docker-compose queda como referencia de despliegue.
- La conexión del backend se configura con la variable de entorno
  `DATABASE_URL`. El código nunca contiene credenciales.
- Rutas de la API bajo el prefijo `/api/v1`; documentación en `/api/docs`.
- Los cambios de esquema se aplican con migraciones de Alembic (upgrade y
  downgrade), presentadas y aprobadas antes de ejecutarse.
- `Base.metadata.create_all()` no se usa como mecanismo de actualización del
  esquema: crea tablas faltantes pero nunca altera tablas existentes.
- Las contraseñas se almacenan exclusivamente mediante hash bcrypt. La
  elección concreta de la implementación de bcrypt (biblioteca y versión) y de
  la biblioteca de emisión de sesiones/tokens se define y aprueba en la fase
  de diseño de cada módulo.
- El registro público asigna siempre el rol `bienestar`; el endpoint de
  registro no acepta rol como dato de entrada.
- La autorización por rol se resuelve en el backend con dependencias FastAPI;
  el frontend solo refleja permisos, no los concede.

## Configuraciones pendientes de implementación
- El backend de la copia activa aún no carga el archivo `.env`: hoy solo lee
  la variable de entorno `DATABASE_URL` con un valor por defecto incluido en
  el código, y el `.env` actual no define `DATABASE_URL` (solo DB_USER,
  DB_PASSWORD, DB_HOST, DB_PORT, DB_NAME). Corregirlo y verificarlo es un
  cambio pendiente de aprobación.
- `python-dotenv` (o el mecanismo aprobado de carga de entorno) debe agregarse
  a `requirements.txt`, que hoy no lo lista pese a que el entorno local previo
  lo tenía instalado.
- `SECRET_KEY` figura en `.env.example` pero no en el `.env` de la copia
  activa; su incorporación queda pendiente de aprobación.
- `docker-compose.yml` no pasa `SECRET_KEY` al backend; ajuste pendiente de
  aprobación junto con el resto del despliegue.
- Alembic está en `requirements.txt` pero no tiene configuración inicial
  (`alembic.ini` y carpeta `alembic/`); su puesta en marcha es pendiente.
- No existe suite de pruebas del backend; crearla es parte del módulo de
  autenticación.
