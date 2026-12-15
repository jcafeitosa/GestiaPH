---
modulo: M31
estado: planejado
completude: 8
dono: SEG
prioridade: P2
---

# M31 Cambio de administradora (traspaso): spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 8% · P2 · dono SEG — [índice único de módulos](../../modulos/README.md). Só status `TRANSFERRING` no vínculo M1; sem rota/job/tabela de traspaso. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `bloqueado` (G-MIGRATION-ADMIN aberto; decisões D-1 a D-15 pendentes). Evidência: `spec-only`. Não há rota, job, tabela de traspaso, fixture nem teste de M31 no repo (ver seção 9).
Jurisdição: **CO**. Entidades com regra ou valor de jurisdição carregam `country_code`; regras legais ficam como dado em `jurisdiction_rule`; nenhuma constante de país no código proposto. Brasil fora do sistema (D-O1).
Regra de jurisdição: integração de pagamento (Wompi), fiscal (DIAN) e documento seguem [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

Fontes principais: [modulo-cambio-administradora](../../product/modulo-cambio-administradora.md); [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (linha 68 define M31 = cambio de administradora; linhas 220 e 284 definem M31 = transferencias y conciliación, ver D-1); [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) (G-MIGRATION-ADMIN, linhas 69 e 122); [blueprint-tenant-rls](../../architecture/blueprint-tenant-rls.md); [modulo-cambio-contador-abogado](../../product/modulo-cambio-contador-abogado.md) (G-CAMBIO-VINCULOS, outro tema).

## 1. Escopo

Entra: traspaso de uma copropiedad (`coproperty_id` estável) de uma administradora saliente para uma entrante, com consentimento tripartito, máquina de estados, migración de datos em 7 itens, corte fiscal em T0, troca de titular Wompi e cutover de `management_company_id`.

Não entra: troca de `coproperty_id` (fusão de conjuntos; D-12); migração entre regiões ou shards (D-13); automação judicial ou notarial (D-14); facturación electrónica DIAN (fuera del núcleo; D-9); rollback automático após commit (D-15).

Público: P-ADM (copropiedad), administradora saliente, administradora entrante (L1/L2), P-CON, consejo (ratificación; quórum en D-8). Shell: `/admin`, `/director`; contexto `transfer` ([mapa-contextos-nfr](../../architecture/mapa-contextos-nfr.md)).

## 2. Bloqueios

| Bloqueio | Dono | Fonte | Estado |
| --- | --- | --- | --- |
| G-MIGRATION-ADMIN: triple consentimiento, acta adjunta, corte contable, playbook de soporte | Legal + CTO + CFO | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.69 (`en progreso`) e l.122 (`abierto`) → `abierto` (regra D-O3 3) | Bloqueia GA M31. Dictamen de asesor externo L1–L4 pendiente ([brief](../../archive/2026-12/programa/debates/brief-revision-asesor-legal-co.md) l.12) |
| G-FISC: corte fiscal e emisor de facturación | CFO + CTO | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.31 | Bloqueia M31-5 |
| G-PAY / titular Wompi: contrato y KYC del NIT de la copropiedad | CFO + CTO | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.32; [judge-avaliacao-decisoes](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) D1 | Bloquea M31-6 (D-5) |
| G-LEGAL-OPS: plazo de lectura post-corte y promesa «cero pérdida de datos» | Legal | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.43 (`abierto`) | Bloquea textos de copy y cutover (D-3) |
| Dependencias de módulos: M1, M8, M12, M28, M36, M38 | CTO | [M1](./M1-directorio.md), [M8](./M8-cartera.md), [M12](./M12-iot-mqtt.md), [M28](./M28-directorio-administradoras.md), [M36](./M36-firma-aprobaciones.md), [M38](./M38-google-workspace.md) | Nenhuma implementada |

## 3. Atores y permisos e matriz de partes

| Parte | Quién inicia | Papel hoy en el código | Papel planeado | Acceso después del corte |
| --- | --- | --- | --- | --- |
| Copropiedad (P-ADM) | Sí: presidente del consejo + administrador PH, o acta | `presidente_consejo`, `admin_ph` (`apps/api/src/auth/roles.ts:6-19`) | Confirma y ratifica | Sin cambio de datos |
| Administradora saliente | No (solo confirma o rechaza) | Sin papel específico; vínculo único por conjunto (`schema.ts`) | `director` o `admin_ph` confirma consentimiento | Lectura por ventana de co-visibilidad (D-3); sin UPDATE/DELETE |
| Administradora entrante | Sí, vía invitación | Sin papel específico | `director` con permiso de onboarding | Lectura y escritura tras corte |
| Consejo / revisor | Ratifica (quórum en D-8) | `consejero`, `revisor_fiscal` (`roles.ts:6-19`) | Consulta de acta y de corte | Según rol |

Estado real: RBAC para M31 no existe. RLS usa `app.management_company_id` (`apps/api/src/tenant/rls.ts:41`), pero ninguna rutina altera ese valor.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | continuidade sem perder dados nem acesso | manter vínculo e histórico; aviso pelo SAC (D21) | manter cota em dia no corte | comunicado do traspaso | assembleia/ratificação quando exigido | cota ao conjunto, titular Wompi do NIT da copropiedad (D20) | PQRS/SAC |
| Consejo | troca legítima e auditável | ratificar com quórum (D-8), ver acta e corte | consentimento do conjunto registrado | acta, inventário, corte | ratificação | — | impugnar ato sem quórum |
| Administradora saliente | saída ordenada e quitação | confirmar/rejeitar, leitura por janela (D-3) | entregar 7 itens, sem escrita após corte | leitura temporária | consentimento | recebe honorário devido fora da retenção (D20) | via caso M31/SAC |
| Administradora entrante | assumir sem retrabalho | aceitar convite, revisar inventário/corte | onboarding e corte fiscal em T0 | tudo após corte | aceite | assinatura (M60) | via caso M31 |
| Admin_ph/contador | corte fiscal limpo | inventário e corte em T0 | sem rollback automático após commit; playbook manual | estado do caso | executar corte | — | via consejo |
| Plataforma (GestiaPH) | `coproperty_id` estável, zero perda | — | consentimento tripartito; sem promessa de zero perda sem gate | métricas do traspaso | — | custo da operação | — |

## 4. Historias y reglas

- US-1 (copropiedad): como presidente del consejo, inicio la solicitud y la envío a saliente y entrante.
- US-2 (saliente): como director de la administradora saliente, confirmo o rechazo el traspaso y registro consentimiento.
- US-3 (entrante): como director de la entrante, acepto la invitación y reviso inventario y fecha de corte.
- US-4 (operación): como admin PH, veo el estado del traspaso y el modo de mantenimiento residente durante `en_migración`.

Reglas:
- RN-1: sin los tres consentimientos (saliente, entrante, conjunto) el caso permanece en `BLOCKED_CONSENT` y no avanza.
- RN-2: el consentimiento registra timestamp, usuario, IP y versión de términos.
- RN-3: el corte es transacción lógica única: actualizar `coproperty.management_company_id`, revocar memberships de la saliente, activar la entrante, pasar la saliente a lectura.
- RN-4: `coproperty_id` y `unit_id` no cambian.
- RN-5: la saliente no escribe tras el corte; la ventana de lectura tiene plazo en D-3 y `[PENDENTE-ASESOR]`.
- RN-6: tras el commit no hay rollback automático; se aplica playbook manual (CCS es dueño de comunicación, CTO es dueño de rollback; [cluster-financeiro-fiscal-pagos](../../archive/2026-12/programa/gates/cluster-financeiro-fiscal-pagos.md) l.171).

Estados (planeado): técnicos `DRAFT → BLOCKED_CONSENT → DATA_EXPORT → FISCAL_CUT → PAYMENT_HANDOFF → RLS_SWITCH → ACTIVE` (+ `DISPUTE`), según [modulo-cambio-administradora](../../product/modulo-cambio-administradora.md). Etiquetas es-CO: `borrador`, `pendiente_saliente`, `pendiente_entrante`, `pendiente_conjunto`, `programado`, `en_migración`, `completado`, `rechazado`, `cancelado`. Nomenclatura pendiente D-4.

## 5. Modelo de datos

Real:
- `coproperties.managementCompanyId` NOT NULL (`apps/api/src/db/schema.ts`; `apps/api/db/migrations/0000_better_auth_core.sql:3`). Contradice el documento producto («nullable solo en P-AUTO», [modulo-cambio-administradora](../../product/modulo-cambio-administradora.md) l.190). D-2.
- `managementCompanies` (`schema.ts`); `memberships` con `managementCompanyId` (`schema.ts`; migración `0000_better_auth_core.sql:17`).
- Policy RLS de `coproperties`: `coproperties_tenant_isolation` (`schema.ts`; `apps/api/db/migrations/0001_tenant_rls.sql:8`), que filtra por `app.coproperty_id`.

Planeado (no existe, sin migración):

| Tabla | Campos clave | `country_code` | RLS |
| --- | --- | --- | --- |
| `migration_admin_request` | `id`, `coproperty_id`, `from_management_company_id`, `to_management_company_id`, `state`, `t0_cut_at`, `created_by`, `created_at` | Sí | `coproperty_id` |
| `migration_consent` | `request_id`, `party` (`saliente`, `entrante`, `conjunto`), `user_id`, `ip`, `terms_version`, `consented_at`, `hash` | Sí | `request_id` |
| `coproperty_management_history` | `coproperty_id`, `old_management_company_id`, `new_management_company_id`, `cutover_at`, `actor_user_id`, `request_id` | Sí | `coproperty_id` |
| `inventory_export` | `request_id`, `item` (7 itens), `payload_hash`, `exported_at` | Sí | `request_id` |
| `jurisdiction_rule` | `country_code`, `rule_key` (ej.: `consent_quorum`, `read_window_days`), `value`, `source_ref`, `status` (`[PENDENTE-ASESOR]` o `vigente`) | Sí | global (catálogo) |

`jurisdiction_rule` carga quórum, plazo de consentimiento, ventana de lectura y plazo de retención; ningún valor se escribe en código.

## 6. API (planeada)

| Método | Ruta | Actor | Efecto |
| --- | --- | --- | --- |
| POST | `/v1/admin-transfers` | copropiedad, entrante | Crea solicitud en `borrador` |
| POST | `/v1/admin-transfers/:id/send` | copropiedad | `pendiente_saliente` + `pendiente_entrante` |
| POST | `/v1/admin-transfers/:id/consents` | saliente, entrante, conjunto | Registra consentimiento; sin tres, `BLOCKED_CONSENT` |
| POST | `/v1/admin-transfers/:id/export` | entrante | Genera inventario de 7 itens con hash |
| POST | `/v1/admin-transfers/:id/cutover` | sistema (workflow Legal+CFO) | Transacción de RN-3; requiere `FISCAL_CUT` y `PAYMENT_HANDOFF` |
| GET | `/v1/admin-transfers/:id/history` | copropiedad, consejo | Lee `coproperty_management_history` |

Nenhuma rota existe em `apps/api/src/app.ts`; ver seção 9.

## 7. Eventos (planeados)

| Evento | Productor | Consumidores | Idempotencia |
| --- | --- | --- | --- |
| `admin_transfer.consent_recorded` | M31 | M34 (auditoria), M36 (firma) | `request_id` + `party` |
| `admin_transfer.cutover_completed` | M31 | M38 (revoga tokens), M12 (credenciales MQTT), M28 | `request_id` |
| `admin_transfer.cancelled` | M31 | M6 (aviso) | `request_id` |

Publicación vía outbox ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)); estado no existente.

## 8. NFR

Específico CO:
- Quórum y forma de aprobación del consejo o asamblea: `[PENDENTE-ASESOR]` (Q-1, D-8).
- Plazos de comunicación, revocación de acceso y SLA de la entrante: `[PENDENTE-ASESOR]` (Q-2).
- Retención de PII y residencia de datos (Ley 1581): `[PENDENTE-ASESOR]` (Q-5).
- Facturación electrónica DIAN: fuera del núcleo; ver D-9 y [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md).

Reaproveitable LATAM:
- Máquina de estados, consentimiento tripartito con evidencia, export con hash, cutover atómico y RLS por `management_company_id` no dependen de país.
- Reglas de jurisdicción solo en `jurisdiction_rule`.
- Webhook Wompi idempotente según [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md) (`unique(provider, provider_event_id)`).

Disponibilidad: la ventana de cutover es nocturna (ccs R4, [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md) l.188); war room de 24 h en `RLS_SWITCH` (CTO).

## 9. Estado real en el repo (evidencia)

- Sin rota, job, tabla, contrato ni teste de traspaso. Grep en `apps/` y `packages/` por `admin-transfer`, `administradora_transfer`, `migration_admin`, `coproperty_management_history`, `user_coproperty_membership`, `fiscal_period` sin resultados.
- `apps/api/src/db/schema.ts`: `management_company_id` NOT NULL.
- `apps/api/src/tenant/rls.ts:31-46`: `withTenantContext`; `:41` define `app.management_company_id`.
- `apps/api/src/tenant/dev-store.ts:4` (`DEV_MANAGEMENT_COMPANY_ID`) y `:17-47`: fixture con una sola administradora (datos de prueba).
- `apps/api/src/auth/roles.ts:6-19`: papeles sin administradora saliente ni entrante.
- `apps/api/src/wompi/webhook.ts:29` (`wompiEventChecksum`) y `:44` (`verifyWompiEventChecksum`): verifica checksum; no hay persistencia ni idempotencia visible. [critico-consolidado](../../archive/2026-12/programa/gates/cluster-financeiro-fiscal-pagos.md) cita `wompi-routes.ts:99–115`, que no existe en este worktree; las rutas Wompi están en `apps/api/src/app.ts:99` y `:179`. D-7.
- `apps/api/src/app.ts:179`: `GET /v1/payments/wompi/merchant-config`; sin ruta de cambio de titular.

## 10. Pruebas

| ID | Prueba | Criterio |
| --- | --- | --- |
| T-1 | Corte negado sin tres consentimientos | `BLOCKED_CONSENT`; AC-1 |
| T-2 | Saliente tras corte sin lectura/escritura de `coproperty_id` | RLS con `app.management_company_id` de la saliente; AC-2 |
| T-3 | Entrante lee y escribe tras corte | Positivo; AC-3 |
| T-4 | Historial guarda old y new | Fila en `coproperty_management_history`; AC-4 |
| T-5 | Falla antes del commit revierte todo | Transacción atómica; AC-5 |
| T-6 | Falla después del commit no hace rollback automático | Estado registrado y playbook manual; AC-6 |
| T-7 | `unit_id` y `coproperty_id` no cambian | Identidad; AC-7 |
| T-8 | Webhook Wompi idempotente tras cambio de titular | Duplicado no aplica dos veces |
| T-9 | Inventario de 7 itens reproducible con hash | Mismo hash en re-export |

## 11. Debate y decisiones

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../archive/2026-12/programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-1 | Definir identidade do traspaso: catálogo (l.68) ou transferências e conciliação | CEO | `pendente CEO` |
| D-10 | Retenção de PII e residência de dados no traspaso (Ley 1581) | asesor | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#traspaso-de-administradora-m31)) |
| D-11 | Modelo e aprovação da acta de corte de saldos | CEO | `pendente CEO` |
| D-12 | Fusão de conjuntos (troca de coproperty_id) fora do sistema | CEO+CTO | `pendente CEO` |
| D-13 | Migração entre regiões ou shards fora do sistema | CTO | `pendente` |
| D-14 | Automação judicial ou notarial do traspaso fora do sistema | CEO+asesor | `pendente asesor` |
| D-15 | Rollback automático após commit fora do sistema | CTO | `pendente` |
| D-2 | Nulabilidade de management_company_id: NOT NULL ou nullable em P-AUTO | CEO+CTO | `pendente CEO` |
| D-3 | Janela de leitura da administradora saliente: 7, 14 ou 30 dias | asesor+CEO | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: 7 dias, parâmetro de produto ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#traspaso-de-administradora-m31)) |
| D-4 | Nomenclatura dos estados do traspaso (es-CO ou técnico) | CTO | `pendente` |
| D-5 | Titular da conta Wompi em L1: NIT do conjunto ou da administradora | CEO | `pendente CEO` |
| D-7 | Webhook Wompi responde 200 sem persistir; autorizar correção antes de E0 | CEO | `pendente CEO` |
| D-8 | Quórum e forma de aprovação do consejo ou asamblea do traspaso | asesor | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-traspaso-espacios-personal-2026-12-10.md#traspaso-de-administradora-m31)) |
| D-9 | Emisor fiscal (NIT do conjunto ou administradora) e facturação do corte | CFO+asesor | `pendente asesor` |

Debate simulado con la equipe completa; no es decisión del CEO. Papeles sin fuente sobre M31 están marcados [INFERÊNCIA].

| Papel | Posición | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-5, D-6, D-11 | Alto |
| CTO | RLS con `SET LOCAL` falla en job sin contexto ([debate-cto](../../archive/2026-12/programa/debates/debate-cto.md) l.17, l.26); cutover atómico; D-2 y D-4 | Alto |
| SD | M31 atraviesa todos los contextos; riesgo big-bang; orquestación en `transfer` ([debate-sd](../../archive/2026-12/programa/debates/debate-sd.md) l.26–28) | Alto |
| SA | Sin cutover fiscal documentado; bloqueo CFO; flujo tripartito en solution flow ([debate-sa](../../archive/2026-12/programa/debates/debate-sa.md) l.40–42) | Alto |
| DP | `coproperty_id` solo desde header validado, nunca desde body ([debate-dp](../../archive/2026-12/programa/debates/debate-dp.md) l.41) | Medio |
| CPO | Vista multi-copropiedad separada de vista de una copropiedad ([debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md) l.120); vistas de saliente y entrante [INFERÊNCIA] | Medio |
| CFO | Responsables humanos firman estados; acta de saldos firmada antes de `FISCAL_CUT`; emisor fiscal sin definir ([debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md) l.5, l.75) | Alto |
| COO | Sin tabletop de administradora; flujo administradora ↔ sede ([debate-coo](../../archive/2026-12/programa/debates/debate-coo.md) l.146) | Medio |
| CMO | Venta por portabilidad y elección del proveedor; tripartita con el consejo ([debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md) l.38–39); sin claim de traspaso antes de G-MIGRATION-ADMIN | Medio |
| CHRO | Empleador legal `employment_type` (`management_company`) no migra solo con el traspaso ([debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) l.59–61) [INFERÊNCIA] | Medio |
| CCO | Sin impacto directo en M31; M28 es B2B y no entra en el corte ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) l.29) | Bajo |
| CCS | Dueño del caso; co-visibilidad saliente máx. 7 días read-only; export con hash, import en staging, expediente `migration_admin_request`; GO tripartito + ventana read-only ([debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md) l.223–245; detalle en [debate-ccs-detalle-es-co](../../archive/2026-12/programa/debates/debate-ccs-detalle-es-co.md)) | Alto |
| CSO | Sin impacto directo en M31; ADR-001 sin cambios ([debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) l.188); revocación de tokens y auditoría pendientes de M34 [INFERÊNCIA] | Bajo |
| Legal | M31 → G-MIGRATION-ADMIN + G-LEGAL-OPS; sin garantía de validez contractual externa ([debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) l.204–215); dictamen pendiente | Alto |
| Crítico | Sin trilha de consentimiento en el repo (`cluster-financeiro-fiscal-pagos.md` l.202–203); titular Wompi divergente (l.174); G-MIGRATION-ADMIN sigue `en progreso` ([debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) l.454–463) | Alto |

Decisiones (D-n):
- D-1: identidad de M31 (traspaso en catálogo l.68 vs transferencias y conciliación en l.220/284). Pendente CEO.
- D-2: nulabilidad de `management_company_id` (schema NOT NULL; producto «nullable solo en P-AUTO»; ccs R4 «null en blueprint v1»). Pendente CEO + CTO.
- D-3: ventana de lectura de la saliente: 7 días de co-visibilidad (producto l.199; ccs R3 l.229) vs 30 días post-corte (producto l.128; ccs R5; G-LEGAL-OPS) vs hypercare 14 días (producto l.211). Pendente asesor + CEO.
- D-4: nomenclatura de estados (es-CO vs técnico `DRAFT…ACTIVE` vs diagrama `draft…closed`). Pendente CTO.
- D-5: titular Wompi en L1: D1 (NIT de la copropiedad) vs producto l.306 («cuenta administradora o cuenta conjunto, según contrato»). Pendente CEO.
- D-6: estado de G-MIGRATION-ADMIN: `abierto` (regra D-O3 3; conflito `en progreso` l.69 × `abierto` l.122 no critico). Resolvido. Correção do critico pelo dono do lote de critico.
- D-7: webhook Wompi responde 200 sin persistir (ADR-002 exige persistir antes). Pendente CEO (autorizar E0; critico-consolidado l.237).
- D-8: quórum y forma de aprobación del consejo o asamblea. `[PENDENTE-ASESOR]`.
- D-9: emisor fiscal (NIT del conjunto vs administradora) y facturación del corte. Pendente CFO + asesor.
- D-10: retención de PII y residencia de datos en el traspaso (Ley 1581). `[PENDENTE-ASESOR]`.
- D-11: modelo de acta de corte de saldos (aprobación). Pendente CEO.
- D-12: fusión de conjuntos (cambio de `coproperty_id`) fuera del sistema. Pendente CEO + CTO.
- D-13: migración entre regiones o shards fuera del sistema. Pendente CTO.
- D-14: automación judicial o notarial fuera del sistema. Pendente CEO + asesor.
- D-15: rollback automático después de commit fuera del sistema. Pendente CTO.

Conflictos de fuente: D-1, D-2, D-3, D-4, D-5, D-6, D-7. Ninguna elección silenciosa.

## 12. Preguntas abiertas

- Q-1 (asesor legal CO): quórum y forma de aprobación del traspaso por consejo o asamblea (Ley 675). Dueño: asesor.
- Q-2 (asesor legal CO): plazos de comunicación, revocación de acceso de la saliente y SLA de la entrante. Dueño: asesor.
- Q-3 (asesor legal CO): validez del acta tipo tripartita (L1–L4) ([acta-tipo-traspaso-administradora](../../archive/2026-12/programa/acta-tipo-traspaso-administradora.md)). Dueño: asesor.
- Q-4 (asesor + CFO): emisor fiscal del corte y obligación de facturación. Dueño: CFO.
- Q-5 (asesor legal CO): retención y transferencia de datos personales en el traspaso. Dueño: asesor.
- Q-6 (CEO): D-1 identidad del módulo. Dueño: CEO.
- Q-7 (CTO): D-2 nulabilidad y D-4 estados. Dueño: CTO.
- Q-8 (CCS + CTO): hypercare de 14 días: ¿antes de `closed` o después de `ACTIVE`? Dueño: CCS.

## 13. Riesgos (máx. 5)

1. «Cero pérdida de datos» sin dictamen (G-LEGAL-OPS, G-FISC). No prometer en copy.
2. Identidad divergente de M31 (D-1). Decidir antes de planear.
3. Plazos divergentes de ventana de lectura (D-3). Escoger uno y registrar con dictamen.
4. Dependencias de M38, M12, M28, Wompi y M36; sin ellas el cutover completo no es posible.
5. Dos administradoras con escritura simultánea: exige lock y `en_migración`, aún no implementados.

## 14. Fuera de alcance

Fusión de conjuntos (cambio de `coproperty_id`; D-12). Migración entre regiones o shards (D-13). Automatización judicial o notarial (D-14). Facturación electrónica DIAN (D-9). Rollback automático tras commit (D-15).

## 15. Backlog (`M31-<n>`)

- M31-1: decisión de identidad y nulabilidad (D-1, D-2). E1 ext. Bloqueante.
- M31-2: modelo `migration_admin_request`, `migration_consent` y `coproperty_management_history` con RLS y `country_code`. E1 ext. G-MIGRATION-ADMIN.
- M31-3: máquina de estados y consentimientos tripartitos con evidencia. E1 ext. G-MIGRATION-ADMIN, G-LEGAL-OPS.
- M31-4: exportación del inventario de 7 itens con hash. E1 ext. Depende de M1 y M8.
- M31-5: corte fiscal en T0 y bloqueo de asientos. E4 ext. G-FISC (D-9).
- M31-6: cambio de titular Wompi sin recriar `coproperty_id`. E4 ext. Depende de `apps/api/src/wompi/webhook.ts` (D-5, D-7).
- M31-7: cutover atómico de `management_company_id` con prueba de RLS. E4 ext. G-MIGRATION-ADMIN.
