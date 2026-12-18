---
modulo: M59
estado: parcial
completude: 65
dono: ARQ
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M59 Administración de clientes (L0): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 65% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). `platform_client_account`+history (0035) FORCE RLS, `modules/platform/clients.ts`, ClientsPage; sem seed/contrato. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Existe a tabela `coproperties` (tenant) e a página `/plataforma` da `main` (copropiedades e sessões de suporte, somente leitura); não há ciclo de vida de cliente L0.
Status de preparação: `bloqueado` (G-PLATFORM-ADMIN, G-TENANT; decisões D-1 a D-6 abaixo).
Jurisdição: `CO`. Contexto: plataforma (ver `docs/programa/ecosistemas-plataforma-y-clientes.md`).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra: cadastro da conta cliente GestiaPH (administradora ou conjunto autogestionado), plano e licenças, estado (ativo, suspenso, encerrado), contagem de unidades e usuários, histórico de estados, transferências de carteira entre administradoras (coordenação com M31).
Não entra: faturação e cobrança da assinatura (M60); provisionamento inicial (M62); dados de residentes (contexto cliente); tickets (M33 L0).
Público: `platform_operator` (escrita), `platform_support` e `platform_finance` (leitura).
Épica: E1 ext. (ver backlog).

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-TENANT | `en progreso` | A contagem de unidades e usuários só é agregada após o gate. |
| G-PLATFORM-ADMIN | `abierto` | Papéis L0 sem separação validada (PR #102 em draft). |

## 3. Atores, permissões e matriz de partes

| Ação | platform_operator | platform_support | platform_finance | platform_compliance | Cliente |
| --- | --- | --- | --- | --- | --- |
| Listar clientes e estado | ✔ | ✔ | ✔ | ✔ | ✖ |
| Ver ficha (plano, licenças, contagens) | ✔ | ✔ | ✔ | ✔ | ✖ |
| Suspender ou reativar | ✔ | ✖ | ✖ | ✖ | ✖ |
| Alterar plano | ✔ | ✖ | ✔ (com aprovação dupla) | ✖ | ✖ |
| Encerrar conta | ✔ (com aprovação de compliance) | ✖ | ✖ | ✔ (aprova) | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| platform_operator | operar a carteira de clientes | suspender/reativar com motivo | registrar motivo, ator e data (RN-1) | todos os clientes e estado | suspender, reativar, plano | — | — |
| platform_support | atender o cliente | leitura da ficha | não alterar estado | clientes e estado | — | — | — |
| platform_finance | receita por cliente | leitura; plano com aprovação dupla | não suspender | clientes, plano, licenças | plano (dupla aprovação) | — | — |
| platform_compliance | governança L0 | aprovar encerramento | retenção antes de purga (RN-3) | clientes e estado | aprova encerramento | — | apontar abuso |
| Administradora cliente | operar seus conjuntos | leitura própria em suspensão (RN-2); dados não apagados | pagar assinatura (M60) | própria conta | — | assinatura GestiaPH | via SAC/contrato |
| Conjunto autogestionado | operar sem administradora | idem administradora | idem | própria conta | — | assinatura GestiaPH | via SAC/contrato |
| Residente | serviço contínuo | não ser exposto no L0 | — | nada do L0 | — | cota ao conjunto (fora do L0) | via SAC/PQRS |
| Plataforma (GestiaPH) | carteira saudável | — | histórico de estados íntegro | métricas de carteira | — | custo da operação | — |

## 4. Histórias e regras de negócio

- US-1: Como operador, quero ver todos os clientes e seu estado, para priorizar a operação.
- US-2: Como operador, quero suspender um cliente com motivo, para cumprir inadimplência acordada.
- M59-R001 (RN-1): Toda mudança de estado grava motivo, ator e data (`platform_account_status_history`).
- M59-R002 (RN-2): Suspensão não apaga dados do cliente; bloqueia escrita e mantém leitura para o próprio cliente.
- M59-R003 (RN-3): Encerramento exige período de retenção antes de purga; o prazo é `[PENDENTE-ASESOR]` (ver M34, compliance L0).
- M59-R004 (RN-4): Um cliente tem exatamente uma administradora responsável ativa por conjunto (ver M31).

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_client_account` | id, kind (`management_company` \| `coproperty`), ref_id, status, plan_code, country_code, created_at | `platform_id` | não | `ref_id` aponta para a tabela de tenant, sem copiar dados dela |
| `platform_account_status_history` | id, account_id, from_status, to_status, reason, actor_id, at | `platform_id` | não | append-only |
| `platform_account_counts` | account_id, units_active, users_active, computed_at | `platform_id` | não | agregado por job; sem `JOIN` em tabela de tenant |

Índices: `(status, plan_code)`; `unique(kind, ref_id)`.

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/platform/clients` | operador, suporte, financeiro, compliance | filtros `status`, `kind`, paginação | lista | 401, 403 |
| GET | `/v1/platform/clients/:id` | idem | — | ficha | 404 |
| POST | `/v1/platform/clients/:id/suspend` | operador | `reason` | estado | 409 (já suspenso) |
| POST | `/v1/platform/clients/:id/reactivate` | operador | `reason` | estado | 409 |

Sem escrita financeira; `Idempotency-Key` não exigido nesta spec (ver M60).

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `platform.client.status_changed` | M59 | M60 (cobrança), M63 (MQTT ACL), M33 | account_id, from, to | outbox |

## 8. Requisitos não funcionais

Retenção do histórico: conforme M34. Fuso `America/Bogota`. Textos ao usuário em es-CO. Latência de listagem p95 menor que 300 ms para 10 mil clientes (meta a validar). Suspensão propaga ACL MQTT em até 60 s.

## 9. Estado real no repo

- `apps/api/db/migrations/0021_platform_roles.sql` (PR #102, em draft): papéis L0.
- `apps/web/src/features/plataforma/routes.ts`: registro com a página `/plataforma` e as cascas das áreas L0 (sem consulta de dados).
- Sem tabela `platform_client_account` no repo.

## 10. Testes

- T-1 (RN-1): mudança de estado sem motivo falha com 400.
- T-2 (US-2): `platform_support` tentando suspender recebe 403.
- T-3 (RN-2): cliente suspenso mantém leitura do próprio dado e recebe 423 em escrita.
- T-4 (isolamento): papel de cliente chamando `/v1/platform/*` recebe 403 (proteção contra escalada).

## 11. Debate e decisões

Debate simulado com a equipe completa (registro de papéis; não são decisões do CEO). Resumo: CFO exige que plano e licença tenham dupla aprovação; Legal pede prazo de retenção antes de encerrar; SD pede que `ref_id` nunca copie PII; Crítico aponta que suspensão sem motivo é o principal risco de disputa.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Contexto `platform`, tabelas `platform_client_account` sem copiar PII | D-E4, D-E14 | aceita |
| D-2 | Suspender exige motivo e fica no histórico | RN-1 | aceita (CEO delegado) |
| D-3 | Alteração de plano exige aprovação de `platform_finance` | Debate CFO | aceita (CEO delegado) |
| D-4 | Encerramento depende de compliance | Debate Legal | aceita (CEO delegado) |
| D-5 | Prazo de retenção antes da purga | RN-3 | pendente asesor `[PENDENTE-ASESOR]` |
| D-6 | Migração de carteira entre administradoras só pelo fluxo de M31; M59 não move dados entre clientes | M31 | aceita (CEO, 2026-12-10) |
| D-7 | Confirmação dupla para suspensão em massa acima de 10 clientes | Riscos §3 | aceita (CEO, 2026-12-10) |

C-1 (Crítico): sem o gate G-PLATFORM-ADMIN, o botão de suspender fica exposto a quem não deveria. Resposta: a API é a barreira, não a UI.

## 12. Perguntas abertas

- Qual o prazo de retenção antes de purgar cliente encerrado? Dono: asesor (`[PENDENTE-ASESOR]`).
- Quem aprova encerramento: compliance sozinho ou compliance mais operador? Dono: CEO.

## 13. Riscos e dependências

1. Dependência de PR #102 e G-PLATFORM-ADMIN.
2. Contagens agregadas podem divergir do dado real; mitigação: recálculo diário e marca de `computed_at`.
3. Suspensão em massa por erro de operação; mitigação: confirmação dupla acima de 10 clientes (D-7).

## 14. Fora de escopo

- Faturação da assinatura: M60.
- Provisionamento: M62.
- Tickets L0: M33.
- Transferência de carteira entre administradoras com consentimento: M31 (ciclo de contratação do cliente).

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M59-1 | Tabelas `platform_client_account` e histórico | E1 ext. | G-TENANT |
| M59-2 | Endpoints de listagem e ficha | E1 ext. | M59-1, PR #102 |
| M59-3 | Suspensão e reativação com histórico | E1 ext. | M59-2, G-PLATFORM-ADMIN |
| M59-4 | Job de contagens agregadas | E1 ext. | G-TENANT |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1:** `platform_operator`, `platform_support`, `platform_finance` e `platform_compliance` listam clientes (administradoras e conjuntos autogestionados) com estado, plano, licenças e contagens agregadas, com filtros e paginação, sem copiar PII nem dado de tenant para a ficha L0.
- [ ] **US-2/RN-1 (T-1/T-2):** suspender/reativar exige motivo e grava `platform_account_status_history` append-only com ator e data; mudança sem motivo retorna 400, cliente já suspenso retorna 409 e `platform_support` tentando suspender recebe 403.
- [ ] **RN-2 (T-3):** suspensão não apaga dado do cliente — bloqueia escrita (423), mantém leitura do próprio cliente e propaga o estado a M60/M63 (inclusive ACL MQTT) pelo evento `platform.client.status_changed` via outbox.
- [ ] **RN-3:** encerramento de conta exige aprovação de `platform_compliance` e período de retenção antes de qualquer purga; sem retenção cumprida, nenhum dado é apagado.
- [ ] **RN-4:** cada conjunto tem exatamente uma administradora responsável ativa (M31); troca de responsável não cria duas contas ativas nem perde o histórico de estados.
- [ ] **Cross-role (T-4):** só `platform_operator` suspende/reativa, alteração de plano exige `platform_finance` com aprovação dupla, `platform_support`/`platform_compliance` não alteram estado fora do seu papel e qualquer papel de cliente/residente chamando `/v1/platform/*` recebe 403.
- [ ] **RLS regra C:** tabelas `platform_*` nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`) no escopo `platform_id`; contagens vêm de agregado por job sem `JOIN` em tabela de tenant e nenhum cliente lê ficha, estado ou contagem de outro cliente.
- [ ] **Seed demo es-CO:** administradora fictícia e conjunto autogestionado fictício colombianos (ex.: Bogotá e Medellín) em estados ativo e suspenso com motivo, plano e contagens, usuários dos quatro papéis L0 e textos em es-CO, sem cliente real.

## Atualização 2026-12-14 — RF-114 (#386): suspensão bloqueia e closing/closed têm offboarding

- `suspended`, `closing` e `closed` recusam o escopo de tenant em `app_enter_tenant_scope` (migration 0148) para a conta kind=coproperty da copropriedade e para a conta kind=management_company da administradora vinculada; `provisioning` e ausência de conta não mudam nada. Divergência consciente da RN-2 acima (rascunho 423/leitura): a decisão implementada é bloqueio total de uso, sem apagar dado; propagação MQTT/evento segue pendente.
- Novos endpoints do operador: `begin-closing` (active|suspended → closing) e `finish-closing` (closing → closed, terminal). Entrar em closing/closed expira as invitations pendentes da conta (`app_expire_pending_invitations`, offboarding); suspend não expira (reversível). Reativar só suspended→active.
- `GET /v1/session/memberships` expõe `account_status` e o seletor web mostra a conta bloqueada como tal, sem oferecê-la.
- Evidência: `tenant/tenant-scope-function.test.ts` (escopo recusado e `findDbMembership` nulo), `modules/platform/clients-db.test.ts` (transições, expiração, terminal).
