---
modulo: M35
estado: dominio
completude: 22
dono: SEG
prioridade: P1
---

# M35 — Finanzas y conciliación multicapa

> **Estado auditado (2026-12-12):** `dominio` · 22% · P1 · dono SEG — [índice único de módulos](../../modulos/README.md). Motor puro testado + rota 501; sem tabela, importação ou match real. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

- **Estado de evidência:** `fixture` (`GET /v1/finance/month-close` devolve snapshot fixo ou tudo `false`; sem importação, sem match, sem cierre real).
- **Estado de preparação:** `bloqueado` (G-FISC `abierto`; G-PAY `abierto`; D-1, D-2, D-5 e D-7 a D-10 pendentes).
- **Épica:** E4 ext. (catálogo L72). Shells: DB-0 `/platform/finanzas`, DB-A `/director/finanzas`, DB-B `/admin/finanzas`, DB-C `/contador`.
- **Fontes:** [modulo-finanzas-conciliacion-multicapa.md](../../product/modulo-finanzas-conciliacion-multicapa.md); [integracion-open-banking-conciliacion.md](../../engineering/integracion-open-banking-conciliacion.md); [integracion-bancos-colombia-top3-mcp.md](../../engineering/integracion-bancos-colombia-top3-mcp.md); [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md).
- **Controles de fraude:** M35 é o ponto de conciliação de M53 e de C-8 (`mapa-superficies-fraude.md`): quem registra movimento não concilia o que registra. Pagamentos Wompi x conta bancária: C-4 (M9 x M31). Detalhes em [M53](M53-anti-fraude.md) e no [mapa de fraude](../../archive/2026-12/programa/mapa-superficies-fraude.md).

## 1. Escopo

Entra:
- L0 `platform_id`: indicadores de plataforma (DB-0), agregados, sem saldo de conjunto.
- L1 `management_company_id`: carteira de administradora (DB-A `/director/finanzas`).
- L2 `coproperty_id`: libro do conjunto (DB-B `/admin/finanzas`).
- Contador: visão de cierre e conciliação (DB-C `/contador`).
- C1: importação de extrato OFX e CSV.
- C1b: leitura de contas via adaptadores MCP de bancos CO (BCOL, DAV, BBOG; G-BANK-MCP).
- C2: match automático (valor e data dentro de tolerância).
- C3: match manual com trilha.
- C4: cierre mensal real.
- C5: ponte M9 (cobrança e Wompi) ↔ extrato ↔ M13 (libro).

Não entra:
- Pagamentos salientes (saída de dinheiro) e movimentação de conta (D-7).
- Inversão de carteira (D-8).
- ERP (M47).
- Abertura de conta bancária (D-9).

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: bancos BCOL, DAV e BBOG (adaptadores MCP); Wompi em COP; NIIF e DIAN para cierre (G-FISC); `America/Bogota`; formato de extrato bancário colombiano (OFX e CSV conforme banco).
- Reaproveitável: importação OFX e CSV, motor de match, estados de cierre, tabelas de extrato e de movimento, trilha. Cada país entra como adaptador de banco e como pacote (`country_pack`, ADR-017). Nenhum ramo `if (country === 'CO')` no núcleo.
- Não assumir COP como moeda universal: `currency_code` em toda tabela de valor.
- Dado bancário de residente de outro país: residência e transferência internacional `[PENDENTE-ASESOR]` por país.

## 2. Bloqueios

| ID | Bloqueio | Efeito | Fonte | Estado |
| --- | --- | --- | --- | --- |
| G-FIN-RECON | Libros L0/L1/L2; match Wompi x banco x M13; OFX/CSV (C1) e MCP (C2); piloto bancário | Bloqueia GA de conciliação | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L45 | `doc cumplido` (documento não é produto; ver M35-2) |
| G-BANK-MCP | Adaptadores MCP BCOL, DAV, BBOG (lectura); vault de credencial; sem pagamento saliente (D-7) | Bloqueia C1b | critico L46 | `doc cumplido` |
| G-FISC | DIAN e NIIF: habilitação sandbox por `coproperty_id`; certificado | Bloqueia C4 e C5 | critico L31 `en progreso` (conflito: L86 `abierto`, L113 e L134 `en progreso`) | `abierto` (regra D-O3 3) |
| G-PAY | Match Wompi x banco; PSP CO; tokenização | Bloqueia match de cobrança (C2) | critico L32 `en progreso`; L87 `abierto` | `abierto` (regra D-O3 3) |
| G-TENANT | RLS em libros e extratos; teste de fuga cruzada | Bloqueia L2 em produção | critico L25 `en progreso`; L80; L327 `abierto` | `abierto` (regra D-O3 3) |
| G-AGENT-OPS | Mandato do agente de cruzamento financeiro (M53) | Bloqueia agente de conciliação | critico L74 | `en progreso` |

Pendências de gate listadas como fato: G-FIN-RECON está como `doc cumplido`, o que não equivale a código pronto. Nenhuma linha de código de M35 existe.

## 3. Atores, permissões e matriz de partes

Papéis reais: `Role` em `apps/api/src/auth/roles.ts:6-19`. O papel `treasurer_l2` citado no documento de produto não existe no código. Papel de tesouraria real: `tesorero_consejo` (`roles.ts:13`, `COUNCIL_SHELL_ROLES` `:25-30`). Papel `accountant` e `revisor_fiscal` em `FISCAL_OVERSIGHT_ROLES` (`roles.ts:32-35`). Leitura real de `month-close` aceita council shell, fiscal, `admin_ph`, `director` e `accountant` (`apps/api/src/modules/finance/handlers.ts`).

| Ação | platform_operator | director | admin_ph | accountant | revisor_fiscal | tesorero_consejo | consejo (demais) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ver `month-close` (agregado) | ✔ agregado | ✔ própria carteira | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto |
| Importar extrato (C1) | ✖ | ✖ | ✔ próprio conjunto | ✔ próprio conjunto | ✖ | ✔ próprio conjunto | ✖ |
| Registrar movimento | ✖ | ✖ | ✔ próprio conjunto | ✔ próprio conjunto | ✖ | ✖ (segregação, RN-4) | ✖ |
| Conciliar (match manual) | ✖ | ✖ | ✖ | ✔ próprio conjunto, exceto o que registrou | ✖ | ✖ (não concilia o que registra) | ✖ |
| Fechar período (C4) | ✖ | ✖ | ✖ | ✔ próprio conjunto, após match | ✖ (leitura de cierre) | ✖ | ✖ |
| Conectar banco (C1b) | ✖ | ✖ | ✔ próprio conjunto (com G-BANK-MCP) | ✖ | ✖ | ✖ | ✖ |
| Ver saldo de banco | ✖ | ✖ | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✖ |

Agentes: `agente-cruzamento-financeiro` (M53 §3.3) lê extrato, propõe match e abre alerta. Não concilia nem fecha período. Papel de aprovação é proibido (M53 RN-12). Supervisor humano: `accountant` do conjunto.

Segregação (C-8 do mapa): quem registra movimento não o concilia. Regra aplicada pelo motor, não por convenção.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Admin_ph | libro do conjunto conciliado | importar extrato, registrar movimento, conectar banco (G-BANK-MCP) | não conciliar o que registrou | saldo e month-close do conjunto | registro e conexão bancária | — | — |
| Contador | fechamento sem diferença | conciliar exceto o próprio registro, fechar período | segregação RN-4 | saldo, extrato, month-close | match e fechamento | — | devolver movimento |
| Tesorero_consejo | fiscalização com extrato | importar extrato, ver saldo | não registrar nem conciliar (segregação) | saldo e month-close | — | — | apontar diferença |
| Revisor_fiscal | evidência de cierre | leitura de saldo e cierre | parecer independente | saldo e fechamento | parecer | honorários fora do app (D20) | apontar irregularidade |
| Director/administradora | carteira financeira L1 | month-close da própria carteira | não ver saldo de conjunto alheio | agregado L1 | — | assinatura (M60) | via SAC/contrato |
| Platform_operator (L0) | indicadores de plataforma | agregado sem saldo de conjunto (DB-0) | break-glass somente leitura (D16) | agregados L0 | — | — | — |
| Banco do conjunto | extrato fiel | — | — | movimentos da conta | — | tarifas conforme contrato do conjunto | via admin_ph |
| Agente de cruzamento (M53) | propor match | ler extrato e alertar | não concilia nem fecha período | extrato asignado | propõe | — | — |
| Residente | cota refletida no libro | — | pagar cota (M9) | próprio estado (M8) | — | cota do condomínio (D20) | PQRS/SAC |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como `accountant`, quero importar o OFX do banco, para conciliar sem digitar.
- US-2: como `accountant`, quero que o match automático resolva os movimentos dentro da tolerância, para revisar só a exceção.
- US-3: como `tesorero_consejo`, quero ver o saldo do banco e o libro do conjunto, para confirmar a conciliação sem registrar movimento.
- US-4: como `director`, quero o semáforo de cierre por conjunto, para cobrar a conciliação.
- US-5: como `revisor_fiscal`, quero ver o cierre de um período com a trilha de match, para auditar.

Regras de negócio:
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

Só nomes planejados. Existente hoje: somente o tipo fixture `MonthCloseSnapshot` (`apps/api/src/modules/domain/dev-fixtures.ts`) e a fixture do período `2025-11` com `bank_reconciled: false` (`dev-fixtures.ts:164-171`).

| Tabela | Colunas principais (nome, tipo, nulo, PII) | Chave de tenant | `country_code` | Índices e unicidade |
| --- | --- | --- | --- | --- |
| `bank_connection` | `id uuid`; `coproperty_id uuid`; `bank_code text` (BCOL, DAV, BBOG); `account_mask text` (últimos 4, PII sim); `credential_ref text` (vault, nunca o valor); `status text`; `currency_code char(3)` | `coproperty_id` | sim | unique (`coproperty_id`, `bank_code`, `account_mask`) |
| `bank_statement_import` | `id uuid`; `bank_connection_id uuid`; `file_sha256 char(64)`; `format text` (OFX, CSV); `imported_at timestamptz`; `imported_by uuid` | `coproperty_id` | sim | unique (`bank_connection_id`, `file_sha256`) |
| `bank_movement` | `id uuid`; `bank_connection_id uuid`; `fitid text`; `posted_on date`; `amount_minor bigint`; `currency_code char(3)`; `description text` (PII sim: pode conter nome); `source text` (OFX, CSV, MCP) | `coproperty_id` | sim | unique (`bank_connection_id`, `fitid`); índice (`coproperty_id`, `posted_on`) |
| `reconciliation_rule` | `id uuid`; `coproperty_id uuid`; `amount_tolerance_minor bigint`; `date_tolerance_days int`; `status text`; `country_code char(2)` | `coproperty_id` | sim | unique (`coproperty_id`, `status`) (uma regra ativa) |
| `reconciliation_match` | `id uuid`; `bank_movement_id uuid`; `ledger_entry_ref text` (M13); `payment_ref text` (M9/Wompi); `matched_by_actor_type text`; `matched_by_actor_id uuid`; `matched_at timestamptz`; `reason text` | `coproperty_id` | sim | unique (`bank_movement_id`); índice (`ledger_entry_ref`) |
| `month_close` | `id uuid`; `coproperty_id uuid`; `period char(7)` (YYYY-MM); `bank_reconciled bool`; `wompi_matched bool`; `ledger_closed bool`; `closed_by uuid` nulo; `closed_at timestamptz` nulo; `movements_hash char(64)` | `coproperty_id` | sim | unique (`coproperty_id`, `period`) |
| `sync_job` | `id uuid`; `bank_connection_id uuid`; `status text`; `started_at timestamptz`; `error_code text` | `coproperty_id` | sim | índice (`bank_connection_id`, `started_at`) |

Idempotência: importação por `file_sha256` e por `fitid`; match por `bank_movement_id` único; cierre por chave (`coproperty_id`, `period`). Escrita com `Idempotency-Key` quando liga a pagamento ou a cierre.

Nota: nomes de coluna são planejados. `coproperty_id` é o tenant de L2; L1 usa `management_company_id` via agregação de `coproperty_id` pertencente.

## 6. API

Existente:
- `GET /v1/finance/month-close?period=YYYY-MM` (`apps/api/src/app.ts:606-607`; `apps/api/src/modules/finance/handlers.ts:19-54`). Responde o checklist real do período (200, #402): `wompi_matched` pelos `payment_intents` persistidos; `bank_reconciled`/`ledger_closed` ficam `false` até essas fontes existirem. Contrato: `packages/contracts/src/finance.ts:8-25` (`monthCloseSchema`).
- Erro atual: 403 `forbiddenRole` (`errorResponse`, `handlers.ts:32`).

**Dono único da rota (RF-121, reconciliação 2026-12-14):** `GET` e `POST /v1/finance/month-close` são do **M35** (contrato `monthCloseSchema` + handler em `finance/`). O M13 fornece o `ledger_closed` (o fechamento contábil dele é `POST /v1/accounting/periods/:id/close`, §6 do M13) e M45, M8 e M9 apenas leem ou fornecem pagamentos — nenhum deles define esta rota.

Planejada (sem rota implementada):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/finance/bank-connections` | `admin_ph`, `accountant` (seção 3) | `bank_code`, `account_mask`, `credential_ref` | conexão | 409 `connection_exists`; 422 `unsupported_bank` |
| POST | `/v1/finance/bank-statements/import` | `accountant`, `tesorero_consejo` | arquivo OFX ou CSV | `import_id`, contagem | 409 `statement_already_imported` (idempotente); 422 `invalid_format` |
| GET | `/v1/finance/reconciliation/exceptions` | `accountant` | `period`, `cursor` | fila | 403 |
| POST | `/v1/finance/reconciliation/matches` | `accountant` (não o registrador) | `bank_movement_id`, `ledger_entry_ref` | match | 409 `movement_already_matched`; 422 `segregation_violation` |
| POST | `/v1/finance/month-close` | `accountant` | `period` | `month_close` | 409 `not_reconciled`; 422 `exceptions_open` |
| GET | `/v1/finance/month-close` | ver seção 3 | `period` | `month_close` | 403 `forbiddenRole` |

Escritas de importação, match e cierre exigem `Idempotency-Key`.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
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

Estado de evidência: `fixture`.

## 10. Testes

Especificação de aceite (nenhum existe hoje; o teste de fixture de `p0-p1-routes.test.ts:96-105` deve ser reescrito, não mantido).

- T-1 (US-1, RN-1): importar o mesmo OFX duas vezes cria movimento uma vez. Falha se duplicar por `fitid`.
- T-2 (RN-2): match dentro da tolerância cria vínculo; fora dela, fica em exceção. Falha se criar match fora da tolerância.
- T-3 (RN-4, C-8): o registrador do movimento recebe 422 `segregation_violation` ao tentar conciliar. Falha se conciliar o próprio registro.
- T-4 (RN-5): cierre com `bank_reconciled = false` recebe 409 `not_reconciled` e não grava `month_close.closed`. Falha se fechar.
- T-5 (RN-5): `month-close` deixa de ler fixture. Falha se devolver `wompi_matched = true` sem match real.
- T-6 (US-3, RN-8): tesorero da conta A não lê saldo nem movimento da conta B do tenant. Falha se vazar (G-TENANT).
- T-7 (RN-7): valor com `currency_code` diferente de COP é recusado quando o pacote de país não o suporta. Falha se somar moedas diferentes.
- T-8 (RN-1): OFX com `fitid` repetido dentro do mesmo arquivo é recusado sem importar nada. Falha se importar parte.

## 11. Debate e decisões

Debate simulado com a equipe completa. É simulação, não decisão do CEO. Papel sem fonte no módulo: `[INFERÊNCIA]`.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Conciliação é GA de finanças (catálogo L72). Não aceita "doc cumplido" como pronto. | Vender conciliação sem piloto. | Piloto bancário (D-2) antes de GA. |
| CTO | MCP bancos em processo separado (ADR-017); vault para credencial; sem escrita bancária. | Credencial bancária em banco de dados. | RN-8 e T-6; sem escrita saliente (RN-9). |
| SD | Motor de match como serviço do módulo; regra de tolerância por `reconciliation_rule`. | Regra codificada no motor. | Tolerância em tabela, não no código (RN-2). |
| SA | Extrato e movimento particionados por `coproperty_id` e mês; match indexado por `bank_movement_id`. | Volume de movimento. | ADR de particionamento antes de M35-1 `[INFERÊNCIA]`. |
| DP | Descrição de movimento com nome (PII); retenção financeira. | Dado pessoal em extrato. | `description` mascarada na UI e fora de logs (seção 8). |
| CPO | Fila de exceção como tarefa do contador, não tela técnica. | Fila sem dono. | Dono e prazo em cada exceção (RN-3). |
| CFO | Tolerância, cierre e match Wompi x banco são decisão de finanças. Gate G-FISC e G-PAY abertos. | Cierre sem NIIF/DIAN. | D-1, D-3 e D-4 decididas; G-FISC para C4 e C5. |
| COO | Operação de cierre mensal no prazo; alerta de sync. | Cierre atrasado sem dono. | `sync_job.failed` com dono (seção 7). |
| CMO | Sem impacto direto; copy de "conciliado" não promete auditoria. | Claim de auditoria. | Copy revisada (es-CO). |
| CHRO | Sem impacto direto; pagamento de pessoal fora de M35. | — | Sem impacto (motivo: folha é M39/M52). |
| CCO | Relação com bancos e PSP por país; contrato de dados. | Contrato sem dado de referência. | Contrato de adaptador por país (ADR-017). |
| CCS | Suporte de saldo e cierre pelo tesorero, não pelo suporte. | Suporte com acesso a saldo. | L0 sem saldo de conjunto. |
| CSO | Credencial e acesso bancário são superfície de fraude. | Acesso indevido à conta. | RN-8, T-6, M53 controles (`C-4`). |
| Legal | Validade do extrato como prova contábil e sigilo bancário. Sem parecer. | Responsabilidade por dado bancário. | Q-2 e Q-3 respondidas. |
| Crítico | Documento "cumplido" lido como produto; fixture em produção; cierre sem regra. | Bloqueia GA de finanças. | C-1 a C-5 tratadas; sem liberação. |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tolerância padrão de valor (`amount_tolerance_minor`) e de data (`date_tolerance_days`) | modulo-finanzas-conciliacion-multicapa.md (Conciliación) | pendente CEO (dono CFO) |
| D-2 | Piloto bancário com banco real antes de GA (G-FIN-RECON) | critico L45 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): piloto com banco real antes do GA (G-FIN-RECON): conciliação sem banco real não prova o fluxo |
| D-3 | Ordem de bancos no piloto (BCOL, DAV, BBOG) | critico L46; integracion-bancos-colombia-top3-mcp.md | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): BCOL primeiro, depois DAV e BBOG; ordem a confirmar com dado de mercado: ordem de piloto operacional |
| D-4 | Reabertura de período exige papel distinto do que fechou | M35 RN-6; mapa C-8 | aceita (proposta de regra de segregação) |
| D-5 | Titular da conta Wompi: NIT da copropiedad ou conta da administradora | mapa C-4 (M9 x M31) | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): titular da conta Wompi é a copropiedade (NIT do conjunto); aspectos fiscais e contratuais sujeitos à revisão do asesor |
| D-6 | Retirar `month-close` de fixture antes de GA | dev-fixtures.ts:164-171; handlers.ts:32-39 | aceita (requisito de GA) |
| D-7 | Pagamentos salientes (saída de dinheiro) fora do sistema | G-BANK-MCP; RN-9 | pendente CEO (dono CEO + CFO) |
| D-8 | Inversão de carteira e produtos financeiros fora do sistema | seção 1 e 14 | pendente CEO (dono CEO + CFO) |
| D-9 | Abertura de conta bancária fora do sistema | seção 1 e 14 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): abertura de conta bancária fica fora do sistema: fora de escopo |
| D-10 | Parecer sobre NIIF ou DIAN fora do escopo deste módulo | Q-2, Q-6 | `[PENDENTE-ASESOR]` |

Objeções do Crítico (C-n):
- C-1: "doc cumplido" (G-FIN-RECON, G-BANK-MCP) lido como pronto. Ação: estado `fixture` e bloqueio na seção 2.
- C-2: `month-close` devolve `true` a partir de fixture em produção. Ação: T-5, D-6.
- C-3: cierre sem regra (`month-close` aceita "fechado" sem conciliação). Ação: RN-5, T-4.
- C-4: credencial bancária sem vault comprovado. Ação: RN-8, G-BANK-MCP.
- C-5: L2 sem RLS (G-TENANT). Ação: T-6.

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
3. Sem RLS em libro L2 (G-TENANT). Mitigação: T-6 antes de M35-1.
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

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-tesoreria-caja-menor-fondos.md`: caja menor/arqueos/fondos empleados sem seção clara; spec M35 não cita o arquivo (cobertura 0,17) → M35 §4 novo
