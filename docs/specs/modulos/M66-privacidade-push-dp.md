# M66 — Privacidade de push mínimo, composição diferencial e acesso excepcional

Jurisdição aplicável: `CO` (Colômbia). Expansão LATAM diferente de `BR` (fora do sistema).

## 1. Escopo

Entra (planejado):

- Conteúdo mínimo de notificaciones push transportadas: nunca llevar nombre, unidade, valor nem placa no payload nem no transporte (`apps/api/src/push/push-content.ts`, RF-178 / #450). A validação é pura (sem I/O) e aplica-se antes de transmitir em `WebPushProvider.send`.
- Composição de privacidade diferencial do M66 com ε = 1 por dia por contexto: orçamento diário respeitado; consumo que excede o dia é recusado e nada é consumido; a composição entre dias é **acumulada e exposta, nunca limitada/capada** (`apps/api/src/privacy/dp-composition.ts`, D-M66-15).
- Evento de auditoria de acesso excepcional (`access.exceptional.read.v1`) cujo payload nunca traz PII — apenas ids de operador, escopo, motivo e quem autorizou (`apps/api/src/privacy/exceptional-access.ts`, gravado em `event_store`).
- Mascaramento de PII em tickets L0 (RF-143 / #415): `l0Ticket(row, fullPii)` mascara subject, telefone, documento e ids para agente L0 sem break-glass; nível autorizado (break-glass) vê dados crues (`apps/api/src/modules/platform/sac-l0.ts`).

Não entra nesta spec:

- Ruído Laplace efetivo e piso k = 5 antes de publicar (D-M66-15 menciona, implementado em outro módulo/fase).
- Canais de transporte além de WebPush (e-mail, WhatsApp Baileys não oficial — D6, SMS).
- PQRS formal e seus prazos legais (M5).
- Sessão de suporte break-glash e sua auditoria (M34 `access.break_glass.read.v1`); M66 reusa o padrão do evento mas não implementa a sessão.

Público e atores: `platform_operator` / `platform_support` (L0, leitura com PII mascarada e break-glash), operador de suporte que acessa dados M66/push excepcionalmente, administrador do conjunto (L2), residente (dado protegido, não ator ativo desta spec), plataforma (transporta push). Ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M66 | Dono |
| --- | --- | --- | --- |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Papéis L0 separados de L1/L2, sessão de suporte auditada e API `platform/*`. | CTO + Crítico |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para leitura excepcional e push (M34). | CPO + Legal |
| G-LEGAL-HABEAS-DATA | `abierto` (Ley 1581 de 2012, CO) | Nome/unidade/valor/placa fora do push; acesso excepcional auditado sem PII. | Legal |

Decisão de plantão: DP ε = 1 por dia por contexto é configuração de operação, não constante de negócio; o total acumulado entre dias é sinal auditável e não se limita (achado CISO: "ε=1 por dia não limita a composição entre dias").

## 3. Atores, permissões e matriz de partes

RBAC planejado:

| Papel (id em código) | Permissão |
| --- | --- |
| `platform_operator` (existente) | SAC-L0; lê tickets L0 com PII mascarada; push mínimo aplicado no transporte que opera. |
| `platform_support` (existente desde 0021) | SAC-L0; mesma cola, sem impersonação. |
| `support_break_glass` (existente desde #304) | SAC-L0; visão completa de PII só com sessão de suporte break-glass auditada. |
| `admin_ph` (existente) | SAC-L2 conjunto ativo; não vê push bruto com PII. |
| `residente` (existente) | Destinatário do push; seus dados nunca viajam no payload. |
| Operador de suporte excepcional | Leitura fora do fluxo normal (M66/push) só com motivo documentado e evento de auditoria sem PII. |

Regras de isolamento:

- Push transportado nunca expõe nome, unidade, valor nem placa (RN-PUSH-1).
- Consumo DP de um contexto não afeta outro contexto (RN-DP-1).
- Orçamento diário é respeitado; excesso é recusado sem consumo (RN-DP-2).
- Composição entre dias acumulada, nunca limitada (RN-DP-3).
- Evento de acesso excepcional sem PII no payload (RN-EXC-1).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Residente | seus dados não vazar por push | push sem PII; habeas data (Ley 1581) | — | push recebido | — | assinatura (M60) | via SAC/PQRS se push com PII |
| Admin_ph / sac_agent (L2) | atender conjunto | push do conjunto | push mínimo no transporte | push do conjunto | categorias de envio | assinatura | via administradora |
| Administradora (L1) | padrão de comunicação da carteira | push da carteira | garantir conteúdo mínimo | push da carteira | política de envio | assinatura | apontar vazamento |
| Consejo | fiscalização da privacidade | relatório de vazamento | não exigir PII no push | agregado | política com admin_ph | — | apontar descumprimento |
| Plataforma GestiaPH (L0, transporte) | entregar push seguro | transportar push válido | `ensurePushContentMinimal` antes de enviar | conteúdo validado | bloquear envio não mínimo | custo da operação | — |
| Operador suporte excepcional | investigar incidente | acesso excepcional com motivo | evento de auditoria sem PII | ids/escopo/motivo/autorização | acessar com motivo documentado | — | auditoria revisa |
| Terceiro citado | não ser exposto | habeas data | — | — | — | — | via SAC/PQRS |

## 4. Histórias e regras de negócio

Histórias:

- US-1 (plataforma, transporte): como transportadora de push, rejeito e não envio qualquer mensagem com nome, unidade, valor ou placa no título, corpo ou URL.
- US-2 (operador de suporte): como operador, acedo a dados M66/push fora do fluxo normal apenas com motivo documentado, gerando evento de auditoria sem PII.
- US-3 (operador L0): como operador de plataforma, leio tickets L0 com PII mascarada; vejo dados crues apenas em sessão break-glass auditada.
- US-4 (consejo): como fiscal, verifico que a composição DP entre dias é acumulada e exposta, nunca limitada.

Regras de negócio:

- RN-PUSH-1 (conteúdo mínimo): `checkPushContent` inspeciona título, corpo e URL; nome (`NAME_RE`), unidade (`UNIT_RE`: apto/apartamento/unidad/casa/torre/bloque + n), valor (`VALUE_RE`: $ ou pesos/COP/USD) e placa (`PLATE_RE`: 3 letras + 3 dígitos) causam rejeição. `ensurePushContentMinimal` lança `PushContentNotMinimalError` antes do transporte (`apps/api/src/push/push-content.ts:28-48`, `web-push-provider.ts:39`).
- RN-DP-1 (isolamento de contexto): orçamento de ε por dia é por (contexto, dia); contextos isolados (`dp-composition.ts`, `key = context\0day`).
- RN-DP-2 (orçamento diário): `consume` retorna `ok: false` sem consumir quando `next > DAILY_EPSILON_BUDGET` (ε = 1).
- RN-DP-3 (composição entre dias): `totalConsumed(context)` soma todos os dias e nunca é limitado/capado; exposto em `snapshot.totalConsumed`.
- RN-EXC-1 (acesso excepcional sem PII): payload tem `operator_user_id`, `coproperty_id`, `scope`, `reason`, `granted_by`, `at`; nunca nome, unidade, documento, telefone nem e-mail (`exceptional-access.ts:13-31`, teste em `exceptional-access.test.ts:15-22`).
- RN-L0-2 (mascaramento L0): agente L0 sem break-glass recebe `pii: "masked"`, subject/ids mascarados; nível autorizado recebe `pii: "full"` e dados crues (`sac-l0.ts:59-74`, teste em `sac-l0.test.ts`).

## 5. Modelo de dados

Status: parcial (código puro, sem novas tabelas; reusa `event_store` para o evento de acesso excepcional).

| Tabela | Campos principais | Observação |
| --- | --- | --- |
| `event_store` (reuso) | `id`, `coproperty_id`, `country_code`, `streamId`, `expectedVersion`, `events` (payload com `type` + `payload`), `created_at` | `access.exceptional.read.v1` gravado via `appendEvents` em `access:<operatorUserId>` (`exceptional-access.ts:41-53`). |

Não há novas tabelas: push mínimo é validação pura; DP é tracker in-memory por contexto/dia; acesso excepcional reusa `event_store`.

## 6. API

| Método | Rota | Papel | Função |
| --- | --- | --- | --- |
| GET | `/v1/platform/sac/queue?coproperty_id=...&tier=L0` | `platform_operator`, `platform_support` | Fila L0 com PII mascarada; completo só break-glass (sac-l0.ts:108-147). |
| GET | `/v1/platform/sac/tickets/:id` | `platform_operator`, `platform_support` | Ticket L0; outro tier = 404; leitura completa grava `access.break_glass.read.v1` (sac-l0.ts:154-170). |
| POST | transporte push (interno) | plataforma | `ensurePushContentMinimal` antes de `sender` (web-push-provider.ts:39). |
| POST | `auditExceptionalAccess(tx, input, now)` (interno) | operador suporte | Grava `access.exceptional.read.v1` sem PII (exceptional-access.ts:41-53). |

Erros: `PushContentNotMinimalError` (transporte bloqueado), 403 fora de sessão/role, 404 ticket fora de escopo.

## 7. Eventos

| Tópico/evento | Produtor | Payload mínimo | Entrega |
| --- | --- | --- | --- |
| `access.exceptional.read.v1` | `exceptionalAccessEvent` | `operator_user_id`, `coproperty_id`, `scope`, `reason`, `granted_by`, `at` | `event_store`, append-only, stream `access:<operatorUserId>` |
| `access.break_glass.read.v1` | SAC L0 (`auditBreakGlassRead`) | `ticket_id`, `tier` (L0) | `event_store` (reuso M34), ids apenas, nunca PII |

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual):

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Habeas data | Ley 1581 de 2012; PII fora do push | Princípio de minimização |
| Push mínimo | es-CO; padrões apto/unidad/$/placa | Regex de dado sensível por país |
| DP ε = 1 por dia | configuração de operação CO | Tracker por contexto/dia |
| Acesso excepcional | evento auditado em event_store | Append-only por operador |
| Fuso | `America/Bogota` | Fuso por `country_pack` |

Retenção de eventos de auditoria: regra de retenção por jurisdição (`[PENDENTE-ASESOR]`; ver Q-3).

## 9. Estado real no repo

| Item | Caminho | Linha | Estado |
| --- | --- | --- | --- |
| Conteúdo mínimo push | `apps/api/src/push/push-content.ts` | 28-48 | real |
| Garante mínimo antes do transporte | `apps/api/src/push/web-push-provider.ts` | 35-40 | real |
| Composição DP M66 | `apps/api/src/privacy/dp-composition.ts` | 1-127 | real |
| Evento acesso excepcional | `apps/api/src/privacy/exceptional-access.ts` | 1-56 | real |
| Mascaramento L0 | `apps/api/src/modules/platform/sac-l0.ts` | 59-74 | real |
| Teste push mínimo | `apps/api/src/push/push-content.test.ts` | 1-49 | real |
| Teste DP | `apps/api/src/privacy/dp-composition.test.ts` | 1-65 | real |
| Teste acesso excepcional | `apps/api/src/privacy/exceptional-access.test.ts` | 1-36 | real |
| Teste mascaramento L0 | `apps/api/src/modules/platform/sac-l0.test.ts` | 1-68 | real |

## 10. Testes

| Teste | Mapeia | Aceite verificado |
| --- | --- | --- |
| T-PUSH-1 | US-1, RN-PUSH-1 | nome/unidade/valor/placa rejeitados; url inspecionada; transporte não chamado se não mínimo |
| T-DP-1 | US-4, RN-DP-2 | consumo acima do orçamento diário recusado, nada consumido |
| T-DP-2 | US-4, RN-DP-3 | `totalConsumed` acumula entre dias, não limitado |
| T-DP-3 | US-4, RN-DP-1 | contextos isolados |
| T-EXC-1 | US-2, RN-EXC-1 | payload sem PII (nenhum nome/unidade/documento/telefone/e-mail) |
| T-L0-1 | US-3, RN-L0-2 | agente L0 sem break-glass: `pii: "masked"`, subject/ids mascarados; autorizado: `pii: "full"`, dados crues |

Cada teste é puro (sem banco) e falha com um defeito plausível de consumidor (vazamento de PII, estouro de orçamento, contexto vazando, acesso sem auditoria).

## 11. Debate e decisões

Debate simulado com a equipe completa (15 papéis):

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | aceita | push mínimo é requisito de mercado CO; sem vazamento |
| CTO | aceita | validação pura sem I/O, custo operacional baixo |
| SD | aceita | reusa event_store; nenhuma nova tabela |
| SA | aceita | isolamento de contexto DP por chave `context\0day` |
| DP | aceita | ε=1 por dia respeitado; composição acumulada exposta, nunca capada |
| CPO | aceita | residente protegido; push sem dados sensíveis |
| CFO | sem impacto | sem efeito financeiro direto |
| COO | aceita | suporte L0 com break-glass auditado |
| CMO | sem impacto | |
| CHRO | sem impacto | |
| CCO | aceita | comunicação ao residente sem PII |
| CCS | aceita | evento de auditoria append-only |
| CSO | aceita | evento excepcional sem PII; DP não limitado é sinal auditável |
| Legal | aceita | condicionado a retenção de evento por jurisdição (Q-3) |
| Crítico | C-1 | DP acumulado entre dias sem limite pode exceder orçamento global esperado; mitigado: total é sinal auditável exposto, não usado para publicar |

Decisões `D-<n>`:

| Decisão | Fonte | Estado |
| --- | --- | --- |
| D-M66-1 | ε = 1 por dia por contexto | aceita |
| D-M66-2 | composição entre dias acumulada, não limitada (achado CISO) | aceita |
| D-M66-3 | push mínimo regex es-CO (nome/unidade/valor/placa) | aceita |
| D-M66-4 | evento excepcional sem PII, reusa event_store | aceita |
| D-M66-5 | reuso padrão `access.break_glass.read.v1` de sac-l0 | aceita |

Objeções do Crítico `C-<n>`: C-1 acima (mitigada).

Papéis sem impacto no módulo registram "sem impacto" com motivo (CFO, CMO, CHRO).

## 12. Perguntas abertas

| Pergunta | Dono | Prazo |
| --- | --- | --- |
| Q-1: retenção de eventos `access.exceptional.read.v1` por jurisdição (CO)? | asesor legal | pendente |
| Q-2: DP ε por contexto é fixo (1) ou configurável por tenant? | operação | pendente |

## 13. Riscos e dependências (máximo 5)

1. Regex de nome (`NAME_RE`) pode false-positive em siglas compostas; mitigado: rejeição é segura (não envia).
2. DP acumulado entre dias não limitado exige monitoramento de `totalConsumed` por operação (CSO).
3. Dependência de `event_store` e `enterTenantContext` já existentes (M34).
4. Sem banco nos testes puros; suíte DB exige `TEST_DATABASE_URL` e Compose (não executada aqui).
5. Canal WhatsApp Baileys não oficial (D6) fora do escopo; push mínimo não cobre outros canais.

## 14. Fora de escopo

- Ruído Laplace e piso k = 5 antes de publicar (D-M66-15, outra fase; cita `D-<n>` se houver).
- Canais e-mail/WhatsApp/SMS além de WebPush.
- PQRS formal (M5) e sessão de suporte break-glass (M34).
- Recorte de fase/MVP: proibido sem `D-<n>` (não há recorte nesta spec).

## 15. Backlog

- `RF-143` (#415): mascaramento PII tickets L0 — implementado e testado.
- `RF-178` (#450): push mínimo, composição DP M66, acesso excepcional — implementado e testado; esta spec fecha o critério de aceite "Spec".

## Critérios de aceite (verificação)

- [x] Teste de mascaramento L0 (sac-l0.test.ts) passa — agente L0 mascara, autorizado vê cru.
- [x] Push mínimo rejeita nome/unidade/valor/placa (push-content.test.ts) e bloqueia transporte (web-push-provider.test.ts).
- [x] DP M66: orçamento diário respeitado, excesso recusado, composição entre dias acumulada e não limitada, contextos isolados (dp-composition.test.ts).
- [x] Evento de acesso excepcional sem PII no payload (exceptional-access.test.ts).
- [x] Spec M66 criada com matriz de partes (§3) e 15 seções preenchidas — fecha critério "Spec" do #450.
