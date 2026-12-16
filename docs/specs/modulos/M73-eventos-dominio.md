---
modulo: M73
estado: parcial
completude: 55
dono: ARQ
prioridade: P0
---

# M73 Eventos de domínio: especificação técnica (reverse-spec)

> **Estado auditado (2026-12-12):** `parcial` · 55% · P0 · dono ARQ —
> [índice único de módulos](../../modulos/README.md). Spec nova da publicação da
> auditoria, escrita **a partir do código real** (reverse-spec): o código existe e
> é forte; faltavam spec e catálogo de eventos; o ADR-034 citado e inexistente foi escrito como `proposed` na correção A-17 da auditoria total.
> Status de preparação: `documentado` (debate de 15 papéis pendente; não é `pronto`).
> Jurisdição: `CO`; envelope carrega `country_code` quando o fato tem regra fiscal/legal.

## 1. Escopo

Entra: event store append-only transacional, envelope versionado, relay outbox
at-least-once, idempotência de consumidor, guarda de PII, catálogo de eventos por
módulo produtor e o contrato que M74 (notificações) e M75 (analytics) consomem.
Não entra: broker externo como fonte da verdade (Postgres é a fonte; transporte é
detalhe — ADR-020), eventos de UI/telemetria de uso (M37), MQTT de dispositivos
(M12/INT-MQTT, que pode publicar fatos aqui via ingestão).

## 2. Bloqueios

| Item | Estado | Efeito |
|---|---|---|
| ADR-034 (eventos) | proposed (escrito 2026-12-12, A-17) | Contrato de catálogo/envelope/consumo; aceite não decide topologia (ADR-020) |
| ADR-020 | proposed | Topologia NATS/JetStream não decidida; relay atual é Postgres |
| DLQ do relay | não evidenciada | Falha permanente de consumidor sem destino visível |

## 3. Atores e permissões e matriz de partes

Produtores: módulos de domínio (mesma transação da mudança de estado).
Consumidores: M74, M75 projectors, M6, integrações. Operação L0: observar relay,
reprocessar DLQ (quando existir) com auditoria. Nenhum ator externo publica direto.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | efeito do evento chega certo (notificação/registro) | habeas data: evento sem PII desnecessária | — | efeito no app/SAC | — | cota (D20) | SAC/PQRS |
| Módulo produtor | publicar sem acoplar consumidor | envelope versionado, catálogo por produtor | guarda de PII; contrato no CI | próprios eventos | emitir | — | via dono ARQ |
| Consumidor (M74/M75 e demais) | at-least-once sem duplicar efeito | idempotência, DLQ e reprocessamento | evento de um tenant nunca projeta em outro | eventos do âmbito | consumir/reprocessar | — | via dono ARQ |
| Admin_ph/administradora | trilha do que aconteceu no conjunto/carteira | leitura agregada autorizada | — | agregado do âmbito | — | assinatura (M60) | via SAC/contrato |
| Agente consumidor | reagir a evento com mandato | consumir dentro do escopo M64 | nunca ato HUMAN_ONLY por evento | eventos atribuídos | dentro do mandato | orçamento LLM | supervisor revisa |
| Plataforma (GestiaPH) | Postgres como fonte da verdade | — | broker externo não é fonte; ADR-034 proposed | métricas de relay/DLQ | — | custo da operação | — |

## 4. Histórias e regras de negócio

- US-1: Como módulo produtor, quero gravar o fato na mesma transação do estado,
  para nunca anunciar o que não commitou nem perder o que commitou.
- US-2: Como consumidor (M74/M75), quero entrega at-least-once com idempotência,
  para não duplicar notificação nem métrica.
- RN-1: nome do evento em 4 segmentos + versão (`<contexto>.<agregado>.<fato>.v<n>`),
  validado por regex; evolução só aditiva, quebra = `v<n+1>`.
- RN-2: envelope com `event_id`, tenant (`coproperty_id` ou âmbito L1/plataforma),
  `occurred_at`, ator, `correlation_id`/`causation_id`, payload mínimo validado.
- RN-3: payload **sem PII** desnecessária (pii-guard rejeita); quem precisa do dado
  lê a fonte sob RLS, não o evento.
- RN-4: consumidor grava `processed_event(consumer, event_id)` na mesma transação
  do efeito; ack só após commit.
- RN-5: dois outboxes coexistem (tenant × plataforma M61) — contrato único de
  envelope é obrigatório; unificar transporte é decisão ADR-020, não deste recorte.
- RN-6: catálogo de eventos publicado por módulo (quem emite o quê, payload,
  consumidores) é parte do DoD de módulo novo; evento sem catálogo não entra.

## 5. Modelo de dados (existente)

`event_store` append-only (migration 0004) com stream version otimista;
funções de relay (0091); `processed_event` para idempotência; outbox da plataforma
separado (M61). Policies novas nascem `TO gestiaph_app` (regra C); tabelas antigas
entram na varredura #634.

## 6. API

Sem API pública: biblioteca interna (`apps/api/src/events/`) — append na transação,
relay, registro de consumidor. Superfície de operação (saúde do relay/DLQ) é
backlog, atrás de papel L0.

## 7. Eventos

Este módulo **é** o barramento de fatos; não publica fatos de negócio próprios.
Exemplo real: `communications.notice.published.v1` (M6), `call.token.issued.v1` (M65).

## 8. Requisitos não funcionais

At-least-once; ordenação por stream, não global; retry com backoff e teto;
observabilidade do relay (lag, falhas) sem payload em log; retenção do event store
`[PENDENTE-ASESOR]` quando houver PII residual.

## 9. Estado real no repo (auditoria 2026-12-12)

Real e bem desenhado: `apps/api/src/events/` (event-store, outbox-relay,
pii-guard, platform-outbox + testes), migrations 0004/0091, padrão de nome
validado, `processed_event`. Lacunas: catálogo de
eventos por módulo não publicado, DLQ/retry policy não evidenciados, adesão dos
módulos ao DoD de eventos desconhecida (projectors M75 dependem disso).

**Delta integração (2026-12-12):** catálogo compartilhado em
`packages/contracts/src/events.ts` (11 tipos com payload verificado contra o
produtor, 9 nomeados sem verificar — consumidor não adivinha payload) e
composition root `apps/api/src/events/composition.ts`: o relay existia mas
**nunca era iniciado** e o consumidor wifi nunca era registrado; agora há loop
com `OUTBOX_RELAY_ENABLED=true` (desligado por padrão: ligar drena o backlog e
marca evento sem consumidor como publicado — decisão do operador, não efeito
de deploy) + `RELAY_DATABASE_URL`.

**Delta outbox (2026-12-14, #289):** a decisão de backlog de 2026-12-14 fica
registrada, mas o relay continua **desligado no deploy**
(`OUTBOX_RELAY_ENABLED: "false"` no ConfigMap `gestiaph-api-config`;
`RELAY_DATABASE_URL` vem do secret `gestiaph-api-secrets`). Ligar drena o
backlog e marca evento sem consumidor como publicado (perda silenciosa), então
só liga quando toda família de evento produzida tiver consumidor ou houver
DLQ. A `platform_outbox_event` deixou de ser fail-closed: a migration 0127 soma
`seq` (identity, ordenado) e `published_at`, troca o trigger append-only de
statement por um guard de linha que só permite `published_at NULL -> NOT NULL`
uma vez, e dá ao relay de plataforma (`gestiaph_relay`, `RELAY_DATABASE_URL`,
sem tenant) SELECT e UPDATE(published_at) por policies do relay, com UPDATE de
coluna. `PlatformOutbox` implementa `fetchUnpublished`/`markPublished`; nenhum
consumidor `platform.*` existe ainda, então o loop não drena essa outbox e,
quando drenar, deve usar `{ unhandled: "hold" }` (o default marcaria publicado o
que ninguém consumiu).

**Delta backlog (2026-12-16, Bloco 1 fatia 2):** ligar o relay deixou de
descartar o backlog. `parseUnhandledMode` só aceita o valor exato
`OUTBOX_RELAY_UNHANDLED=publish` para marcar evento sem consumidor como
publicado; sem a variável (ou com typo) o modo é `hold` — o evento fica
`published_at NULL`, os consumidores registrados recebem normalmente e os
tipos retidos são logados a cada passada (`unhandled_types`). Trade-off
registrado: evento retido segura os seguintes da mesma stream até o
consumidor existir ou o operador optar por `publish`; DLQ/backoff segue
backlog (T-M73-2). O relay continua desligado por padrão no deploy
(`OUTBOX_RELAY_ENABLED`), agora por decisão de operação, não por risco de
perda silenciosa.

## 10. Testes

Aceite (temático 11): todo produtor com envelope versionado e contrato no CI; consumidor idempotente com DLQ reprocessável; evento sem PII desnecessária. Testes numerados:

- T-M73-1 Existentes: event-store/outbox/relay/pii-guard (7 arquivos na auditoria).
- T-M73-2 DLQ e reprocessamento sem duplicar efeito no consumidor.
- T-M73-3 Contrato de envelope por produtor no CI (produtor novo sem catálogo falha).
- T-M73-4 Cross-tenant de consumidor: evento de um tenant nunca projeta em outro.
- T-M73-5 Matriz de partes: agente consumidor não executa ato HUMAN_ONLY a partir de evento.
- T-M73-6 Seed es-CO: eventos demo de PQRS/pagamento sem PII real.

## 11. Debate e decisões

Debate de 15 papéis pendente. ADR-020 (proposed) desenha outbox+JetStream; o
código atual é Postgres-only e esta spec descreve o real, não o proposto.
Decisão registrada (A-17): ADR-034 escrito como `proposed` a partir das RN desta spec; aceite segue o processo de ADR.

## 12. Perguntas abertas

- DLQ: tabela + UI L0 ou só alerta? Dono DB/ARQ.
- Transporte JetStream entra quando? Dono ARQ (ADR-020).

## 13. Riscos e dependências

M74 e M75 nascem sobre este contrato — mudar envelope depois custa caro;
dois outboxes sem contrato único geram divergência silenciosa.

## 14. Fora de escopo

Event sourcing completo de agregados (o store é outbox/fatos, não a fonte de
estado dos módulos); streaming externo para clientes.

## 15. Backlog

M73-1 catálogo de eventos por módulo publicado + checagem no docs-check;
M73-2 DLQ + reprocessamento auditado; M73-3 ADR-034 (escrito `proposed` em A-17; falta aceite);
M73-4 adesão DoD por módulo (projectors M75).
