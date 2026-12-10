# packages/contracts (@gestiaph/contracts): spec técnica
Status: `parcial`. Schemas Zod reales, consumidos por la web con `.parse()`. Sólo un test. La API sólo importa `tenant`. Naming de campos inconsistente entre schemas.

Gates:
- G-DOC-E0: cumplido (documental). No cubre contratos de código.
- G-LEGAL-PQRS: abierto/en progreso. Afecta `pqrsSchema.type_code` y `routed_to` (M5).
- G-COUNCIL-SHELL: doc cumplido. Afecta `councilDashboardSummarySchema` (shell DB-D).
- G-SAC-TIER: en progreso. Afecta `securityIncidentSchema` (estados) en M21/M33.
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [catálogo de módulos](../programa/catalogo-modulos.md) (M5, M11, M21, M25, M32, M33, M36, M44; el enum de routing viene de ahí)
- [personas consejo RBAC](../product/personas-consejo-roles-rbac.md) (referencia para `shell: "DB-D"`)

## Escopo
Entra: schemas Zod y tipos exportados en `packages/contracts/src/*.ts` (`council`, `finance`, `governance`, `operations`, `reservations`, `security`, `tenant`, `workforce`).

No entra: OpenAPI (no generado), validación en servidor de todos los handlers (no existe), contratos de MCP/OpenBot (`packages/openbot-plugin/src/tools.ts`), contratos de Wompi (tipos en `apps/api/src/wompi/`).

## Atores e permissões
No aplica: los contratos no autorizan nada. Los enums de rol no están en este paquete (ver `apps/api/src/auth/roles.ts:6-47`).

## Capacidades (numeradas, testables)
1. Exporta un schema por dominio y su tipo cuando aplica (`council.ts:3-18`).
2. `councilDashboardSummarySchema` valida `shell: "DB-D"`, `coproperty_id` UUID, `widgets` con 4 campos (`council.ts:3-14`).
3. `monthCloseSchema` valida `period` string y 3 booleanos (`finance.ts:3-9`).
4. `approvalRecordSchema` valida `quorum` ∈ {double, triple, plenary}, `status` ∈ {pending, approved, rejected}, `module_ref` ∈ {M36, M32, M10} (`governance.ts:3-13`).
5. `rendicionStatusSchema` (`governance.ts:19-23`).
6. `obligationSchema` valida `area` ∈ {SST, DIAN, SEGURO, ASCENSOR, LEGAL} y `council_signature_required` (`operations.ts:3-14`).
7. `pqrsSchema` valida `routed_to` ∈ {M5, M11, M21, M25, M33} y `status` ∈ {open, in_progress, closed} (`operations.ts:16-28`).
8. `commonAreaSchema`, `reservationSchema` con `status` ∈ {pending, confirmed, rejected, cancelled} (`reservations.ts:3-28`).
9. `securityIncidentSchema` con `kind` ∈ {novedad, incidente, hallazgo, entrega_turno}, `severity` ∈ {low…critical}, `status` ∈ {radicado, en_investigacion, en_tramite, cerrado, archivado} (`security.ts:3-21`).
10. `workTaskSchema` con `status` ∈ {todo, in_progress, in_review, done, blocked}, `priority` ∈ {routine, high, emergency}, `source_type` ∈ {manual, pqrs, mqtt, inspection, preventive_plan} (`workforce.ts:3-22`).
11. `activeCopropertyBodySchema`: UUID v4 con trim (`tenant.ts:3-7`); usado por la API (`apps/api/src/tenant/routes.ts:12`).

## Modelo de dados
No aplica. Los schemas describen respuestas de API, no tablas. Ver `data-model.md` para tablas reales (tenant, auth, directorio y eventos; ver `data-model.md`).

## API e contratos
- Consumo real: `apps/web/src/api/council.ts:20`, `finance.ts:8`, `governance.ts:9,21`, `operations.ts:12,…` (`obligationsListSchema`, `pqrsListSchema`), `operations.ts:5-7` (reservations, workforce, security).
- Consumo API: sólo `tenant` (`apps/api/src/tenant/routes.ts:12`). Las demás rutas devuelven objetos armados a mano; no pasan por `parse` antes de responder. [INFERENCE: sin validación de salida].
- Dependencia declarada en `apps/api/package.json` y `apps/web/package.json` como `file:../../packages/contracts`.
- Exports por subpath (`package.json:exports`): `./council`, `./governance`, `./finance`, `./operations`, `./reservations`, `./workforce`, `./security`, `./tenant`. Apuntan a `.ts` sin build.

## Integrações e eventos
Ninguna. Sin eventos ni versionado semántico de contratos (versión 0.1.0 fija en `package.json`).

## Estado real no repo (evidência)
- `packages/contracts/package.json:1-18`: `"type": "module"`, `zod ^4.6.7`, sin `main` ni script de build.
- `packages/contracts/src/council.test.ts:1-18`: 1 test (`parses API stub shape`). Único test del paquete. Ejecutado por `bun test packages/contracts` (`package.json` raíz, script `test:contracts`).
- Inconsistencia de naming: `council.ts`, `finance.ts`, `tenant.ts` usan `coproperty_id` (snake); `governance.ts:4`, `operations.ts:4`, `reservations.ts:13`, `security.ts:4`, `workforce.ts:4` usan `copropertyId` (camel). Fixtures (`modules/domain/dev-fixtures.ts:7-53`) también usan `copropertyId`. El campo `coproperty_id` sólo aparece en council y finance.
- Naming mixto de IDs: `module_ref: "M36"` (string) y `routed_to` con códigos de módulo; `id: z.string()` (no UUID) en la mayoría de schemas, `copropertyId: z.string().uuid()`.
- `governance.ts:7`: `amountCop: z.number().nullable()` (monto en COP como número, sin decimal). No hay convención documentada en el paquete.
- `council.ts:13` `_note` opcional: campo de stub, no de producto.

## Critérios de aceite para desenvolvimento
1. Un test por schema exportado que acepte un ejemplo válido y rechace un valor de enum fuera de rango (hoy sólo `councilDashboardSummarySchema` tiene test).
2. Naming de `copropertyId` vs `coproperty_id` unificado en un solo estilo, con migración de web y fixtures (sin shim).
3. Cada rta del tablero (`apps/web/src/api/*.ts`) tiene su schema en el paquete y el parse falla con error legible cuando la API cambia.
4. Handlers de `apps/api/src/modules/` validan su salida con el schema correspondiente antes de responder (test de integración en `p0-p1-routes.test.ts`).
5. `bun test packages/contracts` pasa sin dependencias de API.

## Riscos e dependências (máx 5)
1. Naming inconsistente (snake/camel) entre schemas y API; riesgo de bugs silenciosos en la web.
2. API no valida salida: un cambio en fixture rompe la web sólo en runtime.
3. Enums de `pqrs`, `securityIncident` y `workTask` dependen de decisiones legales y de plazos (G-LEGAL-PQRS, G-SAC-TIER).
4. Sin versionado: cambios de contrato no tienen comunicación entre web y API.
5. Dependencia de `zod ^4.6.7` (mayor versión; compatibilidad con `z.uuid()` de la API).

## Fora de escopo nesta fase
- Generación de OpenAPI desde los schemas.
- Contratos de M10, M12, M13, M22–M31, M34, M37–M39 (sin código).
- Contratos de pagos Wompi (tipos en `apps/api/src/wompi/`).
- Contratos de MCP/OpenBot (ver `packages-openbot-plugin.md`).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- CON-1: Test por schema (1 válido, 1 inválido por enum). E0. G-DOC-E0.
- CON-2: Unificar `copropertyId` / `coproperty_id` y actualizar web y fixtures. E1. G-TENANT.
- CON-3: Validación de salida en handlers de la API con los schemas. E1. G-TENANT.
- CON-4: Schemas para M5 PQRS completos (plazo, tipo, historial) según matriz firmada. E2. G-LEGAL-PQRS.
- CON-5: Schema de incidente con estados SAC L0/L1/L2. E1–E2. G-SAC-TIER.
- CON-6: Schema de aprobación con firma electrónica (M36). E4. G-LEGAL-ASM.
