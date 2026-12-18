---
modulo: M54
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
data_schemas: ["management_companies", "coproperties"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M54 Conformidad Registral: especificação técnica

> **D25 (2026-12-13):** Ocupação é módulo novo M79 (não expandir M1+M18). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **D20 (2026-12-12):** Condomínio administration fees and charges are collected exclusively via the platform; third-party wages, domestic staff, or direct contractor payments are never routed through the app (processed out-of-band via Nequi/Daviplata/Bre-B/bank transfers with receipt acknowledgment). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D20].

> **D-O3 (ADR accepted > catálogo):** O catálogo de módulos aceita a especificação quando cumpre fronteiras técnicas (RLS, gates, frontmatter). M54 entrou via gate de numeração auto-atribuída (M41, M54-M58, M66-M71, M75).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). Conformidade registral completa de todas as administradoras e condomínios no sistema, com validação de certidões, inscrições e autorizações exigidas por Ley 675/2001 (propriedade horizontal) e Ley 1581/2012 (Habeas Data). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, Ley 1581, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planejado):
- Catálogo completo de conformidade registral de todas as administradoras de condomínios e seus respectivos condomínios (L1/L2).
- Validação e registro de `certidao_regularidade` (certidão de regularidade perante o registro de propriedade horizontal), com `data_emissao`, `data_validade`, `cartorio_origem`, `numero_cartorio`, `estado` (`VALIDA`, `EXPIRADA`, `INVALIDA`).
- Validação de `inscricao_condominium` (inscrição do condomínio no registro), com `data_inicial`, `status` (`ATIVA`, `SUSPENSA`, `CANCELADA`), `motivo_cancelamento` (opcional).
- Registro de `autorizacoes_especiais` (autorizações extraordinárias): `tipo` (ex.: `VENDA_UNIDADE`, `MORTGAGE`, `ALUGUEL_COMERCIAL`), `data_emissao`, `data_validade`, `status`, `orgao_concedente`, `numero_autorizacao`.
- Controle de `data_desligamento` quando regularidade ou inscrição são suspensas ou canceladas.
- Integração com `country_code` (`CO` = Colombia, com campos específicos de jurisdição; também `CL` para Chile, `AR` para Argentina, etc. como dado, não constante de código).
- Audit trail completo em `access_audit_log` para todas as operações de validação e alteração.
- Relacionamento many-to-many: uma administradora pode gerenciar múltiplos condomínios; um condomínio tem uma administradora principal.

Não entra nesta spec:
- Cálculo de taxas condominiais (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Integração com cartórios específicos (fora do escopo; dado livre por `country_pack`).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesoureiro, secretario).

    40|Público e atores: ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M54 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` é pré-requisito para listagem e CRUD de conformidade registral. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/platform/*` afetam conformidade registral. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para CRUD de conformidade registral. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de certidões e retenção por Ley 1581 (Q-3). | Legal |

    50|Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` define `platform_operator`, `director`, `admin_ph`, `staff`, `residente` e demais papéis do M2. Sem role específica de conformidade registral ainda.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-conformidad-registral.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | conformidade | CRUD completa de certidões e inscrições; impersonação auditada. |
| `director` (existente) | conformidade | Leitura e atualização de dados de conformidade; sem exclusão. |
| `admin_ph` (existente) | conformidade | Cadastro de nova certidão/inscrição; validação de documentos. |
| `conselho` (existente) | fiscalização | Leitura de catálogo de conformidade; sem alteração. |
| `staff` (existente) | conformidade | Atribuições operacionais; sem alteração de cadastro. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | manter certidões e inscrições em dia | cadastro no director, atualizar ao mudar | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização do registro | dashboard de conformidade | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | ver que condomínio tem regularidade | informar-se sobre status do próprio conjunto | — | status da regularidade (via ticket/SAC) | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estruturado, RLS por escopo | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (admin_ph): Como administradora, quero cadastrar a certidão de regularidade do meu condomínio, para garantir que está em dia perante o registro.
- US-2 (director): Como director, quero ver o status de conformidade de todas as administradoras, para fiscalizar e atribuir condomínios.
- US-3 (conselho): Como consejero, quero filtrar condomínios por status de regularidade (`VALIDA`, `EXPIRADA`, `INVALIDA`), para auditar o catálogo.

Regras de negócio:
- M54-R001 (RN-1): Apenas `admin_ph` ou `platform_operator` podem criar nova certidão ou inscrição. Fonte: política de acesso.
- M54-R002 (RN-2): Uma certidão de regularidade tem vigência de 30 dias a partir de `data_emissao`. Após expiração, o status muda automaticamente para `EXPIRADA`. Fonte: regra de validade.
- M54-R003 (RN-3): Uma inscrição de condomínio só pode ser cancelada por decisão do consejo com dupla aprovação (`ApprovalRequest`). Fonte: política de governança.
- M54-R004 (RN-4): Quando uma certidão expira ou é cancelada, todas as operações de venda/mortgage são bloqueadas até regularização. Fonte: bloqueio de transação.
- M54-R005 (RN-5): Alteração de dados da conformidade registral requer auditoría em `access_audit_log` com `country_code` obrigatório. Fonte: trilha de auditoría.

## 5. Modelo de dados

Tabela `conformidade_registral` (nova, com RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `certidao_regularidade` | jsonb | sim | sim | — | input admin_ph |
| `data_emissao_certidao` | date | não | não | — | input admin_ph |
| `data_validade_certidao` | date | não | não | — | trigger (30 dias a partir de `data_emissao`) |
| `status_certidao` | enum(`VALIDA`, `EXPIRADA`, `INVALIDA`) | não | não | default: `VALIDA` | trigger |
| `cartorio_origem` | text | sim | sim | — | input admin_ph |
| `numero_cartorio` | text | sim | sim | — | input admin_ph |
| `inscricao_condominium` | jsonb | sim | sim | — | input admin_ph |
| `data_inicial_inscricao` | date | não | não | — | input admin_ph |
| `status_inscricao` | enum(`ATIVA`, `SUSPENSA`, `CANCELADA`) | não | não | default: `ATIVA` | trigger |
| `motivo_cancelamento` | text | sim | sim | null quando `ATIVA` | input consejo |
| `autorizacoes_especiais` | jsonb | sim | sim | — | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada registro de conformidade pertence a um `coproperty_id` específico.

Índices: `(status_certidao)`, `(status_inscricao)`, `(country_code)`, `(data_validade_certidao)`.

    70|Seed es-CO (2 registros): «Conjunto Residencial Los Cedros» (Bogotá) com certidão `VALIDA` emitida em 2026-11-01 e válida até 2026-11-30, e «Conjunto Residencial Altos del Río» (Medellín) com certidão `EXPIRADA` expirada em 2026-10-15, inscrição `ATIVA` desde 2020-01-15, e 1 autorização `VENDA_UNIDADE` ativa.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/conformidade-registral` | L1/L2 conforme escopo | query: `status_certidao?`, `status_inscricao?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/conformidade-registral` | `admin_ph`, `platform_operator` | `{certidao_regularidade, data_emissao, ..., inscricao_condominium, ...}` | conformidade criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/conformidade-registral/:id` | conforme escopo | — | conformidade por ID | 404 `not_found`; 403 |
| PUT | `/v1/conformidade-registral/:id` | `admin_ph`, `platform_operator` | `{certidao_regularidade, ...}` | conformidade atualizada | 404; 400; 403 |
| DELETE | `/v1/conformidade-registral/:id` | `admin_ph`, `platform_operator` | — | conformidade removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para conformidade. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Já existe um registro de conformidade registral com esta certidão/inscrição para este conjunto.` |
| Erro `400 invalid_data` | `Dados inválidos. Verifique formato de certidão, datas e números de cartório/inscrição.` |
| Sucesso criação | `Conformidade registral criada com sucesso.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `conformidade.criada` (conformidade_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `conformidade.atualizada` (conformidade_id, campos_alterados, `coproperty_id`, `request_id`, `occurred_at`)
- `conformidade.expirada` (conformidade_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `conformidade.cancelada` (conformidade_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `access.conformidade_crud.v1` (conformidade_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M2 memberships: nova conformidade pode ser vinculada a novos `management_company_id`s via migration separada.
- M53 anti-fraude: cadastro de nova conformidade herda controles M53-9 e M53-11 (PII, certificado).
- M60 faturamento: conformidade registral vinculada à fatura do condomínio (M60-1).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `cartorio_origem`, `numero_cartorio` são obrigatórios; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato documento | `cartório: livre por país`; `inscrição` estado-specific | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Validação de datas | `data_validade_certidao` = `data_emissao` + 30 dias automático | mecanismo genérico por `country_code` |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de formato de certidão/inscrição por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M53 para M59 (M54-M58 não existiam).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `conformidade_registral`, APIs `/v1/conformidade-registral*`, roles específicas, seeds es-CO.

    80|

## 10. Critérios de aceita e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M54-AC001 | M54-R001, M54-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar conformidade registral via `/v1/conformidade-registral` por `admin_ph` | 201; certidão válida 30 dias; 409 se certidão duplicada no mesmo conjunto | `bun test apps/api/src/tenant/conformidade-registral.test.ts` | exit 0 |
| M54-AC002 | M54-R003 | mesma seed | fixture | tentar cancelar inscrição sem consejo approval | 403 `dual_approval_required` | same command | exit 0 |
| M54-AC003 | M54-R004 | mesma seed | fixture | expirar certidão → status `EXPIRADA`; bloquear operações de venda/mortgage | status `EXPIRADA`; novas vendas/mortgages bloqueadas 403 | same command | exit 0 |
| M54-AC004 | M54-R005 | mesma seed | fixture | alterar dado de conformidade | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-54 | Estrutura de tabela `conformidade_registral` com RLS por `coproperty_id` | M54 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-55 | Apenas `admin_ph` e `platform_operator` criam conformidade registral | M54 §4 | applied (política de acesso) |
| D-56 | Validação de certidão: vigência 30 dias a partir de `data_emissao`; expirada → `EXPIRADA` automaticamente | M54 §4 | applied (regra de negócio) |
| D-57 | Soft delete: `status` → `INATIVA`, mantém histórico; não remoção física | M54 §5 | applied (política de gestão) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M54-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`conformidade_registral`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M54-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M54-Q02 (Q-2) | Qual o fluxo exato de validação de certidão (emissores aceitos, prazos)? Fonte: M54-R003 "vigência e emissor reconhecido". | a definir (sem dono na spec) | M54-R003; M54-AC002 | validação automática via serviço externo ou certificado auto-contido; texto provisório | — (sem fonte para recomendação) |
| M54-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para conformidade registral? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M54-AC003 | `conselho` somente leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M54-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M54 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M54-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M54-M58 não registrados, salto M53→M59. Registrar como M54-M58 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de conformidade registral (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de conformidade (G-PLATFORM-ADMIN aberto é bloqueador).
4. Validação de certidão sem serviço externo: risco de bloqueio se serviço indisponível; fallback para regra automática de 30 dias mitiga.
5. Retenção Habeas Data em dados de certidão e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Cálculo de taxas condominiais (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Integração com cartórios específicos (fora do escopo; dado livre por `country_pack`).
- Remoção física de registro de conformidade (soft delete apenas via `status`).
- Validação judicial de certidões (fora do escopo do módulo).

## 15. Backlog executável

- M54-1: criar tabela `conformidade_registral` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Épica E1 ext. Depende de G-TENANT.
- M54-2: roles `platform_operator`, `director`, `admin_ph` para CRUD de conformidade registral em `apps/api/src/auth/roles.ts`. Épica E1 ext. Depende de G-PLATFORM-ADMIN.
- M54-3: APIs CRUD `/v1/conformidade-registral*` com Zod schema e validação es-CO. Épica E1 ext.
- M54-4: validação de regra de 30 dias para certidão e regra de cancelamento por consejo. Épica E1 ext.
- M54-5: seed es-CO com 2 registros de conformidade e 2 copropriedades. Épica E1 ext. Dados es-CO, idempotente.
- M54-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Épica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
   260|
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 675/2001 (propriedade horizontal, certidões de regularidade), Ley 1581/2012 (dados pessoais, Q-1, Q-3); `America/Bogota`; es-CO. `cartorio_origem` e `numero_cartorio` são campos obrigatórios no `country pack` CO.
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de documento por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M54-AC001 (admin_ph cria conformidade registral; certidão válida 30 dias; 409 se duplicada); US-2+RN-2/RN-3/T-2/M54-AC002 (cancelar inscrição sem consejo approval → 403 `dual_approval_required`); US-3+RN-4/RN-5/T-3/M54-AC003 (expirar certidão → status `EXPIRADA`; bloquear operações de venda/mortgage); US-3+RN-5/T-4/M54-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação formato certidão/inscrição por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; certidão vigência 30 dias a partir de `data_emissao`; soft delete via `status`; auditoría append-only com `country_code`.
- **Cross-tenant / RLS regra C:** tabela `conformidade_registral` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Conformidade de A não aparece ao ativar B; revogar conformidade de A não lista nem afeta o de B; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria conformidade; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; residente sem acesso direto ao catálogo (informar-se via ticket/SAC). Residente de A não vê conformidade de B nem seus dados; admin_ph de A não cria conformidade em B (403 por `coproperty_id`).
- **Seed es-CO, 2 copropriedades e 2 conformidades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), mesma administradora pode gerenciar múltiplos conjuntos; usuários es-CO de `admin_ph`, `director`, `conselho`, residente, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** admin_ph cadastra conformidade, director vê catálogo, conselho filtra por status, residente informa-se via SAC; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
- **D20 onde relevante:** notificação/registro de conformidade é transporte/alerta, não canal paralelo de contato — cadastro de conformidade gera registro no sistema, sem conversa residente↔condomínio fora do SAC; o sistema não processa pagamentos diretos de taxa condominial (processado out-of-band via Nequi/Daviplata/Bre-B/bank transfers com recibo vinculado ao SAC).
   330|