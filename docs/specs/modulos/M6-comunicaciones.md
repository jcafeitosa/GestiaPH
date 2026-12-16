---
modulo: M6
estado: parcial
completude: 35
dono: SD
prioridade: P0
---

# M6 Comunicaciones: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 35% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Avisos persistidos + evento + tela `/comunicaciones` (frente C, 2026-12-12: leitura de todos os membros, publicação admin_ph/presidente_consejo, crisis só admin_ph com justificativa, audiência conjunto/torre/unidad); sem entrega por canal (depende M74) nem recibo de leitura. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `parcial`. PR 1 (avisos sobre o event store, backend) implementada: tabelas `announcement` e `processed_event` com RLS, rotas `/v1/communications/announcements`, evento `communications.notice.published.v1`. Depois dela: tela `/comunicaciones`, consumidor de Web Push (M74) sobre o relay, `POST /:id/read` (204), `GET /:id/deliveries` (recibos in-app + tentativas por canal) e `PUT /preferences/:channel`. Desde #559/#561/#563 existem `notification_request`, `delivery_attempt` e `contact_preference` (detalhe em §9); seguem sem tabela `notification_recipient`, `message_template`, `dead_letter` e `jurisdiction_rule`. A aprovação de crise passou a ser registrada (`approved_by`, migration 0129).
Status de preparação: `bloqueado` (decisões pendentes CEO: D-1, D-3, D-4, D-6, D-7, D-9; pendentes asesor: D-2, D-5, D-8; gates abertos listados abaixo).

Esta especificação não é parecer jurídico. Regras de Ley 2300, retenção e uso do WhatsApp ficam `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

## 1. Escopo

Entra: avisos e circulares do conjunto em quatro canais (in-app, push, e-mail, WhatsApp), com entrega rastreada, preferências de contato, horário de contato e recibo de leitura. Camadas de mensagem: informativo, urgente, crise, assembleia, patrocínio (`docs/product/modulo-comunicaciones-conjunto.md`, "Capas de mensaje").

Não entra (módulo dono ou gate): chat humano em tempo real (M33 — **fronteira
D21, Julio 2026-12-12:** o SAC é o canal único residente↔condomínio e
condomínio↔administradora; M6 é transporte/aviso oficial, e todo contato
iniciado pelo condomínio gera registro no SAC, com voz transcrita e áudio
vinculado), inbox multicanal com IA (M19), mídia indoor (M20), publicidade paga (M29), cobrança e cartera (M8, que apenas produz eventos), assembleias (M10), MQTT de dispositivos (G-MQTT-DISPOSITIVOS, fora de M6), copy pública sem aprovação (G-LEGAL-MKT, RN-8).

Público: administração (P-ADM), presidente ou consejo (P-COP), residentes (P-RES). P-AUTO e P-OTR aparecem no perfil do produto, mas a definição não foi localizada no mesmo documento (Q-6).

Épica: E1 (avisos in-app e outbox) e E2 (push, horário, WhatsApp, e-mail). Fonte: `docs/programa/catalogo-modulos.md` (M6, P0, E1–E2). Ver conflito de IDs em D-9.

## 2. Bloqueios

| Gate | Estado | Efeito em M6 | Evidência |
| --- | --- | --- | --- |
| G-COMMS-PLATFORM | `propuesto` (sem mudança de estado) | Nenhum envio antes de outbox, envelope versionado, consumidores idempotentes e preferências/horário aplicados. Liberação de código só em E0 | `docs/programa/critico-consolidado.md:75`; ADR-020 status `proposed` no frontmatter, mas "este ADR accepted" em `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:44` (conflito, D-1). **Estado real (QA F-09, #566):** código de avisos já está na `main` (migração 0094, `modules/communications/`, tela `/comunicaciones`, consumidor Web Push M74). O conflito entre o gate `propuesto` e o código na `main` fica **pendente de decisão do CTO/CEO** (aceitar como E0/teste mantendo o gate para envio em produção, ou reverter); nenhuma decisão foi forçada pela engenharia |
| G-COMMS-EMAIL-SMS | `abierto` | Sem provedor de e-mail nem de SMS. Bloqueia CM-5 e o SMS fallback do urgente | `critico-consolidado.md:76`; `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:201-215` (§13); nenhum provedor de e-mail/SMS em `docs/engineering/stack-catalog.md` |
| G-LEGAL-COMMS-HORARIO | `abierto` | Avisos de crise (`crisis`) e franjas fora de cobrança. Bloqueia CM-3 em tudo além de cobrança | `critico-consolidado.md:77`; `docs/programa/gates/cluster-juridico-privacidade.md:83`; conflito com `plataforma-comunicaciones-notificaciones-eventos.md:140-141` ("Aplicado no desenho (ADR-019)") (D-2) |
| G-COMMS-RETENCION | `abierto` | Sem prazo de retenção de eventos, entregas e logs. Bloqueia GA de CM-2 | `critico-consolidado.md:78`; `cluster-juridico-privacidade.md:84` |
| G-LEGAL-WHATSAPP | `abierto` | ToS Meta para cliente não oficial, Habeas opt-in e runbook de sessão. Bloqueia CM-4 e a promessa "WhatsApp incluido" no MSA | `critico-consolidado.md:51`; `cluster-juridico-privacidade.md:57`; `docs/architecture/adr/ADR-010-whatsapp-baileys.md` |
| G-TENANT | `en progreso` (l.25) e `abierto` (l.327) | RLS por `coproperty_id` inexistente no código. Bloqueia GA E1–E6 | `critico-consolidado.md:21` e `:327` (estados divergentes no mesmo arquivo) |
| G-LEGAL-PQRS | `en progreso` (l.30) e `abierto` (l.332) | Fluxo de avisos gerados por PQRS (M6-2) e confirmação ao residente | `critico-consolidado.md:30`, `:332`; E1 em `:149` |
| G-OPS | `en progreso` | Runbook de crise (GAP-23) e SLA de portería. Entra no modo `crisis` | `critico-consolidado.md:33`, `:88`; `docs/ops/playbook-comunicacion-crisis-ph.md` |
| G-LEGAL-MKT | `en progreso` (l.27) e `abierto` (l.329) | Copy de avisos sem claim normativo. Copy interina vencida em `docs/product/copy-marketing-interino-es-co.md` (`valid_until` 2026-03-31) | `critico-consolidado.md:27`, `:329` |
| G-WA-TEMPLATE | `pendente` (só na spec §13) | Template de WhatsApp fora da janela de sessão | `plataforma-comunicaciones-notificaciones-eventos.md:211`. Não consta em `critico-consolidado.md` |
| G-COMMS-LIMITES | `pendente` (só na spec §13) | Limites numéricos por conjunto e canal (sem valor em fonte) | `plataforma-comunicaciones-notificaciones-eventos.md:212` |
| G-NATS-BUN, G-NATS-DURABILIDADE, G-NATS-TENANCY, G-MQTT-DISPOSITIVOS | `pendente` (só na spec §13) | Compatibilidade do cliente NATS com Bun 1.4.5, durabilidade do broker, tenancy NATS, protocolo MQTT | `plataforma-comunicaciones-notificaciones-eventos.md:203-213` |

Liberação: nenhuma linha de código de comunicação antes de G-COMMS-PLATFORM e da decisão D-1. Desenvolvimento em ambiente de teste com dados sintéticos pode começar em CM-0 (outbox e relay) depois de D-1 e G-NATS-BUN. **Conflito aberto (QA F-09, #566):** a `main` já tem código de avisos in-app (0094, módulo, tela, consumidor M74) com o gate ainda `propuesto`; reconciliar é decisão do CTO/CEO (registrada no §9), não deste documento.

## 3. Atores, permissões e matriz de partes

Matriz planejada. Os perfis do produto (P-ADM, P-COP, P-AUTO, P-RES, P-OTR) ainda não têm mapeamento para os papéis de código (`apps/api/src/auth/roles.ts:6-20`). Esse mapeamento é Q-6.

| Ação | P-ADM | P-COP | P-RES | P-AUTO / P-OTR |
| --- | --- | --- | --- | --- |
| Publicar aviso informativo | ✔ | ✔ | ✖ | ✖ |
| Publicar aviso urgente | ✔ | ✔ | ✖ | ✖ |
| Disparar modo `crisis` | ✔ com justificativa e aprovador (RN-6) | ✖ | ✖ | ✖ |
| Publicar patrocínio | ✔ só em capa `patrocinio`, fora de avisos críticos (RN-10) | ✖ | ✖ | ✖ |
| Ler avisos do conjunto | ✔ | ✔ | ✔ | ✔ |
| Marcar leitura própria | ✔ | ✔ | ✔ | ✔ |
| Gerir próprias preferências de canal | ✔ | ✔ | ✔ própria persona | ✔ própria persona |
| Ver recibos de entrega do aviso | ✔ | ✔ | ✖ | ✖ |
| Iniciar sessão WhatsApp (QR) | ✔ | ✖ | ✖ | ✖ |

Regra de tenant: todo perfil só lê avisos e recibos do próprio `coproperty_id`. Nenhum papel atravessa conjuntos sem papel de empresa administradora (Q-6).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | aviso relevante sem spam | preferências de canal, recibo próprio, horário de contato | opt-in por canal | avisos do conjunto | preferências próprias | — | PQRS/SAC; conversa é no SAC (D21) |
| Admin_ph (P-ADM) | comunicar o conjunto | publicar, crise com justificativa e aprovador (RN-6), sessão WhatsApp QR | capa correta; patrocínio fora de crítico (RN-10) | avisos e recibos | publicação e crise | — | — |
| Consejo (P-COP) | comunicar governança | publicar informativo/urgente | não disparar crise | avisos e recibos | publicação de governança | — | apontar abuso de canal |
| Administradora | padrão entre conjuntos | política de canais | WhatsApp só via Baileys, número da administradora, opt-in e ritmo anti-ban (D6) | agregado | política com consejo | assinatura (M60); número/sessão próprios | via SAC/contrato |
| Anunciante/patrocinador | visibilidade na capa patrocínio | só capa `patrocinio` | nunca em aviso crítico | métricas da capa | — | patrocínio conforme M29, fora da cota | via administradora |
| Plataforma (GestiaPH) | entrega rastreada multicanal | — | abstração de canal e fallback (M74), sem WhatsApp oficial (D6) | métricas de entrega | — | custo da operação | — |
| Provedor de canal (email/push/Baileys) | transportar mensagem | — | não ler conteúdo além do transporte | metadados de entrega | — | — | — |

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
- RN-2: nenhum canal envia antes de o evento estar persistido no outbox (`domain_event`) e publicado pelo relay. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §5; G-COMMS-PLATFORM.
- RN-3: o envio é idempotente por `dedupe_key = <type>:<aggregate_id>:<recipient_id>:<channel>`, com unicidade em `(coproperty_id, dedupe_key)`. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §4 e §9.
- RN-4: opt-out de um canal vigente bloqueia o envio nesse canal no mesmo ciclo, mesmo com sessão ativa. Fonte: `docs/product/modulo-comunicaciones.md` (critério "push opt-out respetado"); `docs/engineering/integracion-comunicaciones-whatsapp.md` ("Ninguna plantilla sale sin registro de opt-in").
- RN-5: a exceção de `emergency_override` (produto, critério 2) e a exceção `crisis` (ADR-020, decisão 7) não são a mesma regra. O efeito sobre o opt-out fica `pendente CEO` (D-3).
- RN-6: horário de contato. Arts. 3 e 4 da Ley 2300 aplicam-se por padrão a cobrança e lembrete de expensas (ADR-020, decisão 7). Extensão a avisos operativos e crise: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (D-2). Justificativa e aprovador em `crisis`: campos obrigatórios, validade `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`; o aprovador é gravado em `approved_by` e validado como outro membro aprovador do conjunto (migration 0129), e quem pode aprovar juridicamente é PA-75/Q-2. Regra lida de `jurisdiction_rule` (RN-12).
- RN-7: WhatsApp. Nenhum envio sem registro de opt-in vigente em `contact_preference`. Fonte: `integracion-comunicaciones-whatsapp.md`; ADR-010; G-LEGAL-WHATSAPP. Quem coleta o opt-in: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (D-8).
- RN-8: copy de aviso sem claim normativo não aprovado. Mensagem de template com `status` diferente de aprovado não é publicada. Fonte: G-LEGAL-MKT; `plataforma-comunicaciones-notificaciones-eventos.md` §4 (`message_template.status`).
- RN-9: retenção de `domain_event`, `delivery_attempt`, logs e histórico: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (D-5). O produto cita histórico de 12 meses (`modulo-comunicaciones.md`); o gate G-COMMS-RETENCION está aberto. O número "60 dias" em `docs/programa/debates/debate-cso-detalle-es-co.md:120` não tem base legal e não entra em copy. **Política única (#392):** nenhum prazo deste módulo é número fixo — vale [retencao-politica-unica.md](../../seguranca/retencao-politica-unica.md) (período nulo = não purgar, purga desligada por padrão) até parecer do asesor `[PENDENTE-ASESOR]`.
- RN-10: patrocínio nunca aparece em aviso de PQRS, mora ou crise. Default desligado. Fonte: `docs/programa/debates/debate-cco.md` (Rodada 1, aceito).
- RN-11: templates no locale da jurisdição (CO: `es-CO`), com `version`, `approved_by` e `status`. Fonte: `plataforma-comunicaciones-notificaciones-eventos.md` §4 e §6.
- RN-12: horário, consentimento, retenção, fuso e locale são lidos de `jurisdiction_rule` pelo `country_code` do conjunto. Nenhum `if` por país no código de domínio; CO é a única linha preenchida hoje. Fonte: README, "Jurisdição (multi-país)".

## 5. Modelo de dados

Nenhuma tabela de comunicação existe em `apps/api/src/db/schema.ts` nem em `apps/api/db/migrations/`.

Tabelas planejadas (proposta de engenharia, não existente). As oito primeiras vêm de `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §4. `announcement` é proposta desta spec: não consta em §4 e precisa de aprovação do CTO.

| Tabela | Colunas principais | PII | Tenant | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `domain_event` | `event_id` PK, `seq` bigint identity, `aggregate_version`, `type`, `coproperty_id`, `payload` jsonb, `occurred_at`, `published_at` | sim, se o payload tiver dados de pessoa | `coproperty_id` | `(published_at) WHERE published_at IS NULL` |
| `processed_event` | `coproperty_id`, `consumer`, `event_id`, `processed_at` | não | `coproperty_id` | PK `(consumer, event_id)` |
| `announcement` (proposta) | `id`, `coproperty_id`, `country_code`, `author_person_id`, `layer` (`informativo`, `urgente`, `crisis`, `asamblea`, `patrocinio`), `audience` jsonb, `title`, `body`, `requires_ack` bool, `status`, `published_at`, `justification` nulo (obrigatório em `crisis`, RN-6), `approved_by` nulo (obrigatório em `crisis`, RN-6; migration 0129) | sim (texto pode citar pessoa) | `coproperty_id` | índice `(coproperty_id, published_at)`; check `layer = 'crisis' ⇒ justification <> ''` e `layer = 'crisis' ⇔ approved_by IS NOT NULL (1..128)` |
| `notification_request` | `id`, `coproperty_id`, `country_code`, `category` (`operativa`, `comercial`), `dedupe_key`, `source_event_id`, `template_id` | não | `coproperty_id` | UNIQUE `(coproperty_id, dedupe_key)` |
| `notification_recipient` | `request_id`, `person_id`, `unit_id` nulo, `status` | sim | `coproperty_id` | índice `(request_id)` |
| `delivery_attempt` | `id`, `recipient_id`, `country_code`, `channel`, `status`, `attempts`, `next_at`, `provider_ref`, `read_at` nulo | sim (contato) | `coproperty_id` | UNIQUE `(channel, provider_ref)` |
| `contact_preference` | `person_id`, `coproperty_id`, `country_code`, `channel`, `category`, `opt_in_at` nulo, `opt_out_at` nulo, `source` | sim | `coproperty_id` | um registro vigente por `(person_id, channel, category)` |
| `message_template` | `id`, `country_code`, `key`, `version`, `locale`, `body`, `variables`, `approved_by`, `status` | não | `country_code` (texto e locale por país) | UNIQUE `(country_code, key, version, locale)` |
| `dead_letter` | `id`, `coproperty_id`, `consumer`, `event_id`, `delivery_attempt_id` nulo, `payload` ou referência, `reason`, `created_at` | sim | `coproperty_id` | índice `(coproperty_id, created_at)` |
| `whatsapp_session` (planejada em `integracion-comunicaciones-whatsapp.md`) | `coproperty_id`, `country_code`, credenciais cifradas, `status`, `updated_at` | sim (credencial) | `coproperty_id` | UNIQUE `(coproperty_id)` |
| `jurisdiction_rule` (proposta) | `country_code`, `rule_key` (ex.: `contact_hours.billing`, `contact_hours.operational`, `consent.whatsapp`, `timezone`, `locale`), `value` jsonb, `source`, `status` (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` até validação), `valid_from`. Retenção não é `rule_key` aqui: mora em `retention_policy` da política única (ver RN-9) | não | global por `country_code` (sem `coproperty_id`) | UNIQUE `(country_code, rule_key, valid_from)` |

Chave de tenant: `coproperty_id` com RLS (G-TENANT). `country_code` vem do conjunto e fica gravado nas linhas que carregam regra ou valor de jurisdição; `jurisdiction_rule` não tem `coproperty_id`. Sem RLS nenhuma dessas tabelas vai a produção. Segredos de push (FCM, APNs) e sessão Baileys não ficam em claro no banco (ADR-010, seção de armazenamento).

## 6. API e contratos

Nenhuma rota de comunicação existe em `apps/api/src/app.ts` (223 linhas) e nenhum contrato em `packages/contracts/src/`. Tudo abaixo é planejado.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/communications/announcements` | P-ADM, P-COP | `title`, `body`, `layer`, `audience`, `requires_ack`, `justification` (obrigatória em `crisis`), `approverId` (obrigatório em `crisis`, membro do conjunto com papel aprovador e distinto de quem publica) | 201 `announcement` | 400 sem `Idempotency-Key`; 409 `Idempotency-Key` repetida com corpo distinto; 422 `layer` inválida ou `crisis` sem justificativa/aprovador (RN-6); 422 patrocínio em aviso crítico (RN-10); 403 perfil sem permissão |
| GET | `/v1/communications/announcements` | todos do conjunto | `cursor`, `limit` | lista paginada do próprio `coproperty_id` | 403 outro conjunto |
| POST | `/v1/communications/announcements/:id/read` | residente | — | 204 | 404 aviso fora do conjunto |
| GET | `/v1/communications/announcements/:id/deliveries` | P-ADM, P-COP | — | recibos por canal e pessoa, com `read_at` | 403; 404 |
| PUT | `/v1/communications/preferences/:channel` | próprio residente | `category`, `opt_in` (bool) | 200 `contact_preference` | 422 WhatsApp sem consentimento (RN-7); 422 canal não disponível no conjunto |
| POST | `/v1/communications/whatsapp/session` | P-ADM | — (inicia QR) | 202 e QR de sessão | 409 sessão já ativa; 503 reconexão em andamento (tabela de códigos de `integracion-comunicaciones-whatsapp.md`) |

Escritas que disparam envio exigem `Idempotency-Key`. Formato de erro: `{ error: "<snake_case_code>", message }`, o padrão plano do repositório; `message` no locale do conjunto (CO: `es-CO`, via `jurisdiction_rule`).

## 7. Integrações e eventos

Produção (M6 publica):
- `communications.notice.published.v1`: produtor M6; consumidores: a própria plataforma de comunicações (audiência). Payload mínimo: `event_id`, `announcement_id`, `coproperty_id`, `layer`, `audience_ref`, `published_at`. Entrega por outbox (ADR-020), nunca publicação direta.

Consumo (M6 recebe; lista da spec §3.1):
- `pqrs.case.created.v1`, `pqrs.case.status_changed.v1` (M5): confirmação ao residente.
- `reservation.created.v1`, `reservation.cancelled.v1` (M7): aviso operacional.
- `workforce.task.assigned.v1`, `workforce.task.completed.v1` (M11): aviso operacional.
- `finance.invoice.issued.v1` (M8): cobrança, sujeita a RN-6.
- `finance.payment.received.v1` (M9 / Wompi): recibo.
- `governance.assembly.convened.v1` (M10): convocatória.
- `porteria.incident.opened.v1` (produtor M21): aviso de crise, se aplicável (ver conflito de IDs em D-9).
- `integrations.whatsapp.session.disconnected.v1`: alerta ao admin.

Canais: in-app (feed), push (FCM e APNs, catalogados em `docs/engineering/stack-catalog.md:124-125`), e-mail e SMS (sem provedor, G-COMMS-EMAIL-SMS), WhatsApp (Baileys 7.1.1 fixado, ADR-010; Node >= 20 segundo `integracion-comunicaciones-whatsapp.md`).

Broker planejado: NATS JetStream (`@nats-io/jetstream` 3.5.0 e `nats-server` v2.15.3, `stack-catalog.md:98-99`). Runtime: Bun (ADR-020, decisão 15), com teste de compatibilidade pendente (G-NATS-BUN). Conflito com Node >= 20 do Baileys: D-6.

## 8. Requisitos não funcionais

- Isolamento: RLS por `coproperty_id`; teste de vazamento cruzado em CI como bloqueio de merge (G-TENANT). Prefixos de tenant em NATS: G-NATS-TENANCY.
- Entrega: avisos aparecem no feed em até 1 minuto (`docs/product/modulo-comunicaciones.md`, critério 1).
- Durabilidade: nenhum evento perdido após `kill -9` entre publicação e relay (teste CM-0); valores em G-NATS-DURABILIDADE.
- Idempotência: `dedupe_key` UNIQUE e `processed_event` PK (RN-3); reenvio não gera segunda linha em `delivery_attempt`.
- Limites de ritmo: valores numéricos por conjunto e canal não definidos em nenhuma fonte; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` e G-COMMS-LIMITES (CFO + Ops).
- Retenção: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (RN-9, D-5).
- Auditoria: publicação, cancelamento, justificativa de `crisis` e reenvio com autor, timestamp e motivo.
- Fuso: `timezone` do conjunto, lido de `jurisdiction_rule` (`rule_key = timezone`). Valor para CO: `America/Bogota` (RN-6).
- Locale: textos ao usuário pelo `locale` do template; CO = `es-CO`.
- Jurisdição (NFR). Específico da Colômbia: Ley 2300 (horário, RN-6); proteção de dados e autoridade do país (consentimento, retenção, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`); Habeas opt-in para WhatsApp (RN-7); fuso e locale CO; Ley 675 nos papéis de consejo (Q-6). Reaproveitável em outro país: outbox, idempotência, RLS, canais, permissões e versionamento de template; troca-se `jurisdiction_rule` e o provedor do país. Nenhuma constante de país no código proposto.
- Segredos: tokens FCM e APNs e credenciais de sessão Baileys cifrados; nenhum valor em log.


### Jurisdição (multi-país)

- Jurisdição aplicável: `CO` (implementação atual). Expansão prevista: América Latina exceto Brasil (fora do sistema, D-O1) (README, "Jurisdição (multi-país)"). Nenhuma regra brasileira entra nesta spec. Expansão para país novo exige ADR própria e revisão dos gates legais daquele país.
- Específico da Colômbia (todo valor é dado de `jurisdiction_rule`, com fonte e `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`): Ley 2300 (horário de contato, RN-6); proteção de dados pessoais, lei e autoridade a confirmar por asesor (consentimento e retenção, Q-3); Habeas opt-in para WhatsApp (RN-7); regime Ley 675 para papéis de consejo (Q-6); fuso `America/Bogota` e locale `es-CO`.
- Reaproveitado em outro país: outbox, envelope, idempotência (`dedupe_key`), modelo de canais, RLS por `coproperty_id`, matriz de permissões e versionamento de template. Troca-se o conteúdo de `jurisdiction_rule` e o provedor de canal do país.
- Nenhuma constante de país no código proposto: horário, fuso, locale, consentimento e retenção são lidos de `jurisdiction_rule` por `country_code`.

## 9. Estado real no repo (evidência)

Evidência de PR 1 (branch `claude/m6-comunicaciones-pr1`, backend apenas):

- Migração `apps/api/db/migrations/0094_m6_announcements.sql` (journal idx 94, `when` 1798003200000). Cria `announcement` e `processed_event` com `ENABLE` e `FORCE ROW LEVEL SECURITY`, política `coproperty_id` e `GRANT` a `gestiaph_app`. Tabelas em `apps/api/src/db/schema.ts` (fim do arquivo).
- Módulo `apps/api/src/modules/communications/`: `announcement-rules.ts` (regras puras: camadas, comprimentos, `crisis` só com `physical_safety` e justificativa, papéis, Idempotency-Key de 8 a 128 caracteres, fingerprint do corpo), `store.ts` (inserção com `ON CONFLICT DO NOTHING` sobre `(coproperty_id, idempotency_key)`, evento na mesma transação via `appendEvents`), `handlers.ts`.
- Rotas em `apps/api/src/app.ts`: `POST /v1/communications/announcements` (admin_ph e presidente_consejo; `crisis` só admin_ph; `Idempotency-Key` obrigatória; mesma chave e mesmo corpo responde 200 com a mesma linha; corpo distinto responde 409 `idempotency_key_reused`) e `GET /v1/communications/announcements` (qualquer membro do conjunto; não gestores só veem avisos publicados).
- Evento `communications.notice.published.v1` no `event_store` (stream `announcement:<id>`), payload com `announcement_id`, `layer`, `audience_kind`, `published_at`; sem título nem corpo.
- Testes: `announcement-rules.test.ts` (regras puras), `announcements-rls.test.ts` (isolamento entre conjuntos, eventos isolados, duplicata concorrente, `processed_event`), `announcements-http.test.ts` (matriz de 403, validação 400/422, replay 200/201, 409, duplicata concorrente por HTTP, isolamento por cabeçalho).
- RN-6 (QA M6 F-08, #565, migration 0129): `crisis` exige categoria, justificativa e `approverId`; o aprovador é gravado em `announcement.approved_by`, coluna própria separada de `created_by`, e a API recusa o próprio publicador ou quem não seja membro do conjunto com papel `admin_ph`/`presidente_consejo`. Quem pode aprovar juridicamente segue PA-75/Q-2 (asesor legal + CEO).
- Desvios de §5 e §6 nesta PR: não existe `domain_event` (o outbox é `event_store`, ADR-020 com a decisão de reutilizar a tabela); `announcement` não tem `country_code`, `requires_ack` nem `status`; não há paginação por cursor (apenas `limit`, 1 a 100); `asamblea` e `patrocinio` respondem 422 `layerNotAvailable`; não há consumidores, `processed_event` fica sem uso além do teste; `contact-window.ts` não é usado (nada é enviado).
- Não existe ainda: `notification_recipient`, `message_template`, `dead_letter`, `jurisdiction_rule`, WhatsApp, e-mail e SMS (G-COMMS-EMAIL-SMS, G-LEGAL-WHATSAPP). Push existe só como Web Push (VAPID) pelo consumidor M74; FCM/APNs seguem atrás da interface `PushProvider`.
- Atualização (auditoria QA M6, issues 558-567): `POST /v1/communications/announcements/:id/read` responde 204 e grava `communications.notice.read.v1` na stream do aviso (idempotente, sem tabela nova); `GET /v1/communications/announcements/:id/deliveries` (só `admin_ph`/`presidente_consejo`) devolve os recibos de leitura in-app — sem `delivery_attempt` não há recibo por canal persistido, e os contadores de push do consumidor são só log. A camada `urgente` pede push prioritário (`priority: "high"` no `PushMessage`, `urgency: high` no Web Push). O teste T-3 virou teste de unidade: crash entre o handler e o `markPublished` mantém o evento não publicado e o próximo ciclo do relay o entrega de novo (at-least-once; o consumidor é idempotente via `processed_event`). O relay segue desligado por padrão (`OUTBOX_RELAY_ENABLED`) até a decisão de backlog registrada em `events/composition.ts`.
- Conflito de processo registrado (QA M6 F-09, #566): o §2 diz que nenhuma linha de código de comunicação entra antes de G-COMMS-PLATFORM e D-1, mas a PR 1 (migração 0094), a tela e o consumidor M74 já estão na main com o gate ainda `propuesto` e o ADR-020 com status conflitante (D-1). Reconciliar — aceitar o código como E0/teste mantendo o gate para envio em produção, ou reverter — é **decisão pendente do CTO/CEO**; este PR não a força. Até lá vale o estado auditado no topo desta spec e o relay desligado por padrão.
- RN-6 (QA M6 F-08, histórico): a matriz do §3 exigia aprovador registrado para `crisis`, mas a migração 0094 não tinha coluna de aprovador e a validação não o exigia; `created_by` não conta como aprovação. Corrigido na migration 0129 (`approved_by`, check, validação `approverId`, teste HTTP/RLS); fica aberto apenas o parecer jurídico de quem pode aprovar (PA-75/Q-2), que não impede o registro do aprovador.
- Atualização (#559/#561/#563, M6-3/M6-4): existem `notification_request`, `delivery_attempt` e `contact_preference` (migration 0126, `ENABLE`+`FORCE ROW LEVEL SECURITY`, policy `TO gestiaph_app` por `coproperty_id`). O consumidor de avisos grava `notification_request` (UNIQUE `(coproperty_id, dedupe_key)`) antes de entregar; registra `delivery_attempt` por destinatário e canal (`in-app` entregue; `push` enviado, falhou ou em fila; `email` aceito pela tabela, sem provedor) com UNIQUE `(channel, provider_ref)` como chave de idempotência do envio; e respeita opt-out de push (RN-4). `GET /:id/deliveries` devolve `reads` + `attempts`. `PUT /v1/communications/preferences/:channel` grava a preferência da própria persona (pessoa resolvida do usuário da sessão, nunca do corpo): `sms` responde 422 `channel_not_available` e opt-in de WhatsApp exige `consent: true` (RN-7). `delivery_attempt.recipient_id` guarda o id de usuário do Better Auth enquanto `notification_recipient` não existir; `announcement_id` em `notification_request` é o vínculo local para a rota de recibos.

Evidência anterior, mantida: `apps/api/src/app.ts` não tinha rota de comunicação antes da PR 1; `packages/contracts/src/` não tem envelope de evento nem contrato de aviso; falsos positivos da busca (`agent-card.ts`, `mcp-http.ts`, `mcp-transport.ts`, `dev-fixtures.ts`) continuam não sendo M6.

## 10. Testes

- T-1 (RN-1, US-1): aviso publicado no conjunto A não aparece no feed nem nos recibos do conjunto B. Teste de isolamento com dois conjuntos sintéticos (a criar; não existe fixture hoje).
- T-2 (RN-3, US-7): o mesmo `domain_event` processado duas vezes gera uma única `delivery_attempt` por canal.
- T-3 (RN-2): evento persistido no outbox e relay interrompido com `kill -9` é publicado após o restart; nada se perde.
- T-4 (RN-4, US-4): opt-out de push ou WhatsApp bloqueia o envio no mesmo ciclo, com sessão ativa.
- T-5 (RN-6, US-8): envio fora da franja é bloqueado para cobrança; `crisis` sem justificativa ou sem aprovador retorna 422.
- T-6 (RN-7, US-9): envio WhatsApp sem `contact_preference` com opt-in vigente é rejeitado.
- T-7 (RN-8): template sem `status` aprovado não é publicado.
- T-8 (RN-10): `layer = patrocinio` em aviso de PQRS ou mora é rejeitado.
- T-9 (API): POST `/v1/communications/announcements` sem `Idempotency-Key` retorna 400; repetição com corpo distinto retorna 409.
- T-10 (matriz): residente chamando POST de publicação retorna 403.
- T-11 (NFR, durabilidade): valores de retenção do broker não são fixados por teste até G-NATS-DURABILIDADE.
- T-12 (RN-1, RN-3, §9 leitura): cinco marcas concorrentes de dois leitores na mesma stream do aviso respondem 204 e gravam exatamente um `communications.notice.read.v1` por leitor (`apps/api/src/modules/communications/announcements-http.test.ts`, com base de dados).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes principais: `docs/programa/gates/cluster-plataforma.md` (Rodadas 2 e 5), `docs/programa/gates/cluster-juridico-privacidade.md` (Rodada 4), `docs/programa/debates/debate-integracoes.md` (Rodada 4), `debate-coo.md` (R2), `debate-cco.md` (Rodada 1), `debate-cpo.md`, `debate-critic.md`.

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-13 neste debate. Aprovou a proposta de produto de comunicações em 2026-12-08 (`modulo-comunicaciones-conjunto.md`, `owner_decision`). | Status de ADR-020 (D-1) e canal WhatsApp (D-7) pendentes |
| CTO | Outbox antes de qualquer envio (RN-2); idempotência por `dedupe_key`; broker NATS. Redis Streams rejeitado (ADR-020). | Sem RLS (G-TENANT) não entra em produção. Compatibilidade NATS com Bun (G-NATS-BUN) antes de código de relay |
| SD | Contexto `comunicaciones` consumidor de eventos de M3, M5, M7, M8, M9, M10, M11 (`docs/programa/catalogo-modulos.md:144-146`). Não misturar notificação com ledger financeiro. | Limite de contexto precisa de NFR por contexto (`docs/architecture/mapa-contextos-nfr.md`) |
| SA | Canal de saída único; bloco WhatsApp é stub no desenho (`debate-sa.md:56-58`). Propõe bloco WhatsApp com pré-requisitos legais antes de conectar. | Bloco WhatsApp só com G-LEGAL-WHATSAPP; "BSP" de `debate-integracoes.md` diverge de ADR-010 (D-7) |
| DP | Strategy por canal; Command para envio; outbox e consumidor idempotente conforme `docs/engineering/catalogo-padroes-gestiaph.md`. Uma regra de horário compartilhada por todos os canais. | Duplicar regra de horário por canal |
| CPO | Capas informativo, urgente, crise, assembleia, patrocínio. Demo P0 de M6 com aviso tras evento de portería (UX-D4). Copy es-CO escrito por humano antes de IA (`debate-cpo.md:307`). | Aviso de crise não pode depender de regra de horário sem dictamen (G-LEGAL-COMMS-HORARIO) |
| CFO | Provedor de e-mail e SMS tem custo; decisão CTO + CFO (G-COMMS-EMAIL-SMS). Limites de envio por custo (G-COMMS-LIMITES). | Sem SMS fallback prometido antes do provedor (D-4) |
| COO | Avisos do conjunto como canal oficial. Riscos: WhatsApp de pacotes sem opt-in (`debate-coo.md:78,219`). Ordem de entrega M3 → M4 → M6 (rótulo MVP em `debate-coo.md:87,180`). | Notificações de M4 separadas do canal WhatsApp até G-OPS (`debate-coo.md:221`) |
| CMO | Mensagem de comunicação como diferencial "menos WhatsApp" para a comunidade (`debate-cmo.md:17`). Copy não pode prometer nada normativo. | Copy só após G-LEGAL-MKT |
| CHRO | Sem impacto direto: comunicação de RH para vendors (`debate-chro.md:21`) não está no escopo de M6. | Nenhuma nesta versão |
| CCO | Patrocínio rotulado só em plantilla não crítica, default desligado, nunca em PQRS ou mora (`debate-cco.md:27,52,215`). Inventário DPT-16. | Patrocínio pago só com G-ADS |
| CCS | Sem menção a M6 em `debate-ccs.md`. Comunicação de corte de versão (T-24h) é do CCS, separada do M6. | Pendente de leitura do CCS sobre o aviso de SAC (M33 fora de escopo) |
| CSO | Sem menção a M6 em `debate-cso.md`. Posição derivada de ADR-010 e da spec §10: credenciais e tokens cifrados, fora de log. | Retenção pendente (Q-3); contatos são PII |
| Legal | Sem parecer. Ley 2300 (arts. 3 e 4), Habeas opt-in e ToS Meta para WhatsApp, retenção e subprocessadores (e-mail, SMS, WhatsApp; `debate-legal.md:129`) ficam `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. | Q-1, Q-2, Q-3, Q-5, Q-7 |
| Crítico | Aprovado com bloqueios. Rodada 4 do cluster jurídico (itens 12 a 16): a spec §7 não pode dizer "aplicado" sem dictamen; WhatsApp sem opt-in é risco; retenção sem número legal. R58 (`critico-consolidado.md:196`): envio duplicado e contato fora de franja. | C-1 a C-5 abaixo |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Status do ADR-020: `proposed` no frontmatter, "este ADR accepted" na linha 44, `propuesto` no gate. | `ADR-020:2-4,44`; `critico-consolidado.md:75` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): ADR-020 tratado como `proposed` até aceite registrado; corrigir a linha 44: registro de status inconsistente; não se promove ADR sem decisão |
| D-2 | Horário Ley 2300 além de cobrança e lembrete de expensas (avisos operativos, crise). A spec §7 diz "Aplicado no desenho (ADR-019)" enquanto o gate está aberto. | `plataforma-…eventos.md:140-141`; `cluster-juridico-privacidade.md:83`; ADR-019 aplicabilidade a PH não confirmada | `pendente asesor` |
| D-3 | `emergency_override` (produto: urgente pode furar opt-out) vs `crisis` (ADR-020: fora da janela com justificativa). Quem pode furar opt-out e por qual categoria. | `modulo-comunicaciones.md:75`; ADR-020 decisão 7; `modulo-comunicaciones-conjunto.md:21` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): emergency_override só para a categoria de emergência, por admin PH ou portaria, com log obrigatório: crisis fica com justificativa; marketing nunca fura opt-out |
| D-4 | SMS fallback no urgente (produto) vs provedor de SMS não escolhido (G-COMMS-EMAIL-SMS). Urgente sem SMS até provedor? | `modulo-comunicaciones-conjunto.md` (capa Urgente); `critico-consolidado.md:76` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): urgente sem SMS até provedor escolhido; usar push e e-mail: não se fixa provedor sem decisão de G-COMMS-EMAIL-SMS |
| D-5 | Histórico de 12 meses (produto) e retenção de logs (gate aberto), e o valor "60 dias" de `debate-cso-detalle-es-co.md:120` (sem base). | `modulo-comunicaciones.md`; `cluster-juridico-privacidade.md:84,Rodada 4` | `pendente asesor` |
| D-6 | Runtime: Bun 1.4.5 (ADR-020, decisão 15) vs Node >= 20 (Baileys 7.1.1). Se o NATS ou o WhatsApp ficar em Node, o runtime muda por serviço. | `ADR-020:37`; `integracion-comunicaciones-whatsapp.md:80` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): runtime por serviço, Bun como padrão e Node LTS onde a biblioteca exigir (Baileys), registrado em ADR: evita forçar uma biblioteca fora do runtime padrão |
| D-7 | Canal WhatsApp: ADR-010 (Baileys, `accepted`) vs `debate-integracoes.md` R4 (BSP / Cloud API). | `ADR-010`; `debate-integracoes.md:162-199` | `aceita` (D6, Julio 2026-12-12, supersede a decisão de 2026-12-10): WhatsApp só via Baileys não oficial, número da administradora/condomínio, opt-in, ritmo conservador, fallback email/push; nunca API oficial/BSP |
| D-8 | Quem coleta e responde pelo opt-in de WhatsApp: conjunto, administração ou GestiaPH. | `cluster-juridico-privacidade.md` Rodada 4, item 14 | `pendente asesor` |
| D-9 | Identidade de IDs: M6 aparece 3 vezes no catálogo (`catalogo-modulos.md:32,38,40`) com cabeçalhos M1–M14, M1–M31 e M1–M40. M24 é "Proveedores" no catálogo (`:61`) e WhatsApp em `debate-integracoes.md`. M21 é "Seguridad" em `debate-cso.md` e "integrações main" em `debate-coo.md:11`. | `catalogo-modulos.md`; debates citados | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): o catálogo principal é a fonte de IDs; linhas duplicadas são removidas e o catálogo é corrigido: decisão de organização, sem efeito de produto |
| D-10 | Isolamento por `coproperty_id` com RLS e teste de vazamento antes de produção. | `critico-consolidado.md:21`; ADR-020 §4 | `aceita` (engenharia; depende de G-TENANT) |
| D-11 | Outbox antes de qualquer envio (RN-2). | `plataforma-…eventos.md` §5; G-COMMS-PLATFORM | `aceita` (engenharia; critério do gate) |
| D-12 | Patrocínio fora de avisos críticos, default desligado (RN-10). | `debate-cco.md:52,215` (aceito pelo CEO) | `aceita` |
| D-13 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou canal brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: envio antes de outbox, preferências e horário viola G-COMMS-PLATFORM e a R58. Bloqueio de código.
- C-2: WhatsApp sem opt-in registrado ou sem análise de ToS Meta expõe conta e residentes. Bloqueio de CM-4 e do MSA.
- C-3: "aplicado no desenho" (spec §7) e gate aberto se contradizem. D-2 não pode ser fechada pela spec.
- C-4: SMS fallback prometido sem provedor. D-4 bloqueia a promessa.
- C-5: IDs de M6 repetidos e nomes de M24 e M21 em conflito. D-9 bloqueia o backlog por número.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿Arts. 3 y 4 de la Ley 2300 aplican a avisos operativos (corte de agua, ascensor) y a la excepción `crisis`, o solo a cobranza y expensas? (D-2) | asesor legal |
| Q-2 | ¿Qué registro y aprobador exige la excepción `crisis`, y quién responde por el envío fuera de franja? | asesor legal + CEO |
| Q-3 | ¿Cuál es el plazo de retención de eventos, entregas y logs de comunicación, y qué normas de protección de datos, tributarias y contables aplican en cada país? (D-5) | asesor legal + CTO |
| Q-4 | ¿Pueden enviarse avisos de WhatsApp a residentes sin opt-in registrado, y en qué condiciones? ¿Quién recoge el consentimiento? (D-8) | asesor legal + CTO |
| Q-5 | ¿Usar Baileys (cliente no oficial) viola los ToS de Meta y qué riesgo asume GestiaPH y el cliente? ¿Puede el MSA incluir "WhatsApp incluido"? (D-7) | asesor legal + CEO |
| Q-6 | ¿Cómo se mapean los perfiles P-ADM, P-COP, P-AUTO, P-RES y P-OTR a los roles de código (`apps/api/src/auth/roles.ts`), y qué definición tienen P-AUTO y P-OTR? | CEO + CTO |
| Q-7 | ¿`emergency_override` (producto) y `crisis` (ADR-020) son la misma excepción? ¿Quién puede furar el opt-out? (D-3) | CEO + asesor legal |
| Q-8 | ¿Cuál de los tres registros M6 del catálogo es el canónico, y qué IDs tienen M21 y M24? (D-9) | CEO + producto |
| Q-9 | ¿Puede el sistema guardar y procesar datos de residentes fuera del país de origen, y qué transferencia internacional exige cada país de la expansión? Requisito previo a cada expansión. | asesor legal por país |

## 13. Riscos e dependências (máx 5)

1. Envio sem outbox, preferência ou horário (duplicidade e contato fora de franja). Mitigação: RN-2, RN-3, T-2 a T-6.
2. Conta WhatsApp bloqueada por ToS ou contato sem Habeas (G-LEGAL-WHATSAPP). Mitigação: CM-4 só após gate.
3. Vazamento entre conjuntos (G-TENANT). Mitigação: RLS e T-1.
4. Promessa de SMS e e-mail sem provedor (G-COMMS-EMAIL-SMS). Mitigação: D-4.
5. Modo `crisis` usado como brecha para contato fora de franja (D-2, D-3). Mitigação: justificativa e aprovador obrigatórios (RN-6).

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-13).

## 15. Backlog (IDs `M6-<n>`)

- M6-1: outbox (`domain_event`, `processed_event`), envelope versionado e relay; teste de `kill -9`. Épica E1. Depende de G-COMMS-PLATFORM, D-1, G-NATS-BUN, G-NATS-DURABILIDADE (CM-0).
- M6-2: tabela `announcement` com RLS por `coproperty_id`, API de publicação e feed in-app, com RN-1 e T-1. Épica E1. Depende de G-TENANT.
- M6-3: consumidor idempotente, `notification_request` e entrega in-app com recibo de leitura (CM-1). Épica E1. Depende de M6-1 e M6-2.
- M6-4: `contact_preference`, opt-out e push (FCM e APNs) com recibos (CM-2). Épica E2. GA depende de G-COMMS-RETENCION e G-TENANT.
- M6-5: horário por categoria, `crisis` com justificativa e templates aprovados (CM-3). Épica E2. Depende de G-LEGAL-COMMS-HORARIO, D-2, D-3, G-LEGAL-MKT.
- M6-6: canal WhatsApp via Baileys por `coproperty_id`, com opt-in e template fora de janela (CM-4). Épica E2. Depende de G-LEGAL-WHATSAPP, G-WA-TEMPLATE, D-7, D-8.
- M6-7: e-mail e SMS (CM-5). Épica E2. Depende de G-COMMS-EMAIL-SMS, D-4.
- M6-8: retenção de entregas e logs e limites por conjunto e canal. Épica E2. Depende de G-COMMS-RETENCION, G-COMMS-LIMITES, D-5.
