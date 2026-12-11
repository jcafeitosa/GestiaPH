# M3 Portería: especificação técnica

Status de evidência: `parcial`. Listagem de visitantes persistida em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `visitor_log` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Status de preparação: `bloqueado` (gates G-TENANT, G-OPS, G-DPA-BIO e G-HW-OEM; as decisões D-n do CEO de 2026-12-10 e 2026-12-11 foram aplicadas nesta revisão e já não bloqueiam a redação, ver seção 11; permanecem provisórias as que dependem de asesor, Integrações ou fornecedor).
Épica: E1 (portería e visitantes, GO condicionado) e E2 (integração de hardware de acceso via M12, NO-GO para escritura até G-HW-OEM).
Catálogo: M3 aparece duas vezes em `docs/programa/catalogo-modulos.md` com nomes de app diferentes; resolvido por D-5: App Campo nativa (Swift/Kotlin) é a superfície Capa B; PWA Campo só como demo Capa A e fallback.
Jurisdição: `CO` (implementação atual). Expansão prevista: toda a América Latina exceto Brasil (fora do sistema, D-O1) (D-15). Regras de país são dado por `country_code`, não constante de código.

## 1. Escopo

Entra (escopo completo; E1 e E2 são épicas de entrega, não recorte):
- E1: autorização de visita pelo residente para a própria unidade, com janela `valid_from`/`valid_to`.
- E1: registro de visitante walk-in pela portería (nome e documento obrigatórios).
- E1: check-in, check-out, revogação pelo admin e expiração automática da autorização.
- E1: lista do turno e bitácora inmutable de ingresso/saída.
- E1: timeline compartilhado com paquetes de M4 e aviso ao residente via M6, por evento de domínio.
- E1: shell de portería na App Campo nativa (Swift/Kotlin, Capa B), com PWA Campo apenas como demo Capa A e fallback (D-5), e fila offline idempotente (`client_event_id`, D-14).
- E2: ingestão de eventos de lector e cerradura via M12 (`access/event`, `access/health`); gated por G-HW-OEM e D5. Adaptadores: um `VendorAdapter` por fabricante (ADR-004, D-11); ZKTeco e Hikvision são "candidatos" até acta H1 assinada (provisório, confirmar com Integrações e CSO).
- E2: visitante com QR ou credencial OEM, com TTL e revogação; gated por G-HW-OEM e D5.
- E2: apertura remota com motivo obrigatório; gated por G-HW-OEM e D5.

Não entra (módulo dono; não é recorte deste módulo):
- CCTV e escalado de seguridad: M21 (M3 só envia `VisitorEscalated`).
- Paquetes: M4.
- Cobros: M8. Portería não bloqueia visitante por mora e não existe vínculo M8→M3 (D-12, RN-7).
- WhatsApp de pré-registro sem opt-in: M6 e ADR-020.
- Biometria de colaborador: G-DPA-BIO-STAFF (fora de M3).
- Biometria de visitante, placas de veículo, lista negra, OEM Dahua/HID/Suprema: ver seção 14 (D-6, D-16, D-13, D-17).

Público: porteria (operador de turno), admin PH, residente, vigilancia (lectura de turno), supervisor de seguridad.

## 2. Bloqueios

| Gate / ADR | Estado | Efeito em M3 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` | RLS real existe en `visitor_log` (`schema.ts:677`, migration `0013_operations_tenant_tables.sql`, prueba de aislamiento en `operations/tenant-isolation.test.ts`); faltan las tablas de visita, bitácora y documento planeadas. Bloquea GA E1 | [critico-consolidado.md](../../programa/critico-consolidado.md) (L25, L80, L109) |
| G-OPS | `en progreso` | Runbook de portería e acta Ops; escalado a SAC L2 após 30 min sem resposta (D-8) já está decidido e deixa de ser lacuna de G-OPS; bloqueia GA E1 até a acta | [critico-consolidado.md](../../programa/critico-consolidado.md) (L33, L88, L168); [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) |
| G-DPA-BIO | `abierto` (D-9: sem dossiê datado, vale o estado mais restritivo; a linha L133 do Crítico deve ser corrigida) | Biometria off por padrão (D-6); avisos de portería e base legal pendentes do asesor; retenção com padrão provisório (D-7) | [critico-consolidado.md](../../programa/critico-consolidado.md) (L71, L92, L123, L133); [debate-legal.md](../../programa/debates/debate-legal.md) R2 |
| G-HW-OEM | `en progreso` | Escritura de visitante QR e apertura remota só após lab físico (GA E2/E6) | [critico-consolidado.md](../../programa/critico-consolidado.md) (L34); [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) (L7: laboratório não montado) |
| D5 MQTT sem anônimo + ACL | `aprobado` (gatilho: primeiro edge real ou piloto M12) | Broker de produção não pode aceitar conexão anônima nem tópico sem ACL | [judge-avaliacao-decisoes.md](../../programa/judge-avaliacao-decisoes.md) (L137–158); [decisoes-pendentes-integracoes.md](../../programa/decisoes-pendentes-integracoes.md) (L14) |
| G-LEGAL-COMMS-HORARIO | `abierto` | Avisos ao residente sobre visitante fora de horário dependem de franja aprovada | [critico-consolidado.md](../../programa/critico-consolidado.md) (L77) |
| ADR-001 | `accepted` | RLS em todas as tabelas de domínio; `coproperty_id` como chave de tenant | [ADR-001-multi-tenant-rls.md](../../architecture/adr/ADR-001-multi-tenant-rls.md) (L39) |
| ADR-004 | `accepted` (aceite em 2026-12-08 pela acta; o campo Data 2026-12-09 do ADR é data de revisão, D-10) | Adaptadores OEM, tópicos MQTT por `coproperty_id`, credencial por agente | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) |

## 3. Atores e permissões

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
- RN-1: nome e documento do visitante são obrigatórios em walk-in; sem eles, a API retorna 400 `document_required`. O registro é manual (documento e nome), sem leitura biométrica (D-6). Fonte: debate-cso R4 (documento + nome). Tipo de documento aceito por `country_code` (CO: [PENDENTE-ASESOR]); texto de autorização do visitante (Ley 1581) e base legal do registro: provisório, confirmar com asesor (D-6).
- RN-2: toda autorização tem `valid_to`; após esse instante, check-in é recusado (`visit_expired`) e o estado passa a `expired`. Fonte: produto (capacidade "visitante temporal auto-expira" P1). Duração padrão não definida (Q-8, aberta).
- RN-3: apertura remota exige motivo textual; sem motivo, 400 `reason_required`. Fonte: [M12-iot-mqtt.md](M12-iot-mqtt.md) (critério de aceite) e produto ("con motivo").
- RN-4: a bitácora é append-only. Correção é evento compensatório, nunca UPDATE ou DELETE. Fonte: produto ("bitácora inmutable").
- RN-5: biometria de visitante desligada por padrão; nenhum template biométrico é armazenado no PostgreSQL do GestiaPH; só registro manual de documento e nome (D-6, decidida). Base legal: provisório, confirmar com asesor. Fonte: produto ("Biometría: off por defecto (G-DPA-BIO)"); debate-cso R4 (templates on-device).
- RN-6: a escrita de acesso usa `client_event_id` (uuid gerado no dispositivo, inclusive offline), gravado como `event_store.event_id` único; o mesmo `client_event_id` enviado duas vezes gera um único registro e devolve o original (D-14). `Idempotency-Key` fica para escrita financeira. Fonte: debate-coo R5; `apps/api/db/migrations/0004_event_store.sql:3,15`.
- RN-7: a portería não bloqueia visitante por mora de unidade; não existe vínculo M8→M3 (D-12, decidida: padrão mais seguro). Validade legal: provisório, confirmar com asesor (G-LEGAL). Fonte: debate-coo R1 (decisão 4).
- RN-8: aviso de chegada ao residente sai por evento `VisitorArrived` via outbox, nunca por publicação direta de canal. Fonte: [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (L19).
- RN-9: retenção de documento, foto e metadados de visitante é configurável por `coproperty_id`, com padrão de 90 dias após a visita; registros vinculados a incidente, reclamação ou processo ficam no expediente até o encerramento mais o prazo de prescrição aplicável (D-7). O padrão de 90 dias é escolha provisória de produto, não exigência legal: provisório, confirmar com asesor (política, exceções e prazos).
- RN-10: franja horária de aviso ao residente fora do horário comercial. [PENDENTE-ASESOR] (G-LEGAL-COMMS-HORARIO).
- RN-11: placas de veículo em visita estão fora do escopo; nenhuma coluna, campo ou rota de placa (D-16, minimização; regra mais restritiva até o asesor). Menores de idade: [PENDENTE-ASESOR] (Q-7, aberta). Validade legal: provisório, confirmar com asesor.
- RN-13: lista negra de visitantes não é implementada; o recurso fica desativado e fora da produção até validação expressa de base legal, finalidade, acesso e prazo de revisão (D-13, provisório, confirmar com asesor).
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
| visitor_name | text | não | sim | registro manual (D-6) |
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

Sem coluna de placa de veículo (D-16) e sem coluna de template biométrico (D-6). Retenção: `retention_days` por `coproperty_id` na configuração da copropiedad (`integer`, padrão 90, D-7; provisório, confirmar com asesor); registro vinculado a incidente, reclamação ou processo é marcado em expediente e não expira até encerramento mais prescrição (D-7).

Índices: `(coproperty_id, status, valid_to)`; unicidade `(coproperty_id, client_event_id)` quando não nulo; o `client_event_id` é também o `event_store.event_id` único (D-14).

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
| POST | `/v1/porteria/visits` | residente (própria unidade), `porteria`, `admin_ph` | `unit_id`, `visitor_name`, `document_type?`, `document_number?`, `valid_from`, `valid_to`, `client_event_id` | `201` visita | `400 document_required` (RN-1); `400 validation` (inclui qualquer campo de placa ou biometria, D-16, D-6); `403 forbiddenRole`; `200` com registro original se `client_event_id` repetido (RN-6) |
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

Nota de divergência (D-14, decidida em 2026-12-10): a escrita de acesso usa `client_event_id` (uuid gerado no dispositivo), gravado como `event_store.event_id` único; `Idempotency-Key` fica para escrita financeira. O código existente da apertura remota (`apps/api/src/access/door-unlock-handlers.ts`) exige `Idempotency-Key`; o contrato acima descreve o estado atual e deve ser alinhado a D-14 (item M3-9). O comando fica registrado no event store como `access.door_command.requested.v1`; nenhuma publicação MQTT nesta PR.

Não há rota de lista negra (D-13), de placa (D-16) nem de template biométrico (D-6).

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

Tópicos MQTT (D-3, decidida): o tópico canónico é `gestiaph/{coproperty_id}/access/{event|command|health}/{id}`; `porteria/{gate_id}` está descartado porque quebra a ACL por prefixo `coproperty_id` (`infra/mqtt/provision-agent.sh:48`; ADR-004). Fonte: [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) (L134-136).

Integrações (D-4): edge e ACL MQTT ficam sob INT-M25 e INT-M26; M25 (Convivencia) e M26 (Seguros) são domínio e o plano de integrações cita INT-*.

## 8. Requisitos não funcionais

- Tenant: `coproperty_id` em toda linha; RLS (ADR-001 L39); prefixo de tenant em tópicos MQTT (ADR-004); teste de fuga cruzada em CI como bloqueio de merge (G-TENANT).
- Auditoria: `visit_events` append-only (RN-4); toda apertura remota e export gera evento de auditoria (`iot.broker.down` e M34 para falhas).
- Retenção: configurável por `coproperty_id`, padrão de 90 dias após a visita, com exceção para registros em incidente, reclamação ou processo (D-7); provisório, confirmar com asesor.
- Fuso: `America/Bogota` é valor de configuração da jurisdição `CO`, lido por `country_code`; armazenamento em `timestamptz`.
- Locale: textos ao usuário em es-CO (`apps/web/src/locales/es-CO.ts:90-92`); locale também por `country_code`.
- Latência evento → UI: 5 s é meta de produto, não SLA nem promessa comercial (D-2). Nenhum p95 é declarado até medição reproduzível no lab H1 (evento→UI, modelo e firmware registrados) e acta assinada; provisório, confirmar com Integrações e CTO (C-2).
- Registro de visitante walk-in: meta de produto de menos de 2 min; 3 min é o limite operacional de alerta por sede (D-1).
- Jurisdição (`country_code = CO`, implementação atual):
  - Específico da Colômbia: Ley 1581 (autorização, finalidade, retenção e borrado do visitante; [PENDENTE-ASESOR]); tipos de documento aceitos (RN-1); horário de aviso (RN-10, G-LEGAL-COMMS-HORARIO); `America/Bogota`; es-CO.
  - Reaproveitável em outro país: modelo de visitas e bitácora append-only, RLS por tenant, outbox e contratos de evento, ACL MQTT por tenant, matriz de permissões e estados da visita.
  - Por país, como dado de regra (nunca constante no código): fuso, locale, tipos de documento, prazo de retenção, texto de autorização e franja de aviso. Esta spec não propõe código com constante de país.
  - Residência de dados e transferência internacional: `[PENDENTE-ASESOR]` por país (Q-14).
- Disponibilidade: SaaS 99,5 % mensal (debate-sd). Portería precisa de modo degradado: libreta física se o app não sincroniza (runbook P1).
- Escalado: sem resposta em 30 min, escala para SAC L2 (D-8, decidida; `docs/ops/runbook-porteria-mqtt.md:22`). A cifra de 4 h do debate-ccs está descartada.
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
| T-13 | visitante de unidade em mora faz check-in normalmente; M3 não consulta M8 | RN-7, D-12 | bloqueio indevido por mora |
| T-14 | payload com campo de placa de veículo é rejeitado e nenhuma coluna de placa existe | RN-11, D-16 | coleta de placa fora do escopo |
| T-15 | job de retenção apaga documento, foto e metadados após `retention_days` (padrão 90) e preserva registro vinculado a incidente, reclamação ou processo | RN-9, D-7 | retenção excessiva ou perda de expediente |
| T-16 | nenhuma rota ou flag habilita lista negra; recurso desativado | RN-13, D-13 | lista negra sem base legal |
| T-17 | `client_event_id` repetido em escrita de acesso devolve o registro original e grava um único `event_store.event_id` | RN-6, D-14 | duplicidade por reenvio offline |
| T-18 | tópico fora do padrão `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}` é negado pela ACL | D-3, ADR-004 | tópico `porteria/{gate_id}` quebrando ACL |
| T-19 | alerta por sede dispara com registro walk-in acima de 3 min; sem resposta em 30 min o caso escala a SAC L2 | D-1, D-8 | escalado tardio ou sem alerta |

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem: [debate-coo.md](../../programa/debates/debate-coo.md), [debate-cso.md](../../programa/debates/debate-cso.md), [debate-legal.md](../../programa/debates/debate-legal.md), [debate-critic.md](../../programa/debates/debate-critic.md), [debate-integracoes.md](../../programa/debates/debate-integracoes.md), [debate-cto.md](../../programa/debates/debate-cto.md), [debate-chro.md](../../programa/debates/debate-chro.md), [debate-cpo.md](../../programa/debates/debate-cpo.md), [debate-sd.md](../../programa/debates/debate-sd.md), [debate-dp.md](../../programa/debates/debate-dp.md), [debate-ccs.md](../../programa/debates/debate-ccs.md), [debate-sa.md](../../programa/debates/debate-sa.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decidiu no debate; as D-n foram decididas depois em `docs/programa/decisoes-ceo-2026-12-10.tsv` e `docs/programa/decisoes-ceo-2026-12-11-pendentes.tsv`. | Provisórias: D-2, D-7, D-11, D-13, D-17 |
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

Decisões (aplicadas em 2026-12-11 a partir de `docs/programa/decisoes-ceo-2026-12-10.tsv` e `decisoes-ceo-2026-12-11-pendentes.tsv`; D-4 e D-15 mantidas):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Meta de produto: walk-in em menos de 2 min (doc de produto vence debate, D-O3(4)); 3 min fica como limite operacional de alerta por sede. | [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md) L135 | `decidida` (CEO, 2026-12-10) |
| D-2 | 5 s é meta de produto, não SLA nem promessa comercial; sem p95 declarado até medição reproduzível no lab H1 (evento→UI, modelo e firmware). Reabrir após acta assinada e resultado medido. | [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) L7, L20-26; [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L18, L49 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e CTO |
| D-3 | Tópico canónico `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}`; `porteria/{gate_id}` descartado porque quebra a ACL por prefixo `coproperty_id`. | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L134-136; `infra/mqtt/provision-agent.sh:48` | `decidida` (CEO, 2026-12-10) |
| D-4 | IDs M25/M26: plano de integrações (M25 edge, M26 MQTT), catálogo principal (M25 Convivencia, M26 Seguros), INT-M25/INT-M26 em `integracion-hardware-acceso.md`. | [catalogo-modulos.md](../../programa/catalogo-modulos.md); M12 registra o conflito | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): IDs de integração ficam em INT-M25/INT-M26; M25 e M26 mantêm os IDs do catálogo principal: convenção já fixada na ata G0-1 do catálogo |
| D-5 | App Campo nativa (Swift/Kotlin) é a superfície Capa B; PWA Campo só como demo Capa A e fallback. Duas apps por plataforma, não seis. | [catalogo-modulos.md](../../programa/catalogo-modulos.md) L10, L83; `docs/product/modulo-apps-moviles-nativas.md` L13-18 | `decidida` (CEO, 2026-12-10) |
| D-6 | Biometria de visitante desligada por padrão; nenhum template no PostgreSQL; só registro manual de documento e nome. Base legal segue com asesor. | `docs/programa/decisoes-do-dono-2026-12-09.md` L35 | `decidida` (CEO, 2026-12-10); base legal: provisório, confirmar com asesor |
| D-7 | Retenção configurável por `coproperty_id`, padrão de 90 dias após a visita; registros vinculados a incidente, reclamação ou processo ficam no expediente até encerramento mais prescrição aplicável. O padrão é escolha de produto, não exigência legal. | [resolução](../../programa/resolucoes-juridicas-retencao-2026-12-10.md#m3-d-7-e-m4-d-7-retenção-de-visitante-e-de-paquetes) L24-29 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com asesor |
| D-8 | Escalar para SAC L2 após 30 min sem resposta; a cifra de 4 h do debate está descartada. | [runbook-porteria-mqtt.md](../../ops/runbook-porteria-mqtt.md) L22 | `decidida` (CEO, 2026-12-10) |
| D-9 | G-DPA-BIO vale como `abierto`: sem dossiê datado, D-O3 §3 manda o estado mais restritivo; corrigir a linha L133 do Crítico. | [critico-consolidado.md](../../programa/critico-consolidado.md) L67; `docs/programa/decisoes-do-dono-2026-12-09.md` L34 | `decidida` (CEO, 2026-12-10) |
| D-10 | A data de aceite do ADR-004 é 2026-12-08 (acta); o campo Data 2026-12-09 do ADR é data de revisão. Sem mudança de conteúdo. | [acta-adr-aceite-documental.md](../../programa/acta-adr-aceite-documental.md) L5, L15; [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) L4 | `decidida` (CEO, 2026-12-10) |
| D-11 | Um `VendorAdapter` por fabricante (ADR-004). Até acta H1 assinada, ZKTeco e Hikvision aparecem como "candidatos", não "certificados" nem "Soportado". Reabrir após sessão física H1, acta assinada e evidência de modelo/firmware. | [ADR-004-access-oem-adapters.md](../../architecture/adr/ADR-004-access-oem-adapters.md) L12-13, L27-28; [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md) L7, L41-48 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e CSO |
| D-12 | Portería não bloqueia visitante por mora; nenhum vínculo M8→M3. Validade legal segue com asesor (G-LEGAL). | README, seção de decisões L49 | `decidida` (CEO, 2026-12-10); validade legal: provisório, confirmar com asesor |
| D-13 | Não implementar lista negra; recurso desativado e fora da produção até validação expressa de base legal, finalidade, acesso e prazo de revisão. | `docs/programa/decisoes-ceo-2026-12-11-pendentes.tsv` (D-13) | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com asesor |
| D-14 | Escrita de acesso usa `client_event_id` (uuid gerado no dispositivo, inclusive offline) gravado como `event_store.event_id` único; `Idempotency-Key` fica para escrita financeira. | `apps/api/db/migrations/0004_event_store.sql:3,15`; README L35 | `decidida` (CEO, 2026-12-10); substitui a aceitação anterior de `Idempotency-Key` para acesso |
| D-15 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-16 | Placas de veículo em visita fora do escopo (minimização; regra mais restritiva até o asesor). Validade legal segue pendente do asesor. | `docs/programa/decisoes-do-dono-2026-12-09.md` L37 | `decidida` (CEO, 2026-12-10); validade legal: provisório, confirmar com asesor |
| D-17 | Dahua, HID e Suprema ficam fora do GA E2 e do material de "Soportado"; entram como novos adaptadores ADR-004 só após certificação de modelo/firmware, acta de laboratório e contrato aplicável. | [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) L25-29; ADR-004 L12, L23 | `decidida-provisoria` (CEO, 2026-12-11); provisório, confirmar com Integrações e fornecedor |

Objeções do Crítico (C-n):
- C-1: MQTT em `infra/mqtt/mosquitto.conf:1-2` aceita conexão anônima na 1883 sem TLS. Sem ACL, um conjunto lê tópicos de outro. Bloqueia E2 e D5 (critico R5-H2 → G-HW-OEM).
- C-2: SLA de latência (3 s ou 5 s) sem lab físico é hipótese. Nenhuma copy de desempenho antes da acta.
- C-3: visitante + PQRS + avisos multiplicam gates de E1. Não entrar em GA E1 sem G-TENANT, G-OPS e G-LEGAL-PQRS (critico E1 GO condicionado).
- C-4: export de visitantes antes de GA E1 sem RN-9 aprovada é exposição de PII.
- C-5: botão "autorizar visitante" sem RBAC estrito permite autorização indevida (debate-cpo).

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | Resolvida por D-1: meta de produto < 2 min walk-in; 3 min é limite operacional de alerta por sede. | CEO + COO |
| Q-2 | Resolvida parcialmente por D-2: 5 s é meta de produto, não SLA. ¿Quién registra evento→UI, modelo y firmware en el lab H1 para declarar p95? | Integraciones + CTO |
| Q-3 | Resolvida por D-3: `gestiaph/{coproperty_id}/access/{event\|command\|health}/{id}`. | CTO |
| Q-4 | Resolvida provisoriamente por D-7 (90 dias, configurável). ¿El asesor legal confirma el plazo por defecto, las excepciones y los plazos de prescripción aplicables? | asesor legal |
| Q-5 | Resolvida por D-6: solo registro manual. ¿Qué base legal confirma el asesor para el registro de documento y nombre? | asesor legal |
| Q-6 | ¿Qué franja horaria de aviso al residente por visitante aplica? (RN-10, G-LEGAL-COMMS-HORARIO) | asesor legal |
| Q-7 | ¿Qué texto de autorización se muestra al visitante y qué tratamiento tienen los menores? (RN-1, RN-11; placas ya fuera de alcance por D-16) | asesor legal |
| Q-8 | ¿Cuál es la duración por defecto de una autorización de visita? | CEO + CPO |
| Q-9 | Resolvida por D-12: no se bloquea por mora. ¿El asesor legal confirma la validez legal de esta regla (G-LEGAL)? | asesor legal |
| Q-10 | Resolvida por D-8: escala a SAC L2 tras 30 min sin respuesta; la cifra de 4 h está descartada. ¿Qué SLA de portería se compromete en contrato, si alguno? | CEO + COO (G-OPS) |
| Q-11 | ¿El guarda de vigilancia puede hacer check-in, o solo leer el turno? | CEO + COO |
| Q-12 | Resolvida por D-11: ZKTeco y Hikvision se comunican como "candidatos" hasta la acta H1 firmada. ¿Cuándo se firma la acta del lab H1? | Integraciones + CSO |
| Q-13 | Resolvida por D-14: `client_event_id` en escritura de acceso; `Idempotency-Key` solo financiera. | CEO + CTO |
| Q-15 | ¿El asesor legal valida una base legal, finalidad, acceso y plazo de revisión para habilitar lista negra? (D-13) | asesor legal |
| Q-14 | ¿Qué residencia de datos y transferencia internacional aplican a visitantes en cada país de expansión (LatAm, sin Brasil, fuera del sistema D-O1)? | asesor legal (por país, antes de cada expansão) |

## 13. Riscos e dependências (máx 5)

1. Fuga cross-tenant em portería ou MQTT (G-TENANT; ACL inexistente hoje em `infra/mqtt/mosquitto.conf`).
2. Broker aberto na 1883 sem TLS permite abertura de porta por terceiro em E2 (C-1).
3. PII de visitante com retenção provisória (90 dias, D-7) sem confirmação do asesor expõe o conjunto à Ley 1581 (RN-9).
4. Sync offline duplica visitantes e deixa marcações órfãs (COO R5; CHRO RH-M3).
5. Hardware não validado: a medição de latência (D-2) e a certificação OEM (D-11, D-17) dependem do lab H1 (G-HW-OEM).

## 14. Fora de escopo

Itens que não entram no sistema nesta spec (ver Escopo, "Não entra", para itens de outros módulos).

- Brasil (`BR`) fora do sistema (D-O1): nenhum módulo, dado, rota ou campo brasileiro entra no sistema. Dono: CEO. Estado: `aceita` (D-15).
- Biometria de visitante: desligada por padrão (RN-5); nenhum template biométrico no PostgreSQL. Dono: CEO + asesor. Estado: `decidida` (D-6); base legal: provisório, confirmar com asesor.
- Placas de veículo em visita: fora do escopo por minimização (RN-11). Dono: CEO + asesor. Estado: `decidida` (D-16); validade legal: provisório, confirmar com asesor.
- Lista negra de visitantes: não implementada; desativada até parecer do asesor (RN-13). Dono: asesor. Estado: `decidida-provisoria` (D-13).
- OEM Dahua, HID e Suprema: fora do GA E2 e do material de "Soportado" até certificação, acta de laboratório e contrato. Dono: Integrações e fornecedor. Estado: `decidida-provisoria` (D-17).
- Mais de duas apps nativas (uma por plataforma) e PWA Campo como superfície de produção: fora do escopo (D-5). Dono: CEO + CPO. Estado: `decidida`.

## 15. Backlog (IDs `<ID>-<n>`)

- M3-1: tabelas `visits` e `visit_events` com RLS por `coproperty_id` e permissão append-only. Épica E1. Depende de G-TENANT.
- M3-2: API de visita (criar, check-in, check-out, revogar, escalar) com `client_event_id`. Épica E1. Depende de G-TENANT; `client_event_id` conforme D-14.
- M3-3: shell de portería na App Campo nativa (Swift/Kotlin) com fila offline idempotente; PWA Campo como demo e fallback (D-5). Épica E1. Depende de G-OPS.
- M3-4: evento `VisitorArrived` via outbox até M6 (aviso). Épica E1. Depende de ADR-020, G-LEGAL-COMMS-HORARIO.
- M3-5: timeline compartilhado de visitas e paquetes com M4. Épica E1. Depende de M4.
- M3-6: exportação de bitácora com trilha de auditoria. Épica E1. Depende de G-TENANT; RN-9 com padrão provisório (D-7), confirmar com asesor.
- M3-7: apertura remota com motivo e visitante por QR ou credencial OEM. Épica E2. Depende de G-HW-OEM, D5; adaptadores por fabricante, ZKTeco e Hikvision como candidatos (D-11).
- M3-8: lista negra de visitantes: não implementar; recurso desativado até parecer do asesor (D-13). Épica E2. Depende de D-13 (asesor).
- M3-9: alinhar a apertura remota a D-14 (`client_event_id` gravado como `event_store.event_id` em vez de `Idempotency-Key`). Épica E2. Depende de D-14.
- M3-10: job de retenção por `coproperty_id` (`retention_days`, padrão 90) com exceção de expediente (D-7). Épica E1. Depende de M3-1; confirmar com asesor.
- M3-11: alerta por sede de walk-in acima de 3 min e escalado a SAC L2 após 30 min (D-1, D-8). Épica E1. Depende de G-OPS.
