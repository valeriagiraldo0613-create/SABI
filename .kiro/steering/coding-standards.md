# SABI — Estándares de código

## General
- Se respetan las convenciones del código existente: dominio y mensajes
  visibles al usuario en español (Dimension, Actividad, Cobertura,
  Bienestar), e identificadores técnicos habituales en inglés cuando sea lo
  idiomático del ecosistema (router, service, login, logout, token, schema).
- Cada cambio se aplica de a un archivo aprobado por vez y se verifica antes
  de continuar con el siguiente.
- No se dejan funciones incompletas, código de ejemplo, endpoints simulados ni
  datos ficticios.

## Backend (Python / FastAPI)
- Tipado explícito en las firmas; Pydantic valida toda entrada y salida.
- El patrón router (HTTP) + service (negocio) se aplica al nuevo módulo de
  autenticación y a los desarrollos futuros. Los routers existentes no se
  refactorizan ni se modifica su lógica actual para adaptarlos a esta regla:
  conservan sus nombres y responsabilidades actuales.
- Las sesiones de base de datos se obtienen siempre con `Depends(get_db)`.
- Los errores se responden con `HTTPException` y mensajes comprensibles para
  el usuario, sin exponer trazas internas, detalles de infraestructura ni
  secretos.
- Las excepciones se capturan de forma acotada; no se silencian fallos con
  `except` genéricos.

## Base de datos
- Migraciones exclusivamente con Alembic, reversibles cuando sea posible y
  presentadas antes de ejecutarse.
- Prohibido: eliminar tablas o registros, recrear el esquema, ejecutar
  `db/init.sql` sobre la base existente, usar `create_all()` como mecanismo
  de actualización y modificar registros existentes sin autorización.
- No se registran contraseñas ni tokens en logs.

## Seguridad
- Las contraseñas se almacenan solo como hash bcrypt; la verificación de
  credenciales ocurre siempre en el backend.
- La autorización por rol se resuelve en el backend mediante dependencias
  FastAPI; el frontend solo refleja permisos.
- Los secretos viven únicamente en `.env`; jamás en código, logs ni
  respuestas de la API. El `.gitignore` debe impedir su publicación en
  GitHub.

## Frontend (React / TypeScript)
- Componentes funcionales con hooks; sin estado global más allá del contexto
  de sesión aprobado para el módulo de autenticación.
- Todas las llamadas HTTP se centralizan en `src/services/api.ts`.
- Los formularios se validan en el frontend y siempre se revalidan en el
  backend.
- Cada flujo expone estados de carga, error y éxito, con mensajes visibles
  mediante react-hot-toast.
- El diseño es responsivo con Tailwind y respeta la paleta oficial: azul
  marino, turquesa, verde y blanco, con el logo existente.

## Pruebas y verificación
- Ningún cambio se declara terminado sin ejecutar su verificación.
- El backend se valida con la suite de `backend/tests/` y el frontend compila
  con `npm run build` antes de cerrar cada etapa.
- No se afirma que una conexión, endpoint o persistencia funciona sin haberlo
  comprobado en ejecución.
