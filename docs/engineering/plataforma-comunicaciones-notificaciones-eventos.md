# Plataforma de comunicaciones, notificaciones y eventos

> Especificación técnica del ADR-020. Estado: **proposed**. Sin código hasta autorización del slice dev (Gate 4).
> Idioma: pt-BR (engenharia). Textos al usuario final: es-CO (ver plantillas, §6).

## 1. Escopo

| Dentro | Fora |
| --- | --- |
| Eventos de domínio (outbox, envelope, relay, consumidores) | Lógica de negocio de cada módulo |
| Notificações (intenção, audiência, preferências, horário, entrega) | Conteúdo editorial M6 (circulares, redação) — M6 e M19 |
| Canais: `in_app`, `push`, `whatsapp` (via integrations), `email` e `sms` (interfaces) | Escolha de provedor de e-mail e SMS (gate G-COMMS-EMAIL-SMS) |
| Templates es-CO versionados | Chat humano em tempo real (M33 SAC) |
| Observabilidade e dead letter | Retenção legal (gate G-COMMS-RETENCION) |

## 2. Componentes

```mermaid
flowchart LR
  subgraph Contextos
    P[porteria] & Q[pqrs M5] & R[reservas M7] & W[tareas M11] & S[seguridad M21] & F[finance]
  end
  P & Q & R & W & S & F -->|mesma transação| O[(domain_event)]
  O -->|relay SKIP LOCKED| ST[[NATS JetStream]]
  HW[dispositivos MQTT] -->|protocolo a confirmar| MQ[ingestão MQTT] --> ST
  ST --> C[Consumidor communications]
  C --> N[(notification_request)]
  N --> RS[Resolvedor: audiência, preferências, horário, limites]
  RS --> D[(delivery_attempt)]
  D --> IA[in_app]
  D --> PU[push FCM/APNs]
  D --> WA[(outbox WhatsApp)] --> WS[integrations/whatsapp]
  D --> EM[email: interface]
  D --> SM[sms: interface]
  WS & PU & EM & SM -->|recibo| D
```

Regras de fronteira:

- Contexto produtor só escreve `domain_event`. Não importa adaptador de canal.
- `integrations/whatsapp/` não lê tabelas de `communications`; recebe mensagem pela sua outbox.
- Consumidor de qualquer contexto grava só nas suas tabelas e em `processed_event`.

### 2.1 Topologia NATS

| Stream | Subjects | Retenção | Consumidores típicos |
| --- | --- | --- | --- |
| `PORTERIA` | `porteria.>` | limits | comunicações, M4 |
| `PQRS` | `pqrs.>` | limits | comunicações, M11 |
| `RESERVATION` | `reservation.>` | limits | comunicações |
| `WORKFORCE` | `workforce.>` | limits | comunicações |
| `COMMUNICATIONS` | `communications.>` | limits | comunicações |
| `FINANCE` | `finance.>` | limits | comunicações |
| `GOVERNANCE` | `governance.>` | limits | comunicações |
| `INTEGRATIONS` | `integrations.>` | limits | comunicações, M34 |
| `COMMS_DISPATCH` | `comms.dispatch.>` | workqueue | adaptadores de canal |

Consumidores são `durable` por (dono, stream). Valores de `max_age`, `max_bytes` e réplicas dependem de G-COMMS-RETENCION. Em self-host, réplicas = 1. O SSE de M6 não compartilha consumer: replay sai do Postgres por `seq` (ver §5 do ADR).

## 3. Envelope de evento

```ts
// packages/contracts — esquema ilustrativo, não implementado
type DomainEventEnvelope<P> = {
  event_id: string;            // UUIDv7
  type: string;                // "pqrs.case.created.v1"
  coproperty_id: string;       // obrigatório; eventos de L1 usam management_company_id
  occurred_at: string;         // ISO 8601 UTC
  actor: { kind: 'user' | 'agent' | 'system'; id: string };
  correlation_id: string;
  causation_id: string | null;
  payload: P;                  // validado pelo schema da versão
};
```

Convenções:

- `type`: `<contexto>.<agregado>.<fato passado>.v<n>`. Fato no passado (`created`, `paid`, `closed`).
- Payload contém IDs e campos mínimos. Não contém telefone nem e-mail nem texto livre de PQRS.
- Versão nova só para mudança quebrante. Campo novo opcional é aditivo e não exige versão nova.

### 3.1 Catálogo inicial de eventos (fonte: módulos do índice)

| Tipo | Produtor | Consumidores típicos |
| --- | --- | --- |
| `porteria.visit.registered.v1` | M3 | M4 (controle de acesso); comunicações não consome este evento por padrão |
| `porteria.incident.opened.v1` | M21 | M6 (se crise), M5 |
| `pqrs.case.created.v1` | M5 | M11 (roteamento), comunicações (confirmação ao residente) |
| `pqrs.case.status_changed.v1` | M5 | comunicações |
| `reservation.created.v1` / `reservation.cancelled.v1` | M7 | comunicações |
| `workforce.task.assigned.v1` / `workforce.task.completed.v1` | M11 | comunicações (operativa) |
| `communications.notice.published.v1` | M6 | comunicações (audiência) |
| `finance.invoice.issued.v1` | M8 | comunicações (cobrança com horário Ley 2300) |
| `finance.payment.received.v1` | M9 / Wompi | comunicações (recibo) |
| `governance.assembly.convened.v1` | M10 | comunicações (convocatoria) |
| `integrations.whatsapp.session.disconnected.v1` | integrations | M34 (auditoria), comunicações (alerta ao admin) |

Lista de eventos é contrato. Novos tipos entram por PR revisado com schema.

## 4. Persistência (esboço)

| Tabela | Campos-chave | Índice / restrição |
| --- | --- | --- |
| `domain_event` | `event_id` PK, `seq` bigint identity, `aggregate_version`, `type`, `coproperty_id`, `payload jsonb`, `occurred_at`, `published_at` | `(published_at) WHERE published_at IS NULL`; `seq` é ordem de leitura, não cursor |
| `processed_event` | `coproperty_id`, `consumer`, `event_id`, `processed_at` | PK `(consumer, event_id)` |
| `notification_request` | `id`, `coproperty_id`, `category` (`operativa`/`comercial`), `dedupe_key` UNIQUE, `source_event_id`, `template_id` | UNIQUE `(coproperty_id, dedupe_key)` |
| `notification_recipient` | `request_id`, `person_id`, `unit_id` (opcional), `status` | — |
| `delivery_attempt` | `id`, `recipient_id`, `channel`, `status`, `attempts`, `next_at`, `provider_ref`, `read_at` | `(channel, provider_ref)` |
| `contact_preference` | `person_id`, `coproperty_id`, `channel`, `category`, `opt_in_at`, `opt_out_at`, `source` | um registro vigente por combinação |
| `message_template` | `id`, `key`, `version`, `locale` (`es-CO`), `body`, `variables`, `approved_by`, `status` | UNIQUE `(key, version, locale)` |
| `dead_letter` | `id`, `coproperty_id`, `consumer`, `event_id`, `delivery_attempt_id` (opcional), `payload` ou referência, `reason`, `created_at` | — |

`dedupe_key` padrão: `<type>:<aggregate_id>:<recipient_id>:<channel>`.

## 5. Fluxo de entrega

1. **Gravação.** Serviço de domínio grava estado + `domain_event` na mesma transação.
2. **Relay.** Worker lê `published_at IS NULL` ordenado por `seq`, com `FOR UPDATE SKIP LOCKED`, em lote ≤ 100. Publica com `Nats-Msg-Id = event_id` e grava `published_at` **por linha** após o PubAck. Sem cursor por `seq` (ver ADR §3). Ordem só é garantida dentro do agregado, via `aggregate_version`.
3. **Consumo.** Consumidor verifica `processed_event`, aplica regra, grava `notification_request` com `dedupe_key`.
4. **Resolução.** Para cada destinatário:
   - Calcula canais permitidos pela `contact_preference` e pela categoria.
   - Aplica horário (§7). Fora da janela: agenda `next_at` ou bloqueia, conforme a regra.
   - Aplica limite por conjunto e por canal (§8).
   - Cria `delivery_attempt` com `status = queued`.
5. **Envio.** Adaptador envia. Sucesso → `sent`. Erro transitório → `attempts++`, `next_at` com backoff. Erro permanente → `failed`.
6. **Recibo.** Webhook ou evento do provedor → `delivered` / `read`. `read_at` disponível a M6.
7. **Esgotamento.** Após o teto de tentativas → `dead` + linha em `dead_letter` + alerta ao admin do conjunto.

## 6. Templates e idioma

- Templates versionados por `key` + `version` + `locale`. Produto ao usuário final sempre `es-CO`.
- Variáveis tipadas e validadas no envio. Nenhum template aceita HTML livre vindo de usuário.
- Aprovação: `approved_by` obrigatório para `status = active`. Quem aprova não é quem edita.
- Mensagem de WhatsApp fora de janela de sessão exige template aprovado. Este requisito depende de confirmação com a doc oficial de WhatsApp Business antes de qualquer envio; não é fato verificado neste repo.

## 7. Horário e consentimento

| Regra | Aplicação | Estado |
| --- | --- | --- |
| Ley 2300 art. 3 (franja de contato) | Cobrança e lembrete de expensas, por padrão | Aplicado no desenho (ADR-019) |
| Ley 2300 art. 4 | Cobrança, por padrão | Aplicado no desenho (ADR-019) |
| Exceção `crisis` (M6) | Emergência; registro de justificativa e aprovador | Depende de G-LEGAL-COMMS-HORARIO |
| Opt-in WhatsApp | Obrigatório para qualquer mensagem WhatsApp | ADR-010 |
| Opt-out | Respeitado de imediato; registra `opt_out_at`; comercial para no canal | Obrigatório |
| Operativa sem opt-in | Permitida no canal in-app; canais externos só se a categoria for operativa e houver base legal verificada | Dependência de Legal |

A tabela acima não cria direito novo. Onde a aplicabilidade não foi verificada, o gate fica aberto e o envio correspondente permanece bloqueado.

## 8. Limites e ritmo

- Limite por `coproperty_id` e canal: valor numérico não definido (fora de escopo deste documento).
- WhatsApp: ritmo por sessão Baileys, configurável, herdado de ADR-010 e de `integracion-comunicaciones-whatsapp.md`.
- Rajadas de eventos (ex.: fechamento de mês) são agregadas pelo resolvedor por `dedupe_key`, não enviadas uma a uma.

## 9. Idempotência e falhas

| Falha | Comportamento |
| --- | --- |
| Relay cai após publicar e antes de marcar | Reenvio do evento; consumidor descarta por `processed_event`. |
| Consumidor cai antes de gravar `notification_request` | Evento não é marcado como processado; reentrega. |
| Provedor devolve erro transitório | Retry com backoff; `attempts` limitado. |
| Provedor aceita e recibo se perde | Status fica `sent`; reconciliação periódica por `provider_ref` quando o provedor oferecer consulta. |
| Mesmo fato gera dois `dedupe_key` | Violação de UNIQUE; primeiro vence, o segundo é ignorado com log. |
| Timeout de publish após o servidor gravar | Reenvio com o mesmo `Nats-Msg-Id`; dedupe pela janela do stream; depois disso, `processed_event` decide. |

## 10. Observabilidade e segurança

- Métricas: lag do outbox (p95, p99), eventos por tipo, `delivery_attempt` por canal e status, taxa de `dead`.
- Logs: `event_id`, `type`, `coproperty_id`, `channel`, `status`. Sem corpo de mensagem e sem telefone ou e-mail em claro.
- Acesso: leitura de `delivery_attempt` e `dead_letter` restrita a admin do conjunto e a L0 com auditoria M34.
- Credenciais de canal (tokens FCM/APNs, sessão Baileys) fora do banco em claro (ADR-010 §3).

## 11. Testes (quando autorizado)

Verificação com dados sintéticos, sem rede externa:

- Consumidor duplicado com mesmo `event_id` não gera segundo `notification_request`.
- Opt-out bloqueia canal externo e mantém in-app para operativa.
- Mensagem fora da janela de horário é agendada, não enviada.
- Backoff esgotado vira `dead` e cria `dead_letter`.
- Schema inválido de payload é rejeitado antes de gravar o evento.
- Evento sem `coproperty_id` é rejeitado.
- Relay interrompido entre PubAck e UPDATE de `published_at`: reenvio não duplica efeito.
- Consumidor com `ack_wait` menor que o handler: reentrega não duplica efeito.
- `kill -9` do `nats-server` com eventos já com PubAck: nenhum evento perdido após reinício (CM-0).
- Compatibilidade `@nats-io/jetstream` sob Bun 1.4.5: publish, consume, ack e reconexão passam antes de código de relay.

## 12. Plano de slices

| Slice | Entrega | Critério de saída |
| --- | --- | --- |
| CM-0 | `domain_event` + relay + envelope em `packages/contracts`; teste de compatibilidade Bun e `kill -9` | Evento gravado e publicado uma vez, com retomada após falha simulada; durabilidade confirmada |
| CM-1 | Consumidor `communications`, `notification_request`, `in_app` | Duplicata não gera notificação; preferências aplicadas |
| CM-2 | `push` (FCM/APNs) e `delivery_attempt` com recibos | Status `delivered` e `read` atualizados; `dead` após teto |
| CM-3 | Horário, opt-in, templates es-CO versionados | Regra de horário testada; template sem aprovação não envia |
| CM-4 | Adaptador WhatsApp via outbox (ADR-010) | Só com G-LEGAL-WHATSAPP resolvido |
| CM-5 | `email` e `sms` | Só após G-COMMS-EMAIL-SMS (escolha de provedor no catálogo) |

Os slices CM-0 a CM-3 não dependem de provedor externo e podem ser verificados sem rede.

## 13. Decisões em aberto

| ID | Pergunta | Dono |
| --- | --- | --- |
| G-COMMS-EMAIL-SMS | Provedor de e-mail e de SMS (versão latest estável, doc oficial, linha no catálogo) | CTO + CFO (custo) |
| G-LEGAL-COMMS-HORARIO | Extensão de horário Ley 2300 além de cobrança | Legal |
| G-COMMS-RETENCION | Prazo de retenção de eventos, entregas e logs | Legal + CTO |
| G-COMMS-LIMITES | Limites numéricos por conjunto e canal | CFO + Ops |
| G-WA-TEMPLATE | Regra de template fora da janela de sessão no WhatsApp | Legal + CTO (confirmar doc oficial) |
| G-NATS-TENANCY | Accounts por contexto ou por `coproperty` (padrão proposto: contexto) | CTO |
| G-NATS-DURABILIDADE | `sync` do file store, `kill -9`, valores de retenção | CTO + Ops |
| G-MQTT-DISPOSITIVOS | Protocolo, versão, QoS, TLS e autenticação dos dispositivos | Ops + fornecedor |
| G-NATS-BUN | Compatibilidade `@nats-io/jetstream` com Bun 1.4.5 (ou fallback Node) | CTO |

## 14. Referências

- [ADR-020](../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)
- [ADR-010 — WhatsApp Baileys](../architecture/adr/ADR-010-whatsapp-baileys.md)
- [Integração WhatsApp](integracion-comunicaciones-whatsapp.md)
- [Padrões (outbox, idempotência)](catalogo-padroes-gestiaph.md)
- [Contextos](../architecture/mapa-contextos-nfr.md)
- [M6 — Comunicaciones](../product/modulo-comunicaciones-conjunto.md)
- [Stack catalog](stack-catalog.md) — NATS JetStream, FCM, APNs
