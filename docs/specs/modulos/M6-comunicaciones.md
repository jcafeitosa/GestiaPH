# M6 Comunicaciones: especificação técnica

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `parcial`. PR 1 (avisos sobre o event store, backend) implementada: tabelas `announcement` e `processed_event` com RLS, rotas `/v1/communications/announcements`, evento `communications.notice.published.v1`. Sem envio por nenhum canal, contrato só do aviso (`packages/contracts/src/communications.ts`), sem UI, sem recibos de entrega (detalhe em §9).
Status de preparação: `bloqueado`. Decisões do CEO de 2026-12-10 e 2026-12-11 aplicadas: D-1, D-7 e D-9 `decidida`; D-2, D-3, D-4, D-5, D-6 e D-8 `decidida-provisoria` (confirmar com asesor, CTO ou CTO/CFO conforme §11). Bloqueio restante: confirmações do asesor (D-2, D-3, D-5, D-8), do CTO (D-6, G-NATS-BUN, aceite do ADR-020) e do CTO/CFO (D-4), mais os gates abertos da seção 2.

Esta especificação não é parecer jurídico. Regras de Ley 2300, retenção e uso do WhatsApp ficam `[PENDENTE-ASESOR]`.

## 1. Escopo

Entra: avisos e circulares do conjunto em quatro canais (in-app, push, e-mail, WhatsApp), com entrega rastreada, preferências de contato, horário de contato e recibo de leitura. Camadas de mensagem: informativo, urgente, crise, assembleia, patrocínio (`docs/product/modulo-comunicaciones-conjunto.md`, "Capas de mensaje").

Não entra (módulo dono ou gate): chat humano em tempo real (M33), inbox multicanal com IA (M19), mídia indoor (M20), publicidade paga (M29), cobrança e cartera (M8, que apenas produz eventos), assembleias (M10), MQTT de dispositivos (G-MQTT-DISPOSITIVOS, fora de M6), copy pública sem aprovação (G-LEGAL-MKT, RN-8).

Público: administração (P-ADM), presidente ou consejo (P-COP), residentes (P-RES). P-AUTO e P-OTR aparecem no perfil do produto, mas a definição não foi localizada no mesmo documento (Q-6).

Épica: E1 (avisos in-app e outbox) e E2 (push, horário, WhatsApp, e-mail). Fonte: `docs/programa/catalogo-modulos.md` (M6, P0, E1–E2). Conflito de IDs resolvido por D-9 (`decidida`).

## 2. Bloqueios

| Gate | Estado | Efeito em M6 | Evidência |
| --- | --- | --- | --- |
| G-COMMS-PLATFORM | `propuesto` | Nenhum envio antes de outbox, envelope versionado, consumidores idempotentes e preferências/horário aplicados. Liberação de código só em E0 | `docs/programa/critico-consolidado.md:71`; ADR-020 status `proposed` no frontmatter (`docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:3`); o texto "accepted" que existia na linha 44 já foi removido do ADR (D-1 `decidida`: status vigente é `proposed`; aceite formal segue com o CEO via este gate) |
| G-COMMS-EMAIL-SMS | `abierto` | Sem provedor de e-mail de comunicações nem de SMS (o SMTP de auth não conta, ver evidência). Bloqueia CM-5. O urgente sai sem SMS e sem promessa de fallback SMS até este gate fechar (D-4, provisório, confirmar com CTO/CFO) | `critico-consolidado.md:72`; `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:201-215` (§13); `docs/engineering/stack-catalog.md:122` lista nodemailer com SMTP Gmail, mas só para o e-mail transacional de verificação de auth (`apps/api/src/auth/email-sender.ts`, atrás de `EmailSender`); isso não é canal de comunicações (sem template aprovado, preferência, opt-out, recibo nem limite por conjunto). Não há provedor de e-mail de comunicações nem de SMS no catálogo; M6-7 só pode reusar `EmailSender` após este gate |
| G-LEGAL-COMMS-HORARIO | `abierto` | Avisos de crise (`crisis`) e franjas fora de cobrança. Bloqueia GA de CM-3 até o dictamen. Desenho provisório: janela mais restritiva por jurisdição em todos os canais externos (D-2, provisório, confirmar com asesor) | `critico-consolidado.md:73`; `docs/programa/gates/cluster-juridico-privacidade.md:30`; conflito com `plataforma-comunicaciones-notificaciones-eventos.md:140-141` ("Aplicado no desenho (ADR-019)") (D-2) |
| G-COMMS-RETENCION | `abierto` | Sem prazo de retenção legal. Retenção configurável por tenant e purga automática desativada (D-5, provisório, confirmar com asesor). Bloqueia GA de CM-2 até validação jurídica | `critico-consolidado.md:74`; `cluster-juridico-privacidade.md:31` |
| G-LEGAL-WHATSAPP | `abierto` | ToS Meta para cliente não oficial, Habeas opt-in e runbook de sessão. Bloqueia CM-4 e a promessa "WhatsApp incluido" no MSA | `critico-consolidado.md:47`; `cluster-juridico-privacidade.md:29`; `docs/architecture/adr/ADR-010-whatsapp-baileys.md` |
| G-TENANT | `cumplido` | RLS por `coproperty_id` existe e o job `tenant-rls` é exigido em `main` (CEO 2026-12-11, ADR-036). Não bloqueia E1; pendências de teste A→B listadas no pedido de reavaliação | `docs/programa/gates/decisoes-autonomas.md:19`; `apps/api/db/migrations/0094_m6_announcements.sql` |
| G-LEGAL-PQRS | `abierto` | Bloqueia M6-9 (confirmação de PQRS ao residente, US-10, RN-13) | `critico-consolidado.md:26`; E1 depende dele em `:100`; `decisoes-autonomas.md:43` |
| G-OPS | `en progreso` | Runbook de crise (GAP-23) e SLA de portería. Entra no modo `crisis` | `critico-consolidado.md:29`; `docs/ops/playbook-comunicacion-crisis-ph.md` |
| G-LEGAL-MKT | `en progreso` | Copy de avisos sem claim normativo. Copy interina vencida em `docs/product/copy-marketing-interino-es-co.md` (`valid_until` 2026-03-31) | `critico-consolidado.md:23` |
| G-WA-TEMPLATE | `pendente` (só na spec §13) | Template de WhatsApp fora da janela de sessão | `plataforma-comunicaciones-notificaciones-eventos.md:209`. Não consta em `critico-consolidado.md` |
| G-ADS | `abierto` (escopo sobre M6 não demonstrado no registro) | Patrocínio pago em M6 só após G-ADS (M29 D-2 `decidida`: G-ADS cobre todo patrocínio pago em M6, M28 e M30) | `docs/programa/decisoes-ceo-2026-12-10.tsv` (M29 D-2); `critico-consolidado.md:64`; `debate-cco.md:52` |
| G-COMMS-LIMITES | `pendente` (só na spec §13) | Limites numéricos por conjunto e canal (sem valor em fonte) | `plataforma-comunicaciones-notificaciones-eventos.md:208` |
| G-NATS-BUN, G-NATS-DURABILIDADE, G-NATS-TENANCY, G-MQTT-DISPOSITIVOS | `pendente` (só na spec §13) | Compatibilidade do cliente NATS com Bun 1.4.5, durabilidade do broker, tenancy NATS, protocolo MQTT | `plataforma-comunicaciones-notificaciones-eventos.md:210-213` |

Liberação: nenhum código de envio de comunicação antes de G-COMMS-PLATFORM (a PR 1 só publica avisos e grava o evento; nada é enviado) (D-1 `decidida`: ADR-020 segue `proposed` até aceite do CEO). Desenvolvimento em ambiente de teste com dados sintéticos pode começar em CM-0 (outbox e relay) depois de G-NATS-BUN. Código de relay só após teste de publish, consume, ack e reconexão de `@nats-io/jetstream` sob Bun 1.4.5; se falhar, serviço dedicado em Node >= 22 (D-6, provisório, confirmar com CTO).

Siglas: CM-0 a CM-5 são os slices de `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §12 (linhas 192-197): CM-0 outbox, relay e envelope; CM-1 consumidor, `notification_request` e `in_app`; CM-2 push e `delivery_attempt`; CM-3 horário, opt-in e templates; CM-4 WhatsApp; CM-5 e-mail e SMS. Mapa para o backlog: CM-0 = M6-1, CM-1 = M6-3, CM-2 = M6-4, CM-3 = M6-5, CM-4 = M6-6, CM-5 = M6-7. E0 é a Épica E0 de `critico-consolidado.md:15` e `:99`.

## 3. Atores e permissões

Matriz planejada. Os perfis do produto (P-ADM, P-COP, P-AUTO, P-RES, P-OTR) ainda não têm mapeamento para os papéis de código (`apps/api/src/auth/roles.ts:6-20`). Esse mapeamento é Q-6.

| Ação | P-ADM | P-COP | P-RES | P-AUTO / P-OTR |
| --- | --- | --- | --- | --- |
| Publicar aviso informativo | ✔ | ✔ | ✖ | ✖ |
| Publicar aviso urgente | ✔ | ✔ | ✖ | ✖ |
| Disparar modo `crisis` | ✔ com categoria, justificativa e aprovador registrado (RN-6; D-2, D-3) | ✖ | ✖ | ✖ |
| Publicar patrocínio | ✔ só em capa `patrocinio`, fora de avisos críticos (RN-10) | ✖ | ✖ | ✖ |
| Ler avisos do conjunto | ✔ | ✔ | ✔ | ✔ |
| Marcar leitura própria | ✔ | ✔ | ✔ | ✔ |
| Gerir próprias preferências de canal | ✔ | ✔ | ✔ própria persona | ✔ própria persona |
| Ver recibos de entrega do aviso | ✔ | ✔ | ✖ | ✖ |
| Iniciar sessão WhatsApp (QR) | ✔ | ✖ | ✖ | ✖ |

Regra de tenant: todo perfil só lê avisos e recibos do próprio `coproperty_id`. Nenhum papel atravessa conjuntos sem papel de empresa administradora (Q-6).

## 4. Histórias e regras de negócio

- US-1: como P-ADM, quero publicar um aviso para todo o conjunto, uma torre ou uma unidade, para informar a comunidade.
- US-2: como P-COP, quero publicar uma circular em nome do consejo, para comunicar decisões aprovadas.
- US-3: como residente, quero ver os avisos do meu conjunto no feed e marcar leitura, para ter registro do que li.
- US-4: como residente, quero escolher ou cancelar canais (push, e-mail, WhatsApp), para controlar como sou contatado.
- US-5: como P-ADM, quero enviar um aviso urgente com push prioritário, para chegar rápido a quem precisa.
- US-6: como P-ADM, quero ver recibo de entrega por canal, para saber quem recebeu.
- US-7: como sistema, quero reenviar sem duplicar, para não gerar mensagens repetidas após falha.
- US-8: como P-ADM, quero disparar um aviso de crise, para emergências (incêndio, evacuação), com justificativa registrada.
- US-9 (CM-4): como residente com WhatsApp autorizado, quero receber avisos pelo canal, para ter o aviso fora do app.
- US-10: como residente, quero receber confirmação quando meu caso de PQRS é radicado, para ter o número do caso (evento `pqrs.case.created.v1`).

- RN-1: todo aviso e todo recibo é escopado por `coproperty_id`. Fonte: `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §4; G-TENANT.
- RN-2: nenhum canal envia antes de o evento estar persistido no outbox (`event_store`) e publicado pelo relay. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §5; G-COMMS-PLATFORM.
- RN-3: o envio é idempotente por `dedupe_key = <type>:<aggregate_id>:<recipient_id>:<channel>`, com unicidade em `(coproperty_id, dedupe_key)`. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §4 e §9.
- RN-4: opt-out de um canal vigente bloqueia o envio nesse canal no mesmo ciclo, mesmo com sessão ativa. Sem exceção em canal externo, nem em `crisis` (RN-5, D-3). `in_app` não é opt-outável e segue disponível. Fonte: `docs/product/modulo-comunicaciones.md` (critério "push opt-out respetado"); `docs/engineering/integracion-comunicaciones-whatsapp.md` ("Ninguna plantilla sale sin registro de opt-in").
- RN-5: `emergency_override` é substituído pela categoria `crisis` (D-3, provisório, confirmar com asesor). `crisis` preserva sempre o envio `in_app` e exige categoria, justificativa e aprovador registrado. Não fura opt-out em canal externo até parecer do asesor; opt-in de WhatsApp e consentimento comercial nunca são contornados (D-3). Quem pode contornar opt-out em cada canal fica na Q-7.
- RN-6: horário de contato. Aplica-se por padrão a janela mais restritiva configurada por jurisdição a todos os canais externos, inclusive avisos operativos e crise (D-2, provisório, confirmar com asesor; não é parecer sobre o alcance da Ley 2300, arts. 3 e 4). `crisis` exige categoria, justificativa e aprovador registrado e não contorna opt-out (RN-5, D-2, D-3). `in_app` permanece disponível a qualquer hora. Regra lida de `jurisdiction_rule` (RN-12).
- RN-7: WhatsApp. Nenhum envio sem registro de opt-in vigente em `contact_preference`. Fonte: `integracion-comunicaciones-whatsapp.md`; ADR-010; G-LEGAL-WHATSAPP. O fluxo GestiaPH registra o opt-in associado ao conjunto/responsable e ao canal, antes de qualquer envio, com a evidência gravada em `contact_preference` (D-8, provisório, confirmar com asesor os papéis de responsável e encarregado).
- RN-8: copy de aviso sem claim normativo não aprovado. Mensagem de template com `status` diferente de aprovado não é publicada. Fonte: G-LEGAL-MKT; `plataforma-comunicaciones-notificaciones-eventos.md` §4 (`message_template.status`).
- RN-9: retenção de `event_store`, `delivery_attempt`, logs e histórico: não se fixa prazo legal de 12 meses nem de 60 dias. A política é configurável por tenant (`jurisdiction_rule`, chave `comms.retention`, `days` nulo) e a purga automática fica desativada até validação jurídica (D-5, provisório, confirmar com asesor). O número "60 dias" em `docs/programa/debates/debate-cso-detalle-es-co.md:120` não tem base legal e não entra em copy.
- RN-10: patrocínio nunca aparece em aviso de PQRS, cobrança (`cobranza`, inclui mora) ou crise. `patrocinio` é uma `layer` própria e exclusiva, então um aviso `crisis` nunca é patrocínio; o vínculo com PQRS e cobrança vem de `source_kind` (§5). Default desligado. Fonte: `docs/programa/debates/debate-cco.md` (Rodada 1, aceito).
- RN-11: templates no locale da jurisdição (CO: `es-CO`), com `version`, `approved_by` e `status`. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §4 e §6.
- RN-14: marcar leitura (US-3): `POST /announcements/:id/read` grava `read_at` uma vez por pessoa e aviso; nova chamada mantém o primeiro `read_at`; só do próprio conjunto (RN-1). Fonte: `modulo-comunicaciones.md` (recibo de leitura).
- RN-15: recibo de entrega (US-6): P-ADM e P-COP veem, por aviso, um recibo por pessoa e canal com `status` e `read_at`, só do próprio conjunto (RN-1). Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §4 e §8.
- RN-16: aviso urgente (US-5): o push sai com `priority = high`, sem SMS (D-4), e respeita opt-out (RN-4). Fonte: `modulo-comunicaciones-conjunto.md` (capa Urgente).
- RN-13: confirmação de PQRS (US-10): o evento `pqrs.case.created.v1` (produtor M5) gera uma `notification_request` (`category = operativa`, `dedupe_key = pqrs.case.created.v1:<pqrs_id>:<recipient_id>:<channel>`) com um `notification_recipient` resolvido de `requester_membership_id` (`M5-pqrs.md:134`) e entrega `in_app` com o número do caso (`radicado_number`). Não é `announcement`, porque `audience` não admite uma pessoa. Sujeito a RN-4, RN-6 e RN-7 nos canais externos. Fonte: `critico-consolidado.md:26` (G-LEGAL-PQRS); E1 em `:100`.
- RN-12: horário, consentimento, retenção, fuso e locale são lidos de `jurisdiction_rule` (tabela do M1, chaves `comms.*`) pelo `country_code` do conjunto. Nenhum `if` por país no código de domínio; CO é a única linha preenchida e as linhas `comms.*` ainda não existem (M6-10). Fonte: README, "Jurisdição (multi-país)".

## 5. Modelo de dados

Existem hoje só `announcement` e `processed_event`, em `apps/api/src/db/schema.ts` e na migração `apps/api/db/migrations/0094_m6_announcements.sql` (RLS ENABLE e FORCE; desvios na seção 9). As demais tabelas abaixo são `spec-only`.

Tabelas planejadas (proposta de engenharia; `announcement`, `processed_event`, `event_store` e `jurisdiction_rule` existem; as outras são `spec-only`). As oito primeiras vêm de `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §4. `announcement` não consta em §4 do documento de engenharia e as colunas novas dependem de aprovação do CTO.

| Tabela | Colunas principais | PII | Tenant | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `event_store` (existe; o ADR-020 o chama `domain_event`) | `seq` bigint identity PK, `event_id` uuid único, `coproperty_id`, `country_code`, `stream_id`, `stream_version`, `type`, `payload` jsonb, `occurred_at`, `actor_user_id`, `correlation_id`, `causation_id`, `published_at` (`apps/api/src/db/schema.ts:767-796`, migração `apps/api/db/migrations/0004_event_store.sql`; relay em `0091_outbox_relay_functions.sql`) | sim, se o payload tiver dados de pessoa | `coproperty_id` | `(seq) WHERE published_at IS NULL` (`event_store_unpublished_idx`); UNIQUE `(coproperty_id, stream_id, stream_version)` |
| `processed_event` | `coproperty_id`, `consumer`, `event_id`, `processed_at` | não | `coproperty_id` | PK `(consumer, event_id)` |
| `announcement` (existe; colunas marcadas `novo` são proposta de M6-5) | `id`, `coproperty_id`, `layer` (`informativo`, `urgente`, `crisis`, `asamblea`, `patrocinio`), `audience` jsonb (`conjunto`, `torre` ou `unidad`; sem pessoa), `title`, `body`, `crisis_category` (existe; hoje só `physical_safety`), `justification` (existe), `created_by` text (existe; id do usuário autor), `published_at`, `idempotency_key` text (existe), `request_fingerprint` text (existe), `created_at` (existe), `country_code` (novo), `requires_ack` bool (novo), `status` (novo), `template_id` nulo (novo; FK `message_template`, RN-8, RN-11), `approved_by_person_id` nulo (novo; PII), `source_kind` nulo (novo; `pqrs`, `cobranza`, `manual`) e `source_event_id` nulo (novo; evento de origem, RN-10) | sim (texto pode citar pessoa) | `coproperty_id` | UNIQUE `(coproperty_id, idempotency_key)` (`announcement_idempotency_unique`, a migração de M6-5 deve preservá-la; T-9); índice `(coproperty_id, published_at)`; check existente `crisis_category` e `justification` em `crisis`; check novo: `layer = 'crisis'` exige também `approved_by_person_id` |
| `notification_request` | `id`, `coproperty_id`, `country_code`, `category` (`operativa`, `comercial`), `dedupe_key`, `source_event_id`, `template_id` | não | `coproperty_id` | UNIQUE `(coproperty_id, dedupe_key)` |
| `notification_recipient` | `request_id`, `person_id`, `unit_id` nulo, `membership_id` nulo (origem em eventos como `pqrs.case.created.v1`, que traz `requester_membership_id`), `status` | sim | `coproperty_id` | índice `(request_id)` |
| `delivery_attempt` | `id`, `recipient_id`, `coproperty_id`, `country_code`, `channel`, `priority` (`normal` ou `high`; `high` no push de aviso `urgente`, RN-16), `status`, `attempts`, `next_at`, `provider_ref`, `read_at` nulo | sim (contato) | `coproperty_id` | UNIQUE `(recipient_id, channel)` (idempotência do reenvio, RN-3); UNIQUE `(channel, provider_ref)` |
| `contact_preference` | `id`, `person_id`, `coproperty_id`, `country_code`, `channel`, `category`, `opt_in_at` nulo, `opt_out_at` nulo, `source`, `consent_evidence` jsonb, `responsible_entity_id` (conjunto/responsable que coletou o opt-in, D-8), `superseded_at` nulo | sim | `coproperty_id` | índice único parcial `(coproperty_id, person_id, channel, category) WHERE superseded_at IS NULL`. Registro vigente = linha com `superseded_at IS NULL`; opt-in vigente = vigente com `opt_in_at` preenchido e `opt_out_at` nulo; mudar a escolha grava nova linha e preenche `superseded_at` da anterior (T-26) |
| `message_template` | `id`, `country_code`, `key`, `version`, `locale`, `body`, `variables`, `approved_by`, `status` | não | `country_code` (texto e locale por país) | UNIQUE `(country_code, key, version, locale)` |
| `dead_letter` | `id`, `coproperty_id`, `consumer`, `event_id`, `delivery_attempt_id` nulo, `payload` ou referência, `reason`, `created_at` | sim | `coproperty_id` | índice `(coproperty_id, created_at)` |
| `whatsapp_session` (planejada em `integracion-comunicaciones-whatsapp.md`) | `coproperty_id`, `country_code`, credenciais cifradas, `status`, `updated_at` | sim (credencial) | `coproperty_id` | UNIQUE `(coproperty_id)` |
| `jurisdiction_rule` (existe; dono M1; `apps/api/db/migrations/0003_m1_directorio_e0.sql:36-44`, `apps/api/src/db/schema.ts:733-744`; linhas CO em `0098_m16_m53.sql`) | `country_code` char(2), `rule_key` text, `rule_value` jsonb, `source_ref` text (não vazio), `valid_from` date. M6 não cria nem altera a tabela e só acrescenta linhas CO (migração de dados de M6-10) com as chaves `comms.contact_window` (`rule_value`: janelas de cobrança, operativa e crise, `timeZone` = `America/Bogota`, limite diário de cobrança, `legalStatus` = `PENDENTE-ASESOR`), `comms.consent.whatsapp` (`legalStatus` = `PENDENTE-ASESOR`), `comms.retention` (`days` = null, `autoPurge` = false, `legalStatus` = `PENDENTE-ASESOR`, D-5) e `comms.locale` (`es-CO`). O estado jurídico fica dentro de `rule_value`, como em M16 (`0098_m16_m53.sql:285-296`) | não | global por `country_code` (sem `coproperty_id`; `gestiaph_app` só lê, `0003_m1_directorio_e0.sql:111`) | PK `(country_code, rule_key, valid_from)` |

Chave de tenant: `coproperty_id` com RLS (G-TENANT). `country_code` vem do conjunto e fica gravado nas linhas que carregam regra ou valor de jurisdição; `jurisdiction_rule` já existe, é do M1 e não tem `coproperty_id`. Sem RLS nenhuma dessas tabelas vai a produção. Segredos de push (FCM, APNs) e sessão Baileys não ficam em claro no banco (ADR-010, seção de armazenamento).

## 6. API e contratos

Existem hoje `GET` e `POST /v1/communications/announcements` (`apps/api/src/app.ts:424-425`, `apps/api/src/modules/communications/handlers.ts`). Existe `packages/contracts/src/communications.ts` (`announcementCreateBodySchema`, `announcementRecordSchema`, respostas de criação e lista), que aceita `informativo`, `urgente` e `crisis`, só `crisisCategory: physical_safety` e não tem aprovador nem `requires_ack`; é exposto como subcaminho `./communications` em `packages/contracts/package.json:30` (o pacote não tem `index.ts`). M6-5 estende o contrato. As demais rotas abaixo são `spec-only`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/communications/announcements` | P-ADM, P-COP | corpo em camelCase, como em `packages/contracts/src/communications.ts`: `title`, `body`, `layer`, `audience`, `crisisCategory` e `justification` (existentes; obrigatórios em `crisis`); novos em M6-5: `approvedByPersonId` (obrigatório em `crisis`), `requiresAck`, `templateId`, `sourceKind`, `sourceEventId` | 201 `announcement` | 200 replay com mesma chave e mesmo corpo; 400 sem `Idempotency-Key`; 409 `Idempotency-Key` repetida com corpo distinto; 422 `layer` inválida ou `crisis` sem categoria, justificativa ou aprovador (RN-6, D-3); 422 `patrocinio` com `sourceKind` `pqrs` ou `cobranza`, ou em `crisis` (RN-10; hoje `patrocinio` responde sempre `layer_not_available`); 403 perfil sem permissão |
| GET | `/v1/communications/announcements` | todos do conjunto | `cursor`, `limit` | lista paginada do próprio `coproperty_id` | 403 outro conjunto |
| POST | `/v1/communications/announcements/:id/read` | residente | — | 204 | 404 aviso fora do conjunto |
| GET | `/v1/communications/announcements/:id/deliveries` | P-ADM, P-COP | — | recibos por canal e pessoa, com `read_at` | 403; 404 |
| PUT | `/v1/communications/preferences/:channel` | próprio residente | `category`, `opt_in` (bool) | 200 `contact_preference` | 422 WhatsApp sem opt-in registrado com evidência (RN-7, D-8); 422 canal SMS (sem provedor, D-4); 422 canal não disponível no conjunto |
| POST | `/v1/communications/whatsapp/session` | P-ADM | — (inicia QR) | 202 e QR de sessão | 409 sessão já ativa; 503 reconexão em andamento (tabela de códigos de `integracion-comunicaciones-whatsapp.md`) |

M6 não calcula nem grava valores monetários em tabela própria. Os eventos `finance.invoice.issued.v1` e `finance.payment.received.v1` trazem o valor como `amount_minor` (bigint, centavos COP) e `currency`; o template apenas formata esse inteiro, sem aritmética nem arredondamento (T-27). Convenção real da PR 1: corpo de entrada em camelCase e resposta e erros em snake_case (`crisis_category`, `published_at`, `layer_not_available`, `idempotency_key_reused`). Escritas que disparam envio exigem `Idempotency-Key`. Formato de erro: `{ error: "<snake_case_code>", message }`, o padrão plano do repositório; `message` no locale do conjunto (CO: `es-CO`, via `jurisdiction_rule`).

## 7. Integrações e eventos

Produção (M6 publica):
- `communications.notice.published.v1`: produtor M6; consumidores: o consumidor de audiência do próprio M6 (`consumer = comms.audience`, registra em `processed_event`) e o feed in-app (M6). Payload real da PR 1 (`apps/api/src/modules/communications/store.ts`): `announcement_id`, `layer`, `audience_kind`, `published_at`, sem título nem corpo; `event_id` e `coproperty_id` são colunas do envelope em `event_store`. Não existe `audience_ref`. Entrega por outbox (ADR-020), nunca publicação direta.

Consumo (M6 recebe; lista da spec §3.1):
- `pqrs.case.created.v1`, `pqrs.case.status_changed.v1` (produtor M5; consumidor M6, `consumer = comms.notify`): confirmação ao residente (RN-13).
- `reservation.created.v1`, `reservation.cancelled.v1` (produtor M7; consumidor M6): aviso operacional.
- `workforce.task.assigned.v1`, `workforce.task.completed.v1` (produtor M11; consumidor M6): aviso operacional.
- `finance.invoice.issued.v1` (produtor M8; consumidor M6): cobrança, sujeita a RN-6.
- `finance.payment.received.v1` (produtor M9 / Wompi; consumidor M6): recibo.
- `governance.assembly.convened.v1` (produtor M10; consumidor M6): convocatória.
- `porteria.incident.opened.v1` (produtor M21 Seguridad, `plataforma-comunicaciones-notificaciones-eventos.md:87` e D-9; consumidor M6): aviso de crise, se aplicável.
- `paquete.*` (produtor M4; consumidor M6): aviso de paquete por push e `in_app` via outbox e `dedupe_key`; WhatsApp só com opt-in registrado, após G-OPS e G-LEGAL-WHATSAPP (M4 D-9 `decidida`). Nome exato do evento: Q-10.
- Chamadas de M33 (SAC por ticket assíncrono: `in_app`, e-mail, WhatsApp com opt-in; sem chat ao vivo, M33 D-3 `decidida`) e M25 (comunicado massivo sem dado pessoal exige validação do CEO e de proteção de dados, M25 D-9 `decidida-ceo-spec`) usam o mesmo outbox de M6 e as mesmas regras RN-4, RN-6 e RN-7.
- `integrations.whatsapp_session.disconnected.v1` (produtor: serviço Baileys de M6, INT-WhatsApp conforme D-9; consumidor M6). O nome do ADR-020 e de `integracion-comunicaciones-whatsapp.md` tem quatro segmentos e a CHECK `event_store_type_check` (`apps/api/db/migrations/0004_event_store.sql:18`) aceita só `<contexto>.<agregado>.<fato>.v<n>`; por isso a spec usa `whatsapp_session` como agregado e o ajuste de nome nos dois documentos é PR próprio: alerta ao admin.
- Recibos: `communications.delivery.recorded.v1` (produtor M6; consumidor M6, tela de recibos), proposta `spec-only`.

Canais: in-app (feed), push (FCM e APNs, catalogados em `docs/engineering/stack-catalog.md:146-147`), e-mail de comunicações (sem provedor, G-COMMS-EMAIL-SMS; o `EmailSender` de auth em `apps/api/src/auth/email-sender.ts` é outro uso), WhatsApp (Baileys 7.1.1 fixado, canal v1, ADR-010 `accepted`, D-7 `decidida`; Cloud API/BSP oficial fica pendente-externo: G-LEGAL-WHATSAPP e custo aprovado pelo CFO antes de GA massivo). SMS: fora até provedor selecionado e G-COMMS-EMAIL-SMS fechado; nenhum fallback SMS é prometido nem implementado (D-4, provisório, confirmar com CTO/CFO; recomendação em estudo: AWS End User Messaging SMS com short code CO, custo exige CFO).

Broker planejado: NATS JetStream (`@nats-io/jetstream` 3.5.0 e `nats-server` v2.15.3, `stack-catalog.md:118-119`). Runtime por serviço (D-6, provisório, confirmar com CTO): Bun como padrão do relay e dos consumidores; Node LTS no serviço Baileys se a biblioteca exigir. Relay só após o teste de compatibilidade (G-NATS-BUN); se falhar, Node >= 22 dedicado. Reabrir após o teste e a decisão de G-COMMS-PLATFORM.

## 8. Requisitos não funcionais

- Isolamento: RLS por `coproperty_id`; teste de vazamento cruzado em CI como bloqueio de merge (G-TENANT). Prefixos de tenant em NATS: G-NATS-TENANCY.
- Entrega: avisos aparecem no feed em até 1 minuto (`docs/product/modulo-comunicaciones.md`, critério 1).
- Durabilidade: nenhum evento perdido após `kill -9` entre publicação e relay (teste CM-0); valores em G-NATS-DURABILIDADE.
- Idempotência: `dedupe_key` UNIQUE e `processed_event` PK (RN-3); reenvio não gera segunda linha em `delivery_attempt` (UNIQUE `(recipient_id, channel)`, T-25).
- Limites de ritmo: valores numéricos por conjunto e canal não definidos em nenhuma fonte; `[PENDENTE-ASESOR]` e G-COMMS-LIMITES (CFO + Ops).
- Retenção: política configurável por tenant, purga automática desativada até validação jurídica (RN-9, D-5, provisório, confirmar com asesor).
- Auditoria: publicação, cancelamento, categoria, justificativa e aprovador de `crisis` e reenvio com autor, timestamp e motivo (D-2, D-3).
- Fuso: `timezone` do conjunto, lido de `jurisdiction_rule` (`rule_key = comms.contact_window`, campo `timeZone`). Valor para CO: `America/Bogota` (RN-6).
- Locale: textos ao usuário pelo `locale` do template; CO = `es-CO`.
- Jurisdição (NFR). Específico da Colômbia: Ley 2300 (horário, RN-6); proteção de dados e autoridade do país (consentimento, retenção, `[PENDENTE-ASESOR]`); Habeas opt-in para WhatsApp (RN-7); fuso e locale CO; Ley 675 nos papéis de consejo (Q-6). Reaproveitável em outro país: outbox, idempotência, RLS, canais, permissões e versionamento de template; troca-se `jurisdiction_rule` e o provedor do país. Nenhuma constante de país no código proposto.
- Segredos: tokens FCM e APNs e credenciais de sessão Baileys cifrados; nenhum valor em log.


### Jurisdição (multi-país)

- Jurisdição aplicável: `CO` (implementação atual). Expansão prevista: América Latina exceto Brasil (fora do sistema, D-O1) (README, "Jurisdição (multi-país)"). Nenhuma regra brasileira entra nesta spec. Expansão para país novo exige ADR própria e revisão dos gates legais daquele país.
- Específico da Colômbia (todo valor é dado de `jurisdiction_rule`, com fonte e `[PENDENTE-ASESOR]`): Ley 2300 (horário de contato, RN-6); proteção de dados pessoais, lei e autoridade a confirmar por asesor (consentimento e retenção, Q-3); Habeas opt-in para WhatsApp (RN-7); regime Ley 675 para papéis de consejo (Q-6); fuso `America/Bogota` e locale `es-CO`.
- Reaproveitado em outro país: outbox, envelope, idempotência (`dedupe_key`), modelo de canais, RLS por `coproperty_id`, matriz de permissões e versionamento de template. Troca-se o conteúdo de `jurisdiction_rule` e o provedor de canal do país.
- Nenhuma constante de país no código proposto: horário, fuso, locale, consentimento e retenção são lidos de `jurisdiction_rule` por `country_code`.

## 9. Estado real no repo (evidência)

Evidência de PR 1 (já em `main`, backend apenas):

- Migração `apps/api/db/migrations/0094_m6_announcements.sql` (journal idx 94, `when` 1798003200000). Cria `announcement` e `processed_event` com `ENABLE` e `FORCE ROW LEVEL SECURITY`, política `coproperty_id` e `GRANT` a `gestiaph_app`. Tabelas em `apps/api/src/db/schema.ts` (`announcement` nas linhas 1709-1746 e `processedEvent` nas linhas 1749-1761).
- Módulo `apps/api/src/modules/communications/`: `announcement-rules.ts` (regras puras: camadas, comprimentos, `crisis` só com `physical_safety` e justificativa, papéis, Idempotency-Key de 8 a 128 caracteres, fingerprint do corpo), `store.ts` (inserção com `ON CONFLICT DO NOTHING` sobre `(coproperty_id, idempotency_key)`, evento na mesma transação via `appendEvents`), `handlers.ts`.
- Rotas em `apps/api/src/app.ts`: `POST /v1/communications/announcements` (admin_ph e presidente_consejo; `crisis` só admin_ph; `Idempotency-Key` obrigatória; mesma chave e mesmo corpo responde 200 com a mesma linha; corpo distinto responde 409 `idempotency_key_reused`) e `GET /v1/communications/announcements` (qualquer membro do conjunto; não gestores só veem avisos publicados).
- Evento `communications.notice.published.v1` no `event_store` (stream `announcement:<id>`), payload com `announcement_id`, `layer`, `audience_kind`, `published_at`; sem título nem corpo.
- Testes: `announcement-rules.test.ts` (regras puras), `announcements-rls.test.ts` (isolamento entre conjuntos, eventos isolados, duplicata concorrente, `processed_event`), `announcements-http.test.ts` (matriz de 403, validação 400/422, replay 200/201, 409, duplicata concorrente por HTTP, isolamento por cabeçalho).
- Desvio de RN-6 nesta PR: `crisis` exige justificativa e categoria, mas o aprovador ainda não é registrado (coluna `approved_by_person_id`, `crisis_category` e validação ficam para M6-5, conforme D-2 e D-3). Registrado aqui para não passar em silêncio.
- Desvios de §5 e §6 nesta PR: o outbox é a tabela `event_store`, não `domain_event`; a spec usa `event_store` em todo o texto e o ADR-020 (`domain_event`, linhas 19 e 55) precisa de ajuste de nome em PR próprio; `announcement` não tem `country_code`, `requires_ack` nem `status`; não há paginação por cursor (apenas `limit`, 1 a 100); `asamblea` e `patrocinio` respondem 422 `layer_not_available`; não há consumidores, `processed_event` fica sem uso além do teste e nada é enviado. Desvio de D-2 e D-3: `apps/api/src/comms/contact-window.ts` (com `contact-window.test.ts`) existe, sem nenhum consumidor, e implementa janela seg a sáb em `America/Bogota`, limite de um contato de cobrança por dia e um bypass de crise (`physical_safety`, aprovação automática do admin de plantão) em que "opt-out does not block it" (PA-75). Isso contradiz D-2 (janela vale também para `crisis`) e D-3 (`crisis` não fura opt-out externo). M6-5 altera esse arquivo para remover o bypass, ler horário e fuso de `jurisdiction_rule` (RN-12) e exigir categoria, justificativa e aprovador registrado; ninguém deve reaproveitá-lo como está.
- Não existe ainda: `notification_request`, `notification_recipient`, `delivery_attempt`, `contact_preference`, `message_template`, `dead_letter`, `whatsapp_session`, linhas `comms.*` em `jurisdiction_rule` (a tabela existe, é do M1), leitura de aviso (`/read`), recibos (`/deliveries`), preferências, WhatsApp, e-mail, push e SMS (G-COMMS-EMAIL-SMS, G-LEGAL-WHATSAPP).

Evidência anterior, mantida: `apps/api/src/app.ts` não tinha rota de comunicação antes da PR 1; `packages/contracts/src/communications.ts` traz o contrato de aviso da PR 1 (sem aprovador; subcaminho `./communications` em `packages/contracts/package.json:30`) e `packages/contracts/src/` não tem envelope de evento; falsos positivos da busca (`agent-card.ts`, `mcp-http.ts`, `mcp-transport.ts`, `dev-fixtures.ts`) continuam não sendo M6.

## 10. Testes

Rótulos: `parcial/real` aponta o teste existente com `path:linha`; `spec-only` não tem teste no repo. Cada item diz o defeito que pega.

- T-1 (RN-1, US-1; `parcial/real` em `apps/api/src/modules/communications/announcements-rls.test.ts` e `apps/api/src/modules/communications/announcements-http.test.ts:293`, `:319`): aviso publicado no conjunto A não aparece no feed do conjunto B. Falha se o feed ou a escrita vazar entre conjuntos. Recibos de entrega entre conjuntos ficam `spec-only` (T-20).
- T-2 (RN-3, US-7; `spec-only` até M6-3): o mesmo evento do `event_store` processado duas vezes gera uma única `delivery_attempt` por canal. Falha se o reprocessamento criar segunda linha.
- T-3 (RN-2; `parcial/real` em `apps/api/src/events/outbox-relay.test.ts:63` e `:80` para falha e retomada do relay; `kill -9` real `spec-only` até M6-1): evento persistido no outbox e relay interrompido é publicado após o restart; nada se perde. Falha se o evento ficar marcado `published_at` sem ter sido entregue.
- T-4 (RN-4, US-4; `spec-only` até M6-4): opt-out de push ou WhatsApp bloqueia o envio no mesmo ciclo, com sessão ativa, inclusive em `crisis`: o envio `in_app` segue e o canal externo com opt-out não sai (D-3). Falha se `crisis` ou sessão ativa furar o opt-out.
- T-5a (RN-6, US-8; `parcial/real` em `apps/api/src/modules/communications/announcement-rules.test.ts:64` e `apps/api/src/modules/communications/announcements-rls.test.ts:145`): `crisis` sem categoria ou sem justificativa retorna 422 e a CHECK do banco recusa a linha. Falha se o aviso de crise for gravado sem justificativa.
- T-5b (RN-6, D-3; `spec-only` até M6-5, pois a PR 1 não registra aprovador): `crisis` sem `approvedByPersonId` retorna 422. Falha se o aviso for gravado sem aprovador.
- T-5c (RN-6, D-2; `spec-only` até M6-5): contato de cobrança fora da janela da jurisdição é bloqueado em todos os canais externos. Falha se um e-mail ou WhatsApp de cobrança sair fora da franja.
- T-5d (RN-6, D-2; `spec-only` até M6-5): aviso operativo fora da janela é bloqueado em canal externo e sai em `in_app`. Falha se o canal externo enviar ou se `in_app` for retido.
- T-5e (RN-6, D-2, D-3; `spec-only` até M6-5): `crisis` fora da janela não sai em canal externo (sem exceção de janela) e sai em `in_app`. Falha se o bypass de `apps/api/src/comms/contact-window.ts` (desvio descrito na seção 9) continuar ativo.
- T-6 (RN-7, US-9; `spec-only` até M6-6): envio WhatsApp sem `contact_preference` com opt-in vigente e `consent_evidence` é rejeitado, inclusive em `crisis` (D-3, D-8). Falha se a mensagem sair sem opt-in.
- T-7 (RN-8; `spec-only` até a migração de M6-5): `POST` de aviso com `templateId` cujo `message_template.status` não é aprovado retorna 422 e não grava aviso nem evento. Falha se o aviso for publicado.
- T-8 (RN-10; `spec-only` até a migração de M6-5): `POST` com `layer = patrocinio` e `sourceKind` `pqrs` ou `cobranza` retorna 422 e não grava aviso nem evento. Falha se o patrocínio for aceito nesses casos; enquanto `patrocinio` responder sempre `layer_not_available`, o teste não prova a regra.
- T-9 (API, RN-3; `parcial/real` em `apps/api/src/modules/communications/announcements-http.test.ts:114` e `:264`): `POST` sem `Idempotency-Key` retorna 400 e repetição com corpo distinto retorna 409. Falha se a chave for ignorada ou duplicar a linha.
- T-10 (matriz; `parcial/real` em `apps/api/src/modules/communications/announcements-http.test.ts:76` e `:104`): residente chamando `POST` de publicação retorna 403. Falha se o papel não for checado antes da chave.
- T-11 (NFR, durabilidade; `parcial/real` em `apps/api/src/events/outbox-relay.test.ts:63`; ack do JetStream `spec-only` até M6-1): com o relay parado após o commit do evento, `published_at` fica nulo e a consulta de pendentes o retorna; após o restart, o evento é publicado uma vez. Falha se o relay marcar `published_at` antes do ack do broker. Valores de retenção do broker ficam para G-NATS-DURABILIDADE.
- T-12 (RN-9, D-5; `spec-only` até M6-8): sem valor em `comms.retention.days`, nenhuma purga automática roda; com valor definido pelo tenant, a purga continua desativada enquanto `comms.retention.autoPurge` for false. Falha se algum job apagar dados sem validação jurídica.
- T-13 (D-4, RN-16; `spec-only` até M6-7): aviso `urgente` não gera `delivery_attempt` com canal SMS; a API rejeita SMS com 422. Falha se o fallback SMS for criado.
- T-14 (D-6; `spec-only` até M6-1): teste de compatibilidade de `@nats-io/jetstream` sob Bun 1.4.5 cobre publish, consume, ack e reconexão antes de qualquer código de relay. Falha se a mensagem for perdida ou duplicada sem `Nats-Msg-Id`, se o ack não for confirmado ou se o consumidor não reconectar após queda do broker; nesse caso vale Node >= 22 dedicado.
- T-15 (RN-1, isolamento; `spec-only` até M6-3, M6-4 e M6-6): com dois conjuntos, `contact_preference`, `delivery_attempt`, `dead_letter` e `whatsapp_session` do conjunto A retornam zero linhas sob o contexto do conjunto B (RLS). Falha se faltar política em qualquer tabela.
- T-16 (RN-11, US-2; `spec-only` até M6-5): template com `locale` diferente do `locale` do conjunto, ou duas linhas com a mesma `(country_code, key, version, locale)`, são rejeitados; `POST` de aviso de P-COP com `templateId` grava a versão referenciada e rejeita (422) versão não aprovada. Falha se a versão antiga for usada ou se o `locale` divergir.
- T-17 (RN-12; `spec-only` até M6-10): alterar `comms.contact_window` e `comms.locale` em `jurisdiction_rule` de um `country_code` muda o comportamento sem mudança de código; busca estática no módulo `communications` não encontra literal de país (`'CO'`) em regra de domínio. Falha se houver `if` por país.
- T-18 (US-3, RN-14; `spec-only` até M6-3): `POST /announcements/:id/read` grava `read_at` uma vez; segunda chamada mantém o primeiro `read_at`; aviso de outro conjunto retorna 404. Falha se `read_at` for sobrescrito.
- T-19 (US-5, RN-16; `spec-only` até M6-4): aviso `urgente` gera `delivery_attempt` push com `priority = high` e não gera SMS (D-4); com opt-out de push, o push não sai (RN-4). Falha se a prioridade for `normal` ou se o opt-out for ignorado.
- T-20 (US-6, RN-15; `spec-only` até M6-3): `GET /announcements/:id/deliveries` devolve um recibo por pessoa e canal com `read_at`; residente recebe 403; conjunto B recebe 404. Falha se faltar recibo, se o residente ler ou se vazar entre conjuntos.
- T-21 (US-10, RN-13; `spec-only` até M6-9): `pqrs.case.created.v1` processado duas vezes gera uma só `notification_request` com um só `notification_recipient` (o autor), com o número do caso; falha se duplicar ou se notificar outra pessoa.
- T-22 (matriz, API de preferências; `spec-only` até M6-4): `PUT /preferences/:channel` com a persona de outro residente retorna 403 e não altera `contact_preference`; resposta de outro conjunto retorna 404. Falha se um residente alterar a preferência de outro.
- T-23 (matriz, sessão WhatsApp; `spec-only` até M6-6): `POST /whatsapp/session` por residente, presidente ou P-COP retorna 403 e não cria sessão. Falha se um não admin iniciar o QR.
- T-24 (matriz, leitura; `parcial/real` em `apps/api/src/modules/communications/announcements-http.test.ts:293`, `:344` e `:399`): `GET /announcements` de outro conjunto retorna 403 ou lista vazia por RLS e o não gestor só vê avisos publicados. Falha se o feed vazar aviso de outro conjunto ou rascunho.
- T-25 (RN-3, US-7; `spec-only` até M6-3): inserir duas `delivery_attempt` com o mesmo `(recipient_id, channel)` viola a UNIQUE. Falha se o banco aceitar a segunda linha.
- T-26 (RN-4, D-8; `spec-only` até M6-4): duas linhas vigentes (`superseded_at IS NULL`) de `contact_preference` para o mesmo `(person_id, channel, category)` violam o índice parcial; mudar a escolha preenche `superseded_at` da anterior. Falha se houver dois opt-ins vigentes conflitantes.
- T-27 (RN-12, R-11; `spec-only` até M6-5): template de cobrança com `amount_minor = 123456` e `currency = COP` renderiza exatamente o inteiro recebido, formatado, sem divisão nem arredondamento. Falha se o valor renderizado diferir do evento.

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes principais: `docs/programa/gates/cluster-plataforma.md` (Rodadas 2 e 5), `docs/programa/gates/cluster-juridico-privacidade.md` (Rodada 4), `docs/programa/debates/debate-integracoes.md` (Rodada 4), `debate-coo.md` (R2), `debate-cco.md` (Rodada 1), `debate-cpo.md`, `debate-critic.md`.

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-13 neste debate (decisões registradas na tabela abaixo). Aprovou a proposta de produto de comunicações em 2026-12-08 (`modulo-comunicaciones-conjunto.md`, `owner_decision`). | Aceite formal do ADR-020 via G-COMMS-PLATFORM (D-1) |
| CTO | Outbox antes de qualquer envio (RN-2); idempotência por `dedupe_key`; broker NATS. Redis Streams rejeitado (ADR-020). | Sem RLS (G-TENANT) não entra em produção. Compatibilidade NATS com Bun (G-NATS-BUN) antes de código de relay |
| SD | Contexto `comunicaciones` consumidor de eventos de M3, M5, M7, M8, M9, M10, M11 (`docs/programa/catalogo-modulos.md:157-159` mostra M3 e M5 como produtores; os demais vêm da spec §3.1 de comunicações). Não misturar notificação com ledger financeiro. | Limite de contexto precisa de NFR por contexto (`docs/architecture/mapa-contextos-nfr.md`) |
| SA | Canal de saída único; bloco WhatsApp é stub no desenho (`debate-sa.md:56-58`). Propõe bloco WhatsApp com pré-requisitos legais antes de conectar. | Bloco WhatsApp só com G-LEGAL-WHATSAPP; "BSP" de `debate-integracoes.md` diverge de ADR-010 (D-7) |
| DP | Strategy por canal; Command para envio; outbox e consumidor idempotente conforme `docs/engineering/catalogo-padroes-gestiaph.md`. Uma regra de horário compartilhada por todos os canais. | Duplicar regra de horário por canal |
| CPO | Capas informativo, urgente, crise, assembleia, patrocínio. Demo P0 de M6 com aviso tras evento de portería (UX-D4). Copy es-CO escrito por humano antes de IA (`debate-cpo.md:307`). | Aviso de crise não pode depender de regra de horário sem dictamen (G-LEGAL-COMMS-HORARIO) |
| CFO | Provedor de e-mail e SMS tem custo; decisão CTO + CFO (G-COMMS-EMAIL-SMS). Limites de envio por custo (G-COMMS-LIMITES). | Sem SMS fallback prometido antes do provedor (D-4) |
| COO | Avisos do conjunto como canal oficial. Riscos: WhatsApp de pacotes sem opt-in (`debate-coo.md:78,219`). Ordem de entrega M3 → M4 → M6 → M7 (`debate-coo.md:180`) e M4 → M6 → M7 depois de M3 em E1 (`debate-coo.md:87`); fonte, sem efeito sobre o escopo. | Notificações de M4 separadas do canal WhatsApp até G-OPS (`debate-coo.md:221`) |
| CMO | Mensagem de comunicação como diferencial "menos WhatsApp" para a comunidade (`debate-cmo.md:17`). Copy não pode prometer nada normativo. | Copy só após G-LEGAL-MKT |
| CHRO | Sem impacto direto: comunicação de RH para vendors (`debate-chro.md:21`) não está no escopo de M6. | Nenhuma nesta versão |
| CCO | Patrocínio rotulado só em plantilla não crítica, default desligado, nunca em PQRS ou mora (`debate-cco.md:27,52,215`). Inventário DPT-16. | Patrocínio pago só com G-ADS |
| CCS | Sem menção a M6 em `debate-ccs.md`. Comunicação de corte de versão (T-24h) é do CCS, separada do M6. | Pendente de leitura do CCS sobre o aviso de SAC (M33 fora de escopo) |
| CSO | Sem menção a M6 em `debate-cso.md`. Posição derivada de ADR-010 e da §8 desta spec: credenciais e tokens cifrados, fora de log. | Retenção pendente (Q-3); contatos são PII |
| Legal | Sem parecer. Ley 2300 (arts. 3 e 4), Habeas opt-in e ToS Meta para WhatsApp, retenção e subprocessadores (e-mail, SMS, WhatsApp; `debate-legal.md:129`) ficam `[PENDENTE-ASESOR]`. | Q-1, Q-2, Q-3, Q-5, Q-7 |
| Crítico | Aprovado com bloqueios. Rodada 4 do cluster jurídico (itens 12 a 16): a spec §7 não pode dizer "aplicado" sem dictamen; WhatsApp sem opt-in é risco; retenção sem número legal. R58 (`critico-consolidado.md:147`): envio duplicado e contato fora de franja. | C-1 a C-5 abaixo |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Status do ADR-020: `proposed` no frontmatter, "este ADR accepted" na linha 44 (já removido do ADR; hoje só `proposed`), `propuesto` no gate. | `ADR-020:3`; `critico-consolidado.md:71`; `docs/programa/gates/decisoes-autonomas.md:30` | `decidida` (CEO, 2026-12-10): status vigente é `proposed`; o texto "accepted" do corpo já foi corrigido no ADR; aceite formal segue com o CEO via G-COMMS-PLATFORM |
| D-2 | Horário Ley 2300 além de cobrança e lembrete de expensas (avisos operativos, crise). | `plataforma-…eventos.md:140-141`; `cluster-juridico-privacidade.md:30`; ADR-020:25 | `decidida-provisoria` (CEO, 2026-12-11), confirmar com asesor: janela mais restritiva por jurisdição em todos os canais externos, inclusive operativos e crise; `crisis` com categoria, justificativa e aprovador, sem contornar opt-out; `in_app` livre. Reabrir com dictamen para G-LEGAL-COMMS-HORARIO. Não valida exceções legais |
| D-3 | `emergency_override` (produto) vs `crisis` (ADR-020). Quem pode furar opt-out e por qual categoria. | `modulo-comunicaciones.md:75`; ADR-020:24-25 | `decidida-provisoria` (CEO, 2026-12-11), confirmar com asesor: `emergency_override` substituído por `crisis`; `in_app` preservado; justificativa e aprovador registrados; sem furar opt-out externo até parecer; opt-in de WhatsApp e consentimento comercial nunca contornados. Em `decisoes-ceo-2026-12-10.tsv` D-2 e D-3 eram `pendente-asesor` e D-4 e D-6 `pendente-externo`; passam a provisórias em `docs/programa/decisoes-ceo-2026-12-11-pendentes.tsv` (arquivo do PR https://github.com/jcafeitosa/GestiaPH/pull/647, branch `claude/decisoes-pendentes-2026-12-11`; ainda não está em `main`). `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:25` diverge (crisis fora da janela) e precisa de ajuste em PR próprio; até lá vale D-2, e a objeção do CPO (crise sem dependência de horário) permanece risco aberto |
| D-4 | SMS fallback no urgente (produto) vs provedor de SMS não escolhido (G-COMMS-EMAIL-SMS). | `modulo-comunicaciones-conjunto.md` (capa Urgente); `critico-consolidado.md:72`; `decisoes-autonomas.md:31` | `decidida-provisoria` (CEO, 2026-12-11), confirmar com CTO/CFO: urgente sem SMS até provedor selecionado e G-COMMS-EMAIL-SMS fechado; sem promessa nem implementação de fallback SMS; canais já disponíveis mantidos. Reabrir com provedor e custo aprovado pelo CFO |
| D-5 | Retenção de logs e histórico; valores de 12 meses (produto) e "60 dias" (sem base). | `modulo-comunicaciones.md`; `cluster-juridico-privacidade.md:31` | `decidida-provisoria` (CEO, 2026-12-11), confirmar com asesor: sem prazo legal fixado; retenção configurável por tenant; purga automática desativada até validação jurídica. Prazo, exceções e tratamento por categoria seguem na Q-3 |
| D-6 | Runtime: Bun 1.4.5 (ADR-020, decisão 15) vs Node (Baileys 7.1.1). | `ADR-020:37`; `integracion-comunicaciones-whatsapp.md:80`; `stack-catalog.md:118` | `decidida-provisoria` (CEO, 2026-12-11), confirmar com CTO: runtime por serviço, Bun padrão; Node LTS no serviço Baileys se exigido; relay só após teste NATS sob Bun 1.4.5, senão Node >= 22 dedicado. G-NATS-BUN e aceite do ADR-020 pendentes |
| D-7 | Canal WhatsApp: ADR-010 (Baileys, `accepted`) vs `debate-integracoes.md` R4 (BSP / Cloud API). | `ADR-010:2-3,15,23`; `integracion-comunicaciones-whatsapp.md:18-25` | `decidida` (CEO, 2026-12-10, em `decisoes-ceo-2026-12-10.tsv`): Baileys é o canal WhatsApp v1; Cloud API/BSP oficial fica pendente-externo (G-LEGAL-WHATSAPP e custo CFO antes de GA massivo). A posição "BSP ou Cloud API em produção" vinha de `debate-integracoes.md` R4 (debate, não decisão CEO) |
| D-8 | Quem coleta e responde pelo opt-in de WhatsApp. | `cluster-juridico-privacidade.md` Rodada 4, item 14; `integracion-comunicaciones-whatsapp.md:123` | `decidida-provisoria` (CEO, 2026-12-11), confirmar com asesor: fluxo GestiaPH registra o opt-in associado ao conjunto/responsable e ao canal antes de qualquer envio, com evidência na tabela de consentimento. Papel jurídico final (responsável e encarregado) segue com o asesor |
| D-9 | Identidade de IDs: M6 repetido no catálogo; M24 e M21 em conflito. | `catalogo-modulos.md:40,43,79-92`; `acta-g0-1-renumeracion-catalogo.md:28,38` | `decidida` (CEO, 2026-12-10): vale o catálogo; duplicatas M3 a M11 removidas; M21 = Seguridad, M24 = Proveedores; integrações (WhatsApp, Wompi, MQTT) usam INT-* |
| D-10 | Isolamento por `coproperty_id` com RLS e teste de vazamento antes de produção. | `critico-consolidado.md:21`; ADR-020 §4 | `proposta` (decisão local da spec; sem aprovador registrado) |
| D-11 | Outbox antes de qualquer envio (RN-2). | `plataforma-…eventos.md` §5; G-COMMS-PLATFORM | `proposta` (decisão local da spec; critério do gate) |
| D-12 | Patrocínio fora de avisos críticos, default desligado (RN-10). | `debate-cco.md:52,215` (aceito pelo CEO) | `proposta` (decisão local da spec; fonte `debate-cco.md`) |
| D-13 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou canal brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: envio antes de outbox, preferências e horário viola G-COMMS-PLATFORM e a R58. Bloqueio de código.
- C-2: WhatsApp sem opt-in registrado ou sem análise de ToS Meta expõe conta e residentes. Bloqueio de CM-4 e do MSA.
- C-3: "aplicado no desenho" (spec §7) e gate aberto se contradizem. D-2 é provisória e não substitui o dictamen.
- C-4: SMS fallback prometido sem provedor. D-4 (provisória) retira a promessa.
- C-5: IDs de M6 repetidos e nomes de M24 e M21 em conflito. D-9 `decidida` resolve: vale o catálogo.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿Arts. 3 y 4 de la Ley 2300 aplican a avisos operativos (corte de agua, ascensor) y a la excepción `crisis`, o solo a cobranza y expensas? (D-2) | asesor legal |
| Q-2 | ¿Qué registro y aprobador exige la excepción `crisis`, y quién responde por el envío fuera de franja? (D-2, D-3 aplicadas de forma provisoria) | asesor legal + CEO |
| Q-3 | ¿Cuál es el plazo de retención de eventos, entregas y logs de comunicación, y qué normas de protección de datos, tributarias y contables aplican en cada país? (D-5) | asesor legal + CTO |
| Q-4 | ¿Pueden enviarse avisos de WhatsApp a residentes sin opt-in registrado, y en qué condiciones? ¿Quién recoge el consentimiento y qué papel (responsable, encargado) tiene el conjunto y GestiaPH? (D-8 provisoria) | asesor legal + CTO |
| Q-5 | ¿Usar Baileys (cliente no oficial, canal v1 por D-7) viola los ToS de Meta y qué riesgo asume GestiaPH y el cliente? ¿Puede el MSA incluir "WhatsApp incluido"? ¿Qué costo y calendario tiene la Cloud API/BSP oficial antes de GA masivo? | asesor legal + CEO |
| Q-6 | ¿Cómo se mapean los perfiles P-ADM, P-COP, P-AUTO, P-RES y P-OTR a los roles de código (`apps/api/src/auth/roles.ts`), y qué definición tienen P-AUTO y P-OTR? | CEO + CTO |
| Q-7 | ¿Quién puede contornar legalmente el opt-out, y en qué canal, en una `crisis`? (D-3 provisoria: nadie en canal externo hasta el parecer) | asesor legal |
| Q-8 | Resuelta por D-9 (`decidida`): vale el catálogo; M21 = Seguridad, M24 = Proveedores. | cerrada |
| Q-10 | ¿Cuál es el nombre y la versión exactos del evento de M4 que dispara el aviso de paquete? | producto + M4 |
| Q-9 | ¿Puede el sistema guardar y procesar datos de residentes fuera del país de origen, y qué transferencia internacional exige cada país de la expansión? Requisito previo a cada expansión. | asesor legal por país |

## 13. Riscos e dependências (máx 5)

1. Envio sem outbox, preferência ou horário (duplicidade e contato fora de franja). Mitigação: RN-2, RN-3, T-2 a T-6.
2. Conta WhatsApp bloqueada por ToS ou contato sem Habeas (G-LEGAL-WHATSAPP). Mitigação: CM-4 só após gate.
3. Vazamento entre conjuntos (G-TENANT). Mitigação: RLS (G-TENANT `cumplido`), T-1 e T-15.
4. Promessa de SMS e e-mail sem provedor (G-COMMS-EMAIL-SMS). Mitigação: D-4 (urgente sem SMS), T-13.
5. Modo `crisis` usado como brecha para contato fora de franja (D-2, D-3). Mitigação: categoria, justificativa e aprovador obrigatórios, sem contornar opt-out (RN-5, RN-6, T-5a a T-5e).

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-13).

## 15. Backlog (IDs `M6-<n>`)

- M6-1 (CM-0): outbox (`event_store`, existente; `processed_event`, existente), envelope versionado e relay; teste de `kill -9`. Épica E1. Depende de G-COMMS-PLATFORM, G-NATS-BUN com T-14 (D-6), G-NATS-DURABILIDADE. D-1 já `decidida`. Cobre T-3, T-11 e T-14.
- M6-2: tabela `announcement` com RLS por `coproperty_id`, API de publicação e feed in-app, com RN-1, T-1, T-5a, T-9, T-10 e T-24 (todos `parcial/real`). Épica E1. G-TENANT `cumplido`; sem dependência de gate de tenant.
- M6-3 (CM-1): consumidor idempotente; dono das tabelas `notification_request`, `notification_recipient`, `delivery_attempt` e `dead_letter`, com RLS; entrega in-app com recibo de leitura; rotas `/read` e `/deliveries`. Épica E1. Depende de M6-1 e M6-2. Cobre T-2, T-15 (tabelas deste item), T-18, T-20 e T-25.
- M6-4 (CM-2): `contact_preference` com `consent_evidence`, opt-out e push (FCM e APNs) com recibos. Épica E2. GA depende de G-COMMS-RETENCION (D-5). Cobre T-4, T-15 (tabela deste item), T-19, T-22 e T-26.
- M6-5 (CM-3): migração de `announcement` com todas as colunas marcadas `novo` em §5, preservando `idempotency_key`, `request_fingerprint`, `created_by` e a UNIQUE `(coproperty_id, idempotency_key)`; dono de `message_template`; altera `apps/api/src/comms/contact-window.ts` e `packages/contracts/src/communications.ts`. Janela mais restritiva por jurisdição em todos os canais externos, `crisis` com categoria, justificativa e aprovador e templates aprovados. Épica E2. Depende de M6-4 (`contact_preference`, para T-4 em `crisis`) e de M6-10. Cobre T-5b a T-5e, T-7, T-8, T-16 e T-27. Implementável com D-2 e D-3 provisórias; GA depende de G-LEGAL-COMMS-HORARIO e G-LEGAL-MKT.
- M6-6 (CM-4): canal WhatsApp via Baileys (v1, D-7) por `coproperty_id`, em serviço Node LTS se exigido (D-6), com opt-in registrado e evidência (D-8) e template fora de janela; dono de `whatsapp_session`; cobre T-6, T-15 (tabela deste item) e T-23. Épica E2. Depende de G-LEGAL-WHATSAPP e G-WA-TEMPLATE; GA massivo depende de Cloud API/BSP e custo CFO.
- M6-7 (CM-5): e-mail de comunicações (o `EmailSender` de auth só pode ser reusado após G-COMMS-EMAIL-SMS). SMS fora até provedor (D-4). Cobre T-13. Épica E2. Depende de G-COMMS-EMAIL-SMS e custo CFO.
- M6-8: retenção de entregas e logs e limites por conjunto e canal. Épica E2. Política de retenção configurável por tenant com purga desativada (D-5); cobre T-12; depende de G-COMMS-RETENCION e G-COMMS-LIMITES.
- M6-9: confirmação de PQRS (US-10, RN-13, T-21): consumidor de `pqrs.case.created.v1` que cria `notification_request` e `notification_recipient` para o autor e entrega com o número do caso. Épica E1. Depende de M6-3 (in-app), M6-4 (preferências e opt-out, RN-4), M6-5 (janela, RN-6), M6-6 (WhatsApp, RN-7), M5-7 (outbox do produtor, `M5-pqrs.md:275`) e de G-LEGAL-PQRS (`abierto` em `decisoes-autonomas.md:43`).
- M6-10: linhas CO de `jurisdiction_rule` (tabela existente do M1, sem DDL nem `coproperty_id`) com as chaves `comms.contact_window`, `comms.consent.whatsapp`, `comms.retention` e `comms.locale`, todas com `legalStatus` `PENDENTE-ASESOR`, mais a leitura no módulo `communications` sem `if` por país (RN-12). Épica E2. Sem gate próprio; depende do M1 (dono da tabela). Cobre T-17.
