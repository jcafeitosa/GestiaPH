---
modulo: M13
estado: dominio
completude: 25
dono: SD
prioridade: P2
---

# M13 Fiscal completo: contabilidade, DIAN, NIIF: spec técnica

> **Estado auditado (2026-12-12):** `dominio` · 25% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Domínio contábil + providers DIAN (manual/fila); sem tabela/rota/tela `/contador`, sem PT assinado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Módulo:** M13 · **Épica:** E4 · **Gate:** G-FISC · **Superfícies:** Web `/contador`, `/admin/fiscal`, `/director/fiscal` · **Jurisdição:** pacote `CO`, núcleo neutro.
> **Evidência:** `spec-only` (sem tabela de diário, fatura ou PUC no repo; ver §9).
> **Preparação:** `bloqueado` (G-FISC; D-1 modelo de país; D-2 nome do adaptador; D-5 estado do ADR-003).
> **Caso central de adaptador:** M13 é onde o núcleo chama `FiscalDocumentProvider` e onde o plano de contas e as regras fiscais entram como pacote de país. Base: [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3 e §5.

---

## 1. Escopo

M13 cobre quatro blocos (C1–C5 são referências da fonte, não limite):

| Bloco | Conteúdo | Ref. fonte |
| --- | --- | --- |
| Contabilidade | Livro de partida dobrada por coproperty, comprovantes (rascunho → contabilizado → anulado), fechamento de período, lançamentos sugeridos a partir de M8/M9 | C1 ([modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md)) |
| Fiscal (emissão) | `FiscalDocumentProvider`: emitir, anular (nota de crédito), consultar estado; numeração por NIT emissor | C2 ([ADR-003](../../architecture/adr/ADR-003-dian-strategy.md)) |
| Fiscal (recepção) | Ingestão de fatura de fornecedor em XML, eventos RADIAN, documento soporte | C2b / C5a / C5b ([dian-radian-recepcion-fe.md](../../engineering/dian-radian-recepcion-fe.md)) |
| Relatórios | Exógena (export pré-validado, sem apresentação automática), pacote NIIF como rascunho não certificado | C5 / C5c |
| Retenções | Motor de retenção por conceito (retención en la fuente, ReteIVA, ReteICA): base, tarifa em bps, fonte obrigatória e registro de cada retenção aplicada | RF-126 (#398); motor em `apps/api/src/modules/fiscal/retention.ts` (#969); migration 0153 |

**Dentro do escopo:** contabilidade da copropriedade por tenant; pipeline de FE de venda via PT (OUT-1 e OUT-2 P0, OUT-3 e OUT-4 P1 em [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md)); exports para M39 e para contador externo.

**Fora do sistema:** ver §14 e D-9 a D-15.

**Dependências:** C1 não emite FE. C2 depende de G-FISC. Produção de FE bloqueada por flag até G-FISC cumprido (RN-6).

---

## 2. Bloqueios

| ID | Bloqueio | Estado | Dono | Fonte |
| --- | --- | --- | --- | --- |
| B-1 | G-FISC: falta RFP enviado a PT-A/PT-B, nomes legais e habilitação NIT no sandbox | `abierto` (D-O3 §3; ver D-6) | CFO + CTO | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) l.31, l.113 |
| B-2 | Shortlist de 2 PT CO com SLA ≥ 99,5 % já decidida; PT ainda não contratado | Decidido (D2 opção A) | CFO | [judge-avaliacao-decisoes.md](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) §D2 |
| B-3 | Emissor FE default = NIT copropiedad; NIT administradora só com MSA + contador | Decisão vigente RN-23 (cuota em cuenta de cobro, sem FE; FE da renda do condomínio e dos honorários da administradora); PA-124 atualizado em 2026-12-14, parecer do asesor pendente (Q-1/D-8) | CEO + asesor | [acta-milestone-g-fisc-ejecucion-ceo.md](../../archive/2026-12/programa/acta-milestone-g-fisc-ejecucion-ceo.md) §2 H3 |
| B-4 | ADR-003 com estado conflitante (`accepted` no arquivo; `proposed` no registro do debate CFO) | Resolvido (D-5): `accepted` (D-O3 §2) | CEO + CTO | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| B-5 | Pacote de país e adaptador: modelo ainda não decidido | Pendente (D-1) | CEO | [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 D-J1 |
| B-6 | Ledger com RLS por coproperty (tabelas `journal_*` inexistentes) | Não iniciado; depende de G-TENANT | CTO | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| B-7 | Conciliação bancária e Wompi para fechamento de período | Depende de G-FIN-RECON (M35) e G-PAY (M9) | CFO | [modulo-finanzas-conciliacion-multicapa.md](../../product/modulo-finanzas-conciliacion-multicapa.md) |
| B-8 | Pacote de assembleia com assinatura | Depende de G-LEGAL-ESIGN (M36) | Legal + CEO | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |

---

## 3. Atores, permissões e matriz de partes

Papéis existentes: `accountant`, `revisor_fiscal` (`apps/api/src/auth/roles.ts:15`; `FISCAL_OVERSIGHT_ROLES` em :32-35). Papel proposto: `accountant_reviewer` (papel citado no debate CFO; ainda não existe em `roles.ts`).

| Ação | admin_ph | director | accountant | accountant_reviewer (proposto) | revisor_fiscal | tesorero_consejo | secretario_consejo | residente |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ver month-close (existente) | Sim | Sim | Sim | Sim | Sim | Sim (shell do Consejo) | Sim (shell do Consejo) | Não |
| Criar comprovante em rascunho | Não | Não | Sim | Sim | Não | Não | Não | Não |
| Contabilizar comprovante | Não | Não | Sim | Sim (revisão) | Não | Não | Não | Não |
| Anular comprovante | Não | Não | Sim (com motivo) | Sim (com motivo) | Não | Não | Não | Não |
| Fechar período | Não | Não | Sim | Sim | Sim (leitura de evidência) | Não | Não | Não |
| Emitir FE (C2) | Não | Não | Sim | Não | Não | Não | Não | Não |
| Anular FE (nota de crédito) | Não | Não | Sim (aprovação admin) | Não | Não | Não | Não | Não |
| Consultar estado FE | Sim | Sim | Sim | Sim | Sim | Não | Não | Não |
| Gerar export de exógena | Não | Não | Sim | Sim | Sim (leitura) | Não | Não | Não |
| Gerar rascunho NIIF | Não | Não | Sim | Sim | Sim (leitura) | Não | Não | Não |

Regras de permissão: "Não" é o padrão. Toda escrita financeira valida tenant e papel no servidor. O papel `admin_ph` não emite FE sem `accountant`.

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Contador (accountant) | livro e FE corretos | criar/contabilizar/anular com motivo, emitir FE, fechar período | partida dobrada, período fechado imutável | contabilidade do conjunto | lançamento, FE, fechamento | — | — |
| Accountant_reviewer (proposto) | revisão independente | revisar contabilização e rascunhos | não emitir FE | livros e rascunhos | revisão | — | devolver lançamento |
| Revisor_fiscal | fiscalização legal | leitura de evidência, exógena, NIIF | parecer independente | livros e fechamento | parecer | honorários fora do app (D20) | apontar irregularidade à asamblea |
| Admin_ph/director | operação com FE em dia | consultar estado FE, aprovar nota de crédito | não emitir FE sem contador | estado FE e month-close | aprovação de anulação | — | — |
| Consejo (tesorero/secretario) | transparência | month-close | não lançar nem fechar | month-close | — | — | pedir explicação ao contador |
| Residente/copropietario | cota com documento válido | receber documento da cota | dados fiscais verdadeiros | próprio documento | — | cota (M8/M9) | PQRS/SAC sobre FE |
| DIAN | arrecadação e FE válida | fiscalizar, validar FE | — | FE e exógena transmitidas | aceitação/sanção | — | recebe correção/nota de crédito |
| Plataforma (GestiaPH) | sugestão de lançamento M8/M9 rastreável | — | humano contabiliza; agente não fecha período | métricas fiscais | — | custo da operação | — |

## 4. Histórias e regras

### Histórias

| ID | História | Papel | Ref. fonte |
| --- | --- | --- | --- |
| US-1 | Como contador, quero um plano de contas por coproperty derivado de um pacote de país, para que os lançamentos usem a estrutura do país. | accountant | C1 |
| US-2 | Como contador, quero registrar um comprovante em rascunho, contabilizá-lo e anulá-lo com motivo, para que o livro fique auditável. | accountant | C1 |
| US-3 | Como contador, quero fechar o período, para que ninguém altere o mês já reportado. | accountant | C1 |
| US-4 | Como sistema, quero reservar numeração FE por NIT emissor de forma atômica, para que duas copropriedades nunca compartilhem número. | sistema | C2 |
| US-5 | Como contador, quero emitir FE de cota/cobrança via `FiscalDocumentProvider`, para cumprir a faturação eletrônica. | accountant | C2 |
| US-6 | Como contador, quero anular FE com nota de crédito, para reverter sem apagar. | accountant | C2 |
| US-7 | Como contador, quero ingerir faturas de fornecedor em XML, para conciliar gastos. | accountant | C5a |
| US-8 | Como contador, quero registrar eventos RADIAN, para aceitar ou rejeitar faturas de fornecedor. | accountant | C5b |
| US-9 | Como contador, quero exportar a exógena pré-validada, para revisão externa. | accountant | C5 |
| US-10 | Como revisor, quero um rascunho NIIF marcado como não certificado, para a assembleia. | accountant_reviewer | C5c |

### Regras

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-1 | Todo lançamento: soma de débitos = soma de créditos; lançamento desbalanceado é rejeitado. | M13 anterior (critério de aceite); [modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md) |
| RN-2 | Período fechado não recebe novos lançamentos; correção vai em período aberto com referência. | [modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md) |
| RN-3 | Numeração FE por `coproperty_id` + NIT emissor + resolução; é proibido pool compartilhado entre tenants. | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md); [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) Rodada 2 (R2-H2) |
| RN-4 | XML e PDF de FE são imutáveis; guarda-se SHA-256; alterar exige novo documento. | [dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md) |
| RN-5 | Rejeição DIAN não marca carteira como faturada. | [dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md) |
| RN-6 | Produção de FE bloqueada por flag até G-FISC `cumplido`; com flag desligada a emissão é rejeitada. | [cluster-financeiro-fiscal-pagos.md](../../archive/2026-12/programa/gates/cluster-financeiro-fiscal-pagos.md) FIN-9 |
| RN-7 | Reversão de FE somente com nota de crédito; não há exclusão. | [cluster-financeiro-fiscal-pagos.md](../../archive/2026-12/programa/gates/cluster-financeiro-fiscal-pagos.md) FIN-10 |
| RN-8 | O PUC é mapeamento configurável; o sistema sugere lançamentos, não certifica contabilidade. | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) Rodadas 1–6 |
| RN-9 | A competência (causación) é independente do recebimento. | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) |
| RN-10 | Recibo Wompi não é fatura eletrônica; pagamentos M9 não geram segunda FE. | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md); [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) |
| RN-11 | Fechamento NIIF é rascunho e é marcado "BORRADOR — NO CERTIFICADO" com papel `accountant_reviewer`. | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) |
| RN-12 | La exógena se exporta prevalidada; el sistema no la presenta ante la DIAN. Base normativa condicionada: Res. 162/2023, vigente desde el año gravable 2024; los formatos solo entran tras verificarlos contra el anexo de la norma (GAP-DIAN-04, `[PENDENTE-ASESOR]` Q-4). | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md); [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) EX-1…EX-4 |
| RN-13 | Retención de XML/PDF/CUFE: 10 años como regla interina técnica (fuente técnica); plazo legal `[PENDENTE-ASESOR]` (Q-3). | [dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md); [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| RN-14 | Livro, documentos e resoluções isolados por `coproperty_id`; leitura cruzada proibida. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| RN-15 | Escrita financeira exige `Idempotency-Key`; chave de despacho FE = `coproperty_id` + resolução + número. | [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) pipeline |
| RN-16 | Regras legais, prazos, percentuais e calendários tributários vivem em `jurisdiction_rule` com `source`, `valid_from` e `asesor_legal`; nunca no código. | [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §4 |
| RN-17 | FE é emitida por emissor (plataforma, administradora ou condomínio), cada um com provedor, faixa de numeração e fila próprios; nunca global. Isolamento por tenant com RLS. | [dian-facturador-gratuito.md](../../fiscal/dian-facturador-gratuito.md) §3; CEO 2026-12-11 (revogável) |
| RN-18 | Provedor `manual-dian`: o sistema gera a pré-fatura com os campos do portal e a põe em `a_emitir`; o operador registra prefixo, consecutivo, CUFE e hashes de XML e PDF. | CEO 2026-12-11 (revogável); F1 pp. 13, 16 |
| RN-19 | Cobrança só vira `faturada` a partir de `registrada` (registro válido, dentro da faixa do emissor) e com flag de produção ligada. Rejeição volta a `a_emitir` com motivo. | RN-5, RN-6; F3 art. 1 n.º 8 |
| RN-20 | Número registrado deve estar na faixa autorizada do emissor: prefixo de até 4 alfanuméricos, consecutivo em [from, to] e data até `validUntil`. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | F3 art. 11 n.º 4; F1 p. 11 |
| RN-21 | Contingência tem estado próprio com motivo obrigatório; prazo de transmissão é configuração (48 h pela F3 arts. 3 e 10; art. 37 não lido). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | F1 p. 16; F3 art. 21 |
| RN-22 | Limite de documentos e prazos são configuração por emissor; nenhum valor fixo no código. O "ilimitado" do micrositio (F2) é `[não verificado]`. | F1 (sem limite); F2 |
| RN-23 | Cuota de administración segue em cuenta de cobro, sem FE. As faturas eletrônicas cobrem renda do condomínio e honorários da administradora. | CFO; CEO 2026-12-11 |
| RN-24 | Habilitação por emissor: a produção fica travada até o portal mostrar `Aceptado` ou `Habilitado`, com RUT, Solução Gratuita e conjunto de testes (2 facturas, 1 nota débito, 1 nota crédito) registrados. | [dian-facturador-gratuito.md](../../fiscal/dian-facturador-gratuito.md) §2.1; F1 pp. 2, 3, 5, 6, 34 |
| RN-25 | Notas crédito e débito seguem o mesmo fluxo manual e exigem a factura de origem (prefixo, número, CUFE). O código fiscal da nota é CUDE `[não verificado: Anexo 1.9 §11.4 não lido]`. | F5 §5.2.2; F3 art. 22 n.º 3 |
| RN-26 | Contingência: a factura é tipo 03 e referencia a factura de talonário (prefixo, número, data). O prazo de transmissão é 48 h, citado a partir do ET art. 616-1 nos considerandos da Res. 165. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | F5 FAI01, FAI02, FAI05; F3 considerandos |
| RN-27 | Contabilização por fundo de destino (D24, 2026-12-13): receita extra do conjunto é lançada 100% líquida no Fondo de inversión y mejoras (FINV/`inversion`), em conta/centro separado do fundo legal de imprevistos — nunca misturada nem compensada com imprevistos/operativo por padrão; split só com ata de assembleia vinculada ao lançamento; não reduz a cuota direto (só via presupuesto aprovado); multas/juros fora do orçamento de receita extra. Lançamento de receita extra sem fundo de destino é rejeitado. O destino usa o vocabulário único `FUND_KIND` (`packages/contracts/src/funds.ts`, #299) e o mapeamento PUC por fundo é configurável (`jurisdiction_rule`/`chart_of_accounts`), nunca constante no código. | D24 (2026-12-13); M45 RN-9 |
| RN-28 | Cada retenção é um conceito (`type`) com `rateBps` entre 0 e 10000 e `sourceRef` não vazio. Regra sem fonte é recusada. Nenhuma tarifa ou base legal é constante no código. | `apps/api/src/modules/fiscal/retention.ts:63` (`normalizeRetentionRule`); `apps/api/src/modules/fiscal/domain/journal.ts:533` (`applyWithholding`); RN-16 |
| RN-29 | Tarifas, bases e umbrales de cada conceito vêm de `jurisdiction_rule` com `source`, `valid_from` e `asesor_legal` (RN-16). Hoje a tarifa entra por configuração injetada na tabela `saas_retention_rule`; a migração para `jurisdiction_rule` está no backlog M13-9. `[PENDENTE-ASESOR]` (Q-15). | RN-16; `apps/api/db/migrations/0153_saas_metering_retencao.sql` |
| RN-30 | ReteICA é municipal: o cálculo exige município e atividade mapeados no catálogo ICA da copropriedade. Sem mapeamento o cálculo é bloqueado; não existe tarifa padrão. `[PENDENTE-ASESOR]` (Q-16). | Issue #398 (critério: catálogo ICA); RN-16 |
| RN-31 | Cada retenção aplicada grava base, tarifa, valor retido, regra e `sourceRef` em `saas_retention_applied`, com RLS FORCE por `coproperty_id`. O app recebe só SELECT e INSERT, então o registro não é alterado depois de gravado; correção gera novo registro. | `apps/api/db/migrations/0153_saas_metering_retencao.sql`; RN-4 |

---

## 5. Modelo de dados

Todas as tabelas novas são **planejadas**. Tenant key: `coproperty_id`, salvo onde indicado. `country_code` em toda entidade com regra ou valor de jurisdição.

### Existente (evidência)

| Entidade | Evidência |
| --- | --- |
| `management_companies` | `apps/api/src/db/schema.ts`; `apps/api/db/migrations/0000_better_auth_core.sql:8` |
| `coproperties` | `apps/api/src/db/schema.ts`; migration `0000_better_auth_core.sql:1` |
| `memberships` | `apps/api/src/db/schema.ts`; migration `0000_better_auth_core.sql:14` |
| RLS base | `apps/api/db/migrations/0001_tenant_rls.sql` |

### Planejado

**`jurisdiction_rule`** (dado do pacote; global por país, sem tenant key)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| country_code | char(2) | não | não |
| rule_key | text | não | não |
| value | jsonb | não | não |
| source | text | não | não |
| valid_from | date | não | não |
| asesor_legal | text | sim | não |
| rule_set_version | text | não | não |

Índice único: `(country_code, rule_key, valid_from)`. Nenhuma linha sem `source`.

**`chart_of_accounts`** (tenant key: `coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| pack_version | text | não | não |
| code | text | não | não |
| name | text | não | não |
| parent_id | uuid | sim | não |
| is_postable | boolean | não | não |

Índice único: `(coproperty_id, code)`. Índice: `(coproperty_id, country_code)`.

**`accounting_period`** (`coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| period | char(7) | não | não |
| status | text (`open`, `closed`) | não | não |
| closed_by | uuid | sim | não |
| closed_at | timestamptz | sim | não |

Única: `(coproperty_id, period)`.

**`journal_entry`** (`coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| period | char(7) | não | não |
| state | text (`draft`, `posted`, `voided`) | não | não |
| source_type | text | sim | não |
| source_id | uuid | sim | não |
| idempotency_key | text | sim | não |
| reversal_of_id | uuid | sim | não |
| created_by | uuid | não | sim (pseudônimo) |

Únicas: `(coproperty_id, idempotency_key)`. Índices: `(coproperty_id, period, state)`, `(source_type, source_id)`.

**`journal_line`** (`coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| entry_id | uuid | não | não |
| account_id | uuid | não | não |
| debit_minor | bigint | não | não |
| credit_minor | bigint | não | não |
| currency | char(3) | não | não |

Check: `debit_minor >= 0`, `credit_minor >= 0`, `NOT (debit_minor > 0 AND credit_minor > 0)`. Balanceamento por lançamento validado na aplicação e revisado no job de fechamento (RN-1).

**`fiscal_profile`** (`coproperty_id`; PII sim quando o NIT é de pessoa natural)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| issuer_type | text (`copropiedad`, `administradora`) | não | não |
| tax_id | text | não | sim |
| tax_id_check | text | sim | não |
| signing_cert_ref | text | sim | não |

`signing_cert_ref` aponta para o vault; nunca guarda o certificado. Única: `(coproperty_id, country_code)`.

**`fiscal_resolution`** (`coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| document_type | text | não | não |
| resolution_ref | text | não | não |
| range_from | bigint | não | não |
| range_to | bigint | não | não |
| next_number | bigint | não | não |
| valid_from | date | não | não |
| valid_to | date | sim | não |

Índice único: `(coproperty_id, document_type, resolution_ref)`. Numeração atômica: `UPDATE ... SET next_number = next_number + 1 ... RETURNING` (RN-3).

**`fiscal_document`** (`coproperty_id`)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| country_code | char(2) | não | não |
| resolution_id | uuid | não | não |
| document_type | text | não | não |
| number | bigint | não | não |
| state | text (`pending`, `accepted`, `rejected`, `voided`) | não | não |
| provider_ref | text | sim | não |
| cufe | text | sim | não |
| xml_sha256 | char(64) | sim | não |
| pdf_sha256 | char(64) | sim | não |
| source_type | text | não | não |
| source_id | uuid | não | não |
| idempotency_key | text | não | não |

Únicas: `(coproperty_id, resolution_id, number)` e `(coproperty_id, idempotency_key)`. Trigger: `xml_sha256` não muda após `accepted` (RN-4).

**`fiscal_document_event`** (`coproperty_id`, somente inserção)

| Coluna | Tipo | Nulo | PII |
| --- | --- | --- | --- |
| id | uuid | não | não |
| coproperty_id | uuid | não | não |
| fiscal_document_id | uuid | não | não |
| event_type | text | não | não |
| payload_hash | char(64) | não | não |
| occurred_at | timestamptz | não | não |

**`supplier_invoice`** (C5a, `coproperty_id`) e **`radian_event_log`** (C5b, `coproperty_id`): definidas em [dian-radian-recepcion-fe.md](../../engineering/dian-radian-recepcion-fe.md). Única: `(coproperty_id, supplier_nit, cufe)`. Colunas completas fora deste spec.

**`financial_statement_run`** (`coproperty_id`; estado `draft`; `certified = false` fixo até decisão do asesor)

---

## 6. API

Todas as rotas são planejadas, exceto a indicada. Escrita financeira exige `Idempotency-Key` (RN-15). Erros: `forbiddenRole` (existente em `handlers.ts:23`), `validation`, `conflict`, `periodClosed`, `fiscalFlagOff`, `providerRejected`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/finance/month-close?period=YYYY-MM` | M35 (dono da rota, RF-121); M13 só fornece `ledger_closed` | query `period` | `monthCloseSchema` (`apps/api/src/app.ts:606-607`) | `forbiddenRole` |
| GET | `/v1/accounting/chart-of-accounts` | accountant, accountant_reviewer | — | lista de contas do pacote e do tenant | `forbiddenRole` |
| POST | `/v1/accounting/journal-entries` | accountant | `period`, `lines[]` | `201` entry `draft` | `validation` (desbalanceado), `periodClosed`, `conflict` |
| POST | `/v1/accounting/journal-entries/:id/post` | accountant, accountant_reviewer | — | `200` `posted` | `periodClosed`, `conflict` |
| POST | `/v1/accounting/journal-entries/:id/void` | accountant | `reason` | `200` `voided` + reversal | `validation`, `periodClosed` |
| POST | `/v1/accounting/periods/:period/close` | accountant, accountant_reviewer | — | `200` `closed` | `validation` (lançamentos abertos), `conflict` |
| POST | `/v1/fiscal/documents` | accountant | `source_type`, `source_id`, `document_type` | `202` `pending` | `fiscalFlagOff`, `providerRejected`, `conflict` |
| POST | `/v1/fiscal/documents/:id/void` | accountant | `reason` | `202` nota de crédito pendente | `providerRejected`, `conflict` |
| GET | `/v1/fiscal/emisores/:emisorId/fila` | accountant, admin_ph, director | query: `state` (opcional) | 200 `{items}` da fila persistida, com pré-fatura e checklist | `forbiddenRole` |
| POST | `/v1/fiscal/emisores/:emisorId/fila` | accountant, admin_ph, director | pré-fatura | 201 item `a_emitir` persistido | `validation`, `forbiddenRole` |
| POST | `/v1/fiscal/emisores/:emisorId/fila/:itemId/registro` | accountant, admin_ph, director | `prefix`, `consecutive`, `cufe`, `xml_sha256`, `pdf_sha256`, `issued_on`, `contingency` | 200 `registrada` | `validation`, `conflict`, `providerRejected` (fora da faixa) |
| POST | `/v1/fiscal/emisores/:emisorId/fila/:itemId/faturar` | accountant, admin_ph, director | `fiscalFlagOn`, `habilitated` | 200 `faturada` (só com flag e habilitação, RN-6) | `fiscalFlagOff`, `providerRejected`, `conflict` |
| POST | `/v1/fiscal/emisores/:emisorId/fila/:itemId/event` | accountant, admin_ph, director | `type`: contingency, reject ou cancel | 200 item atualizado; reject marca o consecutivo rejeitado `anulada` (nunca reutilizado, #534) | `validation`, `conflict`, `providerRejected` |
| GET | `/v1/fiscal/documents/:id` | accountant, admin_ph, director, revisor_fiscal | — | estado, CUFE, hashes | `forbiddenRole` |
| GET | `/v1/fiscal/exogena-exports?year=YYYY` | accountant, accountant_reviewer, revisor_fiscal | `year` | `200` arquivo pré-validado | `validation`, `forbiddenRole` |
| POST | `/v1/accounting/financial-statements/runs` | accountant, accountant_reviewer | `period` | `202` run `draft` (`certified=false`) | `periodClosed` |
| GET | `/v1/contador/facturas-proveedor` | accountant | — | lista (C5a) | `forbiddenRole` |

Os endpoints de C5b (RADIAN) seguem [dian-radian-recepcion-fe.md](../../engineering/dian-radian-recepcion-fe.md).

---

## 7. Eventos

| Evento | Produtor | Consumidores | Estado |
| --- | --- | --- | --- |
| `accounting.journal_entry.posted` | M13 | M14, M34 | planejado |
| `accounting.period.closed` | M13 | M34, M14, M31 (corte) | planejado |
| `fiscal.document.issued` | M13 | M8 (carteira), M34 | planejado |
| `invoice.dian.accepted` | `FiscalDocumentProvider` (webhook/polling) | M13, M8 | planejado ([integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md)) |
| `invoice.dian.rejected` | idem | M13, M8 (não marca faturada, RN-5) | planejado |
| `dian.supplier_invoice.received` / `matched` | M13 | M24, M13 | planejado (C5a) |
| `dian.radian.event.requested` / `acknowledged` | M13 | M13, M34 | planejado (C5b) |

Consumidores de eventos devem ser idempotentes por `event_id`.

---

## 8. Requisitos não funcionais

**Retenção**
- XML, PDF e CUFE: 10 anos como requisito técnico ([dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md)); prazo legal `[PENDENTE-ASESOR]` (Q-3).
- Livro e comprovantes: retenção conforme o pacote `CO` (`jurisdiction_rule`); prazo `[PENDENTE-ASESOR]`.
- Logs fiscais sem PII desnecessária (template RFP §3).

**Bases normativas DIAN (condicionadas, #399)**
- Documento soporte de compras a no obligados: base Res. DIAN 000167/2021, con artículos compilados en la Res. 227/2025 (arts. 1.5.2.2.x); el art. 1.5.2.2.5 fue modificado por la Res. 488/2022. La Res. 165/2023 regula el sistema gratuito que puede generarlo y remite a la 167/2021; no encontré derogación expresa de la 167/2021 en el texto compilado. Requisito condicionado — solo aplica a compras a no obligados a facturar, nunca como FE genérica (Q-2 `[PENDENTE-ASESOR]`).
- Exógena: Res. 162/2023, aplicable desde el año gravable 2024 (texto compilado: `https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0162_2023.htm`). Contagem automática (regex `Formato NNNN`) sobre o texto compilado: 69 números distintos; contagem não auditada manualmente. Cuáles aplican a PH y su versión vigente son `[PENDENTE-ASESOR]` (GAP-DIAN-04).
- RADIAN: base leída en el texto compilado de la Res. 15/2021 (`https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0015_2021.htm`): los usuarios del RADIAN registran eventos directamente o por representante; las facturas de venta no registradas en RADIAN siguen como título valor bajo la legislación comercial. Si GestiaPH registra o recibe eventos de FE de proveedor, y cuándo activar C5b, es `[PENDENTE-ASESOR]` (GAP-DIAN-03).
- Retención de 10 años de XML/PDF/CUFE: regla interina técnica; plazo legal `[PENDENTE-ASESOR]` (Q-3, RN-13).
- Anexos técnicos adoptados por la Res. 165/2023, compilada en la Res. 227/2025: Anexo Técnico de Factura Electrónica de Venta **versión 1.9** y Anexo Técnico de Documento Equivalente Electrónico **versión 1.0**. La lectura completa del anexo 1.9 sigue pendiente (Q-8 a Q-10).

**Auditoria**
- Toda mudança de estado em `journal_entry`, `fiscal_document` e `accounting_period` gera evento em M34 (somente inserção).
- `fiscal_document_event` não aceita UPDATE nem DELETE.

**Fuso e locale**
- Fuso `America/Bogota` para cortes de período, vencimentos e exógena.
- Locale `es-CO` para UI e textos fiscais.
- Moeda, arredondamento e formatos (NIT, separadores) são dados do pacote (`jurisdiction_rule`); decisão de arredondamento em D-4.

**Específico Colômbia vs reaproveitável**

| Específico CO (pacote `CO`) | Reaproveitável (núcleo) |
| --- | --- |
| PUC como modelo de contas | Partida dobrada e tabelas `journal_*` |
| UBL 2.1, CUFE, RADIAN, eventos DIAN | Interface `FiscalDocumentProvider` (emitir, anular, estado, receber) |
| Formatos de exógena (1001, 1003, 1005–1012, 2275, 2276) | Numeração atômica por `coproperty_id` + resolução |
| Dígito de verificação do NIT | Hash SHA-256 de XML/PDF e trigger de imutabilidade |
| Calendário tributário e tipos de documento | Fechamento de período e bloqueio |
| Lei 675 (anexos de assembleia) | Ledger por tenant com RLS |

Nenhuma constante de país no código. Tipos, formatos e regras vivem em `jurisdiction_rule` e no pacote `CO` (multi-país §4). Integrações de pagamento, fiscal, documento e banco seguem [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

**Desempenho**
- Emissão de FE assíncrona; fila com retentativa e idempotência por `Idempotency-Key`.
- Fechamento de período não bloqueia escrita em outros períodos.

---

## 9. Estado real no repo

Evidência de código existente (verificada por grep e leitura):

| Item | Path:line | Observação |
| --- | --- | --- |
| Rota month-close | `apps/api/src/app.ts:81`, `:136-138` | Existe |
| Handler month-close | `apps/api/src/modules/finance/handlers.ts` | Valida papel `ACCOUNTANT` (l.25) e responde 501 `not_implemented` (l.31). Sem fixture |
| Schema do contrato | `packages/contracts/src/finance.ts:3-9` | `monthCloseSchema`: `bank_reconciled`, `wompi_matched`, `ledger_closed` (booleanos) |
| Cliente web | `apps/web/src/api/finance.ts:4-8` | Existe |
| Tela do Consejo | `apps/web/src/features/consejo/pages/ConsejoFinanzasPage.tsx` | Existe; chama `fetchMonthClose` e recebe 501 hoje |
| Papel `revisor_fiscal` | `apps/api/src/auth/roles.ts:15` | Existe |
| `FISCAL_OVERSIGHT_ROLES` | `apps/api/src/auth/roles.ts:32-35` | Existe |
| Uso em council/operations/governance | `apps/api/src/modules/council/handlers.ts:26`; `apps/api/src/modules/operations/handlers.ts:38` | Existe |
| Usuário de dev com `revisor_fiscal` | `apps/api/src/tenant/dev-store.ts:43` | Fixture |
| Fixture month-close | `apps/api/src/modules/domain/dev-fixtures.ts` | **Não existe**: sem `getMonthClose` nem `MonthCloseSnapshot`; o endpoint responde 501 |
| Obrigação "Informe exógena DIAN" | `apps/api/src/modules/operations/store.ts:436` | Seed em memória; área `DIAN` |
| Tabelas | `apps/api/src/db/schema.ts`; migrations `0000_better_auth_core.sql`, `0001_tenant_rls.sql`, `0113_fiscal_numbering.sql`, `0128_fiscal_queue_item.sql` | Tabelas de tenant, auth e diretoria (`0003`); numeração DIAN (`fiscal_numbering_range`, `fiscal_emission_number`) e fila fiscal (`fiscal_queue_item`) |

Atualização 2026-12-11: o núcleo puro `apps/api/src/modules/fiscal/providers` (port, `manual-dian`, configuração por emissor e fila `a_emitir`) existe nesta branch, sem rotas e sem persistência. Fonte: `docs/fiscal/dian-facturador-gratuito.md`.

Atualização 2026-12-14 (#531/#534): a fila é persistida em `fiscal_queue_item` (migration 0128, FORCE RLS e policy TO `gestiaph_app`) e as rotas HTTP de fila/registro/faturar/evento usam a máquina de estados (`applyQueueEvent`) e as travas de produção (`canMarkBilled`). A rejeição DIAN marca o consecutivo rejeitado como `anulada` em `fiscal_emission_number` com o motivo, então a fatura corrigida toma o próximo número e o antigo nunca é reutilizado (#534).

Atualização 2026-12-14 (#297): o emissor plataforma agora tem um adaptador de FE para a fatura SaaS (`apps/api/src/modules/platform/billing-fiscal.ts`, usa o mesmo port e exige `issuerScope: "platform"`), e o split da receita própria (SaaS, marketplace, ads) é planejado em `apps/api/src/modules/pagos/domain/platform-split.ts`, só em sandbox. A conta Wompi própria da GestiaPH, o NIT, a resolução DIAN e as retenções seguem externos e pendentes (ver `docs/engineering/integracion-wompi.md`).

**Não existe no repo** (grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src`, `apps/api/db/migrations` por `dian`, `invoice`, `PUC`, `journal`): tabelas de diário, fatura ou PUC; `FiscalDocumentProvider`; `ElectronicInvoiceProvider`; integrações DIAN; numeração; RADIAN; exógena; pacote de país.

Atualização 2026-12-16 (RF-126 / #398): motor de retenção puro em `apps/api/src/modules/fiscal/retention.ts` (testes em `retention.test.ts`) e `applyWithholding` em `domain/journal.ts:533`. Migration 0153 cria `saas_retention_rule` e `saas_retention_applied` com FORCE RLS. Ainda não existe: catálogo ICA por município, consumidor do motor fora do módulo fiscal (grep: nenhuma importação em factura ou cartera), tarifa em `jurisdiction_rule`. Os nomes das tabelas ainda têm prefixo `saas_`; rever ao migrar para M13.

Estado de evidência: `spec-only` para o M13 inteiro. `month-close` é fixture, não contabilidade.

---

## 10. Testes

| ID | Teste | Cobre |
| --- | --- | --- |
| T-1 | Lançamento desbalanceado é rejeitado; lançamento balanceado fica em `draft`. | US-2, RN-1 |
| T-2 | Período fechado rejeita novo lançamento; correção vai em período aberto com `reversal_of_id`. | US-3, RN-2 |
| T-3 | Numeração atômica sob concorrência; dois `coproperty_id` geram números independentes. | US-4, RN-3 |
| T-4 | XML/PDF com SHA-256; alterar após `accepted` falha (trigger). | US-5, RN-4 |
| T-5 | `invoice.dian.rejected` não marca carteira como faturada. | US-5, RN-5 |
| T-6 | Flag de produção desligada → emissão rejeitada com `fiscalFlagOff`. | US-5, RN-6 |
| T-7 | Reversão emite nota de crédito; não há DELETE. | US-6, RN-7 |
| T-8 | Tenant A não lê livro, documento nem resolução do tenant B. | RN-14 |
| T-9 | Mesmo `Idempotency-Key` devolve o mesmo resultado sem duplicar. | RN-15 |
| T-10 | Pacote `CO` incompleto (sem `source` ou `asesor_legal`) não ativa o adaptador. | RN-16; multi-país §4 |
| T-11 | Guarda de país: pacote de país não homologado não pode ser ativado (suite de contrato). | Jurisdição; D-3 |
| T-12 | Competência é registrada sem recebimento; recebimento posterior não altera a competência. | RN-9 |
| T-13 | Recibo Wompi não cria `fiscal_document`. | RN-10 |
| T-14 | Rascunho NIIF sai com a marca "BORRADOR — NO CERTIFICADO". | RN-11 |
| T-15 | Exógena é gerada pré-validada sem chamada de apresentação. | RN-12 |
| T-16 | Testes de FE rodam sem rede (provedor simulado). | dian-facturacion-electronica |
| T-17 | Regra sem `sourceRef` ou com `rateBps` fora de 0..10000 é recusada; não há tarifa padrão. Já coberto em `retention.test.ts`. | RN-28 |
| T-18 | Retenção aplicada grava base, tarifa, valor e `sourceRef`; o app não tem UPDATE nem DELETE em `saas_retention_applied`. A implementar. | RN-31 |
| T-19 | ReteICA sem município ou atividade mapeados bloqueia o cálculo. A implementar com M13-9. | RN-30 |
| T-20 | Guarda de código: nenhuma tarifa de retenção é constante em `apps/api/src` fora de teste. A implementar com M13-9. | RN-28, RN-29 |

---

## 11. Debate

Simulação por papel. **Não é decisão do CEO.** Papel sem impacto: "sem impacto" com motivo.

| Papel | Posição | Impacto | Fonte |
| --- | --- | --- | --- |
| CEO | Decide modelo de país (D-1), estado de G-FISC (D-6) e emissor default (B-3). | Alto | [multi-país §9](../../architecture/multi-pais-nucleo-y-adaptadores.md); [acta CEO](../../archive/2026-12/programa/acta-milestone-g-fisc-ejecucion-ceo.md) |
| CTO | `FiscalDocumentProvider` como interface única; ledger com RLS; sandbox por coproperty; flag de produção. | Alto | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md); [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) R2 |
| SD | Sem impacto direto de desenho além das superfícies `/contador` e `/admin/fiscal`, já definidas no produto. | Baixo | [modulo-fiscal-completo-dian.md](../../product/modulo-fiscal-completo-dian.md) |
| SA | Adaptadores isolados por país; ADR-017 para integrações externas; PT como adapter de domínio. | Alto | [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md) §1–§2 |
| DP | PII em `fiscal_profile.tax_id` e no XML; retenção e subprocessador PT como critério (10 % no RFP). | Médio | [template-rfp-pt-dian.md](../../archive/2026-12/programa/template-rfp-pt-dian.md) §4 |
| CPO | Superfícies `/contador`, `/admin/fiscal`, `/director/fiscal`; não prometer "contabilidade completa" no dia um. | Médio | [modulo-fiscal-completo-dian.md](../../product/modulo-fiscal-completo-dian.md) |
| CFO | PUC configurável; competência independente do recebimento; fechamento NIIF não certificado; limiar de saída do piloto. | Alto | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) |
| COO | Depreciação NIIF invade M13; limite com operações (M11, M23). | Médio | [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) |
| CMO | "Não brigar com o módulo contábil no dia um"; export Siigo como roadmap. | Médio | [debate-cmo.md](../../archive/2026-12/programa/debates/debate-cmo.md) |
| CHRO | Horas de fornecedor de folha entram em M13 só via export (M39); sem folha eletrônica. | Baixo | [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md) |
| CCO | Copy proibido: sem "substitui o contador", sem "somos PT", sem FE incluída sem habilitação NIT. | Médio | [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md); [decisoes-pendentes-integracoes.md](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md) |
| CCS | Corte fiscal T0 de M31 exige ata de saldos assinada por CFO/Legal em 48 h. | Médio | [debate-ccs.md](../../archive/2026-12/programa/debates/debate-ccs.md) |
| CSO | Certificados de assinatura no vault, não no banco; isolamento por tenant. | Alto | [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) ON-4 |
| Legal | Asesor externo valida emissor, numeração por NIT e regras de retenção; sem parecer no spec. | Alto | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| Crítico | G-FISC não avança a GA sem PT nomeada; M13 duplicado no catálogo é risco de divergência. | Alto | [cluster-financeiro-fiscal-pagos.md](../../archive/2026-12/programa/gates/cluster-financeiro-fiscal-pagos.md) |

### Decisões pendentes (D-n)

| ID | Decisão | Estado | Dono | Fonte |
| --- | --- | --- | --- | --- |
| D-1 | Modelo de país: pacote + adaptador (D-J1, pendente; referência a ADR-022 removida: ADR-022 não existe no repo) | pendente CEO | CEO | [multi-país §9 D-J1](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| D-2 | Nome do adaptador: `FiscalDocumentProvider` (multi-país §3 e §5; este spec) vs `ElectronicInvoiceProvider` (judge D2; integracion-dian mapa §3) | pendente CTO | CTO + CEO | [judge-avaliacao-decisoes.md](../../archive/2026-12/programa/judge-avaliacao-decisoes.md) D2; [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3 |
| D-3 | Guarda de país no suite de contrato para pacote de outro país sem pacote completo | pendente CEO | CEO | [multi-país §7 D-J3](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| D-4 | Moeda, arredondamento e formatos fiscais | resolvido em parte: dinheiro em unidade menor inteira (`bigint`, `amount_minor`) por decisão do CEO de 2026-12-10 (#294); arredondamento do IVA em unidade menor é half-up provisório (P27, 2026-12-11: manter 19% half-up até validação tributária/do contador), aplicado em `taxMinorOf` (manual-dian) e no billing SaaS (#297); formatos e demais regras fiscais seguem pendentes do asesor + CFO | CFO | [multi-país §9 D-J4](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| D-5 | Estado do ADR-003: `accepted` (ADR, 2026-12-08) vs `proposed` (registro do debate CFO, 2026-12-07) | resolvido: `accepted` (D-O3 §2) | CEO + CTO | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md); [debate-cfo.md](../../archive/2026-12/programa/debates/debate-cfo.md) |
| D-6 | Estado de G-FISC: `en progreso` (l.31, l.113, l.134) vs `abierto` (l.86, l.333) | resolvido: `abierto` (D-O3 §3, sem dossiê datado) | CEO + CFO | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) |
| D-7 | Catálogo: M13 aparece duas vezes (l.50 "Fiscal completo"; l.92 "Contabilidad, DIAN, NIIF"; nota do catálogo cita l.87) | resolvido: l.50 é canônica (D-O3 §5); l.92 é defeito de catálogo (LotFontes) | CEO | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) |
| D-8 | Emissor FE: NIT copropiedad default vs NIT administradora | pendente asesor (validação) | asesor + CEO | [acta CEO](../../archive/2026-12/programa/acta-milestone-g-fisc-ejecucion-ceo.md) H3 |
| D-9 | Folha eletrônica DIAN fora do sistema (apenas export de M39). | pendente CEO | CEO + CHRO | [debate-chro.md](../../archive/2026-12/programa/debates/debate-chro.md) |
| D-10 | PT certificado próprio fora do sistema até reavaliação em C4+. | pendente CEO | CEO + CTO | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| D-11 | Apresentação automática à DIAN (exógena e impostos) fora do sistema. | pendente CEO | CEO + asesor | [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) EX-1…EX-4; RN-12 |
| D-12 | Assessoria tributária automática fora do sistema. | pendente asesor | asesor + CEO | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| D-13 | Integração Siigo como fonte de dados (M47, spec separada). | pendente CEO | CEO + CMO | [debate-cmo.md](../../archive/2026-12/programa/debates/debate-cmo.md) |
| D-14 | OCR de faturas de fornecedor (M48, spec separada). | pendente CEO | CEO | Sección 14 de esta spec |
| D-15 | POS (OUT-6) fora do sistema. | pendente CEO | CEO | [integracion-dian-mapa-completo.md](../../engineering/integracion-dian-mapa-completo.md) |

### Objeções (C-n)

| ID | Objeção | Resposta no spec |
| --- | --- | --- |
| C-1 | PUC como constante no código aumenta custo por país. | PUC é `chart_of_accounts` por pacote (§5, §8). |
| C-2 | Duas interfaces de FE (judge D2 e multi-país) causam divergência. | D-2 pendente; spec usa `FiscalDocumentProvider`. |
| C-3 | Fechamento NIIF pode parecer certificado. | Marca obrigatória (RN-11, T-14). |
| C-4 | Numeração compartilhada entre copropriedades é incidente irreversível. | RN-3, T-3. |

---

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Emissor FE por caso: decisão vigente em RN-23 (cuota em cuenta de cobro; renda do condomínio e honorários da administradora em FE). PA-124 atualizado em 2026-12-14; parecer do asesor ainda pendente. | CEO + asesor | antes de C2 |
| Q-2 | Regime de documento soporte e tipos DIAN P0/P1. | asesor + contador | antes de C2b |
| Q-3 | Prazo legal de retenção de XML/PDF/CUFE (10 anos é fonte técnica). | asesor `[PENDENTE-ASESOR]` | antes de C2 |
| Q-8 | CUFE: fórmula (SHA-384 ou outra), ordem dos campos e tamanho. Anexo 1.9 lido até a p. 34: a seção 11.2 não está no texto acessível. SHA-384 aparece só na definição do CUDE para ApplicationResponse (§5.2.2). Campos obrigatórios completos também pendentes. | asesor `[PENDENTE-ASESOR]` / CTO | antes de C2 |
| Q-9 | Contingência: a Res. 165 não reproduz o art. 37; o prazo de 48 h vem do ET art. 616-1 (citado nos considerandos). Anexo 1.9 §12 não está no texto acessível. | asesor `[PENDENTE-ASESOR]` | antes de C2 |
| Q-10 | CUDE da nota crédito e débito: fórmula e campos (Anexo 1.9 §11.4 não lido). | asesor `[PENDENTE-ASESOR]` | antes de C2 |
| Q-4 | Calendário tributário e datas de exógena por tenant. | contador + asesor `[PENDENTE-ASESOR]` | antes de C5 |
| Q-5 | Limiar de saída do piloto ("<5 % movimentos fora do sistema", p. ex.). | CFO | antes de GA E4 |
| Q-6 | Revisor fiscal obrigatório por tenant. | CEO + asesor | antes de C5c |
| Q-7 | PT: nomes PT-A/PT-B, RFP enviado, shortlist assinado. | CEO + CFO | antes de G-FISC |
| Q-8 | Marco NIIF aplicável (grupo e PYMES) e PUC base. | asesor `[PENDENTE-ASESOR]` | antes de C5c |
| Q-9 | IDs conflitantes M21–M24 no catálogo (M24 fornecedores → M13). | CEO | antes de GA |
| Q-10 | Confirmar D-5 (ADR-003). | CEO + CTO | antes de C2 |
| Q-11 | Confirmar D-6 (G-FISC). | CEO + CFO | antes de C2 |
| Q-12 | PUC: mapeamento por copropiedade ou plano único por país. | CFO + contador | antes de C1 |
| Q-13 | Regra de fechamento e bloqueio diante da conciliação M35. | CFO | antes de C1 |
| Q-14 | Contingência DIAN e fila de retentativas. | PT + CTO | antes de C2 |
| Q-15 | Tarifa, base e `valid_from` de cada conceito de retenção (retención en la fuente, ReteIVA, ReteICA) com fonte legal. Hoje o repo não tem valor oficial; a tarifa é injetada por configuração. | asesor + contador `[PENDENTE-ASESOR]` | antes de C2 |
| Q-16 | Catálogo ICA: municípios atendidos, atividades e tarifa por município para cada copropriedade. | asesor + contador `[PENDENTE-ASESOR]` | antes de C2 |

---

## 13. Riscos

| ID | Risco | Mitigação |
| --- | --- | --- |
| R-1 | G-FISC sem RFP nem habilitação bloqueia C2 e GA E4. | Gate explícito (B-1); flag de produção (RN-6). |
| R-2 | Sem tabela contábil nem RLS, todo o perímetro depende de C1 e G-TENANT. | C1 primeiro; teste T-8. |
| R-3 | M13 duplicado no catálogo gera especificações divergentes. | D-7; esta spec como referência. |
| R-4 | Exógena e RADIAN dependem de habilitação DIAN; reescrita se o país mudar. | Pacote `CO`; núcleo neutro (§8). |
| R-5 | Numeração ou certificado compartilhado entre tenants é incidente irreversível. | RN-3, RN-14, T-3, T-8. |

---

## 14. Fora de escopo

- Folha eletrônica DIAN (D-9; apenas export de M39).
- PT certificado próprio (ADR-003, reavaliado em C4+; D-10).
- Apresentação automática à DIAN (exógena e impostos; D-11).
- Assessoria tributária automática (D-12).
- FE de outro país sem pacote completo e adaptador homologado, e fatura de país fora do pacote `CO` sem guarda ativa: proibidas nesta spec (D-3).
- Integração Siigo como fonte de dados (M47, spec separada; D-13).
- OCR de faturas de fornecedor (M48, spec separada; D-14).
- POS (OUT-6; D-15).

---

## 15. Backlog

| ID | Item | Depende de | Gate |
| --- | --- | --- | --- |
| M13-1 | Pacote `CO` (PUC, `jurisdiction_rule`, `source`, `asesor_legal`) e `chart_of_accounts` por coproperty | D-1, G-TENANT | E4 |
| M13-2 | `journal_entry` / `journal_line` com RLS, partida dobrada e idempotência (T-1, T-8, T-9) | M13-1 | E4 |
| M13-3 | `accounting_period` e fechamento com bloqueio (T-2) | M13-2, Q-13 | E4 |
| M13-4 | Numeração atômica `fiscal_resolution` e `fiscal_profile` (T-3) | D-8, G-FISC | C2 |
| M13-5 | `FiscalDocumentProvider` com adaptador PT, sandbox por coproperty e flag de produção (T-4, T-5, T-6, T-16) | D-2, Q-7, G-FISC | C2 |
| M13-6 | Nota de crédito e reversão (T-7) | M13-5 | C2 |
| M13-7 | Ingestão de fornecedor e RADIAN (C5a, C5b) | M24, M13-5 | C5 |
| M13-8 | Exógena pré-validada (T-15) e rascunho NIIF (T-14) | Q-4, Q-8, M13-3 | C5 |
| M13-9 | Catálogo de retenções: conceitos e tarifas em `jurisdiction_rule` com `source` (RN-28 a RN-30), catálogo ICA por município e consumo do motor em factura e cartera (T-17 a T-20) | Q-15, Q-16, M13-1 | C2 |
