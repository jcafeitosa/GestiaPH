---
title: ADR-020 — Plataforma de comunicaciones, notificaciones y eventos
status: accepted
decision_date: 2026-12-08
decided_by: CTO (aceite registrado 2026-12-14)
locale: pt-BR
---

# ADR-020: Plataforma de comunicaciones, notificaciones y eventos

## Contexto

- A plataforma tem vários módulos que emitem fatos (portaria, PQRS, reservas, tarefas, incidentes de segurança, cobrança, pagamentos) e vários que precisam avisar pessoas (M6 avisos, M5 PQRS, M7 reservas, M11 tarefas, M21 portaria).
- Hoje existem só regras soltas: `catalogo-padroes-gestiaph.md` (outbox e consumidor idempotente com `event_id`), `mapa-contextos-nfr.md` (contexto `communications` com M6 e M19; `integrations` com Baileys) e ADR-010 (WhatsApp por Baileys, sessão por `coproperty_id`).
- Não existe contrato de evento, motor de preferências, status de entrega nem regra de horário. Sem isso cada módulo implementaria o seu próprio envio, com risco de duplicar mensagens e de violar opt-in.
- O código atual (`apps/api/src/integrations/agents/`) não tem nenhum publicador de eventos de domínio.

## Decisão

Decisão aceita pelo CTO: **NATS JetStream atrás de adapter**, com o **outbox em Postgres como fonte de verdade** (o JetStream é transporte).

1. **Outbox transacional.** Toda mudança de estado de domínio grava a linha `domain_event` na mesma transação. Nenhum módulo publica direto em canal externo.
2. **Envelope versionado.** `event_id` (UUIDv7), `type` no formato `<contexto>.<agregado>.<fato>.v<n>`, `coproperty_id` obrigatório (`management_company_id` nos eventos de L1), `occurred_at`, `actor`, `correlation_id`, `causation_id`, `payload` validado por schema em `packages/contracts`. Evolução só aditiva; mudança quebrante cria `v<n+1>`.
3. **Relay e consumidores.** O acesso ao JetStream (publish/consume) fica atrás de um adapter: trocar o transporte não muda outbox, envelope nem consumidores. Um worker lê o outbox com `FOR UPDATE SKIP LOCKED` (lote ≤ 100) e publica no JetStream com `Nats-Msg-Id = event_id`. `published_at` é gravado **por linha**, somente após o PubAck. O Postgres é a fonte de verdade; o JetStream é transporte. O relay lê `published_at IS NULL` ordenado por `seq` e **não usa cursor**: uma transação tardia pode commitar com `seq` menor e seria pulada. Cada consumidor grava `processed_event(consumer, event_id)` na mesma transação do efeito e confirma (ack) só após o commit. A deduplicação do stream cobre só a janela configurada (padrão 2 min); além disso, o **NATS rejeita versões MQTT v5 ou superiores** (apenas v3.1.1 é aceito), conforme https://docs.nats.io/learn/mqtt/. Dispositivos OEM com firmware v5 não poderão publicar até upgrade ou ponte.
4. **UUID do event_id.** O padrão adotado para o campo `event_id` nas linhas `domain_event` é **UUIDv7** (ex.: `docs/architecture/adr/ADR-020:22-23`). Migrações existentes (`0004_event_store.sql`, `0091_outbox_relay_functions.sql`, `0133_platform_outbox_relay.sql`) já contemplam UUIDv7. A ADR-024 referencia UUIDv4, mas a base única definida neste ADR-020 usa UUIDv7; event_store com UUIDv4 ficará em módulo separado, conforme decisão do Banco (item 2 do Advisor: divergências 2026-12-16).
5. **Outbox transacional.** Toda mudança de estado de domínio grava a linha `domain_event` na mesma transação. Nenhum módulo publica direto em canal externo.dela, vale só `processed_event`.
4. **Notificação como intenção.** Um consumidor de `communications` transforma o evento em `notification_request` (com `dedupe_key`). O resolvedor calcula audiência, aplica preferências, opt-in, horário e limites, e cria uma `delivery_attempt` por destinatário e canal.
5. **Canais como adaptadores.** `in_app` e `push` (FCM e APNs, já no catálogo) são o núcleo. `whatsapp` só enfileira na outbox de `integrations/whatsapp/` (ADR-010). `email` e `sms` ficam **sem provedor escolhido**: a escolha exige linha no catálogo, doc oficial e versão latest estável antes de qualquer código.
6. **Consentimento.** Duas categorias: `operativa` (PQRS, reservas, tarefas, incidentes, avisos legais do conjunto) e `comercial` (marketing, patrocínio M29). WhatsApp e comercial exigem opt-in registrado. Operativa respeita o canal preferido, mas nunca cai em canal sem opt-in quando a lei exigir.
7. **Horário.** Arts. 3 e 4 da Ley 2300 aplicam-se por padrão à cobrança e ao lembrete de expensas (ADR-019). Avisos de emergência (modo `crisis`, M6) saem fora da janela, com registro de justificativa; a extensão a outras categorias depende de dictamen Legal (G-LEGAL-COMMS-HORARIO).
8. **Entrega normalizada.** `delivery_attempt.status` ∈ {`queued`, `sent`, `delivered`, `read`, `failed`, `dead`}. Recibos de provedores entram por webhook ou evento do adaptador e atualizam a tentativa; `read_at` alimenta M6.
9. **Retries e dead letter.** Backoff exponencial com teto; ao esgotar, estado `dead` visível para admin e para L0. Nenhum retry sem `dedupe_key`.
10. **Multi-tenant.** Toda tabela da plataforma tem `coproperty_id` e RLS. Um contexto não lê tabela de outro; só consome evento (`mapa-contextos-nfr.md`).
11. **Logs sem conteúdo.** Logs e métricas guardam `event_id`, tipo, canal e status; nunca corpo de mensagem nem telefone em claro.
12. **Topologia NATS (revisada após os debates).**
- Subject = `type` do evento com sufixo de tenant: `<contexto>.<agregado>.<fato>.v<n>.<admin_id>.<coproperty_id>` (convenção no item 17). `coproperty_id` continua obrigatório no envelope (item 2) e é validado contra o subject; a RLS no Postgres segue obrigatória — a permissão de subject no JWT é a segunda camada de isolamento.
- Um stream por contexto produtor, com `filter_subjects` por tipo. Stream `COMMS_DISPATCH` em `workqueue` para envio por canal.
- Consumidores `durable` em pull, `AckExplicit`, `max_deliver` limitado (proposta: 8) e backoff de `nak` (proposta: de 30 s a 2 h).
- Dead letter: fonte primária é `dead_letter` no Postgres. O advisory `MAX_DELIVERIES` é só alarme, porque não carrega payload.
13. **MQTT dos dispositivos é requisito** (confirmado pelo usuário). Mosquitto atual é anônimo e sem TLS: autenticação e TLS são pré-requisito de produção. Versão e QoS do protocolo dos dispositivos: `[NÃO VERIFICADO]`, pendente de fornecedor. Segundo o código do nats-server (`mqtt.go`, verificado por agente de debate, a reconfirmar), NATS MQTT aceita só v3.1.1.
14. **Hospedagem: self-host em container** (`nats:2.15.3`, `-js`, volume em `/data`), no compose local e na infra OrbStack. Synadia Cloud fica fora desta fase.
15. **Runtime: Bun** (escolha do usuário). Condição: teste de compatibilidade de `@nats-io/jetstream` sob Bun 1.4.5 (publish, consume, ack e reconexão) antes de qualquer código de relay. Se falhar, relay e consumidores vão para Node ≥ 22 dedicado.
16. **Durabilidade:** o `sync` do file store precisa ser confirmado na doc oficial e testado com `kill -9` antes de produção.
17. **Convenção de subjects e tenancy NATS (decidida com o aceite):**
   - **Accounts por ambiente/contexto:** um account NATS por ambiente e por contexto produtor; nenhum account mistura ambientes nem produtores de contextos distintos. O `<admin_id>` do subject identifica esse account emissor.
   - **Subject com tenant:** todo subject de evento termina em `.<admin_id>.<coproperty_id>` — formato completo `<contexto>.<agregado>.<fato>.v<n>.<admin_id>.<coproperty_id>`. O relay publica cada evento sob o `admin_id`/`coproperty_id` do envelope; divergência subject × envelope rejeita a publicação.
   - **Isolamento por permissão de subject no JWT:** a credencial (usuário do serviço ou do tenant) é emitida com permissões de publish/subscribe limitadas aos subjects do seu `admin_id` + `coproperty_id`, sem wildcard que cruze tenants ou accounts. Assinante só recebe evento da própria copropiedad; a RLS no Postgres continua valendo para leitura das tabelas.
   - **Teste negativo de acesso cruzado (critério de aceite):** usuário/serviço da copropiedad A tentando publicar ou assinar subject com o `coproperty_id` de B (ou de outro `admin_id`) recebe negação do broker, e o consumidor durable de A não recebe evento de B. Sem esse teste verde, o adapter não entra em produção.

## Consequências

- Positivas: um ponto de envio, opt-in aplicado uma vez, rastreabilidade por `correlation_id`, reprocesso seguro.
- Negativas: latência extra de um salto (outbox → stream); mais tabelas e um worker a operar; schema de evento vira contrato público interno.
- Gates: **G-COMMS-PLATFORM** fechado por este ADR `accepted` (adapter JetStream + outbox Postgres + convenção de subjects do item 17); seguem abertos os gates da triagem abaixo. **G-COMMS-EMAIL-SMS** (provedor), **G-LEGAL-COMMS-HORARIO** (extensão da Ley 2300 fora de cobrança), **G-COMMS-RETENCION** (prazo de retenção de eventos e entregas; sem fonte verificada no repo).

## Alternativas consideradas

- **Redis Streams (`ioredis` ou `node-redis`):** rejeitado. Exige AOF, volume e `noeviction`; replicação assíncrona pode perder escrita em failover; licença do Redis 8.x precisa de parecer. Reabrir se NATS falhar em teste de runtime ou custo.
- **BullMQ:** rejeitado. O backend PostgreSQL cria tabelas fora das policies RLS da app; Redis não tem RLS; criaria segundo sistema de durabilidade. Reabrir se houver necessidade de UI operacional de filas.
- **Só Postgres, sem broker:** viável e mais simples. Fica como plano de contingência se o NATS não for aprovado em operação ou custo.

## Não decidido

- Provedor de e-mail e de SMS.
- Prazo de retenção de `domain_event` e `delivery_attempt`.
- Limites de envio por conjunto e por canal (valores numéricos).
- Protocolo MQTT dos dispositivos (versão, QoS, retained, will, TLS, autenticação): pendente de fornecedor.
- Limites de durabilidade do file store (`sync`) e valores de `max_age`, `max_bytes` e réplicas: dependem de G-COMMS-RETENCION e de teste de carga.

## Triagem da §13 da spec

Classificação das pendências da [especificação técnica §13](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md), registrada neste aceite (CTO, 2026-12-14): **muda a decisão central** = pode alterar outbox/adapter, envelope, subjects/tenancy ou regras de consentimento/horário; **detalhe de implementação** = valor, provedor plugável ou teste operacional, com o desenho já fixado.

| ID | Pendência | Classe | Razão / efeito | Dono |
| --- | --- | --- | --- | --- |
| G-COMMS-EMAIL-SMS | Provedor de e-mail e de SMS | Detalhe de implementação | Encaixa no adapter de canal (item 5 já exige catálogo, doc oficial e latest antes de código); não muda outbox, envelope nem subjects | CTO + CFO |
| G-LEGAL-COMMS-HORARIO | Extensão do horário Ley 2300 além de cobrança | Muda a decisão central (em aberto) | Muda o escopo da regra de horário/consentimento (itens 6–7); o default cobrança/lembrete já está decidido, a extensão exige dictamen Legal | Legal |
| G-COMMS-RETENCION | Prazo de retenção de eventos, entregas e logs | Detalhe de implementação | Define valores (`max_age`/`max_bytes`) do stream; não muda fonte de verdade, adapter nem subjects | Legal + CTO |
| G-COMMS-LIMITES | Limites numéricos por conjunto e canal | Detalhe de implementação | O enforcement já é do consumidor de `communications` (item 4); faltam só os valores | CFO + Ops |
| G-WA-TEMPLATE | Template WhatsApp fora da janela de sessão | Detalhe de implementação | Regra do adaptador `integrations/whatsapp/` (item 5, ADR-010); a plataforma de eventos não muda | Legal + CTO |
| G-NATS-TENANCY | Accounts por contexto ou por `coproperty` | Muda a decisão central — **decidida** | Subjects passam a terminar em `.<admin_id>.<coproperty_id>` com isolamento por JWT (item 17); substitui a redação anterior do item 12 | CTO |
| G-NATS-DURABILIDADE | `sync` do file store, `kill -9`, valores de retenção | Detalhe de implementação (gate de produção) | O item 16 já exige confirmar na doc oficial e testar antes de produção; os valores não mudam o desenho | CTO + Ops |
| G-MQTT-DISPOSITIVOS | Protocolo, versão, QoS, TLS e autenticação dos dispositivos | Detalhe de implementação (borda) | O item 13 já fixa MQTT com TLS/auth como pré-requisito; o protocolo de borda não muda a plataforma de eventos | Ops + fornecedor |
| G-NATS-BUN | Compatibilidade `@nats-io/jetstream` com Bun 1.4.5 (ou fallback Node) | Detalhe de implementação | O item 15 já decide o fallback Node ≥ 22; o adapter (item 3) absorve o runtime do relay/consumidores | CTO |

## Referências

- [Especificação técnica](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md)
- [ADR-010](ADR-010-whatsapp-baileys.md), [ADR-019](ADR-019-operacion-por-agentes-humanos-residuales.md)
- [Módulo M6](../../product/modulo-comunicaciones-conjunto.md)
- [Padrões](../../engineering/catalogo-padroes-gestiaph.md), [contextos](../mapa-contextos-nfr.md)
