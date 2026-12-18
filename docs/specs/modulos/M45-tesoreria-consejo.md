---
modulo: M45
estado: dominio
completude: 18
dono: SEG
prioridade: P2
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M45 Tesorería del consejo y fondos especiales

> **Estado auditado (2026-12-12):** `dominio` · 18% · P2 · dono SEG — [índice único de módulos](../../modulos/README.md). Domínio puro rico, nada ligado a tabela/rota/tela. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`
Preparação: `bloqueado` (D-1 a D-6, D-R1 e D-R5 pendentes; D-R2 decidida (D24, 2026-12-13); G-FIN-RECON; G-FISC; G-TENANT; G-PAY; M36 em PostgreSQL; documento de produto incompleto).
Épica: E4 ext. · Catálogo: [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (linha 81; gate "—") · Prioridade: P2
Fontes: [modulo-tesoreria-consejo-fondos-m45.md](../../product/modulo-tesoreria-consejo-fondos-m45.md) (stub, `status: draft`); [modulo-tesoreria-caja-menor-fondos.md](../../product/modulo-tesoreria-caja-menor-fondos.md); [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md)

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

**Entra:** sub-ledger do tesorero do consejo para fundos especiais: fundo de imprevistos e cotizações extraordinárias aprovadas em assembleia (M10); registro de movimentos; saldo por fundo; visão do tesorero; conciliação com M35 por papel distinto.

**Não entra:** fundos de reserva e rendimentos de investimentos (D-1, D-R5); cobrança de cotas ordinárias (M8, M9); caixa menor e fundo rotativo de obra (M13, documento próprio); pagamento direto a fornecedor (M24, M9, M53); contabilidade geral (M13).

**Público:** tesorero_consejo (registra e vê o sub-ledger); presidente e consejero (leitura e aprovação em dupla); revisor_fiscal e accountant (leitura para auditoria); administradora (registro de cotização aprovada).

## 2. Bloqueios

| Gate | Estado (`critico-consolidado.md`) | Efeito neste módulo | Evidência |
| --- | --- | --- | --- |
| D-R1 (análise de receitas) | `pendente CEO + CTO` | Escopo de receitas e fundos sem decisão; Specs de receitas ficam `bloqueado` | [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md) (D-R1) |
| G-FIN-RECON | `doc cumplido` (`:45`) | Conciliação de M45 com M35 exige GA de M35 após piloto de banco | `critico-consolidado.md:45` |
| G-FISC | `en progreso` (`:31`) | Movimento de fundo com efeito fiscal depende de habilitação | `critico-consolidado.md:31` |
| G-TENANT | `en progreso` (`:25`); `abierto` na tabela de hitos (`:327`) | Sub-ledger por tenant e RLS | `.github/workflows/ci.yml:63` |
| G-PAY | `en progreso` (`:32`) | Titular da conta de pagamento do conjunto (C-4) | `critico-consolidado.md:32` |
| M36 em PostgreSQL | pendente (slice M35/M36) | `ApprovalRecord` real não existe; fixture apenas | `apps/api/src/modules/domain/dev-fixtures.ts` |

M45 não tem gate próprio no catálogo (`catalogo-modulos.md:81`); D-6 pede decisão sobre criar um.

## 3. Atores, permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ com dupla` exige dois papéis distintos (M53 RN-11).

| Ação | tesorero_consejo | presidente / secretario / consejero | admin_ph | revisor_fiscal / accountant | residente / staff / porteria | Agente (M52/M53) | Estado real |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ler painel de consejo financeiro (só month-close) | ✔ | ✔ | ✔ | ✔ | ✖ | ✖ | real (`finance/handlers.ts:17-19`; `roles.ts:25-30`) |
| Registrar movimento do fundo | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ (propõe retenção; M53 RN-13) | planejado |
| Aprovar movimento de saída | ✖ | ✔ com dupla | ✖ | ✖ | ✖ | ✖ (`HUMAN_ONLY`) | planejado |
| Ver sub-ledger do fundo | ✔ | ✔ | ✖ | ✔ (leitura) | ✖ | ✖ | planejado |
| Conciliar movimento com M35 | ✖ (C-8: quem registra não concilia) | ✖ | ✖ | ✔ (papel distinto) | ✖ | ✖ | planejado |
| Reverter movimento | ✖ | ✔ com dupla (motivo obrigatório) | ✖ | ✖ | ✖ | ✖ | M53 RN-6 |
| Registrar extraordinária aprovada | ✖ | ✖ | ✔ (com acta M10) | ✖ | ✖ | ✖ | planejado |
| Alterar conta de destino de pagamento | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | M53 RN-2/RN-3 |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Tesorero_consejo | fundo especial sob controle | registrar movimento, ver sub-ledger | não aprovar a própria saída nem conciliar (C-8) | sub-ledger do fundo | registro | — | — |
| Presidente/secretario/consejero | saída legítima do fundo | aprovar/reverter com dupla e motivo | dupla assinatura, motivo obrigatório | sub-ledger | aprovação de saída | — | — |
| Admin_ph | extraordinária registrada | registrar extraordinária com acta M10 | não ver sub-ledger nem mover fundo | month-close | registro da extraordinária | — | — |
| Revisor_fiscal/contador | conciliação independente | leitura e conciliação com M35 | papel distinto de quem registra | sub-ledger e M35 | conciliação | honorários fora do app (D20) | apontar diferença |
| Asamblea | fundo de imprevistos ≥1% (Ley 675) e extraordinárias | aprovar fundo e uso | acta registrada | saldo por fundo via consejo | criação/uso do fundo | — | — |
| Residente/copropietario | fundo aplicado no aprovado | transparência via consejo | pagar extraordinária aprovada | resumo do fundo | — | cota extraordinária do condomínio (D20) | PQRS/SAC/asamblea |
| Agente (M52/M53) | propor retenção | propor | `HUMAN_ONLY`: não aprova nem move | dados asignados | propõe | — | — |
| Plataforma (GestiaPH) | destino de pago imutável sem dupla | — | alterar conta de destino ✖ para todos (RN-2/RN-3) | métricas de fundo | — | custo da operação | — |

## 4. Histórias e regras de negócio

- **US-1** Como tesorero do consejo, quero registrar os movimentos de fundos especiais para saber o saldo a qualquer momento.
- **US-2** Como consejo, quero que cotização extraordinária só entre no sub-ledger com acta aprovada em assembleia.
- **US-3** Como revisor fiscal, quero conciliar os movimentos do fundo com o extrato por papel distinto de quem registrou.
- **US-4** Como consejo, quero aprovar saídas do fundo em dupla e ver o motivo de qualquer reversão.
- **US-5** Como tesorero, quero que o saldo seja a soma dos movimentos, sem edição direta.

**Regras**

- **M45-R001 (RN-1)** Movimento de entrada de cotização extraordinária exige acta aprovada (M10 ou M36 `ApprovalRecord` com `module_ref` M10); sem acta, rejeitado (critério de aceitação do stub).
- **M45-R002 (RN-2)** Saldo do fundo = soma assinada dos movimentos; não há campo de saldo editável.
- **M45-R003 (RN-3)** Correção de movimento é por reversão com motivo obrigatório e papel distinto do emissor (M53 RN-6; mapa C-2/C-3).
- **M45-R004 (RN-4)** Registro e conciliação são de papéis distintos (C-8, `mapa-superficies-fraude.md`; M53 RN-11).
- **M45-R005 (RN-5)** Retiro maior que o saldo do fundo é rejeitado; retiro exige dupla aprovação (M53 RN-11).
- **M45-R006 (RN-6)** Movimento em espécie ou cheque ao portador é bloqueado (M53 RN-7; S-18 `fund_movements`).
- **M45-R007 (RN-7)** Pagamento de saída a fornecedor ou pessoa: conta de destino consta no cadastro (M53 RN-2); a conta bancária do conjunto não é da administradora (C-4; D-4).
- **M45-R008 (RN-8)** Tesorero de uma copropiedade não vê o sub-ledger de outra (isolamento por tenant; G-TENANT).
- **M45-R009 (RN-9)** Destino da receita extra de bem comum (D24, 2026-12-13; fecha D-R2): 100% do líquido ao Fondo de inversión y mejoras (`inversion`/FINV), separado do fundo legal de imprevistos; divisão (split) só com ata de assembleia; nunca para imprevistos/operativo por padrão e não reduz a cuota direto (só via presupuesto aprovado). Multas/juros não são receita extra orçada. Rendimentos de fundos de reserva seguem D-R5/Q-1 `[PENDENTE-ASESOR]`.
- **M45-R010 (RN-10)** Agente pode propor retenção de movimento suspeito (M53 RN-13), mas não aprova, reverte nem concilia (M53 RN-12).

## 5. Modelo de dados

Só nomes planejados. Nenhuma tabela de fundos existe no repo.

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Observação |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `funds` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `kind` | enum `imprevistos`, `extraordinario`, `inversion` | não | não | | | Valores do vocabulário único `FUND_KIND` (`packages/contracts/src/funds.ts`, #299). `inversion` = Fondo de inversión y mejoras (FINV), destino padrão da receita extra (D24, 2026-12-13), separado de `imprevistos`; `operativo` é do M8 e fundos de reserva ficam fora (D-1) |
| | `currency` | char(3) | não | não | | | `COP` em CO; variável por país |
| | `status` | enum `abierto`, `cerrado` | não | não | | | |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `fund_movements` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `fund_id` | uuid | não | não | | | FK `funds` |
| | `amount_minor` | bigint | não | não | | | assinado; entrada positiva, saída negativa; unidade menor da moeda (`amount_minor`) |
| | `source_ref` | text | sim | não | | | ID da acta M10 ou da ApprovalRecord M36 (RN-1) |
| | `reverses_id` | uuid | sim | não | | | FK `fund_movements` (RN-3) |
| | `reason` | text | sim | não | | | obrigatório em reversão |
| | `registered_by_role` | text | não | não | | | papel do registrante |
| | `reconciled_by_role` | text | sim | não | | | papel distinto (RN-4) |
| | `posted_at` | timestamptz | não | não | | | `America/Bogota` na exibição |
| | `country_code` | char(2) | não | não | | sim | |

**Índices:** `fund_movements (coproperty_id, fund_id, posted_at)`; `fund_movements (coproperty_id, source_ref)`.
**Unicidade:** `fund_movements (coproperty_id, source_ref)` quando `source_ref` não é nulo (uma acta gera um movimento); `fund_movements (reverses_id)` (reversão única).
**Idempotência:** registro e saída com `Idempotency-Key` (seção 6).
**Restrição:** `amount_minor` nunca editado; correção é reversão (RN-2, RN-3). Convenção monetária única (`amount_minor`, `bigint`, unidade menor; `packages/contracts/src/money.ts`) e vocabulário de fundos único (`FUND_KIND`; `packages/contracts/src/funds.ts`) compartilhados com M8 e M13 (#294, #299).

**Evidência de existência:** nenhuma tabela. Schema real tem apenas `managementCompanies`, `coproperties`, `memberships` (`apps/api/src/db/schema.ts`). `ApprovalRecord` existe em fixture (`apps/api/src/modules/domain/dev-fixtures.ts`, `module_ref` M36|M32|M10).

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/finance/month-close` (real, `apps/api/src/app.ts:606`) | COUNCIL_SHELL_ROLES, FISCAL_OVERSIGHT_ROLES | — | 200 | 403 `forbidden_role` | real; dono da rota é o M35 (RF-121) — M45 só lê (`finance/handlers.ts:25-32`) |
| GET | `/v1/funds` | tesorero, presidente, secretario, consejero, revisor_fiscal, accountant | — | 200 `{items: fund[]}` com saldo | 403 `forbiddenRole` | planejado |
| GET | `/v1/funds/:id/movements` | mesmos | `from`, `to` | 200 `{items: fund_movement[]}` | 403; 404 | planejado |
| POST | `/v1/funds/:id/movements` | tesorero | `amount_minor`, `kind`, `source_ref?` | 201 `fund_movement` | 403 `forbidden_role`; 409 `source_required` (RN-1); 422 `insufficient_balance` (RN-5); 409 `human_only_action` | `Idempotency-Key` obrigatório (financeiro) |
| POST | `/v1/funds/movements/:id/reverse` | presidente ou secretario, em dupla | `reason` | 201 `fund_movement` (reversão) | 422 `reason_required`; 409 `dual_approval_required` (RN-3) | `Idempotency-Key` obrigatório |
| POST | `/v1/funds/movements/:id/reconcile` | revisor_fiscal, accountant | `reconciliation_ref` | 200 | 409 `same_role_as_registrant` (RN-4) | `Idempotency-Key` obrigatório |

Erros do M53 (`403 human_only_action`, `409 dual_approval_required`, `409 kill_switch_active`) seguem `apps/api` como em `M53-anti-fraude.md` §6.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `fund.movement.posted.v1` | M45 | M34, M35 | `event_id`, `movement_id`, `fund_id`, `coproperty_id`, `amount_minor`, `posted_at` | outbox |
| `fund.movement.reversed.v1` | M45 | M34 | `event_id`, `movement_id`, `reverses_id`, `coproperty_id` | outbox |
| `fund.movement.reconciled.v1` | M35 | M45, M34 | `event_id`, `movement_id`, `coproperty_id`, `reconciled_by_role` | outbox |

Payload sem nome de pessoa nem conta bancária.

## 8. Requisitos não funcionais

- **Retenção:** movimentos e actas vinculadas pelo prazo de guarda contábil; `[PENDENTE-ASESOR]` (Q-2).
- **Auditoria:** cada movimento, reversão e conciliação em M34 `audit_log` append-only (M53 RN-16/RN-17).
- **Fuso e locale:** `America/Bogota`; es-CO para textos ao usuário.
- **Moeda e formatos fiscais:** `COP` com duas casas decimais em CO; formato de identificação fiscal e de documento de movimento por país.
- **Agregação:** nenhum saldo de fundo entra em agregado de conhecimento compartilhado; só contagem e faixa, sem valor de célula (R-A1…R-A6, mapa §5A.2: M45 é estritamente por tenant).

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico Colômbia:** Ley 675 (fundos e cotizações extraordinárias), decisão de assembleia (M10), COP, `America/Bogota`, PUC da caixa menor (`1105xx`, validar com contador CO, em `modulo-tesoreria-caja-menor-fondos.md`).
- **Reaproveitável:** sub-ledger por tenant, dupla aprovação, reversão com motivo, conciliação por papel distinto.
- **Variável por país:** moeda, plano de contas, regime de fundos de condomínio, documento de movimento. Nenhum valor universal.
- **Dados de residentes de outros países:** `[PENDENTE-ASESOR]` por país.
- **Brasil:** fora do sistema (D-O1).
- **País via pacote:** [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

| Item | Evidência | Estado |
| --- | --- | --- |
| Role `tesorero_consejo` | `apps/api/src/auth/roles.ts:13` | real |
| `COUNCIL_SHELL_ROLES` (inclui tesorero) | `apps/api/src/auth/roles.ts:25-30` | real |
| Acesso a month-close | `apps/api/src/modules/finance/handlers.ts` | real |
| Página de finanças do consejo | `apps/web/src/features/consejo/pages/ConsejoFinanzasPage.tsx` (só month-close) | real (sem fundos) |
| `ApprovalRecord` | `apps/api/src/modules/domain/dev-fixtures.ts` | `fixture` |
| Tabelas de fundos | `apps/api/src/db/schema.ts` | inexistente |
| Endpoints de fundos | — | inexistente |

## 10. Testes

- **T-1** (US-2, RN-1): registrar cotização extraordinária sem acta retorna 409 `source_required`; defeito: entrada sem autorização de assembleia.
- **T-2** (US-5, RN-2): saldo é igual à soma dos movimentos após uma entrada, uma saída e uma reversão; defeito: saldo divergente.
- **T-3** (US-4, RN-3): reverter movimento sem motivo retorna 422; reversão feita pelo mesmo papel que registrou retorna 409 `dual_approval_required`; defeito: correção sem rastro.
- **T-4** (RN-5): retiro maior que o saldo retorna 422 `insufficient_balance`; defeito: fundo negativo.
- **T-5** (US-3, RN-4): conciliação pelo mesmo papel que registrou retorna 409; defeito: quem registra concilia.
- **T-6** (RN-8): tesorero da copropiedade A recebe 404 para movimento da copropiedade B; defeito: vazamento entre tenants.
- **T-7** (RN-6): movimento em espécie retorna 409 `human_only_action` ou bloqueio M53; defeito: dinheiro sem rastro.
- **T-8** (RN-10): agente tentando reverter ou conciliar retorna 403 `human_only_action`; defeito: agente concilia o próprio registro.

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
| --- | --- | --- |
| CEO | Fundos especiais entram só depois de D-R1 e D-1 | Condição: decisão sobre fundos de reserva (D-R5) |
| CTO | Sub-ledger em módulo próprio, não extensão de M8 | Condição: M36 em PostgreSQL antes de `ApprovalRecord` real; G-TENANT |
| SD | Saldo calculado, nunca armazenado; reversão, não edição | Condição: T-2 e T-3 como regressão |
| SA | Movimentos com `source_ref` único e evento outbox | Condição: seção 7; conciliação em M35 |
| DP | Movimentos não carregam nome de pessoa | Condição: Q-2 retenção |
| CPO | Tesorero precisa ver saldo sem planilha | Condição: visão por fundo sem dado de residente |
| CFO | Conciliação e registro por papéis distintos (C-8) | Condição: D-5 e G-FIN-RECON; PUC validada por contador CO |
| COO | Assembleia precisa de ata antes de entrada | Condição: RN-1 e M10 |
| CMO | `[INFERÊNCIA]` sem impacto comercial | Motivo: módulo de tesouraria interna |
| CHRO | Sem impacto: papéis de equipe são de M52 | Motivo: M52 define cargos |
| CCO | Sem impacto na cobrança de cotas ordinárias | Motivo: cobrança é M8/M9 |
| CCS | Tesorero precisa de explicação do saldo | Condição: histórico por movimento |
| CSO | Movimento em espécie e reversão sem rastro são risco | Condição: RN-6 e RN-3 |
| Legal | Destino de fundos e rendimentos sem parecer (destino da receita extra decidido D24, 2026-12-13) | Condição: Q-1, D-R5 `[PENDENTE-ASESOR]` |
| Crítico | Módulo sem gate próprio e com lacuna de receitas (R8) | C-1: fundos de reserva e rendimentos sem módulo (lacuna R8 da análise de receitas); C-2: titular da conta do conjunto (mapa C-4); C-3: tesorero registra e concilia (mapa C-8) |

**Decisões**

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Escopo: imprevistos e extraordinárias; fundos de reserva fora do módulo | `analise-receitas-condominio.md` (R8); D-R5 | pendente CEO + CFO |
| D-2 | M45 em módulo próprio; extensão de M8 rejeitada (mistura cotas de residentes com fundos do consejo) | `modulo-tesoreria-consejo-fondos-m45.md` | pendente CEO + CTO |
| D-3 | Dupla aprovação de saída e reversão: quais papéis do consejo | M53 RN-6, RN-11 | pendente CEO + asesor |
| D-4 | Titular da conta bancária do fundo é a copropiedade (NIT); não a administradora | M53 §3.2 (C-4, M9 + M31) | pendente CEO + CFO (depende de G-PAY) |
| D-5 | Conciliação por papel distinto de quem registra | `mapa-superficies-fraude.md` C-8 | pendente CFO |
| D-6 | Criar gate próprio para M45 no catálogo ou tratar como parte de G-FIN-RECON | `catalogo-modulos.md:81` (gate "—") | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): M45 tratado como parte de G-FIN-RECON, sem gate próprio: evita gate duplicado |
| D-R1 | Escopo de receitas e fundos (análise de receitas) | `analise-receitas-condominio.md` | pendente CEO + CTO |
| D-R2 | Destino de receita de bem comum e multas | `analise-receitas-condominio.md` | `decidida` (D24, Julio, 2026-12-13): receita extra 100% líquida ao Fondo de inversión y mejoras (FINV), separado de imprevistos; split só com ata de assembleia; não reduz cuota direto; multas/juros fora do orçamento de receita extra (RN-9) |
| D-R5 | Destino de rendimentos de fundos de reserva | `analise-receitas-condominio.md` | pendente asesor + CFO |
| D-7 | Brasil fora do sistema (D-O1); demais países por pacote de país (ADR-017) | Jurisdição desta spec; D-O1 | `aceita` |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é o destino legal de fundos extraordinários e de imprevistos sob Ley 675, e os rendimentos entram nesse fundo ou no ordinário? | asesor | antes de M45-2 |
| Q-2 | Qual é o prazo de retenção de movimentos e actas de fundos? | asesor | antes de M45-2 |
| Q-3 | Existe limite de valor para pagamento em espécie na Colômbia que bloqueie saída, e qual? | asesor | antes de M45-3 |
| Q-4 | A conta do fundo é titular do NIT da copropiedade? | CFO + CEO | antes de M45-2 |
| Q-5 | Qual é o documento de produto completo de M45 (hoje stub `draft`)? | CPO | antes de M45-1; registrado em [decisoes-cpo](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md) (O-10) |

## 13. Riscos e dependências

1. **Lacuna de receitas (R8)**: fundos de reserva e rendimentos sem módulo. Mitigação: D-1 e D-R5 antes de M45-2.
2. **Dupla aprovação sem `ApprovalRecord` real**: aprovação só em fixture. Mitigação: M36 em PostgreSQL (M45-3).
3. **Tesorero registra e concilia (C-8)**: fraude sem detecção. Mitigação: D-5 e M45-5.
4. **Titular de conta indefinido (C-4)**: pagamento com conta da administradora. Mitigação: D-4 e G-PAY.
5. **Sem gate próprio**: M45 entra em GA sem controle. Mitigação: D-6.

## 14. Fora de escopo do sistema

- Fundos de reserva e rendimentos de investimento (D-1, D-R5).
- Brasil (D-O1).

## 15. Backlog

| ID | Épica | Tarefa | Dependência de gate |
| --- | --- | --- | --- |
| M45-1 | E4 ext. | Completar documento de produto e decidir D-1, D-2, D-6 | D-R1, Q-5 |
| M45-2 | E4 ext. | Tabelas `funds` e `fund_movements` com RLS, saldo calculado e reversão | G-TENANT, D-4, Q-1, Q-4 |
| M45-3 | E4 ext. | Entrada por acta M10 e aprovação por `ApprovalRecord` em PostgreSQL | M36 em PostgreSQL, D-3 |
| M45-4 | E4 ext. | Vista do sub-ledger para tesorero e consejo | M45-2 |
| M45-5 | E4 ext. | Conciliação por papel distinto (M35) | G-FIN-RECON, D-5 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-2/RN-1 (T-1):** cotização extraordinária sem acta aprovada (M10 ou `ApprovalRecord` M36 com `module_ref` M10) é rejeitada com 409 `source_required`; com acta, entra uma única vez no sub-ledger do fundo indicado.
- [ ] **US-1/US-5, RN-2/RN-5 (T-2/T-4):** o saldo exibido é sempre a soma assinada dos movimentos (sem campo editável); entrada, saída aprovada e reversão reconciliam ao centavo e retiro acima do saldo retorna 422 `insufficient_balance`.
- [ ] **US-4/RN-3 (T-3):** correção só por reversão com motivo obrigatório e dupla aprovação de papel distinto do emissor; reversão sem motivo (422) ou pelo mesmo papel (409 `dual_approval_required`) não altera o movimento original.
- [ ] **US-3/RN-4/RN-10 (T-5/T-8):** quem registra não concilia — `tesorero_consejo` registra, `revisor_fiscal`/`accountant` concilia com M35, `presidente_consejo`/`secretario_consejo`/`consejero` aprovam saída em dupla; agente só propõe retenção e recebe 403 `human_only_action` ao aprovar, reverter ou conciliar.
- [ ] **RN-6/RN-7 (T-7):** movimento em espécie ou cheque ao portador é bloqueado; saída só para conta de destino cadastrada, da copropiedade (não da administradora), e nenhum papel altera o destino sem o fluxo antifraude de M53.
- [ ] **Cross-role:** `admin_ph` registra a extraordinária com acta mas não vê o sub-ledger nem move o fundo; `residente`/`copropietario`, `staff` e `porteria` veem no máximo o resumo publicado do fundo e recebem 403 no sub-ledger e nos movimentos.
- [ ] **RLS regra C (RN-8/T-6):** toda tabela nova nasce com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`), isolada pelo GUC do tenant; `tesorero_consejo` da copropiedade A recebe 404 para fundo/movimento da copropiedade B, inclusive via API e job.
- [ ] **Seed demo es-CO:** conjunto fictício colombiano com fundo `Fondo de imprevistos` e `Cuota extraordinaria`, acta de assembleia, usuários distintos `tesorero_consejo`, `presidente_consejo` e `revisor_fiscal`, e movimentos de entrada, saída aprovada e reversão com textos em es-CO e valores em COP, sem dado real.
- [ ] **Verificação D20:** a cota extraordinária é cargo do condomínio e pode ser cobrada no app (M8/M9); honorários de `revisor_fiscal`/`accountant` ficam fora do app, sem retenção sobre pagamento de terceiro nem desvio do fundo para conta de terceiro.

> **Nota D21/D6:** contestação do residente sobre o fundo entra pelo SAC, canal único residente↔condomínio e condomínio↔administradora (D21) — todo contato de saída do condomínio gera registro no SAC e voz é transcrita com áudio vinculado. Se houver aviso por WhatsApp (ex.: extraordinária aprovada), é só via Baileys pela abstração de canal do M74, com número da administradora, opt-in e fallback (D6), nunca pela API oficial e sem expor saldo detalhado do fundo.
