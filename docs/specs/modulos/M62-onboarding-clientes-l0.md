---
modulo: M62
estado: parcial
completude: 80
dono: ARQ
prioridade: P1
---

# M62 Onboarding de clientes (L0): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 80% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Run/step/checklist (0043) + tenant shell (0095); wizard/UI e estados terminais (#407/#408/#409, migration 0149); alias espacial da M67 removido (M62 = onboarding L0, decisão D-8). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. O fluxo de cadastro de conjunto existe parcialmente em `apps/api` (criação de copropriedade e convite) sem orquestração L0.
Status de preparação: `bloqueado` (G-TENANT, G-PLATFORM-ADMIN; decisões D-1 a D-5).
Jurisdição: `CO`. Contexto: plataforma, com passos que criam dados no contexto cliente.

## 1. Escopo

Entra: provisionamento de um cliente novo: criar a conta L0 (M59), criar o tenant (administradora ou conjunto), criar o usuário administrador inicial, importar unidades e coeficientes (M1), configurar sedes, checklist de go-live e marcação de "pronto para operar".
Não entra: venda (M61); cobrança (M60); operação diária (M3, M11); convite de residentes (M2, contexto cliente).
Público: `platform_operator` (execução), `platform_support` (acompanha), cliente (preenche dados pelo convite).
Épica: E1 ext.

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-TENANT | `en progreso` | Criar dados de tenant exige RLS e contexto de tenant corretos. |
| G-PLATFORM-ADMIN | `abierto` | Operador L0 precisa de papel validado. |
| Coeficientes de propiedad horizontal | `[PENDENTE-ASESOR]` | Validação de coeficientes na importação (M1). |

## 3. Atores, permissões e matriz de partes

| Ação | platform_operator | platform_support | Administrador do cliente |
| --- | --- | --- | --- |
| Iniciar provisionamento | ✔ | ✖ | ✖ |
| Importar unidades | ✔ | ✖ | ✔ (no próprio tenant, após convite) |
| Ver checklist | ✔ | ✔ | ✔ |
| Marcar pronto para operar | ✔ | ✖ | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| platform_operator | entregar cliente operando | iniciar, importar, marcar pronto | passos idempotentes (RN-1); checklist completo (RN-3) | runs e checklist | pronto para operar | — | — |
| platform_support | acompanhar o cliente | leitura do checklist | não executar passos | checklist | — | — | — |
| Administrador do cliente | começar a operar | convite; importar unidades no próprio tenant | coeficientes válidos (RN-2) | próprio checklist | aceita convite | assinatura (M60, só após pronto — RN-4) | via SAC |
| Administradora cliente | carteira provisionada | tenant próprio isolado (RLS) | dados de unidades verdadeiros | próprio tenant | — | assinatura GestiaPH | via SAC/contrato |
| Residente | cadastro correto | convite só no contexto cliente (fora daqui) | — | nada do provisionamento | — | — | via SAC/PQRS |
| Plataforma (GestiaPH) | go-live em dias | — | tenant falho não fatura (RN-4) | métricas de onboarding | — | custo de implantação | — |

## 4. Histórias e regras de negócio

- US-1: Como operador, quero criar um conjunto novo em um fluxo guiado, para entregar em poucos dias.
- US-2: Como administrador do cliente, quero receber convite e importar minhas unidades, para começar a operar.
- RN-1: Provisionamento é uma sequência de passos com estado; cada passo é idempotente.
- RN-2: Nenhuma unidade é criada sem coeficiente validado (M1).
- RN-3: "Pronto para operar" exige checklist completo e administrador aceito.
- RN-4: Provisionamento falho deixa tenant em `provisioning` e não expõe a conta a faturação (M60).
- RN-5 (#408): run travado pode ser encerrado pelo operador como `cancelled` ou `failed` (migration 0149); o encerramento libera o slot de run em curso, cancela passos não concluídos e mantém a conta em `provisioning` para um run novo. Não há rollback destrutivo: dados de passos `done` permanecem (auditoria de tentativas).
- RN-6 (#409): o wizard inclui `payments_configured` (Wompi), `fiscal_configured` (faixas DIAN M13), `users_invited` (membership no tenant) e `migration_completed` (M31). Passo só fica `done` com configuração real observada; sem credencial/configuração, falha com `pending_configuration` (nunca sucesso falso). `migration_completed` não bloqueia `ready` até a ferramenta M31 existir (gate G-MIGRATION-ADMIN).

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_onboarding_run` | id, account_id, status, started_by, started_at, finished_at | `platform_id` | não | |
| `platform_onboarding_step` | id, run_id, step_code, status, attempts, last_error_code | `platform_id` | não | `last_error_code` sem texto livre |
| `platform_onboarding_checklist` | id, run_id, item_code, done_at, done_by | `platform_id` | não | |
| `platform_admin_invitation` | id, account_id, email, token_hash, status, created_by, expires_at, accepted_by, accepted_at | `platform_id` | sim (e-mail do administrador) | Convite no nível da administradora (ADR-050); só o hash do token é guardado |
| `platform_admin_acceptance` | id, account_id, invitation_id, accepted_by_user_id, accepted_by_email, terms_version, dpa_version, ip_address, user_agent, payload_hash, accepted_at | `platform_id` | sim (identidade e contexto de rede) | Evidência do aceite de termos + DPA (Ley 1581); append-only |

Dados criados no tenant (unidades, usuários) ficam no contexto cliente com `coproperty_id`.

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/platform/onboarding/runs` | operador | `account_id` | run | 409 |
| POST | `/v1/platform/onboarding/runs/:id/steps/:code/retry` | operador | — | step | 409 |
| POST | `/v1/platform/onboarding/runs/:id/ready` | operador | — | run | 422 (checklist incompleto) |
| POST | `/v1/platform/onboarding/runs/:id/cancel` | operador | `{outcome?: cancelled\|failed}` (default `cancelled`) | run | 400 outcome inválido; 409 run já encerrado com outro desfecho; repetir o mesmo desfecho responde `replayed: true` |
| POST | `/v1/onboarding/admin-invitation/accept` | administrador convidado (sessão verificada) | `token`, `terms_version`, `dpa_version` | aceite + account | 400 versão inválida; 404 convite inválido/expirado/usado |

`Idempotency-Key` obrigatório em início e retry. `admin_accepted` só é marcável depois de existir o aceite real
(`platform_admin_acceptance`); o operador não se autodeclara aceito.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload | Entrega |
| --- | --- | --- | --- | --- |
| `platform.onboarding.ready` | M62 | M59 (ativa), M60 (liberta faturação) | account_id | outbox |

## 8. Requisitos não funcionais

Operações em lote por tenant. Importação de unidades com limite de linhas por arquivo (pergunta aberta §12, dono ARQ). Fuso `America/Bogota`. Textos em es-CO. Log de cada passo sem PII.

## 9. Estado real no repo

- Run/step/checklist (0043) e shell do tenant (`platform_create_tenant_shell`, ADR-050) implementados.
- Hardening do shell (0142, #677–#682): recusa de nome cobre todo Cc/Cf com code points explícitos (independente
  de locale), backfill de `won_lead_id` refeito sob o owner com policies temporárias, mapeamento SQLSTATE→passo
  coberto em runtime (42501 de papel vs RLS separados pela mensagem do driver).
- Passos ligados (#300, 2026-12-14): `tenant_created`, `admin_invited` (convite no nível da administradora),
  `units_imported` e `sedes_configured` (observador de contagens `platform_tenant_counts`). `account_linked` é marcador.
- Aceite real do administrador (#301): `platform_admin_acceptance` com versão de termos/DPA, IP, user agent e hash;
  `admin_accepted` exige a linha.
- Wizard/UI (#407): página `OnboardingPage` (plataforma) com passos, checklist, retry e ready; esta spec é o registro M62 (decisão D-8). A página de aceite do convite do administrador (visitante, fora do portal logado) segue front pendente.
- Estados terminais (#408, migration 0149): run `failed`/`cancelled` via `POST .../cancel`; passos não concluídos viram `cancelled`; conta permanece `provisioning`.
- Passos #409 (0149): `payments_configured` lê a config Wompi do ambiente (`pending_configuration` sem chaves completas), `fiscal_configured` e `users_invited` observam contagens (`platform_tenant_counts` ampliado: `fiscal_ranges`, `active_users`), `migration_completed` visível e sempre `pending_configuration` até o M31 existir.

## 10. Testes

- T-1 (RN-1): repetir um passo não duplica unidades.
- T-2 (RN-2): unidade com coeficiente inválido é rejeitada.
- T-3 (RN-3): `ready` com checklist incompleto retorna 422.
- T-4 (RN-4): falha no passo deixa conta em `provisioning` e sem evento `onboarding.ready`.
- T-5 (isolamento): o administrador do conjunto A não vê o checklist do conjunto B.
- T-6 (RN-5/#408): cancelar run em curso como `failed`/`cancelled` libera a conta para run novo, cancela passos pendentes e repetir o mesmo desfecho é replay; desfecho oposto ou run `ready` respondem 409.
- T-7 (RN-6/#409): sem Wompi/DIAN/usuários, os passos falham `pending_configuration`/`users_not_invited` (nunca `done`); `migration_completed` pendente não bloqueia `ready`.

## 11. Debate e decisões

Debate simulado com a equipe completa (não são decisões do CEO). CSO: o fluxo deve ser guiado; CTO: passos idempotentes; M1 e Legal: coeficientes `[PENDENTE-ASESOR]`; Crítico: dados de teste importados por engano em produção.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Passos idempotentes e com estado | RN-1 | aceita (CEO delegado) |
| D-2 | Coeficientes validados antes de criar unidade | RN-2; M1 | aceita (CEO delegado) |
| D-3 | Pronto para operar exige checklist completo | RN-3 | aceita (CEO delegado) |
| D-4 | Validação de coeficiente de propiedad horizontal segundo a Ley 675 | M1 | pendente asesor `[PENDENTE-ASESOR]` |
| D-5 | Limite de 5.000 linhas por arquivo de importação, a revisar com dados reais de operação | Operação | aceita (CEO, 2026-12-10) |
| D-6 | Convite do administrador no nível da administradora (`platform_admin_invitation`), porque `membership_invitation` exige `coproperty_id` | ADR-050; #300 | aceita (implementação 2026-12-14) |
| D-7 | `admin_accepted` exige aceite real com termos + DPA, versão, IP e hash; nunca marcação do operador | #301; Ley 1581 | aceita (implementação 2026-12-14) |
| D-8 | M62 é o dono do onboarding L0 e do wizard; M67 fica com tipologias de copropiedade (modelo flexível). O alias espacial M67→M62 está removido | RF-135/ONB-4; revisão COO 2026-12-10 | aceita (CEO decide M62 vs M67 — achado #407) |
| D-9 | Run encerrado como `cancelled`/`failed` libera a conta sem apagar dados de passos concluídos (sem rollback destrutivo) | RF-136/ONB-5; #408 | aceita (implementação 2026-12-14, migration 0149) |
| D-10 | Wompi/DIAN/usuários só `done` com configuração real observada; M31 é passo visível não-bloqueante até a ferramenta existir | RF-137/ONB-6..8; #409; G-MIGRATION-ADMIN | aceita (implementação 2026-12-14, migration 0149) |

C-1 (Crítico): dados de demonstração em produção. Resposta: ambiente separado por `platform_environment` e teste de bloqueio.

## 12. Perguntas abertas

- Quais coeficientes o asesor exige como mínimo para importar? Dono: asesor.
- ~~Qual o limite de linhas por importação?~~ Respondida por D-5: 5.000 linhas por arquivo (Carlos, 2026-12-16, por delegação do Julio).

## 13. Riscos e dependências

1. Coeficientes errados geram cobrança errada (mitigação: validação e revisão humana).
2. Dependência de M1 e M59.
3. Operação manual longa (mitigação: passos retomáveis).

## 14. Fora de escopo

- Venda: M61.
- Cobrança: M60.
- Operação diária: M3, M11.

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M62-1 | Tabelas de run, step e checklist | E1 ext. | M59-1 |
| M62-2 | Passos de criação de tenant e administrador | E1 ext. | G-TENANT |
| M62-3 | Importação de unidades com validação | E1 ext. | M1, D-4 |
| M62-4 | Marcação de pronto para operar | E1 ext. | M62-2 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-1 (T-1):** provisionamento é sequência de passos com estado (`platform_onboarding_run`/`step`/`checklist`); repetir início, passo ou retry com a mesma `Idempotency-Key` não duplica tenant, administrador nem unidades.
- [ ] **US-2:** administrador do cliente recebe convite, aceita e importa as unidades no próprio tenant; convite de residente não é criado aqui (é contexto do cliente, fora do L0).
- [ ] **RN-2 (T-2):** nenhuma unidade é criada sem coeficiente validado em M1; unidade com coeficiente inválido é rejeitada com o motivo, sem importar parcialmente o arquivo como se estivesse íntegro.
- [ ] **RN-3 (T-3):** marcar pronto para operar exige checklist completo e administrador aceito; `ready` com item pendente retorna 422 e só `platform_operator` marca pronto.
- [ ] **RN-4 (T-4):** falha em qualquer passo deixa a conta em `provisioning`, sem evento `platform.onboarding.ready` e sem exposição a faturação em M60; ao concluir, o evento ativa M59 e libera a faturação uma única vez.
- [ ] **Cross-role:** `platform_operator` inicia, importa e marca pronto; `platform_support` só lê o checklist (403 ao executar passo); administrador do cliente importa e vê só o próprio checklist; residente não vê nada do provisionamento.
- [ ] **RLS regra C (T-5):** tabelas `platform_onboarding_*` nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`) no escopo `platform_id`, e os dados criados no tenant ficam isolados por `coproperty_id`; administrador do conjunto A não vê checklist, unidades nem erros do conjunto B (404) e log de passo não carrega PII.
- [ ] **Seed demo es-CO:** onboarding fictício de conjunto colombiano com checklist completo, unidades com coeficientes válidos somando o total, um run falho em `provisioning` para retry e usuários `platform_operator`/`platform_support`/administrador do cliente com textos em es-CO.
