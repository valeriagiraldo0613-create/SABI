# SABI — Tareas del módulo de autenticación

Referencias únicas y aprobadas: `.kiro/steering/product.md`, `tech.md`,
`structure.md`, `coding-standards.md` y `.kiro/specs/autenticacion-sabi/
design.md`, `requirements.md`.

Reglas transversales:
- Ninguna prueba automatizada escribe en `sabi_db`; toda prueba usa la base
  aislada `sabi_db_test` según el ciclo orquestado de la sección T8–T11.
- La migración se aplica a `sabi_db` solo con aprobación expresa posterior a
  la presentación de cada paso; esa autorización no está incluida en este
  documento.
- No se refactorizan routers, servicios ni páginas existentes: solo se
  añaden dependencias y archivos nuevos.
- Ningún informe, log ni salida imprime secretos, contraseñas ni la URL con
  credenciales; se usa siempre la representación enmascarada.
- Orden de implementación: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9 →
  T10 → T11 → T12 → T13 → T14 → T15 → T16. T15 puede avanzar en paralelo
  desde T2.

## T1 — Línea base de rendimiento (RNF-6)

- Objetivo: registrar la medición de referencia de rendimiento antes de
  introducir autenticación.
- Hacer: con el backend local en ejecución, ejecutar por endpoint de solo
  lectura (/api/v1/dimensiones, /api/v1/coordinaciones, /api/v1/programas,
  /api/v1/actividades, /api/v1/indicadores con año y trimestre fijos,
  /api/v1/reportes/trimestral y /api/v1/intelligence/insights) 10
  solicitudes de calentamiento seguidas de 100 solicitudes medidas,
  registrando mediana y p95 en milisegundos por endpoint.
- Archivos: crear `backend/tests/perf/medicion_rendimiento.py`; crear
  `.kiro/specs/autenticacion-sabi/baseline_rendimiento.md` con los
  resultados.
- Previas: ninguna.
- Verificación: informe con mediana y p95 por endpoint generado antes de
  cualquier cambio de autenticación.
- Criterio de terminación: línea base documentada y disponible para la
  comparación final de T16.

## T2 — Dependencias, entorno y `.gitignore`

- Objetivo: disponer de dependencias y variables de entorno aprobadas sin
  exponer ni alterar secretos.
- Hacer: en `backend/requirements.txt` agregar `python-dotenv`, `bcrypt`,
  `pyjwt`, `pytest` y `httpx` con versiones fijadas compatibles con las
  existentes, y conservar `pydantic-settings==2.9.1` ya presente
  (compatible con `pydantic==2.14.4` y FastAPI 0.111), cuyo uso efectivo
  comienza en T3. En `.env`: preservar íntegras las claves y credenciales
  reales actuales (DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DB_NAME) sin
  sobrescribir contraseñas ni usar valores ficticios; añadir SECRET_KEY
  aleatoria de al menos 32 bytes y las claves SESSION_EXPIRATION_MINUTES,
  CSRF_TOKEN_EXPIRATION_MINUTES, CSRF_RENEWAL_MARGIN_MINUTES, COOKIE_SECURE,
  JWT_ISSUER, JWT_AUDIENCE y ALLOWED_ORIGINS. No se escribe una cadena
  DATABASE_URL literal con contraseña embebida: la URL se construye en T3
  con SQLAlchemy URL.create a partir de las claves DB_* reales, soportando
  contraseñas con caracteres especiales sin exponerlas. `.env.example`
  recibe las mismas claves solo con marcadores, sin secretos reales. Crear
  `.gitignore` que excluya `.env`.
- Archivos: modificar `backend/requirements.txt`; modificar `.env`;
  modificar `.env.example`; crear `.gitignore`.
- Previas: ninguna.
- Verificación: instalación limpia de requisitos, arranque con las
  credenciales reales preservadas y exclusión de `.env` frente a un
  repositorio.
- Criterio de terminación: requisitos instalables, entorno con claves
  completas, `.gitignore` presente; ningún informe muestra secretos.

## T3 — Configuración centralizada y carga de `.env`

- Objetivo: un único punto de configuración que cargue el entorno y falle
  ante claves críticas ausentes.
- Hacer: Settings de pydantic-settings que carga `.env` desde la raíz del
  proyecto con todas las variables del design; construir la URL de conexión
  con `sqlalchemy.engine.URL.create(drivername="postgresql+psycopg2",
  username=..., password=..., host=..., port=..., database=...)` desde las
  claves DB_* reales; abortar el arranque con error claro si falta
  DATABASE_URL o SECRET_KEY (entendida DATABASE_URL como propiedad derivada
  de las claves DB_*; en Docker llega como variable ya formada); usar la
  configuración en la conexión y eliminar el valor por defecto con
  credenciales embebidas de `database.py`. La representación de la URL en
  logs y errores es siempre la enmascarada por SQLAlchemy.
- Archivos: crear `backend/app/core/__init__.py`; crear
  `backend/app/core/config.py`; modificar `backend/app/database.py`.
- Previas: T2.
- Verificación: arranque correcto con `.env`, error claro sin claves
  críticas, y `SELECT 1` de solo lectura contra `sabi_db`.
- Criterio de terminación: backend arranca solo desde el entorno real, sin
  credenciales en código.

## T4 — Modelo y esquemas de autenticación

- Objetivo: reflejar la columna de hash y definir contratos de entrada y
  salida de auth.
- Hacer: añadir `password_hash` (String 255, nullable) al modelo `Usuario`;
  esquemas Pydantic de registro, login, `UsuarioOut` (id, nombre, correo,
  rol; nunca `password_hash`) y respuesta CSRF (`csrf_token`, `scope`,
  `expires_at`), con política aprobada de contraseña: mínimo 8 caracteres,
  al menos una letra y un dígito, máximo 72 bytes UTF-8 con rechazo
  explícito y sin truncamiento.
- Archivos: modificar `backend/app/models.py`; modificar
  `backend/app/schemas.py`.
- Previas: T3.
- Verificación: pruebas unitarias de validación de esquemas; confirmación
  de que ningún esquema de salida expone `password_hash`.
- Criterio de terminación: modelo en espejo del esquema destino y esquemas
  con validaciones aprobadas.

## T5 — Núcleo de seguridad

- Objetivo: concentrar hash, tokens, cookies, dependencias de autorización
  y validación de origen.
- Hacer: hash y verificación bcrypt con rounds 12; emisión y decodificación
  de JWT HS256 con claims sub, jti, iat, exp, iss, aud y token_use=session,
  sin correo ni rol; emisión y verificación de tokens CSRF firmados con
  claims iat, exp, scope y token_use=csrf, nonce aleatorio para scope=preauth
  y jti para scope=sesion, sin MAC adicional; lectura de cookies; emisión y
  limpieza de cookies de sesión y CSRF (HttpOnly, SameSite=Lax,
  Path=/api/v1, Secure según COOKIE_SECURE, Max-Age=0 en limpieza);
  dependencias `get_current_user` (decodifica, consulta el usuario vigente
  en PostgreSQL y devuelve datos vigentes), `get_current_user_optional`,
  `require_roles` y `require_csrf`; validación de Origin/Referer contra
  ALLOWED_ORIGINS con política para solicitudes sin origen verificable;
  cuerpos de error con `code` y `message` para CSRF_INVALID,
  ROLE_FORBIDDEN y SESSION_ALREADY_ACTIVE.
- Archivos: crear `backend/app/core/security.py`.
- Previas: T3, T4.
- Verificación: pruebas unitarias de hash, emisión y decodificación de
  ambos tokens, rechazo cruzado entre token_use=session y token_use=csrf,
  y validación de origen.
- Criterio de terminación: dependencias y utilidades listas para su uso en
  routers sin lógica de dominio duplicada.

## T6 — Servicio, router de auth y registro en la app

- Objetivo: exponer los endpoints de autenticación con todos los flujos
  aprobados.
- Hacer: lógica de registro (rol fijo `bienestar`, correo normalizado a
  minúsculas, unicidad), verificación de credenciales con mensaje genérico
  único y resolución de sesión; endpoints GET /auth/csrf, POST
  /auth/register, POST /auth/login, GET /auth/me y POST /auth/logout bajo
  /api/v1/auth: `/auth/csrf` detecta sesión válida y emite token con
  scope=sesion vinculado al jti o scope=preauth, en cookie HttpOnly
  Path=/api/v1 y en JSON con csrf_token, scope y expires_at, con
  Cache-Control: no-store; login y registro exigen scope=preauth sin sesión
  válida y scope=sesion vinculado al jti actual con sesión válida,
  responden 403 SESSION_ALREADY_ACTIVE con CSRF válido y sesión activa sin
  verificar credenciales ni crear registros, y 403 CSRF_INVALID ante CSRF
  inválido con prioridad sobre cualquier otra verificación; login emite JWT
  con jti y token_use=session, cookie de sesión HttpOnly Path=/api/v1 y
  token CSRF de sesión en cookie y JSON; logout elimina siempre ambas
  cookies con Set-Cookie de Max-Age=0 y los mismos atributos, con el
  escenario de sesión ausente, vencida o inválida limitado a limpieza de
  cookies mediante CSRF preauth vigente; incluir el router en la app y
  retirar el bloque `Base.metadata.create_all()`.
- Archivos: crear `backend/app/services/auth.py`; crear
  `backend/app/routers/auth.py` (rutas completas verificadas contra la
  estructura real del proyecto: no existe `auth.py` previo ni en servicios
  ni en routers); modificar `backend/app/main.py`.
- Previas: T5.
- Verificación: pruebas de backend de los flujos de auth (casos 1–8 y
  11–26 de requirements), incluidos ambos escenarios de logout con doble
  Set-Cookie de Max-Age=0.
- Criterio de terminación: endpoints operativos con cookies, tokens, CSRF y
  códigos de error conforme a requirements.

## T7 — Protección de endpoints existentes

- Objetivo: exigir sesión y CSRF en los endpoints privados vigentes y
  restringir la gestión de catálogos a administrador.
- Hacer: añadir `Depends(get_current_user)` a todos los endpoints privados
  de los routers actividades, dimensiones, catalogs, indicadores, reportes e
  intelligence; añadir `Depends(require_csrf)` a sus endpoints POST, PUT,
  PATCH y DELETE; restringir con `require_roles` a `administrador` los
  cuatro endpoints POST /api/v1/dimensiones, PUT /api/v1/dimensiones/{id},
  POST /api/v1/coordinaciones y POST /api/v1/programas, respondiendo 403
  ROLE_FORBIDDEN para bienestar y coordinador. Sin cambios de lógica, rutas
  ni respuestas de esos módulos.
- Archivos: modificar `backend/app/routers/actividades.py`; modificar
  `backend/app/routers/dimensiones.py`; modificar
  `backend/app/routers/catalogs.py`; modificar
  `backend/app/routers/indicadores.py`; modificar
  `backend/app/routers/reportes.py`; modificar
  `backend/app/routers/intelligence.py`.
- Previas: T6.
- Verificación: pruebas 27–32, 36–39 de requirements: 401 sin sesión, 403
  CSRF_INVALID con sesión sin CSRF, respuesta idéntica con sesión y CSRF
  válidos, ROLE_FORBIDDEN en catálogos para roles no administrador y rutas
  públicas /health, /api/docs, /api/redoc y /openapi.json accesibles.
- Criterio de terminación: protección activa en los seis routers sin
  alterar sus comportamientos aprobados.

## T8 a T11 — Ciclo orquestado de pruebas sobre `sabi_db_test`

Las tareas T8, T9, T10 y T11 se ejecutan como fases de un único proceso de
pruebas orquestado: una sola invocación de pytest, una sola sesión
propietaria de la base de pruebas y ejecución estrictamente serial en un
único proceso, sin pytest-xdist ni paralelización ni plugins de
aleatorización. La invocación documentada es
`pytest backend/tests -m "fase8_infra or fase9_migracion or fase10_set_password or fase11_suite"`.

Orden garantizado por construcción:
1. Ordenamiento determinista: `pytest_collection_modifyitems` en
   `backend/tests/conftest.py` reordena la colección completa según una
   prioridad fija: fase8_infra, fase9_migracion, fase10_set_password,
   fase11_suite. El orden no depende del nombre de archivos ni de la
   recolección.
2. Máquina de estados de sesión: el fixture de sesión mantiene los hitos
   infra_ok, migracion_ok, set_password_ok y suite_ok. Cada prueba usa un
   fixture de fase que exige el hito anterior activo: fase9 exige infra_ok,
   fase10 exige migracion_ok y fase11 exige set_password_ok. Un intento
   fuera de secuencia falla con mensaje claro de fase fuera de orden, sin
   operar sobre estado inválido.
3. Los hitos solo se marcan cuando todas las pruebas de la fase terminaron
   correctamente; una sola prueba fallida deja el hito apagado y aborta las
   fases siguientes con informe claro.

Ciclo de vida de `sabi_db_test` dentro del orquestador:
- Comprobaciones previas obligatorias de la fase de infraestructura:
  permiso CREATEDB del rol configurado (si falta, abortar e informar, sin
  modificar permisos automáticamente), existencia de `sabi_db_test` en el
  catálogo (si existe, detener la preparación e informar: no se elimina, no
  se sobrescribe, no se limpia, no se adopta y no se aplican DDL ni
  migraciones) y validación de que el objetivo nunca es `sabi_db` (constante
  fija con aborto ante discrepancia).
- Creación protegida: `CREATE DATABASE sabi_db_test` solo tras superar las
  comprobaciones, seguida de la aplicación exclusiva del subconjunto DDL de
  `db/init.sql` (solo CREATE TABLE y CREATE INDEX IF NOT EXISTS de las seis
  tablas, incluida `usuarios`), omitiendo deliberadamente todos los bloques
  INSERT: no se copian datos personales ni correos reales y el script no se
  ejecuta sobre la base existente. La tabla `usuarios` queda vacía; los
  usuarios de pruebas provienen del propio flujo de registro y, para roles
  privilegiados, de filas sintéticas con correos de dominio de prueba (por
  ejemplo admin@test.local) insertadas solo en la base aislada.
- Persistencia entre fases: la base permanece durante la preparación del
  esquema, la ejecución de Alembic, las pruebas de `set_password` y la suite
  completa; las pruebas preliminares de infraestructura no la eliminan.
- Teardown autorizado: la marca de autorización para DROP DATABASE solo se
  activa cuando la misma ejecución creó la base y completó correctamente el
  DDL, la migración con upgrade, downgrade y upgrade final de restauración,
  las pruebas de `set_password` y la suite completa (los cuatro hitos
  activos), con todas las protecciones de objetivo vigentes. La eliminación
  ocurre una única vez al cierre de esa sesión completa. Ante cualquier
  fallo, la base total o parcial permanece en el servidor con su nombre y
  estado informados para revisión manual; su eliminación es siempre una
  operación explícita del operador, nunca automatizada. Los conteos de
  `sabi_db` se registran antes y después de la corrida completa para
  confirmar su invariabilidad.

### T8 — Infraestructura de la base de pruebas aislada (fase8_infra)

- Objetivo: disponer de la base de pruebas con esquema base y verificación
  de humo, bajo todas las protecciones del ciclo orquestado.
- Archivos: crear `backend/tests/conftest.py` (ordenamiento
  determinista, máquina de estados, comprobaciones previas, creación
  protegida, aplicación del subconjunto DDL y teardown condicionado);
  crear `backend/tests/settings_test.py` o equivalente; modificar
  `.env.example` documentando la clave de la base de pruebas.
- Previas: T3.
- Verificación: pruebas de humo de conexión y endpoint público pasan dentro
  del orquestador; la comprobación de preexistencia y la de permiso
  CREATEDB abortan con informe claro en sus escenarios.
- Criterio de terminación: hito infra_ok alcanzado con la base creada,
  esquema base aplicado y protecciones activas.

### T9 — Alembic y migración de `password_hash` (fase9_migracion)

- Objetivo: migración reversible verificada exclusivamente sobre la base
  aislada.
- Hacer: inicializar Alembic apuntando a la configuración centralizada;
  migración con upgrade `ALTER TABLE usuarios ADD COLUMN password_hash
  VARCHAR(255) NULL` y downgrade documentado (pérdida de los hashes creados
  tras el upgrade). En el orquestador: `alembic upgrade head` con
  verificación de columna presente y nullable y filas de prueba intactas;
  `alembic downgrade` con verificación de reversión sin pérdida de filas;
  `alembic upgrade head` de restauración para dejar la base en su versión
  actualizada antes de las fases siguientes. La aplicación a `sabi_db` es
  un paso aparte sujeto a aprobación expresa no incluida aquí.
- Archivos: crear `backend/alembic.ini`; crear `backend/alembic/`
  (env.py y versión de migración).
- Previas: T4, T8.
- Verificación: upgrade, downgrade y upgrade final verificados sobre la base
  aislada, con cero escrituras en `sabi_db`.
- Criterio de terminación: hito migracion_ok alcanzado con la base aislada
  en versión actualizada.

### T10 — Comando administrativo `set_password` (fase10_set_password)

- Objetivo: habilitar contraseñas de cuentas existentes de forma segura.
- Hacer: implementar `python -m app.set_password` con correo y contraseña
  por getpass con confirmación obligatoria; actualizar únicamente
  `password_hash` de la fila indicada; terminar sin cambios si el correo no
  existe o si las dos entradas no coinciden; nunca imprimir la contraseña
  ni recibirla como argumento visible.
- Archivos: crear `backend/app/set_password.py`.
- Previas: T5, T8.
- Verificación: ejecución dentro del orquestador sobre la base aislada
  comprobando que solo cambia `password_hash`; las pruebas automatizadas 34
  y 35 de requirements se ejecutan en T11, después de existir el comando.
- Criterio de terminación: hito set_password_ok alcanzado con el comando
  operativo y verificado en la base aislada.

### T11 — Suite completa de backend (fase11_suite)

- Objetivo: cubrir los 39 casos de requirements contra la base aislada.
- Hacer: pruebas de registro, login, sesión y `/auth/me`; CSRF preauth y de
  sesión con sus rechazos; renovación sin cambiar el exp del JWT;
  rechazos cruzados de propósito entre token_use=session y token_use=csrf;
  logout con ambas cookies eliminadas en los dos escenarios; protección de
  los seis routers; permisos de catálogos con ROLE_FORBIDDEN; pruebas 34 y
  35 de `set_password`; persistencia del hash bcrypt distinto de la
  contraseña en claro. Limpieza por prueba (rollback o eliminación de filas
  sintéticas) y conteos de `sabi_db` invariantes.
- Archivos: crear `backend/tests/test_auth.py`; crear
  `backend/tests/test_csrf.py`; crear
  `backend/tests/test_proteccion_endpoints.py`; crear
  `backend/tests/test_roles.py`; crear `backend/tests/test_set_password.py`.
- Previas: T6, T7, T9, T10.
- Verificación: `pytest` en verde dentro del orquestador, con los cuatro
  hitos activos y teardown autorizado al cierre.
- Criterio de terminación: hito suite_ok alcanzado con la suite completa en
  verde.

## T12 — Cliente Axios y servicios de auth

- Objetivo: integrar el frontend con la API de autenticación y el esquema
  CSRF aprobado.
- Hacer: `withCredentials: true`; funciones register, login, logout, me y
  requestCsrfToken; tipos de auth; custodia en memoria del token CSRF con
  ámbito y expiración; inyección de `X-CSRF-Token`; verificación previa de
  vigencia antes de operaciones de escritura; reintento único solo ante
  `code=CSRF_INVALID`, sin reintentos ante ROLE_FORBIDDEN,
  SESSION_ALREADY_ACTIVE ni otros estados, y sin reintentar descargas ni
  flujos blob; interceptor 401 que limpia sesión y conduce a `/login`.
- Archivos: modificar `frontend/src/services/api.ts`.
- Previas: T6.
- Verificación: `npm run build` sin errores y verificación manual del
  reintento único y de la ausencia de reintentos ante ROLE_FORBIDDEN.
- Criterio de terminación: cliente de API con sesión y CSRF operativos y
  compilación limpia.

## T13 — Contexto de sesión y coordinación entre pestañas

- Objetivo: estado de sesión y CSRF en memoria con renovación y
  sincronización entre pestañas.
- Hacer: `AuthContext` con estado de sesión (usuario autenticado, cargando),
  custodia del token CSRF, su scope y su expires_at; temporizador de
  renovación con margen de 2 minutos que llama a `/auth/csrf` sin reemitir
  el JWT; consulta a `/auth/me` cuando una renovación devuelva
  scope=preauth con sesión marcada como autenticada, conservando la sesión
  si sigue vigente o limpiándola y redirigiendo a `/login` si está vencida;
  BroadcastChannel `sabi-csrf` que difunde token, scope y expiración a las
  demás pestañas y un mensaje de limpieza en el logout; prohibición de
  localStorage y sessionStorage.
- Archivos: crear `frontend/src/context/AuthContext.tsx`.
- Previas: T12.
- Verificación: `npm run build` y recorrido manual de renovación, sesión
  vencida y dos pestañas operables, sin tokens en almacenamiento web.
- Criterio de terminación: contexto operativo con renovación y sincronización
  verificadas.

## T14 — Componentes, páginas y protección de rutas

- Objetivo: vistas públicas de acceso y registro y guardas de navegación.
- Hacer: `AuthLayout` de dos paneles responsivo con el logo existente y la
  paleta azul marino, turquesa, verde y blanco; `Input` y `Button`
  reutilizables con estados normal, carga, error y deshabilitado; páginas
  Login y Register con validaciones aprobadas (nombre, correo,
  contraseña con política y confirmación en el cliente), mensajes S/E,
  errores en línea y toasts; `ProtectedRoute`; rutas públicas `/login` y
  `/register` con redirección al panel cuando existe sesión activa; `/admin`
  restringido visualmente a administrador con redirección y mensaje E-7
  para otros roles, siendo la barrera efectiva la del backend; `Layout`
  con sesión activa y botón de logout; estilos en `index.css`.
- Archivos: crear `frontend/src/components/auth/AuthLayout.tsx`; crear
  `frontend/src/components/auth/Input.tsx`; crear
  `frontend/src/components/auth/Button.tsx`; crear
  `frontend/src/pages/Login.tsx`; crear `frontend/src/pages/Register.tsx`;
  crear `frontend/src/components/ProtectedRoute.tsx`; modificar
  `frontend/src/App.tsx`; modificar `frontend/src/components/Layout.tsx`;
  modificar `frontend/src/index.css`.
- Previas: T13.
- Verificación: `npm run build` y recorrido manual completo: login →
  navegación → logout, redirecciones de sesión activa, `/admin` con E-7
  para roles no autorizados y vencimiento de sesión con regreso a
  `/login`.
- Criterio de terminación: vistas y guardas operativas con compilación
  limpia y recorrido manual aprobado.

## T15 — Variables en docker-compose

- Objetivo: dejar el despliegue de referencia alineado con la configuración
  de autenticación.
- Hacer: pasar al servicio backend `SECRET_KEY`, `COOKIE_SECURE` y orígenes
  permitidos, manteniendo docker-compose solo como referencia de despliegue,
  sin usar el contenedor PostgreSQL en desarrollo local.
- Archivos: modificar `docker-compose.yml`.
- Previas: T2.
- Verificación: revisión del archivo; sin ejecución local de Docker por
  decisión aprobada.
- Criterio de terminación: variables de seguridad presentes en la
  definición de despliegue.

## T16 — Verificación final

- Objetivo: comprobar el módulo completo contra requirements y design.
- Hacer: ejecutar el orquestador completo de pruebas sobre la base aislada
  (las cuatro fases en orden, con teardown autorizado); compilar el
  frontend; completar el recorrido manual del frontend (login, navegación,
  logout, redirecciones, renovación de CSRF, dos pestañas, reintento único,
  `/admin`, ausencia de tokens en almacenamiento web); repetir la medición
  de rendimiento autenticado y compararla con la línea base de T1 con el
  criterio p95 posterior ≤ p95 de referencia + max(20 % del p95 de
  referencia, 50 ms) por endpoint, en idénticas rutas, parámetros, datos y
  condiciones; confirmar que `sabi_db` solo presenta la migración aprobada
  con los tres usuarios intactos cuando esa aplicación haya sido autorizada,
  y presentar el informe de cierre.
- Archivos: ninguno nuevo; informe de cierre en la conversación.
- Previas: T1 a T15.
- Verificación: resultados de pruebas, compilación, comparación de
  rendimiento y verificación de datos presentados juntos.
- Criterio de terminación: todas las verificaciones en verde y sin efectos
  no aprobados sobre `sabi_db`.
