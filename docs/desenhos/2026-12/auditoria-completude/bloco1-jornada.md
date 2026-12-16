# Bloco 1 — Jornada básica: M3 portería/visitantes, M4 encomendas, M5 PQRS, M6 comunicados

Auditoria somente leitura do código local em `~/workspace/GestiaPH`, em 2026-12-16.

> **Caveat de snapshot (importante):** o clone local **não está na `main` atual**. Está na branch
> `org2c/sd-arquivo-revisao`, commit `752e49da` ("docs(sd): archive revisao (88 docs) with link rewrite"),
> com journal de migrations até `0108` (`apps/api/db/migrations/0108_fix_rls_policies_to_app_role.sql`).
> A `main` de 2026-12-16 já passou do slot 0150. Portanto tudo abaixo é evidência **deste snapshot**
> (arquivos de 2026-12-12) e precisa ser revalidado contra a `main` antes de virar backlog — em especial
> M6, cujo consumidor de notificações pode ter landado depois (PR #734, fora deste snapshot).

## Resumo executivo

| Módulo | Tabela | Rotas | Contrato | Tela | Seed | Testes | Veredito da jornada |
|---|---|---|---|---|---|---|---|
| M3 Portería/visitantes | `visitor_log` (4 colunas) | só `GET` | sim, leitura | sim, só leitura | sim (20) | indiretos | **Vitrine**: porteiro vê lista semeada, não registra ninguém |
| M4 Encomendas | `parcel` (4 colunas) | só `GET` | sim, leitura | sim, só leitura | sim (4) | indiretos | **Vitrine**: ninguém recebe nem entrega encomenda pelo sistema |
| M5 PQRS | `pqrs` + `work_task.pqrs_id` | GET/POST/PATCH + work-task | sim, completo | residente cria; admin lista/detalha | sim (11) | fortes | **Quase fecha**: residente cria e recebe radicado, mas não acompanha (sem coluna de solicitante) |
| M6 Comunicados | `announcement` + `processed_event` | GET/POST | sim, completo | **nenhuma** | **nenhum** | fortes (backend) | **Backend órfão**: API pronta e testada, zero UI, zero entrega |

Padrão do bloco: a jornada básica está invertida — onde há tela (M3/M4) não há escrita; onde há
escrita boa (M6) não há tela; onde há os dois (M5) falta o vínculo com quem pediu.

## M74 (notificações) — estado transversal

Não existe módulo M74 neste snapshot: nenhum diretório `notifications`, nenhuma ocorrência de
"whatsapp"/"baileys" em `apps/`+`packages/` (busca vazia), e o que há é:

- `push_subscription` (`apps/api/src/db/schema.ts:569`) + rotas `GET /v1/push/vapid-public-key`,
  `POST|DELETE /v1/push/subscriptions` (`apps/api/src/app.ts:707-709`, handlers em `apps/api/src/push/handlers.ts`);
- `WebPushProvider` (`apps/api/src/push/web-push-provider.ts:28`) **órfão**: nenhum chamador fora de testes;
- outbox `event_store` (`apps/api/src/events/`) com relay, mas **nenhum consumidor de domínio**:
  o próprio código admite em `apps/api/src/modules/communications/store.ts:137-138` —
  "No consumer exists in PR 1; the function is here so the table and its RLS are exercised."

Consequência por módulo: M3/M4/M5 nem emitem evento (dependência futura, hoje invisível);
M6 emite evento para o vazio (dependência já desenhada e bloqueada).

---

## M3 — Portería / visitantes

- **Tabelas:** `visitor_log` em `apps/api/src/db/schema.ts:1140` — só `id`, `coproperty_id`,
  `visitor_name`, `checked_in_at`, PK composta e RLS via `copropertyIsolation`. Não há unidade de
  destino, documento, anfitrião, foto, placa, `checked_out_at` nem status. Tabelas vizinhas de
  portería: `security_incident` (`schema.ts:1097`, com escrita) e `edge_events`/`cameras`.
- **Rotas:** uma só — `GET /v1/porteria/visitors` (`apps/api/src/app.ts:504`,
  `handleListVisitors` em `apps/api/src/modules/operations/handlers.ts:704`, papéis `porteria`/`admin_ph`).
  **Não existe POST/PATCH**: a única escrita em `visitorLog` no repo é o seed
  (`apps/api/src/modules/operations/store.ts:998`) e testes de isolamento.
  Adjacente: `POST /v1/access/doors/:id/unlock` (`apps/api/src/access/door-unlock-handlers.ts`, M12),
  que o próprio `app.ts:282` descreve como "no MQTT publish yet".
- **Contratos:** `visitorLogSchema`/`visitorsListSchema` em `packages/contracts/src/operations.ts`
  (só leitura; nenhum schema de criação). OpenAPI expõe `/v1/porteria/visitors` (`docs/api/openapi.json`).
- **Telas:** `apps/web/src/features/porteria/pages/PorteriaPage.tsx` (540 linhas, rota `/porteria` em
  `apps/web/src/features/porteria/routes.ts`) — KPIs, gráfico por hora e tabela de visitantes via
  `fetchVisitors()` (`apps/web/src/api/operations.ts`). É leitura pura: o único formulário da página
  é o de novidade/incidente (`createSecurityIncident`). Residente não tem tela de pré-autorizar visita.
- **Seed:** 20 visitantes (5 nomes × 4 horários) em `seedOperationsFixtures`
  (`apps/api/src/modules/operations/store.ts:983-998`), registrado em `apps/api/src/db/seed/index.ts:41-43`.
  Fora do padrão novo `seed/modules/` (não há `seed/modules/porteria.ts`).
- **Testes:** nenhum teste dedicado a visitantes; cobertura só indireta —
  `apps/api/src/modules/operations/tenant-isolation.test.ts`, `apps/api/src/tenant/cross-tenant-probes-g3.test.ts`
  e contrato em `operations-contract.test.ts` (13 testes do módulo operations como um todo).
- **Dependência de M74:** total e ainda não desenhada no código — sem escrita não há evento
  "visitante chegou" para notificar o residente; a jornada real (porteiro anuncia → residente autoriza)
  depende de M74 + canal em tempo real, nenhum dos dois presente.
- **Lacuna da jornada:** o porteiro não consegue registrar entrada nem saída; a tela mostra para
  sempre os 20 visitantes do seed. É o módulo mais "demo" do bloco.
- **Menor fatia executável seguinte:** escrita mínima sem M74 — migration aditiva em `visitor_log`
  (`unit_id` FK composta, `document_id` opcional, `checked_out_at`), `POST /v1/porteria/visitors` +
  `PATCH /:id/check-out` com contrato de criação em `packages/contracts/src/operations.ts`, formulário
  na aba existente da `PorteriaPage.tsx` e teste HTTP + cross-tenant. Notificação ao residente fica
  para quando o M74 existir (emitir evento no outbox já nesta fatia, sem consumidor).

## M4 — Encomendas (correspondencia/paquetes)

- **Tabelas:** `parcel` em `apps/api/src/db/schema.ts:1154` — só `id`, `coproperty_id`,
  `recipient_unit` (**texto livre**, sem FK para `units`), `received_at`. Sem status, transportadora,
  foto, código de retirada, `delivered_at`, quem recebeu/entregou. Como não há status, "pendente"
  é simplesmente "tudo que existe na tabela".
- **Rotas:** uma só — `GET /v1/parcels/pending` (`apps/api/src/app.ts:507`,
  `handleListParcels` em `handlers.ts:717`, papéis `porteria`/`admin_ph`). Sem POST de recebimento
  nem PATCH de entrega; escrita só no seed (`store.ts:1011`) e em testes.
- **Contratos:** `parcelPendingSchema`/`parcelsPendingListSchema` em
  `packages/contracts/src/operations.ts` (só leitura).
- **Telas:** aba de encomendas na mesma `PorteriaPage.tsx` (KPI + gráfico por unidade + tabela,
  via `fetchParcels()`), leitura pura. Residente não vê suas encomendas em nenhuma tela.
- **Seed:** 4 encomendas (`pkg-001`…`pkg-004`, unidades "1204"/"902"/"705"/"1101") em
  `store.ts:1000-1011`, mesmo registro de seed do M3.
- **Testes:** nenhum dedicado; indiretos em `tenant-isolation.test.ts`,
  `apps/api/src/tenant/cross-tenant-probes-g1.test.ts` e `operations-contract.test.ts`.
- **Dependência de M74:** é o caso de uso clássico de notificação ("sua encomenda chegou"), mas hoje
  nem o fato gerador existe: sem POST de recebimento, não há evento para o M74 consumir.
- **Lacuna da jornada:** porteiro não registra recebimento, residente não é avisado nem confirma
  retirada, e a lista de "pendentes" nunca esvazia. Jornada 0% operável fora do seed.
- **Menor fatia executável seguinte:** migration aditiva (`unit_id` FK composta substituindo o texto
  livre, `status` received/delivered, `delivered_at`, `received_by`/`delivered_to`), `POST /v1/parcels`
  + `PATCH /v1/parcels/:id/deliver`, formulário + botão de entrega na aba existente, e leitura do
  residente escopada à própria unidade (possível só depois do `unit_id`). Emitir evento de outbox
  no recebimento para o futuro M74.

## M5 — PQRS

- **Tabelas:** `pqrs` em `apps/api/src/db/schema.ts:978` — `id` por sequência, `radicado_number`
  único por copropiedad (atribuído sob advisory lock, `store.ts:309-316`), `subject`, `type_code`,
  `routed_to` ∈ {M5,M11,M21,M25,M33}, `status` ∈ {open,in_progress,closed}, `created_at`, RLS.
  **Falta o solicitante** (nenhuma coluna de usuário/unidade), descrição longa, anexos, SLA/prazo,
  resposta e histórico. Integração real: `work_task.pqrs_id` (`schema.ts:1070`, FK composta +
  índice único parcial, migration 0105) — PQRS de manutenção vira tarefa única.
- **Rotas:** as mais completas do bloco (`apps/api/src/app.ts:467-475`): `GET|POST /v1/pqrs`,
  `GET /v1/pqrs/:id`, `PATCH /v1/pqrs/:id/status` (transições validadas em
  `apps/api/src/modules/operations/pqrs-status.ts`), `POST /v1/pqrs/:id/work-task`.
  Criação: `admin_ph`/`residente`/`copropietario`, roteamento por tipo + heurística de assunto
  (`apps/api/src/modules/operations/routing.ts`). Leitura restrita a
  `admin_ph`/`staff`/`presidente_consejo`/`consejero` — **residente não lê nem a própria PQRS**,
  decisão documentada em `handlers.ts:43-46` (sem coluna de solicitante, não dá para escopar;
  aguarda decisão D-4).
- **Contratos:** completos em `packages/contracts/src/operations.ts` — `pqrsSchema`,
  `pqrsCreateBodySchema` (9 códigos `PQRS-*`), `pqrsDetailSchema`, `pqrsStatusBodySchema`.
- **Telas:** residente cria em `apps/web/src/features/residente/pages/ResidentePage.tsx`
  (formulário + radicado de sucesso, `apps/web/src/features/residente/api.ts:39`,
  `components/PqrsSuccessStatus.tsx`); administração lista/filtra/exporta CSV/cria em
  `apps/web/src/features/administracion/pages/AdminPage.tsx` e detalha/muda status em
  `PqrsDetailPage.tsx` (rota `/admin/pqrs/:id`). Falta: "minhas PQRS" do residente e qualquer
  campo de resposta ao solicitante.
- **Seed:** 11 PQRS com radicados 1–11 (`PQRS_FIXTURES`, `store.ts:804-816`), mesmo
  `seedOperationsFixtures`. Observação: fixtures usam códigos `PQRS-CON` que o contrato de criação
  não aceita — seed e API divergem nos tipos.
- **Testes:** os mais fortes do bloco — `pqrs.test.ts` (21), `pqrs-status.test.ts`,
  `routing.test.ts` (4), `work-task-pqrs-source.test.ts` (11), `operations-contract.test.ts` (13),
  probes cross-tenant g2. Sem e2e de jornada PQRS (`e2e/` só tem login/a11y/dashboards).
- **Dependência de M74:** nenhuma emissão de evento ao criar/mudar status; residente não é avisado
  de andamento nem de fechamento. Hoje isso é mascarado porque ele também não tem onde consultar.
- **Lacuna da jornada:** buraco no meio — cria e recebe radicado, depois silêncio: sem acompanhamento,
  sem resposta, sem prazo legal visível. Para a administração, falta responder (só muda status).
- **Menor fatia executável seguinte:** fechar o loop do residente sem M74 — migration aditiva
  `requester_user_id` (+ `unit_id` opcional) preenchida no POST a partir da sessão, leitura escopada
  (`GET /v1/pqrs?mine=1` ou liberar `GET /:id` ao dono), seção "Mis PQRS" na `ResidentePage.tsx`
  reusando `pqrsListSchema`, e backfill nulo para as 11 do seed. É a fatia de maior valor do bloco:
  destrava a decisão D-4 já registrada no código.

## M6 — Comunicados (comunicaciones)

- **Tabelas:** `announcement` em `apps/api/src/db/schema.ts:1944` — bem modelada: `layer`
  (informativo/urgente/crisis/asamblea/patrocinio), título/corpo com limites, `audience` jsonb
  (conjunto/torre/unidad), categoria+justificativa de crise, `created_by`, `published_at`,
  idempotency key única por copropiedad, RLS. Mais `processed_event` (`schema.ts:1984`),
  idempotência de consumidor do outbox. Sem leitura/confirmação (`read_at`), sem agendamento
  exposto, sem anexo.
- **Rotas:** `GET|POST /v1/communications/announcements` (`apps/api/src/app.ts:476-477`,
  `apps/api/src/modules/communications/handlers.ts`) — POST com `Idempotency-Key` obrigatória,
  gate de papel por camada (crise só admin), replay retorna 200; GET para qualquer membro,
  não-gestores só veem publicados. Publicação grava evento `NOTICE_PUBLISHED_EVENT` no outbox
  na mesma transação (`apps/api/src/modules/communications/store.ts:92-113`), payload só com IDs.
  Camadas `asamblea`/`patrocinio` existem no check do banco mas o contrato aceita só 3
  ("PR 1 accepts informativo, urgente and crisis only", `packages/contracts/src/communications.ts`).
- **Contratos:** completos e fiéis em `packages/contracts/src/communications.ts`
  (`announcementCreateBodySchema`, audiência discriminada, record/list). OpenAPI expõe a rota.
- **Telas:** **nenhuma**. Busca por `announcements`/`comunicado` em `apps/web/src` só encontra
  mock de agentes (`features/agentes/mock-data.ts`) e texto de documentos. Nem admin publica,
  nem residente lê — apesar de a API estar pronta. (A intranet, `features/intranet/` +
  `/v1/intranet/posts`, é outro módulo e não consome `announcement`.)
- **Seed:** **nenhum** — não há módulo de seed de comunicados nem fixture em `store.ts` de
  communications; demo nasce vazia mesmo se a tela existisse.
- **Testes:** backend forte — `announcement-rules.test.ts` (17), `announcements-http.test.ts` (14),
  `announcements-rls.test.ts` (7). Zero teste de UI (não há UI).
- **Dependência de M74:** é o módulo **bloqueado** pelo M74 por desenho: o evento de publicação
  vai para o outbox e ninguém consome (`store.ts:137-138`); `WebPushProvider` existe órfão e
  WhatsApp é zero código. Comunicado "urgente/crisis" sem entrega ativa é só uma linha no banco.
- **Lacuna da jornada:** total na ponta do usuário — funcionalidade invisível. É o inverso de M3/M4:
  backend de produção, produto inexistente.
- **Menor fatia executável seguinte:** só frontend + seed, zero backend/migration — tela de
  publicação na administração (formulário com camada/audiência, gerando `Idempotency-Key`) e lista
  de comunicados para o residente, consumindo os contratos já publicados de
  `@gestiaph/contracts/communications`, mais seed de 3–4 comunicados em `seed/modules/`.
  A entrega push/WhatsApp fica como fatia seguinte, dependente do consumidor M74 do evento já emitido.

---

## Ordem sugerida das fatias (menor esforço → maior valor de jornada)

1. **M6 tela + seed** — só frontend, API e contrato prontos; torna visível o que já existe.
2. **M5 solicitante + "minhas PQRS"** — 1 migration aditiva; fecha o loop do residente e resolve a D-4 pendente no código.
3. **M4 recebimento/entrega** — migration + 2 rotas + formulário na aba existente; primeira operação real de portería.
4. **M3 check-in/check-out** — idem; pode compartilhar o PR de portería com M4, mas são tabelas e jornadas distintas.

Transversal: M3/M4/M5 devem emitir evento de outbox já nas fatias acima (padrão que M6 já segue em
`communications/store.ts`), para o M74 nascer com produtores prontos em vez de exigir retrabalho.
Nenhuma fatia acima depende do M74 para entregar valor; todas ficam melhores quando ele existir.

## Método

Leitura direta de `apps/api/src/db/schema.ts`, `apps/api/src/app.ts`,
`apps/api/src/modules/{operations,communications}/`, `apps/api/src/push/`, `apps/api/src/access/`,
`packages/contracts/src/{operations,communications,access}.ts`,
`apps/web/src/features/{porteria,residente,administracion}/`, `apps/api/src/db/seed/` e contagem de
testes por arquivo. Nenhum arquivo do repositório foi alterado; testes não foram executados
(auditoria de evidência, não de comportamento em runtime).
