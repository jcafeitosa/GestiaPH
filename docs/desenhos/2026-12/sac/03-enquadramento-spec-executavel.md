# GestiaPH — SAC como canal único de contato: enquadramento e spec executável

**Diretriz (Julio, 2026-12-12):** todos os contatos entre residentes e
condomínio, e entre condomínio e administradora, acontecem por meio do app,
via SAC. **Produto em es-CO; documento em pt-BR.**
**Assinatura:** Architect C + Database C + Design Patterns C.
**Natureza:** desenho/documentação pronta para desenvolvimento, não implementação.

---

## 1. Enquadramento

### 1.1 Veredito: módulo existente — M33 SAC multinivel, expandido; nenhum módulo novo

O SAC **não** consome ID novo do catálogo (M79 proposto para ocupação/vínculos, próximo livre M80; catálogo M1–M78 com
M41 aposentado e M76/M77/M78 já catalogados — blueprint `07-decisoes.md` §B).
Ele é o **M33** já existente, com escopo promovido de "mesa de tickets em três
tiers" para **canal único e obrigatório de contato** entre as partes:

| Relação | Tier | Quem atende | Registro canônico |
|---|---|---|---|
| Residente ↔ condomínio | L2 «Servicio al residente» | `admin_ph` / `staff` do conjunto | ticket SAC com protocolo |
| Condomínio ↔ administradora | L1 «Mesa [Administradora]» | `director` da administradora vinculada | ticket SAC com protocolo |
| Administradora/condomínio ↔ plataforma | L0 «Soporte GestiaPH» | `platform_support` / `platform_operator` | ticket SAC L0, PII mascarada |

Justificativa (Architect C): criar módulo novo duplicaria o motor de
ticket/SLA/escalação que o M33 já desenha (spec de 297 linhas no clone) e
quebraria a reconciliação da cobertura total, que já decidiu **"extensão de
M5/M33, zero módulo novo"** (anexo `../cobertura/01`, lacuna L4). O que
a diretriz muda não é a identidade do módulo, é a **obrigatoriedade**: contato
fora de protocolo deixa de ser caminho suportado (ver invariante I-1).

### 1.2 SAC ≠ PQRS (reconciliação com a cobertura total)

A distinção da cobertura total fica mantida e vira regra de produto:

- **SAC (M33)** = fila de atendimento e conversa: pergunta, solicitação,
  aviso, negociação operacional, acompanhamento. SLA é **contratual/operacional**
  (configurável por conjunto/administradora), nunca prazo legal.
- **PQRS (M5)** = direito formal do residente (petición, queja, reclamo,
  sugerencia, denuncia…): radicado próprio, tipo formal, prazo de resposta
  definido pela administração conforme normativa/regulamento — valores
  `[PENDENTE-ASESOR]` (gate G-LEGAL-PQRS; a UI não promete prazo legal, RN-9
  da spec M5).
- Um nasce do outro, nenhum substitui o outro: conversa SAC pode **gerar**
  PQRS vinculada (quando o residente formaliza) e PQRS pode **gerar** ticket
  SAC de acompanhamento; fechar o ticket **nunca** fecha a PQRS (I-6).
- Comunicado em massa (M6/M74), convocação de assembleia (M10), cobrança
  (M54) e notificação de portería (M3/M4) **não são conversa**: são
  publicação/entrega. Toda **resposta** a eles entra pelo SAC, com vínculo ao
  objeto de origem (`linked_*`), nunca por reply solto em WhatsApp/email.

### 1.3 Fronteiras com os módulos vizinhos

| Módulo | Fronteira |
|---|---|
| M5 PQRS | Formal, radicado e prazo próprios; vínculo bidirecional por FK, estados independentes |
| M6/M74 notificações | Transporte de aviso (push/email/WhatsApp Baileys D6); o SAC é dono da conversa, M74 é dono da entrega e do opt-in (Ley 2300/1581) |
| M11 manutenção | Ticket pode gerar OT (`work_task` com origem SAC, análogo ao `source_type='pqrs'` existente); OT não é conversa |
| M21 segurança/emergência | Pânico/incidente é imediato e físico — exceção única ao canal único; gera protocolo SAC retroativo em ≤1h (I-2) |
| M25 convivência | Denuncia formal vive no expediente M25; SAC só recebe, vincula e acompanha sem expor o expediente |
| M34 auditoria | Toda ação SAC grava evento append-only + audit; break-glass L0 é sessão auditada (D16), sem impersonation |
| M8/M9 dinheiro | Ticket referencia intent/cuota; **nenhum pagamento a terceiro no SAC** (D20): só pagamento do condomínio via M9, por link de intent |
| M43/marketplace | Profissional-condomínio atende pelo SAC no escopo do engagement; profissional-residente **não** conversa com residente dentro do SAC do condomínio (§3.4) |
| IA (B1.11) | Triagem/resumo/rascunho propostos por IA; resposta de fundo exige aprovação humana registrada |

### 1.4 Estado atual no código (evidência, clone `GestiaPH`, head `752e49da`)

Verificação por `grep -ri pqrs|support|ticket` + leitura de schema/rotas:

- **M5 PQRS parcial real:** tabela `pqrs` (`apps/api/src/db/schema.ts:978`,
  migration `0013`, radicado por copropiedad na `0018`), rotas
  `GET|POST /v1/pqrs`, `GET /v1/pqrs/:id`, `PATCH /v1/pqrs/:id/status`,
  `POST /v1/pqrs/:id/work-task` (`app.ts:467-473`), contratos Zod em
  `packages/contracts/src/operations.ts:16-49`, telas de administração e
  residente (`PqrsDetailPage.tsx`, `ResidentePage.tsx`). Lacunas: sem coluna
  de requerente (residente recebe 403 na leitura do próprio caso — spec M5
  §3), sem `due_date`/snapshot de prazo, sem histórico `pqrs_event`, sem
  anexos, sem conversa.
- **M33 SAC esqueleto L2:** tabela `sac_ticket` (`schema.ts:1123`) com apenas
  `id, coproperty_id, tier, subject, status`; `CHECK tier in ('L2')` e
  `status in ('open','escalated')`; **uma única rota** `GET /v1/sac/tickets`
  (`app.ts:501`, papéis `admin_ph|director|staff`); contrato
  `sacTicketSchema` com `tier: z.literal("L2")` (`operations.ts:51-61`);
  tela é um card de leitura no `AdminPage.tsx` (KPI + tabela). Sem criar,
  sem responder, sem mensagem, sem protocolo, sem SLA, sem L0/L1, sem tela
  do residente.
- **"Support" no código é outra coisa:** `platform_support_session`
  (migrations `0022/0025/0081`) é sessão auditada de suporte da plataforma
  sobre um tenant (D16), não mesa de atendimento. Não existe
  `support_ticket`, `conversation`, `chat_message` nem inbox em schema,
  contratos ou migrations — a proposta `support_ticket` da cobertura (L4)
  **não** deve ser criada: estende-se `sac_ticket` (evita dois motores).
- **Papéis:** `roles.ts` já tem `platform_support`, `director`, `admin_ph`,
  `staff`, `residente`, `copropietario`, consejo completo; **não** tem
  `sac_agent`/`helpdesk_admin` da spec M33 — decisão §2.6: não criar papel
  novo no corte vendável; permissão SAC é capacidade do vínculo
  (`admin_ph`/`staff`/`director`), papel dedicado só se o piloto pedir.
- **Vínculo administradora:** `management_membership` ainda não existe no
  schema (é B0.5); hoje a administradora entra como `director` por
  copropiedad. O desenho L1 depende de B0.5 para fila multi-conjunto sem
  trocar de contexto a cada ticket (§2.2).
- **RLS:** migrations até `0108_fix_rls_policies_to_app_role.sql` — a
  varredura regra C já pousou no clone; toda policy nova nasce
  `TO gestiaph_app` (helper `copropertyIsolation` + gate CI B0.3).
- **Seed:** `seedOperationsFixtures` (`store.ts:843`) semeia 1 ticket
  `sac-001` «Demora en respuesta PQRS»; insuficiente para o canal único (§4).

**Leitura honesta:** conversa residente↔condomínio hoje = 0 (só PQRS formal
sem resposta no app e lista SAC de leitura). É a maior lacuna entre a
diretriz e o código — e é exatamente o corte vendável do §6.

---

## 2. Desenho (Design Patterns C)

### 2.1 Padrões aplicados

1. **Aggregate `SacTicket` + protocolo imutável:** toda conversa é um ticket
   com `protocol_number` sequencial por copropiedad (formato de exibição
   es-CO `SAC-2026-000123`), gerado na criação sob advisory lock (mesmo
   padrão do radicado PQRS, migration `0018`). Sem protocolo, sem conversa.
2. **Channel adapter (porta única):** app é o canal canônico; WhatsApp via
   Baileys (D6), email inbound e registro assistido (telefone/presencial
   digitado pelo agente) são **adaptadores** que criam/anexam mensagem ao
   ticket — nunca thread paralela. Número de WhatsApp é da
   administradora/condomínio, opt-in por finalidade, ritmo conservador,
   fallback push/email (mitigações D6); ban do número degrada o transporte,
   não perde a conversa (o registro vive no app).
3. **Inbox/outbox:** inbound de canal grava em inbox idempotente
   (`channel_message_id` único) antes de anexar; outbound (aviso M74) sai
   por outbox no mesmo commit da mensagem. Webhook duplicado = no-op.
4. **State machine explícita** de status e de relógio SLA (§2.4), transições
   validadas no domínio + `CHECK`; estado terminal não reabre — reabertura
   cria ticket novo vinculado (`reopened_from_id`), preservando histórico.
5. **Visibilidade por mensagem:** `public` (partes da conversa) × `internal`
   (nota interna do lado atendente). Nota interna nunca vaza para o
   solicitante — nem por API, nem por export, nem por resumo IA.
6. **Escalação preserva identidade:** L2→L1→L0 muda tier/responsável no
   mesmo ticket, com evento e histórico intactos (RN-4 da spec M33); prazo
   SLA de origem não zera, ganha relógio do novo tier.
7. **Read model L1:** fila da administradora é projeção agregada dos
   conjuntos vinculados; escrita sempre dentro do contexto de **um**
   tenant (RLS por `coproperty_id`), nunca query cross-tenant numa
   transação — exceto L0 plataforma, com PII mascarada e sessão auditada.

### 2.2 Matriz de partes (gate L14)

| Parte | Vê | Decide | Paga | Ganha | Arrisca | Contesta |
|---|---|---|---|---|---|---|
| Residente/copropietário | próprios tickets, protocolo, SLA prometido, resposta pública | abrir, formalizar PQRS, avaliar (CSAT), pedir reabertura | nada pelo SAC (cuota é M8/M9) | resposta rastreável sem depender de WhatsApp pessoal | exposição se compartilhar protocolo | fechamento sem solução → reabre vinculado; PQRS formal |
| Arrendatário/ocupante | próprios tickets da unidade vinculada | abrir solicitação operacional | — | mesmo canal do proprietário p/ operação | vínculo vencido corta acesso (histórico preservado p/ unidade) | via SAC L2 e PQRS se couber |
| Admin PH / staff do conjunto | fila L2 do conjunto, notas internas do seu lado | responder, atribuir, escalar L1, fechar c/ motivo | — | fim do atendimento informal sem registro | SLA vencido vira evidência contra a gestão | escalação indevida da administradora |
| Administradora (`director`) | fila L1 dos conjuntos vinculados + L2 escalados | responder condomínio, assumir L2 escalado, escalar L0 (allowlist) | custo da mesa L1 (contrato de administração) | prova de atendimento p/ consejo/renovação | agregado expõe conjunto mal atendido | ticket L0 devolvido sem solução |
| Consejo | agregado do conjunto (SLA, CSAT, categorias), tickets escalados ao consejo | cobrar SLA da administradora, pedir auditoria | — | supervisão sem ler conversa nominal alheia | ler nominal sem base = risco Ley 1581 | via ticket L1 próprio (consejo↔administradora) |
| Revisor fiscal | agregado + export auditável | apontar descumprimento de SLA/contrato | — | evidência p/ dictamen | — | registra achado, não responde ticket |
| Profissional-condomínio (contador, abogado, empresa) | tickets do seu engagement | responder no escopo contratado | — | canal oficial sem email solto | mensagem fora do escopo vira prova | via L1/L2 conforme contratante |
| Profissional-residente | só suporte da plataforma (L0) e disputa marketplace | abrir L0 | lead fee/assinatura (D20, fora do SAC) | não mistura relação privada c/ condomínio | — | disputa B3.1, nunca via SAC do conjunto |
| Plataforma (L0) | fila L0, PII mascarada; nominal só break-glass auditado | responder produto/integração, devolver c/ motivo | custo da mesa L0 | telemetria de atrito por categoria | virar SAC do residente (desvio de tier) | — |
| Não-usuário (visitante, vizinho externo, comprador) | formulário público mínimo c/ protocolo de consulta | abrir solicitação sem conta (rate-limit + captcha) | — | canal equivalente sem conta (cobertura, frente C) | spam/abuso | consulta por protocolo+documento |
| Autoridade | nada por conta própria; export formal quando requerido | — | — | trilha exportável da PQRS | — | ofício fora do app, registrado como anexo |

### 2.3 Categorias (dado, não código)

Catálogo seed es-CO por tier, editável pela administradora/conjunto sem
deploy: L2 — `cartera_y_pagos`, `mantenimiento`, `portería_y_acceso`,
`zonas_comunes_y_reservas`, `convivencia`, `documentos_y_certificados`,
`asamblea`, `datos_personales`, `otro`; L1 — `rendición_de_cuentas`,
`presupuesto`, `contratos_y_proveedores`, `personal`, `jurídico`,
`traspaso`, `otro`; L0 — `error_plataforma`, `integración_dian`,
`pagos_webhook`, `acceso_y_cuenta`, `otro` (allowlist de escalação L1→L0 =
categorias L0, RN-5 da spec M33). Categoria `convivencia`/`datos_personales`
sugere formalização PQRS/M25 na UI, sem forçar.

### 2.4 Status e relógio SLA

Status: `nuevo → en_proceso ⇄ pendiente_solicitante → resuelto → cerrado`;
`escalado` é marca de tier, não status (corrige o `open|escalated` atual).
`resuelto` exige mensagem pública de solução; `cerrado` após CSAT ou janela
de contestação de 72h sem reabertura. SLA por tier×prioridade (P1–P4) em
`sac_sla_policy` (dado, calendário de festivos CO do country pack, relógio
America/Bogota): primeira resposta e resolução; `pendiente_solicitante`
pausa o relógio de resolução, nunca o de primeira resposta já vencido.
Valores default de seed são **operacionais de referência**, rotulados na UI
como compromiso de servicio, jamais prazo legal.

### 2.5 Canais e a regra "só pelo app"

- **App/PWA:** criação, resposta, anexo, CSAT — caminho completo.
- **WhatsApp Baileys (D6):** mensagem inbound de número com opt-in e vínculo
  conhecido anexa ao ticket aberto daquela parte/categoria ou cria ticket
  novo com protocolo respondido na própria conversa («Su caso quedó
  radicado con el protocolo SAC-…; sígalo en la app»). Resposta do agente
  no app pode ser espelhada no WhatsApp; resposta digitada só no WhatsApp
  **não existe** como caminho suportado — o agente responde no app.
- **Email inbound:** alias por conjunto (`sac+<conjunto>@…`) cria ticket;
  reply por email anexa via `In-Reply-To`/protocolo no assunto.
- **Assistido:** telefone/presencial — agente registra no app em nome do
  solicitante (`channel_origin='assisted'`, `registered_by` ≠ solicitante),
  protocolo entregue em papel/SMS. É o canal equivalente do não-usuário e
  do residente sem smartphone; não é exceção informal, é adaptador.
- **Emergência:** portería/pânico (M21) atende primeiro, protocola depois
  (≤1h, I-2). Nenhum outro fluxo ganha exceção.

### 2.6 Papéis

Sem papel novo no corte vendável: L2 = `admin_ph`+`staff` do conjunto;
L1 = `director` com vínculo de administradora (B0.5); L0 =
`platform_support` (fila) e `platform_operator` (break-glass auditado,
D16). `sac_agent`/`helpdesk_admin` da spec M33 ficam como evolução
condicionada a demanda do piloto (administradora com mesa dedicada), sem
bloquear nada: permissão é checada por capacidade do vínculo, não por nome
de papel solto.

---

## 3. Spec executável

### 3.1 Tabelas (Database C) — RLS regra C em todas

Toda tabela tenant-scoped: `coproperty_id uuid NOT NULL`, `ENABLE`+`FORCE
ROW LEVEL SECURITY`, policy `TO gestiaph_app` via helper
`copropertyIsolation` (GUC de tenant por requisição), PK composta
`(coproperty_id, id)` no padrão das tabelas de operações. Nenhuma policy
`TO public`. L0 plataforma é a única superfície cross-tenant e vive em
tabela própria sem dado nominal de residente.

**Estendida — `sac_ticket`** (hoje 5 colunas; migration aditiva):
`protocol_number int NOT NULL` (único por copropiedad), `tier` passa a
`('L1','L2')` nesta tabela, `counterpart_type`
(`resident|consejo|management|professional_condo`), `category_id FK`,
`priority ('P1'..'P4')`, `status` novo enum §2.4, `requester_membership_id`
(nullable só p/ não-usuário), `requester_unit_id`, `assignee_membership_id`,
`channel_origin ('app|whatsapp|email|assisted|public_form')`,
`linked_pqrs_id`, `linked_work_task_id`, `linked_payment_intent_id`,
`reopened_from_id`, `sla_policy_id`, `first_response_due_at`,
`resolution_due_at`, `first_responded_at`, `resolved_at`, `closed_at`,
`close_reason`, `created_at/updated_at`. CHECKs: `resuelto/cerrado ⇒
resolved_at NOT NULL`; `channel_origin='assisted' ⇒ registered_by NOT NULL`.

**Novas (8):**

| Tabela | Conteúdo essencial | Regras |
|---|---|---|
| `sac_message` | `ticket_id FK composta`, `author_membership_id`, `author_side (requester|attendant|system)`, `visibility (public|internal)`, `body`, `channel`, `channel_message_id`, `created_at` | append-only (sem UPDATE/DELETE por grant); único `(coproperty_id, channel, channel_message_id)` = idempotência inbound |
| `sac_participant` | `ticket_id`, `membership_id`, `role_in_ticket (requester|attendant|watcher|escalated_to)` | watcher consejo/profissional só com motivo registrado |
| `sac_event` | `ticket_id`, `action`, `actor`, `payload jsonb` sem texto livre, `created_at` | append-only; alimenta M34/audit e M73 outbox |
| `sac_category` | `tier`, `key`, `label_es_co`, `escalable_to_l0 bool`, `suggests_pqrs bool`, `active` | dado editável; seed §2.3 |
| `sac_sla_policy` | `tier`, `priority`, `first_response_minutes`, `resolution_minutes`, `calendar_ref`, `scope` (conjunto/administradora/default) | snapshot dos prazos no ticket na criação |
| `sac_channel_link` | `membership_id`, `channel (whatsapp|email)`, `external_id` (número/alias), `opt_in_at`, `opt_out_at`, `last_ticket_id` | opt-in por finalidade (Ley 2300/1581); sem opt-in, inbound não anexa — responde convite ao app |
| `sac_attachment` | `message_id`, `storage_key`, `mime`, `size_bytes`, `sha256`, `scan_status` | antivírus/quarentena antes de visível; limite e tipos por config |
| `sac_csat` | `ticket_id` único, `score 1–5`, `comment`, `created_at` | 1 por ticket, só após `resuelto` (RN-11 M33) |

**L0:** `platform_sac_ticket` + `platform_sac_message` fora do RLS de tenant,
acesso só `platform_support|platform_operator`, PII mascarada na projeção;
vínculo ao ticket L1 de origem por `(coproperty_id, ticket_id)` sem copiar
corpo de conversa nominal. Escalação L1→L0 cria o L0 e marca o L1
`escalado` com referência — histórico nominal fica no tenant.

**Estendida — `pqrs` (M5, fatia própria):** `requester_membership_id NOT
NULL` (destrava leitura do próprio caso), `due_date` + snapshot
`response_days_business` vindos de `pqrs_type_rules` (dado do tenant,
`[PENDENTE-ASESOR]`), `linked_sac_ticket_id`, `answered_at`,
`answer_message_id`. Nova `pqrs_event` append-only. Sem isso, a invariante
de prazo formal (I-5) não é executável.

### 3.2 Contratos Zod (`packages/contracts/src/sac.ts`, novo; runtime na API)

`SacTicketCreate` (categoria, assunto, corpo, prioridade sugerida, vínculos
opcionais), `SacMessageCreate` (corpo, visibilidade — `internal` rejeitado
para solicitante), `SacTicketAssign`, `SacTicketEscalate` (categoria
obrigatória), `SacTicketResolve` (mensagem de solução obrigatória),
`SacTicketClose` (motivo), `SacCsatCreate`, `SacTicketListQuery`
(tier/status/prioridade/categoria/SLA vencido, cursor), `SacTicketDetail`
(ticket + mensagens públicas conforme ator + eventos), `PqrsFormalizeFromSac`
(tipo PQRS), `SacPublicCreate` (não-usuário, sem conta). `sacTicketSchema`
atual é substituído com versionamento de contrato; `tier: z.literal("L2")`
morre. Erros es-CO no formato plano existente; ticket de outro tenant/parte
= `404` (não revela existência).

### 3.3 Rotas

| Método | Rota | Ator |
|---|---|---|
| POST | `/v1/sac/tickets` | residente, consejo, admin_ph (L1 p/ administradora), profissional-condo |
| GET | `/v1/sac/tickets` | fila conforme vínculo (próprios / L2 / L1 agregado) |
| GET | `/v1/sac/tickets/:id` | participante ou atendente do tier |
| POST | `/v1/sac/tickets/:id/messages` | participante (nota interna só atendente) |
| POST | `/v1/sac/tickets/:id/assign` · `/escalate` · `/resolve` · `/close` · `/reopen` | atendente do tier (reopen: solicitante) |
| POST | `/v1/sac/tickets/:id/formalize-pqrs` | solicitante residente |
| POST | `/v1/sac/tickets/:id/csat` | solicitante |
| GET/PUT | `/v1/sac/categories` · `/v1/sac/sla-policies` | admin_ph/director conforme escopo |
| POST | `/v1/sac/public/tickets` + GET por protocolo | não-usuário (rate-limit) |
| GET/POST | `/v1/platform/sac/queue` · `/v1/platform/sac/tickets/:id/messages` | L0 |
| POST | `/v1/sac/inbound/whatsapp` · `/inbound/email` | adaptador interno (assinado, idempotente) |

Escrita com `Idempotency-Key` obrigatória em create/message; eventos
`sac.ticket_created|message_added|escalated|sla_breached|resolved|closed|
csat_received` via outbox M73, payload sem texto livre nem PII de contato.

### 3.4 Telas nos 7 contextos

| Contexto | Telas SAC |
|---|---|
| Plataforma | fila L0 (PII mascarada), detalhe L0, SLA/CSAT por categoria, saúde dos canais Baileys/email |
| Administradora | fila L1 multi-conjunto (semáforo SLA), fila L2 escalados, categorias/SLA da mesa, agregado por conjunto |
| Condomínio (`admin_ph`) | fila L2, detalhe com conversa+nota interna, atribuir/escalar, categorias/SLA do conjunto, registro assistido |
| Consejo | painel agregado (SLA, CSAT, categorias, vencidos), abrir ticket L1 à administradora, tickets onde é watcher |
| Residente | «Ayuda / Mis casos»: abrir por categoria, conversa com protocolo e SLA prometido, formalizar PQRS, CSAT, reabrir |
| Profissional-condomínio | fila do engagement, conversa no escopo, anexos/evidência |
| Profissional-residente | **sem SAC do condomínio** (fronteira D20/marketplace): só «Soporte GestiaPH» L0 e disputa B3.1 quando existir |

Copy es-CO em todo o produto («Radicar una solicitud», «Protocolo
SAC-2026-000123», «Tiempo de respuesta comprometido»); nenhuma tela promete
prazo legal de PQRS (texto fixo da matriz M5).

### 3.5 Seed es-CO (obrigatório, idempotente, 2 conjuntos)

Conjunto A (con administradora) e B (autogestionado): 14 tickets cobrindo
L2/L1, os 5 status, 4 prioridades, origens app/WhatsApp/email/assistido,
1 escalado L2→L1, 1 com PQRS vinculada, 1 com OT vinculada, 1 SLA vencido,
1 resolvido com CSAT 5 e 1 com CSAT 2 reaberto; categorias §2.3 e políticas
SLA default; mensagens públicas e 2 notas internas (p/ provar não-vazamento
na demo). Nomes/assuntos es-CO realistas («Filtración en el baño del
apartamento 502», «Certificado de paz y salvo para venta»).

---

## 4. Invariantes

- **I-1** Conversa sem protocolo é impossível: não existe caminho de API,
  canal ou UI que crie contato residente↔condomínio ou
  condomínio↔administradora fora de `sac_ticket` (ou PQRS formal). Reply de
  comunicado/cobrança/portería sempre aterrissa num ticket.
- **I-2** Emergência atende primeiro e protocola em ≤1h; o ticket nasce com
  `channel_origin='assisted'` e vínculo ao incidente M21.
- **I-3** Nota interna nunca é visível ao solicitante (API, export, IA, L0).
- **I-4** SLA vencido escala sozinho: job marca `sla_breached`, notifica
  atendente+supervisor via M74 e, em P1/P2 ou segundo vencimento, escala de
  tier automaticamente com evento — nunca fecha nem rebaixa prioridade.
- **I-5** PQRS tem prazo formal próprio (snapshot na radicação, dado do
  tenant `[PENDENTE-ASESOR]`); vencimento alerta consejo+administradora e
  aparece no painel, sem o SAC poder estendê-lo.
- **I-6** Fechar/resolver ticket não altera estado de PQRS, OT, intent de
  pago nem saldo (RN-8/RN-9 M33); vínculos são referência, não cascata.
- **I-7** Escalação preserva ticket, protocolo, histórico e relógios; só
  categorias da allowlist chegam a L0.
- **I-8** Inbound de canal é idempotente e exige opt-in/vínculo; sem opt-in
  não se cria conversa em nome de ninguém.
- **I-9** Nenhum pagamento a terceiro dentro do SAC (D20); cobrança do
  condomínio só por intent M9 vinculado.
- **I-10** L0 não lê conversa nominal sem break-glass auditado (D16);
  agregado de consejo/revisor é k-anônimo quando cruza conjuntos.

## 5. Testes

- **Cross-tenant:** ticket/mensagem/anexo de A invisível em B (404), inclusive
  via L1 agregado e inbound WhatsApp com número de outro conjunto; suíte
  entra nas probes cross-tenant existentes.
- **Cross-role:** residente não lê ticket de vizinho nem nota interna;
  `staff` não fecha ticket L1; `director` sem vínculo não lista L2;
  consejo não lê nominal fora de watcher; L0 sem break-glass só vê máscara;
  profissional-residente recebe 403 em qualquer rota SAC de tenant.
- **T-PARTE:** um teste por linha da matriz §2.2 (vê/decide/contesta),
  conforme gate L14.
- **Domínio:** protocolo único sob concorrência; transições inválidas 409;
  relógio SLA com pausa, festivo CO e vencimento→escalação automática (I-4);
  formalizar PQRS não fecha ticket e vice-versa (I-6); CSAT único pós-resuelto;
  inbound duplicado no-op; opt-out para espelhamento em <1min.
- **Contrato/seed:** Zod runtime rejeita `visibility=internal` de
  solicitante; seed idempotente 2× sem duplicar protocolo.

## 6. Migration em fatias (fila viva, sem slot prometido)

1. **F1** `sac_ticket` estendida + `sac_category` + `sac_sla_policy` +
   protocolo (backfill do `sac-001` demo) — policies regra C.
2. **F2** `sac_message` + `sac_participant` + `sac_event` + `sac_attachment`
   + `sac_csat`.
3. **F3** `pqrs` estendida + `pqrs_event` (requerente, prazo snapshot).
4. **F4** `sac_channel_link` + inbox inbound (WhatsApp Baileys/email).
5. **F5** `platform_sac_ticket/message` (L0) + projeção mascarada.
Cada fatia: migration + schema Drizzle + seed + testes na mesma entrega;
nenhuma promete número de slot — entram na fila viva atrás de B0.3/B0.5.

## 7. Épicos, donos, estimativa e ondas

A cobertura total estimou L4 (só tiers/escalação) em ~4 sem-equipe na Onda 2.
A diretriz de canal único amplia o escopo (conversa completa + canais +
PQRS vinculada) e **antecipa o núcleo para a Onda 1**: piloto vendável
(B1.9 residente, B1.10 administradora) sem canal oficial de contato
reproduz o WhatsApp informal que a diretriz proíbe. B3.4 perde o item
"M33 SAC" (fica só o resíduo KB/CSAT avançado, se sobrar).

| Épico | Escopo | Dono C | Sem-equipe | Onda |
|---|---|---|---:|---|
| E-SAC-1 | F1+F2, contratos, rotas L2, telas residente+condomínio, seed, testes | Architect + Database | 4 | **1 (corte)** |
| E-SAC-2 | F3 PQRS vinculada (requerente, prazo, formalizar) + tela consejo agregado | Database + Design Patterns | 2 | **1 (corte)** |
| E-SAC-3 | L1 administradora: fila multi-conjunto, escalação L2→L1, SLA automático (I-4) | Architect | 3 | 1→2 |
| E-SAC-4 | F4 canais: Baileys inbound/espelho, email inbound, assistido, público | Design Patterns (+Integrações) | 3 | 2 |
| E-SAC-5 | F5 L0 plataforma + máscara/break-glass + allowlist | Architect + Database | 2 | 2 |
| E-SAC-6 | KB/deflexão, CSAT analytics, IA triagem c/ aprovação (B1.11) | Design Patterns | 2 | 2→3 |

**Corte vendável = E-SAC-1+2 (6 sem-equipe, Onda 1, dentro de B1.9/B1.10):**
residente abre, conversa e formaliza PQRS pelo app com protocolo e SLA;
condomínio atende na fila; consejo vê agregado. Sem WhatsApp inbound ainda
(app + assistido bastam p/ cumprir a diretriz; Baileys espelha aviso via
M74/B1.1). **Total da frente: 16 sem-equipe** (deduplicar ~4 da L4 já
contadas na cobertura ao publicar no backlog). Dependências: B0.3 (regra C),
B0.5 (vínculo administradora, só E-SAC-3), B0.6 (audit M34), B1.1 (M74/D6,
só E-SAC-4). Gates de asesor: G-LEGAL-PQRS (prazo formal), Ley 2300×Baileys
e Ley 1581 (opt-in/máscara L0) — antes de ativar consequência real em tenant.

---

## Números crus

```text
Módulo            M33 existente expandido · 0 módulo novo · M79 proposto ocupação · próximo livre M80
Hoje no código    sac_ticket 5 colunas, tier só L2, 1 rota GET, 0 conversa
                  pqrs real sem requerente/prazo/histórico · support = sessão
Tabelas           1 estendida (sac_ticket) + 8 novas + 2 L0 + pqrs estendida
                  + pqrs_event = 13 objetos · 100% RLS regra C TO gestiaph_app
Contratos Zod     11 novos · Rotas 17 · Telas 7 contextos (1 fronteira D20)
Invariantes       10 · Seed 14 tickets / 2 conjuntos es-CO
Migration         5 fatias na fila viva, 0 slot prometido
Épicos            6 · corte vendável E-SAC-1+2 = 6 sem (Onda 1)
                  total 16 sem-equipe (≈4 já contadas na L4 da cobertura)
Ondas             núcleo Onda 1 (B1.9/B1.10) · L1/canais/L0 Onda 2 · KB/IA 2→3
                  B3.4 perde "M33 SAC"
Gates             G-LEGAL-PQRS · Ley 2300×Baileys (D6) · Ley 1581 · D20 · D16
```

— Architect C + Database C + Design Patterns C, 2026-12-12

---

## Adendo (Julio, 2026-12-12 15:20 -05) — invariantes de saída e transcrição

- **Saída sem registro impossível:** o M74 só transporta job com `sac_record_id`; envio bloqueado também registra; emergência registra junto do envio. Registro com protocolo, autor (humano ou agente), canal e conteúdo, nascido antes ou junto do envio — aviso, cobrança, comunicado (registro-mãe + entrega filha por unidade) e voz inclusive. Teste: varredura de jobs de saída sem `sac_record_id` = 0.
- **Transcrição obrigatória:** turno de voz sem transcrição é estado transitório visível, nunca final; áudio vinculado, falante rotulado sem voiceprint, correção em camada sem apagar o original, busca textual sob RLS. Teste: turnos de voz fechados sem transcrição = 0.
