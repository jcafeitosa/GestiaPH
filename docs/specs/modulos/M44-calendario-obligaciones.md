# M44 Calendario de obligaciones regulatorias: spec técnica
Status: `fixture` (rota HTTP real sobre fixture em memória; sem tabela de obligations)

Gates:
- G-OBLIGATIONS-CAL: `doc cumplido` (`docs/programa/critico-consolidado.md:49`); criterio GO: vencimientos unificados; GA de jobs E5 (owner Legal + Ops). Estado documental; não é implementação.
- G-LEGAL-ASM e G-LEGAL-OPS: sin relación directa con M44 en `critico-consolidado.md`. No se declaran aquí.
- G-OBS-DASHBOARD: abierto (`critico-consolidado.md:54`); para dashboards de auditoría que consumen M44.

Fontes:
- [modulo-calendario-obligaciones-regulatorias.md](../../product/modulo-calendario-obligaciones-regulatorias.md): `module_id: M44`, `parent: M34, GAP-21`, `gate: G-OBLIGATIONS-CAL`, `status: accepted`.
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M44 (linha 80): Vencimientos SST, DIAN, activos, pólizas; DB-B, DB-D; P2; E5 ext.
- [acta-personas-consejo-e-m43-m44-ceo.md](../../programa/acta-personas-consejo-e-m43-m44-ceo.md) (cita en `critico-consolidado.md:47`).
- Relacionados: M34, M23, M26, M13, M24, M25; recordatorio M6 y M38.

## Escopo
Entra: calendario unificado de vencimientos (SST, DIAN, SEGURO, ASCENSOR, LEGAL); asignación de responsable (`owner_role`); evidencia documental (`evidence_document_id`, M16); estado; recordatorio por M6 y M38; cierre con evidencia y auditoría M34.

Não entra nesta fase:
- Sustituir inspección oficial SST ni revisor fiscal (disclaimer del doc).
- Cálculo de fechas legales (la fecha la carga la administración o el catálogo validado por Legal).
- Notificación fuera de horario de contacto (G-LEGAL-COMMS-HORARIO, `critico-consolidado.md:77`).

Público: consejo, administración y revisor fiscal (roles en código).
Shell: DB-B y DB-D (catálogo). Ruta web real `/consejo/calendario` (`apps/web/src/App.tsx:64-65`).

## Atores e permissões
- RBAC real (`apps/api/src/modules/operations/handlers.ts:30-44`): acceso si es council shell **o** rol en `FISCAL_OVERSIGHT_ROLES` (`REVISOR_FISCAL`, `ACCOUNTANT`) **o** `ADMIN_PH`.
- RBAC planejado: `owner_role` por obligación; cierre por responsable con evidencia; consejo firma cuando `council_signature_required` es true (doc).
- Roles y personas de consejo: ver `docs/product/personas-consejo-roles-rbac.md` (G-COUNCIL-SHELL, `critico-consolidado.md:47`).

## Capacidades (lista numerada, cada uma testável)
1. `GET /v1/obligations` retorna `{ items: Obligation[] }` validado por `obligationsListSchema` (`packages/contracts/src/operations.ts:12`).
2. Cada obligación tiene `id`, `copropertyId`, `title`, `due_date`, `area` (`SST|DIAN|SEGURO|ASCENSOR|LEGAL`), `council_signature_required` (`operations.ts:3-10`).
3. Real: acceso restringido por rol (ver Atores). Rol sin permiso devuelve `forbiddenRole` (`handlers.ts:43`).
4. Planejado: `GET /v1/obligations?from=&to=` filtra por rango de fechas (roadmap del doc; el código no acepta esos parámetros).
5. Planejado: campos `owner_role`, `status`, `evidence_document_id`.
6. Planejado: cierre de obligación exige `evidence_document_id` y registra audit M34.
7. Planejado: recordatorio a responsable vía M6 y M38.
8. Planejado: obligación SEGURO se origina de M26 (póliza por vencer).

## Modelo de dados
- Real: sem tabela de obligations. `apps/api/src/db/schema.ts` só tem `managementCompanies`, `coproperties`, `memberships` e auth.
- Fixture em memória: `ObligationRecord` (`apps/api/src/modules/domain/dev-fixtures.ts:32-39`); dados `obl-001` (SEGURO, "Renovación póliza todo riesgo") e `obl-002` (`dev-fixtures.ts:174-191`).
- Planejado (doc): entidad con `due_date`, `owner_role`, `evidence_document_id`, `status`. Sem schema.

## API e contratos
- Rota real: `GET /v1/obligations` (`apps/api/src/app.ts:139-140`), handler em `apps/api/src/modules/operations/handlers.ts:30-44`.
- Contrato real: `obligationSchema` (`packages/contracts/src/operations.ts:3-10`), `obligationsListSchema` (`operations.ts:12`).
- Divergência: doc prevê `from/to`, `owner_role`, `status`, `evidence_document_id`; código não os tem.
- Planejado, não implementado: `POST /v1/obligations/:id/close` (nome no definido en doc).

## Integrações e eventos
- Real: nenhuma integración con M6, M38 ni M34 en código.
- Planejado: M34 (audit de cierre), M23, M26 (SEGURO), M13, M24, M25 (LEGAL), M6 y M38 (recordatorios), M16 (evidencia).

## Estado real no repo (evidência)
- API: `app.ts:139-140`; handler `operations/handlers.ts:30-44`; fixture `dev-fixtures.ts:32-39,174-191`; contrato `packages/contracts/src/operations.ts:3-12`.
- Web: copy `apps/web/src/locales/es-CO.ts:52-54` ("Calendario de obligaciones (M44)"); página `apps/web/src/pages/ConsejoCalendarioPage.tsx`; ruta `apps/web/src/App.tsx:64-65`.
- Divergência de estado: doc `accepted`; código fixture; `critico-consolidado.md:49` `doc cumplido`. Nenhum de los tres significa implementación.

## Critérios de aceite para desenvolvimento
1. Teste: `GET /v1/obligations?from=X&to=Y` devuelve solo obligaciones con `due_date` en el rango (cuando se implemente).
2. Teste: rol sin permiso devuelve error `forbiddenRole` (`apps/api/src/modules/operations/handlers.ts:43`).
3. Teste: cierre sin `evidence_document_id` devuelve 400.
4. Teste: cierre escribe evento en M34.
5. Teste: obligación con `council_signature_required=true` no cierra sin firma de consejo.
6. Teste: recordatorio se programa 30 días antes del `due_date` (valor del doc, verificar con Legal antes de congelar).

## Riscos e dependências
1. Doc declara `accepted` mientras el código es fixture; no tratar como producto pronto.
2. Dependência de M16 (evidencia) y M34 (audit), ambos sin código.
3. Riesgo de promesa de cumplimiento regulatorio: el disclaimer del doc debe aparecer en la UI.
4. Fechas de vencimiento: no hay regla legal en código; cargarlas desde catálogo validado.
5. Dependência de M6/M38 para recordatorios (G-LEGAL-COMMS-HORARIO).

## Fuera de escopo nesta fase
- Cálculo automático de fechas legales, sustitución de inspección SST o de revisor fiscal, notificación fuera de horario.

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M44-1: tabla `obligations` con `owner_role`, `status`, `evidence_document_id` y RLS. Épica E5. Depende de G-TENANT.
- M44-2: `GET /v1/obligations?from&to` con filtro. Épica E5. Depende de M44-1.
- M44-3: cierre con evidencia y audit M34. Épica E5. Depende de M44-1 y M16.
- M44-4: recordatorios M6/M38. Épica E5. Depende de G-LEGAL-COMMS-HORARIO.
- M44-5: alineación de estados con M34 (`accepted` vs fixture). Épica E0. Sin gate.
