---
modulo: M47
estado: planejado
completude: 5
dono: DB
prioridade: P2
---

# M47 Integração ERP contábil (Siigo e Helisa): especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Só fundação fiscal M13; sem amostra oficial nem sync. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `spec-only`. Jurisdição: `CO`. Não é parecer jurídico nem contábil: regra de PUC, NIIF, DIAN e formato de arquivo fica `[PENDENTE-ASESOR]` ou `[PENDENTE-CONTADOR]` até fonte verificada.

Estado de evidência (módulo): `spec-only`.
- Não existe código de integração com Siigo, Helisa ou outro ERP. Busca em `apps/api/src`, `apps/web/src`, `packages/contracts/src`: sem implementação.
- Produto atual é stub: `docs/product/modulo-integracion-contable-siigo-helisa-m47.md` (324 bytes).
- Modelo contábil planejado (não existente): `journal_*` com RLS em `docs/product/modulo-contabilidad-dian-niif.md:126`.

Preparação: `bloqueado`. Motivo: G-FISC (`en progreso`, `docs/programa/critico-consolidado.md:31`; `abierto` em `:86`), M13 (`M13-fiscal-contabilidad.md`) sem `journal_*` implementado, e D-1 a D-3 pendentes.

Papel no produto: M47 é a ponte entre o livro contábil de GestiaPH (M13) e os ERPs colombianos que as administradoras já usam, em duas direções: exportar período fechado e importar plano de contas e lançamentos. M47 não substitui o livro de M13; ele é um adaptador por país (ADR-017 e `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).

## 1. Escopo

Entra:
- Adaptador `AccountingExportAdapter` por provedor (`siigo`, `helisa`), por país (`CO`) e por tenant (`coproperty_id` ou `management_company_id`).
- Exportação de período fechado de M13 em arquivo, com hash reproduzível.
- Importação de plano de contas (PUC) e de lançamentos, com validação antes de qualquer escrita.
- Mapeamento de contas de GestiaPH para contas do ERP, versionado em `jurisdiction_rule` / pacote de país.

Não entra:
- Sincronização contínua e bidirecional em tempo real (fora do escopo; D-1, pendente CEO).
- Livro, DIAN e NIIF: M13 e `docs/product/modulo-contabilidad-dian-niif.md`.
- Emissão e envio de factura eletrônica e RADIAN: `docs/engineering/dian-radian-recepcion-fe.md`.
- Pagamento de qualquer natureza: M9 e M24.
- Leitura de OCR de factura de fornecedor: M48.
- Credenciais em repositório (proibido; ver RN-6).

Público: `accountant` (contador; cargo em M13), `admin_ph` (leitura de export), `revisor_fiscal` (leitura de trilha, via M34).

Épica do catálogo: E4 ext. (`docs/programa/catalogo-modulos.md:83`, DB-A). Gap: GAP-C01 (ver §2).

## 2. Bloqueios

| Gate | Estado | Efeito | Evidência |
| --- | --- | --- | --- |
| G-FISC | `en progreso` em `critico-consolidado.md:31`; `abierto` em `:86` | Bloqueia M47-5 (piloto) e qualquer export que dependa de sandbox DIAN | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| GAP-C01 | Gap de auditoria, sem linha própria na tabela de 2026-12-09 | Dono: Integrações (GAP-C01, DEC-2026-12-16-M47-M48-integracoes.md), com validação do contador. Bloqueia M47-1 | `docs/programa/auditoria-individual-modulos-personas.md` (L565) |
| M13 | `M13-fiscal-contabilidad.md` (spec); `journal_*` planejado, não implementado | Sem lançamentos reais, export não tem fonte. Bloqueia M47-2 e M47-4 | [M13](M13-fiscal-contabilidad.md); `docs/product/modulo-contabilidad-dian-niif.md:126` |
| M1 | Migração U32 (`docs/programa/catalogo-modulos.md:83`) | Versão do plano de contas e migração de dados do ERP dependem do módulo de migração | `docs/programa/catalogo-modulos.md:83` |
| G-TENANT | `en progreso` em `critico-consolidado.md:21` | Sem RLS validado, export de um tenant pode vazar | [schema.ts](../../../apps/api/src/db/schema.ts) |
| G-COMPLIANCE-AUDIT | `en progreso` em `critico-consolidado.md:79` | Import e export precisam de trilha append-only (RN-4) | [M34](M34-compliance.md) |
| D-3 | `pendente asesor` (§11) | Base legal e retenção de dado de terceiro exportado; até o parecer, export sem NIT de pessoa natural | §11; DEC-2026-12-16-M47-M48-integracoes.md |

Sem formato de arquivo validado com o ERP, M47 não passa de `spec-only`. Amostra oficial do Siigo e da Helisa não está no repositório (ver Q-1).

## 3. Atores, permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ leitura` somente leitura; `AP` vira `ApprovalRequest`.

| Ação | accountant | admin_ph | presidente_consejo | tesorero_consejo | revisor_fiscal | agente de contabilidade | copropietário | residente |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Configurar adaptador (provedor, credencial no vault) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar período fechado | ✔ | ✔ leitura do arquivo | ✖ | ✖ | ✔ leitura | ✔ prepara, não envia | ✖ | ✖ |
| Importar plano de contas (dry-run) | ✔ | ✖ | ✖ | ✖ | ✖ | ✔ prepara | ✖ | ✖ |
| Importar plano de contas (aplicar) | ✔ (com `AP`) | ✖ | ✔ aprova `AP` | ✖ | ✖ | ✖ | ✖ | ✖ |
| Importar lançamentos (aplicar) | ✔ (com `AP`) | ✖ | ✔ aprova `AP` | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver trilha de import e export (M34) | ✔ | ✖ | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ |
| Alterar mapeamento de contas | ✔ (com `AP`) | ✖ | ✔ aprova `AP` | ✖ | ✖ | ✖ | ✖ | ✖ |

Regras de papel:
- Quem configura o adaptador não aprova a importação que ele mesmo preparou (M52 RN-15, `403 segregation_of_duties`).
- Agente de contabilidade prepara dry-run, relatório de divergência e rascunho de mapeamento. Não aplica import e não exporta para terceiros (ADR-019 §2; RN-7).
- Cargos e mandato de agente são cadastrados em M52 (§3.1 e §4.4); aqui só se referencia.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Contador | export/import sem retrabalho | configurar adaptador, exportar período fechado, importar com AP | credencial no vault, dry-run antes de aplicar | trilha import/export | configuração e aplicação com AP | — | — |
| Presidente_consejo | importação autorizada | aprovar AP de import/mapeamento | não aprovar o que preparou (segregação) | AP pendente | aprovação AP | — | rejeitar AP |
| Admin_ph | arquivo do período | leitura do arquivo exportado | não configurar adaptador | arquivo exportado | — | — | — |
| Revisor_fiscal/tesorero | trilha auditável | leitura de export/trilha (M34) | — | trilha e arquivo | — | honorários fora do app (D20) | apontar divergência |
| Siigo/Helisa (ERP) | receber período fechado | — | formato e hash reproduzível | arquivo do tenant | — | licença do ERP fora da cota | via contador |
| Agente de contabilidade | preparar dry-run | preparar export/divergência/mapeamento | não aplica import nem envia a terceiro (RN-7) | dados asignados | propõe | — | — |
| Residente/copropietario | — | nenhum acesso ao ERP | — | nada | — | cota (M8/M9) | PQRS/SAC |
| Plataforma (GestiaPH) | adaptador por provedor/país/tenant | — | mapeamento versionado, sem `if country` no núcleo | métricas de export | — | custo da operação | — |

## 4. Histórias e regras de negócio

US-1: Como `accountant`, exporto o período fechado do conjunto no formato do ERP, para migrar ou conciliar sem redigitar.
- RN-1: export só de período com status `closed` em M13. Período aberto: `409 period_not_closed`. Fonte: [M13](M13-fiscal-contabilidad.md).
- RN-2: mesmo período, mesma versão de mapeamento e mesmo pacote de país geram o mesmo hash (`file_hash`). Fonte: teste planejado (§10 T-3).

US-2: Como `accountant`, importo o plano de contas do ERP com validação, para não carregar conta inválida.
- RN-3: import em dois passos: dry-run (sem escrita) e aplicação (com `ApprovalRequest`). Erro de conta fora da PUC aplicada no pacote: `422 invalid_puc_account`. Lista de contas válidas vem do pacote de país, não de constante. Fonte: `docs/architecture/multi-pais-nucleo-y-adaptadores.md` (regra como dado).
- RN-4: lote já importado (mesmo `coproperty_id` e mesmo `file_hash`) é rejeitado sem escrita: `409 duplicate_batch`. Fonte: teste planejado T-2.

US-3: Como `accountant`, importo lançamentos, para trazer histórico do ERP ao livro de M13.
- RN-5: lançamento que não fecha (débito ≠ crédito) é rejeitado em bloco: `422 unbalanced_entry`. Lote com erro não é aplicado parcialmente.

US-4: Como `accountant`, o ERP é só adaptador: GestiaPH é a fonte da verdade do período fechado após import.
- RN-6: credencial do ERP fica no vault por tenant (ADR-017), nunca em arquivo do repositório nem em log. Não se repete valor de segredo em spec, teste ou evento.
- RN-7: escrita no livro (M13) e chamada externa de envio são de humano com `AP`. Fonte: [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §2, §3.

US-5: Como `admin_ph`, vejo que o export existe e seu hash, sem ver lançamento individual de terceiros.
- RN-8: `admin_ph` vê metadados do export (período, hash, status). Não vê linha de lançamento com NIT de pessoa natural. Fonte: Ley 1581 `[PENDENTE-ASESOR]` (Q-2); M53 §4.6 (resumo sem nome e sem valor).

Regras transversais:
- RN-9: `country_code` obrigatório em `ledger_export_run`, `ledger_import_batch` e `chart_account_map`. Fonte: [M52](M52-equipo-operativo.md) RN-12.
- RN-10: moeda e formato numérico vêm do pacote de país (`currency_code`, separador decimal e de milhar). Nenhum valor é assumido como COP ou como `,` universal. Fonte: `docs/architecture/multi-pais-nucleo-y-adaptadores.md`.
- RN-11: NIT é identificador do país. Validação de dígito de verificação pertence ao adaptador de CO (`DocumentIdentityValidator`), não ao núcleo.
- RN-12: dados de fornecedor exportados não saem do tenant como agregado por `tax_id` (regra R-A4 do mapa §5A, `docs/programa/mapa-superficies-fraude.md`).

## 5. Modelo de dados

Proposta de engenharia. Tabelas planejadas, não existentes. Todas com `coproperty_id` ou `management_company_id` (chave de tenant, RLS por `app.coproperty_id` / `app.management_company_id`, `apps/api/src/db/schema.ts`).

| Tabela | Campo | Tipo | Nulo | PII | Tenant key | country_code | Índices / unicidade / idempotência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ledger_export_run` | id | uuid | não | não | — | — | PK |
| | coproperty_id | uuid | não | não | sim | — | índice (coproperty_id, period) |
| | country_code | char(2) | não | não | — | sim | RN-9 |
| | adapter | text enum | não | não | — | — | `siigo`, `helisa` |
| | period | text | não | não | — | — | `YYYY-MM`; não aberto (RN-1) |
| | status | text enum | não | não | — | — | `queued`, `running`, `completed`, `failed` |
| | file_hash | text (sha256) | sim | não | — | — | unique (coproperty_id, adapter, period, mapping_version) (RN-2) |
| | mapping_version | text | não | não | — | — | versão do `chart_account_map` |
| | created_by | uuid | não | sim | — | — | FK `person(id)` |
| `ledger_import_batch` | id | uuid | não | não | — | — | PK |
| | coproperty_id | uuid | não | não | sim | — | unique (coproperty_id, file_hash) (RN-4) |
| | country_code | char(2) | não | não | — | sim | RN-9 |
| | source_system | text enum | não | não | — | — | `siigo`, `helisa` |
| | file_hash | text (sha256) | não | não | — | — | |
| | status | text enum | não | não | — | — | `dry_run`, `pending_approval`, `applied`, `rejected` |
| | rows_total / rows_rejected | integer | não | não | — | — | |
| | approval_request_id | uuid | sim | não | — | — | FK `approval_request(id)` (ADR-019 §2) |
| `chart_account_map` | id | uuid | não | não | — | — | PK |
| | coproperty_id | uuid | não | não | sim | — | |
| | country_code | char(2) | não | não | — | sim | RN-9 |
| | pack_version | text | não | não | — | — | versão do pacote de país |
| | source_account_code | text | não | não | — | — | código do ERP |
| | target_account_code | text | não | não | — | — | código do pacote de PUC (dado, não constante) |
| | | | | | | | unique (coproperty_id, pack_version, source_account_code) |

Dado de PII: campos `created_by` e linhas de lançamento importadas podem conter NIT de pessoa natural. Não há coluna de texto livre de PII nessas tabelas. Retenção e criptografia: §8 e Q-2.

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/ledger/exports` | accountant | `adapter`, `period`, `Idempotency-Key` | 202 `ledger_export_run` | 403 `forbidden_role`; 409 `period_not_closed` (RN-1); 409 `duplicate_export` |
| GET | `/v1/ledger/exports/:id` | accountant, admin_ph (metadados), revisor_fiscal | — | 200 `ledger_export_run` | 403 `forbidden_role`; 404 |
| POST | `/v1/ledger/imports` | accountant | arquivo, `adapter`, `mode` (`dry_run`/`apply`), `Idempotency-Key` | 201 `ledger_import_batch` | 403 `forbidden_role`; 409 `duplicate_batch` (RN-4); 422 `invalid_puc_account` (RN-3); 422 `unbalanced_entry` (RN-5); 409 `segregation_of_duties` (RN-7 e M52 RN-15) |
| POST | `/v1/ledger/imports/:id/approve` | presidente_consejo, accountant (outro) | `approval_request_id` | 200 `ledger_import_batch` | 403 `segregation_of_duties`; 409 `already_applied` |
| PUT | `/v1/ledger/chart-account-maps/:id` | accountant (com `AP`) | `target_account_code` | 200 `chart_account_map` | 403 `segregation_of_duties`; 422 `invalid_puc_account` |

Regras de API:
- `Idempotency-Key` obrigatória em import (escrita no livro) e em export (evita dois arquivos com mesmo período). Fonte: formato do repo (`docs/specs/modulos/M8-cartera.md`, D-5).
- Erro segue `{ error: { code, message_es_co } }`. Exemplo: `message_es_co: "La cuenta no existe en el plan de cuentas del país configurado."`
- Upload: arquivo com tamanho máximo pendente (Q-3); nenhum valor fixado aqui.

## 7. Eventos

| Evento | Produtor | Consumidores | Campos | Entrega |
| --- | --- | --- | --- | --- |
| `ledger.export.completed` | M47 | M34 (trilha), M13 (metadados) | `export_id`, `coproperty_id`, `period`, `file_hash`, `country_code` | outbox |
| `ledger.import.dry_run.completed` | M47 | accountant (notificação via M6) | `batch_id`, `rows_total`, `rows_rejected` | outbox |
| `ledger.import.applied` | M47 | M13 (livro), M34 | `batch_id`, `coproperty_id`, `country_code` | outbox |
| `ledger.chart_map.changed` | M47 | M13, M34 | `map_id`, `pack_version`, `actor_id` | outbox |

Os eventos não carregam linha de lançamento nem NIT. Apenas identificadores e hash.

## 8. Requisitos não funcionais

- Retenção: export e lote de import com prazo `[PENDENTE-ASESOR]` (Q-2; Ley 1581 e prazo contábil). Sem valor fixado.
- Auditoria: trilha append-only de export, import e troca de mapeamento (G-COMPLIANCE-AUDIT). Export de trilha via M34.
- Segurança: credenciais no vault por tenant (ADR-017, RN-6). Upload com verificação de tipo e tamanho; não executar conteúdo do arquivo.
- Tempo: `America/Bogota` em período, data de lançamento e carimbos da trilha.
- Idioma: corpo em pt-BR; UI em es-CO. Textos de UI: "Exportar período", "Importar plano de cuentas", "Vista previa (dry-run)", "Pendiente de aprobación". Termo de administração: "administradora", nunca "síndico".
- Moeda e formatos: `currency_code`, separador decimal e de milhar e formato de data vêm do pacote de país (RN-10). Para CO, o formato exigido pelo ERP é Q-1 e D-2.
- Reprodutibilidade: mesmo período, mesmo mapeamento e mesma versão de pacote geram o mesmo `file_hash` (RN-2).

## 9. Estado real no repo

- Nenhum adaptador, rota, tabela ou teste de Siigo, Helisa ou ERP genérico (busca em `apps/api/src`, `apps/web/src`, `packages/contracts/src`).
- `apps/api/src/db/schema.ts`: tabelas de tenant (`management_companies`, `coproperties`, `memberships`); sem entidade contábil.
- `docs/product/modulo-contabilidad-dian-niif.md:126`: `journal_*` planejado, não implementado.
- `docs/product/modulo-integracion-contable-siigo-helisa-m47.md`: stub de 324 bytes.
- Não há amostra oficial de arquivo Siigo ou Helisa no repositório. Qualquer formato citado é `[INFERÊNCIA]` até amostra do fornecedor (Q-1).

## 10. Testes

| ID | Tipo | Cenário | Cobre |
| --- | --- | --- | --- |
| T-1 | unidade | Plano de contas com conta fora da PUC do pacote → `422 invalid_puc_account`; nenhuma linha escrita | US-2, RN-3 |
| T-2 | integração | Import do mesmo `file_hash` duas vezes → `409 duplicate_batch`; segunda execução não escreve | US-2, RN-4 |
| T-3 | integração | Export do mesmo período fechado duas vezes → mesmo `file_hash` | US-1, RN-2 |
| T-4 | integração | Export de período aberto → `409 period_not_closed` | US-1, RN-1 |
| T-5 | integração | Import com um lançamento desbalanceado → `422 unbalanced_entry`; lote inteiro rejeitado (nenhum lançamento aplicado) | US-3, RN-5 |
| T-6 | integração | Quem configurou o adaptador tenta aprovar o próprio import → `403 segregation_of_duties` | §3, M52 RN-15 |
| T-7 | integração | Tenant A não lê export nem import do tenant B (RLS) | RN-12, G-TENANT |
| T-8 | unidade | Payload de `admin_ph` não contém linha de lançamento nem NIT de pessoa natural | RN-8 |
| T-9 | unidade | Agente de contabilidade tenta `apply` → `403 human_only_action`; cria `ApprovalRequest` | US-4, RN-7 |
| T-10 | integração | Dry-run de import não escreve nenhuma linha; `apply` sem `ApprovalRequest` aprovado é recusado. Defeito: import aplicado sem passar pelo dry-run e sem aprovação | RN-3 |
| T-11 | unidade | Credencial do ERP não aparece em arquivo do repositório, em log nem em payload de evento. Defeito: segredo vazado | RN-6, D-6 |
| T-12 | integração | `ledger_export_run`, `ledger_import_batch` e `chart_account_map` sem `country_code` são recusados. Defeito: registro sem país | RN-9, M52 RN-12 |
| T-13 | unidade | Separador decimal e moeda do export vêm do pacote de país, sem valor fixo de COP ou de `,`. Defeito: formato numérico fixo no código | RN-10 |
| T-14 | integração | NIT com dígito de verificação inválido não entra no export: o adaptador CO recusa com `422 nit_invalid`. Defeito: NIT inválido exportado | RN-11 |
| T-15 | integração | Resumo de fornecedor por `tax_id` só existe dentro do tenant; export de outro tenant não traz agregado. Defeito: fuga de dado de fornecedor entre tenants | RN-12 |

Os testes dependem de M13 (período fechado, lançamentos), de pacote de país com PUC como dado e de fixtures marcadas `fixture`. Nenhum teste usa credencial real.

## 11. Debate e decisões

Debate: simulação de 15 papéis, não aprovação. Papel sem fonte: `[INFERÊNCIA]`. Não substitui decisão do CEO nem parecer do contador ou do asesor.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Piloto de export e import; sincronização viva fora do escopo (D-1) | Escopo crescer para sincronização bidirecional | D-1 fechado |
| CTO | Adaptador por país, sem constante de PUC no código | Acoplar ao ERP | RN-3, RN-10 e `multi-pais` |
| SD | Dry-run antes de aplicar; hash reproduzível | Import parcial | T-5 e T-3 |
| SA | Tenant separado em export e import | Vazamento de dado de fornecedor | T-7; RN-12 |
| DP | NIT de pessoa natural é dado pessoal; export sem linha individual | Ley 1581 | RN-8; Q-2 |
| CPO | Migração do ERP é o caso de uso mais valioso para a administradora | Piloto sem formato validado | Q-1; D-2 |
| CFO | Export só de período fechado; import com aprovação humana | Lançamento sem conferência | RN-1; RN-7 |
| COO | Contador prepara; presidente aprova import | Atraso na migração | `ApprovalRequest` com prazo (ADR-019 §2) |
| CMO | Sem comunicação ao residente em M47 | [INFERÊNCIA] Nenhum | — |
| CHRO | Cargo de agente de contabilidade em M52; mandato escrito | Agente sem mandato | M52 §4.4; D-17 de M52 |
| CCO | Sem integração de canal; export é arquivo | [INFERÊNCIA] Nenhum | — |
| CCS | Sem atendimento direto; dúvida de migração vai ao contador | [INFERÊNCIA] Suporte sem contexto | Canal em M33 |
| CSO | Trilha append-only; credencial no vault | Credencial em repositório | RN-6; G-COMPLIANCE-AUDIT |
| Legal | Base legal de dados de terceiros e retenção `[PENDENTE-ASESOR]` | Dado sem base legal | Q-2; D-3 |
| Crítico | Sem amostra do ERP e sem dono de GAP-C01, M47 não passa de stub | Integração construída sobre formato inventado | C-1, D-2 |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Escopo do piloto: export de período fechado e import com dry-run; sincronização viva fora do escopo do módulo (dono: CEO) | Este documento; catálogo (`catalogo-modulos.md:83`, E4 ext.) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): piloto com export de período fechado e import com dry-run; sincronização viva fora: escopo mínimo e reversível |
| D-2 | Formato de arquivo Siigo e Helisa (campos, separadores, codificação) e dono de GAP-C01 | GAP-C01; Q-1 | `aceita` (Carlos, 16/12: (a), export em arquivo; DEC-2026-12-16-M47-M48-integracoes.md) |
| D-3 | Base legal e retenção de dado de terceiros exportado ao ERP (NIT de pessoa natural) | Ley 1581; M10 Q-9 (padrão de retenção) | pendente asesor |
| D-4 | Versão do plano de contas do pacote CO e migração de dados (M1 U32) | `catalogo-modulos.md:83`; M13 | `aceita` (Carlos, 16/12: (a), versão fixa; DEC-2026-12-16-M47-M48-integracoes.md) |
| D-5 | Agente de contabilidade: apenas preparação; aplicação e exportação para terceiro exigem `ApprovalRequest` | ADR-019 §2, §3 | aceita |
| D-6 | Credenciais do ERP no vault por tenant, sem arquivo no repositório | ADR-017 | aceita |
| D-7 | ERPs além de Siigo e Helisa fora do escopo deste módulo; novo provedor exige adaptador e decisão de produto (dono: CEO) | ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): outros ERPs fora; novo provedor exige adaptador e decisão de produto: escopo |
| D-8 | Brasil fora do sistema (D-O1); GestiaPH opera somente CO neste módulo (dono: CEO) | README, seção Jurisdição (multi-país); D-O1 | aceita |

Objeções do Crítico (C-n):

| ID | Objeção | Mitigação | Teste |
| --- | --- | --- | --- |
| C-1 | Integração construída sobre formato inventado | D-2; amostra oficial antes de M47-1 | T-1 |
| C-2 | Import parcial deixa livro inconsistente | RN-5: lote inteiro rejeitado | T-5 |
| C-3 | Mesmo usuário configura e aprova import (fraude de lançamento) | RN-7; M52 RN-15 | T-6 |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é o formato de arquivo de exportação e importação do Siigo e da Helisa (campos, separador decimal, codificação, cabeçalho), conforme amostra oficial do fornecedor? | CPO com contador parceiro | antes de M47-1 |
| Q-2 | Qual base legal e prazo de retenção se aplicam a NIT de pessoa natural e a lançamento exportado para ERP externo (Ley 1581)? | Legal (asesor CO) | antes de M47-3 |
| Q-3 | Qual é o tamanho máximo de arquivo de import aceitável para o contador? | CTO com contador | antes de M47-3 |
| Q-4 | Quem é o dono de GAP-C01 (validação de formato com o contador) e em que prazo? | CEO | antes de M47-1 |

## 13. Riscos e dependências

| Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- |
| Formato Siigo ou Helisa mudar sem aviso | média | alto | Versão de adaptador; teste de contrato com amostra (Q-1) |
| Import parcial inconsistente (C-2) | média | alto | RN-5; T-5 |
| Dado de terceiro exportado sem base legal (Legal) | média | alto | D-3; RN-8 |
| Credencial de ERP vazada em log ou repositório | baixa | alto | RN-6; vault |
| Integração depende de G-FISC e não entra no piloto | alta | médio | D-1; M47-5 bloqueado |

## 14. Fora de escopo

- Sincronização contínua e bidirecional com Siigo ou Helisa (D-1, pendente CEO).
- ERPs além de Siigo e Helisa (D-7, pendente CEO).
- Brasil: nenhum campo, regra ou integração BR (D-O1, aceita).

## Jurisdição (multi-país)

- **Colômbia (CO), específico:** PUC colombiano (dado do pacote CO, nunca constante no núcleo); NIIF e DIAN (M13 e ADR-003); NIT com validação de dígito no adaptador CO (`DocumentIdentityValidator`); Ley 1581 (dado de terceiros, Q-2); `America/Bogota`; `es-CO`; COP como `currency_code` do pacote de país, não assumido como universal.
- **Reaproveitável (núcleo neutro):** adaptador por provedor, dry-run e aprovação humana, hash reproduzível, eventos e trilha. Regra de PUC e formato de arquivo entram como dado de pacote de país (`docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- **Brasil:** fora do sistema (D-O1). Nenhum campo, regra ou integração BR.
- Nenhum valor de PUC, formato, prazo ou alíquota é assumido como universal.

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M47-1 | E4 ext. | Completar formatos Siigo e Helisa com amostra oficial; dono de GAP-C01 | GAP-C01; Q-1; Q-4 |
| M47-2 | E4 ext. | Export de PUC (plano de contas) por pacote CO, com `chart_account_map` | M13-1; D-4; M1 U32 |
| M47-3 | E4 ext. | Import com dry-run, validação e aprovação humana | M47-2; D-2; Q-3 |
| M47-4 | E4 ext. | Export de lançamentos de período fechado, com hash reproduzível | M13-2; G-COMPLIANCE-AUDIT |
| M47-5 | E4 ext. | Piloto com ERP em conjunto real | M13 sandbox DIAN; G-FISC; D-1 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-1/RN-2 (T-3/T-4):** export só de período `closed` em M13 (aberto → 409 `period_not_closed`); repetir o export do mesmo período, mapeamento e pacote de país gera o mesmo `file_hash`, sem arquivo duplicado (idempotência).
- [ ] **US-2/RN-3/RN-4 (T-1/T-2):** import de plano de contas é em dois passos — dry-run sem escrita e aplicação só com `ApprovalRequest` aprovada; conta fora da PUC do pacote retorna 422 `invalid_puc_account` e lote com mesmo `file_hash` no tenant retorna 409 `duplicate_batch`, ambos sem escrever nenhuma linha.
- [ ] **US-3/RN-5 (T-5):** lote com lançamento desbalanceado (débito ≠ crédito) retorna 422 `unbalanced_entry` e é rejeitado em bloco; nenhum lançamento do lote é aplicado parcialmente ao livro de M13.
- [ ] **US-4/RN-6/RN-7 (T-9):** credencial do ERP vive só no vault por tenant (nunca em repo, log, evento ou spec); agente de contabilidade prepara dry-run/divergência/mapeamento, mas aplicar import ou enviar ao ERP é humano com `AP` — tentativa direta retorna 403 `human_only_action`.
- [ ] **Cross-role — US-5/RN-8 (T-8):** `accountant` configura adaptador e exporta; `presidente_consejo` aprova o `AP` sem aprovar o que ele mesmo preparou (T-6, 403 `segregation_of_duties`); `admin_ph` vê só metadados (período, hash, status), sem linha de lançamento nem NIT de pessoa natural; `tesorero_consejo`/`revisor_fiscal` só leitura de arquivo/trilha (M34); `residente`/`copropietario` recebem 403 em todo o módulo.
- [ ] **RLS regra C (RN-9–RN-12/T-7):** `ledger_export_run`, `ledger_import_batch` e `chart_account_map` nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY`, policy `TO gestiaph_app` (nunca `TO public`) e `country_code` obrigatório; tenant A não lê export, import nem mapeamento do tenant B (404), e nenhum agregado por `tax_id` sai do tenant.
- [ ] **Seed demo es-CO:** período fechado fictício em COP com plano de contas CO marcado `fixture`, amostras Siigo e Helisa marcadas como fixture (sem credencial real), NIT fictício com dígito de verificação válido no adaptador CO e usuários `accountant`, `presidente_consejo`, `admin_ph` e `revisor_fiscal` com textos de UI em es-CO.
- [ ] **Verificação D20:** o export/import não movimenta dinheiro — cota do residente segue em M8/M9, honorários de `revisor_fiscal`/`accountant` e a licença do ERP ficam fora do app e fora da cota, sem retenção sobre valor de terceiro.
