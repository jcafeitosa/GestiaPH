---
title: Matriz spec x código dos módulos com código (drift)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Matriz spec × código — 2026-12-10

Gerada pela faixa livre do [plano de retomada](plano-retomada-2026-12-10.md) para os 16 módulos que já têm código: M1, M2, M3, M4, M5, M7, M9, M11, M14, M21, M32, M33, M35, M36, M43, M44. Serve para que ninguém reimplemente o que já existe nem confie no que não existe.

Tipos: **a** = a spec diz "planejado/não existe" mas o código já tem · **b** = a spec diz que existe e o código não tem (ou não bate) · **c** = testes `T-n` que a spec dá como planejados e já existem, ou o contrário.

**Como ler:** leitura estática feita por agentes Haiku, **não revisada por pessoa**; os testes não foram executados por eles. Uma amostra de 6 afirmações foi conferida contra o código em 2026-12-10 e todas procederam, com diferença de 1 a 2 linhas em alguns números de linha. Conferir o arquivo antes de citar uma linha. Os "286 pass" que aparecem nos cabeçalhos de M5, M7, M21 e M33 eram corretos em 2026-12-09; a suíte atual tem 320.

Resumo de achados mais relevantes:
- **M36:** `approval` e `approval_vote` existem; a spec ainda descreve voto de fixture no corpo.
- **M43:** a rota pública `GET /v1/public/vendor-bids/:token` nunca responde 200 (404, 410 ou 501) e não devolve `coproperty_id`; o defeito G-VENDOR-PII da spec já foi corrigido.
- **M35:** `GET /v1/finance/month-close` responde sempre 501; o fixture que a spec descreve já não existe.
- **M14 e M32:** `country_code` existe em `coproperties`, `units`, `persons` e `coefficient_version`; as specs dizem que não.
- **M21 e M33:** tabelas `security_incident` e `sac_ticket` existem com RLS; o corpo de §9 ainda diz que não.
- **Todas:** as referências de linha de §9 estão obsoletas (`dev-fixtures.ts` passou de 532 para 76 linhas).

## Grupo: M1 a M4

Checkout: `/Users/jcafeitosa/orca/projects/GestiaPH.worktrees/retomada` (HEAD `0996c48`, origin/main).
Legenda de tipo: **(a)** spec diz planejado/ausente, codigo tem; **(b)** spec diz que existe/tem outro comportamento, codigo nao bate; **(c)** teste T-n listado como planejado que ja existe (ou o inverso).
Nada foi alterado no repositorio. Testes nao foram executados (dependem de `TEST_DATABASE_URL`); a nota "gated" indica que o teste so roda com Postgres.

Nota de workspace: `apps/api/src/tenant/mqtt-isolation.test.ts` aparece como `??` (nao versionado) no worktree. Tudo o mais citado esta em HEAD.

---

### M1 Directorio (`docs/specs/modulos/M1-directorio.md`)

Contagem: **a=2, b=7, c=6**

| item (RN/US/T/rota/tabela) | spec afirma | codigo (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela `coproperties`, coluna `country_code` | Estado real L140: "ausente" (`schema.ts:86`); schema L74 diz que a coluna "ainda nao existe" | `apps/api/src/db/schema.ts:97` (dentro de `coproperties`, bloco 88-160) | a |
| Teste de isolamento de unidad | Estado real L145: "ausente; nao ha teste para unidad" | `apps/api/src/tenant/m1-directorio-rls.test.ts:50` (T-1 unit leitura), `:57` (insert), `:69` (update). Gated por `TEST_DATABASE_URL` (`:18`) | a |
| T-1 cross-tenant de unidad | "Testes planejados. Nenhum existe para M1" (L155) | `apps/api/src/tenant/m1-directorio-rls.test.ts:50,57,69,80,87,99` (gated) | c |
| T-2 soma != 100 % rejeitada em publish (422) | idem | `apps/api/src/modules/directorio/service.test.ts:279` "publish rejects values whose sum is not exactly 100 %" (gated, `:44`) | c |
| T-3 import com uma linha invalida nao grava nada | idem | `apps/api/src/modules/directorio/service.test.ts:134` "import is all-or-nothing" (gated); tambem `handlers.test.ts:206` (422 com relatorio por linha, sem DB) | c |
| T-4 residente recebe 403 em POST `/v1/units` | idem | `apps/api/src/modules/directorio/handlers.test.ts:54` "residente gets 403 on POST /v1/units (spec T-4)" (sem DB) | c |
| T-5 publicar nova versao nao altera a anterior | idem | `apps/api/src/modules/directorio/service.test.ts:235` "a newer version supersedes the previous one and leaves its values unchanged (RN-3)" (gated) | c |
| T-6 `unit_code` duplicado: 409 na mesma copropiedad, aceita em outra | idem | `apps/api/src/modules/directorio/service.test.ts:87` (duplicado, 409 por constraint), `:93` (outra copropiedad aceita) (gated) | c |
| RN-2 / T-8: soma lida de `jurisdiction_rule` por `country_code`; sem linha, publish falha fechado | RN-2 L61-62; NFR L127 "Regra por pais, nao constante"; T-8 L166 | Soma fixa: `apps/api/src/modules/directorio/service.ts:373` (`coalesce(sum(...), 0) = 100`). Nenhuma consulta a `jurisdictionRules` em `service.ts` (import na L2 nao inclui). Comentario do codigo em L371 | b |
| POST `/v1/coefficients/versions`: 422 soma != 100 % | Contrato L102: "422 soma ≠ 100 % (RN-2)" na criacao | Criacao nao checa soma: `apps/api/src/modules/directorio/service.ts:276-277` ("the sum is NOT checked"). Checagem so em publish: `service.ts:371-376` | b |
| `jurisdiction_rule` sem RLS | L7 e L141: "`jurisdiction_rule` nao tem RLS (so grant SELECT)" / "sem RLS" | `apps/api/db/migrations/0015_rls_gap.sql:12-13` (`ENABLE ROW LEVEL SECURITY` + policy `jurisdiction_rule_app_read`) | b |
| GET `/v1/units`: papel `copropietario (propria)`; US-4 / T-7 | L96: copropietario pode ver a propria unidad | `apps/api/src/modules/directorio/handlers.ts:80-87` (`readContext`): so admin_ph, director e consejo; demais recebem 403 `forbiddenRole` (`:86`). Nenhum teste de copropietario em `directorio/` | b |
| GET `/v1/persons`: papel so `admin_ph` | L99: `admin_ph` (matriz L39: director "pendente Q-5") | `apps/api/src/modules/directorio/handlers.ts:80-92` (director e consejo leem; `personForReader` remove contato para nao-admin). Testes: `read-roles.test.ts:153` (director), `:178` (consejo, so nome) | b |
| GET `/v1/coefficients/current`: `admin_ph`; copropietario (propria) | L101 | `apps/api/src/modules/directorio/handlers.ts:80-87` (director e consejo leem). Teste: `read-roles.test.ts:186` "director and consejo pass the coefficient read gate". Copropietario recebe 403 | b |
| POST `/v1/onboarding/imports`: 202 com `import_id` | L104: "202 com `import_id`" | `apps/api/src/modules/directorio/handlers.ts:288`: `201` com `{ inserted }`; sem `import_id`. (A propria spec, L147, diz "sem 202/import_id") | b |

Observacao: a spec cita `app.ts:178-188` para as rotas de M1; no codigo estao em `apps/api/src/app.ts:186-196`.

---

### M2 Acesso e roles (`docs/specs/modulos/M2-acceso-roles.md`)

Contagem: **a=4, b=2, c=1**

| item (RN/US/T/rota/tabela) | spec afirma | codigo (path:linha) | tipo |
| --- | --- | --- | --- |
| `POST /v1/memberships/invitations` e `/accept` (convites) | Estado real L157: "Ausente: Convites..." ; L114 diz "Implementado"; L21 "planeado" | Rotas: `apps/api/src/app.ts:163-164`. Handlers: `apps/api/src/tenant/invitations.ts:29` (create), `:111` (accept). Tabelas `membership_invitation` (`schema.ts:406`) e migration `0010_m2_invitations_audit.sql` | a |
| Rotas `/v1/platform/*` (plataforma) | L157 "Ausente: ... rutas `/v1/platform/*`"; L56 e L22 "planeado" | Rotas: `apps/api/src/app.ts:227` (`GET /v1/platform/coproperties`), `:230` (`POST /v1/platform/support-sessions`). Handlers em `apps/api/src/modules/platform/handlers.ts`; testes em `apps/api/src/modules/platform/platform.test.ts:52-187` | a |
| Eventos e auditoria | L118: "Ningun evento emitido hoy. Busqueda de auditoria en `auth` y `tenant` sin resultados" | Auditoria existe: `apps/api/src/tenant/audit.ts:4` (tipo `AccessAuditAction`); escrita em `apps/api/src/tenant/invitations.ts:86` (`invitation.create`), `:181` (`invitation.accept`), `apps/api/src/tenant/routes.ts:141` (`coproperty.switch`). Evento em `event_store`: `apps/api/src/modules/platform/handlers.ts:100` | a |
| `coproperties.country_code` | L85: "(`country_code` planejado)"; "ausente hoje" | `apps/api/src/db/schema.ts:97` | a |
| T-3: login sem e-mail verificado e rejeitado | §10 L166: "planeado" | `apps/api/src/auth/auth.test.ts:85` "unverified account is rejected; after verifying the link, sign-in succeeds" | c |
| RN-7 / §9 L135 / risco 3: `requireEmailVerification: false` (`auth.ts:14`), login sem verificacao | Spec afirma que nao ha verificacao de e-mail | `apps/api/src/auth/auth.ts:16`: `requireEmailVerification: true`; `:18-31` (`emailVerification` com envio). Spec D-3 (L201) ja diz "implementado em 59e4c37" | b |
| §5 L92: migrations "`meta/_journal.json` lista solo estas dos" (0000 e 0001) | Pasta de migrations so com 0000 e 0001 | `apps/api/db/migrations/` contem 0000 a 0017 (ex.: `0010_m2_invitations_audit.sql`, `0011_membership_invitation_state_guard.sql`, `0013_operations_tenant_tables.sql`). Nao abri o conteudo de `meta/_journal.json` | b |

Itens confirmados como consistentes (nao sao drift, so para referencia): `DELETE /v1/memberships/:user_id` ausente (nao ha `.delete(` em `apps/api/src/app.ts`); 2FA/MFA ausente (grep `twoFactor|two_factor|totp` sem resultado); `roles.ts` tem 13 ids; T-4 (403 por role em operations) existe em `apps/api/src/modules/operations/handlers.test.ts:100`.

---

### M3 Porteria (`docs/specs/modulos/M3-porteria.md`)

Contagem: **a=1, b=2, c=2**

| item (RN/US/T/rota/tabela) | spec afirma | codigo (path:linha) | tipo |
| --- | --- | --- | --- |
| ACL do broker MQTT | Risco 1 (L309): "ACL inexistente hoje em `infra/mqtt/mosquitto.conf`"; C-1 (L282): "Sem ACL" | `infra/mqtt/mosquitto.conf:6` (`acl_file /mosquitto/config/acl`); gerador `infra/mqtt/provision-agent.sh` (existe); testes do gerador em `apps/api/src/tenant/mqtt-isolation.test.ts:75-157` (nao versionado, ver nota) | a |
| Broker MQTT aceita conexao anonima na 1883 | NFR L198: "`allow_anonymous true`"; Estado L214; C-1 L282; Bloqueios D5 | `infra/mqtt/mosquitto.conf:3` (`listener 1883`), `:4` (`allow_anonymous false`), `:5` (`password_file`) | b |
| `GET /v1/porteria/visitors` como fixture | API L145 "Existente (fixture)"; Estado L205 "`fixture`" | Handler le tabela persistida: `apps/api/src/modules/operations/handlers.ts:408-419` (role `PORTERIA`/`ADMIN_PH` em `:414`) -> `apps/api/src/modules/operations/store.ts:368-371` (`listVisitors`, RLS) -> `apps/api/src/db/schema.ts:677-688` (`visitor_log`). Spec Estado L206 ja diz "persistido (parcial)" | b |
| T-8: broker recusa conexao anonima e topico de outro tenant | §10 L231: planejado | `apps/api/src/tenant/mqtt-isolation.test.ts:55-73` (conf estatica, roda sempre), `:75-157` (gerador de ACL com escopo por `coproperty_id`), `:259` `describe.skipIf(!live)` "live broker refuses unauthenticated clients" (so com `MQTT_TEST_HOST`/`MQTT_TEST_PORT`, `:170-172`). Arquivo nao versionado | c |
| T-2: portaria de A nao lista nem ve B | §10 L225: planejado | Parcial: `apps/api/src/modules/operations/tenant-isolation.test.ts:185` (describe gated por `TEST_DATABASE_URL`, `:175`) cobre `visitor_log` entre tenants; nao testa rota de visita (rota inexistente) | c |

Itens nao encontrados (consistentes com a spec, nao sao drift): rotas `POST /v1/porteria/visits`, `check-in`, `check-out`, `revoke`, `escalate`, `timeline`; `POST /v1/access/doors/:id/unlock`; `POST /v1/webhooks/access/:vendor`; tabelas `visits`/`visit_events`; eventos `VisitorArrived` etc.; `document_required`, `reason_required`, `visit_expired`, `visit_not_active`, `client_event_id`, `remote_unlock`; biometria; `apps/api/src/access/` e `apps/access-agent/` (nao existem).

---

### M4 Paqueteria (`docs/specs/modulos/M4-paqueteria.md`)

Contagem: **a=1, b=2, c=1**

| item (RN/US/T/rota/tabela) | spec afirma | codigo (path:linha) | tipo |
| --- | --- | --- | --- |
| Testes de paquetes "ausentes" | Estado L173: "tests de paquetes ... ausente (solo visitantes em `p0-p1-routes.test.ts:58-68`)" | `apps/api/src/modules/operations/handlers.test.ts:97` (`GET /v1/parcels/pending` na matriz de 403 por role); `apps/api/src/modules/operations/tenant-isolation.test.ts:159-162` (tabela `parcel`, insert em A invisivel sob B, gated por `TEST_DATABASE_URL`) | a |
| `GET /v1/parcels/pending` como fixture | API L127: "(existe, fixture)"; L167: "**fixture**" | Consulta tabela persistida: `apps/api/src/modules/operations/store.ts:374-377` (`listParcels`, RLS) -> `apps/api/src/db/schema.ts:691-703` (`parcel`, com RLS). Handler: `apps/api/src/modules/operations/handlers.ts:421-430` | b |
| Label de UI "Paquetes pendientes (M4)" | L172: `apps/web/src/locales/es-CO.ts:96` = "Paquetes pendientes (M4)"; a corrigir | `apps/web/src/locales/es-CO.ts:133`: "Paquetes pendientes" (sem "(M4)") | b |
| T-6: residente de A nao ve paquete de B (404) | §Testes L182: planejado | Parcial: `apps/api/src/modules/operations/tenant-isolation.test.ts:159-162` (nivel de tabela `parcel`, nao de rota nem 404) | c |

Itens nao encontrados (consistentes com a spec): `POST /v1/parcels`, `notify`, `deliver`, `return`; `parcels`/`parcel_transitions`/`parcel_notifications`/`coproperty_parcel_settings`; `Idempotency-Key` (nenhuma ocorrencia em `apps/api/src`); OTP; eventos `Parcel*`; `parcel` em `packages/contracts/src/`. Unica rota de paquete em `apps/api/src/app.ts:203` (GET).

---

### Notas gerais (nao contam como itens)

- Referencias de linha desatualizadas nas specs (conteudo bate, numero nao): M1 cita `app.ts:178-188` (real 186-196); M2 cita `app.ts:117-124` e `:61` (real ~157-166 e 149); M3 cita `app.ts:147-148` (real 200-202), `handlers.ts:369-380` (real 408-419), `compose.yaml:61` (real 58); M4 cita `app.ts:150-151` (real 203), `operations.ts:65-66` (real 117-118), `handlers.ts:382-390` (real 421-430).
- Testes de Postgres (M1 T-1 a T-6 em `service.test.ts`, `m1-directorio-rls.test.ts`; M2 `tenant-rls.test.ts`; M3/M4 `tenant-isolation.test.ts`) so rodam com `TEST_DATABASE_URL`. A existencia do teste e confirmada; a execucao nao foi verificada aqui.
- Status "ausente" de tabelas, rotas e codigos de erro de M3/M4 foi confirmado por grep sem resultado em `apps/api/src`, `packages/contracts/src` e `apps/api/db/migrations`.

## Grupo: M5, M7, M9 e M11

Base de leitura: worktree `/Users/jcafeitosa/orca/projects/GestiaPH.worktrees/retomada` (origin/main, commit 0996c48). Nada foi alterado no repo. Testes não foram executados; "existe" significa que o arquivo e o nome do teste estão no código. Os testes marcados como DB-gated só rodam com `TEST_DATABASE_URL`.

Tipos: (a) spec diz planejado/não existe, código já tem; (b) spec diz que existe ou afirma um comportamento, código não tem ou não bate; (c) teste T-n que a spec lista como planejado e que já existe (c), ou teste que a spec diz existir e não existe.

Contagem: M5 a=1 b=2 c=3 | M7 a=6 b=7 c=4 | M9 a=2 b=6 c=5 | M11 a=4 b=2 c=2

---

### M5 PQRS (`docs/specs/modulos/M5-pqrs.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| RN-2 / T-2 / D-10 (fallback de `type_code`) | Código fora da lista "cai em PQRS-PET sem erro" (`routing.ts:17-20`); T-2 espera fallback; D-10 diz "Tipo desconhecido cai em PQRS-PET (código)". | `routing.ts:18-22` devolve `null` para código desconhecido; `handlers.ts:101-107` responde 400 `invalid_type_code`. O teste `routing.test.ts:11-13` afirma `normalizePqrsTypeCode("PQRS-XYZ")` `toBeNull()`. Fallback para PET só ocorre com campo ausente/não string (`routing.ts:19`). | b |
| §6 API, erros do `POST /v1/pqrs` | Lista 400 `invalid_json`, 400 `invalid_subject`, 403. | Código também responde 400 `invalid_type_code` (`handlers.ts:101-107`) e 400 `invalid_payload` (`handlers.ts:84-89`). | b |
| §5, §7, §9 (eventos / outbox) | "Não há evidência de outbox para PQRS em `apps/api/src`"; "sem envelope de evento". | Infra de event store com outbox relay existe: `db/schema.ts:368-372` (tabela `event_store`, ADR-024), `events/event-store.ts:10` (`EVENT_TYPE_PATTERN` aceita `pqrs.case.created.v1`), `events/event-store.ts:68` (`appendEvents`). Sem produtor de PQRS: `handlers.ts:65-115` não chama. | a |
| T-4 (isolamento de PQRS por copropiedad) | Planejado. | Existe probe de RLS: `modules/operations/tenant-isolation.test.ts:81` (`table: "pqrs"`), teste `operations tables: a row created under coproperty A is invisible under coproperty B` > `pqrs` (`:185-187`, DB-gated). Cobre SQL/RLS, não `GET /v1/pqrs` nem `GET /v1/pqrs/:id`. | c |
| T-1 (subject de 2 caracteres → 400) | "Existe parcialmente; falta teste explícito." | `modules/operations/handlers.test.ts:173-179` testa subject numérico → `invalid_subject`, não o caso de 2 caracteres. Sem teste de 2 caracteres. | c |
| T-2 (roteamento M5/M25/M11) | Planejado. | `routing.test.ts:4-27` (normalização e palavras de manutenção); `modules/e2-operations-slice.test.ts:26-44` (manutenção → M11, DB-gated). Nenhum teste de `PQRS-DEN` → M25 (grep `PQRS-DEN` em `*.test.ts` sem resultado). | c |

Notas M5 (não contadas): `GET /v1/pqrs` está em `app.ts:184` (spec: :142). Override de manutenção em `handlers.ts:109-111` (spec: :97-100). Teste "residente can create pqrs" em `p0-p1-routes.test.ts:67-80` (spec: :70). Teste de manutenção em `e2-operations-slice.test.ts:26-44` (spec: :31-48). Web: `api/operations.ts:77-84` (spec: :16-21); `createPqrs` envia só `subject`, então a UI nunca envia `type_code`.

Risco (não contado): `store.ts:218-222` e `handlers.ts:50-57` expõem a lista completa de PQRS da copropiedad a RESIDENTE/COPROPIETARIO (D-4 em aberto).

---

### M7 Reservas (`docs/specs/modulos/M7-reservas.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| §Modelo: "Não há tabela de unidades" (`memberships` sem `unit_id`) | Não há tabela de unidades; `unit_id` só como texto livre. | Tabela `unit` existe: `db/schema.ts:161` (`units`, `unique("unit_id_coproperty_unique")` em `:178`). Tabela `unit_membership` com `unit_id`: `db/schema.ts:214-218`. | a |
| §Modelo: tabelas "planejadas" `common_areas` e `reservations` (RLS planejada) | Tabelas planejadas, RLS planejada. | Existem `common_area` (`db/schema.ts:563-577`) e `reservation` (`db/schema.ts:579-`), com RLS e policies na migration `apps/api/db/migrations/0013_operations_tenant_tables.sql` (`common_area_tenant_isolation`, `reservation_tenant_isolation`). Nome da tabela difere da spec (singular). | a |
| §Integrações: "Sem envelope de evento no repo" | Sem envelope de evento no repo (`cluster-plataforma.md` L92). | Event store existe: `db/schema.ts:372`; `events/event-store.ts:68` (`appendEvents`, para "same transaction as the domain change"). Nenhuma rota de reserva o usa (`handlers.ts:156-235`). | a |
| RN-4 / T-7 (`auto` → `confirmed`, `manual` → `pending`) | T-7 planejado. | Regra já implementada: `store.ts:305` (`area.approvalMode === "auto" ? "confirmed" : "pending"`). Sem teste (grep sem resultado). | a |
| T-14 (reserva `cancelled` não bloqueia horário) | Planejado; "Fixture ignora cancelled". | Comportamento no SQL: `store.ts:288` (`notInArray(status, ["cancelled", "rejected"])`). Não há rota de cancelamento. Sem teste. | a |
| §Estado real: "Não há teste para `capacity`, `unknown_area`, `approval_mode`" | Não há teste para `capacity`. | `modules/operations/handlers.test.ts:157-163` ("over the area maximum... 409 capacity", DB-gated). `unknown_area` e `approval_mode` sem teste. | a |
| §Modelo, observação e T-13 (solapamento por texto ISO) | "O código compara ISO como texto (`dev-fixtures.ts` L389–395)". | Comparação por `Date`/`timestamptz`: `store.ts:260-261` (`new Date(...)`) e `store.ts:289-290` (`lt`/`gt` em coluna timestamptz, `db/schema.ts:586-587`). `rangesOverlap` não existe no repo (grep sem resultado). | b |
| Referências de fixture (`dev-fixtures.ts` L227, L389–395, L398–400, L414–441) | Lógica de solapamento e `createReservation` em `dev-fixtures.ts`. | `apps/api/src/modules/domain/dev-fixtures.ts` tem 76 linhas e nenhuma menção a reserva/pqrs. A lógica está em `store.ts:256-311`; seed em `store.ts:381-420` (`res-001`, unit `"1204"` em `:414`). | b |
| T-3 / lacuna (b): `ends_at > starts_at` "não validado, hoje passa" | Hoje passa (sem validação). | `store.ts:262-268` retorna `invalid_range` quando `startsAt >= endsAt`; `handlers.ts:221-223` mensagem; `handlers.ts:230` status 400. | b |
| Lacuna (c) / T-6: `guest_count` "aceita negativo ou zero" | Hoje passa. | `handlers.ts:205-210` exige inteiro ≥ 1 (400 `invalid_payload`). Ver também c4 abaixo. | b |
| Lacuna (d): `starts_at`/`ends_at` "não validados como ISO" | Não validados. | `store.ts:262-266` (`Number.isFinite(new Date(...).getTime())`). | b |
| §API, erros do `POST /v1/reservations` | Lista 400 `invalid_payload` ("Faltan campos"), 403, 409 `overlap`, `capacity`, `unknown_area`. | Código também responde 400 `invalid_range` (`handlers.ts:221-223, 230`) e 400 `invalid_payload` com mensagem de inteiro ≥ 1 (`handlers.ts:205-210`). Ambos omitidos na spec. | b |
| §Web: `AdminReservasPage.tsx L19–22` (demo com `area-salon`, `unit_id: "admin-demo"`, data fixa 2026-01-10) | Página de admin com formulário demo. | `apps/web/src/pages/AdminReservasPage.tsx:8-39` é só lista (`fetchReservations`), sem POST. A string `admin-demo` não existe no repo (grep sem resultado). | b |
| T-1 (GET common-areas com header de outra copropiedad) | Planejado. | Existe só probe de RLS em SQL: `modules/operations/tenant-isolation.test.ts:86` (`common_area`) e `:101` (`reservation`), DB-gated. Não testa a rota `GET /v1/common-areas`. | c |
| T-2 (duas reservas sobrepostas) | "Existe parcial em `e2-operations-slice.test.ts` L51–72". | `modules/e2-operations-slice.test.ts:46-67` ("reservation overlap returns 409 es-CO", DB-gated). | c |
| T-5 (`guest_count` > `max_occupancy`) | "409 `capacity` sem teste hoje". | `modules/operations/handlers.test.ts:157-163` (DB-gated). | c |
| T-6 (`guest_count` negativo ou zero) | "Aceita valor inválido (hoje passa)". | `modules/operations/handlers.test.ts:143-155` (`test.each`: "3", 2.5, 0, -1, null → 400 `invalid_payload`, DB-gated). | c |

Notas M7 (não contadas): `app.ts:206-213` (spec: :153-160); `handlers.ts:156-235` (spec: :149-214); `api/operations.ts:86-89` (spec: :24-37); `App.tsx:100` (spec: :69); `es-CO.ts:111-114` (spec: :81-85). `p0-p1-routes.test.ts` não cobre reservas: confirmado (sem resultado). T-8 (residente com `unit_id` alheio) continua sem código nem teste, consistente com a spec. Lacuna (a) continua verdadeira: `handlers.ts:195, 213` passa `unit_id` do body sem checar o caller.

---

### M9 Pagos en línea (`docs/specs/modulos/M9-pagos-en-linea.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| §5 / RN-5: `payment_webhook_events` "planejado" com `UNIQUE(provider, dedupe_key)`, `coproperty_id` nulo | Tabela planejada, não existe. | Existe `wompi_webhook_events` (`db/schema.ts:355-366`), com `checksum` UNIQUE (`schema.ts:358`; `db/migrations/0002_wompi_webhook_events.sql:9`) e RLS deny-all para o app role (`db/migrations/0009_wompi_events_rls_deny.sql`). Sem `coproperty_id`, sem `country_code`, sem `dedupe_key`. | a |
| T-10 (propriedades variáveis do checksum lidas do evento) | Planejado. | O comportamento existe: `wompi/webhook.ts:36-38` (loop sobre `signature.properties` com `readPath`). Sem teste explícito: `wompi/webhook.test.ts:5-` só valida a amostra da doc. | a |
| RN-7 / C-2 / D-3 / T-7: `WOMPI_ENV` "cai em sandbox sem error (`config.ts:28-30`)" | Defeito atual. | Corrigido: `wompi/config.ts:39-42` lança `WOMPI_ENV is required and must be 'sandbox' or 'production'`. | b |
| §3, §9, RN-4: "webhook responde 200 sem persistir" (cabeçalho e linha de `app.ts`: "valida, no persiste"; §9 `:109-115` "200 sem escritura") | Não persiste. | Persiste antes de responder: `payments/wompi-routes.ts:138-151` (`store.insertIfAbsent`, 500 `persist_failed` em `:150`); resposta 200 em `:154-159`. A própria spec contradiz RN-4 e §9 `:137-149`. | b |
| §9 / §Modelo: "`apps/api/src/db/migrations`: solo 0000 y 0001" | Só duas migrations. | O diretório `apps/api/src/db/migrations` não existe. As migrations estão em `apps/api/db/migrations/` e vão de `0000` a `0017` (incluem `0002_wompi_webhook_events.sql`, `0008_hardening_indexes.sql`, `0009_wompi_events_rls_deny.sql`). | b |
| §9: fixture `wompi_matched: true` em `dev-fixtures.ts:164-171` | Fixture existe. | Não encontrado em `apps/api/src`. O campo existe só como contrato: `packages/contracts/src/finance.ts:7`. | b |
| §9: stub `delinquent_units: 0` em `integrations/openbot/tools.ts:33-37` | Stub com campo numérico. | `integrations/openbot/tools.ts:34-41` responde `{ ok: false, code: "not_implemented", message_es_co: "Resumen de cartera aún no está disponible..." }`. Não existe `delinquent_units`. | b |
| §6: tabela de erros do webhook | Lista 400, 403, 503. | Omite 500 `persist_failed` (`payments/wompi-routes.ts:150`), coberto por `payments/wompi-webhook.test.ts:103-107`. | b |
| T-7 (arranque sem `WOMPI_ENV` deve falhar) | "Hoy cae en sandbox". | `wompi/config.test.ts:16-24` ("throws when... WOMPI_ENV is unknown / is missing"). | c |
| T-1 (checksum inválido não muda estado) | Planejado. | `payments/wompi-webhook.test.ts:87-100` ("tampered signed body is rejected before any write", espera 403). | c |
| T-2 (200 antes do commit; falha de base devolve 200) | Planejado. | `payments/wompi-webhook.test.ts:103-107` ("store failure returns 500 so Wompi redelivers", espera `persist_failed`). | c |
| T-3 (mesmo `dedupe_key` duas vezes → duas filas) | Planejado. | `payments/wompi-webhook.test.ts:79-86` (redelivery → `duplicate`) e `:121-` (mesmo evento 2x → 1 linha). A dedupe é por `checksum`, não por `dedupe_key`. | c |
| T-5 (`checkout-signature` valida `amountInCents`) | Planejado. | Parcial: `payments/wompi-routes.test.ts:44-75` cobre só `currency`. Não há teste de `amountInCents` nem de `reference` (`wompi-routes.ts:71-73`, RN-1 / C-7 segue aberta). | c |

Notas M9 (não contadas): `payments/` não tem teste HTTP via `app.handle`, mas os testes chamam os handlers diretamente, o que bate com a afirmação da spec. Linhas de `app.ts` mudaram: merchant-config em `app.ts:238-240`, checkout em `:241-243`, webhook em `:244-246`, discovery em `:116-118` (spec: :179-187 e :98-101). `wompi/client.ts` `createTransaction` continua sem chamadas, como a spec afirma. Contradição interna a registrar: §9 linha de `app.ts` diz "valida, no persiste" enquanto RN-4 diz que persiste.

---

### M11 Mantenimiento (`docs/specs/modulos/M11-mantenimiento.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| §2 G-TENANT e §9 "RLS real en tablas de M11: No existe" | RLS de M11 ausente. | RLS em `work_task` existe: migration `apps/api/db/migrations/0013_operations_tenant_tables.sql` (`ALTER TABLE "work_task" ENABLE ROW LEVEL SECURITY`; policy `work_task_tenant_isolation`); `db/schema.ts:630`; probe em `modules/operations/tenant-isolation.test.ts:106`. | a |
| §9 "Tablas `work_task`, `work_order`, `task_activity`: No existe en `apps/api/src/db/schema.ts` \| ausente" (§5 diz "Hoy existe") | `work_task` ausente. | `work_task` existe: `db/schema.ts:607-632`. `work_order` e `task_activity` continuam ausentes (consistente). A própria spec contradiz §5 e §9 `store.ts:313`. | a |
| §7: "no hay outbox ni consumidor de M11 en código" | Sem outbox. | Event store/outbox existe (`db/schema.ts:372`; `events/event-store.ts:68`). Sem produtor nem consumidor de M11 (consistente com a spec). | a |
| §6: 403 de GET/PATCH "código exacto no verificado [INFERENCE]" | Código não verificado. | Código verificado: `errorResponse("forbiddenRole")` → `forbidden_role` (`tenant/errors.ts:89-90`; `modules/operations/handlers.ts:245, 259`), testado em `modules/operations/handlers.test.ts:100-109`. | a |
| §5.1 `work_task` "planeado; forma base em workforce.ts" (colunas `country_code`, `assignee_staff_id`, `updated_at`; `id uuid`; índice único parcial de RN-10) | Forma-alvo com colunas listadas. | Tabela real: `db/schema.ts:607-632` com `id text`, `source_id text`, sem `country_code`, sem `assignee_staff_id`, sem `updated_at`, sem índice único em `(coproperty_id, source_type, source_id)`. Contrato `packages/contracts/src/workforce.ts:3-18` também não tem esses campos. | b |
| RN-5 / §1 / §9 / C-2 "fixture `dev-fixtures.ts:448-463`" e `dev-fixtures.ts:370-387` | Dados e regras em fixture. | `apps/api/src/modules/domain/dev-fixtures.ts` tem 76 linhas e não contém workforce. Dados e queries estão em Postgres: `modules/operations/store.ts:313-332` (listar e atualizar), seed `task-002` em `store.ts:434`. | b |
| T-9 (`porteria` não pode PATCH) | Planejado, "sem test hoje". | `modules/operations/handlers.test.ts:77-82` (PATCH `/v1/workforce/tasks/t-1` com `DEV_USER_DELTA`, que é `porteria` em `tenant/dev-store.ts:35-40`), dentro da suite não DB-gated de `handlers.test.ts:100-109`. | c |
| T-8 (leitura de tarefas de outro coproperty → vazio) | Planejado. | Parcial: probe `work_task` em `modules/operations/tenant-isolation.test.ts:106-120` (DB-gated), no nível SQL/RLS, não via `GET /v1/workforce/tasks`. | c |

Notas M11 (não contadas): T-1, T-2, T-4 a T-7 não têm teste (confirmado: sem `invalid_status` nem `not_found` em `*.test.ts`). T-3 existe em `e2-operations-slice.test.ts:26-44` (spec: :31-49). Linhas desatualizadas: rotas em `app.ts:215-218` (spec: :162-167); handlers GET/PATCH em `handlers.ts:237-249` e `:251-300` (spec: :216-278); `invalid_status` em `handlers.ts:285-290`; `not_found` em `handlers.ts:297-300`; regex de manutenção em `routing.ts:32-36` (spec: :34-39); `App.tsx:101` (spec: :70); menu em `es-CO.ts:104` (spec: :75). Contrato `packages/contracts/src/workforce.ts:3-22` bate com a spec. `AdminTareasPage.tsx` só lista, sem PATCH, como a spec afirma.

---

### Referências de linha desatualizadas (não contadas como drift)

Os itens acima já trazem as linhas corretas. Resumo das linhas da spec que deslocaram sem mudança de conteúdo: M5 `app.ts:142` vira `:184`; M7 `app.ts:153-160` vira `:206-213`; M9 `app.ts:179-187` vira `:238-246`; M11 `app.ts:162-167` vira `:215-218`. Os testes e handlers seguem o mesmo padrão. Para as referências citadas dentro das specs como "dev-fixtures.ts", o arquivo atual é `apps/api/src/modules/domain/dev-fixtures.ts` (76 linhas) e não contém o conteúdo citado. Os dados de operação estão em `apps/api/src/modules/operations/store.ts`.

## Grupo: M14, M21, M32 e M33

Base: worktree `/Users/jcafeitosa/orca/projects/GestiaPH.worktrees/retomada` (origin/main, commit 0996c48). Caminhos de código são relativos a essa raiz. Leitura apenas; nada foi alterado.

Tipos: (a) spec diz "planejado/não existe" e o código já tem; (b) spec diz que existe (ou descreve estado/linha) e o código não bate; (c) T-n planejado que já existe, ou teste citado pela spec que não existe / só cobre parcialmente.

Linhas de referência desatualizadas (b) são citadas por arquivo; várias specs apontam linhas que hoje não correspondem ao conteúdo.

---

### M14 Dashboards

Contagem: **a = 2, b = 4, c = 3**

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela/campo `country_code` (§9, "País e moeda no schema"; RN-11) | "`apps/api/src/db/schema.ts` sem `country_code` ... spec-only para country" | `apps/api/src/db/schema.ts:97` (coproperties), `:168` (units), `:194` (persons), `:253` (coefficientVersions) | a |
| Shell `/platform` com sessão de suporte (M14-9, RN-4, T-4) | planejado; "Rotas `/platform` ... não existem"; "Operador L0 ... sessão de suporte" listado como backlog | Rota `POST /v1/platform/support-sessions` em `apps/api/src/app.ts:230`; handler `apps/api/src/modules/platform/handlers.ts:111` (`handleStartSupportSession`, evento `access.support_session.started.v1` em `:16`); `GET /v1/platform/coproperties` em `app.ts:227`. Nota: a rota web `/platform` continua inexistente (correto na spec). | a |
| Widget `pending_approvals_m36` (§9 "Widgets em memória", "fixture"; "Não tem RLS real até G-TENANT") | fixture em memória em `apps/api/src/modules/domain/dev-fixtures.ts:316` (`countPendingApprovals`) | `countPendingApprovals` é consulta Postgres sob RLS: `apps/api/src/modules/governance/store.ts:57-61` (`withTenantContext` + `select count` em `approval`); chamado de `apps/api/src/modules/council/handlers.ts:43`. Não existe em `dev-fixtures.ts` (arquivo tem 76 linhas) | b |
| Rota do shell DB-D (§6 "única rota existente em app.ts:124"; §9 "listagem em app.ts:73") | `apps/api/src/app.ts:124`, listagem `app.ts:73` | rota em `apps/api/src/app.ts:166`; listagem em `app.ts:90` | b |
| 403 `forbidden_role` do handler DB-D (§9, "`handlers.ts:19-50` (403 `forbidden_role` em `:30`)") | `apps/api/src/modules/council/handlers.ts:30` | `apps/api/src/modules/council/handlers.ts:33` (`errorResponse("forbiddenRole")`) | b |
| Funções de fixture (§9: `dev-fixtures.ts:316`, `:334`, `:344`, `:510`) | linhas citadas | `apps/api/src/modules/domain/dev-fixtures.ts` tem 76 linhas; `getRendicionOpenPeriod` em `:49`, `prestacionAdministradoraPending` em `:59`, `portalTransparenciaNivel` em `:73`; `countPendingApprovals` não existe aqui | b |
| T-1 (403 sem grant para widget; RN-1) | "planejado" (§10) | Existe teste de 403 `forbidden_role` só para o resumo DB-D (não para grant de widget): `apps/api/src/modules/council/council-routes.test.ts:80` ("residente gets 403 forbidden_role"), `:93` ("porteria gets 403 forbidden_role"). Grant por widget não existe. | c (parcial) |
| T-2 (403 `forbidden_coproperty`; RN-2) | "planejado"; RN-2 cita teste em `council-routes.test.ts:41` | `apps/api/src/modules/council/council-routes.test.ts:39-50` ("rejects cross-tenant") verifica só `status 403`, não o corpo `forbidden_coproperty`. Análogo em outro módulo: `apps/api/src/modules/directorio/read-roles.test.ts:92-96` ("consejo of A gets 403 forbidden_coproperty on B"), não é widget M14. | c (parcial) |
| T-4 (L0 sem sessão de suporte recebe 403; RN-4) | "planejado" | Parcial: `apps/api/src/modules/platform/platform.test.ts:73` ("user without the platform_operator grant gets 403 on the listing") e `:57` (admin_ph 403). Sessão de suporte aceita em `:115`. Não há teste de 403 de dado de conjunto por L0 sem sessão. | c (parcial) |
| T-3, T-5 a T-11 (§10) | planejados | Não encontrado: nenhum teste com `DashboardWidgetViewed`, `dashboard_sla_target`, `money`/`currency`, `country_code = 'BR'` em layout, ou `own_unit_only`. (Consistente com a spec.) | — |
| Eventos `DashboardWidgetViewed`, `DashboardAccessDenied`, `DashboardLayoutChanged` (§7) | planejados | Não encontrado em `apps/` nem `packages/` | — (consistente) |
| Tabelas `dashboard_*` (§5) | planejadas | Não encontrado em `apps/api/db/migrations` nem `schema.ts` (consistente) | — |

---

### M21 Seguridad del conjunto

Contagem: **a = 1, b = 4, c = 2**

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela `security_incident` (§9 "Tabela de incidentes | migrations | Não existe") | §9 diz "Não existe"; §5 e cabeçalho dizem que existe | Migration `apps/api/db/migrations/0013_operations_tenant_tables.sql:67` (CREATE TABLE), RLS `:109-118`; schema `apps/api/src/db/schema.ts:634-635` (`securityIncident`); sequence `schema.ts:525`. A linha de §9 está errada (contradiz o próprio cabeçalho). | a |
| Rotas `GET/POST /v1/security/incidents` (§6, §9 "app.ts L168–172"; listagem "L93") | linhas citadas | Rotas em `apps/api/src/app.ts:221-224`; listagem `apps/api/src/app.ts:110` | b |
| Handlers (§9 "lista L280–298", "criação L300–353"; papéis L286–292) | linhas citadas | `handleListSecurityIncidents` em `apps/api/src/modules/operations/handlers.ts:307-325` (allow-list `:313-318`); `handleCreateSecurityIncident` em `:327` (403 em `:335`). Lista de papéis igual à spec. | b |
| `kind`/`severity` inválidos (§6 "caem em `novedad` (L336–340) e `medium` (L341–345)") | comportamento atual = fallback silencioso | Mudou: `apps/api/src/modules/operations/handlers.ts:369-382` devolve 400 `invalid_kind` (`:374`) e 400 `invalid_severity` (`:381`). A spec descreve comportamento que já não existe. | b |
| E2E de criação (§9 "e2-operations-slice.test.ts L98–115") | linhas citadas | Teste em `apps/api/src/modules/e2-operations-slice.test.ts:93` ("porteria creates security incident"). | b |
| Pânico (RN-05/06, `POST /v1/security/panic`, `panic_events`), rondas (`patrol_runs`, checkpoints), CCTV (`cctv_references`, `cctv_view_logs`), planes de emergencia, escalamento, minuta, export, KPIs, `PATCH /v1/security/incidents/:id`, `security.device.door_forced` | "Planejado (não existe no código)" / "Não existem" | Não encontrado: grep `panic|patrol|checkpoint|cctv|emergency|escalation|minuta|kpi_s|kpis` em `apps/api/src`, `apps/api/db`, `packages`, `apps/web/src` só acha `emergency` de prioridade de tarefa (`apps/api/src/db/schema.ts:625`, não é M21). Consistente com a spec. | — |
| Papéis `vigilancia`, `supervisor_seguridad`, `coordinador_seguridad` (D-3) | não existem em `roles.ts` | Não encontrado em `apps/api/src/auth/roles.ts` (consistente) | — |
| T-1 (incidente de A não aparece em B; RN-02) | planejado | Existe: `apps/api/src/modules/operations/tenant-isolation.test.ts:124-133` (probe `security_incident`) e `:185-187` (`describe.skipIf(!DB_TESTS)`, `test(\`${probe.table}\`)`), só roda com `TEST_DATABASE_URL`. | c |
| Teste existente não citado: 400 `invalid_summary` (relacionado a validação de contrato) | não citado em §10 | `apps/api/src/modules/operations/handlers.test.ts:181-190` ("incident summary as a number answers 400 invalid_summary"); matriz de papéis GET/POST em `handlers.test.ts:84-88` | c |
| T-2 a T-10 (§10) | planejados | Não encontrado (pânico, fechamento, PATCH, vigilancia 403, consejero sem summary bruto, view-link log, ronda, BR, escalamento). Consistente. | — |

---

### M32 Rendición y licitaciones

Contagem: **a = 1, b = 6, c = 2**

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| `country_code` no schema (§9: "`country_code`: grep vazio em `apps/api/src/db/schema.ts`") | não existe | `apps/api/src/db/schema.ts:97` (coproperties), `:168`, `:194`, `:253` | a |
| Stub de vendor-bid (§9: "responde `coproperty_id` sem sessão e carrega `_note: "Stub E1"`"; rota "app.ts:174") | responde `coproperty_id` e `_note` | `apps/api/src/modules/procurement/handlers.ts:9-39` responde só 404 `bid_not_found`, 410 `bid_closed` ou 501 `not_implemented`; não tem `coproperty_id` nem `_note` (grep `_note` vazio em `procurement/`). Rota em `apps/api/src/app.ts:233`. | b |
| Teste do vendor-bid (§9: "`p0-p1-routes.test.ts:89` (token de demo de vendor-bid retorna 200)") | 200 | `apps/api/src/modules/p0-p1-routes.test.ts:82-92` ("public vendor bid whose closes_at is past answers 410 bid_closed") espera 410 | b |
| Rota `GET /v1/governance/rendicion-status` (§9 "app.ts:133-134"; handler "governance/handlers.ts:54-73") | linhas citadas | Rota em `apps/api/src/app.ts:175-176`; handler `apps/api/src/modules/governance/handlers.ts:64-~85` (`handleRendicionStatus`; 501 fora de dev em `:65`) | b |
| Widgets/fixtures (§9: `dev-fixtures.ts:17-22`, `:155-161`, `:334-343`, `:510-513`) | linhas citadas | `apps/api/src/modules/domain/dev-fixtures.ts` tem 76 linhas; `RendicionPeriod` em `:19`, `getRendicionOpenPeriod` em `:49`, `portalTransparenciaNivel` em `:73` (retorna `"estandar"` em `:75`) | b |
| Teste `p0-p1-routes.test.ts:41` ("asserta `rendicion_period_open_m32 === "2025-Q3"`") | linha 41 | Mesma asserção está em `apps/api/src/modules/p0-p1-routes.test.ts:38` | b |
| Migrations (§9 "Migrations: `0000_better_auth_core.sql`, `0001_tenant_rls.sql`") | só duas | Existem 0000 a 0017 em `apps/api/db/migrations/` (inclusive `0017_approval_m36.sql`) | b |
| T-14 (trocar `p0-p1-routes.test.ts:41` e `:89` por testes reais) | a trocar | `p0-p1-routes.test.ts:38` e `:82-92` continuam existindo, ainda pinando fixture `2025-Q3` (estado esperado pela spec, mas o item é "planejado" e já há o teste antigo) | c |
| Teste não citado pela spec: rendicion 501 fora de dev | não citado | `apps/api/src/modules/governance/handlers.test.ts:67-70` ("rendicion status (M32, still a fixture) answers 501 not_implemented_persistence") | c |
| Tabelas de rendición, licitação, oferta, avaliação (§5) | nenhuma | Não encontrado (consistente) | — |
| Umbrales `UM_MENOR`/`UM_LICITACION`, `formal_process_required`, matriz 40/20/15/15/10, `signature_not_completed`, estados `borrador`/`pendiente_consejo`/`observada`, `conflict_declared`, `opened_by`, `jurisdiction_rule` por M32, papel de comissão/`purchasing` (D-7) | planejados | Não encontrado em `apps/api/src` e `packages/` (grep). `jurisdiction_rule` existe só como M1 (`apps/api/src/db/schema.ts:339`). Consistente. | — |
| T-1 a T-13, T-15 a T-17 (§10) | planejados | Não encontrado (consistente) | — |

---

### M33 SAC multinivel

Contagem: **a = 2, b = 3, c = 3**

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela `sac_ticket` (§9 "Tabela: nenhuma (`apps/api/src/db/schema.ts` sem `sac_ticket`)") | nenhuma | Existe: `apps/api/src/db/schema.ts:660-672` (`sacTicket`); migration `apps/api/db/migrations/0013_operations_tenant_tables.sql:80-88`. §5 da própria spec diz que existe (contradição interna). | a |
| RLS por escopo para SAC (§9 "Não implementado: ... RLS por escopo para SAC") | não implementado | RLS existe: `apps/api/db/migrations/0013_operations_tenant_tables.sql:110` (`ENABLE ROW LEVEL SECURITY`) e `:119` (policy `sac_ticket_tenant_isolation` por `app.coproperty_id`). Escopo é `coproperty_id`; a escala L1/L0 não existe. | a |
| Rota `GET /v1/sac/tickets` (§9 "app.ts:86" e "`:144-145`") | linhas citadas | índice `apps/api/src/app.ts:103`; rota `apps/api/src/app.ts:197` | b |
| Handler e papéis (§9 "handlers.ts:355-367", papéis "linha 361") | linhas citadas | `apps/api/src/modules/operations/handlers.ts:394-405`; allow-list `ADMIN_PH, DIRECTOR, STAFF` em `:400` (papéis batem com a spec) | b |
| Cliente web (§9 "apps/web/src/api/operations.ts:57-58") | linhas citadas | `fetchSacTickets` em `apps/web/src/api/operations.ts:109` | b |
| §9 "nenhum teste de SAC nas suítes de `apps/api/src`" | nenhum teste | Existe probe de isolamento `sac_ticket`: `apps/api/src/modules/operations/tenant-isolation.test.ts:130-133` (e `:187` como nome de teste, DB-gated em `:185`); e 403 para `porteria` em `GET /v1/sac/tickets`: `apps/api/src/modules/operations/handlers.test.ts:93` | c |
| T-1 (ticket de outro coproperty não aparece; RN-1) | planejado | Existe em nível de store/RLS: `apps/api/src/modules/operations/tenant-isolation.test.ts:130-133` (probe `sac_ticket`, DB-gated). Não testa a rota HTTP `GET /v1/sac/tickets` diretamente. | c |
| T-6 (residente recebe `forbiddenRole` em lista; US-1) | planejado | Parcial: `apps/api/src/modules/operations/handlers.test.ts:93` cobre 403 para `porteria` (DEV_USER_DELTA, `apps/api/src/tenant/dev-store.ts:35-38`), não residente. | c (parcial) |
| T-2 a T-5, T-7 a T-10 (§10); `POST /v1/sac/tickets`, `escalate`, `csat`, `platform/sac/queue`, `sac/kb`, `sac_sla_policy`, `sac_category`, `sac_ticket_event`, `support_break_glass`, `platform_support`, `helpdesk_admin`, `sac_agent` | planejados | Não encontrado (consistente) | — |

## Grupo: M35, M36, M43 e M44

Base: worktree `/Users/jcafeitosa/orca/projects/GestiaPH.worktrees/retomada` (HEAD `0996c48`, origin/main).
Leitura apenas. Nada alterado no repositório.

Tipos:
- **(a)** spec diz planejado / não existe / fixture, mas o código já tem.
- **(b)** spec diz que existe (ou descreve comportamento/linha), e o código não tem ou não bate.
- **(c)** teste T-n da spec: já existe no código (ou só parcialmente), ou spec diz que existe e não existe.

Linhas citadas são de `apps/api/src/...` salvo indicação. "Confirmado ausente" = o código de fato não tem o item, como a spec afirma (sem drift).

---

### M35 Finanzas y conciliación (`docs/specs/modulos/M35-finanzas-conciliacion.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Rota `GET /v1/finance/month-close` (cabeçalho, §6) | Sem snapshot devolve `bank_reconciled`/`wompi_matched`/`ledger_closed` = `false`; com snapshot devolve fixture | Handler devolve sempre 501 `not_implemented` (`modules/finance/handlers.ts:29-35`); nenhum caminho devolve os booleanos | (b) |
| §3 matriz "Ver month-close", papel `platform_operator` ✔ agregado | platform_operator pode ler | Allow-list de leitura não inclui `PLATFORM_OPERATOR` (`modules/finance/handlers.ts:20-25`); `tenant/guard.ts` não tem bypass para esse papel (grep vazio) | (b) |
| §5 / §9 tipo fixture `MonthCloseSnapshot` | `modules/domain/dev-fixtures.ts:24-30` | Não existe; `dev-fixtures.ts` tem 76 linhas e só `DEV_FIXTURES_ENABLED`, `RendicionPeriod`, `VendorBidSession` e rendição (`dev-fixtures.ts:1-76`) | (b) |
| §5 / §9 fixture do período `2025-11` com `bank_reconciled: false` | `modules/domain/dev-fixtures.ts:164-171` | Não existe (arquivo tem 76 linhas) | (b) |
| §9 teste que "afirma `wompi_matched === true` vindo da fixture" | `apps/api/src/modules/p0-p1-routes.test.ts:96-105` | O teste em 96-105 é "admin_ph month close answers 501 until persisted": espera 501 e `error: "not_implemented"`. Não há `wompi_matched === true` | (b) |
| §9 período padrão da página | `apps/web/src/pages/ConsejoFinanzasPage.tsx:9` default `2025-11` | Período inicial é `useState(currentPeriodInBogota)` em `ConsejoFinanzasPage.tsx:14` | (b) |
| §6 / §9 linhas de rota e handler | `app.ts:136-138`; handler `:11-49`; papéis `:17-22`; `forbiddenRole` `:24` | Rota em `app.ts:178`; handler `finance/handlers.ts:14-36`; papéis `:20-25`; `forbiddenRole` `:27`; `App.tsx` rota em `:98` (spec diz `:67`) | (b) (só linha) |
| T-5 (`month-close` deixa de ler fixture) | T-5 planejado | Parcial: `modules/p0-p1-routes.test.ts:96` "admin_ph month close answers 501 until persisted" (garante que não devolve fixture) | (c) parcial |
| T-1, T-2, T-3, T-4, T-6, T-7, T-8 | planejados | Não encontrados (`finance/handlers.test.ts` só tem 403 de `residente`/`porteria`, que é M2 T-4) | (c) não encontrado |
| Confirmado ausente (sem drift) | bank_connection, bank_statement_import, bank_movement, reconciliation_rule/match, sync_job, month_close, OFX/CSV, `packages/mcp-adapters` | grep vazio em `apps/api/src` e `packages/`; `packages/` tem só `contracts` e `openbot-plugin` | ok |

**Contagem M35: (a) 0 · (b) 7 · (c) 1 parcial (T-5) + 7 não encontrados**

---

### M36 Firma y aprobaciones (`docs/specs/modulos/M36-firma-aprobaciones.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela `approval_vote` (§5 planejada; §9 "Não existe: approval_vote") | Planejada, com colunas `vote`, `person_id`, `ip_hash`, unique `(approval_flow_id, person_id)` | Existe: `db/schema.ts:499-516` (colunas `voterUserId`, `votedAt`; unique `(coproperty_id, approval_id, voter_user_id)`; RLS). Criada em `db/migrations/0012_approval_vote_unique.sql:2` com RLS em `:11-12`, não em 0017. Não tem `vote`, `person_id`, `ip_hash` | (a) |
| Tabela `approval_flow` (§5 planejada; §9 "Não existe") | Planejada, com `mode`, `order`, `quorum_rule`, `amount_minor`, `currency_code` | Existe tabela `approval`: `db/schema.ts:474-494`; `db/migrations/0017_approval_m36.sql:5` (colunas `quorum`, `votes_required`, `status`, `module_ref`, `amount_cop`). Sem `mode`, `order` nem `quorum_rule` | (a) |
| Modos de aprovação (RN-1; §1): SINGLE, DUAL, TRIPLE, BOARD_ALL, BOARD_MAJORITY, BOARD_QUORUM | Planejados (`approval_flow.mode`) | Código usa `quorum` `double`/`triple`/`plenary` + `votes_required`: `governance/store.ts:9`; `db/schema.ts:489`; `packages/contracts/src/governance.ts:8`. Não há `mode` | (a) (parcial: regra por contagem existe, sem os modos) |
| Voto com identidade e dedupe (§5 e §6 dizem "sem identidade, sem dedupe"; §6 "Hoje não há identidade nem dedupe") | Afirma que o voto da fixture não tem identidade nem dedupe | Voto grava `voterUserId` (`governance/store.ts:84-88`); unique do banco (`db/schema.ts:509`); duplicata vira `ApprovalAlreadyVotedError` (`governance/store.ts:105`); erro `already_voted` 409 (`tenant/errors.ts:100-102`). Persistência via `governance/store.ts`, não via fixture | (a) |
| Substituição de `ApprovalRecord` fixture por modelo real (§1, RN-7) | Pendente ("vira approval_flow + approval_vote") | `ApprovalRecord` real em `governance/store.ts:11-21`; `governance/handlers.ts:16-17` importa de `./store.ts` | (a) |
| §5 fixture `ApprovalRecord` (`dev-fixtures.ts:5-15`), `listApprovals` (`:312-314`), `countPendingApprovals` (`:316-318`), `castApprovalVote` (`:321-332`) | Existem na fixture | Nenhum dos quatro existe em `dev-fixtures.ts` (76 linhas). Equivalentes reais: `governance/store.ts:11`, `:42`, `:57`, `:71` | (b) |
| Rotas (§6 / §9) `GET /v1/governance/approvals` `app.ts:127`; `POST .../vote` `app.ts:130` | Linhas indicadas | Rotas em `app.ts:169-171` (GET) e `app.ts:172-174` (POST). Rota e papéis batem | (b) (só linha) |
| Widget `pending_approvals_m36` (`council/handlers.ts:35-47`) | Lê fixture | Existe em `modules/council/handlers.ts:43`, valor vem de `countPendingApprovals` (`governance/store.ts:57`, Postgres) | (b) (só linha/origem) |
| Contrato `approvalRecordSchema` (`governance.ts:3-13`) não cobre modos | Afirma | Confere: `packages/contracts/src/governance.ts:3-13`; sem `mode` | ok |
| T-2 (RN-2, RN-7): mesmo `person_id` votando duas vezes → 409 `already_voted`, conta uma vez | Planejado | Existe: `modules/governance/approval-vote.test.ts:30` "second vote by the same voter on the same approval is 409 already_voted"; `modules/governance/approval-store.test.ts:57` "the same voter twice on the same approval throws ApprovalAlreadyVotedError and counts once" | (c) existe |
| T-1 (RN-1, modo DUAL): dois votos de pessoas distintas concluem; um não conclui | Planejado | Parcial: `approval-store.test.ts:46` "the vote that reaches votes_required closes the approval as approved" e `:52` "a vote below the quorum ... leaves the approval pending". Sem modo DUAL | (c) parcial |
| T-10 (G-TENANT): consejo do conjunto A não vê envelope do conjunto B | Planejado | Parcial: `approval-store.test.ts:88` "another coproperty neither lists nor votes on the approval (RLS)". É sobre aprovação, não envelope | (c) parcial |
| T-3, T-4, T-5, T-6, T-7, T-8, T-9 | Planejados | Não encontrados (`signatures/` não existe; sem `/v1/sign/*` em `app.ts`) | (c) não encontrado |
| Spec §10: "nenhum existe hoje" | Afirma | Falso para T-2 (e parcial T-1, T-10). Spec precisa ser atualizada | (c) |
| Confirmado ausente (sem drift) | `apps/api/src/signatures/`, envelope, signatário, OTP, selo, pacote de evidência, `approval_request`, `/v1/sign/*` | `signatures/` não existe; `app.ts` sem `sign`; grep de `sign_envelope`, `sign_signer`, `approval_request` vazio | ok |

**Contagem M36: (a) 5 · (b) 3 · (c) 2 existem (T-2 pleno; T-1 e T-10 parciais) + 7 não encontrados**

---

### M43 Portal del proveedor (`docs/specs/modulos/M43-portal-proveedor.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Rota `GET /v1/public/vendor-bids/:token` (§2, §3, §6, §9) | Em `app.ts:174-175` | Rota em `app.ts:233-234` | (b) (só linha) |
| Resposta 200 `{title, closes_at, coproperty_id, _note}` (§6; §9 "_note de stub") | Stub responde 200 com esses campos | Nunca responde 200. 404 `bid_not_found` (`modules/procurement/handlers.ts:12-18`), 410 `bid_closed` (`:21-28`), 501 `not_implemented` (`:31-37`). Sem `_note` nem `coproperty_id` no handler (`_note` só existe em `packages/contracts/src/council.ts`) | (b) |
| G-VENDOR-PII (§2): "retorna `coproperty_id` no stub; remover antes de GA" | Defeito presente | Não reproduzido: `procurement/handlers.ts` não expõe `coproperty_id`. Gate pode estar desatualizado | (b) |
| RN-1 e T-1: token vencido ou já usado → 404 `bid_not_found` | Afirma | Vencido responde 410 `bid_closed` (`procurement/handlers.ts:21-28`). Token usado não é modelado (sem `used_at`, sem `token_hash` em `apps/api/src`) | (b) |
| RN-1 / §5: token com validade de 30 dias, uso único, `token_hash` | Afirma em presente | Token fixo de demo `demo-vendor-bid-token-a`, `closes_at` `2026-01-20` (`modules/domain/dev-fixtures.ts:42-47`), visível só com `DEV_FIXTURES_ENABLED` (`dev-fixtures.ts:66-71`). Sem tabela nem emissão | (b) |
| §5 / §9 "schema.ts contém apenas managementCompanies, coproperties, memberships" | Afirma | `db/schema.ts` tem 26 `pgTable` (ex.: `membershipInvitations` `:406`, `approval` `:474`, `obligation` `:527`). Tabelas de convocatória continuam ausentes (confirmado) | (b) |
| §9 token fixo `dev-fixtures.ts:298-303` | Linha | Token em `dev-fixtures.ts:42-47` | (b) (só linha) |
| §9 handler `procurement/handlers.ts:4-22` | Linha | Handler em `procurement/handlers.ts:9-38` | (b) (só linha) |
| §2 G-TENANT evidência `.github/workflows/ci.yml:63` (job `tenant-rls`) | Linha | Job `tenant-rls` em `.github/workflows/ci.yml:101` | (b) (só linha) |
| T-1 (US-1, RN-1): token expirado e token usado → 404 `bid_not_found` | Planejado | Parcial: `modules/procurement/handlers.test.ts:6` "the demo token answers the same 404 as an unknown token" (só fora de dev). Não cobre expirado nem usado, e o código devolve 410 para expirado | (c) parcial |
| T-2 a T-9 (`POST /v1/vendor-invitations`, submit, opening, `human_only_action`, `dual_approval_required`, `Idempotency-Key`, `audit_log`, PII no payload) | Planejados | Não encontrados. Grep vazio para `vendor-invitations`, `human_only_action`, `dual_approval_required`, `Idempotency-Key` no código | (c) não encontrado |
| Confirmado ausente (sem drift) | `vendor_invitations`, `vendor_bids`, `bid_openings`, `POST` de convocatória/submit/opening, rota web `/proveedor/invitacion/:token` | Grep vazio em `db/schema.ts` e `apps/web/src/App.tsx` | ok |

**Contagem M43: (a) 0 · (b) 8 · (c) 1 parcial (T-1) + 8 não encontrados**

---

### M44 Calendario de obligaciones (`docs/specs/modulos/M44-calendario-obligaciones.md`)

| item (RN/US/T/rota/tabela) | spec afirma | código (path:linha) | tipo |
| --- | --- | --- | --- |
| Tabela `obligations` (§9 "Tabela obligations inexistente"; §5 planejada) | Nome planejado `obligations`, inexistente | Existe `obligation` (singular): `db/schema.ts:527-541`; `db/migrations/0013_operations_tenant_tables.sql:7` com RLS em `:104` e `:113`. Colunas reais: `id`, `coproperty_id`, `title`, `due_date`, `area`, `council_signature_required` | (a) |
| Listagem persistida vs "fixture" (§5 "existência real: somente o fixture"; §6 `fixture (listObligations)`; §9 `parcial`) | Obrigações são fixture | `listObligations` faz query em Postgres com `withTenantContext` (`modules/operations/store.ts:212-215`). Seed `obl-001` e `obl-002` em `store.ts:385-386` | (a) |
| Rota `GET /v1/obligations` (§6, §9) em `app.ts:139-140` | Linha | Rota em `app.ts:181-183` | (b) (só linha) |
| `forbiddenRole` em `operations/handlers.ts:43` (§6, §9) | Linha | Em `modules/operations/handlers.ts:41` | (b) (só linha) |
| Página web `App.tsx:64` (§9) e chave es-CO `es-CO.ts:51` | Linhas | Rota `/consejo/calendario` em `apps/web/src/App.tsx:95-96`; chave `calendario` em `apps/web/src/locales/es-CO.ts:50` | (b) (só linha) |
| RBAC de leitura (§3, §6): council, revisor_fiscal, accountant, admin_ph; `director` fora | Afirma | Confere: `modules/operations/handlers.ts:36-39` (director não entra) | ok |
| `GET /v1/obligations?from&to` com 422 `invalid_range` (§6, planejado) | Planejado | Não implementado: `handlers.ts:30-44` não lê query; `invalid_range` existe só para reservas (`operations/store.ts:267`, `handlers.ts:222`) | ok (confirmado ausente) |
| Colunas `owner_role`, `status`, `evidence_document_id`, `source_ref`, `country_code`, `closed_at` (§5 planejadas) | Planejadas | Não existem em `db/schema.ts:527-541` | ok (confirmado ausente) |
| Rotas `POST /v1/obligations`, `/evidence`, `/close` (§6, planejadas) | Planejadas | Não existem em `app.ts` | ok (confirmado ausente) |
| T-1 (RN-1): leitura por `director` → 403 `forbiddenRole` | Planejado | Parcial: `modules/operations/handlers.test.ts:47` (case `GET /v1/obligations` com usuário `residente`, gerado em `:103` "residente gets 403 forbidden_role on GET /v1/obligations"). Nenhum teste com `director` | (c) parcial |
| T-2 a T-8 (`source_ref`, evidência, `council_signature_required`, `human_only_action`, `country_code`, franja de lembrete) | Planejados | Não encontrados (grep vazio para `evidence_required`, `duplicate_source`, `human_only_action`) | (c) não encontrado |

**Contagem M44: (a) 2 · (b) 3 · (c) 1 parcial (T-1) + 7 não encontrados**

---

### Resumo

| Módulo | (a) | (b) | (c) |
| --- | --- | --- | --- |
| M35 | 0 | 7 | 1 parcial (T-5), 7 não encontrados |
| M36 | 5 | 3 | 2 existem (T-2 pleno; T-1 e T-10 parciais), 7 não encontrados |
| M43 | 0 | 8 | 1 parcial (T-1), 8 não encontrados |
| M44 | 2 | 3 | 1 parcial (T-1), 7 não encontrados |

Pontos de maior risco para quem for reimplementar:
1. **M36 já tem persistência real** (`approval`, `approval_vote`, RLS, voto com dedupe e `FOR UPDATE`). A spec ainda descreve voto de fixture e diz que `approval_vote` não existe.
2. **M44 já tem tabela e listagem persistida** (`obligation`, `listObligations`). Não reimplementar a tabela com nome `obligations` sem checar.
3. **M35 `month-close` não devolve fixture**: responde 501 sempre. Os booleanos de conciliação não têm fonte real.
4. **M43 `GET` público nunca responde 200**: 404, 410 ou 501. Não há `coproperty_id` exposto no código atual.
