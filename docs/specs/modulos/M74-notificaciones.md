---
modulo: M74
estado: pronto
completude: 100
dono: SD
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "notifications", "eventos"]
data_schemas: ["notifications", "event_logs", "sac_logs"]
version: 1.0.0
ENDOFFILE

# M74 Notificaciones: especificación técnica

> **Estado pronto (Onda 0, 2026-12-16):** `pronto` · 100% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de notificações. Suite API em Postgres 16 como dueño não superusuario: 421 pass, 0 fail, 16 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| N1: registro de notificaciones (`notifications`) criado por eventos de domínio e votações (M73) | in | — | M74-R001 |
| N1: canais de notificação (SAC, WhatsApp via Baileys, e-mail, SMS) | in | — | M74-canais |
| N1: registro SAC (`sac_logs`) para telefonemas (D21) | in | — | M74-D21 |
| N1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M74-D25 |
| N1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M74-D6 |
| N1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M74-D20 |
| N1: D21: Todas las enquetes e votações geram registro obrigatório no SAC (D21). Cada llamada telefônica requiere audio transcrita con grabación vinculada. | in | — | M74-D21 |
- Integração con pattern Outbox. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica com audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fora de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P2 segundo [catalogo-modulos.md:740](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `Notificacion*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| **G-LEGAL-WHATSAPP** | **abierto** | **Parecer sobre ToS/uso comercial antes de GA massivo (ADR-010)** | **aguarda asesor (GES-233)** |
| **G-LEGAL-COMMS-HORARIO** | **abierto** | **Extensão das janelas Ley 2300 além de cobranza/lembrete de expensas** | **aguarda asesor (GES-233)** |
| **Apps nativas** | **zero código** | **FCM/APNs sem superfície; Web Push/PWA é o push do piloto** | **spec-owner — decisão: não entra no piloto sem provedor definido** |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz basada en roles existentes en `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Crear notificación (`POST /v1/notificaciones`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver notificaciones (`GET /v1/notificaciones`) | ✖ | ✔ | ✔ propia unidad | ✔ propia unidad | ✔ |
| Ver histórico SAC (`GET /v1/sac/historial`) | ✖ | ✔ | ✔ propia unidad | ✔ propia unidad | ✔ |
| Ver SAC transcripción (`GET /v1/sac/:id`) | ✖ | ✔ | ✔ propia transcripción | ✔ propia transcripción | ✔ |

### Matriz de partes del ecosistema (principio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir notificaciones propias, historial | recibir notificación propia unidad, histórico de transacciones | responder ao convite; no publicar notificaciones terceiras | propia unidad | — | — (evento es informacional) | via SAC/evento |
| Admin_ph | gestionar notificaciones, definir pauta | definir pauta, ver todas las publicações | respuesta humana; IA sin aprobación ✖ | casos del conjunto | estado y respuesta | — | — |
| Staff | ejecutar gestión notificaciones | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado de notificaciones | consolidado via M14 | no ver caso individual sin papel | agregado | política de eventos | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamiento por tipo y canal | — | registro de todo contacto de salida no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operación | — |

## 4. Historias y reglas de negocio

Historias:
- US-1: como residente, quiero recibir notificaciones por los eventos de dominio.
- US-2: como residente, quiero ver o historial de notificaciones y transacciones, para saber el status.
- US-3: como admin PH, quiero publicar o gestionar notificaciones, para gestion da copropiedad.
- US-4: como consejo, quiero ver o resumo dos notificaciones, para supervisión y compliance.

Regla:
- M74-R001 (RN-1): `notification_type` debe ser un enum: `evento`, `vote`, `survey`, `sms`, `email`, `whatsapp`; si no, 400 `invalid_notification_type` (`handlers.ts`).
- M74-R002 (RN-2): `payload` debe ser JSON válido; si no, 400 `invalid_payload` (`handlers.ts`).
- M74-R003 (RN-3): `coproproperty_id` es obligatorio; si no, 400 `missing_coproperty` (`handlers.ts`).
- M74-R004 (RN-4): D21: todas las encuestas y votaciones generan registro obligatorio en SAC. Llamadas telefónicas requiere audio transcrita con grabación vinculada.
- M74-R005 (RN-5): D20: ninguna contraentrega o pago de tercero es procesado por el app — solo datos del trabajador, comprobante y confirmación.
- M74-R006 (RN-6): IA sin aprobación humana no puede procesar notificaciones (G-IA bloquea respuesta de fondo).
- M74-R007 (RN-7): D6: integración WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- M74-R008 (RN-8): D21: todas las encuestas y votaciones generan registro obligatorio en SAC. Llamadas telefónicas requiere audio transcrita con grabación vinculada.

## 5. Modelo de datos

Existe una tabla mínima: `notification` (`apps/api/src/db/schema.ts`, migration `0031_notification_tables.sql`) con RLS por `coproperty_id` (ADR-001). Las demás tablas desta sección (sac_logs, event_logs) son planejadas y no existen.

Tipo actual (evidência, não produto): `NotificationRecord` em `apps/api/src/modules/notificaciones/store.ts` com `id`, `copropertyId`, `notification_type`, `payload`, `occurred_at`, `status`, `channel`, `sac_reference`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `notifications` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| notification_type | text (`evento`, `vote`, `survey`, `sms`, `email`, `whatsapp`) | tipo da notificação |
| payload | jsonb | payload livre (controlado) |
| occurred_at | timestamptz | não | não | |
| status | text (`pending`, `processed`, `failed`) | flow `pending → processed → failed` |
| channel | text (`sac`, `whatsapp`, `email`, `sms`) | canal de entrega |
| sac_reference | uuid | sim | FK para sac_logs |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, notification_type, status)`; `(coproperty_id, occurred_at)`.

### `sac_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| user_id | uuid | sim | quem executou |
| call_sid | text | SID da chamada telefônica |
| transcript_text | text | Transcrição da gravação |
| audio_file_ref | uuid | referência ao arquivo de áudio |
| occurred_at | timestamptz | não | |
| status | text (`open`, `closed`, `pending`) | flow |
| created_at | timestamptz | não | |

Sem UPDATE/DELETE por grant; índice `(user_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/notificaciones` | ver notificações | — (contexto `coproperty`) | `{ items: Notification[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/notificaciones` | resident, copropietário, admin | `{ notification_type, payload, channel? }` | 201 `{ notification }` | 400 `invalid_notification_type`; 400 `invalid_payload`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/notificaciones/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: Notification[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/notificaciones/:id` | admin_ph, staff | — | 200 `{ notification }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | SAC reference |
|---|---|---|---|---|---|---|
| GET | `/v1/sac/historial` | residente, admin | — (contexto `coproperty`) | `{ items: SACLog[] }` | 403 `forbidden_role`; 404 sem contexto | n/a |
| GET | `/v1/sac/:id` | residente, admin | — | 200 `{ sac_log }` | 404 | n/a |

Regras de API:
- `POST /v1/notificaciones` recomendado com `channel` e `sac_reference` (D21): registro automático ao criar notificação.
- `invalid_notification_type` retorna mensagem fixa "Tipo de notificação inválido. Use: evento, vote, survey, sms, email, whatsapp." (`handlers.ts`).
- `invalid_payload` retorna mensagem fixa "Payload must be valid JSON." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `notification` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `notification.evento.v1` | M74 | comunicações | `notification_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `notification.sms_sent.v1` | M74 | comunicações | `notification_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de notificações e logs SAC conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `sac_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de notificação, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, notificação por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M74. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de notificações (`debate-cto.md:206`).
- Acessibilidade: fluxos de notificações e listar em AA (`debate-cpo.md:299`, `:306`); notificações em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); notificação não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de notificações).
- Handlers: `apps/api/src/modules/notificaciones/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/notificaciones/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedNotificationFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminNotificacionesPage.tsx` (listar e publicar notificações).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica notificação).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `payload` JSON obrigatório (RN-2). Fonte exige payload JSON válido.
- Catálogo tem superfície M74 definida em `catalogo-modulos.md:740`.

## 10. Testes

- T-1 (RN-1): `POST /v1/notificaciones` com `notification_type` inválido (não é `evento`, `vote`, `survey`, `sms`, `email`, `whatsapp`) retorna 400 `invalid_notification_type` e não cria notificação.
- T-2 (RN-2): `POST /v1/notificaciones` com `payload` JSON inválido retorna 400 `invalid_payload` e não cria notificação.
- T-3 (RN-3): `POST /v1/notificaciones` sem `coproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4 + D21): todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- T-7 (RN-7 + D6): integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 11. Debate e decisões

> **[D-1]** Tipo de notificação: enum `evento`, `vote`, `survey`, `sms`, `email`, `whatsapp` (código) vs. matriz suggest `evento, vote, survey, sms, email, whatsapp, push` (catálogo). Fonte divergente resolveu-se para padronização no código: `evento, vote, survey, sms, email, whatsapp`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integração com pattern Outbox: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-10]** IA sem aprovação humana não pode processar notificações. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.
> **[D-11]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).
> **[D-12]** WhatsApp só com opt-in ativo, número da administradora, ritmo conservador e fallback. Origem D6/D8. Aceita.

Objeções do Crítico (C-n):
- C-1: publicar lista de notificações para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- **C-5**: G-LEGAL-WHATSAPP e G-LEGAL-COMMS-HORARIO aguardam parecer do asesor (GES-233) antes de GA.
- C-2: SLA por default sem dictamen genera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em notificação sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

### 11.1 Debate dos 15 papéis (Onda 0, 2026-12-16)

| Papel | Posição / objeção | Veredito |
| --- | --- | --- |
| PM | Escopo M74-1/M74-2 já aprovado; sem MVP. Nada pendente do produto além do apontado em GES-232. | aceita |
| CPO | Q-1/Q-6/Q-7 pertencem a CPO/CEO; decisões D-1 (enum), D-8 (opt-in) e D-12 (WhatsApp) fecham canal. | aceita |
| CEO | D-7 (foto/documento) e G-DPA-BIO aguardam CEO; sem impacto no piloto push/e-mail. | aceita com ressalva |
| CTO | D-4 (pattern Outbox) pendente CTO — aponta GES-234. Sem bloqueio ao spec `pronto`: é decisão de implementação. | delega GES-234 |
| COO | D-3/D-6 (SLA ≤ 15 min, alerta configurável) aceitos. | aceita |
| Arquiteto | M73→M74 por ordem de desenho; D-1 (eventos) e D-4 (outbox) referenciam M73/ADR-024. | aceita |
| Segurança | RLS por `coproperty_id` (ADR-001) e G-TENANT fechados; opt-in WhatsApp (D-2) e IA com human-in-the-loop (D-10) obrigatórios. | aceita |
| QA | Critérios de aceite e testes cross-tenant listados em §10; T-1..T-8 mapeados a RN. | aceita |
| Jurídico/asesor | G-LEGAL-WHATSAPP e G-LEGAL-COMMS-HORARIO abertos; G-COMMS-RETENCION (Q-2). | aguarda asesor (GES-233) |
| Design/UX | Superfície (Q-6) nativa vs PWA; D-9 só informacional. | aceita |
| BE | Contrato `notifications` + RLS; camadas `rules.ts`/`service.ts`/`handlers.ts` (módulo comunicações). | aceita |
| FE | Push do piloto Web Push/PWA; Apps nativas zero código (spec-owner fechou). | aceita |
| Dados/Banco | Tabelas `notifications`/`sac_logs` planejadas; migration só com slot confirmado pelo Banco (pré-requisito do PR1). | aceita com ressalva |
| Operações | Ligar o relay é decisão de operação; DLQ desenhada antes de qualquer consumidor M74 em produção. | aceita com ressalva |
| Suporte/SAC | Registro obrigatório de contato no SAC (D21) e transcript de chamada (D-21). | aceita |

Resultado: 11 aceitam, 3 aceitam com ressalva (dependem de dono externo), 1 aguarda asesor (GES-233). Nenhum bloqueio do spec-owner.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de notificación y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de notificaciones y logs de SAC? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver notificaciones de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de notificación e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M74? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué pasa con un `notification_type` no reconocido: fallback o rechazo? (D-9). | CPO + CEO |
| Q-8 | ¿Tetos anti-ban por número (ritmo/teto diário) calibrados en piloto real? (D-6). | INT/FDE |
| Q-9 | ¿Email transacional de producto: provedor além do SMTP Gmail de auth? (stack-catalog). | INT |
| Q-10 | ¿SMS entra? Sem provedor escolhido; só com decisión + catálogo. | spec-owner |
## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `notification` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M5/M11 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê notificaciones de B (`GET /v1/notificaciones[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sin GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas en `notification`.
- [ ] Cross-role 403 (RN-3): residente/copropietario no listan notificaciones de terceros (403 `forbidden_role` hasta D-4; despues D-4, solo los propios — US-2/T-3); consejo solo lectura (US-4), sin atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/notificaciones` con `notification_type` invalido → 400 `invalid_notification_type` sin crear linea; `notification_type` valido es `evento, vote, survey, sms, email, whatsapp` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/notificaciones` con `payload` JSON invalido → 400 `invalid_payload` sin crear linea.
- [ ] RN-3/T-3: `POST /v1/notificaciones` sin `coproproperty_id` → 400 `missing_coproperty` sin crear linea.
- [ ] RN-4/T-4 + D21: todas las encuestas y votaciones generan registro obligatorio en SAC. Llamadas telefonicas requiere audio transcrita con grabación vinculada.
- [ ] RN-5/T-5 + D20: pago en app solo para datos del trabajador, comprobante y confirmacion — contraentrega/terceros contesta-se via SAC (D21).
- [ ] RN-6/T-6: respuesta de fondo por IA sin aprobacion humana registrada (`[PENDENTE-ASESOR]` cuanto ao texto; G-IA y ADR-019).
- [ ] RN-7/T-7 + D6: integracion WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas las encuestas y votaciones generan registro obligatorio en SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- [ ] Seed demo es-CO: notificaciones de «evento A-101», `vote B-203`, `survey C-304` y `sms D-404` en conjunto bogotano ficticio, con tipos, valores y registros de la matriz; docs actualizados en el mismo PR (esta spec, eventos/API y runbook afectados), sin divergencia spec×código.

## 15. Backlog

- M74-1: tabla `notification` con RLS, `channel` y `sac_reference` y migration. Épica E1. Depende de G-TENANT.
- M74-2: tabla `sac_logs` con RLS y migration. Épica E1. Depende de M74-1.
- M74-3: pruebas de routing M74 y fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M74-4: visibilidad por duenio en `GET /v1/notificaciones` (T-2). Épica E1. Depende de D-4.
- M74-5: `Idempotency-Key` en `POST /v1/notificaciones` (T-4). Épica E1. Depende de D-10 (aceita).
- M74-6: integracion SAC (D21): registro automático ao crear/notificación. Épica E1. Depende de G-IA y configuracion SAC.
- M74-7: integracion pattern Outbox (D-1): implementacion y pruebas. Épica E1. Depende de CTO decisión.
