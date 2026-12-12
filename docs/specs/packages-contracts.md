# packages/contracts (@gestiaph/contracts): spec técnica

> ⚠️ **Banner de corrección (2026-12-12, organización Etapa 2):** la versión
> anterior de esta spec estaba obsoleta — decía 8 módulos (son 28),
> "OpenAPI (no generado)" (se genera y se versiona), "sólo un test"
> (son 4) y "la API sólo importa tenant" (importa 27 módulos vía
> catálogo/handlers). Esta reescritura refleja el estado real del código;
> lo que sigue sin cumplirse está marcado como pendiente, no como hecho.

Status: `parcial`. 28 módulos de schemas Zod por dominio, consumidos por la
web con `.parse()` y por el catálogo OpenAPI de la API. Validación de
entrada en runtime de la API: solo parcial (ver §API e contratos).

## Escopo
Entra: schemas Zod y tipos exportados en `packages/contracts/src/*.ts` —
`access`, `agents`, `attendance`, `calls`, `communications`, `council`,
`directorio`, `documents`, `edge`, `errors`, `finance`, `fraud`,
`governance`, `intranet`, `operations`, `platform-ops`, `platform-sales`,
`polls`, `procurement`, `push`, `reservations`, `security`, `session`,
`staff`, `tenant`, `vitrine`, `wifi-nas`, `workforce` (28 módulos,
~287 schemas `*Schema` exportados).

No entra: contratos de MCP/OpenBot (`packages/openbot-plugin/src/tools.ts`,
hoy en sincronía manual), contratos de Wompi (tipos en `apps/api/src/wompi/`),
schemas locales de spatial (`apps/api/src/modules/spatial/schemas.ts` —
pendiente mover a este paquete).

## Atores e permissões
No aplica: los contratos no autorizan nada. Los enums de rol no están en este paquete (ver `apps/api/src/auth/roles.ts`).

## Capacidades (estado real)
1. Un módulo por dominio, export por subpath (`./staff`, `./fraud`, …)
   apuntando directo a `.ts` sin build; sin `index.ts` (import explícito).
   Exports del `package.json`: 28/28, sin huérfanos ni faltantes.
2. Dependencia única: `zod ^4.6.7`. Versión fija `0.1.0`, sin versionado
   semántico de contrato.
3. Tests del paquete: 4 (`council`, `intranet`, `platform-ops`, `vitrine`)
   para 28 módulos — cobertura simbólica, pendiente ampliar.
4. Naming snake/camel mixto heredado entre schemas (p. ej. `coproperty_id`
   vs `copropertyId`): sigue sin unificar.

## Modelo de dados
No aplica. Los schemas describen la forma de la API, no tablas.

## API e contratos
- **OpenAPI sí se genera**: `packages/contracts` + catálogo manual
  `apps/api/src/openapi/catalog.ts` → `docs/api/openapi.json` versionado
  (159 paths, 188 operaciones). Cómo generar/verificar y qué es `x-access`:
  [docs/api/README.md](../api/README.md). El CI corre `openapi:check` y
  `openapi:lint`; el script raíz `verify` todavía no los incluye.
- **Consumo web:** 25 archivos importan contracts; `.parse()` en ~34 puntos
  (valida respuestas). El contrato protege a la web contra la API.
- **Consumo API:** 28 archivos importan contracts, pero uno es el catálogo
  OpenAPI (documenta). Validación real de entrada con `safeParse`: solo
  `tenant/routes.ts`, `tenant/invitations.ts`, `modules/fraud/handlers.ts`
  y `modules/fraud/ai-port.ts` (9 ocurrencias). El resto valida a mano
  (5 archivos `*validate.ts`) o no valida. **El contrato no protege a la
  API contra el cliente**: un schema en la spec puede divergir de lo que el
  handler acepta, sin que ningún gate lo detecte.
- **OpenBot plugin y e2e:** cero uso de contracts (drift manual).
- Zod local fuera del paquete: API (incl. spatial), web y plugin tienen
  `z.object` propios — cada uno es un contrato paralelo sin gate.

## Integrações e eventos
Ninguna directa. El estado real de cada integración externa (real / parcial /
solo documento) vive en [docs/integrations/README.md](../integrations/README.md).

## Critérios de aceite para desenvolvimento (pendientes)
1. Handlers validan entrada/salida con los schemas de contracts (empezar por
   los módulos con `*validate.ts` manual) — cierra el drift spec↔runtime.
2. Un test por módulo de contracts (hoy 4/28): ejemplo válido aceptado y
   enum fuera de rango rechazado.
3. `modules/spatial/schemas.ts` se mueve a `packages/contracts/src/spatial.ts`
   con su export.
4. Tools de OpenBot con fuente única en `packages/contracts/src/agents.ts`;
   plugin y API importan de ahí.
5. Naming `copropertyId` vs `coproperty_id` unificado en un solo estilo.
6. `openapi:check` + `openapi:lint` dentro del script raíz `verify`.

## Riscos e dependências (máx 5)
1. Drift spec↔runtime: la spec es fiel al catálogo, pero el handler que
   valida a mano puede divergir de ambos.
2. Sin versionado: cambios de contrato no tienen comunicación entre web y API.
3. Naming inconsistente snake/camel: riesgo de bugs silenciosos en la web.
4. Cobertura de test simbólica (4/28 módulos) para ~287 schemas.
5. Dependencia de `zod ^4.6.7` (mayor versión; compatibilidad con `z.uuid()` de la API).

## Fora de escopo nesta fase
- Cliente tipado generado desde OpenAPI (la web consume contracts + fetch manual).
- Contratos de pagos Wompi (tipos en `apps/api/src/wompi/`).
- Contratos de MCP/OpenBot (ver `packages-openbot-plugin.md`).

## Backlog
- CON-1: Test por módulo de contracts. (pendiente, 4/28)
- CON-2: Unificar `copropertyId` / `coproperty_id`. (pendiente)
- CON-3: Validación de entrada/salida en handlers con los schemas. (pendiente, 4 archivos)
- CON-4: Spatial a contracts + tools OpenBot desde `agents.ts`. (pendiente)
- CON-5: `openapi:check`/`openapi:lint` en `verify`. (pendiente)
