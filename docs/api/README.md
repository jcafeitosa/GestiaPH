---
title: API de GestiaPH — OpenAPI y contratos
status: accepted
locale_engineering: es
---

# `docs/api/` — la forma de la API

Fuente única de la forma de la API: los schemas Zod de `packages/contracts`
(28 módulos por dominio, export por subpath, sin build) más el catálogo manual
`apps/api/src/openapi/catalog.ts` (metadatos por ruta). De ahí se genera
[openapi.json](openapi.json) (OpenAPI 3.1.0, 159 paths, 188 operaciones),
que **sí está versionado** y no se edita a mano. Los residuos y decisiones
pendientes de la spec viven en [openapi-residuals.md](openapi-residuals.md).

## Cómo se genera y cómo se verifica

| Comando (raíz) | Qué hace |
| --- | --- |
| `bun run openapi:generate` | Regenera `docs/api/openapi.json` desde las rutas reales de Elysia + catálogo |
| `bun run openapi:check` | Falla si el JSON versionado difiere del generado (drift) |
| `bun run openapi:lint` | Spectral (`.spectral.yaml`): exige `operationId`, tag y `x-access` válido |

El CI corre `openapi:check` y `openapi:lint` en cada PR. Ojo: el script raíz
`verify` **no** los incluye todavía; quien corra solo `verify` en local no
detecta drift de la spec.

Regla del generador: ruta registrada en la API sin entrada en el catálogo =
error de generación. Cada entrada declara `x-access`, summary, tag, roles y
schemas Zod de body/query/response (convertidos con `z.toJSONSchema`).

## `x-access` — quién puede llamar cada operación

| Valor | Significado | Operaciones |
| --- | --- | --- |
| `tenant` | Sesión + copropiedad activa (`X-Coproperty-Id`), RLS por tenant | 121 |
| `platform` | Operación de plataforma GestiaPH, fuera de un tenant | 30 |
| `public` | Sin sesión (p. ej. vitrine, health) | 21 |
| `delegated` | Delegado a Better Auth (`ALL /api/auth/*`) | 8 |
| `secret` | Secreto compartido (webhooks/edge) | 4 |
| `session` | Sesión sin copropiedad activa | 4 |

Security schemes de la spec: `sessionCookie`, `coproperty`
(header `X-Coproperty-Id`) y `sharedSecret`. No hay `servers` declarados.

## Contratos: qué protege y qué no

- La web valida respuestas con los schemas de `packages/contracts`
  (`.parse()` en ~34 puntos): el contrato protege a la web contra la API.
- La API valida entrada con `safeParse` solo en 4 archivos (9 ocurrencias);
  el resto valida a mano o no valida. **Un schema en la spec no garantiza que
  el handler acepte exactamente eso.** Cerrar ese drift es trabajo pendiente
  registrado en la [spec de contracts](../specs/packages-contracts.md).
- No hay cliente tipado generado desde OpenAPI: la web consume contracts +
  fetch manual.
- `components.schemas` solo trae `Error`; el resto va inline por operación
  (por eso el JSON pesa ~1 MB y los diffs de regeneración son grandes).

## Al cambiar una ruta

1. Schema en `packages/contracts/src/<dominio>.ts` (export por subpath en su
   `package.json` si es módulo nuevo).
2. Entrada en `apps/api/src/openapi/catalog.ts` con `x-access` correcto.
3. `bun run openapi:generate` y commitear el JSON junto al cambio.
4. `bun run openapi:check && bun run openapi:lint` en verde antes del PR.

Integraciones externas (Wompi, LiveKit, DIAN, …) y su estado real:
[docs/integrations/README.md](../integrations/README.md).
