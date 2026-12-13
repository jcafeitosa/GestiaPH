# Rotación de `BETTER_AUTH_SECRET`

Estado: **bloqueada**. Cambiar la variable en el entorno rompe datos ya escritos. Hasta cerrar los pasos de la sección
[Procedimiento](#procedimiento), no se rota en producción.

## Qué depende del secreto

Verificado en el código del repo y en Better Auth 1.7.30:

| Uso | Dónde | Efecto al cambiar el valor |
| --- | --- | --- |
| Firma de cookies de sesión | `apps/api/src/auth/auth.ts:105` (`secret`); Better Auth firma la cookie de sesión con él (`dist/cookies/index.mjs`) | Todas las sesiones activas dejan de validarse; los usuarios vuelven a iniciar sesión. |
| Cifrado del secreto TOTP | `twoFactor` en `apps/api/src/auth/auth.ts:93`; Better Auth cifra `two_factor.secret` con la clave derivada de `secretConfig` (`dist/plugins/two-factor/index.mjs:188`) | Los usuarios con 2FA no pueden verificar su código. Es el efecto que más importa. |
| Firma de URLs de descarga de documentos | `apps/api/src/modules/documents/storage.ts:155`, cuando `DOCUMENT_URL_SECRET` no está definido (`apps/api/src/env.ts:355`) | Las URLs firmadas vigentes dejan de ser válidas. Son de vida corta. |
| Hash de IP para límite de registro de pilotos | `apps/api/src/modules/platform/pilot-lead.ts:68` | Cambian las claves del contador; el límite se reinicia. |

Conclusión: rotar el valor en el entorno **cierra sesiones y deja sin 2FA** a los usuarios que lo tienen activo.
La frase "rotarla invalida sesiones" de [gestión de secretos](gestion-de-secretos.md) es incompleta.

## Por qué no alcanza con cambiar la variable

Better Auth admite varias versiones de secreto con `BETTER_AUTH_SECRETS` (formato `<versión>:<valor>`, leído en
`dist/context/create-context.mjs:70`). La clave nueva cifra; las anteriores sólo leen. El repo **no usa esa vía**:
`auth.ts` pasa sólo `secret: env.BETTER_AUTH_SECRET` y `env.ts` no lee `BETTER_AUTH_SECRETS`.

## Procedimiento

Pendiente antes de la primera rotación. Hay que comprobar si Better Auth guarda la versión de la clave junto a cada
`two_factor.secret` cifrado. Si no lo hace, la rotación queda bloqueada según los pasos de rotación de
[gestión de secretos](gestion-de-secretos.md).

1. Leer `BETTER_AUTH_SECRETS` en `env.ts` y pasar `secrets` a `createAuth` en `auth.ts`, con la clave nueva en
   primer lugar y la anterior después.
2. Probar en el entorno de test que un secreto TOTP cifrado con la clave anterior se verifica tras la rotación.
3. Retirar la clave anterior sólo cuando no queden filas de `two_factor` cifradas con ella. Mientras no se pruebe el
   paso 2, no retirarla.

Generar el valor nuevo con `openssl rand -hex 32`. Nunca guardarlo en el repositorio.

### Limitación conocida: re-enrolamiento forzado de 2FA

Mientras no se pruebe el paso 2, la rotación se hace **sin** conservar las claves anteriores. En ese caso, cada
`two_factor.secret` cifrado con el valor anterior es ilegible. El procedimiento de recuperación, no probado todavía
contra una base real, es:

1. Antes de cambiar la variable, anotar los usuarios con 2FA activa (`select user_id from two_factor`; sólo IDs).
2. Cambiar `BETTER_AUTH_SECRET` y reiniciar la API.
3. Como owner, borrar las filas de 2FA y apagar la marca para que el siguiente inicio de sesión vuelva a
   enrolarse: `delete from two_factor where user_id = any(...)` y
   `update "user" set two_factor_enabled = false where id = any(...)`.
4. Los roles de plataforma exigen MFA (`guard.ts`): hasta que el usuario vuelva a enrolarse, sus rutas responden
   `mfaRequired`. Es el efecto esperado, no un fallo.

Este paso no bloquea el merge. Queda como limitación registrada hasta que se pruebe la rotación con claves
múltiples.

## Después de rotar

- Avisar a los usuarios de que deben volver a iniciar sesión.
- Verificar en staging: inicio de sesión, verificación de 2FA con un usuario de prueba y descarga de un documento.
