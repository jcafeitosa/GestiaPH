---
modulo: M74
estado: parcial
completude: 25
dono: ARQ
prioridade: P0
---

# M74 Notificaciones: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 25% · P0 · dono ARQ (execução INT+ARQ) —
> [índice único de módulos](../../modulos/README.md). Spec nova da publicação da
> auditoria: o módulo é o **gargalo** da plataforma (bloqueia M6, M65, M71, M75).
> Status de preparação: `documentado` (debate de 15 papéis pendente; não é `pronto`).
> Jurisdição: `CO` (Ley 1581 habeas data, Ley 2300 contato/cobranza; regras por
> `country_code`, nunca constante de código).

## 1. Escopo

Entra: serviço único de notificação sobre os eventos do M73 — intenção
(`notification_request`), resolução de audiência, preferências e opt-in por
finalidade/canal, templates es-CO versionados, fila com retry/DLQ, adaptadores de
canal (WhatsApp, Web Push, email; FCM/APNs quando houver app), registro de
entrega/leitura e janelas de contato.
Não entra: conteúdo de negócio (cada módulo produtor define o fato — M6 avisos,
M5 PQRS, M54 cobranza); inbox conversacional (M19); chamada de voz (M15/M65, que
consome push daqui); marketing/Ads (M29, categoria comercial separada).
Público: residentes, staff, administradoras (L1), consejo; operação L0 observa
entregas e sessões de canal.

## 2. Bloqueios

| Gate/decisão | Estado | Efeito |
|---|---|---|
| D6 (Julio, 2026-12-12) | decidida | WhatsApp **não oficial via Baileys**; risco de ban assumido (ver §4) |
| G-LEGAL-WHATSAPP | aberto | Parecer sobre ToS/uso comercial antes de GA massivo (ADR-010) |
| G-LEGAL-COMMS-HORARIO | aberto | Extensão das janelas Ley 2300 além de cobranza/lembrete de expensas |
| Apps nativas | zero código | FCM/APNs sem superfície; Web Push/PWA é o push do piloto |

## 3. Atores e permissões e matriz de partes

| Ação | platform_operator | admin L1/L2 | residente | staff | sistema (produtor) |
|---|---|---|---|---|---|
| Publicar intenção de notificação | ✖ | via módulo produtor | ✖ | via módulo produtor | ✔ (evento M73) |
| Gerir templates/preferências do tenant | ✖ | ✔ | próprias | próprias | ✖ |
| Opt-in/opt-out por finalidade | ✖ | registrar presencial | ✔ | ✔ | ✖ |
| Conectar sessão WhatsApp (QR) | ✖ | ✔ (número institucional) | ✖ | ✖ | ✖ |
| Ver entregas/falhas do tenant | agregado | ✔ | próprias | próprias | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | aviso certo, no canal e horário certos | opt-in por finalidade/canal, opt-out bloqueia tudo, janela Ley 2300 | dados de contato verdadeiros | próprias notificações | preferências | cota (D20) | SAC/PQRS |
| Admin_ph/administradora | comunicar sem spam nem ban | template es-CO versionado, audiência resolvida | número da administradora no WhatsApp, ritmo anti-ban, opt-in | entregas do âmbito | enviar campanha/aviso | assinatura (M60) | via SAC/contrato |
| Consejo | comunicação oficial rastreável | agregado de entrega | crisis fora de janela só com justificativa | agregado | política com admin_ph | — | apontar envio indevido |
| Trabalhador/proveedor notificado | aviso de turno/ordem sem exposição | opt-out de finalidade não essencial | — | próprias notificações | preferências | — | via SAC |
| Canal terceiro (WhatsApp via Baileys D6, email, push) | entrega dentro dos termos | — | sessão monitorada; caída → fallback email/push + alerta; log sem telefone/corpo | mensagem endereçada | — | custo da plataforma/tenant fora da cota (D20) | via contrato |
| Agente emissor | notificar dentro do mandato | intenção registrada (notification_request) | todo contato de saída registrado no SAC (D21) | intenção atribuída | propor envio | orçamento LLM | humano revisa |
| Plataforma (GestiaPH) | serviço único sobre eventos M73 | — | dedupe, retry/DLQ, rate-limit por sessão; migration no slot da fila, policy TO gestiaph_app | métricas de entrega | — | custo da operação | — |

## 4. Histórias e regras de negócio

- US-1: Como residente, quero receber o aviso do conjunto no canal que eu uso
  (WhatsApp primeiro), para não depender de abrir o app.
- US-2: Como administradora, quero provar que o aviso foi enviado/entregue, para
  responder ao consejo e à autoridade.
- US-3: Como residente, quero desligar avisos comerciais sem perder os operativos
  (PQRS, reservas, emergência).
- RN-1 (D6): WhatsApp é via **Baileys** (biblioteca não oficial, ADR-010;
  stack-catalog com link oficial do projeto), atrás de **abstração de canal**
  (`ChannelProvider`): trocar de provedor não reescreve produtor nem template.
- RN-2 (D6): o número é da **administradora/condomínio, nunca pessoal** de
  funcionário/residente; sessão por `coproperty_id` (pool L1 opcional), pareamento
  por QR na UI admin, logout/rotação auditáveis (M34).
- RN-3 (D6 + Ley 1581/2300): **opt-in por finalidade** registrado (quem, quando,
  canal, finalidade: operativa × comercial × cobranza); sem opt-in, canal WhatsApp
  e categoria comercial não enviam. Opt-out imediato e respeitado em todos os canais.
- RN-4 (D6): **ritmo conservador anti-ban** — fila por sessão com rate-limit,
  jitter e teto diário por número (valores são configuração por tenant/país, não
  constante); rajada de marketing é proibida por desenho.
- RN-5 (D6): **sessão persistida e monitorada com reconexão** automática; sessão
  caída gera alerta ao admin e desvia para fallback, nunca perde a intenção.
- RN-6 (D6): **fallback email/push** — falha definitiva num canal tenta o próximo
  canal com opt-in, na ordem de preferência do destinatário; emergência (crisis M6)
  pode furar janela de horário com justificativa registrada.
- RN-7: janelas de contato Ley 2300 aplicadas por finalidade (cobranza/lembrete por
  padrão; `apps/api/src/comms/contact-window.ts` já existe isolado e passa a ser
  consumido aqui); fuso `America/Bogota` (por país no futuro).
- RN-8: idempotência por `dedupe_key` (produtor + fato + destinatário + finalidade);
  retry nunca duplica mensagem ao residente.
- RN-9: logs/métricas sem conteúdo nem telefone em claro (só IDs, canal, status).

## 5. Modelo de dados (planejado; migration no slot da fila, policies `TO gestiaph_app`)

| Tabela | Colunas principais | Tenant | PII |
|---|---|---|---|
| `notification_request` | id, event_id (M73), producer, template_key, category, audience_ref, dedupe_key unique, created_at | `coproperty_id` | não |
| `notification_delivery` | id, request_id, person_id, channel, status (`queued/sent/delivered/read/failed/dead`), attempts, next_retry_at, provider_ref | `coproperty_id` | sim (destino cifrado/hash) |
| `contact_preference` | person_id, category, channel, opted_in, source, at | `coproperty_id` | sim |
| `notification_template` | key, version, locale, category, body, variables schema | plataforma + override tenant | não |
| `channel_session` | id, channel, owner_kind (`management_company`/`coproperty`), owner_id, status, last_seen_at | L1/L2 | credencial cifrada |

Existente e reaproveitado: `push_subscription` (migration 0050), `announcement`
(0094, M6), event store/outbox (M73). RLS FORCE em todas; `country_code` onde
houver regra de jurisdição (janela, opt-in).

## 6. API

Interna primeiro (produtores publicam evento M73; nenhum módulo chama canal direto):
`POST /v1/notifications/requests` (sistema, `Idempotency-Key` = dedupe_key),
`GET /v1/notifications/deliveries` (admin do tenant / próprias),
`GET|PUT /v1/me/contact-preferences`, `POST /v1/admin/channel-sessions/whatsapp/pair`
(QR), `GET /v1/admin/channel-sessions` (saúde da sessão). Erros: 401/403/404/409
(dedupe)/422 (template/variável). Contratos Zod em `packages/contracts` antes da rota.

## 7. Eventos

Consome fatos de domínio do M73 (ex.: `communications.notice.published.v1`).
Publica `notifications.delivery.sent.v1`, `notifications.delivery.failed.v1`,
`notifications.session.disconnected.v1` (payload mínimo, sem PII nem corpo).

## 8. Requisitos não funcionais

At-least-once com dedupe; backoff exponencial com teto e DLQ visível (admin+L0);
retenção de entrega conforme Ley 1581 `[PENDENTE-ASESOR]`; métricas por
canal/finalidade sem conteúdo; sessão WhatsApp isolada por tenant (worker
`integrations/whatsapp/`, API de negócio nunca importa Baileys — ADR-010).

## 9. Estado real no repo (auditoria 2026-12-12)

Fragmentado, sem módulo: Web Push VAPID (`apps/api/src/push/`, migration 0050,
subscribe/unsubscribe + provider), announcements M6 (`apps/api/src/modules/communications/`,
migration 0094) sem entrega por canal, email só transacional de auth (SMTP Gmail
atrás de `EmailSender`), janela de contato isolada (`apps/api/src/comms/contact-window.ts`).
**Zero** WhatsApp/Baileys em código, zero FCM/APNs, sem preferências/templates/
fila/registro de entrega. Daí 25%: canais soltos corretos, serviço inexistente.

**Delta integração (2026-12-12):** primeira fatia do intake sem migration
(`apps/api/src/events/notification-consumer.ts`): `communications.notice.published.v1`
e `poll.poll.published/closed.v1` → Web Push, audiência por papel/unidade,
janela de contato (crisis physical_safety bypassa), idempotência em
`processed_event`, corpo push genérico es-CO sem título/corpo do aviso.
Limites honestos: audiência `torre` não resolve (unit sem coluna de torre),
sem preferências/templates/fila — isso continua no M74-1 com migration.

## 10. Testes

T-1 opt-out bloqueia envio em todos os canais; T-2 dedupe_key repetida não duplica;
T-3 janela Ley 2300 segura cobranza fora de horário e libera crisis com justificativa;
T-4 sessão WhatsApp caída → fallback email/push + alerta; T-5 isolamento cross-tenant
de entregas/preferências; T-6 rate-limit por sessão respeitado sob rajada;
T-7 log sem telefone/corpo; T-8 matriz de partes (agente emissor registra no SAC, D21; consejo só vê agregado); T-9 seed es-CO com template e preferência demo sem telefone real. Aceite (temático 11): opt-in/opt-out e janela Ley 2300 impostos também no banco quando as tabelas entrarem no slot da fila (B1.1), WhatsApp só via Baileys (D6) com fallback. Cada teste falha com defeito plausível de consumidor.

## 11. Debate e decisões

Debate de 15 papéis **pendente** (spec não é `pronto`). Decisões: D6 Baileys
(Julio, 2026-12-12, aceita — supersede qualquer texto de "WhatsApp oficial" em
docs anteriores); ADR-010 accepted (2026-12-08); ADR-020 proposed (plataforma de
comunicações/eventos — esta spec é o recorte M74 dele). Perguntas de asesor:
G-LEGAL-WHATSAPP, G-LEGAL-COMMS-HORARIO, retenção Ley 1581.

## 12. Perguntas abertas

- Tetos anti-ban por número (ritmo/teto diário) calibrados em piloto real — dono INT/FDE.
- Email transacional de produto: provedor além do SMTP Gmail de auth — dono INT
  (exige linha no stack-catalog antes de código).
- SMS entra? Sem provedor escolhido; só com decisão + catálogo.

## 13. Riscos e dependências

Banimento/quebra de protocolo do Baileys (assumido em D6; mitigação RN-2/4/5/6);
depende M73 (eventos) e destrava M6/M65/M71/M75/M54; push móvel depende de app
nativa/PWA; número institucional por condomínio é operação de campo (FDE).

## 14. Fora de escopo

WhatsApp Business API oficial/BSP como canal primário (D6); spam/marketing em massa
por WhatsApp; conversa bidirecional completa (M19 consome o canal, não o contrário).

## 15. Backlog

M74-1 núcleo (request/delivery/preference/template + push/email sobre relay M73,
migration no slot da fila); M74-2 worker Baileys + sessão QR + anti-ban + fallback;
M74-3 UI admin (sessões, entregas, templates) e preferências do residente;
M74-4 FCM/APNs quando houver app. Seed demo: preferências + template + entrega
de exemplo no tenant demo, no mesmo PR do núcleo.

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-apps-moviles-nativas.md`: decisão CEO de superfícies, nomes de loja es-CO, fases sem código; destino provável: spec transversal de apps ou M74-push/M15 — decisão SD
