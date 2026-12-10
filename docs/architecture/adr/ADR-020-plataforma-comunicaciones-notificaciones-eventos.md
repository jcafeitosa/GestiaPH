---
title: ADR-020 — Plataforma de comunicaciones, notificaciones y eventos
status: proposed
decision_date: 2026-12-08
locale: pt-BR
---

# ADR-020: Plataforma de comunicaciones, notificaciones y eventos

## Contexto

- A plataforma tem vários módulos que emitem fatos (portaria, PQRS, reservas, tarefas, incidentes de segurança, cobrança, pagamentos) e vários que precisam avisar pessoas (M6 avisos, M5 PQRS, M7 reservas, M11 tarefas, M21 portaria).
- Hoje existem só regras soltas: `catalogo-padroes-gestiaph.md` (outbox e consumidor idempotente com `event_id`), `mapa-contextos-nfr.md` (contexto `communications` com M6 e M19; `integrations` com Baileys) e ADR-010 (WhatsApp por Baileys, sessão por `coproperty_id`).
- Não existe contrato de evento, motor de preferências, status de entrega nem regra de horário. Sem isso cada módulo implementaria o seu próprio envio, com risco de duplicar mensagens e de violar opt-in.
- O código atual (`apps/api/src/integrations/agents/`) não tem nenhum publicador de eventos de domínio.

## Decisão

1. **Outbox transacional.** Toda mudança de estado de domínio grava a linha `domain_event` na mesma transação. Nenhum módulo publica direto em canal externo.
2. **Envelope versionado.** `event_id` (UUIDv7), `type` no formato `<contexto>.<agregado>.<fato>.v<n>`, `coproperty_id` obrigatório (`management_company_id` nos eventos de L1), `occurred_at`, `actor`, `correlation_id`, `causation_id`, `payload` validado por schema em `packages/contracts`. Evolução só aditiva; mudança quebrante cria `v<n+1>`.
3. **Relay e consumidores.** Um worker lê o outbox com `FOR UPDATE SKIP LOCKED` (lote ≤ 100) e publica no JetStream com `Nats-Msg-Id = event_id`. `published_at` é gravado **por linha**, somente após o PubAck. O Postgres é a fonte de verdade; o JetStream é transporte. O relay lê `published_at IS NULL` ordenado por `seq` e **não usa cursor**: uma transação tardia pode commitar com `seq` menor e seria pulada. Cada consumidor grava `processed_event(consumer, event_id)` na mesma transação do efeito e confirma (ack) só após o commit. A deduplicação do stream cobre só a janela configurada (padrão 2 min); além dela, vale só `processed_event`.
4. **Notificação como intenção.** Um consumidor de `communications` transforma o evento em `notification_request` (com `dedupe_key`). O resolvedor calcula audiência, aplica preferências, opt-in, horário e limites, e cria uma `delivery_attempt` por destinatário e canal.
5. **Canais como adaptadores.** `in_app` e `push` (FCM e APNs, já no catálogo) são o núcleo. `whatsapp` só enfileira na outbox de `integrations/whatsapp/` (ADR-010). `email` e `sms` ficam **sem provedor escolhido**: a escolha exige linha no catálogo, doc oficial e versão latest estável antes de qualquer código.
6. **Consentimento.** Duas categorias: `operativa` (PQRS, reservas, tarefas, incidentes, avisos legais do conjunto) e `comercial` (marketing, patrocínio M29). WhatsApp e comercial exigem opt-in registrado. Operativa respeita o canal preferido, mas nunca cai em canal sem opt-in quando a lei exigir.
7. **Horário.** Arts. 3 e 4 da Ley 2300 aplicam-se por padrão à cobrança e ao lembrete de expensas (ADR-019). Avisos de emergência (modo `crisis`, M6) saem fora da janela, com registro de justificativa; a extensão a outras categorias depende de dictamen Legal (G-LEGAL-COMMS-HORARIO).
8. **Entrega normalizada.** `delivery_attempt.status` ∈ {`queued`, `sent`, `delivered`, `read`, `failed`, `dead`}. Recibos de provedores entram por webhook ou evento do adaptador e atualizam a tentativa; `read_at` alimenta M6.
9. **Retries e dead letter.** Backoff exponencial com teto; ao esgotar, estado `dead` visível para admin e para L0. Nenhum retry sem `dedupe_key`.
10. **Multi-tenant.** Toda tabela da plataforma tem `coproperty_id` e RLS. Um contexto não lê tabela de outro; só consome evento (`mapa-contextos-nfr.md`).
11. **Logs sem conteúdo.** Logs e métricas guardam `event_id`, tipo, canal e status; nunca corpo de mensagem nem telefone em claro.
12. **Topologia NATS (revisada após os debates).**
- Subject = `type` do evento: `<contexto>.<agregado>.<fato>.v<n>`. `coproperty_id` fica no envelope, não no subject. Isolamento de tenant vem de RLS no Postgres, não de nome de subject.
- Um stream por contexto produtor, com `filter_subjects` por tipo. Stream `COMMS_DISPATCH` em `workqueue` para envio por canal.
- Consumidores `durable` em pull, `AckExplicit`, `max_deliver` limitado (proposta: 8) e backoff de `nak` (proposta: de 30 s a 2 h).
- Dead letter: fonte primária é `dead_letter` no Postgres. O advisory `MAX_DELIVERIES` é só alarme, porque não carrega payload.
13. **MQTT dos dispositivos é requisito** (confirmado pelo usuário). Mosquitto atual é anônimo e sem TLS: autenticação e TLS são pré-requisito de produção. Versão e QoS do protocolo dos dispositivos: `[NÃO VERIFICADO]`, pendente de fornecedor. Segundo o código do nats-server (`mqtt.go`, verificado por agente de debate, a reconfirmar), NATS MQTT aceita só v3.1.1.
14. **Hospedagem: self-host em container** (`nats:2.15.3`, `-js`, volume em `/data`), no compose local e na infra OrbStack. Synadia Cloud fica fora desta fase.
15. **Runtime: Bun** (escolha do usuário). Condição: teste de compatibilidade de `@nats-io/jetstream` sob Bun 1.4.5 (publish, consume, ack e reconexão) antes de qualquer código de relay. Se falhar, relay e consumidores vão para Node ≥ 22 dedicado.
16. **Durabilidade:** o `sync` do file store precisa ser confirmado na doc oficial e testado com `kill -9` antes de produção.

## Consequências

- Positivas: um ponto de envio, opt-in aplicado uma vez, rastreabilidade por `correlation_id`, reprocesso seguro.
- Negativas: latência extra de um salto (outbox → stream); mais tabelas e um worker a operar; schema de evento vira contrato público interno.
- Gates novos: **G-COMMS-PLATFORM** (este ADR, `proposed`), **G-COMMS-EMAIL-SMS** (provedor), **G-LEGAL-COMMS-HORARIO** (extensão da Ley 2300 fora de cobrança), **G-COMMS-RETENCION** (prazo de retenção de eventos e entregas; sem fonte verificada no repo).

## Alternativas consideradas

- **Redis Streams (`ioredis` ou `node-redis`):** rejeitado. Exige AOF, volume e `noeviction`; replicação assíncrona pode perder escrita em failover; licença do Redis 8.x precisa de parecer. Reabrir se NATS falhar em teste de runtime ou custo.
- **BullMQ:** rejeitado. O backend PostgreSQL cria tabelas fora das policies RLS da app; Redis não tem RLS; criaria segundo sistema de durabilidade. Reabrir se houver necessidade de UI operacional de filas.
- **Só Postgres, sem broker:** viável e mais simples. Fica como plano de contingência se o NATS não for aprovado em operação ou custo.

## Não decidido

- Provedor de e-mail e de SMS.
- Prazo de retenção de `domain_event` e `delivery_attempt`.
- Limites de envio por conjunto e por canal (valores numéricos).
- Tenancy NATS: accounts por contexto ou por `coproperty`. Padrão proposto até decisão: accounts por contexto.
- Protocolo MQTT dos dispositivos (versão, QoS, retained, will, TLS, autenticação): pendente de fornecedor.
- Limites de durabilidade do file store (`sync`) e valores de `max_age`, `max_bytes` e réplicas: dependem de G-COMMS-RETENCION e de teste de carga.

## Referências

- [Especificação técnica](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md)
- [ADR-010](ADR-010-whatsapp-baileys.md), [ADR-019](ADR-019-operacion-por-agentes-humanos-residuales.md)
- [Módulo M6](../../product/modulo-comunicaciones-conjunto.md)
- [Padrões](../../engineering/catalogo-padroes-gestiaph.md), [contextos](../mapa-contextos-nfr.md)
