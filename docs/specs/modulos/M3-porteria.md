---
modulo: M3
estado: parcial
completude: 20
dono: SD
prioridade: P0
---

# M3 Portería: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 20% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Só lista `visitor_log`; sem criar visita, QR, check-in/out, lista negra ou aviso ao residente (draft #219). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `parcial`. Listagem de visitantes persistida em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `visitor_log` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Status de preparação: `bloqueado` (gates G-TENANT, G-OPS, G-DPA-BIO, G-HW-OEM e decisões D-n pendentes CEO/asesor, listadas na seção 11).
Épica: E1 (portería e visitantes, GO condicionado) e E2 (integração de hardware de acceso via M12, NO-GO para escritura até G-HW-OEM).
Catálogo: M3 aparece duas vezes em `docs/programa/catalogo-modulos.md` com nomes de app diferentes (D-5).
Jurisdição: `CO` (implementação atual). Expansão prevista: toda a América Latina exceto Brasil (fora do sistema, D-O1) (D-15). Regras de país são dado por `country_code`, não constante de código.

## 1. Escopo

Entra (escopo completo; E1 e E2 são épicas de entrega, não recorte):
- E1: autorização de visita pelo residente para a própria unidade, com janela `valid_from`/`valid_to`.
- E1: registro de visitante walk-in pela portería (nome e documento obrigatórios).
- E1: check-in, check-out, revogação pelo admin e expiração automática da autorização.
- E1: lista do turno e bitácora inmutable de ingresso/saída.
- E1: timeline compartilhado com paquetes de M4 e aviso ao residente via M6, por evento de domínio.
- E1: PWA Campo, shell de portería, com fila offline idempotente (`client_event_id`).
- E2: ingestão de eventos de lector e cerradura via M12 (`access/event`, `access/health`); gated por G-HW-OEM e D5.
- E2: visitante com QR ou credencial OEM, com TTL e revogação; gated por G-HW-OEM e D5.
- E2: apertura remota com motivo obrigatório; gated por G-HW-OEM e D5.

Não entra (módulo dono; não é recorte deste módulo):
- CCTV e escalado de seguridad: M21 (M3 só envia `VisitorEscalated`).
- Paquetes: M4.
- Cobros e bloqueio por mora: M8 (RN-7).
- WhatsApp de pré-registro sem opt-in: M6 e ADR-020.
- Biometria de colaborador: G-DPA-BIO-STAFF (fora de M3).
- Biometria de visitante, placas de veículo, OEM Dahua/HID/Suprema e apps nativas além de D-5: ver seção 14 (D-6, D-16, D-17, D-5).

Público: porteria (operador de turno), admin PH, residente, vigilancia (lectura de turno), supervisor de seguridad.

## 2. Bloqueios

| Gate / ADR | Estado | Efeito em M3 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` | RLS real existe en `visitor_log` (`schema.ts:677`, migration `0013_operations_tenant_tables.sql`, prueba de aislamiento en `operations/tenant-isolation.test.ts`); faltan las tablas de visita, bitácora y documento planeadas. Bloquea GA E1 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (L25, L80, L109) |
| G-OPS | `en progreso` | Runbook de portería e SLA sem cifras até acta Ops; bloqueia GA E1 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (L33, L88, L168); [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) |
| G-DPA-BIO | `abierto` / `en progreso` (estado divergente, D-9) | Biometria off por padrão; avisos de portería e retenção de dados de visitante pendentes | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (L71, L92, L123, L133); [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) R2 |
| G-HW-OEM | `en progreso` | Escritura de visitante QR e apertura remota só após lab físico (GA E2/E6) | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (L34); [acta-lab-h1-hardware.md](../../archive/2026-12/programa/acta-lab-h1-hardware.md) (L7: laboratório não montado) |
| D5 MQTT sem anônimo + ACL | `aprobado` (gatilho: primeiro edge real ou piloto M12) | Broker de produção não pode aceitar conexão anônima nem tópico sem ACL | [judge-avaliacao-decisoes.md](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) (L137–158); [decisoes-pendentes-integracoes.md](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md) (L14) |
| G-LEGAL-COMMS-HORARIO | `abierto` | Avisos ao residente sobre visitante fora de horário dependem de franja aprovada | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (L77) |
| ADR-001 | `accepted` | RLS em todas as tabelas de domínio; `coproperty_id` como chave de tenant | [ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md) (L39) |
| ADR-004 | `accepted` (data conflitante, D-10) | Adaptadores OEM, tópicos MQTT por `coproperty_id`, credencial por agente | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) |

## 3. Atores, permissões e matriz de partes

Código existente: `apps/api/src/auth/roles.ts:16` (`PORTERIA: "porteria"`). Demais papéis são planejados.

| Ação | Residente | Portería | Admin PH | Vigilancia (staff) | Consejo (lectura) | Administradora |
| --- | --- | --- | --- | --- | --- | --- |
| Criar visita para a própria unidade | ✔ própria unidade | ✔ (walk-in) | ✔ | ✖ | ✖ | ✖ |
| Listar visitas do conjunto | ✔ própria unidade | ✔ | ✔ | ✔ (turno ativo) | ✖ | ✖ |
| Check-in e check-out | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ |
| Revogar autorização | ✔ própria visita | ✖ | ✔ (motivo) | ✖ | ✖ | ✖ |
| Apertura remota (E2) | ✖ | ✔ (motivo) | ✔ (motivo) | ✖ | ✖ | ✖ |
| Ver bitácora | ✔ própria unidade | ✔ | ✔ | ✖ | ✔ agregado | ✖ |
| Exportar visitantes | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ |
| Biometria de visitante | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Evidência parcial: `apps/api/src/modules/operations/handlers.ts:375` permite a listagem só para `PORTERIA` ou `ADMIN_PH`; a matriz acima amplia a leitura ao residente e ao staff. Essas extensões são proposta, não código.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | receber visita sem fricção | autorizar/revogar visita da própria unidade | janela de validade verdadeira | visitas da própria unidade | autorizar, revogar | — | PQRS/SAC sobre negação |
| Visitante | entrar autorizado | ser registrado com documento, sem biometria | identificar-se na portería | estado da própria autorização | — | — | via residente/SAC |
| Portería | controlar acesso do turno | check-in/out, walk-in, abertura com motivo | bitácora completa, sem exportar | visitas do conjunto | admitir dentro da autorização | — | via admin_ph |
| Vigilancia (staff) | segurança do conjunto | listar no turno ativo | não abrir nem revogar | visitas do turno | — | — | via admin_ph |
| Admin_ph | governar o acesso | revogar com motivo, exportar, abertura com motivo | motivo registrado em toda exceção | tudo do conjunto | revogação e exportação | — | — |
| Consejo | fiscalização agregada | bitácora agregada | não ver documento de visitante | agregado | — | — | apontar abuso |
| Administradora | operação padronizada | — (sem acesso direto na matriz) | capacitar portería | KPIs via M14 | política do conjunto com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | QR/NFC lidos só pelo app (D19) | — | expiração automática, isolamento | métricas sem documento | — | custo da operação | — |

## 4. Histórias e regras de negócio

| ID | História | Fonte |
| --- | --- | --- |
| US-1 | Como residente, quero autorizar uma visita para uma data e horário, para que a portería a reconheça. | [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) (fluxo "Residente — invitar visitante") |
| US-2 | Como portero, quero registrar um visitante walk-in, para que a entrada fique na bitácora. | produto (fluxo "Portería — ingreso walk-in"); debate-cpo UX-D2 |
| US-3 | Como portero, quero registrar ingresso e saída, para que a bitácora reflita a presença. | debate-coo (bitácora OPS-WF02) |
| US-4 | Como portero, quero ver a lista do meu turno, para atender rapidamente. | código existente: `apps/web/src/features/porteria/pages/PorteriaPage.tsx:45-52` |
| US-5 | Como admin PH, quero revogar um acesso, para encerrar uma autorização indevida. | produto (fluxo "Administrador — revocar acceso") |
| US-6 | Como residente, quero ver a timeline de visitas e paquetes da minha unidade. | [modulo-paqueteria-correspondencia.md](../../product/modulo-paqueteria-correspondencia.md); debate-coo R2 |
| US-7 | Como portero, quero escalar um incidente de visitante a seguridad, para que o caso vá à cola de M21. | debate-cso R5 (handoff "Escalar seguridad") |
| US-8 | Como portero, quero abrir a porta remotamente com motivo (E2), para atender emergência. | produto (capacidade "apertura remota con motivo" P1); [M12-iot-mqtt.md](M12-iot-mqtt.md) |
| US-9 | Como residente, quero enviar um QR ao visitante (E2), para que ele entre sem chamar a portería. | produto; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) |
| US-10 | Como portero offline, quero registrar entradas sem perder dados, para que a sincronização não duplique visitantes. | debate-coo R5 (sync offline duplica visitantes) |

Regras de negócio:
- RN-1: nome e documento do visitante são obrigatórios em walk-in; sem eles, a API retorna 400 `document_required`. Fonte: debate-cso R4 (documento + nome). Tipo de documento aceito por `country_code` (CO: [PENDENTE-ASESOR]); texto de autorização do visitante (Ley 1581) também [PENDENTE-ASESOR].
- RN-2: toda autorização tem `valid_to`; após esse instante, check-in é recusado (`visit_expired`) e o estado passa a `expired`. Fonte: produto (capacidade "visitante temporal auto-expira" P1). Duração padrão não definida (Q-8).
- RN-3: apertura remota exige motivo textual; sem motivo, 400 `reason_required`. Fonte: [M12-iot-mqtt.md](M12-iot-mqtt.md) (critério de aceite) e produto ("con motivo").
- RN-4: a bitácora é append-only. Correção é evento compensatório, nunca UPDATE ou DELETE. Fonte: produto ("bitácora inmutable").
- RN-5: biometria desligada por padrão; nenhum template biométrico é armazenado no PostgreSQL do GestiaPH. Fonte: produto ("Biometría: off por defecto (G-DPA-BIO)"); debate-cso R4 (templates on-device).
- RN-6: um mesmo `client_event_id` enviado duas vezes gera um único registro e devolve o original. Fonte: debate-coo R5 (idempotência offline).
- RN-7: visitante não pode ser bloqueado por mora de unidade até existir ADR de Legal. Fonte: debate-coo R1 (decisão 4). [PENDENTE-ASESOR].
- RN-8: aviso de chegada ao residente sai por evento `VisitorArrived` via outbox, nunca por publicação direta de canal. Fonte: [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (L19).
- RN-9: retenção de documento, foto e metadados de visitante. [PENDENTE-ASESOR] (D-7).
- RN-10: franja horária de aviso ao residente fora do horário comercial. [PENDENTE-ASESOR] (G-LEGAL-COMMS-HORARIO).
- RN-11: menores de idade e placas de veículo em visita. [PENDENTE-ASESOR].
- RN-12: regras de documento, retenção, aviso e fuso são dado por `country_code`; `CO` é a única implementação hoje. Fonte: [README de módulos](README.md) (seção Jurisdição). Expansão LatAm exceto Brasil (fora do sistema, D-O1) exige ADR própria.

## 5. Modelo de dados

Todas as tabelas abaixo são planejadas. Nenhuma existe em `apps/api/db/migrations/` (existem apenas `0000_better_auth_core.sql` e `0001_tenant_rls.sql`). Chave de tenant: `coproperty_id` em todas. RLS obrigatória conforme ADR-001 (L39).

`visits` (planejada)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2; `CO` hoje; chave de regra de documento, retenção e fuso |
| unit_id | uuid | não | não | unidade anfitriã |
| host_user_id | uuid | sim | não | residente que autorizou; nulo em walk-in |
| visitor_name | text | não | sim | |
| visitor_document_type | text | sim | sim | obrigatório em walk-in (RN-1) |
| visitor_document_number | text | sim | sim | cifrado em repouso (proposta CSO) |
| kind | enum (`pre_registered`, `walk_in`) | não | não | |
| status | enum (`planned`, `checked_in`, `checked_out`, `expired`, `revoked`) | não | não | |
| valid_from | timestamptz | não | não | `America/Bogota` na exibição |
| valid_to | timestamptz | não | não | RN-2 |
| checked_in_at | timestamptz | sim | não | |
| checked_out_at | timestamptz | sim | não | |
| client_event_id | uuid | sim | não | RN-6 |
| created_at | timestamptz | não | não | |

Índices: `(coproperty_id, status, valid_to)`; unicidade `(coproperty_id, client_event_id)` quando não nulo.

`visit_events` (planejada, append-only)

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1 alpha-2; `CO` hoje |
| visit_id | uuid | não | não | FK `visits.id` |
| type | enum (`created`, `checked_in`, `checked_out`, `revoked`, `expired`, `escalated`, `remote_unlock`) | não | não | |
| actor_user_id | uuid | sim | não | |
| reason | text | sim | não | obrigatório em `revoked` e `remote_unlock` (RN-3) |
| client_event_id | uuid | sim | não | unicidade com `coproperty_id` |
| occurred_at | timestamptz | não | não | |
| recorded_at | timestamptz | não | não | |

Permissão planejada: `INSERT` e `SELECT`; sem `UPDATE` e sem `DELETE` para a role da aplicação (RN-4).

`access_devices`, `access_events`, `access_sync_jobs` (E2, planejadas, detalhe em [M12-iot-mqtt.md](M12-iot-mqtt.md) e [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)): `access_events` com unicidade `(device_id, vendor_event_id)`; `access_sync_jobs` com estados `pending`, `in_progress`, `succeeded`, `failed`, `dead_letter`. Todas carregam `coproperty_id` e `country_code`.

Tabla existente: `visitor_log` (`apps/api/src/db/schema.ts:677`) con `id`, `coproperty_id`, `visitor_name`, `checked_in_at` y RLS; tipo `VisitorLog` en `apps/api/src/modules/operations/store.ts:85`. No tiene documento, ventana de validez ni estado; no sirve de modelo para la tabla final.

## 6. API e contratos

Existente (fixture):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/porteria/visitors` | `porteria`, `admin_ph` | nenhuma | `200 {items}` | `403 forbiddenRole` (`handlers.ts:375-377`) |

Evidência: rota em `apps/api/src/app.ts:147-148`; descoberta em `app.ts:87`; handler em `apps/api/src/modules/operations/handlers.ts:369-380`.

Planejado (E1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/porteria/visits` | residente (própria unidade), `porteria`, `admin_ph` | `unit_id`, `visitor_name`, `document_type?`, `document_number?`, `valid_from`, `valid_to`, `client_event_id` | `201` visita | `400 document_required` (RN-1); `400 validation`; `403 forbiddenRole`; `200` com registro original se `client_event_id` repetido (RN-6) |
| POST | `/v1/porteria/visits/:id/check-in` | `porteria`, `admin_ph` | `client_event_id` | `200` visita | `409 visit_not_active`; `409 visit_expired` (RN-2) |
| POST | `/v1/porteria/visits/:id/check-out` | `porteria`, `admin_ph` | `client_event_id` | `200` visita | `409 visit_not_active` |
| POST | `/v1/porteria/visits/:id/revoke` | `admin_ph` | `reason`, `client_event_id` | `200` visita | `400 reason_required` (RN-3); `403 forbiddenRole` |
| POST | `/v1/porteria/visits/:id/escalate` | `porteria` | `reason`, `client_event_id` | `202` | `400 reason_required`; envia à cola de M21 (US-7) |
| GET | `/v1/porteria/visits/:id/timeline` | residente (própria unidade), `porteria`, `admin_ph` | nenhuma | `200` eventos de `visit_events` | `404` fora do tenant |

Planejado (E2, gated por G-HW-OEM e D5):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/access/doors/:id/unlock` | `supervisor_seguridad` (PR 1; `porteria` e `admin_ph` pendentes de decisão, ver M12 Q-3) | `reason`; header `Idempotency-Key` (obrigatório) | `201` `{ command_id, status: "queued" }`; repetição com a mesma chave: `200` com o mesmo corpo | `400 idempotencyKeyRequired`; `400 reasonRequired` (RN-3); `403 forbiddenRole`; `404 doorNotFound` (id que não é UUID); `409 idempotencyKeyReused` (mesma chave, outra porta ou outro motivo). `503 device_unreachable` fica para a PR do broker |
| POST | `/v1/webhooks/access/:vendor` | fornecedor (assinatura) | evento do OEM | `202` | `401` assinatura inválida; `200` se duplicado (dedupe) |

Nota: a apertura remota usa `Idempotency-Key` (D-14, aceita: toda escrita de acesso). O comando fica registrado no event store como `access.door_command.requested.v1` (stream `access.door_command:{key}`); nenhuma publicação MQTT nesta PR. `client_event_id` continua valendo para visitas (M3-2) e eventos de hardware.

## 7. Eventos

| Evento / tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `VisitorArrived` | M3 | M6 (aviso), M4 (timeline), M14 (painel) | `visit_id`, `coproperty_id`, `unit_id`, `occurred_at` (sem nome ou documento) | outbox ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) L19) |
| `VisitorCheckedIn`, `VisitorCheckedOut`, `VisitorRevoked`, `VisitExpired` | M3 | M4, M14 | `visit_id`, `coproperty_id`, `occurred_at` | outbox |
| `VisitorEscalated` | M3 | M21 (cola de seguridad) | `visit_id`, `coproperty_id`, `reason` | outbox |
| `gestiaph/{coproperty_id}/access/event/{device_id}` | edge (lector) | M12 | `vendor_event_id`, `door_id`, `occurred_at` | MQTT, ACL por tenant (E2) |
| `gestiaph/{coproperty_id}/access/command/{door_id}` | API (via worker) | edge | comando e `command_id` | MQTT, publicado fora do request path (debate-dp) |
| `gestiaph/{coproperty_id}/access/health/{device_id}` | edge | M12 | estado do dispositivo | MQTT |
| `iot.broker.down` | monitor | M34 (audit), operação | `coproperty_id`, `occurred_at` | runbook P2 ([runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md)) |

Tópicos MQTT: o padrão `gestiaph/{coproperty_id}/access/...` vem de [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md). Debate-cto R4 propõe `gestiaph/{coproperty_id}/porteria/{gate_id}/cmd|evt`. Conflito não resolvido (D-3).

## 8. Requisitos não funcionais

- Tenant: `coproperty_id` em toda linha; RLS (ADR-001 L39); prefixo de tenant em tópicos MQTT (ADR-004); teste de fuga cruzada em CI como bloqueio de merge (G-TENANT).
- Auditoria: `visit_events` append-only (RN-4); toda apertura remota e export gera evento de auditoria (`iot.broker.down` e M34 para falhas).
- Retenção: [PENDENTE-ASESOR] para documento, foto e metadados (D-7). Nenhum prazo é assumido.
- Fuso: `America/Bogota` é valor de configuração da jurisdição `CO`, lido por `country_code`; armazenamento em `timestamptz`.
- Locale: textos ao usuário em es-CO (`apps/web/src/locales/es-CO.ts:90-92`); locale também por `country_code`.
- Latência evento → UI: meta de 3 s p95 (debate-sd) ou 5 s (produto e M12). Conflito D-2. Nenhuma das duas é medida; só é medida com acta do lab H1 (C-2).
- Jurisdição (`country_code = CO`, implementação atual):
  - Específico da Colômbia: Ley 1581 (autorização, finalidade, retenção e borrado do visitante; [PENDENTE-ASESOR]); tipos de documento aceitos (RN-1); horário de aviso (RN-10, G-LEGAL-COMMS-HORARIO); `America/Bogota`; es-CO.
  - Reaproveitável em outro país: modelo de visitas e bitácora append-only, RLS por tenant, outbox e contratos de evento, ACL MQTT por tenant, matriz de permissões e estados da visita.
  - Por país, como dado de regra (nunca constante no código): fuso, locale, tipos de documento, prazo de retenção, texto de autorização e franja de aviso. Esta spec não propõe código com constante de país.
  - Residência de dados e transferência internacional: `[PENDENTE-ASESOR]` por país (Q-14).
- Disponibilidade: SaaS 99,5 % mensal (debate-sd). Portería precisa de modo degradado: libreta física se o app não sincroniza (runbook P1).
- SLA de bloqueio de portería: 4 h (debate-ccs, tabela de SLA) contra escalado de 30 min no runbook. Conflito D-8 — resolvido em D-8 (`aceita`, #411): disparador único > 30 min sem sync (matriz canónica §4); a cifra de 4 h fica descartada.
- MQTT: sem conexão anônima em produção; TLS; credencial por edge agent; ACL deny-by-default (D5, ADR-004). Estado atual: `infra/mqtt/mosquitto.conf:1-2` escuta na 1883 com `allow_anonymous true`.
- RPO 24 h e RTO 4 h (debate-sd, valores de proposta).

## 9. Estado real no repo (evidência)

| Item | Estado | Evidência |
| --- | --- | --- |
| Listagem de visitantes (`GET /v1/porteria/visitors`) | `fixture` | `apps/api/src/app.ts:87,147-148`; `apps/api/src/modules/operations/handlers.ts:369-380` |
| Listado de visitantes persistido | `parcial` | `apps/api/src/db/schema.ts:677` (`visitor_log`), `apps/api/src/modules/operations/store.ts:368` (`listVisitors`); semilla `vis-001` en `:381` |
| Store de dev E0 in-memory | `fixture` | `apps/api/src/tenant/dev-store.ts:3`; usuário de dev com papel `porteria` em `:34-37` |
| Papel `porteria` | `real` | `apps/api/src/auth/roles.ts:16` |
| Tela de visitantes | `parcial` | `apps/web/src/features/porteria/pages/PorteriaPage.tsx:45-52`; `apps/web/src/api/operations.ts:61-62` |
| Teste de listagem por `porteria` | `parcial` | `apps/api/src/modules/p0-p1-routes.test.ts:58-68` |
| Incidente de segurança por `porteria` (não é visitante) | `parcial` | `apps/api/src/modules/e2-operations-slice.test.ts:98` |
| Registro de visita, check-in/out, revogação | `spec-only` | sem rota em `apps/api/src/app.ts` |
| Tabelas `visits`, `visit_events` | `spec-only` | migrações: somente `0000_better_auth_core.sql` e `0001_tenant_rls.sql` |
| MQTT de produção, ACL, TLS | `spec-only` | `infra/mqtt/mosquitto.conf:1-2` (1883 anônimo); `compose.yaml:61` (`MQTT_BROKER`) não lido por `apps/api/src/env.ts` |
| Mensagens MQTT de acesso | `fixture` | `packages/contracts/src/workforce.ts:15` (`source_type: "mqtt"`); sem consumidor MQTT no código |
| `apps/api/src/access/` e `apps/access-agent/` | `spec-only` | não existem no repo |

## 10. Testes

Testes planejados; nenhum foi criado até esta spec.

| ID | Teste | Mapeia | Defeito que captura |
| --- | --- | --- | --- |
| T-1 | walk-in sem documento retorna 400 `document_required` | US-2, RN-1 | visitante sem identificação na bitácora |
| T-2 | portería da copropiedad A não lista nem vê timeline de B | RN-4, ADR-001 | fuga cross-tenant |
| T-3 | check-in após `valid_to` retorna 409 `visit_expired` | US-3, RN-2 | entrada com autorização vencida |
| T-4 | visita revogada recusa check-in e gera `revoked` em `visit_events` | US-5, RN-4 | revogação sem rastro |
| T-5 | `UPDATE` e `DELETE` em `visit_events` são negados à role da aplicação | RN-4 | bitácora alterável |
| T-6 | dois envios com o mesmo `client_event_id` geram um único registro | US-10, RN-6 | visitante duplicado após sync offline |
| T-7 | apertura remota sem motivo retorna 400 `reason_required` | US-8, RN-3 | apertura sem justificativa |
| T-8 | broker recusa conexão anônima e tópico de outro tenant | D5, ADR-004 | conexão indevida ou fuga por MQTT |
| T-9 | evento duplicado `(device_id, vendor_event_id)` é ignorado | M12 | evento de acesso duplicado |
| T-10 | biometria desligada: endpoint de template retorna erro e nada é gravado | RN-5 | template biométrico em PostgreSQL |
| T-11 | publicação MQTT fora do request path: API responde com broker indisponível | debate-dp | falha do broker bloqueia a portería |
| T-12 | `vigilancia` não cria nem revoga visita | seção 3 | permissão excessiva no botão "autorizar" (C-5) |

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem: [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md), [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md), [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md), [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md), [debate-integracoes.md](../../archive/2026-12/programa/debates/debate-integracoes.md), [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md), [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cpo.md](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md), [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md), [debate-ccs.md](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-sa.md](../../archive/2026-12/programa/debates/debate-sa.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-17 neste debate. | Todas as D-n pendentes |
| CTO | MQTT só com TLS, ACL por tenant e credencial por agente; publicação via outbox e worker; RLS em todas as tabelas (ADR-001). Nuvem com fila offline no PWA (debate-cto R4). | Tópico (D-3); sem conexão anônima em produção (D5) |
| SD | Contextos `porteria` e `integrations`; MQTT só para `access` e `iot`; outbox por contexto. Latência evento → UI (3 s) é hipótese sem lab. | Conflito de latência (D-2); RPO 24 h / RTO 4 h |
| SA | Núcleo "Capa A" inclui portería. MQTT compartilhado com isolamento lógico por `coproperty_id`. Escrita única por contexto. | Sem escrita direta de outro contexto na tabela de visitas |
| DP | Publicação MQTT síncrona no request path é lista vermelha. Testes de MQTT são instáveis (flaky). | T-11; teste de broker em isolamento |
| CPO | "Portería primero" no demo P0. Fluxo residente → portería em menos de 60 s (UX-D2). Troca de papel portería/staff por PIN (UX-D6). Se NPS de portería ficar abaixo de 40, abrir app nativa (debate-cpo). | Botão "autorizar" sem RBAC estrito (C-5); estrutura de app (D-5) |
| CFO | Sem impacto direto de receita. Custo de edge e fornecedor de portería entra no critério de custo total (debate-integracoes). | Custo de operação do edge (D-17) |
| COO | Bitácora de portería ligada ao runbook OPS-WF02. Visitante ≤ 3 min (SLA proposto). Offline duplica visitantes: `client_event_id` obrigatório. Sem bloqueio por mora sem ADR Legal. Runbook G-OPS-01/02 antes de GA. | SLA (D-1); RN-7; PWA offline não fechada |
| CMO | Copy "portería digital"; sem promessa de integração "cuando el conjunto lo necesite" sem lab. Sem "Soportado" para marca de hardware sem acta. | G-HW-OEM antes de qualquer claim de marca (D-11) |
| CHRO | Minuta e turno do guarda ligados a `staff_id` e turno (RH-M3). Marcação offline sem outbox gera registro órfão. | Vínculo turno ↔ visita (Q-11) |
| CCO | Sem impacto direto: M3 não é canal de venda. Publicidade em tela de portería exige G-MEDIA e fica fora de M3. | Nenhuma no M3 |
| CCS | Piloto portería + PQRS em até 30 dias. SLA 4 h de bloqueio de portería sem equipe L3 on-call é papel. Métrica `first_visitor_checkin`. | D-8; equipe 24/7 de IoT |
| CSO | Biometria off (G-DPA-BIO). Visitante: documento e nome; foto com TTL configurável (sem número, D-7). Templates on-device. Escalado para M21 (OPS-WF01). Apertura remota com motivo. ACL MQTT é do CTO (ADR-001 e ADR-004). | RN-5; D-7; C-5 |
| Legal | Sem parecer. Texto de autorização do visitante, menores, placas, CCTV e RNBD dependem de asesor. Ley 1581: finalidade, retenção e borrado programado. | RN-9 a RN-11; Q-4 a Q-7 |
| Crítico | Portería + visitantes + Ley 1581 acoplados a PQRS multiplicam os gates de E1. MQTT aberto em 1883 bloqueia qualquer edge real. | C-1 a C-5 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tempo de registro de visitante: ≤ 3 min (COO, por sede) contra < 2 min walk-in (produto). | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) L46 vs [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) L135 | `pendente CEO` + operação (COO) |
| D-2 | Latência evento → UI: 3 s p95 (SD) contra 5 s (produto e M12). Sem lab, nenhum número é medido. | [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) L40 vs produto L133/L137 | `pendente CEO` + CTO |
| D-3 | Tópico MQTT de portería: `porteria/{gate_id}/cmd|evt` (debate-cto R4) contra `access/...` (integração). | [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) R4 vs [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | `pendente CEO` + CTO |
| D-4 | IDs M25/M26: plano de integrações (M25 edge, M26 MQTT), catálogo principal (M25 Convivencia, M26 Seguros), INT-EDGE/INT-MQTT em `integracion-hardware-acceso.md`. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md); M12 registra o conflito | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): IDs de integração ficam em INT-EDGE/INT-MQTT; M25 e M26 mantêm os IDs do catálogo principal: convenção já fixada na ata G0-1 do catálogo |
| D-5 | Forma do app da portería: "App Campo nativa + web demo" (catálogo L29) contra "PWA Campo" (catálogo L34) e contra o limite de seis apps nativos (debate-cpo). | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) L29, L34 | `pendente CEO` + CPO |
| D-6 | Biometria de visitante: desligada por padrão (produto, G-DPA-BIO) contra "modo solo registro manual (MVP)" em debate-legal R2 sem decisão. | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) R2; [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L71 | `pendente CEO` + asesor |
| D-7 | Retenção de documento, foto e metadados de visitante. Sem número em fonte. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) R4 (TTL configurável) | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: sem prazo legal; parâmetro por copropiedad, padrão 90 dias ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m3-d-7-e-m4-d-7-retenção-de-visitante-e-de-paquetes)) |
| D-8 | SLA de bloqueio de portería: 4 h (debate-ccs) contra escalado em 30 min (runbook P1). Sem cifra aprovada pela operação. | [debate-ccs.md](../../archive/2026-12/programa/debates/debate-ccs.md) L330; [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) | `aceita` (2026-12-14, #411): cifra única en la [matriz canónica](../../ops/matriz-sla-canonica.md) §4 — escalar a L2 si > 30 min sin sync; la cifra de 4 h queda descartada (decisión CEO 2026-12-10) |
| D-9 | Estado de G-DPA-BIO divergente entre seções do Crítico (`abierto` em L71/L92/L123; `en progreso` em L133). | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): G-DPA-BIO como `abierto` até registro datado: regra mais restritiva do D-O3; sem dossiê datado de fechamento |
| D-10 | ADR-004 com data 2026-12-09, posterior à data de revisão 2026-12-08. | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): data da revisão do ADR-004 corrigida para a data real de 2026-12-10: corrige a incoerência de datas sem alterar conteúdo |
| D-11 | Matriz OEM marca ZKTeco e Hikvision como "Certificado" enquanto o lab H1 não está montado. | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md); [acta-lab-h1-hardware.md](../../archive/2026-12/programa/acta-lab-h1-hardware.md) L7 | `pendente CEO` + Integrações |
| D-12 | Bloqueio de visitante por mora: proibido até ADR de Legal. | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) R1 (decisão 4) | `pendente asesor` |
| D-13 | Lista negra de visitantes (P1 no produto; U39 no catálogo) sem texto jurídico. | [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md); [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) L234–240 | `pendente asesor` |
| D-14 | Chave de idempotência de escrita de acesso: `client_event_id` (COO) contra `Idempotency-Key` (regra do README, restrita a financeiro). | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) R5; [README](README.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): Idempotency-Key em toda escrita de acesso, e client_event_id nos eventos de hardware: uma convenção só; evita visita ou ingresso duplicado |
| D-15 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-16 | Placas de veículo em visita (P3 no produto; RN-11 sem texto jurídico). Fora deste escopo até decisão. | RN-11 (`[PENDENTE-ASESOR]`); rótulo P3 desta spec, sem fonte de produto localizada [INFERÊNCIA] | `pendente CEO` + asesor |
| D-17 | OEM Dahua, HID e Suprema: rótulo "fase 2" em M3 e M12, sem decisão de inclusão em GA E2. | [M12-iot-mqtt.md](M12-iot-mqtt.md); [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | `pendente CEO` + Integrações |

Objeções do Crítico (C-n):
- C-1: MQTT em `infra/mqtt/mosquitto.conf:1-2` aceita conexão anônima na 1883 sem TLS. Sem ACL, um conjunto lê tópicos de outro. Bloqueia E2 e D5 (critico R5-H2 → G-HW-OEM).
- C-2: SLA de latência (3 s ou 5 s) sem lab físico é hipótese. Nenhuma copy de desempenho antes da acta.
- C-3: visitante + PQRS + avisos multiplicam gates de E1. Não entrar em GA E1 sem G-TENANT, G-OPS e G-LEGAL-PQRS (critico E1 GO condicionado).
- C-4: export de visitantes antes de GA E1 sem RN-9 aprovada é exposição de PII.
- C-5: botão "autorizar visitante" sem RBAC estrito permite autorização indevida (debate-cpo).

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿El SLA de registro de visitante es ≤ 3 min por sede (COO) o < 2 min walk-in (producto)? (D-1) | CEO + COO |
| Q-2 | ¿La métrica de latencia evento → UI es 3 s p95 o 5 s? ¿Quién mide en el lab H1? (D-2) | CEO + CTO |
| Q-3 | ¿El tópico de portería es `access/{device_id}` o `porteria/{gate_id}`? (D-3) | CTO |
| Q-4 | ¿Cuál es el plazo de retención de documento, foto y metadatos de visitante? (D-7) | asesor legal |
| Q-5 | ¿Se habilita biometría de visitante, o queda solo registro manual? (D-6) | CEO + asesor legal |
| Q-6 | ¿Qué franja horaria de aviso al residente por visitante aplica? (RN-10, G-LEGAL-COMMS-HORARIO) | asesor legal |
| Q-7 | ¿Qué texto de autorización se muestra al visitante y qué tratamiento tienen menores y placas? (RN-9 a RN-11) | asesor legal |
| Q-8 | ¿Cuál es la duración por defecto de una autorización de visita? | CEO + CPO |
| Q-9 | ¿Un visitante puede bloquearse por mora de la unidad? (D-12) | asesor legal |
| Q-10 | ¿Qué SLA de portería se compromete en contrato? El disparador interno ya está decidido en D-8 (> 30 min sin sync, #411); la promesa pública/contractual numérica sigue pendiente del acta G-OPS y del KPI medido (matriz canónica §5) | CEO + COO (G-OPS) |
| Q-11 | ¿El guarda de vigilancia puede hacer check-in, o solo leer el turno? | CEO + COO |
| Q-12 | ¿Qué OEM certificado se comunica al cliente antes de la acta del lab? (D-11) | CEO + Integraciones |
| Q-13 | ¿Qué clave de idempotencia usa la escritura de acceso? (D-14) | CEO + CTO |
| Q-14 | ¿Qué residencia de datos y transferencia internacional aplican a visitantes en cada país de expansión (LatAm, sin Brasil, fuera del sistema D-O1)? | asesor legal (por país, antes de cada expansão) |

## 13. Riscos e dependências (máx 5)

1. Fuga cross-tenant em portería ou MQTT (G-TENANT; ACL inexistente hoje em `infra/mqtt/mosquitto.conf`).
2. Broker aberto na 1883 sem TLS permite abertura de porta por terceiro em E2 (C-1).
3. PII de visitante sem retenção aprovada expõe o conjunto à Ley 1581 (RN-9; asesor).
4. Sync offline duplica visitantes e deixa marcações órfãs (COO R5; CHRO RH-M3).
5. Hardware não validado: os números de latência e a certificação OEM dependem do lab H1 (G-HW-OEM).

## 14. Fora de escopo

Itens que não entram no sistema nesta spec (ver Escopo, "Não entra", para itens de outros módulos).

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (D-15).
- Biometria de visitante: desligada por padrão (RN-5); nenhum template biométrico no PostgreSQL. Dono: CEO + asesor. Estado: `pendente CEO` (D-6).
- Placas de veículo em visita: P3 no produto; sem regra jurídica (RN-11). Dono: CEO + asesor. Estado: `pendente CEO` (D-16).
- OEM Dahua, HID e Suprema: fora do escopo de GA E2 até decisão. Dono: CEO + Integrações. Estado: `pendente CEO` (D-17).
- Apps nativas além da decisão de app de portería: dono CEO + CPO. Estado: `pendente CEO` (D-5).

## 15. Backlog (IDs `<ID>-<n>`)

- M3-1: tabelas `visits` e `visit_events` com RLS por `coproperty_id` e permissão append-only. Épica E1. Depende de G-TENANT.
- M3-2: API de visita (criar, check-in, check-out, revogar, escalar) com `client_event_id`. Épica E1. Depende de G-TENANT, D-14.
- M3-3: PWA Campo shell de portería com fila offline idempotente. Épica E1. Depende de G-OPS, D-5.
- M3-4: evento `VisitorArrived` via outbox até M6 (aviso). Épica E1. Depende de ADR-020, G-LEGAL-COMMS-HORARIO.
- M3-5: timeline compartilhado de visitas e paquetes com M4. Épica E1. Depende de M4.
- M3-6: exportação de bitácora com trilha de auditoria. Épica E1. Depende de G-TENANT, RN-9.
- M3-7: apertura remota com motivo e visitante por QR ou credencial OEM. Épica E2. Depende de G-HW-OEM, D5, D-11.
- M3-8: lista negra de visitantes. Épica E2. Depende de D-13 (asesor).

## 16. Cédula digital: QR

Pesquisa feita em 2026-12-10 (`WebSearch` e `WebFetch`). Confiança: **alta** de que as fontes públicas acessíveis não definem o payload do QR; **média-baixa** de que não exista especificação técnica pública. Não confirmado com a Registraduría.

- Circular Única de Registro e Identificación, versão 1 de 2023 (Cancillería, normograma, texto `circular_registraduria_0001_2023.htm`): trata o QR como código de verificação de **recibos** do EIS (seção 15.5.2 e 15.5.3) e como item cujo prazo de validade mudou (seção 18.4). Remete a "manuales técnicos" RAMN04 e RAMN05, que não fazem parte do texto. Não descreve conteúdo, codificação, assinatura nem método de verificação do QR da cédula digital.
- Folleto de activación de la cédula digital (Registraduría, 2023-06-08): a busca o retornou, mas o `WebFetch` foi redirecionado à página inicial da Registraduría e o conteúdo não foi lido.
- Folleto de la cédula digital (Registraduría, 2021-05-21): o `WebFetch` retornou erro do site; conteúdo não lido.
- Busca por especificação técnica, validação ou app verificador: só retornou notícias e guias de trâmite. Nenhuma fonte pública descreve o payload.

Conclusão: o formato do QR da cédula digital **não está documentado publicamente** nas fontes consultadas. Não se deve assumir que seja um URL, um JSON nem uma credencial assinada. Tratamento no código:

- `packages/contracts/src/id-document/index.ts` e o hook de captura rejeitam o QR como `unsupported_format` sem interpretar o conteúdo. Não há leitura de dados pessoais offline a partir do QR.
- O caminho principal para a cédula digital é a MRZ TD1 (3 linhas de 30 caracteres, ICAO 9303), com validação de dígitos de verificação.
- Se a Registraduría publicar o formato, ou se o lab de hardware (G-HW-OEM) confirmar uma cédula real, reabrir esta seção. Até lá, nenhum requisito de produto pode depender de ler o QR offline.

Fontes consultadas:
- [Circular Única de Registro e Identificación 1 de 2023 (Cancillería)](https://cancilleria.gov.co/normograma/compilacion/docs/circular_registraduria_0001_2023.htm)
- [Folleto activación cédula digital (Registraduría)](https://wapp.registraduria.gov.co/identificacion/cedula-digital/files/pdf/20230608_folleto_activacion_cedula_digital.pdf) (não lido: redirecionamento)
- [Folleto cédula digital 2021 (Registraduría)](https://www.registraduria.gov.co:443/IMG/pdf/20210521_folleto-cedula-digital.pdf) (não lido: erro do site)

### Lectura MRZ sin conexión

- Motor: tesseract.js 7.0.0 (Apache-2.0), com idioma `eng` `4.0.0_best_int` de `@tesseract.js-data/eng` 1.0.0. Escolhido em vez de um leitor WASM de MRZ por ser mantido e de licença permissiva. Nenhum leitor WASM MRZ mantido com licença MIT/Apache/BSD foi verificado na pesquisa.
- Ativos servidos do próprio origin, copiados no build por `apps/web/vite.config.ts`: `ocr/worker.min.js` (111 KB), `ocr/core/tesseract-core-simd-lstm.wasm.js` (3,9 MB) e `ocr/lang/eng.traineddata.gz` (2,9 MB). Total aproximado de 7 MB, carregados só após o clique "Leer cédula digital".
- CSP: `script-src 'self' 'wasm-unsafe-eval'` em `apps/web/nginx.conf`. Sem `unsafe-eval`.
- Não verificado: leitura com câmera real, documentos reais e taxa de acerto na MRZ impressa do policarbonato.

## 17. Privacidade (revisão CISO)

Status: **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]**. Revisão completa: [revisao-privacidade-m3-porteria.md](../../seguranca/revisao-privacidade-m3-porteria.md) (branch `claude/project-thread-bzh8qw`, PR #199, ainda não mergeado).

Regras aplicadas no código (P1):

1. **Payload bruto não sai do dispositivo.** O cliente lê o PDF417, a MRZ ou o QR e envia só os campos mínimos. `POST /v1/porteria/visits` recusa com 400 `invalid_field` qualquer chave fora da lista (`document_type`, `document_number`, `visitor_name`, `client_event_id`, `kind`, `reason`), sem ecoar valores. Testes canário em `visitor-privacy-canary.test.ts` e `privacy-canary.test.ts`.
2. **Parser do servidor só para fixtures e digitação manual.** A rota nunca chama o parser de leitura. O servidor só valida o formato do número digitado à mão (`normalizeManualDocumentNumber`).
3. **Sem RH nem minúcias por construção.** O tipo de retorno do parser não tem campo para tipo sanguíneo nem biometria; esses bytes são pulados.
4. **Data de nascimento fora por padrão.** `includeBirthDate` é opt-in (default `false`) e não é persistida nem devolvida por padrão. Se a política de menores exigir, `is_minor` é calculado no dispositivo e enviado só como booleano (RN-11 aberta).

Pendências: revisão jurídica (Ley 1581, artigos a confirmar), retenção proposta de 90 dias após check-out (configurável de 30 a 180 por `jurisdiction_rule`), cifragem em repouso do número do documento (AES-256-GCM e blind index), e fila offline (US-10) ainda não implementada. A fila deve guardar só o shape `WalkInVisitorInput` de `@gestiaph/contracts/id-document`.
