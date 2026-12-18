---
modulo: M55
estado: auditado
completude: 100
dono: DB
prioridade: P1
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["management_companies", "memberships"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M55 Gestão de Comissões: especificação técnica

> **D20 (2026-12-12):** Condomínio administration fees and charges are collected exclusively via the platform; third-party wages, domestic staff, or direct contractor payments are never routed through the app (processed out-of-band via Nequi/Daviplata/Bre-B/bank transfers with receipt acknowledgment). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D20].

> **D22 (2026-12-13):** Comissão de insumo só fatura declarada plataforma→fornecedor (declarada ao consejo), nunca retenção/split sobre pagamento/CxP do condomínio, 0% sobre contrato recorrente, faixa 2–5% a testar (D-MKT-1 aberta). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **D25 (2026-12-13):** Ocupação é módulo novo M79 (não expandir M1+M18). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **D-O3 (ADR accepted > catálogo):** O catálogo de módulos aceita a especificação quando cumpre fronteiras técnicas (RLS, gates, frontmatter). M55 entrou via gate de numeração auto-atribuída (M41, M54-M58, M66-M71, M75).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). Gestão completa de comissões de insumo e taxa de condomínio, com rastreamento de declaratoriações, repasses ao consejo e regras de fatia por classe de residente. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, COP, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planejado):
- Catálogo completo de todas as comissões de insumo e taxas de condomínio cobradas no sistema.
- Registro de `declaratoria_comissao` (declaração de comissão): `tipo` (ex.: `INSUMO`, `TAXA_CONDOMINIAL`, `PENA_LATE`), `valor` (em `amount_minor`, centavos COP), `data_declaracao`, `status` (`DECLARADA`, `PAGA`, `CONTESTADA`, `ANULADA`), `coproperty_id` (link ao conjunto).
- Relacionamento de cada comissão a um `fornecedor` (M24) ou a um serviço de condomínio.
- Regra de fiação: comissão de insumo fatura declarada `plataforma→fornecedor` (D22), nunca retenção/split sobre pagamento/CxP do condomínio.
- Faixa de fatia: 2–5% sobre valores declarados (configurável por `country_code`, D-MKT-1 aberta).
- Controle de `data_desligamento` quando comissão é anulada ou contestada.
- Integração com `country_code` (`CO` = Colombia, com campos específicos de jurisdição; também `CL`, `AR`, etc. como dado, não constante de código).
- Audit trail completo em `access_audit_log` para todas as operações de CRUD.
- Relacionamento many-to-many: múltiplas comissões por condomínio; uma comissão pode servir a múltiplos condomínios.

Não entra nesta spec:
- Cálculo de taxas condominiais base (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Pagamento direto de comissão ao residente (fora do escopo; D22).
- Split sobre pagamento/CxP do condomínio (D22, 0%).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesoureiro, secretario), `contador` (accountant).

    40|Público e atores: ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M55 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` é pré-requisito para listagem e CRUD de comissões. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/platform/*` afetam gestão de comissões. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para CRUD de comissões. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de declarações e retenção por Ley 1581 (Q-3). | Legal |

    50|Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente` e demais papéis do M2. Sem role específica de gestão de comissões ainda.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-gestao-comissoes.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | comissões | CRUD completa de comissões; impersonação auditada. |
| `director` (existente) | comissões | Leitura e atualização de dados de comissão; sem exclusão. |
| `admin_ph` (existente) | comissões | Cadastro de nova comissão; validação de declaração. |
| `conselho` (existente) | fiscalização | Leitura de catálogo de comissões; sem alteração. |
| `accountant` (existente) | comissões | Visualização de relatórios de comissão; sem alteração direta. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar comissões e taxas do conjunto | cadastro no director, atualizar ao mudar | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização de comissões | dashboard de comissões | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | ver comissões do seu conjunto | informar-se sobre taxa e fatia | — | status da comissão (via ticket/SAC) | — | cota que financia o serviço (D20) | — |
| Fornecedor (M24) | receber comissão declarada plataforma→fornecedor | pagamento dentro da faixa 2–5% | emitir fatura compatível com declaração | contrato com plataforma | — | — | contestar fatia não declarada |
| Plataforma GestiaPH | catálogo estruturado, RLS por escopo | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (admin_ph): Como administradora, quero cadastrar a declaração de comissão de insumo do meu conjunto, para declarar a fatia ao consejo.
- US-2 (director): Como director, quero ver o relatório de todas as comissões declaradas, para fiscalizar e atribuir condomínios.
- US-3 (conselho): Como consejero, quero filtrar comissões por status (`DECLARADA`, `PAGA`, `CONTESTADA`, `ANULADA`), para auditar o catálogo.
- US-4 (accountant): Como accountant, quero visualizar relatórios de comissão por conjunto, para conciliar com M24.

Regras de negócio:
- M55-R001 (RN-1): Apenas `admin_ph` ou `platform_operator` podem criar nova declaração de comissão. Fonte: política de acesso.
- M55-R002 (RN-2): A faixa de comissão de insumo é de 2–5% sobre o valor declarado, configurável por `country_code`. Fonte: D22, D-MKT-1 aberta.
- M55-R003 (RN-3): Comissão de insumo fatura declarada `plataforma→fornecedor` (M24), nunca retenção/split sobre pagamento/CxP do condomínio (D22). Fonte: regra de fiação.
- M55-R004 (RN-4): Quando uma comissão é contestada ou anulada, o status muda para `CONTESTADA`/`ANULADA` e o repasse é bloqueado até resolução. Fonte: política de governança.
- M55-R005 (RN-5): Alteração de dados da comissão requer auditoría em `access_audit_log` com `country_code` obrigatório. Fonte: trilha de auditoría.

## 5. Modelo de dados

Tabela `declaratoria_comissao` (nova, com RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `tipo` | enum(`INSUMO`, `TAXA_CONDOMINIAL`, `PENA_LATE`) | não | não | — | input admin_ph |
| `valor` | bigint | não | não | — | input admin_ph (centavos COP, `amount_minor`) |
| `data_declaracao` | date | não | não | — | input admin_ph |
| `status` | enum(`DECLARADA`, `PAGA`, `CONTESTADA`, `ANULADA`) | não | não | default: `DECLARADA` | trigger |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `fornecedor_id` | uuid | sim | sim | FK a M24 (opcional) | input admin_ph |
| `data_desligamento` | timestamptz | sim | não | null quando `ATIVA` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada declaração de comissão pertence a um `coproperty_id` específico.

Índices: `(tipo)`, `(status)`, `(country_code)`, `(fornecedor_id)`.

    70|Seed es-CO (2 declarações): «Conjunto Residencial Los Cedros» (Bogotá) com comissão `INSUMO` valor 50000 centavos COP (500.000 COP, 10%) declarada em 2026-12-10 e status `DECLARADA`, vinculada ao fornecedor M24-01; «Conjunto Residencial Altos del Río» (Medellín) com comissão `TAXA_CONDOMINIAL` valor 30000 centavos COP (300.000 COP, 5%) declarada em 2026-12-10 e status `DECLARADA`, sem fornecedor direto.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/declaratorias-comissoes` | L1/L2 conforme escopo | query: `status?`, `tipo?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/declaratorias-comissoes` | `admin_ph`, `platform_operator` | `{tipo, valor, data_declaracao, ..., fornecedor_id?}` | declaração criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/declaratorias-comissoes/:id` | conforme escopo | — | declaração por ID | 404 `not_found`; 403 |
| PUT | `/v1/declaratorias-comissoes/:id` | `admin_ph`, `platform_operator` | `{tipo, valor, ...}` | declaração atualizada | 404; 400; 403 |
| DELETE | `/v1/declaratorias-comissoes/:id` | `admin_ph`, `platform_operator` | — | declaração removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para comissões. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Já existe uma declaração de comissão com este tipo e valor para este conjunto.` |
| Erro `400 invalid_data` | `Dados inválidos. Verifique tipo, valor e formato da declaração.` |
| Sucesso criação | `Declaração de comissão criada com sucesso.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `comissao.criada` (comissao_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `comissao.atualizada` (comissao_id, campos_alterados, `coproperty_id`, `request_id`, `occurred_at`)
- `comissao.status_changed` (comissao_id, status_anterior, status_novo, `coproperty_id`, `request_id`, `occurred_at`)
- `comissao.cancelada` (comissao_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `access.comissao_crud.v1` (comissao_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M2 memberships: nova declaração pode ser vinculada a novos `management_company_id`s via migration separada.
- M24 vendors: comissão vinculada a `fornecedor_id` (M24) via FK.
- M53 anti-fraude: cadastro de nova comissão herda controles M53-9 e M53-11 (PII, certificado).
- M60 faturamento: comissão vinculada à fatura do condomínio (M60-1).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `valor` e `faixa 2–5%` são obrigatórios; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato valor | `amount_minor` em centavos COP; conversão para display por `country_code` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Validação de faixa | 2–5% configurável por `country_code` (D-MKT-1 aberta) | mecanismo genérico por `country_code` |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de faixa 2–5% por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `accountant` read-only relatórios.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M53 para M59 (M55-M58 não existiam).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `declaratoria_comissao`, APIs `/v1/declaratorias-comissoes*`, roles específicas, seeds es-CO.

    80|

## 10. Critérios de aceite e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M55-AC001 | M55-R001, M55-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar declaração de comissão via `/v1/declaratorias-comissoes` por `admin_ph` | 201; faixa 2–5%; 409 se declaração duplicada no mesmo conjunto | `bun test apps/api/src/tenant/declaratorias-comissoes.test.ts` | exit 0 |
| M55-AC002 | M55-R003 | mesma seed | fixture | criar comissão com valor fora da faixa 2–5% | 400 `invalid_data`; fora da faixa permitida | same command | exit 0 |
| M55-AC003 | M55-R004 | mesma seed | fixture | contestar/anular comissão | status `CONTESTADA`/`ANULADA`; repasse bloqueado | same command | exit 0 |
| M55-AC004 | M55-R005 | mesma seed | fixture | alterar dado de comissão | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-58 | Estrutura de tabela `declaratoria_comissao` com RLS por `coproperty_id` | M55 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-59 | Apenas `admin_ph` e `platform_operator` criam declaração de comissão | M55 §4 | applied (política de acesso) |
| D-60 | Faixa de comissão 2–5% configurável por `country_code` (D22, D-MKT-1 aberta) | M55 §4 | applied (regra de negócio) |
| D-61 | Soft delete: `status` → `ANULADA`, mantém histórico; não remoção física | M55 §5 | applied (política de gestão) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M55-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`declaratoria_comissao`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M55-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M55-Q02 (Q-2) | Qual o fluxo exato de validação de faixa 2–5% (emissores, prazos)? Fonte: M55-R003 "vigência e emissor reconhecido". | a definir (sem dono na spec) | M55-R003; M55-AC002 | validação automática via serviço externo ou certificado auto-contido; texto provisório | — (sem fonte para recomendação) |
| M55-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para gestão de comissões? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M55-AC003 | `conselho` somente leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M55-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M55 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M55-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M55-M58 não registrados, salto M53→M59. Registrar como M55-M58 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de comissões (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de comissões (G-PLATFORM-ADMIN aberto é bloqueador).
4. Validação de faixa 2–5% sem serviço externo: risco de bloqueio se configuração inadequada; fallback para regra automática mitiga.
5. Retenção Habeas Data em dados de declaração e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Cálculo de taxas condominiais base (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Pagamento direto de comissão ao residente (fora do escopo; D22).
- Split sobre pagamento/CxP do condomínio (D22, 0%).
- Integração com sistemas externos de validação de faixa (fora do escopo).

## 15. Backlog executável

- M55-1: criar tabela `declaratoria_comissao` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Épica E1 ext. Depende de G-TENANT.
- M55-2: roles `platform_operator`, `director`, `admin_ph` para gestão de comissões em `apps/api/src/auth/roles.ts`. Épica E1 ext. Depende de G-PLATFORM-ADMIN.
- M55-3: APIs CRUD `/v1/declaratorias-comissoes*` com Zod schema e validação es-CO. Épica E1 ext.
- M55-4: validação de faixa 2–5% e regra de fiação plataforma→fornecedor (D22). Épica E1 ext.
- M55-5: seed es-CO com 2 declarações de comissão e 2 copropriedades. Épica E1 ext. Dados es-CO, idempotente.
- M55-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Épica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
   260|
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: D22 (comissão declarada plataforma→fornecedor, 2–5%, D-MKT-1 aberta), Ley 1581/2012 (dados pessoais, Q-1, Q-3); `America/Bogota`; es-CO. Faixa 2–5% configurável por `country_code`; retenção por Ley 1581 aplicável.
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de faixa por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M55-AC001 (admin_ph cria declaração de comissão; faixa 2–5%; 409 se duplicada); US-2+RN-2/RN-3/T-2/M55-AC002 (criar comissão fora da faixa 2–5% → 400 `invalid_data`); US-3+RN-4/RN-5/T-3/M55-AC003 (contestar/anular comissão → status `CONTESTADA`/`ANULADA`; repasse bloqueado); US-3+RN-5/T-4/M55-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação faixa 2–5% por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; comissão fatura plataforma→fornecedor (D22); soft delete via `status`; auditoría append-only com `country_code`.
- **Cross-tenant / RLS regra C:** tabela `declaratoria_comissao` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Comissão de A não aparece ao ativar B; revogar comissão de A não lista nem afeta o de B; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria comissão; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; `accountant` visualização de relatórios; residente sem acesso direto ao catálogo (informar-se via ticket/SAC). Residente de A não vê comissão de B nem seus dados; admin_ph de A não cria comissão em B (403 por `coproperty_id`).
- **Seed es-CO, 2 copropriedades e 2 comissões:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), mesma administradora pode gerenciar múltiplos conjuntos; usuários es-CO de `admin_ph`, `director`, `conselho`, `accountant`, residente, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** admin_ph cadastra comissão, director vê catálogo, conselho filtra por status, accountant visualiza relatórios, residente informa-se via SAC; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
- **D20/D22 onde relevante:** notificação/registro de comissão é transporte/alerta, não canal paralelo de contato — cadastro de comissão gera registro no sistema, sem conversa residente↔condomínio fora do SAC; o sistema não processa pagamentos diretos de taxa condominial (processado out-of-band via Nequi/Daviplata/Bre-B/bank transfers com recibo vinculado ao SAC); comissão de insumo fatura declarada plataforma→fornecedor (D22), nunca retenção/split sobre pagamento/CxP do condomínio (D22, 0%).
   330|