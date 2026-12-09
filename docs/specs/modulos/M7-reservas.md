# M7 Reservas de zonas comunes: spec técnica
Status: `fixture` (rotas HTTP reais; persistência em memória, sem tabela de reservas)

Gates:
- G-TENANT: abierto; bloqueia GA E1–E6 (`docs/programa/critico-consolidado.md:80`). Sem RLS, a reserva não pode ir a produção.
- G-HW-OEM: abierto/en progreso; a linha E2 `M12, M7` marca "NO-GO GA OEM" (`critico-consolidado.md:150`). Bloqueia GA de E2 nesse sentido.
- G-OPS: en progreso; R48 (`critico-consolidado.md:186`) registra "Reservas/taskboard/seguridad só doc" como risco. Bloqueia GA de E1 SLA.

Fontes:
- Canônico: [modulo-reservas-zonas-comunes.md](../../product/modulo-reservas-zonas-comunes.md) (front matter `module_id: M7`, `owner_decision: CEO 2026-12-08`)
- Duplicata PWA: [modulo-reservas.md](../../product/modulo-reservas.md). Não tem front matter e diz "Estado: **Completo** (2026-12-08)", o que diverge do código (ver Estado real).
- Catálogo: [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M7 (linha 33): E2+, P1, duas linhas com o mesmo ID (App Residente nativa / PWA Residente).

## Escopo
Entra: listar zonas comunes, listar reservas da copropiedade, criar reserva com validação de solapamento e capacidade, e aprovação `auto` ou `manual` por área.

Não entra nesta fase:
- Depósito e multa (`modulo-reservas.md`: "Fuera GestiaPH MVP").
- App Residente nativa (catálogo, E2+).
- Cancelação e rechazo: não há rota.
- Blackout e RuleSet: só em spec.
- No-show, que vai para M25.

Público: residente e administración. O catálogo não atribui código P-XXX a M7 (usa só prioridade P1); não invento um.
Shell: DB-A/DB-B não estão atribuídos a M7 na tabela maestra. Shell de uso é o admin (`apps/web/src/App.tsx:69`) e a vista residente planejada.

## Atores e permissões
- Criação (`handleCreateReservation`, `apps/api/src/modules/operations/handlers.ts:149-214`): roles `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`. Retorna `forbiddenRole` se nenhum role bate.
- Listagem de áreas (`handleListCommonAreas`, `handlers.ts:110-128`): `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `PORTERIA`, `STAFF`.
- Listagem de reservas (`handleListReservations`, `handlers.ts:130-147`): `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `PORTERIA`.
- RBAC real: checagem de role no handler. Não há checagem de que `unit_id` pertença ao caller (ver Riscos).
- RBAC planejado: reserva em nome de residente com `created_by_user_id` e motivo (`modulo-reservas-zonas-comunes.md`). Não implementado.

## Capacidades (lista numerada, cada uma testável)
1. `GET /v1/common-areas` retorna `{ items: CommonArea[] }` validado por `commonAreasListSchema` (`packages/contracts/src/reservations.ts:22`).
2. `GET /v1/reservations` retorna `{ items: Reservation[] }` validado por `reservationsListSchema` (`reservations.ts:26`).
3. `POST /v1/reservations` aceita `area_id`, `unit_id`, `starts_at`, `ends_at`, `guest_count`. Campo ausente ou inválido retorna 400 `invalid_payload`.
4. Solapamento de horario na mesma área retorna 409 com código `overlap` (teste em `apps/api/src/modules/e2-operations-slice.test.ts:51-72`).
5. `guest_count` acima de `max_occupancy` retorna 409 `capacity`.
6. `area_id` inexistente retorna 409 `unknown_area`.
7. Status inicial: `confirmed` se `approval_mode === "auto"`; `pending` se `manual` (`apps/api/src/modules/domain/dev-fixtures.ts:414-446`).
8. Área `area-bbq` (max 12, auto) e `area-salon` (max 40, manual) existem como fixture (`dev-fixtures.ts:205-220`).
9. Planejado, não implementado: `ends_at > starts_at` validado no servidor (hoje não validado).
10. Planejado, não implementado: `unit_id` pertence à copropiedade e ao caller (hoje não validado).
11. Planejado, não implementado: anticipación entre 24 h e 90 días (`modulo-reservas-zonas-comunes.md`).
12. Planejado, não implementado: máximo 2 reservas activas por unidad (marcado "sugerido" no doc).
13. Planejado, não implementado: Blackout (franjas bloqueadas) e RuleSet por área.
14. Planejado, não implementado: cancelación y rechazo por admin; transição `pending → confirmed|rejected`.
15. Planejado, não implementado: M11 bloqueia franjas durante mantenimiento.

## Modelo de dados
- Real: sem tabela. `apps/api/src/db/schema.ts` só tem `managementCompanies` (l.11), `coproperties` (l.29), `memberships` (l.50) e auth. Migrations `apps/api/db/migrations/` só têm 0000/0001 (sin reservas).
- Fixture em memória, sem tabela: `commonAreas` (`dev-fixtures.ts:205-220`) e `reservations` (`dev-fixtures.ts:222-233`, `res-001`). IDs gerados por `res-${length+1}` (`dev-fixtures.ts:414-446`), o que não é único sob concorrência.
- Planejado (`modulo-reservas-zonas-comunes.md`): entidades `CommonArea`, `Reservation`, `Blackout`, `RuleSet`; `Reservation` com `created_by_user_id` e motivo.

## API e contratos
- Rotas reais (`apps/api/src/app.ts:153-160`):
  - `GET /v1/common-areas` (`app.ts:153`)
  - `GET /v1/reservations` (`app.ts:156`)
  - `POST /v1/reservations` (`app.ts:159`)
- Contratos (`packages/contracts/src/reservations.ts`): `commonAreaSchema` (l.3), `reservationSchema` (l.11, status `pending|confirmed|rejected|cancelled`), listas (l.22, l.26).
- Planejado, não implementado: `PATCH` ou `POST` de cancelación/rechazo; `GET` de Blackout/RuleSet.

## Integrações e eventos
- Planejado: M11 bloqueia franjas (`modulo-reservas-zonas-comunes.md`); no-show a M25; notificação ao residente (M6). Nenhuma integração implementada.
- Eventos de auditoría (M34): não implementados.

## Estado real no repo (evidência)
- API: `app.ts:153-160`; handlers `operations/handlers.ts:110-214`; fixtures `dev-fixtures.ts:205-233,414-446`.
- Web: rota `/admin/reservas` (`apps/web/src/App.tsx:69`); cliente `apps/web/src/api/operations.ts:24-36` (`fetchReservations`, `createReservation`); página `apps/web/src/pages/AdminReservasPage.tsx:7`; copy `apps/web/src/locales/es-CO.ts:82-84` ("Reservas de zonas comunes (M7)"). Esta copy não consta como aprobada en `copy-marketing-interino-es-co.md` (doc vencido).
- Testes: `apps/api/src/modules/e2-operations-slice.test.ts:51-72` (409 overlap). `p0-p1-routes.test.ts` cubre as rotas.
- Divergência: `modulo-reservas.md` diz "Completo"; o código é fixture.

## Critérios de aceite para desenvolvimento
1. Teste: dos horarios que se solapan en la misma área, la segunda creación devuelve 409 `overlap`.
2. Teste: `guest_count > max_occupancy` devuelve 409 `capacity`.
3. Teste: `approval_mode="manual"` crea reserva en `pending`, y `auto` en `confirmed`.
4. Teste (nuevo, cuando exista tabla): dos requests concurrentes para el mismo horario no crean dos reservas `confirmed` (constraint de exclusión).
5. Teste (nuevo): `unit_id` de otra copropiedad o de otra unidad no residente-propietaria devuelve 403.
6. Teste (nuevo): `ends_at <= starts_at` devuelve 400.
7. Teste (nuevo): tercera reserva activa de la misma unidad devuelve 409 (cuando se confirme el límite).
8. Ningún test debe depender de fixture en memoria para declarar cumplido el requisito de persistencia.

## Riscos y dependências
1. `unit_id` no vinculado al caller: un RESIDENTE puede reservar para cualquier unidad de la copropiedad (`handlers.ts:149-214`).
2. Sin constraint de solapamiento en BD: la detección es en memoria, sin garantía con concurrencia.
3. IDs `res-${length+1}` en fixture: no sirven para persistencia.
4. Dependencia de G-TENANT (RLS) antes de tabla real.
5. Dependencia de M11 para bloqueo de franjas (todavía sin OT real; ver M11).

## Fuera de escopo nesta fase
- Depósito, multa, App nativa, no-show (M25), calendario nativo con MQTT (`critico-consolidado.md:186`, NO-GO GA).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- M7-1: tabla `common_areas` y `reservations` con RLS por `coproperty_id`. Épica E2. Depende de G-TENANT.
- M7-2: constraint de exclusión de horario por área (Postgres). Épica E2. Depende de M7-1.
- M7-3: validación de `unit_id` contra membresía del caller y `ends_at > starts_at`. Épica E2.
- M7-4: cancelación y rechazo (`PATCH /v1/reservations/:id`), con auditoría. Épica E2. Depende de M34 (audit).
- M7-5: Blackout y RuleSet por área; anticipación 24 h–90 días; límite de 2 activas por unidad. Épica E2. Depende de decisión de producto sobre el límite (sugerido).
- M7-6: integración con M11 para bloqueo de franjas. Épica E5. Depende de M11-2.
- M7-7: reconciliar `modulo-reservas.md` (duplicata PWA) con el canónico y corregir "Completo". Épica E0. Sin gate.
