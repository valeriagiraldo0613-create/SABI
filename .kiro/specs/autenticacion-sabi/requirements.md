# SABI — Requisitos del módulo de autenticación

Notación EARS: cada requisito funcional usa la forma "Cuando/Si <estímulo o
condición>, el sistema <respuesta verificable>".

## 0. Decisiones aprobadas y pendientes

### 0.1 Decisiones de negocio aprobadas
- Registro público permitido.
- Rol inicial obligatorio de todo registro público: `bienestar`.
- Los roles `coordinador` y `administrador` solo se asignan mediante
  procedimiento autorizado; el frontend nunca puede asignarlos.
- Los tres usuarios semilla existentes se conservan: no se eliminan ni se
  modifican sus datos personales.
- No se asignan contraseñas automáticamente a ninguna cuenta.
- La cuenta administradora se habilita inicialmente mediante el comando
  local `set_password`, con entrada por getpass y confirmación.

### 0.2 Decisiones técnicas aprobadas
- Política de contraseña: mínimo 8 caracteres, al menos una letra y un
  dígito, máximo 72 bytes UTF-8 con rechazo explícito y sin truncamiento.
- Mensajes S-1 a S-3 y E-1 a E-8 como mensajes oficiales de la interfaz.
- Logout: siempre se eliminan ambas cookies, de sesión y CSRF, tanto con JWT
  válido como vencido o ausente (alineado con design.md, sección 9).
- Comportamiento CSRF en login y registro según el estado de la sesión:
  sin sesión válida se exige CSRF preauth; con sesión válida se exige CSRF
  sesion vinculado al jti actual; con CSRF válido y sesión activa se
  responde 403 SESSION_ALREADY_ACTIVE sin verificar credenciales ni crear
  registros; con CSRF inválido se responde 403 CSRF_INVALID.
- Rendimiento: medición de referencia con 10 solicitudes de calentamiento y
  100 medidas por endpoint, registrando mediana y p95, con límite
  p95 posterior ≤ p95 de referencia + max(20 % del p95 de referencia,
  50 ms), en idénticas rutas, parámetros, datos y condiciones.
- set_password exige confirmación de contraseña por getpass; ante
  discrepancia termina sin modificar PostgreSQL.

### 0.3 Regla provisional de autorización aprobada para esta fase
- Solo `administrador` puede ejecutar POST /api/v1/dimensiones,
  PUT /api/v1/dimensiones/{id}, POST /api/v1/coordinaciones y
  POST /api/v1/programas.
- `bienestar` y `coordinador` pueden utilizar los demás endpoints privados
  cuando tengan sesión válida y cumplan CSRF en las operaciones de
  escritura.
- No se agregan restricciones adicionales por rol en actividades,
  coberturas, indicadores, informes e intelligence durante esta fase.

### 0.4 Pendientes
- Ninguna regla de acceso queda sin decidir en esta fase. Cualquier
  restricción futura por rol sobre actividades, coberturas, indicadores,
  informes, intelligence o administración de usuarios se presentará y
  aprobará por separado antes de implementarse.

## 1. Historias de usuario

HU-1 Registro público. Como visitante, quiero crear una cuenta con nombre,
correo y contraseña, para acceder a SABI con el rol inicial `bienestar`.

HU-2 Inicio de sesión. Como usuario registrado con contraseña configurada,
quiero iniciar sesión con correo y contraseña, para entrar al panel de SABI.

HU-3 Sesión persistente. Como usuario autenticado, quiero que mi sesión se
mantenga activa durante 60 minutos, para navegar los módulos sin repetir el
login en cada vista.

HU-4 Consulta de sesión actual. Como usuario autenticado, quiero consultar
mis datos de sesión (id, nombre, correo, rol vigentes), para saber con qué
cuenta y rol estoy operando.

HU-5 Cierre de sesión. Como usuario autenticado, quiero cerrar sesión, para
que el navegador descarte las cookies de sesión y CSRF y SABI me lleve al
login.

HU-6 Acceso restringido. Como responsable de SABI, quiero que las vistas y
los endpoints privados exijan sesión y, en escritura, token CSRF, para que
nadie consulte o modifique datos sin autenticarse.

HU-7 Habilitación administrativa de cuentas. Como administrador local,
quiero configurar la contraseña de una cuenta existente mediante un comando
seguro con getpass y confirmación, para habilitar las cuentas semilla sin
exponer contraseñas.

HU-8 Protección CSRF continua. Como usuario autenticado, quiero que el
token CSRF se renueve automáticamente antes de expirar y se sincronice
entre mis pestañas, para operar sin interrupciones ni bloqueos de
seguridad.

HU-9 Gestión de catálogos restringida. Como administrador, quiero ser el
único rol capaz de crear, editar y activar/desactivar dimensiones y de crear
coordinaciones y programas, para controlar los catálogos maestros de SABI.

## 2. Requisitos funcionales

### 2.1 Registro

- RF-1 (EARS) Cuando se recibe POST /api/v1/auth/register con nombre válido,
  correo válido y no registrado, y contraseña válida, sin sesión JWT válida
  y con CSRF preauth válido, el sistema crea el usuario con rol `bienestar`,
  almacena solo su hash bcrypt y responde 201 con id, nombre, correo y rol.
- RF-2 (EARS) Si el correo normalizado ya existe en `usuarios`, el sistema
  responde 409 con el mensaje E-2 y no crea registros.
- RF-3 (EARS) Cuando la solicitud de registro llega con CSRF válido y
  sesión JWT válida, el sistema responde 403 con código
  SESSION_ALREADY_ACTIVE y el mensaje E-5, sin verificar datos ni crear
  registros.
- RF-4 (EARS) Si algún campo incumple las validaciones de la sección 5, el
  sistema responde 422 y no crea registros.

### 2.2 Login

- RF-5 (EARS) Cuando se recibe POST /api/v1/auth/login con credenciales
  correctas de un usuario con `password_hash` vigente, sin sesión JWT
  válida y con CSRF preauth válido, el sistema emite el JWT (sub, jti, iat,
  exp, iss, aud, token_use=session), fija la cookie HttpOnly Path=/api/v1,
  emite el token CSRF vinculado al jti (cookie HttpOnly + JSON con
  csrf_token, scope=sesion y expires_at) y responde 200 con el usuario.
- RF-6 (EARS) Si las credenciales son incorrectas, el usuario no existe o no
  tiene contraseña configurada, el sistema responde 401 con el mensaje
  genérico E-3, sin distinguir el motivo.
- RF-7 (EARS) Cuando el login llega con CSRF válido y sesión JWT válida, el
  sistema responde 403 con código SESSION_ALREADY_ACTIVE y el mensaje E-5,
  sin verificar credenciales.
- RF-8 (EARS) Cuando el usuario autenticado abre /login o /register, el
  frontend redirige al panel principal sin mostrar el formulario.

### 2.3 Comportamiento CSRF de login y registro según sesión

- RF-39 (EARS) Cuando POST /api/v1/auth/login o POST /api/v1/auth/register
  llega sin sesión JWT válida, el sistema exige un token CSRF preauth válido
  (cookie HttpOnly + cabecera X-CSRF-Token coincidentes, firma HS256,
  scope=preauth, token_use=csrf, vigencia vigente y origen permitido).
- RF-40 (EARS) Cuando POST /api/v1/auth/login o POST /api/v1/auth/register
  llega con sesión JWT válida, el sistema exige un token CSRF de sesión
  válido vinculado al jti actual de esa sesión (scope=sesion,
  token_use=csrf).
- RF-41 (EARS) Si el token CSRF presentado en login o registro es inválido
  para el estado de sesión correspondiente (ausente, cabecera distinta de
  la cookie, firma inválida, vigencia vencida, ámbito o propósito
  incorrecto, cookie ausente u origen no permitido), el sistema responde
  403 con código CSRF_INVALID y el mensaje E-6, con prioridad sobre
  cualquier verificación de sesión, credenciales o creación de registros.

### 2.4 Sesión y consulta

- RF-9 (EARS) Cuando se recibe GET /api/v1/auth/me con cookie de sesión
  válida, el sistema responde 200 con id, nombre, correo y rol vigentes
  leídos de PostgreSQL, nunca `password_hash`.
- RF-10 (EARS) Si la cookie falta, el JWT está vencido, tiene firma
  inválida, propósito distinto de session, o el usuario ya no existe, el
  sistema responde 401.
- RF-11 (EARS) Cuando el rol del usuario cambia en la base, el sistema
  refleja el rol vigente en la siguiente solicitud protegida, sin confiar
  en claims previos.

### 2.5 Emisión, renovación y sincronización del token CSRF

- RF-12 (EARS) Cuando se recibe GET /api/v1/auth/csrf sin sesión válida, el
  sistema emite token preauth (scope=preauth, token_use=csrf, nonce, iat,
  exp) en cookie HttpOnly Path=/api/v1 y en JSON con csrf_token, scope y
  expires_at, con Cache-Control: no-store.
- RF-13 (EARS) Cuando se recibe GET /api/v1/auth/csrf con sesión válida, el
  sistema emite token scope=sesion vinculado al jti actual, con la misma
  cookie y el mismo JSON.
- RF-14 (EARS) Cuando faltan menos de 2 minutos (CSRF_RENEWAL_MARGIN) para
  expirar el token CSRF vigente, el frontend solicita un token nuevo a
  GET /auth/csrf antes de que expire, sin reemitir el JWT.
- RF-15 (EARS) Cuando el token CSRF se renueva, el JWT de sesión conserva
  exactamente los mismos claims y el mismo `exp`; ninguna renovación de CSRF
  extiende la sesión.
- RF-16 (EARS) Cuando una pestaña obtiene un token CSRF nuevo, publica el
  token, su scope y su expires_at en el BroadcastChannel `sabi-csrf` y las
  demás pestañas del mismo origen actualizan su copia en memoria y su
  temporizador; el token nunca se escribe en localStorage ni en
  sessionStorage en ninguna pestaña.
- RF-17 (EARS) Cuando la renovación devuelve scope=preauth con sesión
  marcada como autenticada, el frontend consulta /auth/me y conserva la
  sesión si sigue vigente o la limpia y redirige a /login si está vencida.
- RF-18 (EARS) Cuando el usuario cierra sesión en una pestaña, esa pestaña
  difunde por el canal la limpieza de sesión y de token CSRF y las demás
  pestañas descartan su estado.

### 2.6 Validación CSRF y origen

- RF-19 (EARS) Si una operación que modifica datos llega sin cookie CSRF,
  con cabecera X-CSRF-Token distinta de la cookie, con firma inválida, con
  vigencia vencida, con propósito o ámbito que no corresponde al endpoint,
  o sin coincidencia del jti del token CSRF con el jti del JWT cuando
  corresponde, el sistema responde 403 con código CSRF_INVALID y el mensaje
  E-6, sin ejecutar la operación ni producir efectos en la base.
- RF-20 (EARS) Si una operación que modifica datos llega con Origin o
  Referer fuera de ALLOWED_ORIGINS, el sistema responde 403 con código
  CSRF_INVALID y el mensaje E-6.
- RF-21 (EARS) Si el rol vigente del usuario no está entre los permitidos
  por una restricción de rol, el sistema responde 403 con código
  ROLE_FORBIDDEN y el mensaje E-7; el frontend muestra el mensaje y no
  realiza ningún reintento. La restricción vigente en esta fase es la de la
  sección 0.3 para la gestión de catálogos.
- RF-22 (EARS) Cuando una operación de escritura recibe 403 con código
  CSRF_INVALID, el frontend renueva el token CSRF y reintenta la operación
  una única vez; no repite segundos reintentos, no reintenta ante
  ROLE_FORBIDDEN ni ante ningún otro código o estado HTTP, y no reintenta
  solicitudes marcadas como no seguras para reintentar (descargas y flujos
  blob).

### 2.7 Logout

- RF-23 (EARS) Cuando se recibe POST /api/v1/auth/logout con sesión válida
  y CSRF de sesión válido, el sistema responde 200 con el mensaje S-3 y con
  dos cabeceras Set-Cookie de Max-Age=0: una para la cookie de sesión y
  otra para la cookie CSRF, cada una con el mismo nombre, Path=/api/v1,
  SameSite=Lax y Secure de emisión.
- RF-24 (EARS) Cuando se recibe POST /api/v1/auth/logout con sesión ausente,
  vencida o inválida y CSRF preauth vigente, el sistema responde 200 con
  el mensaje S-3 y con las mismas dos cabeceras Set-Cookie de Max-Age=0,
  sin consultar recursos ni datos protegidos y sin distinguir en la
  respuesta si había sesión previa.
- RF-25 (EARS) Si el logout llega sin CSRF válido, el sistema responde 403
  con código CSRF_INVALID y no elimina cookies.
- RF-26 (criterio verificable) Tras un logout exitoso, una solicitud GET a
  /api/v1/auth/me con las cookies restantes del cliente de pruebas
  responde 401, y las cookies de sesión y CSRF ya no están presentes en ese
  cliente, tanto cuando el logout se hizo con JWT válido como cuando se
  hizo con JWT vencido o ausente.

### 2.8 Protección de endpoints existentes

- RF-27 (EARS) Cuando un endpoint privado de actividades, dimensiones,
  catálogos, indicadores, reportes o intelligence recibe una solicitud sin
  cookie de sesión válida, el sistema responde 401 con el mensaje E-4.
- RF-28 (EARS) Cuando un endpoint POST, PUT, PATCH o DELETE de esos routers
  recibe sesión válida sin CSRF válido, el sistema responde 403 con código
  CSRF_INVALID y no ejecuta la operación.
- RF-29 (EARS) Cuando ese mismo tipo de endpoint recibe sesión y CSRF
  válidos y el rol del usuario está autorizado según la sección 0.3, el
  sistema responde exactamente igual que antes de introducir la
  autenticación.
- RF-30 (EARS) Cuando se solicita /health, /api/docs, /api/redoc o
  /openapi.json, el sistema responde sin exigir sesión. (Rutas verificadas
  en backend/app/main.py: @app.get("/health"), docs_url="/api/docs",
  redoc_url="/api/redoc", openapi_url por defecto "/openapi.json". No
  existe ruta raíz "/" registrada en la aplicación.)

### 2.9 Gestión de catálogos restringida a administrador

Verificación de la función real de Admin.tsx: crea y edita dimensiones,
activa y desactiva dimensiones (todo mediante los endpoints de dimensiones) y
consulta coordinaciones en modo de solo lectura; no gestiona programas en la
interfaz.

- RF-33 (EARS) Cuando POST /api/v1/dimensiones o PUT /api/v1/dimensiones/{id}
  llega con sesión y CSRF válidos y rol vigente `administrador`, el sistema
  ejecuta la operación con la respuesta actual.
- RF-34 (EARS) Cuando POST /api/v1/coordinaciones o POST /api/v1/programas
  llega con sesión y CSRF válidos y rol vigente `administrador`, el sistema
  ejecuta la operación con la respuesta actual.
- RF-35 (EARS) Cuando cualquiera de esos cuatro endpoints de escritura de
  catálogos llega con sesión y CSRF válidos y rol vigente `bienestar` o
  `coordinador`, el sistema responde 403 con código ROLE_FORBIDDEN y el
  mensaje E-7, sin ejecutar la operación ni producir efectos en la base.
- RF-36 (EARS) Cuando el usuario con rol distinto de `administrador` intenta
  navegar a /admin, el frontend redirige a una vista permitida y muestra el
  mensaje E-7; la restricción efectiva es la del backend (RF-35), no solo la
  visual.
- RF-37 (EARS) Cuando GET /api/v1/dimensiones, GET /api/v1/dimensiones/{id},
  GET /api/v1/coordinaciones o GET /api/v1/programas llega con sesión válida
  de cualquier rol, el sistema responde como hoy. (Endpoint
  GET /api/v1/dimensiones/{id} verificado en backend/app/routers/
  dimensiones.py, función obtener_dimension.)

### 2.10 Comando administrativo

- RF-31 (EARS) Cuando se ejecuta `python -m app.set_password` con el correo
  de un usuario existente y una contraseña válida introducida dos veces por
  getpass con coincidencia exacta, el sistema actualiza únicamente
  `password_hash` de esa fila y no modifica nombre, correo ni rol.
- RF-32 (EARS) Si el correo no corresponde a un usuario existente, el
  comando termina con error claro y sin cambios en la base.
- RF-38 (EARS) Si las dos entradas de contraseña por getpass no coinciden,
  el comando termina con error claro y sin modificar PostgreSQL.

## 3. Requisitos no funcionales

- RNF-1 Seguridad: las contraseñas se almacenan solo como hash bcrypt
  (rounds 12); ninguna respuesta, log ni error incluye `password_hash`,
  contraseñas ni tokens.
- RNF-2 Seguridad: `SECRET_KEY` aleatoria de al menos 32 bytes vive solo en
  `.env`; `.gitignore` excluye `.env` antes de cualquier sincronización con
  GitHub.
- RNF-3 Seguridad: sesión en cookie HttpOnly SameSite=Lax Path=/api/v1 con
  Secure según entorno; token CSRF en cookie HttpOnly y copia en memoria,
  nunca en localStorage ni sessionStorage.
- RNF-4 Compatibilidad: los módulos existentes conservan sus rutas,
  respuestas y comportamientos; la autenticación solo añade 401/403 previos,
  salvo la restricción de administrador sobre los cuatro endpoints de
  escritura de catálogos aprobada en la sección 0.3.
- RNF-5 Usabilidad: formularios con validación inmediata, estados de carga,
  error en línea y toasts; paleta azul marino, turquesa, verde y blanco con
  el logo existente.
- RNF-6 Rendimiento (medición de referencia): antes de implementar la
  autenticación se ejecuta, por endpoint de solo lectura
  (/api/v1/dimensiones, /api/v1/coordinaciones, /api/v1/programas,
  /api/v1/actividades, /api/v1/indicadores con año y trimestre fijos,
  /api/v1/reportes/trimestral y /api/v1/intelligence/insights), un bloque
  de 10 solicitudes de calentamiento seguido de 100 solicitudes medidas,
  registrando mediana y percentil 95 en milisegundos por endpoint. Tras
  implementar, se repite la medición idéntica autenticado, con las mismas
  rutas, parámetros, datos y condiciones. Criterio verificable: por
  endpoint, p95 posterior ≤ p95 de referencia + max(20 % del p95 de
  referencia, 50 ms).
- RNF-7 Mantenibilidad: la lógica de auth vive en core/config,
  core/security y services/auth; los routers solo añaden dependencias.
- RNF-8 Integridad de datos: la base real `sabi_db` solo recibe la
  migración aprobada y los INSERT derivados de registros reales; las
  pruebas usan una base aislada.
- RNF-9 Accesibilidad: etiquetas asociadas, foco visible y contraste
  suficiente en las vistas de login y registro.

## 4. Reglas de autorización

Aprobadas y vigentes (regla provisional de esta fase, sección 0.3):
- El registro público asigna siempre el rol `bienestar`; el endpoint no
  acepta rol como entrada.
- Los roles `coordinador` y `administrador` solo se asignan por
  procedimiento autorizado; el frontend no puede asignarlos.
- El backend consulta el rol vigente en PostgreSQL en cada solicitud
  protegida.
- Solo `administrador` puede ejecutar POST /api/v1/dimensiones,
  PUT /api/v1/dimensiones/{id}, POST /api/v1/coordinaciones y
  POST /api/v1/programas; `bienestar` y `coordinador` reciben 403
  ROLE_FORBIDDEN en esos cuatro endpoints.
- `bienestar` y `coordinador` pueden utilizar los demás endpoints privados
  cuando tengan sesión válida y cumplan CSRF en operaciones de escritura.
- No se agregan restricciones adicionales por rol en actividades,
  coberturas, indicadores, informes e intelligence durante esta fase.
- La ruta React /admin se restringe visualmente a administrador como
  complemento de la restricción del backend, no como única barrera.
- Autenticación requerida para todas las vistas privadas del frontend y
  todos los endpoints privados de los seis routers.

Futuras restricciones por rol sobre actividades, coberturas, indicadores,
informes, intelligence o administración de usuarios se presentarán y
aprobarán por separado antes de implementarse; este documento no las fija.

## 5. Validaciones de formularios

Registro:
- nombre: obligatorio, 1–150 caracteres, no compuesto solo de espacios.
- correo: obligatorio, formato de correo válido, máximo 150 caracteres,
  normalizado a minúsculas antes de validar unicidad.
- password: obligatoria; política aprobada: mínimo 8 caracteres, al menos
  una letra y un dígito, máximo 72 bytes UTF-8 con rechazo explícito, sin
  truncamiento.
- confirmación de contraseña en el cliente: debe coincidir; el backend no
  recibe el campo de confirmación.

Login:
- correo: obligatorio y con formato válido.
- password: obligatoria.

set_password (terminal):
- correo: obligatorio; contraseña y confirmación por getpass con política
  idéntica a la de registro y coincidencia exacta obligatoria.

El backend revalida todas las reglas con Pydantic aunque el cliente ya
haya validado.

## 6. Mensajes de éxito y error (oficiales de la interfaz)

Formato de error identificable: toda respuesta de error incluye un cuerpo
JSON con `code` y `message`. Códigos internos definidos:
- CSRF_INVALID: fallo de validación CSRF o de origen (HTTP 403).
- ROLE_FORBIDDEN: rol insuficiente para la operación (HTTP 403).
- SESSION_ALREADY_ACTIVE: login o registro con sesión JWT válida
  (HTTP 403).

Comportamiento del frontend: solo ante `code=CSRF_INVALID` el frontend
renueva el token CSRF y reintenta una única vez la operación; ante
`ROLE_FORBIDDEN`, `SESSION_ALREADY_ACTIVE` y cualquier otro error solo
muestra el mensaje correspondiente sin reintento.

Éxito:
- S-1 registro: "Cuenta creada correctamente. Ya puedes iniciar sesión."
- S-2 login: "Sesión iniciada. ¡Bienvenido a SABI!"
- S-3 logout: "Sesión cerrada correctamente."

Errores:
- E-1 validación: "Revisa los campos del formulario: hay datos inválidos."
- E-2 correo duplicado: "El correo ya está registrado."
- E-3 credenciales: "Correo o contraseña incorrectos."
- E-4 sesión ausente o vencida: "Tu sesión ha expirado o no existe.
  Inicia sesión nuevamente."
- E-5 sesión activa (SESSION_ALREADY_ACTIVE): "Ya existe una sesión activa.
  Ciérrala antes de iniciar sesión o registrarte de nuevo."
- E-6 CSRF (CSRF_INVALID): "No fue posible validar la solicitud.
  Intenta de nuevo."
- E-7 rol insuficiente (ROLE_FORBIDDEN): "No tienes permisos para esta
  acción."
- E-8 error interno: "Ocurrió un error inesperado. Inténtalo más tarde."

## 7. Requisitos de seguridad

- RS-1 Contraseñas solo como hash bcrypt rounds 12; rechazo explícito de
  contraseñas mayores a 72 bytes UTF-8 y política aprobada de complejidad.
- RS-2 Login con mensaje genérico único para usuario inexistente, usuario
  sin contraseña y contraseña incorrecta.
- RS-3 JWT HS256 con claims sub, jti, iat, exp, iss, aud y token_use=session;
  sin correo ni rol en el token; identidad y rol siempre leídos de la base.
- RS-4 CSRF obligatorio en todo POST, PUT, PATCH y DELETE, incluidos login,
  registro y logout, con cookie HttpOnly, cabecera X-CSRF-Token coincidente,
  firma HS256, ámbito y propósito correctos según el estado de la sesión,
  vinculación al jti cuando corresponda y validación de origen; respuestas
  de rechazo con código CSRF_INVALID.
- RS-5 Sesiones de 60 minutos sin renovación; el JWT no se revoca al hacer
  logout y expira por tiempo, tal como documenta el design.
- RS-6 Secretos solo en `.env`; prohibido registrar contraseñas, tokens o
  secretos en logs; `password_hash` jamás en respuestas.
- RS-7 Tokens CSRF solo en cookie HttpOnly y en memoria del proceso de
  React, sincronizados entre pestañas por BroadcastChannel `sabi-csrf`;
  prohibido localStorage y sessionStorage.
- RS-8 Pruebas solo en base aislada; nunca escrituras de prueba en
  `sabi_db`.
- RS-9 Conservación íntegra de los tres usuarios existentes, sin
  contraseñas automáticas ni cambios de datos personales.
- RS-10 Las cuentas semilla sin `password_hash` no pueden iniciar sesión
  hasta que el administrador las habilite con `set_password`, que exige
  confirmación por getpass y no modifica nada ante discrepancia.

## 8. Estrategia de pruebas

Entorno de pruebas aislado, presentado y aprobado antes de utilizarse:
base PostgreSQL separada de `sabi_db` con el esquema aplicado por las
migraciones de Alembic; ninguna prueba escribe en la base real.

Pruebas de backend (pytest + httpx):
1. Registro válido crea usuario con rol `bienestar`.
2. Registro con correo duplicado responde 409.
3. Registro con contraseña inválida o mayor a 72 bytes UTF-8 responde 422.
4. Login correcto devuelve cookie HttpOnly Path=/api/v1 y token CSRF
   vinculado al jti en cookie HttpOnly y JSON con scope=sesion y
   expires_at.
5. Login con contraseña errónea responde 401 genérico.
6. Login con usuario inexistente responde el mismo 401 genérico.
7. /auth/me con cookie válida devuelve el usuario sin password_hash.
8. /auth/me sin cookie, con token vencido o con firma inválida responde
   401.
9. JWT expirado responde 401 en toda solicitud protegida; sin renovación
   automática del JWT.
10. Cambio de rol en la base se refleja en la siguiente solicitud
    protegida.
11. GET /auth/csrf sin sesión emite preauth (scope=preauth) y con sesión
    válida emite scope=sesion vinculado al jti; en ambos casos devuelve
    csrf_token, scope y expires_at, fija cookie HttpOnly Path=/api/v1 y
    responde Cache-Control: no-store.
12. Renovación sin cambiar el JWT: dos llamadas consecutivas a
    GET /auth/csrf con sesión válida emiten tokens distintos vinculados al
    mismo jti y el JWT de la cookie conserva exactamente el mismo exp.
13. Intercambio de tokens CSRF entre pestañas (nivel backend): tras una
    renovación, una operación de escritura presentada con el token nuevo y
    su cookie correspondiente tiene éxito, y una operación presentada con
    el token viejo responde 403 CSRF_INVALID.
14. Reintento único (nivel contrato): ante 403 CSRF_INVALID, una segunda
    solicitud con token renovado tiene éxito.
15. Reintento único de Axios (nivel frontend, verificación manual): una
    escritura que recibe CSRF_INVALID se reintenta exactamente una vez tras
    renovar el token, y un error ROLE_FORBIDDEN o cualquier otro 403 no
    genera reintento ni renovación.
16. ROLE_FORBIDDEN verificable: la dependencia require_roles responde 403
    con code=ROLE_FORBIDDEN y la operación no se ejecuta.
17. Rechazo cruzado de propósito: un token CSRF presentado como cookie de
    sesión produce 401 en /auth/me, y un JWT de sesión presentado en
    X-CSRF-Token produce 403 CSRF_INVALID en una escritura.
18. Logout con JWT válido responde 200 con dos Set-Cookie de Max-Age=0
    (sesión y CSRF, con nombre, Path, SameSite y Secure de emisión);
    posteriores /auth/me responden 401 y el cliente ya no conserva ninguna
    de las dos cookies.
19. Logout con JWT vencido o ausente y CSRF preauth vigente responde 200
    con las mismas dos Set-Cookie de Max-Age=0 y no consulta recursos
    protegidos; el cliente tampoco conserva las cookies.
20. Logout sin CSRF válido responde 403 CSRF_INVALID y conserva las
    cookies.
21. Login y registro con cookie de sesión JWT válida y CSRF de sesión
    válido responden 403 con code=SESSION_ALREADY_ACTIVE, sin crear usuario
    ni verificar credenciales.
22. Login y registro con sesión ausente o vencida siguen el flujo preauth
    normal con CSRF preauth válido.
23. Login y registro con CSRF inválido responden 403 con code=CSRF_INVALID
    con prioridad sobre cualquier otra verificación, tanto con sesión
    activa como sin ella.
24. Login y registro con sesión válida presentando CSRF preauth (o sin
    sesión presentando CSRF sesion) responden 403 CSRF_INVALID por ámbito
    incorrecto para el estado de la sesión.
25. CSRF preauth exitoso y sus rechazos (token ausente, cabecera distinta,
    firma inválida, vigencia vencida, token_use incorrecto, cookie
    ausente, origen no permitido) responden 403 CSRF_INVALID.
26. CSRF de sesión exitoso y sus rechazos (jti ajeno, scope=preauth en
    operación autenticada, cookie o cabecera ausentes o distintas, token
    vencido) responden 403 CSRF_INVALID.
27. Un 403 CSRF_INVALID en un endpoint de escritura no produce efectos:
    los conteos de filas de las tablas afectadas permanecen iguales.
28. Endpoints GET privados de los seis routers responden 401 sin sesión y
    funcionan con sesión válida sin exigir CSRF.
29. Endpoints de escritura de los seis routers: 401 sin sesión, 403
    CSRF_INVALID con sesión sin CSRF, y respuesta idéntica a la actual con
    sesión y CSRF válidos.
30. POST con Origin no permitido responde 403 CSRF_INVALID.
31. Solicitud sin origen verificable se acepta solo con par CSRF completo y
    válido y se rechaza con 403 sin él.
32. /health, /api/docs, /api/redoc y /openapi.json accesibles sin sesión.
33. Persistencia: tras registro y login, el hash guardado es bcrypt válido y
    distinto de la contraseña en claro.
34. set_password actualiza solo password_hash de la fila indicada y falla
    sin cambios si el correo no existe.
35. set_password con confirmación no coincidente termina con error claro y
    sin modificar PostgreSQL.
36. POST /api/v1/dimensiones y PUT /api/v1/dimensiones/{id} con sesión y
    CSRF válidos responden como hoy para rol `administrador`.
37. GET /api/v1/dimensiones, GET /api/v1/dimensiones/{id}, GET
    /api/v1/coordinaciones y GET /api/v1/programas responden 200 para
    cualquier rol autenticado.
38. POST /api/v1/coordinaciones y POST /api/v1/programas con sesión y CSRF
    válidos responden como hoy para rol `administrador`.
39. Los cuatro endpoints de escritura de catálogos responden 403 con
    code=ROLE_FORBIDDEN para roles `bienestar` y `coordinador`, sin efectos
    en la base.

Verificación de frontend (npm run build sin errores más recorrido manual):
- login → navegación → logout con estados de carga, error y éxito visibles;
- /login y /register con sesión activa redirigen al panel;
- renovación automática del CSRF antes de expirar sin cambiar el JWT;
- renovación con scope=preauth y sesión marcada autenticada: consulta de
  /auth/me, conservación o limpieza y redirección según vigencia;
- dos pestañas: la renovación en una mantiene operables las escrituras de
  la otra (BroadcastChannel sabi-csrf) y el logout difunde la limpieza;
- reintento único ante CSRF_INVALID y ausencia de reintento ante
  ROLE_FORBIDDEN y otros 403;
- navegación a /admin con rol distinto de administrador redirige y muestra
  E-7;
- inspección de localStorage y sessionStorage sin tokens CSRF;
- medición de rendimiento de referencia previa y comparación posterior
  según RNF-6.
