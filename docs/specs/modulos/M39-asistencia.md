---
modulo: M39
estado: parcial
completude: 20
dono: SEG
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M39 Asistencia laboral (marcación de ponto): especificação técnica

> **Estado re-auditado (2026-12-12, achado A-04):** `parcial` · 20% · P1 · dono SEG — [índice único de módulos](../../modulos/README.md). Evidência: migration 0106 (`time_entry` + RLS regra C), rotas `POST/GET /v1/attendance/time-entries`, regras puras + testes (`apps/api/src/modules/attendance/`), seed demo (`seed/modules/attendance.ts`). Sem UI de marcação, motor de tempo/recargos, export de novedades nem conectores — capacidades 2–9 seguem planejadas/gated (§2). Onde o status/§9 abaixo divergir desta linha, vale esta re-auditoria.
>
> **Atualização 2026-12-14 (issues #551, #552, #553, ainda em PR):** migration 0126 cria `attendance_policies`, `attendance_posts`, `attendance_shifts`, `attendance_exceptions` e `overtime_pre_approvals` com RLS regra C; rotas `/v1/attendance/policy|posts|shifts|exceptions|overtime-pre-approvals` em `app.ts`; a separação de funções C-16 (aprovador ≠ solicitante e papel distinto) é aplicada ponta a ponta com evento `attendance.overtime_pre_approval.decided.v1`. Continua `parcial` (sem UI, motor de recargos, export nem conectores); a re-auditoria de 2026-12-12 permanece a referência de percentual até o fechamento do PR.

> Revisão DoR 2026-12-11: correções de evidência e gates aplicadas; estado de preparação segue bloqueado até parecer do qa-spec.

Status de evidência: `parcial` (re-auditoria A-04). Tabela+rotas+seed na main (0106); sem motor de tempo laboral nem UI. PR #510 (UI, draft) segue aberto (ver §9).
Status de preparação: `bloqueado` (G-RH-TIME-ENGINE, G-RH-LABORAL, G-RH-PAYROLL-EXPORT, G-DPA-GEO, G-DPA-BIO-STAFF, G-HW-OEM e G-AGENT-OPS abertos; G-TENANT `cumplido` somente na etapa 1/E0.2 por ADR-036 (2026-12-11), não é GO de produção; B' segue como gate de go-live; estados segundo o registro canônico, ver §2).
Jurisdição aplicável: `CO` (CST e Ley 2101/2021). Ver "## Jurisdição (multi-país)".

Evidência verificada (re-auditoria A-04, 2026-12-12):
- Rotas `POST/GET /v1/attendance/time-entries` em `apps/api/src/app.ts`; handlers/service/rules/testes em `apps/api/src/modules/attendance/`.
- Tabela `time_entry` (migration 0106) com policy `TO gestiaph_app` em `apps/api/src/db/schema.ts`; seed demo em `apps/api/src/db/seed/modules/attendance.ts`.
- Wireframes com rotas planejadas (`app://campo/marcacion`, `/admin/asistencia/*`, `/director/asistencia`): `docs/programa/wireframes-texto-m39-asistencia.md`. Sem rota no `apps/web/src/App.tsx`.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 2101, Ley 2300, Ley 1581, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Aplica-se a colaboradores humanos (vigilancia, aseo, mantenimiento, administración) com `employment` de contrato humano, vinculados por M52.

Agentes (`employment = agent`) estão fora deste módulo (M52 RN-17). Não têm `TimeEntry`, reloj, folha ou jornada. Seu registro de horas é o `AiRun` com início e fim, e cada chamada fica em `ToolCall` (M42). O que se aplica a agente, de M39:
- cobertura de turno: `coverage_mode = continuous` no posto (M52 D-22/D-23);
- exceções de cobertura tratadas por handoff com pacote de contexto (M52 RN-21);
- nenhuma ingestão de reloj, geofence, recargo ou export de novedades.

Entra (humanos): marcación por QR e app (capacidade 1); turno e excepción (2); ingestão de reloj biométrico com idempotência (3); motor de tempo com recargos CST (4); export CSV de novedades (5); `TimeLedgerSnapshot` (6); pré-aprovação de hora extra (7); geofence opt-in (8); conectores de conteúdo com Buk e Siigo (9).

Não entra: liquidação de nómina e PILA (D-9); cálculo de jornada certificado (D-2); "nómina electrónica integrada" (D-10); "cumplimiento garantizado MinTrabajo / UGPP" (D-11); "reemplazamos a Buk / GeoVictoria" (D-8; proibido em `docs/product/disclaimers-m39-asistencia-laboral-ui.md` §3).

Público: colaborador humano (app de campo); administración (DB-B); director (DB-A/DB-B, leitura).

Épicas: E5 ext. (asistencia UI, linha `**M39**` da tabela de módulos em `docs/programa/catalogo-modulos.md`), E6 (reloj físico, export, conectores).

Fraude: M39 mexe em pessoal, comissão de horas e prestação de contas. Aplicam-se os controles de [M53](M53-anti-fraude.md) e os pontos do mapa `docs/programa/mapa-superficies-fraude.md`. Principal: C-16 (`OvertimePreApproval` aprovado por papel distinto do registrador). C-12 (M52) vale para alteração de registro e de avaliação.

Base de conhecimento compartilhada: nada é global. Política de turno, recargos e localizações são por tenant. Política do pack CST, se adotada por vários tenants, é publicada por ADR e pelo `country_pack`, não por cópia de dados entre tenants (R-A1…R-A6, mapa §5A).

Receitas M49–M51: não aplica.

Lacuna (sem D-n): métricas de sucesso do módulo não definidas em nenhuma seção.

## 2. Bloqueios

Estados copiados do registro canônico `docs/programa/gates/decisoes-autonomas.md` (snapshot de 2026-12-09). Para G-TENANT, a decisão posterior de 2026-12-11 em ADR-036 é a referência atual para a etapa 1/E0.2; não é GO de produção, e a ata de 08/12 permanece histórica. B' segue como gate de go-live.

| Gate | Estado | Efeito em M39 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `cumplido` na etapa 1/E0.2; não é GO de produção | M39 tem rotas e tabelas de atendimento no código (§9), mas o gate não prova isolamento delas: cada tabela nova (0126) tem RLS e teste de fuga próprios; B' permanece gate de go-live | ADR-036, seção “Fechamento do gate G-TENANT” (2026-12-11, assinatura CISO sobre `8d9152ed`); registro canônico L19 |
| G-RH-TIME-ENGINE | `abierto` | Bloqueia cálculo de recargos e export. Exige pack CST + Ley 2101 aprovado por Legal e disclaimers "referencial" | `decisoes-autonomas.md` (Canonização); `docs/programa/critico-consolidado.md` (gate e R41) |
| G-RH-LABORAL | `abierto` | Copy de UI e exports sem promessa de nómina ou PILA substituta | `decisoes-autonomas.md` (sem linha de estado própria; critérios pendentes); `critico-consolidado.md` (linha do gate) |
| G-RH-PAYROLL-EXPORT | `abierto` | Export só como novedad; sem "nómina certificada"; integração com partner CO desligada até contrato | `decisoes-autonomas.md` (sem linha de estado própria); `critico-consolidado.md` (linha do gate) |
| G-DPA-GEO | `abierto` | Geofence só com opt-in do colaborador, turno ativo e default off no tenant | Fora do registro canônico; `critico-consolidado.md` (linha do gate); debate-chro-detalle-es-co R6 |
| G-DPA-BIO-STAFF | `abierto` | Biometria só com política do empregador, finalidade de marcação, enrolamento e retenção de plantilla | `decisoes-autonomas.md` (Canonização); `docs/product/anexo-biometria-colaborador-habeas.md` |
| G-HW-OEM | `abierto` | Reloj físico só após 1 OEM certificado com mTLS | `decisoes-autonomas.md` (Canonização); `docs/engineering/integracion-reloj-biometrico-asistencia.md` |
| G-AGENT-OPS | `abierto` | Limites de agente (RN-17 e handoff) dependem de mandato e kill switch; parecer Ley 2300 externo pendente | `decisoes-autonomas.md` (Canonização) |

Nota ADR-007: o arquivo `docs/architecture/adr/ADR-007-colombian-labor-time-engine.md` está `accepted` (frontmatter e corpo, CEO 2026-12-08). A linha ADR-007 do registro canônico ainda diz `proposed`. Divergência para o líder; esta spec segue o arquivo.

Liberação: GA do módulo depende de todos os gates acima. Código da Capacidade 1 (marcação QR) depende de G-RH-LABORAL e D-7, conforme §15 (M39-1). Huella (biometria) só após gate 4 (D-12; debate CHRO: "huella após o gate 4"). Implementação em andamento nos PRs #514 e #510 (ambos draft, abertos; ver §9). Isso não altera estado de gate nem libera o módulo.

## 3. Atores e permissões e matriz de partes

| Ação | Colaborador humano | Administración (DB-B) | Director (DB-A/DB-B) | Agente (`employment = agent`) |
| --- | --- | --- | --- | --- |
| Marcar entrada e saída (QR ou app) | ✔ (próprio) | ✖ | ✖ | ✖ (RN-17) |
| Ver próprio registro | ✔ | ✖ | ✖ | ✖ |
| Configurar turno e posto | ✖ | ✔ | ✔ | ✖ |
| Registrar excepción | ✖ | ✔ | ✔ | ✖ |
| Aprovar hora extra (`OvertimePreApproval`) | ✖ | ✔ (papel distinto do registrador) | ✔ (papel distinto) | ✖ |
| Ver ledger e export | ✖ | ✔ | ✔ (leitura) | ✖ |
| Vincular dispositivo e mapeamento de pessoa | ✖ | ✔ | ✖ | ✖ |
| Ativar geofence | ✖ (só opt-in do próprio) | ✔ com aprovação humana | ✖ | ✖ (HUMAN_ONLY) |

RBAC real: sem role de asistencia em `apps/api/src/auth/roles.ts` (símbolo `Role`). Matriz planejada. Papel de cargo e cadastro de pessoal em M52 (não redefinido aqui). Agente não tem papel em M39 (M52 RN-14/RN-16).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Colaborador humano | jornada justa e recargo correto | marcar por QR/app (D19: só app), ver própria marcação | marcação verdadeira; geofence só opt-in | própria jornada | marcar | recebe salário fora do app (D20) | contestar marcação via SAC |
| Admin_ph | turno coberto e novidade exportável | ver marcações, pré-aprovar hora extra (papel distinto do registrador) | sem liquidação de nómina/PILA aqui | conjunto | pré-aprovação | — | via administradora |
| Administradora/director | agregado da carteira | leitura DB-A/DB-B | folha própria externa por integração (Buk/Siigo) | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Consejo | custo de pessoal transparente | agregado de horas/recargos | não ver marcação nominal sem necessidade | agregado | orçamento | — | apontar hora extra indevida |
| Residente | serviço prestado no turno | ver cobertura publicada | — | cobertura | — | cota que financia pessoal (D20) | PQRS/SAC |
| Agente (employment=agent) | cobertura contínua do posto | handoff com contexto | sem TimeEntry/reloj/folha; registro é AiRun/ToolCall (M42) | posto atribuído | — | — | humano revisa |
| Plataforma (GestiaPH) | marcação idempotente e auditável | — | biometria só após gate; sem promessa MinTrabajo/UGPP | métricas de marcação | — | custo da operação | — |

## 4. Histórias e regras de negócio

Capacidades (IDs mantidos):

1. Marcación por QR ou app (M39-A): colaborador marca entrada e saída no app de campo ou em QR do posto. Sem geofence por padrão.
2. Turno e excepción (M39-A): administração define turno e posto; excepção (atraso, ausência, cambio) registrada com motivo.
3. Ingestão de reloj biométrico com idempotência (M39-B): ZKTeco e Hikvision via MQTT ou webhook (`CanonicalAttendanceEvent`); idempotente pela chave `(coproperty_id, device_id, vendor_event_id)`.
4. Motor de tempo com recargos CST (M39-C): cálculo de horas e recargos com percentuais de referência: RN 35%, HED 25%, HEN 75%, DFD 75%, DFN 110%; janela noturna 21:00–06:00 (`America/Bogota`). Percentuais e janela são `[PENDENTE-ASESOR]` (sem fonte jurídica validada). Tudo "referencial" até G-RH-TIME-ENGINE.
5. Export CSV de novedades (M39-C): saída de novedad por colaborador e período, sem liquidação (ver §5).
6. `TimeLedgerSnapshot` (M39-C): fotografia imutável do período fechado para prestação de contas.
7. Pré-aprovação de hora extra (M39-D): `OvertimePreApproval` com aprovador de papel distinto do registrador (C-16).
8. Geofence opt-in (M39-A): default off no tenant; colaborador escolhe; só com turno ativo; G-DPA-GEO.
9. Conectores de conteúdo Buk e Siigo (M39-E): exportação compatível para ferramenta existente, sem substituição de sistema.

Histórias de usuário (US-n; cada uma ligada a RN existente):

- US-1 (capacidades 1 e 8; RN-1, RN-5): Como colaborador humano, quero marcar minha entrada e saída pelo app de campo ou pelo QR do posto, para que meu registro tenha a hora do servidor.
- US-2 (capacidade 3; RN-2, RN-3): Como administração, quero que marcações de reloj sejam atribuídas à pessoa certa e não dupliquem registros, para que as horas não sejam contadas erradas nem em dobro.
- US-3 (capacidade 7; RN-8): Como administração, quero que hora extra só conte após aprovação de outra pessoa, para que o tempo extra não seja autoaprovado.
- US-4 (capacidades 5 e 6; RN-7, RN-10): Como administração, quero exportar novedades e fechar o período com fotografia imutável, para que a prestação de contas seja auditável sem que o export vire liquidação.
- US-5 (capacidade 4; RN-4, RN-7): Como administração e director, quero ver recargos marcados como referenciais, para que não leiam promessa de conformidade legal.
- US-6 (capacidade 8; RN-5): Como colaborador humano, quero escolher se o geofence lê minha localização, para que nenhuma localização seja lida sem meu opt-in.
- US-7 (capacidade 3 e correções; RN-9): Como administração, quero corrigir uma marcação já fechada por linha nova de correção, para que o histórico original não seja reescrito.

Lacunas de história (sem RN correspondente, sem US criada): capacidade 2 (turno e excepción) e capacidade 9 (conectores Buk e Siigo).

Regras de negócio:

M39-R001 (RN-1): Marcação é ato humano: registro em nome do colaborador, com dispositivo e hora do servidor (`America/Bogota`). Skew > 5 min é rejeitado (`integracion-reloj-biometrico-asistencia.md`).
M39-R002 (RN-2): Evento de reloj sem mapeamento de pessoa vai para fila `unmapped_staff`; não cria `TimeEntry`. Fonte: doc de integração.
M39-R003 (RN-3): Idempotência: repetição de `(coproperty_id, device_id, vendor_event_id)` não cria segundo `TimeEntry`.
M39-R004 (RN-4): Recargo e jornada são cálculo referencial até G-RH-TIME-ENGINE; UI e export carregam o disclaimers de `disclaimers-m39-asistencia-laboral-ui.md` (M39-D-01…03).
M39-R005 (RN-5): Geofence é opt-in do colaborador e default off no tenant. Sem opt-in não há leitura de localização. Fonte: G-DPA-GEO.
M39-R006 (RN-6): Biometria: plantilla preferencialmente no dispositivo; GestiaPH recebe só o evento de marcação. Retenção de plantilla a validar (Q-1). Fonte: `anexo-biometria-colaborador-habeas.md`. **Política única (#392):** biometria de visitante/reconhecimento facial fora do sistema (M16 D-18); para staff, a posição deste módulo é plantilla preferencialmente no dispositivo e só o evento na GestiaPH, huella só após gate 4 (D-12) — divergência com D-18 `[PENDENTE-CSO]` + `[PENDENTE-ASESOR]` (base legal e retenção de plantilla, Q-1/D-4), detalhada na seção Biometria da [política única de retenção](../../seguranca/retencao-politica-unica.md). Retenção de `TimeEntry`: sem período em `retention_policy`, não purga.
M39-R007 (RN-7): Export de novedades não é liquidação. Sem valor de pagamento final, sem PILA. Fonte: G-RH-PAYROLL-EXPORT; disclaimers §3.
M39-R008 (RN-8): Hora extra exige `OvertimePreApproval` aprovada por papel distinto do registrador (C-16). Sem aprovação, o tempo fica como excedente pendente.
M39-R009 (RN-9): Alteração de `TimeEntry` fechado gera nova linha (correção), nunca UPDATE. Trilha em `audit_log` (M34, append-only).
M39-R010 (RN-10): Período fechado gera `TimeLedgerSnapshot` imutável; reabertura é ação humana com dupla aprovação.
M39-R011 (RN-11): Motor não calcula jornada legal para agente (RN-17 M52) e não promete conformidade legal ao usuário.
M39-R017 (RN-17) (de M52, aplicado): agente não tem marcação, reloj, folha ou jornada em M39. Ver §1.

## 5. Modelo de dados

Neste PR (#551/#552/#553, migration 0126): `attendance_policies` (uma por copropriedade), `attendance_posts`,
`attendance_shifts`, `attendance_exceptions` e `overtime_pre_approvals` existem em
`apps/api/src/db/schema.ts` e no SQL, com `coproperty_id`, RLS ENABLE+FORCE, policy regra C
`TO gestiaph_app`, FK composta de tenant (staff, time_entries, post) e grants mínimos
SELECT/INSERT/UPDATE. As demais tabelas abaixo seguem planejadas.

| Tabela | Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- | --- |
| `TimeEntry` | `id` | uuid | não | não | PK |
| | `coproperty_id` | uuid | não | não | chave de tenant (RLS) |
| | `staff_member_id` | uuid | não | sim | humano apenas (RN-17) |
| | `occurred_at` | timestamptz | não | não | hora do servidor |
| | `source` | enum `qr` \| `app` \| `device` | não | não | |
| | `device_id` | uuid | sim | não | |
| | `vendor_event_id` | text | sim | não | idempotência |
| | `correction_of` | uuid FK | sim | não | RN-9 |
| | `country_code` | char(2) | não | não | regra de jornada |
| `AttendancePolicy` | `id`, `coproperty_id`, `shift_rules` jsonb, `country_code` | — | — | não | regras de turno e recargo |
| `AttendanceException` | `id`, `time_entry_id`, `kind`, `reason`, `recorded_by` | — | — | sim | |
| `OvertimePreApproval` | `id`, `staff_member_id`, `hours`, `requested_by`, `approved_by` (≠ `requested_by`), `status` | — | — | sim | C-16 |
| `AttendancePeriod` | `id`, `coproperty_id`, `start`, `end`, `status` `open`/`closed` | — | — | não | |
| `TimeLedgerSnapshot` | `id`, `period_id`, `payload_hash`, `closed_at` | — | — | sim | imutável |
| `NoveltyExportBatch` | `id`, `period_id`, `format` `csv`, `country_code`, `generated_by` | — | — | sim | sem liquidação |
| `DeviceStaffMapping` | `device_id`, `vendor_user_ref`, `staff_member_id` | — | — | sim | `unmapped_staff` (RN-2) |

Índices: `TimeEntry (coproperty_id, staff_member_id, occurred_at)`; único `(coproperty_id, device_id, vendor_event_id)` quando `vendor_event_id` não é nulo (RN-3); `OvertimePreApproval (staff_member_id, period_id)`.

Lacunas do modelo (DoR, item 4): tipos e nulos não declarados nas linhas de `AttendanceException`, `OvertimePreApproval`, `AttendancePeriod`, `TimeLedgerSnapshot`, `NoveltyExportBatch` e `DeviceStaffMapping`. Sem `coproperty_id`: `AttendanceException`, `OvertimePreApproval`, `TimeLedgerSnapshot`, `NoveltyExportBatch`, `DeviceStaffMapping`. Sem `country_code`: `AttendancePeriod`. O índice `OvertimePreApproval (staff_member_id, period_id)` cita `period_id`, coluna que não está na linha da tabela; decidir se a coluna entra ou se o índice muda.

Relação com M52: `staff_member_id` referencia o cadastro de M52 (`staff_members`; cargo e vínculo não são redefinidos aqui). `StaffShift` × `shift_plans` é D-4 de M52.

## 6. API e contratos

Rotas planejadas (`integracion-reloj-biometrico-asistencia.md`). Implementadas hoje: `POST/GET
/v1/attendance/time-entries` (0106) e, neste PR, policy/posts/shifts/exceptions/overtime-pre-approvals
(linhas com `POST /v1/attendance/overtime-pre-approvals` e as rotas de turno/exceção descritas em §9):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/attendance/time-entries` | colaborador (próprio) | `{ source, device_id? }` | 201 `TimeEntry` | 400 `clock_skew_exceeded`; 403 `human_only_action` (agente); 409 `duplicate_event` |
| GET | `/v1/attendance/time-entries` | administración, director | `period`, `staff_member_id` | lista paginada | 403 `role_not_allowed` |
| GET | `/v1/coproperties/:id/attendance/devices` | administración | — | lista | 403 |
| POST | `/v1/attendance/devices/:id/mappings` | administración | `{ vendor_user_ref, staff_member_id }` | 201 | 409 `mapping_exists` |
| POST | `/v1/attendance/sync/trigger` | administración | `{ device_id }` | 202 | 503 `device_offline` |
| POST | `/v1/webhooks/attendance/:vendor` | fornecedor (assinatura) | `CanonicalAttendanceEvent` | 202 | 401 `bad_signature`; 422 `unmapped_staff` (vai à fila) |
| POST | `/v1/attendance/periods/:id/close` | administración | — | 200 `TimeLedgerSnapshot` | 409 `period_already_closed`; 403 `segregation_of_duties` |
| POST | `/v1/attendance/overtime-pre-approvals` | administración | `{ staff_member_id, hours, period }` | 201 | 403 `segregation_of_duties` (aprovação) |

Idempotência: `POST /v1/attendance/time-entries` e `webhooks` aceitam `Idempotency-Key` além da chave de RN-3. Não há escrita financeira.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo |
| --- | --- | --- | --- |
| `attendance.time_entry.recorded.v1` | M39 | M34 (auditoria), M37 | `time_entry_id`, `staff_member_id`, `occurred_at`, `source` |
| `attendance.unmapped_staff.v1` | M39 | administração (fila) | `device_id`, `vendor_user_ref` |
| `attendance.period.closed.v1` | M39 | M34, M37 | `period_id`, `payload_hash` |
| `attendance.overtime.approved.v1` | M39 | administração | `overtime_pre_approval_id`, `approved_by` (≠ `requested_by`) |

Sem dado biométrico no payload. Sem localização no payload (RN-5).

Lacuna: modo de entrega (outbox ou MQTT) não declarado para nenhum dos quatro tópicos.

## 8. Requisitos não funcionais

- Fuso: `America/Bogota` para registro e janelas de recargo. Idioma de UI: `es-CO`. Lacuna: revisão de textos es-CO sem evidência (só existe `docs/product/disclaimers-m39-asistencia-laboral-ui.md`).
- Moeda: não aplica (horas e percentuais). Formatos fiscais: export CSV de novedades com campos de CO (NIT do empregador) como variáveis do `country_pack`. Sem PILA.
- Retenção de `TimeEntry`: mínimo legal ou 5 anos, a validar com Legal (Q-1, anexo de biometria).
- Auditoria: `audit_log` append-only (M34, `prev_hash`); toda correção gera linha.
- Desempenho: ingestão de reloj em lote; idempotência evita duplicação sob reenvio.
- Segurança: mTLS no reloj (G-HW-OEM); assinatura de webhook; sem plantilla biométrica em banco ou API.
- Disponibilidade: marcação por QR funciona sem internet e sincroniza depois (decisão D-7).

## 9. Estado real no repo (evidência)

- Existe: `docs/product/modulo-control-asistencia-ponto-colombia.md`; `docs/product/disclaimers-m39-asistencia-laboral-ui.md`; `docs/engineering/integracion-reloj-biometrico-asistencia.md`; `docs/product/anexo-biometria-colaborador-habeas.md`; `docs/programa/debates/debate-chro-m39-asistencia.md`; ADR-007 (`accepted`, frontmatter e corpo; pack `co-labor-2026-01`).
- Existe na main (0106): rotas `/v1/attendance/time-entries`, tabela `time_entry` com RLS regra C, regras puras + 2 arquivos de teste, seed demo. Não existe: UI de marcação, motor de cálculo/recargos, export de novedades, conector MQTT de asistencia (`infra/mqtt/mosquitto.conf:2` existe, sem tópico de asistencia).
- Neste PR (#551/#552/#553): migration 0126 com `attendance_policies`, `attendance_posts`, `attendance_shifts`, `attendance_exceptions`, `overtime_pre_approvals`; rotas `/v1/attendance/policy` (GET/PUT), `/v1/attendance/posts` (GET/POST), `/v1/attendance/shifts` (GET/POST) e `/v1/attendance/shifts/:id` (PATCH), `/v1/attendance/exceptions` (GET/POST) e `/v1/attendance/exceptions/:id/decision`, `/v1/attendance/overtime-pre-approvals` (GET/POST) e `/:id/decision`; contratos Zod em `packages/contracts/src/attendance.ts`; testes DB+HTTP sem mocks em `apps/api/src/modules/attendance/attendance-admin-http.test.ts`; seed atualizado (`seed/modules/attendance.ts`).
- Em andamento, não mergeado: PR #510 (draft, branch `claude/m39-marcacion-ui`, "feat(web): M39 asistencia console in es-CO"). O recorte de tabela+endpoints do #514 mergeou como 0106.
- Pareceres: não há parecer critic nem qa-spec de M39 em `docs/revisao/` (lacuna do item 9 do DoR).
- Fixture/seed: `apps/api/src/db/seed/modules/attendance.ts` (registrado em `seed/index.ts`).

## 10. Testes

- T-1 (RN-17): agente (`employment = agent`) que tenta marcar recebe 403 `human_only_action`; nenhum `TimeEntry` criado. Defeito: agente com registro de jornada.
- T-2 (RN-3): mesmo `(coproperty_id, device_id, vendor_event_id)` enviado duas vezes gera um `TimeEntry`. Defeito: horas duplicadas.
- T-3 (RN-2): evento de reloj sem mapping vai a `unmapped_staff` e não cria `TimeEntry`. Defeito: horas atribuídas à pessoa errada.
- T-4 (RN-1): skew acima de 5 min retorna 400 `clock_skew_exceeded`. Defeito: marcação com hora do dispositivo adulterada.
- T-5 (RN-5): sem opt-in do colaborador, nenhuma leitura de localização. Defeito: geofence sem consentimento.
- T-6 (RN-8, C-16): `OvertimePreApproval` aprovada pelo mesmo usuário que registrou retorna 403 `segregation_of_duties`. Defeito: hora extra autoaprovada.
- T-7 (RN-9): correção de `TimeEntry` fechado cria linha nova com `correction_of`, sem UPDATE. Defeito: histórico reescrito.
- T-8 (RN-10): período fechado não aceita nova `TimeEntry` sem reabertura; segunda chamada de fechamento retorna 409. Defeito: fechamento duplicado ou alteração após prestação de contas.
- T-9 (RN-7): export CSV não contém campo de valor de pagamento. Defeito: export lido como liquidação.
- T-10 (RN-4): UI de recargo exibe disclaimer "referencial" (es-CO). Defeito: promessa de conformidade ao usuário.

## 11. Debate e decisões

Debate simulado com os 15 papéis. Não é aprovação do CEO. Fonte principal: `docs/programa/debates/debate-chro-m39-asistencia.md` (veredicto GO documental condicionado a G-RH-LABORAL, G-RH-TIME-ENGINE, G-DPA-BIO-STAFF, G-HW-OEM e G-DPA-GEO; código bloqueado até gate 4; QR (capacidade 1); huella após gate 4 (D-12)). Papel sem fonte: [INFERÊNCIA].

| Papel | Posição | Objeção ou condição | Fonte |
| --- | --- | --- | --- |
| CEO | Módulo documental GO; código só após gates | Sem GA antes de G-RH-TIME-ENGINE | `debate-chro-m39-asistencia.md` |
| CTO | Motor de tempo no backend; dispositivo edge só com OEM certificado | RN-1 e RN-3 como testes de API | `integracion-reloj-biometrico-asistencia.md` |
| SD | Modelo `TimeEntry` com correção por linha (RN-9) | Sem UPDATE em registro fechado | [INFERÊNCIA] |
| SA | Canal MQTT por `coproperty_id`; mTLS | Sem wildcard em tópico | ADR-004; `infra/mqtt/mosquitto.conf:2` |
| DP | Biometria e localização são dados sensíveis | RN-5 e RN-6; anexo de biometria | `anexo-biometria-colaborador-habeas.md` |
| CPO | QR e app (capacidade 1); reloj após gate | Sem promessa de cumplimiento | `debate-chro-m39-asistencia.md` |
| CFO | Export é novedad, não liquidação; sem custo de hora extra no módulo | RN-7; hora extra só com aprovação (RN-8) | `disclaimers-m39-asistencia-laboral-ui.md` §3 |
| COO | Turno e cobertura 24/7 em conjunto; agente cobre por handoff | Cobertura de agente em M52 (RN-21) | M52 RN-21 |
| CMO | Comparação com Buk ou GeoVictoria proibida na copy | Sem "reemplazamos a" | `disclaimers-m39-asistencia-laboral-ui.md` §3 |
| CHRO | Marcação é do colaborador; sem uso de horas para desempenho | RN-1, RN-7; avaliação em M52 com C-12 | `debate-chro-m39-asistencia.md` |
| CCO | Sem impacto direto | Conector Buk/Siigo só após contrato de parceiro | [INFERÊNCIA] |
| CCS | Residente não marca; sem impacto | Sem dado de residente | [INFERÊNCIA] |
| CSO | Reloj é superfície física; webhook é entrada | Assinatura, mTLS e `unmapped_staff` (RN-2) | ADR-004; M53 C-16 |
| Legal | CST e Ley 2101 exigem pack aprovado; biometria exige política | RN-4; Q-1 a Q-3; [PENDENTE-ASESOR] | ADR-007 (`accepted` no arquivo); G-RH-TIME-ENGINE |
| Crítico | Cálculo de recargo sem pack aprovado é promessa de nómina | C-1 a C-4 abaixo | `debate-chro-m39-asistencia.md` |

D-n (lacuna do item 10 do DoR: nenhum D-n pendente tem prazo nem marca `[DECIDIDO-CEO]`; D-7 `pendente CTO` bloqueia M39-1 sem marca):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | M39 não se aplica a agente (`employment = agent`): sem `TimeEntry`, reloj, folha ou jornada | M52 RN-17 | `pendente CEO` + CHRO (M52 D-16) |
| D-2 | Pack CST + Ley 2101 (`co-labor-2026-01`) aprovado por Legal | ADR-007 (`accepted` no arquivo); G-RH-TIME-ENGINE | `pendente asesor` |
| D-3 | Geofence opt-in, default off no tenant | G-DPA-GEO | `pendente asesor` |
| D-4 | Retenção de plantilla biométrica e de `TimeEntry` | `anexo-biometria-colaborador-habeas.md` | `pendente asesor` |
| D-5 | `StaffShift` × `shift_plans` (dono do turno) | M52 D-4 | `pendente CEO` + CTO |
| D-6 | Hora extra com aprovação por papel distinto (C-16) | `mapa-superficies-fraude.md` C-16 | `pendente CEO` + Legal |
| D-7 | Marcação por QR offline, sincronizada depois | `debate-chro-m39-asistencia.md` | `pendente CTO` |
| D-8 | Conectores Buk e Siigo só como export compatível (M39-E) | `disclaimers-m39-asistencia-laboral-ui.md` §3 | `pendente CEO` + CMO |
| D-9 | Liquidação de nómina e PILA fora do sistema | RN-7; disclaimers §3 | `pendente CEO` + Legal |
| D-10 | Nómina electrónica integrada fora do sistema | seção 1 e 14 | `pendente CEO` + CFO + Legal |
| D-11 | "Cumplimiento garantizado MinTrabajo / UGPP" proibido em copy e produto | disclaimers §3; critico | `pendente CEO` + Legal |
| D-12 | Biometria (huella) só após gate 4 | debate CHRO | `pendente CEO` + CHRO |

Objeções do Crítico:
- C-1: recargo com percentual sem pack aprovado é promessa de nómina. NO-GO até D-2.
- C-2: biometria ou plantilla em banco ou API. NO-GO (RN-6).
- C-3: geofence ligada por padrão. NO-GO (RN-5, D-3).
- C-4: agente com `TimeEntry` ou jornada. NO-GO (RN-17; T-1).

## 12. Perguntas abertas

- Q-1 (asesor): retenção de `TimeEntry` (mínimo legal ou 5 anos) e de plantilla biométrica. Antes de GA.
- Q-2 (asesor): aplicação de CST e Ley 2101 a turnos de vigilancia (24h) e a horas noturnas. Antes de RN-4 em produção.
- Q-3 (asesor): base legal para geofence sob Ley 1581 e para biometria sob política do empregador. Antes de G-DPA-GEO.
- Q-4 (CEO + CHRO): limite de linguagem do export de novedades frente à PILA, sem prometer liquidação. Antes de G-RH-PAYROLL-EXPORT.

## 13. Riscos e dependências

1. G-RH-TIME-ENGINE em progresso: sem pack aprovado, recargos ficam referenciais (R41).
2. Biometria e geofence exigem política e base legal antes de ativação (G-DPA-BIO-STAFF, G-DPA-GEO).
3. Reloj físico depende de OEM certificado (G-HW-OEM).
4. Conectores Buk e Siigo podem sugerir substituição (D-8).
5. Horas extra autoaprovadas (C-16): mitigado por RN-8 e T-6.

## 14. Fora de escopo

- Liquidação de nómina e PILA (D-9; dono CEO + Legal; `pendente CEO`).
- Nómina electrónica integrada (D-10; dono CEO + CFO + Legal; `pendente CEO`).
- Cumprimento garantizado MinTrabajo / UGPP (D-11; dono CEO + Legal; `pendente CEO`).
- Agente com marcação ou jornada (D-1; `pendente CEO` + CHRO).
- Geofence ligada por padrão (D-3; `pendente asesor`).
- Plantilla biométrica em GestiaPH (D-4; `pendente asesor`).
- Substituição de Buk ou GeoVictoria (D-8; `pendente CEO` + CMO).

## 15. Backlog

- M39-1: marcação por QR e app (capacidade 1). E5 ext. Depende de G-RH-LABORAL e D-7 (pendente CTO, sem marca de decisão).
- M39-2: turno, posto e excepción (capacidade 2). E5 ext. Depende de D-5 (M52 D-4).
- M39-3: ingestão de reloj com idempotência e `unmapped_staff` (capacidade 3). E6. Depende de G-HW-OEM e G-DPA-BIO-STAFF.
- M39-4: motor de tempo e recargos CST (capacidade 4). E6. Depende de G-RH-TIME-ENGINE e D-2.
- M39-5: export CSV de novedades e `TimeLedgerSnapshot` (capacidades 5 e 6). E6. Depende de G-RH-PAYROLL-EXPORT.
- M39-6: pré-aprovação de hora extra (capacidade 7). E5 ext. Depende de D-6.
- M39-7: geofence opt-in (capacidade 8) e conectores Buk e Siigo (capacidade 9). E0 (documental) e E6 (conector). Depende de G-DPA-GEO e D-8.

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Código Sustantivo del Trabajo (arts. 158–167, 168, 179–181; ADR-007); Ley 2101/2021 (jornada e cronograma); Ley 1581/2012 (biometria, localização); PILA e formato de novedad (fora do módulo, só export). `America/Bogota`.
- Reaproveitável em outro país: modelo `TimeEntry` com correção por linha, idempotência de reloj, `TimeLedgerSnapshot`, regras de turno. Trocar só o `country_pack` (percentuais, janelas noturnas, feriados, formato de export) e o conector de reloj.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Percentuais e janelas são `[PENDENTE-ASESOR]` até D-2.

## Critérios de aceite (verificação 2026-12-12)

Aceite por capacidade só com evidência automatizada dos itens abaixo e gates G-RH-*/G-DPA-* aplicáveis; nada aqui aceita liquidação de nómina, PILA nem promessa de conformidade MinTrabajo/UGPP.

- **US/RN/T sob medida:** US-1+RN-1/T-4 (colaborador humano marca entrada/saída com hora do servidor em `America/Bogota`; skew > 5 min → 400 `clock_skew_exceeded`); US-2+RN-2/RN-3/T-2/T-3 (reloj ZKTeco/Hikvision idempotente por `(coproperty_id, device_id, vendor_event_id)` sem duplicar `TimeEntry`; evento sem mapeamento vai a `unmapped_staff` sem criar marcação nem atribuir à pessoa errada); US-3+RN-8/T-6 (hora extra só conta com `OvertimePreApproval` de papel distinto do registrador; autoaprovação → 403 `segregation_of_duties`, excedente fica pendente); US-4+RN-7/RN-10/T-8/T-9 (export CSV de novedades sem campo de valor de pagamento/PILA; período fechado gera `TimeLedgerSnapshot` imutável, segunda fechamento → 409 e marcação nova só após reabertura humana com dupla aprovação); US-5+RN-4/T-10 (recargos RN/HED/HEN/DFD/DFN e janela noturna como cálculo referencial com disclaimer es-CO até G-RH-TIME-ENGINE, percentuais `[PENDENTE-ASESOR]`); US-6+RN-5/T-5 (geofence default off, só opt-in do colaborador com turno ativo; sem opt-in, nenhuma leitura de localização); US-7+RN-9/T-7 (correção de `TimeEntry` fechado cria linha nova com `correction_of`, sem UPDATE, com trilha em `audit_log`). Capacidade 2 (turno/exceção com motivo) e 9 (conectores Buk/Siigo de conteúdo, sem substituir o sistema externo) testadas mesmo sem US própria. RN-6: biometria só após gate, plantilla preferencialmente no dispositivo e GestiaPH recebendo só o evento. RN-11/T-1: agente (`employment = agent`) marcar → 403 `human_only_action`, sem `TimeEntry`/reloj/folha/jornada; cobertura contínua e handoff seguem M52/M42 (`AiRun`/`ToolCall`).
- **Cross-tenant / RLS regra C:** turnos, postos, exceções, `TimeEntry`, fila `unmapped_staff`, `OvertimePreApproval`, snapshots e mapeamentos de dispositivo/pessoa com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. Marcação, ledger, export e snapshot da copropiedade A invisíveis a partir de B por lista, ID e export; evento de reloj com `device_id` de A não cria marcação em B nem reaproveita mapeamento de pessoa de A; política de turno/recargo/localização nunca é global nem copiada entre tenants.
- **Cross-role (§3):** colaborador humano marca e vê só a própria jornada (marcar por outro, configurar turno, aprovar hora extra e ver ledger → 403); administración configura turno/posto, registra exceção, vincula dispositivo/mapeamento e pré-aprova com segregação; director lê ledger/export e política sem marcar nem vincular dispositivo; consejo só agregado de horas/recargos, sem marcação nominal sem necessidade; residente só cobertura publicada; agente sem nenhuma ação de M39 e geofence nunca por agente (`HUMAN_ONLY`).
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com vigilante, personal de aseo e mantenimiento em turnos diurno/nocturno, excepción por atraso/ausência, evento de reloj duplicado e evento sem mapeamento, hora extra pendente e aprovada por outro papel, período fechado com snapshot e colaborador com e sem opt-in de geofence; usuários es-CO de colaborador, administración, director, consejo e residente nas duas, com o mesmo documento de colaborador presente nas duas como vínculos separados.
- **Matriz de partes testada (§3):** colaborador marca, vê a própria jornada, recebe salário fora do app (D20) e contesta marcação via SAC (D21: contato de saída sobre a marcação gera registro SAC); `admin_ph` cobre turno e pré-aprova sem liquidar nómina aqui; administradora/director vê agregado e usa folha externa por integração; consejo fiscaliza custo agregado; residente vê cobertura e contesta via PQRS/SAC; agente cobre posto por handoff sem jornada; plataforma mantém marcação idempotente/auditável sem promessa legal.
- **D19 onde relevante:** QR do posto é lido só pelo app da plataforma (QR padrão, NFC também vale; leitura fora do app — câmera genérica, link ou foto do código — não conta como marcação/prova), inclusive offline com sincronização posterior conforme D-7, preservando hora do servidor e idempotência ao sincronizar.
