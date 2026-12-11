# SABI — Diseño del módulo de autenticación

## 1. Contexto y alcance

Este diseño extiende SABI con autenticación y control de acceso: registro
público, inicio de sesión, sesión persistente, consulta de sesión actual,
cierre de sesión y permisos diferenciados por rol. No reemplaza ni reorganiza
la arquitectura existente: conserva todos los archivos, routers, servicios,
páginas y componentes actuales, y añade piezas nuevas según el inventario
del steering (`structure.md`).

Decisiones aprobadas que gobiernan este diseño:
- Sesión transportada por cookie HttpOnly que contiene un JWT firmado con
  PyJWT (HS256), vigente 60 minutos sin renovación automática.
- Protección CSRF obligatoria desde la primera versión: doble envío firmado
  con cookie HttpOnly, token entregado por JSON con su ámbito y expiración,
  conservado en memoria por React, con renovación automática del token CSRF
  sin renovar el JWT y coordinación entre pestañas mediante BroadcastChannel.
- Hash de contraseñas con la biblioteca bcrypt directamente, rounds = 12.
- `SECRET_KEY` aleatoria de al menos 32 bytes, proveniente de variable de
  entorno, nunca incluida en el código.
- Todos los endpoints privados de los routers actuales exigirán
  autenticación mediante `get_current_user`; los que modifican datos
  exigirán además `require_csrf`.
- Login y registro se rechazan cuando ya existe una sesión JWT válida.
- PostgreSQL canónico: servicio nativo PostgreSQL 18, base existente
  `sabi_db`.
- Registro público con rol inicial obligatorio `bienestar`.
- Roles privilegiados asignados solo mediante procedimiento autorizado.

## 2. Arquitectura del módulo

Tres capas nuevas, todas aditivas sobre la estructura actual:

- Backend / core:
  - `backend/app/core/config.py`: Settings de pydantic-settings. Carga `.env`
    desde la raíz del proyecto. Propiedades: `DATABASE_URL`, `SECRET_KEY`,
    `SESSION_EXPIRATION_MINUTES` (60), `CSRF_TOKEN_EXPIRATION_MINUTES` (10),
    `CSRF_RENEWAL_MARGIN_MINUTES` (2), `BCRYPT_ROUNDS` (12),
    `SESSION_COOKIE_NAME`, `CSRF_COOKIE_NAME`, `COOKIE_SECURE`, `JWT_ISSUER`,
    `JWT_AUDIENCE`, `ALLOWED_ORIGINS`. La ausencia de `DATABASE_URL` o
    `SECRET_KEY` debe impedir el arranque con un error claro, sin recurrir a
    valores por defecto con credenciales.
  - `backend/app/core/security.py`: hash y verificación de contraseñas,
    emisión y decodificación de tokens JWT (incluidos los claims `jti` y
    `token_use`), emisión y verificación de tokens CSRF preauth y
    vinculados a sesión, detección de sesión válida en `GET /auth/csrf`,
    rechazo de login y registro con sesión activa, lectura de cookies,
    dependencias `get_current_user`, `get_current_user_optional`,
    `require_roles` y `require_csrf`, y verificación de origen.
- Backend / dominio:
  - `backend/app/services/auth.py`: lógica de negocio (registrar usuario,
    verificar credenciales, resolver sesión vigente).
  - `backend/app/routers/auth.py`: endpoints HTTP bajo `/api/v1/auth`.
- Frontend:
  - `frontend/src/context/AuthContext.tsx`: estado de sesión, custodia en
    memoria del token CSRF, su ámbito y su expiración, temporizador de
    renovación y canal BroadcastChannel para sincronizar el token CSRF
    entre pestañas.
  - Ampliación de `frontend/src/services/api.ts`: `withCredentials: true`,
    funciones `register`, `login`, `logout`, `me`, `requestCsrfToken`, tipos
    de auth, inyección de la cabecera `X-CSRF-Token`, verificación previa de
    vigencia del token y reintento único ante 403 de CSRF.
  - `frontend/src/components/ProtectedRoute.tsx`: guardas por autenticación
    y rol.
  - `frontend/src/components/auth/AuthLayout.tsx`, `Input.tsx`, `Button.tsx`.
  - `frontend/src/pages/Login.tsx` y `Register.tsx`.

Diagrama de componentes:

    ┌ Frontend (React) ─────────────┐        ┌ Backend (FastAPI) ──────────────┐
    │ Login.tsx / Register.tsx      │        │ routers/auth.py                 │
    │ AuthContext.tsx               │ ─HTTP→ │   │                            │
    │  · sesión (usuario)           │ ←cookies│ services/auth.py               │
    │  · csrf_token + scope + exp   │        │   │                            │
    │  · temporizador de renovación │        │ core/security.py ← core/config │
    │  · BroadcastChannel sabi-csrf │        │   ├ get_current_user          │
    │ api.ts (Axios, withCreds,     │        │   ├ require_csrf              │
    │        X-CSRF-Token, retry)   │        │   └ verify_origin              │
    │ ProtectedRoute.tsx            │        │ database.py (get_db)          │
    │ App.tsx (rutas públicas/      │        │   └→ PostgreSQL sabi_db       │
    │          privadas)            │        └────────────────────────────────┘
    └───────────────────────────────┘

## 3. Endpoints

Endpoints de autenticación, bajo el prefijo existente `/api/v1`, agrupados
en `/api/v1/auth`:

| Método | Ruta           | Autenticación               | CSRF                              | Función                                  |
|--------|----------------|-----------------------------|-----------------------------------|------------------------------------------|
| GET    | /auth/csrf     | pública                     | no aplica                         | Emitir token CSRF según sesión; cookie HttpOnly + JSON con scope. |
| POST   | /auth/register | pública; rechazada si hay sesión válida | obligatoria (preauth)     | Registrar usuario con rol `bienestar`.   |
| POST   | /auth/login    | pública; rechazada si hay sesión válida | obligatoria (preauth)     | Autenticar y emitir cookie de sesión.    |
| GET    | /auth/me       | cookie de sesión            | no aplica                         | Devolver el usuario de la sesión vigente.|
| POST   | /auth/logout   | cookie de sesión, si la hay | obligatoria, según escenario (secc. 9) | Eliminar la cookie de sesión.       |

Todas las respuestas de los endpoints de `/auth` incluyen
`Cache-Control: no-store`, de modo que ningún token CSRF ni dato de sesión
quede en cachés de navegador o intermediarios.

Endpoints públicos sin autenticación: `/health`, la documentación
(`/api/docs`, `/api/redoc`, `/api/openapi.json`) y los endpoints de
autenticación listados arriba.

Endpoints privados existentes: los de los routers vigentes (`actividades`,
`dimensiones`, `catalogs`, `indicadores`, `reportes`, `intelligence`).
Requisitos por método:
- GET: autenticación obligatoria (`get_current_user`), sin CSRF.
- POST, PUT, PATCH, DELETE: autenticación obligatoria y validación CSRF
  obligatoria (`require_csrf`), según la sección 11.

Cuerpos de entrada:
- `register`: `{ nombre, correo, password }`. El rol no es campo de entrada.
- `login`: `{ correo, password }`.

Respuestas de salida (`UsuarioOut`): `id`, `nombre`, `correo`, `rol`. La
columna `password_hash` nunca aparece en ninguna respuesta de la API, en
ningún endpoint, incluyendo errores y logs.

## 4. Flujo de registro

    Navegador      Register.tsx        api.ts register()   POST /auth/register        PostgreSQL
      │                │                    │                   │                      │
      │ abrir /register│                    │                   │                      │
      │───────────────>│ ¿sesión activa? sí → redirigir al panel (secc. 6)            │
      │                │ GET /auth/csrf     │                   │                      │
      │                │───────────────────>│──────────────────>│ sin sesión JWT válida│
      │                │                    │                   │ emite token preauth   │
      │                │                    │                   │ Set-Cookie csrf       │
      │                │                    │                   │ HttpOnly Path=/api/v1 │
      │                │                    │                   │ Cache-Control:no-store│
      │                │                    │<──────────────────│ 200 {csrf_token,     │
      │                │                    │                   │     scope:"preauth",  │
      │                │                    │                   │     expires_at}       │
      │                │<───────────────────│                   │                      │
      │                │ guarda token, scope y expiración en memoria (AuthContext)     │
      │                │ y difunde por BroadcastChannel                             │
      │ submit         │                    │                   │                      │
      │───────────────>│ validar en cliente │                   │                      │
      │                │ (nombre, correo,   │                   │                      │
      │                │  contraseña,       │                   │                      │
      │                │  límite 72 bytes)  │                   │                      │
      │                │───────────────────>│ POST JSON         │                      │
      │                │                    │  + X-CSRF-Token   │                      │
      │                │                    │──────────────────>│ Pydantic valida      │
      │                │                    │                   │ origen permitido      │
      │                │                    │                   │ rechazo si sesión    │
      │                │                    │                   │ válida (secc. 6)      │
      │                │                    │                   │ CSRF preauth (secc.10)│
      │                │                    │                   │ ¿existe correo? ───>│ SELECT
      │                │                    │                   │ hash bcrypt(12)      │
      │                │                    │                   │ INSERT rol=bienestar>│
      │                │                    │<──────────────────│ 201 UsuarioOut      │
      │                │<───────────────────│                   │                      │
      │                │ toast de éxito y redirección a /login  │                      │

Reglas:
- El servicio fija el rol `bienestar`; ninguna entrada del cliente puede
  asignar `coordinador` ni `administrador`.
- Correo normalizado a minúsculas antes de verificar unicidad.
- Correo duplicado responde 409 con mensaje claro, sin revelar más datos.

## 5. Flujo de inicio de sesión

    Navegador      Login.tsx        api.ts login()    POST /auth/login            PostgreSQL
      │              │                   │                  │                        │
      │ abrir /login│                   │                  │                        │
      │─────────────>│ ¿sesión activa? sí → redirigir al panel (secc. 6)            │
      │              │ GET /auth/csrf    │                  │                        │
      │              │──────────────────>│─────────────────>│ sin sesión JWT válida │
      │              │                   │                  │ emite token preauth    │
      │              │                   │                  │ Set-Cookie csrf        │
      │              │                   │                  │ HttpOnly Path=/api/v1   │
      │              │                   │                  │ Cache-Control:no-store │
      │              │                   │<─────────────────│ 200 {csrf_token,      │
      │              │                   │                  │     scope:"preauth",   │
      │              │                   │                  │     expires_at}        │
      │              │<──────────────────│                  │                        │
      │              │ guarda token, scope y expiración en memoria y difunde por       │
      │              │ BroadcastChannel                                     │
      │ submit       │                   │                  │                        │
      │─────────────>│ validación cliente│                  │                        │
      │              │──────────────────>│ POST credenciales │                        │
      │              │                   │  + X-CSRF-Token  │                        │
      │              │                   │─────────────────>│ Pydantic valida        │
      │              │                   │                  │ origen permitido       │
      │              │                   │                  │ rechazo si sesión      │
      │              │                   │                  │ válida (secc. 6)      │
      │              │                   │                  │ CSRF preauth (secc.10)│
      │              │                   │                  │ SELECT por correo ───>│
      │              │                   │                  │<──── usuario ──────────│
      │              │                   │                  │ ¿password_hash existe? │
      │              │                   │                  │ bcrypt.checkpw        │
      │              │                   │                  │ emitir JWT (HS256)    │
      │              │                   │                  │ sub, jti, iat, exp,   │
      │              │                   │                  │ iss, aud, token_use   │
      │              │                   │                  │ emitir CSRF vinculado │
      │              │                   │                  │ al jti (cookie HttpOnly│
      │              │                   │                  │ + JSON con scope)     │
      │              │                   │                  │ Set-Cookie sesión     │
      │              │                   │                  │ HttpOnly Path=/api/v1  │
      │              │                   │<─────────────────│ 200 UsuarioOut +      │
      │              │                   │                  │ {csrf_token,          │
      │              │                   │                  │  scope:"sesion",      │
      │              │                   │                  │  expires_at}          │
      │              │<───────────────────│                  │                        │
      │              │ AuthContext guarda usuario, token CSRF, scope y expiración;    │
      │              │ difunde por BroadcastChannel; inicia temporizador; /          │

Particularidad de los usuarios existentes: los tres usuarios semilla no tienen
`password_hash`. Un intento de login con esas cuentas responde el mismo 401
genérico que una contraseña incorrecta, y el flujo administrativo de la
sección 17 es el único mecanismo para habilitarlas.

## 6. Login y registro con sesión activa

Regla de coexistencia: los flujos de acceso se comportan según exista o no
una sesión JWT válida.

Frontend:
- Al abrir `/login` o `/register`, React consulta su estado de sesión y, si
  el usuario está autenticado con sesión vigente, redirige al panel
  principal sin mostrar el formulario.

Backend:
- `POST /auth/login` y `POST /auth/register` detectan la cookie de sesión:
  si el JWT es válido (firma, `exp`, `iss`, `aud`, `token_use=session`) y
  corresponde a un usuario existente, rechazan la solicitud con 403 y un
  mensaje claro de que ya existe una sesión activa, sin ejecutar lógica de
  registro ni de verificación de credenciales y sin revelar el estado de
  otras cuentas.
- Cuando la sesión está ausente, vencida o inválida, se permite el flujo
  normal de preautenticación descrito en las secciones 4, 5 y 10.4. En
  particular, un JWT vencido no bloquea el login: el usuario vuelve a
  autenticarse con normalidad.

## 7. Manejo de sesiones y cookies

- La cookie de sesión transporta el JWT con estos atributos, fijados por
  configuración:
  - Nombre: `SESSION_COOKIE_NAME` (valor por defecto `sabi_session`).
  - `HttpOnly`: el JavaScript del navegador nunca puede leer el token.
  - `SameSite=Lax`.
  - `Secure` activado en producción con HTTPS; desactivado únicamente en
    desarrollo local sobre HTTP, controlado por `COOKIE_SECURE` proveniente
    del entorno.
  - `Path=/api/v1`: la cookie viaja a las rutas de autenticación y a los
    endpoints privados de actividades, coberturas, indicadores, informes,
    intelligence y catálogos.
  - Vigencia de la cookie y del token: `SESSION_EXPIRATION_MINUTES = 60`.
- Logout: `POST /auth/logout` responde con `Set-Cookie` que elimina la
  cookie usando exactamente el mismo nombre, `Path=/api/v1`, `SameSite=Lax`,
  `Secure` según entorno y `Max-Age=0`. Los escenarios de logout se definen
  en la sección 9.
- Vigencia y expiración: no hay renovación automática del JWT. Cuando el
  token expira, toda solicitud protegida responde 401; el frontend limpia el
  estado de sesión y solicita iniciar sesión nuevamente. El token CSRF sí se
  renueva automáticamente sin renovar el JWT, según la sección 10.3.
- Limitación documentada de forma explícita: eliminar la cookie no revoca
  una copia previamente obtenida del JWT. El token sigue siendo aceptado
  por el backend hasta su expiración; no existe revocación inmediata en
  este diseño y no se afirmará que la hay. Un mecanismo adicional (por
  ejemplo, lista de revocación con `jti`) queda fuera del alcance de esta
  primera versión.

## 8. Cookies de CSRF

- La cookie CSRF de nombre `CSRF_COOKIE_NAME` (valor por defecto
  `sabi_csrf`) se configura con `HttpOnly=True`, `SameSite=Lax`, `Secure`
  según `COOKIE_SECURE` y `Path=/api/v1`.
- El navegador la envía automáticamente en cada solicitud al ámbito
  `/api/v1` por `withCredentials: true`; React nunca la lee.
- La copia utilizable por el cliente es exclusivamente la entregada por
  `GET /auth/csrf` y `/auth/login` en el cuerpo JSON, conservada en memoria
  del proceso de React (estado del `AuthContext`) y sincronizada entre
  pestañas por BroadcastChannel, y enviada por Axios en la cabecera
  `X-CSRF-Token` en toda operación que modifica datos.
- Prohibiciones expresas del diseño: no se usa `document.cookie`, ni
  `localStorage`, ni `sessionStorage` para obtener o almacenar el token CSRF.
- El backend valida que el valor de la cookie HttpOnly coincida exactamente
  con la cabecera `X-CSRF-Token` y con un token firmado vigente del ámbito
  correcto y, cuando corresponde, vinculado al `jti` de la sesión.

## 9. Cierre de sesión: dos escenarios definidos

Escenario A — sesión válida:
1. La cookie de sesión contiene un JWT válido (firma, `exp`, `iss`, `aud`,
   `token_use=session`).
2. El backend valida el token CSRF vinculado al `jti` de esa sesión, con
   cookie HttpOnly y cabecera `X-CSRF-Token` coincidentes y vigencia vigente.
3. Responde 200 con dos cabeceras `Set-Cookie` de `Max-Age=0`: una para la
   cookie de sesión y otra para la cookie CSRF, cada una con el mismo
   nombre, `Path=/api/v1`, `SameSite=Lax` y `Secure` de emisión.

Escenario B — sesión ausente, vencida o inválida:
1. No hay cookie de sesión, o el JWT está vencido o es inválido.
2. Se exige un token CSRF preauth vigente: el frontend solicita uno nuevo a
   `GET /auth/csrf` (que, al no detectar sesión válida, emite preauth) o
   utiliza el que ya conserva en memoria si sigue vigente, y lo presenta en
   `X-CSRF-Token` junto con la cookie HttpOnly correspondiente.
3. La operación se acepta exclusivamente para limpiar las cookies: el
   backend elimina la cookie de sesión y la cookie CSRF, sin acceder a
   recursos ni a información protegida, sin consultar datos de usuario y
   sin distinguir en la respuesta si había sesión previa.
4. Responde 200 con mensaje genérico de cierre de sesión.

En ambos escenarios, una falla de CSRF responde 403 y un logout sin token
CSRF válido no se ejecuta. El efecto del endpoint se limita siempre a la
limpieza de cookies.

## 10. Protección CSRF (obligatoria desde la primera versión)

Mecanismo general: doble envío firmado (double-submit) con cookie HttpOnly y
copia en memoria entregada por JSON, con dos variantes de token y renovación
automática coordinada entre pestañas.

### 10.1 Emisión según estado de sesión y respuesta con ámbito

`GET /api/v1/auth/csrf`:
- Detecta si existe una sesión JWT válida decodificando la cookie de sesión
  con verificación de firma, `exp`, `iss`, `aud` y `token_use=session`.
- Si la sesión es válida, emite un token CSRF vinculado al `jti` actual de
  esa sesión (ámbito `scope=sesion`).
- Si no existe sesión válida (ausente, vencida o inválida), emite un token
  de preautenticación (ámbito `scope=preauth`).
- En ambos casos: establece la cookie CSRF HttpOnly con el valor exacto del
  token, y devuelve en el cuerpo JSON los campos `csrf_token` (el token),
  `scope` (`"preauth"` o `"sesion"`) y `expires_at` (fecha y hora de
  expiración), con `Cache-Control: no-store`.
- Cada llamada emite un token nuevo; la cookie y el token anterior quedan
  sustituidos.

Recepción en el frontend y verificación de coherencia:
- Tras una renovación, si la respuesta trae `scope="preauth"` mientras el
  `AuthContext` considera que el usuario está autenticado, React consulta
  `GET /auth/me`: si la sesión sigue vigente, conserva la sesión y descarta
  la anomalía del ámbito; si la sesión está vencida o ausente, limpia el
  estado de sesión y redirige a `/login`.

### 10.2 CSRF vinculado a la sesión (usuarios autenticados)

- El JWT de sesión incluye un claim `jti`: identificador aleatorio
  criptográfico (mínimo 16 bytes) único por sesión, y un claim
  `token_use=session` que fija su propósito.
- El token CSRF se firma con HS256 usando `SECRET_KEY`; la firma del propio
  token garantiza la integridad de sus claims, por lo que no se calcula ni
  verifica ningún MAC adicional. Sus claims exactos son: `jti` (el mismo
  identificador de la sesión a la que está vinculado), `iat`, `exp` corto
  (`CSRF_TOKEN_EXPIRATION_MINUTES = 10`), `scope=sesion` y
  `token_use=csrf`.
- Toda operación POST, PUT, PATCH o DELETE autenticada por cookie verifica,
  en conjunto y sin excepción:
  1. Firma HS256 del token CSRF recibido en `X-CSRF-Token`.
  2. Coincidencia del `jti` del token CSRF con el `jti` del JWT de la
     cookie de sesión.
  3. Coincidencia exacta entre la cookie CSRF HttpOnly y la cabecera.
  4. Expiración vigente del token CSRF.
  5. Coincidencia del propósito y el ámbito del token con el endpoint
     solicitado: `token_use=csrf` y `scope=sesion`. Todo token cuyo
     propósito o ámbito no corresponda al endpoint solicitado se rechaza
     con 403.
  Cualquier fallo responde 403 con mensaje genérico.

### 10.3 Renovación automática del token CSRF sin renovar el JWT

- El backend entrega en el JSON de `GET /auth/csrf` y de `/auth/login` el
  ámbito y la fecha de expiración del token CSRF.
- React conserva en memoria el token, su ámbito y su expiración en el
  `AuthContext` y controla un temporizador que solicita un token nuevo
  antes de que expire, con un margen de `CSRF_RENEWAL_MARGIN_MINUTES`
  (2 minutos por defecto, sobre una vigencia de 10).
- La renovación llama a `GET /auth/csrf`, que detecta la sesión JWT vigente
  y emite un token nuevo vinculado al mismo `jti`; el JWT no se reemite, no
  se extiende su `exp` y la sesión mantiene su vencimiento original de 60
  minutos.
- Si la renovación devuelve `scope="preauth"` con el usuario marcado como
  autenticado, se aplica la verificación de `GET /auth/me` descrita en
  10.1: sesión confirmada se conserva; sesión vencida se limpia y se
  redirige a `/login`.
- Ante errores transitorios en la renovación, se reintenta con retroceso
  simple; si el token en memoria expira sin renovación exitosa, la siguiente
  operación que modifica datos recibe 403 y el frontend aplica el reintento
  único de la sección 10.6.

### 10.4 CSRF de preautenticación (login y registro)

- El token preauth se firma con HS256 usando `SECRET_KEY`; la firma del
  propio token garantiza la integridad de sus claims. Sus claims exactos
  son: un nonce aleatorio criptográfico de mínimo 16 bytes, `iat`, `exp`
  corto (10 minutos), `scope=preauth` y `token_use=csrf`. La misma respuesta
  establece la cookie CSRF HttpOnly con ese valor exacto.
- El POST de login o registro, cuando no existe sesión JWT válida, se acepta
  únicamente cuando concurren:
  1. Una cookie CSRF HttpOnly presente, establecida por el servidor en la
     llamada previa a `GET /auth/csrf`.
  2. Una cabecera `X-CSRF-Token` idéntica al valor de esa cookie y al token
     firmado entregado por JSON.
  3. Un token con firma válida, `scope=preauth`, `token_use=csrf`, nonce
     interno y vigencia no vencida.
  4. Validación de origen superada (10.7).
- Regla expresa de seguridad: no se acepta un token CSRF preauth por el
  solo hecho de tener firma válida y vigencia vigente. Deben concurrir la
  cookie emitida por el servidor, la cabecera idéntica y la validación de
  origen; un token válido presentado sin la cookie correspondiente o desde
  un origen no permitido se rechaza con 403.
- Tras un login exitoso, el token preauth queda descartado: la respuesta
  entrega un nuevo token CSRF vinculado al `jti`, tanto en cookie HttpOnly
  como en el cuerpo JSON con `scope="sesion"` y `expires_at`, y el frontend
  reemplaza el token en memoria, difunde el cambio por BroadcastChannel y
  reinicia su temporizador de renovación.
- El ámbito exigido en login y registro depende del estado de la sesión:
  sin sesión JWT válida se exige `scope=preauth`; con sesión válida se exige
  `scope=sesion` vinculado al `jti` actual de esa sesión. Todo token cuyo
  ámbito no corresponda al estado de la sesión se rechaza con 403
  CSRF_INVALID. Con CSRF válido y sesión activa, login y registro responden
  403 con código SESSION_ALREADY_ACTIVE, sin verificar credenciales ni
  crear registros. En el resto de operaciones autenticadas, los tokens
  `scope=preauth` se rechazan con 403 CSRF_INVALID: el ámbito y el
  propósito forman parte de los claims firmados y se verifican en cada
  solicitud.

### 10.5 Aplicación efectiva en los routers: dependencia `require_csrf`

- Se implementa una única dependencia compartida `require_csrf` en
  `backend/app/core/security.py` que ejecuta la verificación completa
  (firma, ámbito y propósito, vinculación al `jti` cuando hay sesión,
  coincidencia cookie ↔ cabecera, vigencia y origen).
- Aplicación obligatoria:
  - `POST /auth/register`, `POST /auth/login` y `POST /auth/logout` usan la
    variante preauth o de sesión según el escenario (secciones 6, 9 y
    10.4).
  - Todos los endpoints POST, PUT, PATCH y DELETE de los routers vigentes
    (`actividades`, `dimensiones`, `catalogs`, `indicadores`, `reportes`,
    `intelligence`) incorporan `Depends(require_csrf)` además de
    `Depends(get_current_user)`.
  - Los endpoints GET privados de esos routers requieren autenticación,
    pero no CSRF.
- El cambio en los routers se limita a agregar los parámetros de
  dependencia: no se modifica la lógica de negocio, las rutas, los códigos
  de respuesta ni los esquemas actuales de esos módulos.

### 10.6 Coordinación entre pestañas y reintento único

Problema que resuelve: cada renovación del token CSRF sustituye la cookie
HttpOnly a nivel del navegador; si una pestaña renueva el token, la copia en
memoria de otra pestaña queda desincronizada y sus operaciones de escritura
fallarían con 403.

Sincronización entre pestañas:
- El frontend usa un BroadcastChannel de nombre `sabi-csrf`, restringido por
  el propio navegador al mismo origen.
- Cuando una pestaña obtiene un token CSRF nuevo (por renovación
  automática, por login o por reintento), publica en el canal el token, su
  `scope` y su `expires_at`; las demás pestañas del mismo origen reciben el
  mensaje y actualizan su copia en memoria y su temporizador, evitando que
  una renovación invalide el token de otra pestaña.
- En el logout, la pestaña que lo ejecuta difunde un mensaje de limpieza de
  sesión y de token CSRF para que las demás pestañas descarten su estado.
- Prohibición expresa: el BroadcastChannel transporta el token solo entre
  contextos del mismo origen en memoria; no se usa `localStorage` ni
  `sessionStorage` para guardar tokens en ningún caso.

Comprobación previa y reintento en Axios:
- Antes de cada operación de escritura, Axios comprueba que exista en
  memoria un token CSRF vigente (no vencido y del ámbito esperado); si no
  existe o está vencido, solicita uno nuevo a `GET /auth/csrf` antes de
  enviar la solicitud.
- Si una operación de escritura recibe 403 por desincronización de CSRF,
  Axios renueva el token mediante `GET /auth/csrf` y reintenta la
  operación una única vez. No se realizan segundos reintentos ni reintentos
  ante otros códigos de error.
- La seguridad del reintento se garantiza porque el backend valida CSRF en
  la dependencia, antes de ejecutar cualquier lógica de negocio: un 403 de
  CSRF implica que la operación no se ejecutó y no produjo efectos en la
  base de datos. Aun así, no se reintentan solicitudes marcadas como no
  seguras para reintentar (descargas de archivos y operaciones en flujo
  `blob`); ante la duda, la operación falla y el usuario la vuelve a
  disparar.

### 10.7 Validación de origen

- Para toda operación que modifica datos, el backend comprueba la cabecera
  `Origin` y, como respaldo, `Referer`, contra la lista `ALLOWED_ORIGINS`
  de la configuración.
- Solicitudes sin origen verificable (sin `Origin` ni `Referer`, típicos de
  clientes de línea de comandos o pruebas): se aceptan solo si presentan un
  par CSRF completo y válido (cookie HttpOnly + cabecera idénticas + firma
  + ámbito y propósito correctos y, cuando aplica, vinculación al `jti`);
  en caso contrario se rechazan con 403.

## 11. Protección de los endpoints existentes

- Autenticación: todos los endpoints privados de los routers vigentes
  (`actividades`, `dimensiones`, `catalogs`, `indicadores`, `reportes`,
  `intelligence`), sin distinción de método, requieren
  `Depends(get_current_user)`. La dependencia se añade como parámetro
  adicional en cada endpoint privado; no se refactoriza la lógica de
  negocio ni se cambian rutas, respuestas o esquemas.
- CSRF: los endpoints POST, PUT, PATCH y DELETE de esos routers exigen
  además `Depends(require_csrf)`; los GET privados no.
- Conservan excepción de autenticación: los endpoints públicos de
  autenticación (`/auth/csrf`, `/auth/register`, `/auth/login`,
  `/auth/logout` según sus escenarios), `/health` y la documentación
  (`/api/docs`, `/api/redoc`, `/api/openapi.json`).
- Sin cookie de sesión válida, los endpoints privados responden 401 con
  mensaje genérico. Con sesión válida pero CSRF ausente o inválido, los
  endpoints de escritura responden 403. Con sesión y CSRF válidos,
  responden igual que hoy.
- Los permisos específicos por rol para estos endpoints permanecen como
  PROPUESTA PENDIENTE DE APROBACIÓN en `requirements.md`. En esta fase solo
  se exige autenticación y CSRF; ningún endpoint recibe restricción
  adicional de rol y no se inventa la matriz de permisos.

## 12. Consulta del usuario vigente en cada solicitud protegida

La dependencia `get_current_user`:
1. Lee la cookie de sesión y decodifica el JWT con `SECRET_KEY` (HS256),
   validando firma, `exp`, `iss`, `aud` y `token_use=session`; cualquier
   fallo produce 401.
2. Con el `sub` del token consulta al usuario actual en PostgreSQL y obtiene
   su nombre, correo y rol vigentes directamente de la base. El JWT no
   contiene datos de identidad ni de rol.
3. Comprueba que el usuario existe; en caso contrario responde 401.
4. Devuelve la entidad `Usuario` con los datos vigentes a la ruta.

Por diseño, cualquier cambio de rol en la base se refleja en la siguiente
solicitud protegida, sin depender de un rol anterior almacenado en el
token. `require_roles(*roles)` envuelve `get_current_user` y responde 403
cuando el rol vigente no está entre los permitidos. La autorización siempre
reside en el backend; el frontend solo refleja permisos.

`get_current_user_optional` es la variante que devuelve `None` sin lanzar
401; la usan `GET /auth/csrf` (para decidir entre token de sesión y
preauth), `POST /auth/login` y `POST /auth/register` (para detectar sesión
activa y rechazar) y `POST /auth/logout` (para operar en el escenario B de
la sección 9).

## 13. Seguridad de contraseñas

- Hash con la biblioteca bcrypt directamente, cost factor 12. La sal la
  genera bcrypt y queda incluida en el propio hash almacenado.
- Validación del límite de bcrypt: la contraseña se valida como bytes UTF-8
  y se rechaza explícitamente si supera 72 bytes, respondiendo un error de
  validación claro. No se permite el truncamiento silencioso de contraseñas
  más largas.
- Verificación con `bcrypt.checkpw` sobre el hash almacenado.
- Las contraseñas nunca se registran en logs ni viajan en respuestas.
- El login responde un único mensaje genérico ante usuario inexistente,
  usuario sin contraseña configurada y contraseña incorrecta.

## 14. Tokens JWT

- Biblioteca PyJWT, algoritmo HS256.
- Claims exactos: `sub` (identificador del usuario convertido a cadena),
  `jti` (identificador aleatorio único de la sesión), `iat` (emisión),
  `exp` (expiración), `iss` (emisor, desde `JWT_ISSUER`), `aud` (audiencia,
  desde `JWT_AUDIENCE`) y `token_use=session`, que fija el propósito del
  token. No se incluyen `correo` ni `rol`: el backend obtiene nombre,
  correo y rol actuales directamente de PostgreSQL en cada solicitud
  protegida.
- Firma con `SECRET_KEY`: valor aleatorio de al menos 32 bytes, provisto por
  variable de entorno en `.env`. Nunca se incluye en el código, en logs ni
  en respuestas; `.env.example` documenta la clave con un valor de
  marcación, no un secreto real.
- Decodificación con verificación de firma, `exp`, `iss`, `aud`, `jti`
  presente y `token_use=session`. Se rechaza con 401 todo token cuyo
  propósito no sea de sesión (por ejemplo, un token CSRF presentado como
  cookie de sesión) o cuya audiencia o emisor no coincidan.
- El JWT no se renueva: su vigencia es de 60 minutos y la expiración
  conduce a un nuevo inicio de sesión. La renovación automática descrita en
  10.3 aplica exclusivamente al token CSRF.

## 15. Validaciones

Registro:
- `nombre`: 1–150 caracteres, sin solo espacios.
- `correo`: formato de correo válido, máximo 150, normalizado a minúsculas.
- `password`: longitud mínima y requisitos definidos en `requirements.md`
  (FASE 3); en bytes UTF-8 no puede superar 72.

Login:
- `correo` y `password` presentes y con formato válido.

Todas las validaciones se definen en esquemas Pydantic y se replican en el
cliente únicamente como mejora de experiencia; el backend revalida siempre.

## 16. Manejo de errores

| Código | Situación                                                | Tratamiento en el frontend            |
|--------|----------------------------------------------------------|----------------------------------------|
| 409    | Correo ya registrado                                     | Error en línea en el campo correo      |
| 401    | Credenciales inválidas, token ausente, vencido o inválido| Toast y limpieza del estado de sesión  |
| 403    | CSRF inválido, origen no permitido, rol insuficiente o sesión ya activa en login/registro | Toast y acción acorde al caso |
| 422    | Validación de formulario                                 | Error en línea del campo correspondiente|
| 500    | Error interno                                            | Toast genérico sin detalles técnicos  |

Los mensajes exactos, en español y comprensibles para el usuario, se fijan
como criterios verificables en `requirements.md`.

## 17. Configuración inicial de la cuenta administradora

Los tres usuarios existentes no reciben contraseñas automáticas ni se
modifican sus datos personales. Se implementará un comando administrativo
local, sujeto a aprobación previa en tasks.md:

- `python -m app.set_password` dentro de `backend/`.
- Solicita el correo de la cuenta y la contraseña mediante `getpass`, por
  lo que la contraseña nunca aparece en pantalla, no se imprime y no se
  recibe como argumento visible de terminal.
- Verifica que el usuario existe en `sabi_db`, calcula el hash bcrypt y
  ejecuta `UPDATE usuarios SET password_hash = ... WHERE correo = ...`,
  tocando únicamente esa columna y esa fila.
- Con él se habilita primero la cuenta `administrador`; la gestión del resto
  de cuentas quedará disponible después para el módulo de administración.

## 18. Persistencia y migración

Migración única de Alembic, reversible, presentada y aprobada antes de
ejecutarse, sobre la tabla `usuarios` existente en `sabi_db`:

- Upgrade:
  `ALTER TABLE usuarios ADD COLUMN password_hash VARCHAR(255) NULL`.
- Downgrade:
  `ALTER TABLE usuarios DROP COLUMN password_hash`.
  Impacto documentado: el downgrade provoca la pérdida de los hashes creados
  después del upgrade; los registros de usuario, su nombre, correo y rol no
  se pierden, pero todas las cuentas quedan sin contraseña hasta que se
  ejecute de nuevo `set_password`.

No se agrega ninguna otra columna; en particular, `activo` queda
expresamente fuera de esta primera migración y la posibilidad de desactivar
usuarios se evaluará en un diseño posterior.

Compatibilidad: ningún módulo vigente lee ni escribe `usuarios`, por lo que
añadir una columna nula no afecta actividades, coberturas, indicadores,
informes ni intelligence. El modelo SQLAlchemy `Usuario` se actualiza en
espejo (`password_hash = Column(String(255), nullable=True)`) sin alterar las
columnas actuales. El `id` de la tabla usa `GENERATED BY DEFAULT AS IDENTITY`
y la migración no lo toca. `db/init.sql` no se ejecuta sobre la base
existente y `Base.metadata.create_all()` no se usa como mecanismo de
actualización del esquema.

## 19. Control de roles

Roles vigentes: `bienestar`, `coordinador`, `administrador`. Reglas ya
aprobadas: registro público solo produce `bienestar`; los roles privilegiados
se asignan por procedimiento autorizado; el backend consulta el rol vigente
en PostgreSQL en cada solicitud protegida.

La matriz de permisos por vista y endpoint queda como PROPUESTA PENDIENTE DE
APROBACIÓN en `requirements.md` (FASE 3). El presente diseño define el
mecanismo (`require_roles`) pero no fija permisos definitivos para
`bienestar`, `coordinador` ni `administrador`. En esta fase, las rutas del
frontend existentes se protegen con autenticación (cualquier rol
autenticado puede navegarlas) y los endpoints privados de los módulos
existentes exigen sesión y, en escritura, CSRF, sin restricción adicional
de rol.

## 20. Diseño visual responsivo

- `AuthLayout` de dos paneles: a la izquierda el logo existente, el nombre
  SABI y la paleta azul marino, turquesa, verde y blanco tomada de
  `index.css` y del logo; a la derecha el formulario.
- En pantallas pequeñas colapsa a una sola columna con el logo compacto.
- `Input` y `Button` reutilizables con estados normal, carga, error y
  deshabilitado; errores en línea junto al campo y mensajes globales vía
  react-hot-toast, ya presente.
- Accesibilidad básica: etiquetas asociadas, foco visible, contraste de la
  paleta.
- No se reproducen pantallas de referencia no proporcionadas.

## 21. Estrategia de pruebas

Entorno de pruebas aislado (su configuración exacta se presentará y
aprobará antes de utilizarse): una base de datos PostgreSQL separada de
`sabi_db`, creada solo para la suite, con el esquema aplicado por las mismas
migraciones de Alembic. Ninguna prueba de integración escribe en la base
real `sabi_db`.

Casos del backend (pytest + httpx contra la app):
1. Registro válido crea usuario con rol `bienestar`.
2. Registro con correo duplicado responde 409.
3. Registro con contraseña inválida o mayor a 72 bytes UTF-8 responde 422.
4. Login correcto devuelve cookie HttpOnly con JWT decodificable y
   `Path=/api/v1`, más el token CSRF vinculado al `jti` en cookie HttpOnly
   y en el cuerpo JSON con `scope=sesion` y `expires_at`.
5. Login con contraseña errónea responde 401 genérico.
6. Login con usuario inexistente responde el mismo 401 genérico.
7. `/auth/me` con cookie válida devuelve el usuario sin `password_hash`.
8. `/auth/me` sin cookie, con token vencido o con firma inválida responde
   401.
9. Token JWT expirado responde 401 en toda solicitud protegida; no existe
   renovación automática del JWT.
10. Cambio de rol en la base se refleja en la siguiente solicitud
    protegida.
11. `GET /auth/csrf` sin sesión emite token preauth y responde
    `scope="preauth"`; con sesión válida emite token vinculado al `jti`
    actual y responde `scope="sesion"`; en ambos casos devuelve
    `csrf_token`, `scope` y `expires_at`, fija cookie CSRF HttpOnly
    `Path=/api/v1` y responde `Cache-Control: no-store`.
12. Renovación: llamar dos veces a `GET /auth/csrf` con sesión válida emite
    tokens distintos vinculados al mismo `jti`, y el JWT original permanece
    sin cambios (mismo `exp`).
13. Login y registro presentados con cookie de sesión JWT válida responden
    403 con mensaje claro de sesión activa, sin crear usuario ni verificar
    credenciales.
14. Login presentado con JWT vencido o ausente sigue el flujo normal de
    preautenticación.
15. Logout con sesión válida valida el CSRF vinculado al `jti` y elimina la
    cookie con el mismo nombre, Path, SameSite y Secure de emisión.
16. Logout con sesión ausente, vencida o inválida y token CSRF preauth
    vigente limpia las cookies y no consulta recursos ni datos protegidos.
17. Logout sin token CSRF válido responde 403.
18. CSRF preauth: registro y login exitosos con cookie HttpOnly + cabecera
    idéntica + token firmado `scope=preauth` y `token_use=csrf` vigente +
    origen permitido.
19. CSRF preauth rechazado: token ausente, cabecera distinta de la cookie,
    firma inválida, vigencia vencida o token `scope=sesion` presentado en
    login o registro; en todos los casos responde 403.
20. CSRF preauth rechazado aunque la firma y la vigencia sean válidas,
    cuando falta la cookie emitida por `GET /auth/csrf` o el origen no
    está permitido.
21. CSRF de sesión: operación autenticada aceptada con token firmado,
    vinculado al `jti` del JWT, cookie y cabecera coincidentes y vigencia
    vigente.
22. CSRF de sesión rechazado: token emitido para otra sesión (otro
    `jti`), token `scope=preauth` usado en operación autenticada, cookie o
    cabecera ausentes o distintas, o token vencido; responde 403.
23. Un 403 de CSRF en un endpoint de escritura no produce efectos en la
    base de datos: el conteo de filas de las tablas afectadas permanece
    igual antes y después del intento.
24. Endpoints GET privados de los seis routers responden 401 sin sesión y
    funcionan con sesión válida sin exigir CSRF.
25. Endpoints POST, PUT, PATCH y DELETE de los seis routers responden 401
    sin sesión, 403 con sesión válida pero CSRF ausente o inválido, y
    responden igual que hoy con sesión y CSRF válidos.
26. Operación POST con `Origin` no permitido responde 403.
27. Solicitud sin origen verificable se acepta solo con par CSRF completo y
    válido y se rechaza con 403 sin él.
28. `/health` y la documentación permanecen accesibles sin sesión.
29. Persistencia: tras registro y login, el hash guardado es bcrypt válido y
    distinto de la contraseña en claro.

Verificación del frontend (`npm run build` sin errores, más recorrido
manual):
- login → navegación → logout con estados de carga, error y éxito visibles;
- abrir `/login` y `/register` con sesión activa redirige al panel;
- renovación automática del token CSRF sin renovación del JWT;
- renovación que devuelve `scope="preauth"` con sesión marcada como
  autenticada: la app consulta `/auth/me`, conserva la sesión si sigue
  vigente y, si está vencida, limpia el estado y redirige a `/login`;
- vencimiento de sesión con regreso a `/login`;
- dos pestañas abiertas: la renovación en una mantiene operables las
  escrituras de la otra (BroadcastChannel `sabi-csrf`);
- reintento único ante un 403 de CSRF por desincronización, sin reintentos
  sobre descargas ni segundos intentos;
- ausencia de tokens CSRF en `localStorage` y `sessionStorage`.

## 22. Estructura de archivos afectada y creada

Modificaciones (cada una puntual, presentada y aprobada por separado):
- `backend/requirements.txt`: agregar `python-dotenv`, `bcrypt`, `pyjwt`,
  `pytest`, `httpx`.
- `.env` y `.env.example`: agregar `DATABASE_URL`, `SECRET_KEY`,
  `SESSION_EXPIRATION_MINUTES`, `CSRF_TOKEN_EXPIRATION_MINUTES`,
  `CSRF_RENEWAL_MARGIN_MINUTES`, `COOKIE_SECURE`, `JWT_ISSUER`,
  `JWT_AUDIENCE` y `ALLOWED_ORIGINS` (claves; valores reales solo en
  `.env`, nunca versionados).
- `backend/app/database.py`: cargar `.env` vía la configuración centralizada
  y eliminar el valor por defecto con credenciales embebidas.
- `backend/app/main.py`: registrar el router `auth`; retiro del bloque
  `Base.metadata.create_all()` (no se usa como mecanismo de actualización).
- `backend/app/models.py`: añadir `password_hash` al modelo `Usuario`.
- `backend/app/schemas.py`: añadir esquemas de auth y `UsuarioOut`.
- Routers vigentes (`actividades.py`, `dimensiones.py`, `catalogs.py`,
  `indicadores.py`, `reportes.py`, `intelligence.py`): añadir
  `Depends(get_current_user)` a cada endpoint privado y
  `Depends(require_csrf)` a los endpoints POST, PUT, PATCH y DELETE, sin
  refactorizar su lógica.
- `docker-compose.yml`: pasar `SECRET_KEY`, `COOKIE_SECURE` y orígenes al
  backend.
- `frontend/src/services/api.ts`: `withCredentials`, funciones de auth,
  custodia en memoria del token CSRF con ámbito y expiración, inyección de
  `X-CSRF-Token`, verificación previa de vigencia, reintento único ante
  403 de CSRF, temporizador de renovación, interceptor 401, tipos de auth.
- `frontend/src/App.tsx`: rutas públicas (`/login`, `/register`) y privadas
  envueltas por `ProtectedRoute`, con redirección al panel cuando hay
  sesión activa.
- `frontend/src/components/Layout.tsx`: sesión activa y botón de logout.
- `frontend/src/index.css`: estilos de las vistas de autenticación.

Creaciones (rutas completas en `structure.md`, extensiones futuras):
`backend/app/core/__init__.py`, `backend/app/core/config.py`,
`backend/app/core/security.py`, `backend/app/routers/auth.py`,
`backend/app/services/auth.py`, `backend/app/set_password.py`,
`backend/alembic.ini`, `backend/alembic/`, `backend/tests/`,
`frontend/src/context/AuthContext.tsx`,
`frontend/src/components/ProtectedRoute.tsx`,
`frontend/src/components/auth/AuthLayout.tsx`,
`frontend/src/components/auth/Input.tsx`,
`frontend/src/components/auth/Button.tsx`,
`frontend/src/pages/Login.tsx`, `frontend/src/pages/Register.tsx`,
más `.gitignore` pendiente identificado en el steering.

Ningún módulo existente se refactoriza: los routers, servicios, páginas y
componentes actuales conservan sus nombres y su lógica.

## 23. Riesgos residuales aceptados

- Sin revocación inmediata de tokens: un JWT obtenido antes del logout sigue
  válido hasta expirar (60 minutos).
- Sin renovación automática de sesión: al expirar, el usuario vuelve a
  iniciar sesión.
- El token CSRF vive en memoria del proceso de React y se pierde al recargar
  la página; la aplicación solicita uno nuevo a `GET /auth/csrf` al montar,
  sin debilitar la protección.
- La sincronización entre pestañas depende de BroadcastChannel, disponible
  en los navegadores objetivo; si no existiera, cada pestaña renueva su
  propio token y el reintento único de la sección 10.6 absorbe la
  desincronización.
- `activo` no existe en esta fase: no hay bloqueo de cuentas sin retirar el
  hash.
