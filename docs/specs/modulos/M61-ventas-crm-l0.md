---
modulo: M61
estado: parcial
completude: 70
dono: ARQ
prioridade: P1
---

# M61 Ventas y CRM (L0): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 70% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Lead/opportunity/proposal/outbox (0041), reveal auditado (0049), intake piloto (0090); sem tela comercial. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Não existe modelo de lead ou pipeline no repo.
Status de preparação: `bloqueado` (decisões D-1 a D-5; sem gate técnico próprio, depende de M59 para handoff).
Jurisdição: `CO`. Contexto: plataforma.

## 1. Escopo

Entra: captação de leads (administradoras, conjuntos, parceiros), qualificação, pipeline por etapa, propostas e preço do plano, handoff ao onboarding (M62) ao fechar.
Não entra: onboarding técnico (M62); cobrança (M60); conteúdo de tickets (M33); campanhas de marketing e site público (contexto marketing, `apps/marketing`).
Público: equipe comercial da GestiaPH (novo papel `platform_sales`, a propor em D-2).
Épica: E6 ext.

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-PLATFORM-ADMIN | `abierto` | Papel comercial ainda não existe. |
| LGPD/Ley 1581 de contatos comerciais | `[PENDENTE-ASESOR]` | Base legal para tratar contato de administrador como dado comercial. |

## 3. Atores, permissões e matriz de partes

| Ação | platform_sales | platform_operator | platform_finance | Cliente |
| --- | --- | --- | --- | --- |
| Criar lead | ✔ | ✔ | ✖ | ✖ |
| Mudar etapa | ✔ | ✖ | ✖ | ✖ |
| Ver pipeline | ✔ | ✔ | ✔ | ✖ |
| Gerar proposta | ✔ | ✖ | ✔ (aprova preço) | ✔ (aceita, link) |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| platform_sales | fechar venda B2B | criar lead, mudar etapa, gerar proposta | só lead de empresa (RN-4); contato mascarado | pipeline e leads | etapa, proposta | — | — |
| platform_operator | handoff limpo | criar lead, ver pipeline | não mudar etapa | pipeline | — | — | — |
| platform_finance | preço sustentável | aprovar preço fora da tabela (RN-3) | não operar pipeline | pipeline | aprova preço | — | — |
| Administradora prospect | avaliar a plataforma | aceitar/recusar proposta; Ley 1581 sobre seu contato | dados verdadeiros | proposta própria | aceita proposta | assinatura ao fechar (M60) | recusar/opt-out |
| Conjunto prospect | idem | idem | idem | proposta própria | aceita proposta | assinatura ao fechar (M60) | recusar/opt-out |
| Contato comercial (pessoa) | privacidade | base legal Ley 1581, opt-out | — | nada do pipeline | — | — | via SAC/direitos Ley 1581 |
| Plataforma (GestiaPH) | crescimento | — | handoff a M62 ao ganhar (RN-2) | funil completo | tabela de planos | custo comercial | — |

## 4. Histórias e regras de negócio

- US-1: Como comercial, quero registrar um lead de administradora com origem, para acompanhar a venda.
- US-2: Como comercial, quero ver o pipeline por etapa, para prever receita.
- RN-1: Etapas: `new`, `qualified`, `proposal`, `won`, `lost`.
- RN-2: Ganhar um lead cria o cliente em M59 com estado `provisioning` e dispara M62.
- RN-3: Preço fora da tabela de planos exige aprovação de finanças.
- RN-4: Lead de pessoa física não é aceito; o produto é B2B.

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_lead` | id, company_name, contact_name, contact_email, contact_phone, source, stage, owner_id, country_code, created_at | `platform_id` | sim (contato comercial) | máscara na UI de lista |
| `platform_opportunity` | id, lead_id, plan_code, amount_minor, stage, expected_close | `platform_id` | não | |
| `platform_proposal` | id, opportunity_id, version, status, sent_at, accepted_at | `platform_id` | não | |

Índices: `(stage, owner_id)`; `unique(contact_email, company_name)`.

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/platform/sales/leads` | comercial, operador | dados do lead | lead | 422 |
| PATCH | `/v1/platform/sales/leads/:id/stage` | comercial | `stage` | lead | 409 (transição inválida) |
| POST | `/v1/platform/sales/leads/:id/won` | comercial | `plan_code` | conta | 409 |
| GET | `/v1/platform/sales/pipeline` | comercial, operador, finanças | filtros | agregado | 403 |

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload | Entrega |
| --- | --- | --- | --- | --- |
| `platform.lead.won` | M61 | M59, M62 | lead_id, plan_code | outbox |

## 8. Requisitos não funcionais

Dado de contato em repouso criptografado conforme política de PII do projeto. Retenção de lead perdido: `[PENDENTE-ASESOR]`. Fuso `America/Bogota`. Textos ao usuário em es-CO.

## 9. Estado real no repo

Sem tabela, rota ou tela de CRM. O site público (`apps/marketing`) captura interesse por formulário, sem persistência de lead L0.

## 10. Testes

- T-1 (RN-1): transição inválida de etapa falha com 409.
- T-2 (RN-2): ganhar lead cria conta e evento `platform.lead.won`.
- T-3 (RN-4): lead sem empresa é rejeitado.
- T-4 (permissão): cliente chamando endpoint comercial recebe 403.
- T-5 (PII): listagem não expõe e-mail completo para `platform_sales` sem clique de revelação.
- T-6 (RN-3): proposta com preço fora da tabela de planos sem aprovação de `platform_finance` é recusada; preço de tabela passa sem aprovação. Defeito: desconto fora da tabela enviado sem aprovação de finanças.

## 11. Debate e decisões

Debate simulado com a equipe completa (não são decisões do CEO). CCO: pipeline com etapas fixas; CSO: handoff para M62 automático; Legal: base legal do contato comercial `[PENDENTE-ASESOR]`; Crítico: lead de pessoa física viraria dado de residente sem base.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Lead é contexto plataforma e B2B apenas | RN-4; D-E1 | aceita (CEO delegado) |
| D-2 | Criar o papel `platform_sales` para a equipe comercial, além dos quatro de D-E3 | Debate CCO | aceita (CEO, 2026-12-10) |
| D-3 | Ganhar lead dispara M59 e M62 | RN-2 | aceita (CEO delegado) |
| D-4 | Base legal para contato comercial de administrador | Ley 1581 | pendente asesor `[PENDENTE-ASESOR]` |
| D-5 | Retenção de lead perdido | RN a definir após parecer do asesor | pendente asesor `[PENDENTE-ASESOR]` |

C-1 (Crítico): pipeline vazando para outra copropiedad. Resposta: o pipeline é só L0 e não contém dado de tenant.

## 12. Perguntas abertas

- Qual a base legal de contato comercial de administradora? Dono: asesor.
- Qual o período de retenção de lead perdido? Dono: asesor.

## 13. Riscos e dependências

1. Base legal de contato comercial (mitigação: não importar lista externa até D-4).
2. Dependência de M59 e M62 para o handoff.
3. Papel comercial sem definição (mitigação: D-2).

## 14. Fora de escopo

- Campanhas e site público: contexto marketing.
- Onboarding técnico: M62.
- Cobrança: M60.

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M61-1 | Tabelas de lead, oportunidade e proposta | E6 ext. | D-2 |
| M61-2 | Pipeline e transições | E6 ext. | M61-1 |
| M61-3 | Handoff ao onboarding | E6 ext. | M62, M59 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-4 (T-3):** lead é sempre de empresa (administradora ou conjunto prospect) com origem registrada; lead de pessoa física/sem empresa é rejeitado (422) e nenhum dado de residente entra no CRM.
- [ ] **RN-1 (T-1):** pipeline segue as etapas `new` → `qualified` → `proposal` → `won`/`lost`; transição inválida retorna 409 e toda mudança de etapa registra ator e instante.
- [ ] **US-2:** `platform_sales`, `platform_operator` e `platform_finance` veem o pipeline agregado por etapa para previsão de receita, sem expor contato completo na listagem (máscara; revelação só com clique registrado, T-5).
- [ ] **RN-3 (T-6):** proposta com preço fora da tabela de planos só é gerada/enviada com aprovação de `platform_finance`; preço de tabela não exige aprovação e proposta é versionada, com aceite/recusa do prospect registrados.
- [ ] **RN-2 (T-2):** ganhar o lead cria o cliente em M59 em estado `provisioning`, dispara M62 e publica `platform.lead.won` via outbox uma única vez; repetir o `won` não duplica conta nem onboarding.
- [ ] **Cross-role (T-4):** `platform_sales` cria lead, muda etapa e gera proposta; `platform_operator` cria lead e vê pipeline sem mudar etapa; `platform_finance` aprova preço sem operar o pipeline; cliente/prospect só aceita ou recusa a própria proposta e qualquer papel de tenant no endpoint comercial recebe 403.
- [ ] **RLS regra C:** tabelas `platform_lead`/`platform_opportunity`/`platform_proposal` nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`) no escopo `platform_id`; pipeline não contém dado de tenant e contato comercial fica criptografado em repouso, com base legal Ley 1581 e opt-out respeitado.
- [ ] **Seed demo es-CO:** administradoras fictícias colombianas em cada etapa do pipeline, proposta versionada com preço de tabela e outra aguardando aprovação de finanças, contato comercial fictício mascarado e usuários `platform_sales`/`platform_operator`/`platform_finance` com textos em es-CO.
