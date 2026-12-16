---
modulo: M21
estado: parcial
completude: 35
dono: INT
prioridade: P1
---

# M21 — Seguridad del conjunto (seguridad física y operativa)

> **Estado auditado (2026-12-12):** `parcial` · 35% · P1 · dono INT — [índice único de módulos](../../modulos/README.md). Incidentes (0013), alertas (0042), regras CCTV; rondas/check-points sem prova digital (ver D19 no índice). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **D19 (Julio, 2026-12-12) check-points de ronda:** QR é o padrão, NFC também vale; leitura só pelo app da plataforma (fora do app não conta como prova), offline, PIN sem email.

Status de preparação: `bloqueado` (D-1 a D-11, D-16 a D-18 pendentes com CEO, CSO ou asesor; gates G-TENANT e G-HW-OEM `abierto` por D-O3(2); G-OPS e G-DPA-BIO abertos ou em progresso).
Status de evidência: `parcial`. Incidentes persistidos em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `security_incident` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Jurisdição aplicável: **CO** (`country_code = 'CO'`). Fuso `America/Bogota`; locale `es-CO`. Brasil fora do sistema (D-O1): nenhum requisito, termo ou integração brasileira.
Fonte principal: [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) (produto) e [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) (decisões CSO, wave C).

## 1. Escopo

Gestão de **seguridad física y operativa** do conjunto: bitácora de seguridad, incidentes e seguimento, botón de pánico, rondas e checkpoints, referência a CCTV (sem streaming próprio) e planes de emergencia. Integra com portería (M3), personal (M11) e IoT de acceso (M12, edge INT-EDGE, broker INT-MQTT).

Fora de escopo deste módulo: despacho automático a Policía, bomberos ou CAI; central de alarmas certificada; gravação e VOD de CCTV em nuvem GestiaPH; biometría activa sem G-DPA-BIO. Detalhe na seção 14.

Objetivos (produto, seção "Objetivos M21"):
1. Registrar e cerrar incidentes com trazabilidad auditada.
2. Ejecutar rondas (PWA Campo) e medir cumplimiento.
3. Correlacionar alarmas e eventos M12 com la cola M21.
4. Escalar a autoridades con minuta, sin despacho automático.
5. Exponer KPIs en la web de seguridad y en M14.

Nota de colisão de ID: o catálogo de integrações usa "M21" para Wompi. Neste documento M21 = seguridad (ver D-1). Para edge e MQTT usar INT-EDGE e INT-MQTT.

Jurisdição (multi-país):
- **Específico CO**: régimen de habeas data (Ley 1581, citada em [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md)); horario de contacto (Ley 2300, G-LEGAL-COMMS-HORARIO); régimen de propiedad horizontal (Ley 675, citada em [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §2 A-11); números de emergencia (123, bomberos, CAI); fuso `America/Bogota`; locale `es-CO`. Todos os valores de regra ficam em `jurisdiction_rule` e no `country_pack` CO, nunca no código. Qualquer prazo, porcentagem ou franja horária sem fonte: `[PENDENTE-ASESOR]` (Q-1, Q-2).
- **Reaproveitável** (núcleo neutro): máquina de estados de incidente, RBAC por copropiedad, trilha de auditoria, pânico como evento, rondas, bookmark de CCTV, KPIs. Nenhum destes depende de país.
- **Integração**: M21 não tem pagamento nem fiscal. Eventos e notificações seguem [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md). Dispositivos (M12) seguem [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §5 (adaptadores por capacidade).

## 2. Bloqueios

| ID | Gate ou ADR | Estado (fonte) | Dono | Efeito em M21 |
| --- | --- | --- | --- | --- |
| G-TENANT | Gate | `abierto` (D-O3(2): `en progreso` em [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L25, L80 sem dossiê datado) | CTO | RLS Postgres integrado e prefixo Redis/MQTT pendentes. Bloqueia GA E1–E6. `security_incident` e `visitor_log` já têm RLS (`schema.ts:634`, `:677`; prova em `operations/tenant-isolation.test.ts`); falta o prefixo Redis/MQTT. |
| G-OPS | Gate | `en progreso` (L33, L114) | CMO / Ops | Runbook P1 de portería e MQTT. Sem runbook, o pânico em E1 é "GO documental frágil" ([debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 6). |
| G-LEGAL-MKT | Gate | `abierto` (L82, L110; `en progreso` em L27 sem dossiê datado: D-O3(2)) | CMO + Legal externo | Copy de escalamento e de pânico. Proibido "conectamos con la Policía". |
| G-HW-OEM | Gate | `abierto` (L89; `en progreso` em L34 sem dossiê datado; `judge-avaliacao-decisoes.md:133` mantém aberto até acta lab H1: D-O3(2)) | Integrações + CTO | NO-GO para GA de escrita M12 (aperura remota). Leitura certificada somente após acta lab H1 ([acta-lab-h1-hardware.md](../../archive/2026-12/programa/acta-lab-h1-hardware.md)). |
| G-DPA-BIO | Gate | `abierto` (L71, L92, L123); `en progreso` (L133) | Legal + CPO | Biometría off por padrão. CCTV facial exige G-DPA-BIO. |
| G-OBS-DASHBOARD | Gate | `abierto` (L54) | CTO + Crítico | PII em log de dashboard bloqueia shells de M14. |
| G-LEGAL-COMMS-HORARIO | Gate | `abierto` (L77) | Legal | Horario de contacto (Ley 2300) para avisos de crise. |
| G-SAC-TIER | Gate | `en progreso` (L73, L125) | CPO + CTO | Escalamento M33 ↔ M21 (filas L0/L1/L2). |
| G-PLATFORM-ADMIN | Gate | `abierto` (L63) | CTO + Crítico | Papéis L0 separados do admin de copropiedad. |
| G-COMPLIANCE-AUDIT | Gate | `en progreso` (L79) | Legal + CTO | Auditoria append-only; retenção 1581. |
| G-COMMS-PLATFORM | Gate | `propuesto` (L75) | CTO | Notificação push de pânico depende do ADR-020. |
| ADR-001 | ADR | Referência; não alterada por M21 | CTO | RLS multi-tenant e MQTT ACL. |
| ADR-004 | ADR | Referência; estado `proposed` segundo [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) R2 | CTO + Integrações | Adaptadores OEM. |
| ADR-020 | ADR | `propuesto` (G-COMMS-PLATFORM) | CTO | Envelope de evento, outbox, `processed_event`. |

## 3. Atores, permissões e matriz de partes

Papéis do produto (P-CAM, [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) L27–36) e papéis reais no código (`Role` em [roles.ts](../../../apps/api/src/auth/roles.ts)). Papéis do produto sem equivalente no código estão marcados `*` (D-3).

| Papel | Shell | Ver incidentes | Criar incidente | Pânico | Rondas | Cerrar `critical` | Escalar (registro) | Config. CCTV e retención | Ver logs CCTV | KPIs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `porteria` | Portería | Próprios do turno | Sim | Sim | Não | Não | Sim | Não | Não | Não |
| `staff` | Campo (código) | Turno | Sim (código atual) | Sim | Não | Não | Não | Não | Não | Não |
| `vigilancia` * | Seguridad | Turno e `coproperty_id` | Sim | Sim | Sim | Não | Sim | Não | Não | Não |
| `supervisor_seguridad` * | Seguridad+ | Copropiedad | Sim | Recebe | Sim | Sim | Sim | Não | Sim | Sim |
| `admin_ph` | Web | Copropiedad | Sim (código atual) | Recebe | Configura | Sim | Sim | Sim | Sim | Sim |
| `presidente_consejo` / `consejero` | Web consejo | Leitura (código atual) (D-8) | Não | Não | Não | Não | Não | Não | Não | Resumo |
| `residente` | App | Próprio reporte | Reporte para PQRS ou incidente (opcional) | Opcional (D-10) | Não | Não | Não | Não | Não | Não |
| `platform_operator` | L0 | Sem acesso a dado de copropiedad | Não | Não | Não | Não | Não | Não | Não | Não |

Regras de trabalho:
- PIN obligatorio ao trocar de shell. RBAC composto permitido em conjuntos pequenos ([debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 2).
- COO não cierra incidentes M21 (frontera, [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 5).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | segurança e pânico acessível | reportar, pânico opcional (D-10), ver próprio reporte | reporte verdadeiro | próprio reporte | acionar pânico | cota que financia vigilância (D20) | PQRS/SAC |
| Portería/staff | turno seguro | criar incidente, pânico, escalar com registro | bitácora do turno, check-point QR/NFC pelo app (D19) | incidentes do turno | escalar | — | via supervisor |
| Vigilancia/supervisor (planejado) | rondas e fechamento crítico | rondas, cerrar `critical`, logs CCTV, KPIs | sem streaming/VOD próprio; retenção configurada | conjunto | fechamento crítico | — | via admin_ph |
| Admin_ph | plano de emergência vivo | configurar rondas/CCTV/retenção, cerrar crítico | sem despacho automático a Policía/bomberos/CAI | tudo do conjunto | configuração | — | — |
| Consejo | fiscalização resumida | leitura e resumo KPI | não ver log CCTV nominal | resumo | — | — | apontar falha de ronda |
| Administradora | padrão de segurança da carteira | agregado | capacitar vigilância | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Polícia/bomberos/CAI | emergência real | ser acionados por humano | — | chamado humano | despacho próprio | — | — |
| Platform_operator | — | sem acesso a dado de copropiedad | break-glass somente leitura (D16) | nada de tenant | — | — | — |
| Plataforma (GestiaPH) | incidente rastreável | — | biometria off sem G-DPA-BIO | métricas de incidente | — | custo da operação | — |

## 4. Histórias e regras

### Histórias

| ID | História (es-CO nos termos de produto) | Fonte |
| --- | --- | --- |
| US-1 | Como `porteria` o `vigilancia`, registro un incidente o novedad con hora, lugar, personas y severidad. | Produto, Capacidades §1 |
| US-2 | Como personal en turno, disparo el botón de pánico y el sistema abre incidente `critical` y notifica al supervisor. | Produto L144–148; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 |
| US-3 | Como `supervisor_seguridad`, sigo el incidente hasta cerrarlo con acciones, responsable y hora. | Produto L137–141, L49 |
| US-4 | Como `vigilancia`, ejecuto rondas con checklist por punto y recibo alerta cuando una ronda no se cumple. | Produto L151–154 |
| US-5 | Como `supervisor_seguridad`, registro manualmente el contacto con 123, CAI o bomberos en una minuta. | Produto L51, L104; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 |
| US-6 | Como `admin_ph`, registro una referencia de cámara (bookmark) con URL on-prem y tiempo limitado. | Produto L157–161, L78–79 |
| US-7 | Como `admin_ph` y `presidente_consejo`, veo KPIs y resumen de incidentes sin datos personales en bruto. | Produto L92; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) R6 (D-8) |
| US-8 | Como `porteria`, escalo a seguridad desde mi bitácora M3 y la cola M21 llega prellenada. | Produto L53–59; [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L15 |
| US-9 | Como `supervisor_seguridad`, recibo un incidente sugerido cuando M12 reporta puerta forzada o heartbeat perdido. | Produto L68–72 |

### Regras de negócio

| ID | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| RN-01 | Toda ação segue a matriz da seção 3. Negação com `forbiddenRole`. | [handlers.ts](../../../apps/api/src/modules/operations/handlers.ts) (`handleListSecurityIncidents`, `handleCreateSecurityIncident`) | Código parcial |
| RN-02 | Todo dado M21 está escopado por `coproperty_id`. Nenhuma leitura cruza copropiedades. | Produto L179; [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) G-TENANT | Planejado (RLS) |
| RN-03 | Incidente nasce em `radicado`. | [store.ts](../../../apps/api/src/modules/operations/store.ts) (`createSecurityIncident`) | Persistido (`parcial`) |
| RN-04 | GestiaPH não despacha autoridades. Só registra o contacto manual e exporta minuta. | Produto L51, L104; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 | Planejado |
| RN-05 | Pânico cria incidente `critical`, envia push ao supervisor e grava `staff_id`. O relé MQTT é opcional (M12). | Produto L146–147; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 | Planejado |
| RN-06 | Pânico de porteria, vigilancia e staff exige confirmação na UI antes de enviar. Disparo repetido com a mesma `Idempotency-Key` não cria novo incidente. **Reconciliación con M52 (#390), decidida pelo Julio:** o residente aciona com um toque, sem tela de confirmação, com cancelamento curto (M52 RN-24; duração `[PENDENTE-CSO]`). O contrato de `confirmed` para residente fica `[PENDENTE-CTO]`. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1; Rodada 2 (cola idempotente); [M52 RN-24](M52-equipo-operativo.md) | Planejado |
| RN-07 | Cerrar `critical` exige: acciones, autoridades contactadas (sí o no), responsable, hora. Sem esses campos a transição é rejeitada. | Produto L49; KPI-S3 | Planejado |
| RN-08 | Ronda não cumprida na janela gera alerta ao supervisor. A janela é calculada em `America/Bogota`. | Produto L154 | Planejado |
| RN-09 | Consejo vê resumo sem texto livre de pessoas e sem dado de menores ou saúde. | Crítico [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 item 3 (C-3); D-8 | Pendente CSO |
| RN-10 | Cada reprodução ou geração de link de CCTV gera registro em `cctv_view_logs`. | Produto L79; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 4 | Planejado |
| RN-11 | Retenção de incidentes, fotos e clips de CCTV é dado por jurisdição. A proposta de 60 dias para metadados de incidente é do debate CSO, sem fonte jurídica. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 4; `[PENDENTE-ASESOR]` (Q-2) | Pendente asesor |
| RN-12 | Biometría de visitante ou de funcionário fica desligada por padrão. | Produto L105; G-DPA-BIO | Bloqueado |
| RN-13 | Abertura remota de porta exige motivo registrado e rate limit. Taxa de 100 % com motivo é KPI-S6. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) L216; Produto KPI-S6 | Planejado (M12, GA) |
| RN-14 | Copropiedad com `country_code = 'BR'` é rejeitada na criação (guarda; Brasil fora do sistema, D-O1). | [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §7; D-J3 resolvido por D-O1 | Resolvido (D-O1) |
| RN-15 | Copy de escalamento e de pânico não promete despacho policial. Texto aprovado: "Registro de gestión del despacho externo (123). GestiaPH no realiza la llamada." | Produto L51, L148; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 | Pendente G-LEGAL-MKT |
| RN-16 | Check-point de ronda (D19): QR é o padrão e NFC também vale; a leitura só conta como prova quando feita **pelo app da plataforma** (sessão do colaborador, PIN sem email) — leitura fora do app, foto do código ou código digitado não geram prova. Offline: leitura enfileirada no app com `scanned_at` do dispositivo e sincronizada com idempotência (`(coproperty_id, idempotency_key)` único); atraso de sincronização é registrado, nunca reescrito. O QR do ativo é o mesmo da manutenção preventiva (M11): uma placa, checklists por equipe. | D19 (Julio, 2026-12-12); índice de módulos | Planejado (M21-6) |

## 5. Modelo de dados

Parcial. Existe `security_incident` (`apps/api/src/db/schema.ts:634`, migration `0013_operations_tenant_tables.sql`) com RLS e `CHECK` de tipo, severidade e estado. As demais tabelas de M21 são planejadas. Chave de tenant: `coproperty_id uuid NOT NULL` com RLS (ADR-001, G-TENANT). `country_code CHAR(2) NOT NULL` em toda entidade que tem regra ou valor de jurisdição (retenção, contatos de emergência, horário); a tabela atual ainda não o tem. Timestamps `timestamptz` (padrão do schema, [schema.ts](../../../apps/api/src/db/schema.ts)).

### security_incidents (planejada; hoje só existe `security_incident`)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | Chave de tenant; RLS |
| country_code | char(2) | não | não | `CO` no piloto |
| kind | enum | não | não | Valores em D-4 (código atual: 4; produto: 7) |
| severity | enum `low`, `medium`, `high`, `critical` | não | não | Igual ao código |
| status | enum `radicado`, `en_investigacion`, `en_tramite`, `cerrado`, `archivado` | não | não | Ver transições abaixo |
| summary | text (≥ 5 caracteres) | não | **sim** | Texto livre; minimização (C-3) |
| source | enum `manual`, `m3`, `m12`, `panic`, `pqrs` | não | não | Origem para handoff |
| source_ref | text | sim | sim | Ex.: `device_id`, radicado PQRS |
| opened_by_staff_id | uuid | sim | sim (indireto) | Quem disparou (RN-05) |
| opened_at | timestamptz | não | não | |
| closed_at | timestamptz | sim | não | Obrigatório se `cerrado` |
| closure_fields | jsonb | sim | sim | `actions`, `authorities_contacted`, `responsible_id`, `closed_at` (RN-07) |
| idempotency_key | text | sim | não | Único com `coproperty_id` |
| country_code | char(2) | não | não | Duplicado para consultas de regra |

Índices: `(coproperty_id, status, severity, opened_at)`; único `(coproperty_id, idempotency_key)` parcial, não nulo.

Transições: `radicado` → `en_investigacion` → `en_tramite` (com autoridade ou interno) → `cerrado` → `archivado`. `cerrado` exige `closure_fields` completos para `critical` (RN-07). Transição inválida: 409 `invalid_transition`.

### security_incident_events (planejada, append-only)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | RLS |
| incident_id | uuid | não | não | FK `security_incidents.id` |
| actor_staff_id | uuid | sim | sim | |
| action | text | não | não | `opened`, `status_changed`, `escalated`, `closed` |
| payload_hash | text | não | não | SHA-256 do payload |
| created_at | timestamptz | não | não | Sem UPDATE/DELETE (G-COMPLIANCE-AUDIT) |

### panic_events

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| id, coproperty_id, country_code | | não | não | |
| triggered_by_staff_id | uuid | sim | sim | RN-05 |
| location_ref | text | sim | sim | Torre, zona ou puerta |
| confirmed | boolean | não | não | Confirmação UI (RN-06) |
| incident_id | uuid | não | não | FK |
| idempotency_key | text | não | não | Único com `coproperty_id` |
| created_at | timestamptz | não | não | |

### patrol_runs e checkpoints

| Tabela | Colunas principais | PII | Índice e unicidade |
| --- | --- | --- | --- |
| `patrol_plans` | id, coproperty_id, country_code, name, window_hours, active | não | `(coproperty_id, name)` |
| `patrol_runs` | id, coproperty_id, country_code, plan_id, staff_id (sim), started_at, finished_at, status (`completed`, `missed`) | sim (`staff_id`) | `(coproperty_id, plan_id, started_at)` |
| `checkpoints` | id, coproperty_id, run_id, point_code, scanned_at, idempotency_key | não | único `(coproperty_id, idempotency_key)` |

Checkpoints gravados offline usam a cola idempotente da PWA (debate-cso Rodada 2). O servidor deduplica por `idempotency_key`.

### cctv_references e cctv_view_logs

| Tabela | Colunas principais | PII | Nota |
| --- | --- | --- | --- |
| `cctv_references` | id, coproperty_id, country_code, camera_label, location_ref, snapshot_url_onprem, vms_ref | sim (`location_ref`, `camera_label` em áreas privadas) | Sem stream armazenado (produto L78–79) |
| `cctv_view_logs` | id, coproperty_id, reference_id, viewer_staff_id, interval_start, interval_end, created_at | sim (`viewer_staff_id`) | Append-only; RN-10 |

### emergency_plans

| Coluna | Tipo | Nulo | Nota |
| --- | --- | --- | --- |
| id, coproperty_id, country_code | | não | `country_code` obrigatório: números de contato vêm do `country_pack` (Q-5) |
| plan_type | enum `fire`, `earthquake`, `elevator`, `threat` | não | Produto L166 |
| contacts | jsonb | não | Sem número de contato hard-coded no código |
| version | int | não | |

Dado de país (nunca código): `jurisdiction_rule` com `country_code`, `rule_key`, `rule_value`, `source_ref`, `valid_from` (colunas reais em `0003_m1_directorio_e0.sql`). `value`, `source` e `version` são nomes do spec, não existem no migration: `[PENDENTE] (motivo: colunas do spec diferem de 0003)`. Exemplos de chave: `incident_metadata_retention_days`, `cctv_clip_retention_days`, `contact_hours_start`.

### Estado real no repo (evidência)

| Item | Path:line | Evidência |
| --- | --- | --- |
| Tipo `SecurityIncident` | [store.ts](../../../apps/api/src/modules/operations/store.ts) (`SecurityIncident`) | kind 4 valores; status 5 valores; sem `country_code` |
| Dado inicial inc-001 | `seedOperationsFixtures` (`store.ts`) | `en_investigacion`, `DEV_COPROPERTY_A` (semente de desenvolvimento) |
| Listagem por tenant | `listSecurityIncidents` (`store.ts`) | leitura de `security_incident` sob RLS |
| Criação persistida | `createSecurityIncident` (`store.ts`) | estado `radicado` (`store.ts`) |
| Reset de dados de desenvolvimento | `resetOperationsFixtures` (`store.ts`) | apaga e semeia a copropiedade de desenvolvimento |
| Schema contratos | [security.ts](../../../packages/contracts/src/security.ts) (`securityIncidentSchema`) | `securityIncidentSchema`, lista `{ items }`; sem schema de criação |
| Migrations | `apps/api/db/migrations/0013_operations_tenant_tables.sql` | `security_incident` e sequence `security_incident_id_seq` |

## 6. API

Existente (fixture, rotas `GET|POST /v1/security/incidents` em [app.ts](../../../apps/api/src/app.ts): mapa de rotas e registro dos handlers):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/security/incidents` | `admin_ph`, `porteria`, `staff`, `presidente_consejo`, `consejero` ([handlers.ts](../../../apps/api/src/modules/operations/handlers.ts), `handleListSecurityIncidents`) | — | `200 { items: SecurityIncident[] }` | 403 `forbiddenRole` |
| POST | `/v1/security/incidents` | `admin_ph`, `porteria`, `staff` (L306) | `{ kind?, severity?, summary }` | `201 { incident }` (L352) | 400 `invalid_json` (L319–322); 400 `invalid_summary` (L326–333); 403 `forbiddenRole` (L308) |

Notas da API existente: `kind` e `severity` inválidos devolvem 400 `invalid_kind` e `invalid_severity` (`handleCreateSecurityIncident`), sem fallback para `novedad` ou `medium`. Kinds válidos: `novedad`, `incidente`, `hallazgo`, `entrega_turno`; severidades: `low`, `medium`, `high`, `critical`. Os erros usam `{ error, message }` (`errorResponse`, `tenant/errors.ts` L142); o formato `{ error: { code, message_es_co } }` de M8 não existe no código: `[PENDENTE] (motivo: formato de M8 não confirmado no código)`.

Planejado (não existe no código):

| Método | Caminho | Papel | Entrada | Resposta | Erros HTTP e código | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| PATCH | `/v1/security/incidents/:id` | `supervisor_seguridad`, `admin_ph` | `{ status, closure_fields? }` | `200 { incident }` | 409 `invalid_transition`; 422 `closure_fields_missing` (RN-07); 403 `forbiddenRole`; 404 `not_found` | Não |
| POST | `/v1/security/panic` | `porteria`, `vigilancia`, `staff`; `residente` se D-10 aprovar | `{ location_ref?, confirmed: true }` | `201 { incident, panic_event }` | 400 `not_confirmed`; 429 `rate_limited` (D-10); 403 `forbiddenRole` | **Sim** (RN-06) |
| POST | `/v1/security/incidents/:id/escalations` | `supervisor_seguridad`, `porteria` | `{ authority, contacted_at, minute_text }` | `201 { escalation }` | 422 `minute_required`; 403; 404 | Não |
| GET | `/v1/security/incidents/:id/export` | `supervisor_seguridad`, `admin_ph` | — | `200` PDF com hash (CSO R4) | 403; 404 | Não |
| POST | `/v1/security/patrol-runs` | `vigilancia` | `{ plan_id }` | `201 { run }` | 403; 404 | Não |
| POST | `/v1/security/patrol-runs/:id/checkpoints` | `vigilancia` | `{ point_code, scanned_at }` | `201 { checkpoint }` ou `200` se duplicado | 400 `invalid_point`; 403; 404 | **Sim** (cola offline) |
| POST | `/v1/security/cctv-references` | `admin_ph` | `{ camera_label, location_ref, snapshot_url_onprem }` | `201 { reference }` | 400 `invalid_url`; 403 | Não |
| POST | `/v1/security/cctv-references/:id/view-links` | `supervisor_seguridad`, `admin_ph` | `{ interval_start, interval_end }` | `201 { url, expires_at }` (RN-10) | 403; 404; 422 `interval_invalid` | Não |
| GET | `/v1/security/kpis` | `supervisor_seguridad`, `admin_ph`, `presidente_consejo` (resumo) | — | `200 { kpi_s1..kpi_s6 }` | 403 | Não |

Pagamento: não aplicável ao M21. Idempotency-Key é obrigatória onde há disparo ou sincronização offline (pânico e checkpoints).

## 7. Eventos

Envelope e outbox conforme [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (`propuesto`), com `processed_event` (critico R58 L196). Planejado:

| Evento | Produtor | Consumidor | Chave de dedupe |
| --- | --- | --- | --- |
| `security.incident.opened` | M21 | Notificações (M6), KPI (M14) | `incident_id` |
| `security.incident.status_changed` | M21 | M14 | `incident_id`, `version` |
| `security.incident.closed` | M21 | M26 (seguros, export) | `incident_id` |
| `security.panic.triggered` | M21 | Push (G-COMMS-PLATFORM), relé M12 opcional | `panic_event_id` |
| `security.patrol.missed` | M21 | Supervisor (push) | `patrol_run_id` |
| `security.escalation.recorded` | M21 | Trilha de auditoria | `escalation_id` |
| `security.cctv.view_logged` | M21 | Auditoria | `view_log_id` |
| `security.device.heartbeat_lost` | M12 (INT-MQTT) | M21 (ticket `equipment_failure`) | `device_id`, `ts` |
| `security.device.door_forced` | M12 (INT-MQTT) | M21 (sugestão `intrusion`, US-9) | `device_id`, `ts` |

Os eventos de M12 entram via adaptador ([ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md)). Nenhum evento leva dado de pessoa além de IDs (minimização).

## 8. NFR

Específico CO (em `jurisdiction_rule` e `country_pack`, não no código). `[PENDENTE] (motivo: country_pack não existe no código)`:
- Retenção de incidentes, fotos de visitante, clips e logs de CCTV: `[PENDENTE-ASESOR]` (Q-2, D-7). A proposta de 60 dias do debate CSO não é fonte jurídica.
- Habeas data (Ley 1581): texto de autorização, finalidade e derechos ARCO para dados de visitante e de CCTV: `[PENDENTE-ASESOR]` (Q-4; [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) L86).
- Horário de contato para avisos de crise (Ley 2300): G-LEGAL-COMMS-HORARIO (Q-3).
- Fuso `America/Bogota` em janelas de ronda, MTTA e relatórios. Armazenamento em UTC (`timestamptz`).
- Locale `es-CO` em textos, datas e formatos. Moeda: não aplicável ao M21 (sem valores monetários).
- Números de emergência (123, bomberos, CAI) ficam no `country_pack` CO (Q-5).

Reaproveitável (núcleo):
- Trilha de auditoria append-only (G-COMPLIANCE-AUDIT).
- RLS por `coproperty_id` (ADR-001, G-TENANT).
- Rate limit de pânico e de abertura remota (D-10).
- Cola idempotente offline da PWA (debate-cso Rodada 2).
- Latência de evento M12 → UI p95 < 5 s (KPI-S5, acta lab H1).

Operação e segurança:
- PII: `summary`, `closure_fields`, `staff_id`, `viewer_staff_id`, `location_ref`. Não aparecer em log (G-OBS-DASHBOARD, C-4).
- Rate limit: pânico por usuário e por copropiedad (D-10); abertura remota com motivo (RN-13).
- KPIs piloto (não validados, D-6): KPI-S1 ≥ 95 % rondas/semana; KPI-S2 MTTA `critical` < 2 min; KPI-S3 100 %; KPI-S4 ≥ 98 % dispositivos online; KPI-S5 < 5 s p95; KPI-S6 100 %.

## 9. Estado real no repo

Evidência (path:line), sem presumir a existência de nada fora da lista:

| Item | Path:line | Estado |
| --- | --- | --- |
| Rotas GET/POST | [app.ts](../../../apps/api/src/app.ts) (`/v1/security/incidents`) | Existe, fixture |
| Lista de rotas | app.ts (`securityIncidents`) | Existe |
| Handler lista | [handlers.ts](../../../apps/api/src/modules/operations/handlers.ts) (`handleListSecurityIncidents`) | Existe; papéis no array `allowed` |
| Handler criação | handlers.ts (`handleCreateSecurityIncident`) | Existe; 201 na resposta |
| Validação `summary` ≥ 5 | handlers.ts (`handleCreateSecurityIncident`) | Existe |
| Papéis reais | [roles.ts](../../../apps/api/src/auth/roles.ts) (`Role`) | Sem `vigilancia`, `supervisor_seguridad`, `coordinador_seguridad` |
| Persistência parcial | `store.ts` (`createSecurityIncident`, `listSecurityIncidents`); `schema.ts` (`securityIncident`) | Existe, em Postgres com RLS |
| Schema | [security.ts](../../../packages/contracts/src/security.ts) L3–21 | Existe, só leitura |
| Teste E2E de criação | [e2-operations-slice.test.ts](../../../apps/api/src/modules/e2-operations-slice.test.ts) (caso `POST /v1/security/incidents`) | Existe (porteria cria, espera 201) |
| Frontend | [PorteriaPage.tsx](../../../apps/web/src/features/porteria/pages/PorteriaPage.tsx) | Existe; sem rondas, pânico ou KPI |
| Cliente API | [operations.ts](../../../apps/web/src/api/operations.ts) L44–54 | Existe |
| Textos | [es-CO.ts](../../../apps/web/src/locales/es-CO.ts) L93–95 | "Seguridad e incidentes (M21)" |
| Tabela de incidentes | `apps/api/db/migrations/0013_operations_tenant_tables.sql`; `schema.ts` (`securityIncident`) | Existe (`security_incident`) |
| Pânico, rondas, CCTV, planes de emergencia | `apps/` e `packages/` (grep "panic", "patrol", "checkpoint", "cctv", "emergency") | Não existem |

Conflito: o teste E2E (caso `POST /v1/security/incidents` em e2-operations-slice.test.ts) cobre só a criação por `porteria`. Não há teste de RBAC para `presidente_consejo` ou `consejero` na leitura.

## 10. Testes

Planejados. Cada teste falha com um defeito plausível.

| ID | Mapeia | Cenário | Defeito que faz falhar |
| --- | --- | --- | --- |
| T-1 | US-1, RN-02 | Dois tenants; incidente de A não aparece na listagem de B | Filtro `coproperty_id` ausente em consulta; RLS mal configurado |
| T-2 | US-2, RN-05, RN-06 | Pânico com a mesma `Idempotency-Key` duas vezes gera um incidente `critical` | Retry offline cria duplicado |
| T-3 | US-3, RN-07 | Fechar `critical` sem `responsible_id` retorna 422 `closure_fields_missing` | Fechamento sem campos obrigatórios |
| T-4 | RN-01 | `vigilancia` tenta `PATCH` para `cerrado`: 403 | Escalada de papel |
| T-5 | US-7, RN-09 | `consejero` lê resumo sem `summary` bruto | Vazamento de PII em listagem (`handleListSecurityIncidents` devolve a linha completa hoje) |
| T-6 | US-6, RN-10 | Gerar `view-link` grava `cctv_view_logs` | Reprodução sem log (abuso interno) |
| T-7 | US-4, RN-08 | Ronda cruza meia-noite em `America/Bogota` e gera `patrol.missed` no horário certo | Cálculo em UTC |
| T-8 | RN-14 | Criar copropiedad com `country_code = 'BR'` é rejeitada | Guarda de país (D-O1; antes D-J3) |
| T-9 | US-5, RN-04 | Escalamento grava minuta e não faz chamada externa | Integração de despacho acidental |
| T-10 | Contrato (seção 5) | `kind` enviado com valor do produto (ex.: `panic_button`) validado contra o schema escolhido | Drift entre schema e produto (D-4) |
| T-11 | US-4, RN-16 | Leitura de QR/NFC fora do app (sem sessão da plataforma) é rejeitada e não gera check-point; leitura offline no app sincroniza uma vez (idempotência) com `scanned_at` original | Prova de ronda forjada ou duplicada |

## 11. Debate e decisões

Simulação de equipe, não decisão do CEO. Uma linha por papel.

| Papel | Posição | Condição / fonte |
| --- | --- | --- |
| CEO | Decide escopo doc M21 e colisão de ID; roteira renumeração do catálogo | D-1, D-5; [acta-g0-1-renumeracion-catalogo.md](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) |
| CTO | RLS obrigatório antes de GA; hash de tenant em log; ADR-001 não muda | G-TENANT; [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) L194 |
| SD | Impacto no modelo (entidades, transições, `country_code`); sem rodada SD específica sobre M21 em [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) | Posição a confirmar em revisão SD |
| SA | Impacto em RBAC e papéis não existentes no código (D-3); sem rodada SA específica sobre M21 em [debate-sa.md](../../archive/2026-12/programa/debates/debate-sa.md) | Posição a confirmar em revisão SA |
| DP | Impacto em biometría, CCTV e visitante (G-DPA-BIO); sem rodada DP específica sobre M21 em [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md) | Posição a confirmar em revisão DP |
| CPO | Pânico como demo de portería; copy não promete despacho; ajuste de expectativa | [debate-cpo.md](../../archive/2026-12/programa/debates/debate-cpo.md) L231 |
| CFO | Sem impacto direto: M21 não tem valor monetário. Export para seguro (M26) não calcula valor | Produto L141 |
| COO | Handoff desde bitácora M3 ou wireframe ops. COO não cierra incidentes M21 | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L15, L244; Rodada 5 CSO |
| CMO | Copy de escalamento e de pânico com aprovação local; G-LEGAL-MKT | Gate G-LEGAL-MKT; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 |
| CHRO | Rondas sem geovalla sem política CHRO; sem métricas de vigilante em 360. Vigilância terceirizada requer parecer trabalhista | [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md) L111, L204; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 2 item 2 |
| CCO | Dashboards M21–M26 como extensões de M14; contratos de vigilância são dado de terceiro por tenant | [debate-cco.md](../../archive/2026-12/programa/debates/debate-cco.md) L259; [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) L156 |
| CCS | Triagem de PQRS de segurança vai para M21, não para portería por padrão | Produto L150; G-SAC-TIER |
| CSO | Dono do módulo: incidentes, pânico, rondas, CCTV ref., OEM | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md); [debate-cso-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-cso-detalle-es-co.md) |
| Legal | Habeas data, retenção e consulta de CCTV com asesor local. Nenhuma regra sem fonte | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) L69, L79, L86 |
| Crítico | Pânico falso, copy policial, dado sensível em tipos `domestic`/`medical`, bookmark sem auditoria, RLS do vigilante | Ver C-1 a C-7 |

Decisões pendentes (D-n):

| ID | Decisão | Dono | Estado |
| --- | --- | --- | --- |
| D-1 | Colisão de ID M21: `catalogo-modulos.md:58` (seguridad) vence; Wompi (`:270`) → INT-* (D-O3(4)). | D-O3(4) | `resolvido` |
| D-2 | Colisão de ID M22: `catalogo-modulos.md:59` (gestión jurídica) vence; pasarela (`:271`) → INT-* (D-O3(4)); bitácora "M22" de produto L15 → M21. | D-O3(4) | `resolvido` |
| D-3 | Papéis `vigilancia`, `supervisor_seguridad`, `coordinador_seguridad` existem no produto e no debate, não no `roles.ts` | CSO + CEO (RBAC com SA) | `pendente CEO` |
| D-4 | Taxonomia `kind`: produto e debate CSO têm 7 tipos (`intrusion`, `domestic`, `medical`, `fire`, `panic_button`, `equipment_failure`, `other`); código tem 4 (`novedad`, `incidente`, `hallazgo`, `entrega_turno`) | CSO + CEO | `pendente CEO` |
| D-5 | Fase: catálogo L58 "P1 slice"; produto L217 "E5 ext. (API incidentes + pánico MVP)"; produto L96–100 "E1 doc / E2"; crítico R48 "Slice E2 dev M7/M11/M21" | CEO | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): épica E5 ext. e slice P1 (pânico e incidentes), conforme o catálogo: o catálogo é a fonte de prioridade |
| D-6 | Metas KPI-S1 a KPI-S6 são piloto e não validadas (produto L83–90) | CSO + COO | `pendente CSO` |
| D-7 | Retenção de metadados de incidente (proposta 60 dias), fotos de visitante, clips CCTV | Asesor CO + CSO | `pendente asesor` (`[PENDENTE-ASESOR]`) |
| D-8 | Consejo (`presidente_consejo`, `consejero`) lê incidentes hoje (`handleListSecurityIncidents`, array `allowed`); produto L179 diz "vigilante solo su turno". Definir visão do consejo e redação de PII | CSO + Legal | `pendente CSO` |
| D-9 | Estado de G-LEGAL-MKT e G-HW-OEM diverge entre `en progreso` e `abierto` em [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) | CEO (registro de gates) | `pendente CEO` |
| D-10 | Pânico: residente pode disparar? Rate limit por usuário e copropiedad; confirmação obrigatória para staff (produto L146 "opcional residente") | CSO + CTO | `aceita` (Julio, #390): residente pode disparar, com opção C (um toque, cancelamento curto). Rate limit mantido. Duração do cancelamento `[PENDENTE-CSO]` |
| D-11 | Status de [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md): índice diz `accepted (CEO)`, front matter diz `status: draft` | CEO | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): debate-cso.md fica como `draft` até o registro de aceite do CEO: o front matter é o estado oficial, não o índice |
| D-12 | Despacho automático a Policía, bomberos ou CAI fora do sistema (RN-04). | CSO + Legal | `aceita` |
| D-13 | Central de alarmas certificada e monitoramento de vídeo em tempo real fora do sistema. | CSO | `aceita` |
| D-14 | Gravação e VOD de CCTV em nuvem GestiaPH fora do sistema (RN-10). | CSO + Legal | `aceita` |
| D-15 | Streaming próprio de CCTV excluído; apenas deep-link OEM (debate-cso R5). | CSO + CEO | `aceita` |
| D-16 | Biometria ativa excluída até G-DPA-BIO (RN-12). | CSO + Legal | `pendente CSO` |
| D-17 | Paridade comercial de 5 OEM fora do sistema sem matriz certificada. | CTO + Integrações | `pendente CEO` |
| D-18 | SIEM e planos de emergência com corpos externos integrados: excluídos ou habilitados em escopo próprio. | CSO + CEO | `pendente CEO` |
| D-19 | Pagamento, fiscal e bancária fora do M21 (M21 não cobra). | CFO | `aceita` |
| D-20 | Requisitos do Brasil fora do sistema, excluídos de todo o M21 (D-O1). | CEO | `aceita` |

Objeções (C-n):

| ID | Objeção | Fonte | Resposta no documento |
| --- | --- | --- | --- |
| C-1 | Pânico sem treinamento gera fadiga e falsos positivos; filtra dados no push | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 1 | Confirmação UI (RN-06); push sem texto livre; D-10 |
| C-2 | "Conectamos con la Policía" transfere responsabilidade ao SaaS | Idem | RN-04, RN-15 |
| C-3 | `domestic` e `medical` sem minimização conflitam com Ley 1581 | Idem | Campos de texto minimizados; RN-09; D-8 |
| C-4 | Bookmark de CCTV sem log de quem viu permite abuso interno | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 4 | RN-10; T-6 |
| C-5 | Biometría facial sem DPIA expõe o administrador e o SaaS | Idem | RN-12; G-DPA-BIO |
| C-6 | RLS do vigilante só no turno; consejo lê tudo | [modulo-seguridad-conjunto.md](../../product/modulo-seguridad-conjunto.md) L179; `handleListSecurityIncidents` | D-8; T-5 |
| C-7 | Colisão M21–M26 persiste até o CEO renumerar; risco de implementação prematura | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) Rodada 6 | D-1; bloqueio de status |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Aplicabilidade de Ley 675 (reglamento) e de consentimento (Ley 1581) a CCTV e ao pânico falso (consequências de reglamento, M25) | Asesor legal CO | Antes de fechar G-LEGAL-MKT |
| Q-2 | Prazos de retenção de incidente, foto de visitante, clip e log de CCTV (D-7) | Asesor legal CO | Antes de E1 GA |
| Q-3 | Horário de contato para avisos de crise (Ley 2300) | Legal | Antes de G-LEGAL-COMMS-HORARIO fechar |
| Q-4 | Texto de autorização de habeas data na portería e no CCTV | Legal | Antes de G-DPA-BIO fechar |
| Q-5 | Números de emergência no `country_pack` CO (123, bomberos, CAI): fonte oficial e data de revisão | CSO + asesor | Antes de E1 GA |
| Q-6 | DPIA exigido para CCTV ou reconhecimento facial, se houver | CSO + Legal | Antes de G-DPA-BIO fechar |
| Q-7 | Dono do runbook P1 de segurança (G-OPS) | CMO / Ops | Antes de E1 GA |
| Q-8 | Estado da acta lab H1 para ZKTeco e Hikvision (G-HW-OEM) | Integrações + CTO | Antes de E2 |

## 13. Riscos

| ID | Risco | Impacto | Mitigação |
| --- | --- | --- | --- |
| R-1 | Pânico falso ou abuso gera difamação entre residentes (produto L223; C-1) | Alto | D-10; confirmação; rate limit; fluxo privado + PQRS |
| R-2 | Copy de despacho policial gera responsabilidade do SaaS (C-2) | Alto | RN-15; G-LEGAL-MKT |
| R-3 | Leitura de PII pelo consejo ou por vigilante fora do turno (C-6) | Alto | RN-02, RN-09; D-8; T-1, T-5 |
| R-4 | Colisão de ID M21 leva a implementação prematura (C-7) | Médio | D-1; estado `bloqueado` |
| R-5 | CCTV sem log ou com retenção não justificada (C-4; Q-2) | Alto | RN-10, RN-11; `[PENDENTE-ASESOR]` |

## 14. Fora de escopo do sistema

- Despacho automático a Policía, bomberos ou CAI (produto L104; RN-04; D-12).
- Central de alarmas certificada e monitoramento de vídeo em tempo real obrigatório (produto L7; D-13).
- Gravação e VOD de CCTV em nuvem GestiaPH (produto L78; RN-10; D-14).
- Streaming próprio de CCTV (deep-link OEM apenas; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) R5; D-15).
- Biometría ativa sem G-DPA-BIO (produto L105; RN-12; D-16).
- Paridade comercial de 5 OEM sem matriz certificada (produto L106; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md); D-17).
- SIEM e planos de emergência com corpos externos integrados (D-18).
- Integração de pagamento, fiscal e bancária (M21 não cobra; D-19).
- Qualquer requisito brasileiro (CPF, CNPJ, Pix, NF-e; D-20).

## 15. Backlog

Épica: **E5 ext.** (catálogo L58, L107). Gates de referência: G-TENANT, G-OPS, G-HW-OEM, G-DPA-BIO.

| ID | Item | Dependência de gate | Depende de decisão |
| --- | --- | --- | --- |
| M21-1 | Schema `security_incidents`, `security_incident_events` com RLS e `country_code` | G-TENANT | D-4 |
| M21-2 | API de incidentes: PATCH, máquina de estados, RN-07 | G-TENANT | D-3, D-4 |
| M21-3 | Pânico: `POST /v1/security/panic`, confirmação, push e Idempotency-Key | G-OPS, G-COMMS-PLATFORM | D-10 |
| M21-4 | Handoff COO → M21 (`/admin/seguridad/escalar`, prefill M3) | G-OPS | D-2 |
| M21-5 | Escalamento manual com minuta (RN-04, RN-15) | G-LEGAL-MKT | D-1 |
| M21-6 | Rondas: `patrol_*`, checkpoints offline (E2) | M12 piloto | D-5 |
| M21-7 | CCTV referência e `cctv_view_logs` | G-DPA-BIO | D-7 |
| M21-8 | Eventos M12 → incidente sugerido (US-9) | G-HW-OEM, ADR-004 | D-6 |
| M21-9 | KPIs e widgets em M14 separados de portería | G-OBS-DASHBOARD | D-6 |
| M21-10 | Migração de fixture para tabela real e alinhamento de contrato | G-TENANT | D-4, D-11 |
