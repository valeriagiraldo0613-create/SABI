# SABI — Producto

## Propósito
SABI (Sistema Automatizado de Bienestar e Informes) registra las actividades de
bienestar realizadas hacia aprendices, mide su cobertura por coordinación y
programa de formación, calcula indicadores por trimestre y dimensión, y genera
informes trimestrales en PDF y Excel, además de hallazgos automáticos
(SABI Intelligence).

## Alcance actual del producto
- Gestión de dimensiones del bienestar (socioeconómica, salud, cultura,
  deporte, desarrollo humano, lúdica).
- Registro de actividades con su objetivo, fecha, tipo y dimensión.
- Registro de coberturas por actividad: aprendices y fichas impactadas,
  coordinación y programa de formación.
- Indicadores agregados por año, trimestre, dimensión y coordinación.
- Informes trimestrales exportables en PDF y Excel.
- SABI Intelligence: insights automáticos (destacados, alertas,
  comparaciones, tendencias) a partir de los datos registrados.

## Módulo en desarrollo
Autenticación y control de acceso: registro público, inicio de sesión, sesión
persistente, cierre de sesión y permisos diferenciados por rol.

## Roles del negocio
- `bienestar`: personal del área de bienestar. Rol inicial obligatorio de todo
  usuario registrado por vía pública.
- `coordinador`: personal de coordinaciones. Acceso ampliado a datos de
  cobertura.
- `administrador`: gestión de usuarios y asignación de roles privilegiados.
Los roles `coordinador` y `administrador` nunca se obtienen por registro
público; solo mediante un procedimiento autorizado por un administrador.

## Usuarios existentes
La base `sabi_db` contiene exactamente tres usuarios registrados, uno por cada
rol (`bienestar`, `coordinador`, `administrador`). Ninguno tiene contraseña
todavía. Estos registros se conservan siempre: no se eliminan, no se modifican
sus datos personales (nombre y correo) y su incorporación al flujo de
autenticación se hará mediante migración controlada y un procedimiento seguro
de asignación de credenciales, nunca mediante contraseñas asignadas
automáticamente.

## Reglas de producto inquebrantables
- Los datos existentes de dimensiones, coordinaciones, programas, actividades,
  coberturas y usuarios se conservan siempre.
- Ninguna funcionalidad actual (actividades, cobertura, indicadores, informes,
  intelligence, administración) puede romperse al añadir autenticación.
- La identidad visual usa el logo existente y la paleta azul marino, turquesa,
  verde y blanco.
