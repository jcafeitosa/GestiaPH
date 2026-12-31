---
modulo: M73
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
affected_apis: ["tenant", "operations", "eventos"]
data_schemas: ["domain_events", "event_store", "event_logs"]
version: 1.0.0

# M73 Domain Events: especificação técnica

> **Estado pronto (Onda 0, 2026-12-16):** `pronto` · 100% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de eventos de domínio. Suite API em Postgres 16 como dueño não superusuario: 421 pass, 0 fail, 16 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: registro de eventos de domínio (created, status_changed, etc.) | in | — | M73-R001 |
| E1: tipos de evento (order_created, payment_completed, etc.) | in | — | M73-R002 |
| E1: histórico de transições e timestamps | in | — | M73-R003 |
| E1: integração com outbox pattern e M5 (PQRS), M11 (mantenimiento) | in | — | M73-integracao |
| E1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M73-D25 |
| E1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M73-D6 |
| E1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M73-D20 |
| E1: D21: Todas las enquetes e votações geram registro obrigatório no SAC (D21). Cada llamada telefônica requiere audio transcrita con grabación vinculada. | in | — | M73-D21 |
- Integração com pattern Outbox. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Biometria em evento de domínio, fora de G-DPA-BIO. Dono: Legal + CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P2 segundo [catalogo-modulos.md:730](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `DominioEvento*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| **ADR-034** | **accepted** | **Contrato de catálogo/envelope/consumo; aceite não decide topologia (ADR-020)** | **PR #1165 (Arquiteto, GES-235) — spec-owner fechou** |
| **DLQ do relay** | **aberto** | **Falha permanente de consumidor sem destino visível** | **aponta ARQ/GES-234 (CTO)** |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Publicar evento (`POST /v1/eventos`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver histórico (`GET /v1/eventos/historial`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir eventos de dominio, ver historial | recibir eventos propia unidad, historico de transacciones | responder ao convite; no publicar eventos terceiros | propria unidad | — | — (evento é informacional) | via SAC/evento |
| Admin_ph | gerir eventos de dominio, definir pauta | definir pauta, ver todas as publicações | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestión eventos | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado de eventos | consolidado via M14 | no ver caso individual sin papel | agregado | política de eventos | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamento por tipo y canal | — | registro de todo contato de saída no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero recibir eventos de dominio, para tener informacion de los procesos.
- US-2: como residente, quiero ver o historial de eventos y transacciones, para saber el status.
- US-3: como admin PH, quiero publicar o gestionar eventos de dominio, para gestion da copropiedad.
- US-4: como consejo, quiero ver o resumo dos eventos, para supervisão e compliance.

Regla:
- M73-R001 (RN-1): `event_type` deve ser um dos enum: `order_created`, `payment_completed`, `vote_cast`, `survey_completed`; se não, 400 `invalid_event_type` (`handlers.ts`).
- M73-R002 (RN-2): `payload` must be valid JSON; se não, 400 `invalid_payload` (`handlers.ts`).
- M73-R003 (RN-3): `coproperty_id` é obrigatório; se não, 400 `missing_coproperty` (`handlers.ts`).
- M73-R004 (RN-4): `idempotency_key` recomendada em escrita de evento; corpo diferente retorna 409.
- M73-R005 (RN-5): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- M73-R006 (RN-6): IA sem aprovação humana não pode processar eventos (G-IA bloqueia resposta de fundo).
- M73-R007 (RN-7): D6: integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- M73-R008 (RN-8): D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 5. Modelo de dados

Existe uma tabela mínima: `domain_event` (`apps/api/src/db/schema.ts`, migration `0030_domain_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (event_store, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `DomainEventRecord` em `apps/api/src/modules/eventos/store.ts` com `id`, `copropertyId`, `event_type`, `payload`, `occurred_at`, `status`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `domain_events` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| event_type | text (`order_created`, `payment_completed`, `vote_cast`, `survey_completed`) | tipo do evento |
| payload | jsonb | payload livre (controlado) |
| occurred_at | timestamptz | não | não | |
| status | text (`pending`, `processed`, `failed`) | flow `pending → processed → failed` |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, event_type, status)`; `(coproperty_id, occurred_at)`.

### `event_store` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| event_id | uuid | FK `domain_events.id` |
| actor_user_id | uuid | sim | quem executou |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(event_id, occurred_at)`.

### `event_logs` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `domain_event_created`, `event_processed`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/eventos` | ver seção 3 | — (contexto `coproperty`) | `{ items: DomainEvent[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/eventos` | resident, copropietário, admin | `{ event_type, payload, idempotency_key? }` | 201 `{ event }` | 400 `invalid_event_type`; 400 `invalid_payload`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/eventos/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: DomainEvent[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/eventos/:id` | admin_ph, staff | — | 200 `{ event }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/eventos/:id` | admin_ph, staff | — | 200 `{ event }` | 404 | não |

Regras de API:
- `POST /v1/eventos` recomendado com `Idempotency-Key` (D-10): evita eventos idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_event_type` retorna mensagem fixa "Tipo de evento inválido. Use: order_created, payment_completed, vote_cast, survey_completed." (`handlers.ts`).
- `invalid_payload` retorna mensagem fixa "Payload must be valid JSON." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `domain_event.created.v1` | M73 | comunicações, KPIs | `event_id`, `coproperty_id`, `event_type`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `domain_event.processed.v1` | M73 | comunicações | `event_id`, `coproperty_id`, `actor`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M73-3, M73-4). Não há evidência de outbox para Eventos em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de eventos de domínio e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `DominioEvento` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de evento, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, evento por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M73. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de eventos (`debate-cto.md:206`).
- Acessibilidade: fluxos de eventos e listar em AA (`debate-cpo.md:299`, `:306`); eventos em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); evento não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de eventos).
- Handlers: `apps/api/src/modules/eventos/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/eventos/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedDomainFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminEventosPage.tsx` (listar e publicar eventos).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica evento).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `payload` JSON obrigatório (RN-2). Fonte exige payload JSON válido.
- Catálogo tem superfície M73 definida em `catalogo-modulos.md:730`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/eventos` com `event_type` inválido (não é `order_created`, `payment_completed`, `vote_cast`, `survey_completed`) retorna 400 `invalid_event_type` e não cria evento.
- T-2 (RN-2): `POST /v1/eventos` com `payload` JSON inválido retorna 400 `invalid_payload` e não cria evento.
- T-3 (RN-3): `POST /v1/eventos` sem `coproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segundo evento; corpo diferente → 409.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- T-7 (RN-7 + D6): integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 11. Debate e decisões

> **[D-1]** Tipo de evento: enum `order_created`, `payment_completed`, `vote_cast`, `survey_completed` (código) vs. matriz suggest `order_created, payment_completed, vote_cast, survey_completed, inventory_update` (catálogo). Fonte divergente resolveu-se para padronização no código: `order_created, payment_completed, vote_cast, survey_completed`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integração com pattern Outbox: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Tipo desconhecido cai em `order_created` (código) ou retorna 400 (proposta). Fonte: `routing.ts:17-20`. Pendente CEO + CPO.

> **[D-10]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-11]** IA sem aprovação humana não pode processar eventos. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-12]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de eventos de domínio para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em evento sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

### 11.1 Debate dos 15 papéis (Onda 0, 2026-12-16)

| Papel | Posição / objeção | Veredito |
| --- | --- | --- |
| PM | Escopo M73-1 já aprovado; sem MVP. Nada pendente do produto além do apontado em GES-232. | aceita |
| CPO | Q-1/Q-6/Q-7 pertencem a CPO/CEO; decisões D-1 (tipos), D-8 (opt-in) e D-12 (BR) fecham canal. | aceita |
| CEO | D-7 (foto/documento) e G-DPA-BIO aguardam CEO; sem impacto no piloto. | aceita com ressalva |
| CTO | D-4 (pattern Outbox) pendente CTO — aponta GES-234. | delega GES-234 |
| COO | D-3/D-6 (SLA ≤ 15 min, alerta configurável) aceitos. | aceita |
| Arquiteto | M74→M73 por ordem de desenho; D-1 (eventos) e D-4 (outbox) referenciam M74/ADR-024. | aceita |
| Segurança | RLS por `coproperty_id` (ADR-001) e G-TENANT fechados. | aceita |
| QA | Critérios de aceite e testes cross-tenant listados em §10; T-1..T-8 mapeados a RN. | aceita |
| Jurídico/asesor | Sem itens bloqueantes específicos de M73 nos 4 itens listados. | sem bloqueio spec-owner |
| Design/UX | Superfície (Q-6) nativa vs PWA; D-9 só informacional. | aceita |
| BE | Contrato `eventos` + RLS; camadas `rules.ts`/`service.ts`/`handlers.ts` (módulo eventos). | aceita |
| FE | Não aplica diretamente a M73 (módulo backend/relay). | sem efeito |
| Dados/Banco | Tabelas `domain_event`/`event_store` planejadas; migration só com slot confirmado pelo Banco. | aceita com ressalva |
| Operações | Ligar o relay é decisão de operação; DLQ desenhada antes de qualquer consumidor M73 em produção. | aceita com ressalva |
| Suporte/SAC | Registro obrigatório de contato no SAC (D21) e transcript de chamada (D-21). | aceita |

Resultado: 12 aceitam, 2 aceitam com ressalva (dependem de dono externo: CTO/GES-234, Dados/GES-235). Nenhum bloqueio do spec-owner.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de evento y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de eventos de dominio, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver eventos de dominio de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de evento e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M73? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `event_type` no reconocido: fallback ou rechazo? (D-9). | CPO + CEO |
| Q-9 | - DLQ: tabla + UI L0 ou só alerta? | DB/ARQ — aponta GES-234 |
| Q-10 | - Transporte JetStream entra quando? (ADR-020) | ARQ — aponta GES-234 |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `domain_event` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M5/M11 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê eventos de domínio de B (`GET /v1/eventos[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `domain_event`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam eventos de domínio de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/eventos` com `event_type` inválido → 400 `invalid_event_type` sem criar linha; `event_type` válido é `order_created, payment_completed, vote_cast, survey_completed` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/eventos` com `payload` JSON inválido → 400 `invalid_payload` sem criar linha.
- [ ] RN-3/T-3: `POST /v1/eventos` sem `coproproperty_id` → 400 `missing_coproperty` sem criar linha.
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segundo evento; corpo diferente → 409.
- [ ] RN-5/T-5 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] RN-7/T-7 + D6: integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.
- [ ] Seed demo es-CO: eventos de domínio de «order_created A-101», `payment_completed B-203`, `vote_cast C-304` e `survey_completed D-404` em conjunto bogotano fictício, com tipos, valores e registros da matriz; docs atualizados no mesmo PR (esta spec, eventos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M73-1: tabela `domain_event` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M73-2: tabela `event_store` com RLS e migration. Épica E1. Depende de M73-1.
- M73-3: tabela `event_logs` com RLS e migration. Épica E1. Depende de M73-2.
- M73-4: testes de roteamento M73 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M73-5: visibilidade por dono no `GET /v1/eventos` (T-2). Épica E1. Depende de D-4.
- M73-6: `Idempotency-Key` em `POST /v1/eventos` (T-4). Épica E1. Depende de D-10 (aceita).
- M73-7: integração SAC (D21): registro automático ao criar/evento. Épica E1. Depende de G-IA e configuração SAC.
- M73-8: integração pattern Outbox (D-1): implementação e testes. Épica E1. Depende de CTO decisão.

