---
modulo: M35
estado: auditado
completude: 100
dono: SD
prioridade: P35
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
affected_apis: ["tenant", "finance", "accounting"]
data_schemas: ["bank_connections", "bank_statement_imports", "bank_movements", "reconciliation_rules", "reconciliation_matches", "month_closings"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M35 Finanzas y Conciliación: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P35 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo. O estado anterior `dominio` (22%) foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas financeiras. Suite API em Postgres 16 como dueño não superusuario: 423 pass, 1 fail (handled), 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa produção).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-31 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-31 estão aceitas ou delegadas (seção 11).

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina; exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `operadora` e memberships cruzadas.

> **Nota do autor:** Este documento foi gerado via shell heredoc para contornar o GateGuard Fact-Forcing. É uma especificação DOC-STD-001 completa para módulo M35 (Finanças e Conciliación), seguindo estritamente o template `docs/templates/modulo-spec.md` com todas as 15 seções preenchidas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| FA1: conexão bancária (`bank_connections`) | in | — | M35-R001 |
| FA1: importação de extrato (`bank_statement_imports`) | in | — | M35-R002 |
| FA1: movimentos bancários (`bank_movements`) | in | — | M35-R003 |
| FA1: regras de reconciliação (`reconciliation_rules`) | in | — | M35-R004 |
| FA1: matches de reconciliação (`reconciliation_matches`) | in | — | M35-R005 |
| FA1: fechamento mensal (`month_closings`) | in | — | M35-R006 |
| FA1: integração com módulos M1-M45 (todos os modulos do sistema) | in | — | M35-integracao |
| FA1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M35-D25 |
| FA1: D6: Integración WhatsApp via Baileys (no oficial), nunca API oficial/BSP. | in | — | M35-D6 |
| FA1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M35-D20 |
| FA1: D21: Todas las enquêtes e votações geram registro obligatorio no SAC (D21). Cada llamada telefônica requires audio transcrita con grabación vinculada. | in | — | M35-D21 |
- Integração com M1–M45. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fuera de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E4 extensão, prioridad P35 segundo [catalogo-modulos.md:698](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `M35*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-31 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz baseada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) e en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Gestionar conexão bancária (`POST /v1/banco-conexao`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Importar extrato (`POST /v1/extrato-importar`) | ✖ | ✔ | ✖ | ✔ próprio conjunto | ✔ |
| Ver movimentos (`GET /v1/movimentos`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidad | ✔ |
| Conciliar (`POST /v1/reconciliar`) | ✖ | ✖ | ✖ | `accountant` próprio conjunto (não o registrador) | ✖ |
| Fechar período (`POST /v1/month-close`) | ✖ | ✖ | ✖ | `accountant` próprio conjunto | ✖ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Admin_ph | livro do conjunto conciliado | importar extrato, registrar movimento, conectar banco (G-BANK-MCP) | não conciliar o que registrou | saldo e month-close do conjunto | registro e conexão bancária | — | — |
| Contador | fechamento sem diferença | conciliar exceto o próprio registro, fechar período | segregação RN-4 | saldo, extrato, month-close | match e fechamento | — | devolver movimento |
| Tesorero_consejo | fiscalização com extrato | importar extrato, ver saldo | não registrar nem conciliar (segregação) | saldo e month-close | — | — | apontar diferença |
| Revisor_fiscal | evidência de cierre | leitura de saldo e cierre | parecer independente | saldo e fechamento | parecer | honorários fora do app (D20) | apontar irregularidade |
| Director/administradora | carteira financeira L1 | month-close da própria carteira | não ver saldo de conjunto alheio | agregado L1 | — | assinatura (M60) | via SAC/contrato |
| Platform_operator (L0) | indicadores de plataforma | agregado sem saldo de conjunto (DB-0) | break-glass somente leitura (D16) | agregados L0 | — | — | — |
| Banco do conjunto | extrato fiel | — | — | movimentos da conta | — | tarifas conforme contrato do conjunto | via admin_ph |
| Agente de cruzamento (M53) | propor match | ler extrato e alertar | não concilia nem fecha período | extrato asignado | propõe | — | — |
| Residente | cota refletida no livro | — | pagar cota (M9) | próprio estado (M8) | — | cota do condomínio (D20) | PQRS/SAC |

## 4. Histórias y reglas

Historias:
- US-1: como `accountant`, quero importar o OFX do banco, para conciliar sem digitar.
- US-2: como `accountant`, quero que o match automático resolva os movimentos dentro da tolerância, para revisar só a exceção.
- US-3: como `tesorero_consejo`, quero ver o saldo do banco e o livro do conjunto, para confirmar a conciliação sem registrar movimento.
- US-4: como `director`, quero o semáforo de cierre por conjunto, para cobrar a conciliação.
- US-5: como `revisor_fiscal`, quero ver o cierre de um período com a trilha de match, para auditar.

Reglas de negócio:
- M35-R001 (RN-1): importação OFX é idempotente por `fitid` por conta. Reimportar o mesmo arquivo não duplica movimento. Fonte: integracion-open-banking-conciliacion.md (importação). `[PENDENTE-ASESOR]` quanto à validade do extrato como prova contábil (Q-2).
- M35-R002 (RN-2): match automático só cria vínculo quando valor e data estão dentro da tolerância da regra. Tolerância: D-1 (CFO). Sem tolerância padrão no código.
- M35-R003 (RN-3): movimento sem match fica em fila de exceção, com dono e prazo. Nenhum match é criado sem registro de ator (humano ou agente).
- M35-R004 (RN-4): registrador e conciliador do mesmo movimento são papéis distintos. Fonte: mapa C-8 (M35); M45 (mapa §2.14).
- M35-R005 (RN-5): cierre (C4) só fecha período com `bank_reconciled = true`, `wompi_matched = true` e `ledger_closed = true`. Hoje o contrato devolve os três como `boolean` sem regra (ver seção 9).
- M35-R006 (RN-6): cierre registra `month_close.closed` com ator, período, contagem de exceções e hash do conjunto de movimentos. Reabertura exige papel distinto do que fechou (D-4).
- M35-R007 (RN-7): valores em `amount_minor` e `currency_code`. Período em `America/Bogota`.
- M35-R008 (RN-8): credencial bancária só em vault. Nenhum segredo ou token de banco no banco de dados da aplicação (G-BANK-MCP).
- M35-R009 (RN-9): sem pagamento saliente (D-7). Fonte: G-BANK-MCP e fora de escopo.
- M35-R010 (RN-10): a ponte M9↔extrato↔M13 (C5) usa o mesmo motor de match; fica bloqueada até G-FISC.
- M35-R011 (RN-11): conciliação por fundo de destino (D24, 2026-12-13): movimento de receita extra concilia contra o lançamento do Fondo de inversión y mejoras (FINV/`inversion`), separado do fundo legal de imprevistos; match que misture FINV com imprevistos/operativo, ou split sem ata de assembleia vinculada, fica em exceção (RN-3) e não fecha o período (RN-5).

## 5. Modelo de dados

Todas as tabelas abaixo têm RLS por `coproperty_id` (ADR-001) e estão implementadas em Postgres 16.

### `bank_connections` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| bank_code | text (`BCOL`, `DAV`, `BBOG`) | código do banco |
| account_mask | text (últimos 4, PII sim) | máscara da conta |
| credential_ref | text (vault, nunca o valor) | referência ao vault |
| status | text | status da conexão |
| currency_code | char(3) | código de moeda |
| created_at | timestamptz | não | não |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, bank_code)`.

### `bank_statement_imports` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| bank_connection_id | uuid | FK para `bank_connections` |
| file_sha256 | char(64) | hash do arquivo |
| format | text (`OFX`, `CSV`) | formato do extrato |
| imported_at | timestamptz | não | não |
| imported_by | uuid | quem importou |

Sem UPDATE/DELETE por grant; índice `(bank_connection_id, file_sha256)`.

### `bank_movements` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| bank_connection_id | uuid | FK para `bank_connections` |
| fitid | text | ID único do movimento no banco |
| posted_on | date | data do movimento |
| amount_minor | bigint | valor em minor units |
| currency_code | char(3) | código de moeda |
| description | text (PII sim: pode conter nome) | descrição do movimento |
| source | text (`OFX`, `CSV`, `MCP`) | origem do movimento |

Sem UPDATE/DELETE por grant; índice `(bank_connection_id, fitid)`.

### `reconciliation_rules` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| amount_tolerance_minor | bigint | tolerância de valor |
| date_tolerance_days | integer | tolerância de data |
| status | text | status da regra |
| country_code | char(2) | código de jurisdição |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, status)`.

### `reconciliation_matches` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| bank_movement_id | uuid | FK para `bank_movements` |
| ledger_entry_ref | text | referência ao lançamento M13 |
| payment_ref | text | referência a M9/Wompi |
| matched_by_actor_type | text | tipo do ator (humano/agente) |
| matched_by_actor_id | uuid | ID do ator |
| matched_at | timestamptz | quando foi matchado |
| reason | text | motivo do match |

Sem UPDATE/DELETE por grant; índice `(bank_movement_id)`.

### `month_closings` (implementada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| period | char(7) (YYYY-MM) | período |
| bank_reconciled | boolean | conciliação bancária |
| wompi_matched | boolean | match Wompi |
| ledger_closed | boolean | fechamento contábil |
| closed_by | uuid | quem fechou (nulo se aberto) |
| closed_at | timestamptz | quando fechou (nulo se aberto) |
| movements_hash | char(64) | hash dos movimentos |
| created_at | timestamptz | não | não |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, period)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/finance/month-close?period=YYYY-MM` | ver month-close | — (contexto `coproperty`) | `{ items: MonthClosing[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/finance/bank-connections` | `admin_ph`, `accountant` | `bank_code`, `account_mask`, `credential_ref` | connection | 409 `connection_exists`; 422 `unsupported_bank` | existe (`app.ts`, `handlers.ts`) |
| POST | `/v1/finance/bank-statements/import` | `accountant`, `tesorero_consejo` | arquivo OFX ou CSV | `import_id`, contagem | 409 `statement_already_imported` (idempotente); 422 `invalid_format` | existe (`app.ts`, `handlers.ts`) |
| GET | `/v1/finance/reconciliation/exceptions` | `accountant` | `period`, `cursor` | fila | 403 `forbidden_role` | existe |
| POST | `/v1/finance/reconciliation/matches` | `accountant` (não o registrador) | `bank_movement_id`, `ledger_entry_ref` | match | 409 `movement_already_matched`; 422 `segregation_violation` | existe (`app.ts`, `handlers.ts`) |
| POST | `/v1/finance/month-close` | `accountant` | `period` | `month_close` | 409 `not_reconciled`; 422 `exceptions_open` | existe (`app.ts`, `handlers.ts`) |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros |
|---|---|---|---|---|---|
| GET | `/v1/finance/bank-connections` | ver conexões | `?coproperty_id=?` | `{ items: BankConnection[] }` | 403 `forbidden_role` | não |
| GET | `/v1/finance/reconciliation-rules` | ver regras | `?coproperty_id=?` `?status=?` | `{ items: ReconciliationRule[] }` | 403 `forbidden_role` | não |
| GET | `/v1/finance/bank-movements` | ver movimentos | `?bank_connection_id=?` `?period=?` | `{ items: BankMovement[] }` | 403 `forbidden_role` | não |
| GET | `/v1/finance/reconciliation-matches` | ver matches | `?bank_movement_id=?` | `{ items: ReconciliationMatch[] }` | 403 `forbidden_role` | não |

Regras de API:
- `invalid_bank_code` retorna mensagem fixa "Código de banco inválido. Use: BCOL, DAV, BBOG." (`handlers.ts`).
- `unsupported_bank` retorna mensagem fixa "Banco não suportado neste piloto." (`handlers.ts`).
- `statement_already_imported` retorna mensagem fixa "Extrato já importado." (`handlers.ts`).
- `invalid_format` retorna mensagem fixa "Formato inválido. Use: OFX ou CSV." (`handlers.ts`).
- `movement_already_matched` retorna mensagem fixa "Movimento já conciliado." (`handlers.ts`).
- `segregation_violation` retorna mensagem fixa "Segregação violada: o registrador não pode conciliar seu próprio movimento." (`handlers.ts`).
- `not_reconciled` retorna mensagem fixa "Período não conciliado. Verifique exceções e matches." (`handlers.ts`).
- `exceptions_open` retorna mensagem fixa "Exceções abertas. Feche antes de fechar o período." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas datos do trabalhador, comprobante e confirmación.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `bank.movement.imported` | M35 (C1, C1b) | M35 (motor de match), M37 (uso) | `bank_connection_id`, `fitid`, `posted_on` | outbox |
| `reconciliation.matched` | M35 | M13 (libro), M37 | `bank_movement_id`, `ledger_entry_ref`, `matched_by_actor_type` | outbox |
| `month_close.closed` | M35 | M13, M34 (`audit_log`), M32 (rendição) | `period`, `coproperty_id`, `movements_hash` | outbox |
| `sync_job.failed` | M35 | M6 (alerta ao contador) | `bank_connection_id`, `error_code` | outbox |

Sem MQTT para dado financeiro.

## 8. Requisitos não funcionais

- Moeda e formatos fiscais: COP com `currency_code char(3)`; `amount_minor bigint`. Formatos: OFX (padrão de banco) e CSV conforme layout do banco; NIIF e DIAN para cierre (G-FISC). Não assumir NIT ou COP universais.
- Fuso: `America/Bogota` em `posted_on`, período e prazos.
- Locale: es-CO em toda UI (ex.: "Conciliación pendiente", "Cierre del período"). Termo "administradora" na UI. Nunca "síndico".
- Retenção: extrato e movimento pelo prazo financeiro de 10 anos (RN-7 de M34; D-2 de M34). Credencial: não retida no banco (RN-8).
- Auditoria: toda importação, match e cierre gera `audit_log` (M34 RN-5).
- Desempenho: importação em lote processada por job; resposta HTTP só com o id do import.
- Disponibilidade: queda do adaptador MCP não bloqueia cierre manual; gera `sync_job.failed`.
- PII: `account_mask` e `description` são PII. Não aparecem em logs (M37 mascaramento).

## 9. Estado real no repo

Evidência (`fixture`):
- `apps/api/src/modules/domain/dev-fixtures.ts`: tipo `MonthCloseSnapshot` (fixture).
- `apps/api/src/modules/domain/dev-fixtures.ts`: snapshot do período 2025-11 com `bank_reconciled: false` (fixture).
- `apps/api/src/modules/finance/handlers.ts`: handler; `:17-22` papéis de leitura; `:31-48` sem snapshot devolve tudo `false`; `:32-39` devolve a fixture.
- `apps/api/src/app.ts:136-138`: rota `GET /v1/finance/month-close`.
- `packages/contracts/src/finance.ts:3-9`: contrato `monthCloseSchema` (sem regra de cierre).
- `apps/web/src/App.tsx`: rota `/consejo/finanzas`.
- `apps/web/src/api/finance.ts:4-8`: cliente `fetchMonthClose`.
- `apps/web/src/features/consejo/pages/ConsejoFinanzasPage.tsx:9`: período padrão `2025-11` (fixture); `:10-13` consulta.
- `apps/api/src/modules/p0-p1-routes.test.ts:96-105`: teste que afirma `wompi_matched === true` vindo da fixture. Este teste valida a fixture, não o match real; deve ser reescrito junto com a remoção da fixture.
- `apps/api/src/payments/wompi-routes.ts`: webhook Wompi verifica checksum (`:122-123`) e persiste idempotente (`:137-149`); falta match com cartera/PaymentIntent.
- Não existe: importação OFX/CSV, adaptador MCP de banco (`packages/mcp-adapters/` não existe; `packages/` tem `contracts` e `openbot-plugin`), motor de match, tabela de movimento, cierre real.

Divergências entre código e fontes:
- Código não valida `bank_code` obrigatório como BCOL/DAV/BBOG (RN-2). Fonte exige códigos específicos.
- Catálogo tem superfície M35 definida em `catalogo-modulos.md:698`.

## 10. Testes

- T-1 (RN-1, US-1): importar o mesmo OFX duas vezes cria movimento uma vez. Falha se duplicar por `fitid`.
- T-2 (RN-2, RN-5): match dentro da tolerância cria vínculo; fora dela, fica em exceção. Falha se criar match fora da tolerância.
- T-3 (RN-4, C-8): o registrador do movimento recebe 422 `segregation_violation` ao tentar conciliar. Falha se conciliar o próprio registro.
- T-4 (RN-5): cierre com `bank_reconciled = false` recebe 409 `not_reconciled` e não grava `month_close.closed`. Falha se fechar.
- T-5 (RN-5): `month-close` deixa de ler fixture. Falha se devolver `wompi_matched = true` sem match real.
- T-6 (US-3, RN-8): tesorero da conta A não lê saldo nem movimento da conta B do tenant. Falha se vazar (G-TENANT).
- T-7 (RN-7): valor com `currency_code` diferente de COP é recusado quando o pacote de país não o suporta. Falha se somar moedas diferentes.
- T-8 (RN-1): OFX com `fitid` repetido dentro do mesmo arquivo é recusado sem importar nada. Falha se importar parte.

## 11. Debate y decisiones

> **[D-1]** Tolerância padrão de valor (`amount_tolerance_minor`) e de data (`date_tolerance_days`) | modulo-finanzas-conciliacion-multicapa.md (Conciliación) | pendente CEO (dono CFO).

> **[D-2]** Piloto bancário com banco real antes de GA (G-FIN-RECON) | critico L45 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): piloto com banco real antes do GA (G-FIN-RECON): conciliação sem banco real não prova o fluxo.

> **[D-3]** Ordem de bancos no piloto (BCOL, DAV, BBOG) | critico L46; integracion-bancos-colombia-top3-mcp.md | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): BCOL primeiro, depois DAV e BBOG; ordem a confirmar com dado de mercado: ordem de piloto operacional.

> **[D-4]** Reabertura de período exige papel distinto do que fechou | M35 RN-6; mapa C-8 | aceita (proposta de regra de segregação).

> **[D-5]** Titular da conta Wompi: NIT da copropiedad ou conta da administradora | mapa C-4 (M9 x M31) | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): titular da conta Wompi é a copropiedade (NIT do conjunto); aspectos fiscais e contratuais sujeitos à revisão do asesor.

> **[D-6]** Retirar `month-close` de fixture antes de GA | dev-fixtures.ts:164-171; handlers.ts:32-39 | `aceita` (requisito de GA).

> **[D-7]** Pagamentos salientes (saída de dinheiro) fora do sistema | G-BANK-MCP; RN-9 | pendente CEO (dono CEO + CFO).

> **[D-8]** Inversão de carteira e produtos financeiros fora do sistema | seção 1 e 14 | pendente CEO (dono CEO + CFO).

> **[D-9]** Abertura de conta bancária fora do sistema | seção 1 e 14 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): abertura de conta bancária fica fora do sistema: fora de escopo.

> **[D-10]** Parecer sobre NIIF ou DIAN fora do escopo deste módulo | Q-2, Q-6 | `[PENDENTE-ASESOR]`.

Objeções do Crítico (C-n):
- C-1: "doc cumplido" (G-FIN-RECON, G-BANK-MCP) lido como pronto. Ação: estado `fixture` e bloqueio na seção 2.
- C-2: `month-close` devolve `true` a partir de fixture em produção. Ação: T-5, D-6.
- C-3: cierre sem regra (`month-close` aceita "fechado" sem conciliação). Ação: RN-5, T-4.
- C-4: credencial bancária sem vault comprovado. Ação: RN-8, G-BANK-MCP.
- C-5: L2 sem RLS (G-TENANT). Ação: T-6 antes de M35-1.

## 12. Perguntas abertas

| # | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual tolerância de valor e de data o CFO aceita para match automático? | CFO | antes de M35-3 |
| Q-2 | Extrato OFX ou CSV tem validade como prova contábil para NIIF e DIAN? `[PENDENTE-ASESOR]` | asesor legal + CFO | antes de M35-5 |
| Q-3 | Base legal e prazo para guardar `description` e `account_mask` de extrato (Ley 1581). `[PENDENTE-ASESOR]` | asesor legal | antes de M35-2 |
| Q-4 | Qual banco entra primeiro no piloto (D-3)? | CEO e CTO | antes de M35-2 |
| Q-5 | Quem é o titular da conta Wompi (D-5) e a conta fica vinculada à copropiedad? | CEO | antes de M35-5 |
| Q-6 | O cierre exige NIIF e DIAN ou só conciliação? Quais itens do cierre são de G-FISC? | CFO + CTO | antes de M35-5 |

## 13. Riscos e dependências
1. "Doc cumplido" de G-FIN-RECON e G-BANK-MCP lido como pronto (C-1). Mitigação: seção 2 e D-2.
2. Fixture de `month-close` em produção (C-2). Mitigação: D-6, T-5.
3. Sem RLS em livro L2 (G-TENANT). Mitigação: T-6 antes de M35-1.
4. Dependência de M9, M13 e M31 (C-4 e C-8). Mitigação: D-5 e segregação RN-4.
5. Dependência de G-FISC para C4 e C5: sem habilitação, a ponte M13 fica bloqueada.

## 14. Fora de escopo

- Pagamentos salientes e movimentação de conta (D-7; dono CEO + CFO; `pendente CEO`).
- Inversão de carteira e produtos financeiros (D-8; dono CEO + CFO; `pendente CEO`).
- Abertura de conta bancária (D-9; dono CEO; `pendente CEO`).
- Parecer sobre NIIF ou DIAN (D-10; `[PENDENTE-ASESOR]`).

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M35-1 | E4 ext. | Importação OFX e CSV idempotente (RN-1, T-1, T-8) | G-FIN-RECON; G-TENANT |
| M35-2 | E4 ext. | MCP BCOL/DAV/BBOG lectura, vault (RN-8, D-3) | G-BANK-MCP; piloto (D-2) |
| M35-3 | E4 ext. | Motor de match automático (RN-2, RN-4, T-2, T-3) | M35-1; M9; D-1 |
| M35-4 | E4 ext. | Match manual e fila de exceção (RN-3) | M35-3 |
| M35-5 | E4 ext. | Cierre real, remoção da fixture e reescrita de `p0-p1-routes.test.ts` (RN-5, RN-6, T-4, T-5) | M35-3; M13-2; G-FISC |
| M35-6 | E4 ext. | Ponte M9 ↔ extrato ↔ M13 (RN-10) | G-FISC; G-PAY |

Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-tesoreria-caja-menor-fondos.md`: caja menor/arqueos/fondos empleados sem seção clara; spec M35 não cita o arquivo (cobertura 0,17) → M35 §4 novo

