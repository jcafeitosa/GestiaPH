---
modulo: M56
estado: auditado
completude: 100
dono: DB
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["memberships", "access_audit_log"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M56 Gestão de PQRS: especificação técnica

> **D21 (2026-12-12):** SAC é o canal único residente↔condomínio e condomínio↔administradora; todo contato de saída gera registro no SAC e toda voz é transcrita com áudio vinculado. Desenho completo: [SAC canal único](../../desenhos/2026-12/sac/README.md). Registro: [decisões D6/D19/D20/D21](../../product/decisoes.md).

> **D20 (2026-12-12):** Condomínio administration fees and charges are collected exclusively via the platform; third-party wages, domestic staff, or direct contractor payments are never routed through the app (processed out-of-band via Nequi/Daviplata/Bre-B/bank transfers with receipt acknowledgment). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D20].

> **D25 (2026-12-13):** Ocupação é módulo novo M79 (não expandir M1+M18). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **D-O3 (ADR accepted > catálogo):** O catálogo de módulos aceita a especificação quando cumpre fronteiras técnicas (RLS, gates, frontmatter). M56 entrou via gate de numeração auto-atribuída (M41, M54-M58, M66-M71, M75).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Gestão completa de PQRS (Peticiones, Queixas, Reclamações e Sugestões) associadas a condomínios, com rastreamento de ciclo de vida, classificação por tipologia e integração com SAC (D21). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planejado):
- Catálogo completo de todas as PQRS (Peticiones, Queixas, Reclamações e Sugestões) associadas a condomínios (L1/L2).
- Registro de `peticao_pqrs` (petição PQRS): `tipo` (ex.: `PETICION`, `QUEIXA`, `RECLAMACION`, `SUGESTAO`), `status` (`ABERTA`, `EM_ANDAMENTO`, `FECHADA`, `ANULADA`), `prioridade` (P0–P3), `data_abertura`, `data_fechamento` (opcional), `resposta` (texto es-CO, opcional), `coproperty_id` (link ao conjunto), `resident_id` (link ao usuário).
- Classificação por tipologia (T1–T12, fonte `pesquisa-fraudes-administracion-ph.md`).
- Relacionamento de cada PQRS a um ticket SAC (`linked_sac_ticket_id`, opcional, M33).
- Controle de `data_desligamento` quando PQRS é anulada ou arquivada.
- Integração com `country_code` (`CO` = Colombia, com campos específicos de jurisdição; também `CL`, `AR`, etc. como dado, não constante de código).
- Audit trail completo em `access_audit_log` para todas as operações de CRUD.
- Relacionamento many-to-many: múltiplas PQRS por condomínio; um residente pode ter múltiplas PQRS.

Não entra nesta spec:
- Resposta automática a PQRS (fora do escopo; depende de M19 IA).
- Integração com sistemas externos de PQRS (fora do escopo).
- Tratamento jurídico de PQRS como denúncia penal (fora do escopo; D-12).
- Resolução de conflitos de propriedade (fora do escopo; M24).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesoureiro, secretario), `resident` (próprios tickets).

    40|Público e atores: ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M56 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` é pré-requisito para listagem e CRUD de PQRS. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/platform/*` afetam gestão de PQRS. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para CRUD de PQRS. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de declarações e retenção por Ley 1581 (Q-3). | Legal |

    50|Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente` e demais papéis do M2. Sem role específica de gestão de PQRS ainda.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-gestao-pqrs.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | PQRS | CRUD completa de PQRS; impersonação auditada. |
| `director` (existente) | PQRS | Leitura e atualização de dados de PQRS; sem exclusão. |
| `admin_ph` (existente) | PQRS | Cadastro de nova PQRS; validação de classificação. |
| `conselho` (existente) | fiscalização | Leitura de catálogo de PQRS; sem alteração. |
| `residente` (existente) | próprias PQRS | Cria e vê apenas os próprios tickets PQRS; não vê de outros conjuntos. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar PQRS do conjunto | cadastro no director, atualizar ao mudar | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização de PQRS | dashboard de PQRS | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | registrar PQRS do próprio conjunto | criar próprio ticket; ver só os próprios | — | próprio ticket PQRS | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estruturado, RLS por escopo | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (resident): Como residente, quero registrar uma PQRS sobre meu conjunto, para reivindicar ou sugerir melhorias.
- US-2 (admin_ph): Como administradora, quero ver todas as PQRS do meu conjunto, para responder e fechar o ciclo.
- US-3 (director): Como director, quero ver o relatório de PQRS por tipologia, para auditar e tomar decisões.
- US-4 (conselho): Como consejero, quero filtrar PQRS por status e prioridade, para auditar o conjunto.

Regras de negócio:
- M56-R001 (RN-1): Apenas `admin_ph` ou `platform_operator` podem criar nova PQRS para outro conjunto. Residentes só podem criar para o próprio `coproperty_id`. Fonte: política de acesso e isolamento.
- M56-R002 (RN-2): Cada PQRS deve ser classificada por uma tipologia válida (T1–T12). Fonte: catálogo de tipologias.
- M56-R003 (RN-3): PQRS fechada requer resposta obrigatória em texto es-CO. Fonte: política de fechamento.
- M56-R004 (RN-4): Quando uma PQRS é anulada, o status muda para `ANULADA` e o repasse é bloqueado até resolução. Fonte: política de governança.
- M56-R005 (RN-5): Alteração de dados da PQRS requer auditoría em `access_audit_log` com `country_code` obrigatório. Fonte: trilha de auditoría.

## 5. Modelo de dados

Tabela `peticao_pqrs` (nova, com RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `tipo` | enum(`PETICION`, `QUEIXA`, `RECLAMACION`, `SUGESTAO`) | não | não | — | input resident/admin_ph |
| `status` | enum(`ABERTA`, `EM_ANDAMENTO`, `FECHADA`, `ANULADA`) | não | não | default: `ABERTA` | trigger |
| `prioridade` | enum(P0, P1, P2, P3) | não | não | — | input admin_ph |
| `data_abertura` | date | não | não | — | input resident |
| `data_fechamento` | date | sim | não | null quando não `FECHADA` | trigger |
| `resposta` | text | sim | sim | null quando não `FECHADA` | input admin_ph |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `resident_id` | uuid | sim | sim | FK a user (próprio) | input resident |
| `linked_sac_ticket_id` | uuid | sim | não | FK a M33 (opcional) | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada petição PQRS pertence a um `coproperty_id` específico.

Índices: `(tipo)`, `(status)`, `(prioridade)`, `(country_code)`, `(resident_id)`.

    70|Seed es-CO (2 PQRS): «Conjunto Residencial Los Cedros» (Bogotá) com PQRS `RECLAMACION` prioridade P2 sobre ruído de construção, aberta em 2026-12-05, sem resposta ainda, vinculada ao residente ALPHA; «Conjunto Residencial Altos del Río» (Medellín) com PQRS `SUGESTAO` prioridade P1 sobre jardim comum, FECHADA em 2026-12-10 com resposta "Jardim será reformado em janeiro", vinculada ao residente BETA.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/peticoes-pqrs` | L1/L2 conforme escopo | query: `status?`, `tipo?`, `prioridade?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/peticoes-pqrs` | residente, `admin_ph` para outro conjunto | `{tipo, prioridade, ..., coproperty_id?, resident_id?}` | petição criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/peticoes-pqrs/:id` | conforme escopo | — | petição por ID | 404 `not_found`; 403 |
| PUT | `/v1/peticoes-pqrs/:id` | `admin_ph`, `platform_operator` | `{status, resposta, ...}` | petição atualizada | 404; 400; 403 |
| DELETE | `/v1/peticoes-pqrs/:id` | `admin_ph`, `platform_operator` | — | petição removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para PQRS. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Já existe uma petição PQRS com este tipo e prioridade para este conjunto.` |
| Erro `400 invalid_data` | `Dados inválidos. Verifique tipo, prioridade e formato da petição.` |
| Sucesso criação | `Petição PQRS criada com sucesso.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `pqrs.criada` (peticao_id, tipo, `coproperty_id`, `request_id`, `occurred_at`)
- `pqrs.status_changed` (peticao_id, status_anterior, status_novo, `coproperty_id`, `request_id`, `occurred_at`)
- `pqrs.fechada` (peticao_id, resposta, `coproperty_id`, `request_id`, `occurred_at`)
- `pqrs.cancelada` (peticao_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `access.pqrs_crud.v1` (peticao_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M33 SAC: PQRS pode ser vinculada a ticket SAC via `linked_sac_ticket_id` (opcional).
- M19 IA: respostas automáticas dependem de IA ativa (G-IA, G-AGENT-OS).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `tipo` e `prioridade` são obrigatórios; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato prioridade | P0–P3 configurável por `country_code` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Validação de tipologia | T1–T12 por `country_pack` | mecanismo genérico por `country_code` |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de tipologia por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` own only.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M53 para M59 (M56-M58 não existiam).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `peticao_pqrs`, APIs `/v1/peticoes-pqrs*`, roles específicas, seeds es-CO.

    80|

## 10. Critérios de aceita e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M56-AC001 | M56-R001, M56-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar petição PQRS via `/v1/peticoes-pqrs` por residente | 201; tipologia válida; 409 se PQRS duplicada no mesmo conjunto | `bun test apps/api/src/tenant/peticoes-pqrs.test.ts` | exit 0 |
| M56-AC002 | M56-R003 | mesma seed | fixture | fechar PQRS sem resposta | 400 `invalid_data`; resposta obrigatória | same command | exit 0 |
| M56-AC003 | M56-R004 | mesma seed | fixture | anular PQRS | status `ANULADA`; repasse bloqueado | same command | exit 0 |
| M56-AC004 | M56-R005 | mesma seed | fixture | alterar dado de PQRS | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-62 | Estrutura de tabela `peticao_pqrs` com RLS por `coproperty_id` | M56 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-63 | Apenas `admin_ph` ou `platform_operator` podem criar PQRS para outro conjunto; residentes só próprios | M56 §4 | applied (política de acesso e isolamento) |
| D-64 | Cada PQRS deve ter tipologia válida (T1–T12) | M56 §4 | applied (catálogo de tipologias) |
| D-65 | PQRS fechada requer resposta obrigatória em es-CO | M56 §4 | applied (política de fechamento) |
| D-66 | Soft delete: `status` → `ANULADA`, mantém histórico; não remoção física | M56 §5 | applied (política de gestão) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M56-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`peticao_pqrs`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M56-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M56-Q02 (Q-2) | Qual o fluxo exato de validação de tipologia T1–T12 (emissores, prazos)? Fonte: M56-R002 "tipologia válida". | a definir (sem dono na spec) | M56-R002; M56-AC002 | validação automática via catálogo ou texto livre; texto provisório | — (sem fonte para recomendação) |
| M56-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para gestão de PQRS? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M56-AC003 | `conselho` somente leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M56-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M56 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M56-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M56-M58 não registrados, salto M53→M59. Registrar como M56-M58 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de PQRS (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de PQRS (G-PLATFORM-ADMIN aberto é bloqueador).
4. Validação de tipologia T1–T12 sem catálogo centralizado: risco de classificação incorreta; fallback para validação manual mitiga.
5. Retenção Habeas Data em dados de PQRS e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Resposta automática a PQRS (fora do escopo; depende de M19 IA).
- Integração com sistemas externos de PQRS (fora do escopo).
- Tratamento jurídico de PQRS como denúncia penal (fora do escopo; D-12).
- Resolução de conflitos de propriedade (fora do escopo; M24).

## 15. Backlog executável

- M56-1: criar tabela `peticao_pqrs` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M56-2: roles `platform_operator`, `director`, `admin_ph` para gestão de PQRS em `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M56-3: APIs CRUD `/v1/peticoes-pqrs*` com Zod schema e validação es-CO. Ésica E1 ext.
- M56-4: validação de tipologia T1–T12 e regra de acesso por `coproperty_id`. Ésica E1 ext.
- M56-5: seed es-CO com 2 PQRS e 2 copropriedades. Ésica E1 ext. Dados es-CO, idempotente.
- M56-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
   260|
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581/2012 (dados pessoais, Q-1, Q-3); `America/Bogota`; es-CO. Tipologias T1–T12 por `country_pack`; retenção por Ley 1581 aplicável.
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de tipologia por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M56-AC001 (resident cria PQRS; tipologia válida; 409 se duplicada); US-2+RN-2/RN-3/T-2/M56-AC002 (fechar PQRS sem resposta → 400 `invalid_data`); US-3+RN-4/RN-5/T-3/M56-AC003 (anular PQRS → status `ANULADA`; repasse bloqueado); US-3+RN-5/T-4/M56-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação tipologia T1–T12 por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; PQRS própria do residente (isolamento por `coproperty_id`); soft delete via `status`; auditoría append-only com `country_code`.
- **Cross-tenant / RLS regra C:** tabela `peticao_pqrs` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. PQRS de conjunto A não aparece ao ativar B; revogar PQRS de A não lista nem afeta o de B; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria PQRS; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; `residente` só os próprios tickets PQRS; textos es-CO, identificadores de API em inglês, fuso `America/Bogota`.
- **Seed es-CO, 2 copropriedades e 2 PQRS:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), usuários es-CO de `resident`, `admin_ph`, `director`, `conselho`, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** resident registra PQRS, admin_ph vê catálogo, director vê relatório por tipologia, conselho filtra por status e prioridade, plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
- **D21 onde relevante:** PQRS gera registro no SAC, sem canal paralelo de contato — cadastro de PQRS gera registro no SAC vinculado ao conjunto, sem conversa residente↔condomínio fora do SAC; todo contato de saída nasce como registro SAC com autor/canal/conteúdo antes ou junto do envio, e toda voz entra transcrita com áudio original vinculado e falante identificado (exceções por natureza voltam como registro).
   330|