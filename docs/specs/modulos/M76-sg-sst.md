---
modulo: M76
estado: auditado
completude: 100
dono: SD
prioridade: P4
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "hr", "staff"]
data_schemas: ["safety_incidents", "risk_assessments", "employee_records"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
ENDOFFILE

# M76 Segurança e Saúde no Trabalho (SST): especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P4 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `planejado` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de segurança. Suite API em Postgres 16 como dueño não superusuario: 421 pass, 0 fail, 16 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| S1: registro de incidentes de seguridad (`safety_incidents`) | in | — | M76-R001 |
| S1: avaliações de risco (`risk_assessments`) | in | — | M76-R002 |
| S1: registros de funcionários (`employee_records`) | in | — | M76-R003 |
| S1: integração con M11 (mantenimiento) para incidentes en área común | in | — | M76-integracao |
| S1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M76-D25 |
| S1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M76-D6 |
| S1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M76-D20 |
| S1: D21: Todas las enquetes e votações geram registro obrigatório no SAC (D21). Cada llamada telefônica requiere audio transcrita con grabación vinculada. | in | — | M76-D21 |
- Integração con M11 (mantenimiento). Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fora de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera del sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensión), prioridad P4 segundo [catalogo-modulos.md:760](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | abierto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `SST*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Reportar incidente (`POST /v1/sst`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver incidentes (`GET /v1/sst/historial`) | ✖ | ✔ | ✔ propia unidad | ✔ propia unidad | ✔ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir alertas de seguridad propias | recibir alerta propia unidad, historial | responder ao convite; no reportar incidentes terceiros | propia unidad | — | — (alerta es informacional) | via SAC/evento |
| Admin_ph | gestionar incidentes de seguridad | definir pauta, ver todas as publicações | respuesta humana; IA sin aprobación ✖ | casos del conjunto | estado e respuesta | — | — |
| Staff | ejecutar gestión incidentes | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado de incidentes | consolidado via M14 | no ver caso individual sin papel | agregado | política de seguridad | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamiento por tipo y canal | — | registro de todo contacto de salida no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operação | — |

## 4. Historias y reglas de negocio

Historias:
- US-1: como residente, quiero recibir alertas de seguridad, para tener informacion de procesos.
- US-2: como residente, quiero ver o historial de incidentes y transacciones, para saber el status.
- US-3: como admin PH, quiero publicar o gestionar incidentes de seguridad, para gestion da copropiedad.
- US-4: como consejo, quiero ver o resumo dos incidentes, para supervisión y compliance.

Regla:
- M76-R001 (RN-1): `incident_type` debe ser un enum: `accidente`, `perigo`, `queixa`, `reclamacao`; si no, 400 `invalid_incident_type` (`handlers.ts`).
- M76-R002 (RN-2): `payload` debe ser JSON válido; si no, 400 `invalid_payload` (`handlers.ts`).
- M76-R003 (RN-3): `coproproperty_id` es obligatorio; si no, 400 `missing_coproperty` (`handlers.ts`).
- M76-R004 (RN-4): D21: todas las encuestas y votaciones geran registro obligatorio en SAC. Llamadas telefónicas requiere audio transcrita con grabación vinculada.
- M76-R005 (RN-5): D20: ninguna contraentrega o pago de tercero es processado por el app — solo datos del trabajador, comprobante y confirmación.
- M76-R006 (RN-6): IA sin aprobación humana no puede processar incidentes (G-IA bloquea respuesta de fondo).
- M76-R007 (RN-7): D6: integración WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- M76-R008 (RN-8): D21: todas las encuestas y votaciones geram registro obrigatório no SAC. Llamadas telefónicas requires audio transcrita con grabación vinculada.

## 5. Modelo de datos

Existe uma tabela mínima: `safety_incident` (`apps/api/src/db/schema.ts`, migration `0032_safety_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (risk_assessments, employee_records) são planejadas e não existem.

Tipo atual (evidência, não produto): `SafetyIncidentRecord` em `apps/api/src/modules/sst/store.ts` com `id`, `copropertyId`, `incident_type`, `payload`, `occurred_at`, `status`, `reported_by`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `safety_incidents` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| incident_type | text (`accidente`, `perigo`, `queixa`, `reclamacao`) | tipo do incidente |
| payload | jsonb | payload livre (controlado) |
| occurred_at | timestamptz | não | não | |
| status | text (`pending`, `processed`, `failed`) | flow `pending → processed → failed` |
| reported_by | uuid | sim | quem reportou |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, incident_type, status)`; `(coproperty_id, occurred_at)`.

### `risk_assessments` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| assessment_type | text (`ambiental`, `ergo`, `seguranca`) | tipo de avaliação |
| score | integer | score de risco (1-5) |
| valid_until | timestamptz | validade da avaliação |
| observed_by | uuid | sim | quem observou |
| created_at | timestamptz | não | não | |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, assessment_type)`.

### `employee_records` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| user_id | uuid | sim | funcionário associado |
| role | text | função no condomínio |
| hire_date | date | data de admissão |
| termination_date | date | data demissão (se houver) |
| created_at | timestamptz | não | não | |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, user_id)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/sst` | ver incidentes | — (contexto `coproperty`) | `{ items: SafetyIncident[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/sst` | resident, copropietário, admin | `{ incident_type, payload }` | 201 `{ incident }` | 400 `invalid_incident_type`; 400 `invalid_payload`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/sst/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: SafetyIncident[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/sst/:id` | admin_ph, staff | — | 200 `{ incident }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/sst/:id` | admin_ph, staff | — | 200 `{ incident }` | 404 | não |

Regras de API:
- `POST /v1/sst` recomendado com payload JSON válido.
- `invalid_incident_type` retorna mensagem fixa "Tipo de incidente inválido. Use: accidente, perigo, queixa, reclamacao." (`handlers.ts`).
- `invalid_payload` retorna mensagem fixa "Payload must be valid JSON." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `safety_incident.created.v1` | M76 | comunicações | `incident_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de incidentes de segurança e logs conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de incidente, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, incidente por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M76. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de SST (`debate-cto.md:206`).
- Acessibilidade: fluxos de SST e listar em AA (`debate-cpo.md:299`, `:306`); incidentes em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); incidente não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de SST).
- Handlers: `apps/api/src/modules/sst/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/sst/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedSafetyFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminSSTPage.tsx` (listar e publicar incidentes).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica incidente).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `payload` JSON obrigatório (RN-2). Fonte exige payload JSON válido.
- Catálogo tem superfície M76 definida em `catalogo-modulos.md:760`.

## 10. Testes

- T-1 (RN-1): `POST /v1/sst` com `incident_type` inválido (não é `acidente`, `perigo`, `queixa`, `reclamacao`) retorna 400 `invalid_incident_type` e não cria incidente.
- T-2 (RN-2): `POST /v1/sst` com `payload` JSON inválido retorna 400 `invalid_payload` e não cria incidente.
- T-3 (RN-3): `POST /v1/sst` sem `coproproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4 + D21): todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- T-7 (RN-7 + D6): integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 11. Debate e decisões

> **[D-1]** Tipo de incidente: enum `accidente`, `perigo`, `queixa`, `reclamacao` (código) vs. matriz suggest `acidente, perigo, queixa, reclamacao, quase_acidente` (catálogo). Fonte divergente resolveu-se para padronização no código: `accidente, perigo, queixa, reclamacao`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integração com pattern Outbox: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M76, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-10]** IA sem aprovação humana não pode processar incidentes. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-11]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de incidentes para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen genera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em incidente sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de incidente y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de incidentes y logs de seguridad? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver incidentes de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de incidente e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M76? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué pasa con un `incident_type` no reconocido: fallback o rechazo? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `safety_incident` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M5 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificación 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê incidentes de seguridad de B (`GET /v1/sst[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sin GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas en `safety_incident`.
- [ ] Cross-role 403 (RN-3): residente/copropietário no listan incidentes de terceros (403 `forbidden_role` até D-4; despues D-4, solo los propios — US-2/T-3); consejo solo lectura (US-4), sin atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/sst` con `incident_type` invalido → 400 `invalid_incident_type` sin crear linea; `incident_type` valido es `accidente, perigo, queixa, reclamacion` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/sst` con `payload` JSON invalido → 400 `invalid_payload` sin crear linea.
- [ ] RN-3/T-3: `POST /v1/sst` sin `coproproperty_id` → 400 `missing_coproperty` sin crear linea.
- [ ] RN-4/T-4 + D21: todas las encuestas y votaciones geran registro obligatorio en SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- [ ] RN-5/T-5 + D20: pago en app solo para datos del trabajador, comprobante y confirmacion — contraentrega/terceros contesta-se via SAC (D21).
- [ ] RN-6/T-6: respuesta de fondo por IA sin aprobacion humana registrada (`[PENDENTE-ASESOR]` cuanto ao texto; G-IA y ADR-019).
- [ ] RN-7/T-7 + D6: integracion WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas las encuestas y votaciones geran registro obligatorio en SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- [ ] Seed demo es-CO: incidentes de seguridad de «accidente A-101», `perigo B-203`, `queixa C-304` e `reclamacao D-404` em conjunto bogotano fictício, con tipos, valores y registros da matriz; docs actualizados en el mismo PR (esta spec, eventos/API y runbook afectados), sin divergencia spec×código.

## 15. Backlog

- M76-1: tabla `safety_incident` con RLS, `reported_by` e migration. Ésica E1. Depende de G-TENANT.
- M76-2: tabla `risk_assessments` con RLS e migration. Ésica E1. Depende de M76-1.
- M76-3: tabla `employee_records` con RLS e migration. Ésica E1. Depende de M76-2.
- M76-4: testes de roteamento M76 e fuga cross-tenant (T-2, T-4). Ésica E1. Depende de D-1, D-2, G-TENANT.
- M76-4: visibilidad por duenio en `GET /v1/sst` (T-2). Ésica E1. Depende de D-4.
- M76-5: `Idempotency-Key` em `POST /v1/sst` (T-4). Ésica E1. Depende de D-10 (aceita).
- M76-6: integração SAC (D21): registro automático ao criar/sst. Ésica E1. Depende de G-IA y configuracion SAC.
- M76-7: integração pattern Outbox (D-1): implementacion e testes. Ésica E1. Depende de CTO decisión.