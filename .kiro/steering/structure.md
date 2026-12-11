# SABI — Estructura del proyecto

Raíz definitiva del proyecto y del workspace:
`C:\Users\sena\Downloads\SABI_Hackathon (2) (1)\SABI_Hackathon\sabi`.
Las carpetas `.kiro/steering/` y `.kiro/specs/` pertenecen a esta raíz.
La copia `C:\Users\sena\Downloads\SABI_Hackathon\sabi` se conserva solo como
referencia: no se mezclan ni sobrescriben archivos entre ambas sin
autorización expresa.

## Protección de secretos
El archivo `.env` contiene credenciales de la base de datos y, en adelante,
secretos de firma de sesiones. Nunca deben subirse credenciales, contraseñas,
tokens ni secretos de ningún tipo a GitHub. El archivo `.gitignore` debe
incluir `.env` (y cualquier archivo de entorno con secretos) antes de la
primera sincronización con el repositorio. Hoy `.gitignore` no existe en el
proyecto: queda identificado como archivo pendiente de creación, con
aprobación previa, junto con el módulo de autenticación. `.env.example` sí se
versiona, pero únicamente con claves y valores de ejemplo, sin secretos reales.

## Archivos y carpetas actuales (inventario exacto)
- `.env`, `.env.example`
- `db/init.sql`
- `docker-compose.yml`
- `iniciar.bat`, `detener.bat`
- `README.md`
- `backend/Dockerfile`
- `backend/requirements.txt`
- `backend/app/__init__.py`
- `backend/app/database.py`
- `backend/app/main.py`
- `backend/app/models.py`
- `backend/app/schemas.py`
- `backend/app/routers/__init__.py`
- `backend/app/routers/actividades.py`
- `backend/app/routers/catalogs.py`
- `backend/app/routers/dimensiones.py`
- `backend/app/routers/indicadores.py`
- `backend/app/routers/intelligence.py`
- `backend/app/routers/reportes.py`
- `backend/app/services/__init__.py`
- `backend/app/services/indicadores.py`
- `backend/app/services/intelligence.py`
- `backend/app/services/reportes.py`
- `frontend/Dockerfile`
- `frontend/index.html`
- `frontend/nginx.conf`
- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/postcss.config.js`
- `frontend/tailwind.config.js`
- `frontend/tsconfig.json`
- `frontend/tsconfig.node.json`
- `frontend/vite.config.ts`
- `frontend/public/logo.jpg`
- `frontend/src/assets/logo.jpg`
- `frontend/src/index.css`
- `frontend/src/main.tsx`
- `frontend/src/App.tsx`
- `frontend/src/services/api.ts`
- `frontend/src/components/Layout.tsx`
- `frontend/src/components/PageHeader.tsx`
- `frontend/src/components/PeriodSelector.tsx`
- `frontend/src/components/StatCard.tsx`
- `frontend/src/pages/Actividades.tsx`
- `frontend/src/pages/Admin.tsx`
- `frontend/src/pages/Cobertura.tsx`
- `frontend/src/pages/Dashboard.tsx`
- `frontend/src/pages/Indicadores.tsx`
- `frontend/src/pages/Informes.tsx`
- `frontend/src/pages/Intelligence.tsx`

## Extensiones futuras del módulo de autenticación (aún no existentes)
Se crearán solo con aprobación previa, respetando la estructura actual:
- `.gitignore` — exclusión de `.env` y secretos frente a GitHub (pendiente).
- `backend/app/core/config.py` — configuración centralizada del backend.
- `backend/app/core/security.py` — hash y verificación de contraseñas,
  emisión y validación de sesiones/tokens.
- `backend/app/routers/auth.py` — endpoints de registro, login, sesión
  actual y logout.
- `backend/app/services/auth.py` — lógica de negocio de autenticación.
- `backend/alembic.ini` y `backend/alembic/` — configuración de migraciones.
- `backend/tests/` — suite de pruebas del backend.
- `frontend/src/context/AuthContext.tsx` — estado de sesión del usuario.
- `frontend/src/components/ProtectedRoute.tsx` — guardas de rutas por rol.
- `frontend/src/components/auth/AuthLayout.tsx` — marco visual de las vistas
  públicas de autenticación.
- `frontend/src/components/auth/Input.tsx` — campo de formulario reutilizable.
- `frontend/src/components/auth/Button.tsx` — botón de formulario
  reutilizable.
- `frontend/src/pages/Login.tsx` — vista pública de inicio de sesión.
- `frontend/src/pages/Register.tsx` — vista pública de registro.
- `.kiro/specs/autenticacion-sabi/` — especificación SDD del módulo.

## Reglas estructurales
- No se renombran, mueven ni eliminan archivos existentes sin autorización.
- Se conservan los archivos actuales, sus nombres y sus responsabilidades; no
  se reorganizan carpetas ni se reemplazan componentes existentes.
- El patrón router (HTTP) + service (negocio) se aplica al nuevo módulo de
  autenticación y a los desarrollos futuros.
- El frontend mantiene una página por ruta y un componente por
  responsabilidad.
