---
modulo: M41
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["coproperties", "memberships"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M41 Directorio de Administradoras: especificação técnica

> **D20 (2026-12-12):** Condomínio administration fees and charges are collected exclusively via the platform; third-party wages, domestic staff, or direct contractor payments are never routed through the app (processed out-of-band via Nequi/Daviplata/Bre-B/bank transfers with receipt acknowledgment). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D20].

> **D25 (2026-12-13):** Ocupação é módulo novo M79 (não expandir M1+M18). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Directório completo de todas as administradoras de condomínios registradas no sistema, com RLS por `coproperty_id` e validação de certificado digital. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planejado):
- Catálogo completo de todas as administradoras de condomínios (L1 e L2) com `razão_social`, `nome_fantasia`, `cnpj`, `inscricao_estadual`, `data_fundacao`, `status` (`ATIVA`, `INATIVA`, `SUSPENSA`).
- Associação de cada administradora aos `management_company_id`s correspondentes.
- Perfis de contato: `email`, `telefone`, `endereco_fiscal`, `horario_atendimento`.
- Validação de certificado digital (ICP-Brasil equivalent para CO jurisdiction) com vigência e emissor.
- Relacionamento many-to-many: uma administradora pode gerenciar múltiplos condomínios; um condomínio tem uma administradora principal.
- Controle de `data_desligamento` quando administradora é suspensa ou inativada.
- Integração com catálogo de cidades por `country_code` (`CO` = Bogotá, Medellín, Cali, etc.).
- Audit trail completo em `access_audit_log` para todas as operações de CRUD.

Não entra nesta spec:
- Cálculo de taxas condominiais (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Integração com bancos específicos para pagamentos (M60).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesoureiro, secretario).

    40|Público e atores: ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M41 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` é pré-requisito para listagem e CRUD de administradoras. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/platform/*` afetam administração de administradoras. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para CRUD de administradoras. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de certificado digital e retenção por Ley 1581 (Q-3). | Legal |

    50|Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` define `platform_operator`, `director`, `admin_ph`, `staff`, `residente` e demais papéis do M2. Sem role específica de diretoria de administradora ainda.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-diretorio-administradoras.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | administração | CRUD completa de administradoras; impersonação auditada. |
| `director` (existente) | administração | Leitura e atualização de dados da administradora; sem exclusão. |
| `admin_ph` (existente) | administração | Cadastro de nova administradora; validação de certificado. |
| `conselho` (existente) | fiscalização | Leitura de catálogo; sem alteração. |
| `staff` (existente) | administração | Atribuições operacionais; sem alteração de cadastro. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | conceder/remover acesso ao conjunto | cadastro no director, remover ao sair | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização do catálogo | dashboard de administradoras | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | ver nome da administradora | informar-se sobre quem gerencia seu conjunto | — | nome da administradora (via ticket/SAC) | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estruturado, RLS por escopo | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (admin_ph): Como administradora, quero cadastrar minha administradora no sistema, para gerenciar os condomínios que administro.
- US-2 (director): Como director, quero ver o catálogo de todas as administradoras registradas, para fiscalizar e atribuir condomínios.
- US-3 (conselho): Como consejero, quero filtrar administradoras por status (`ATIVA`, `INATIVA`, `SUSPENSA`), para auditar o catálogo.

Regras de negócio:
- M41-R001 (RN-1): Apenas `admin_ph` ou `platform_operator` podem criar nova administradora. Fonte: política de acesso.
- M41-R002 (RN-2): Uma copropiedad só pode ter uma administradora principal ativa. Tentativa de segunda administração gera conflito 409. Fonte: constraint de banco.
- M41-R003 (RN-3): Dados de certificado digital devem ser válidos (vigência atual, emissor reconhecido) ou o registro fica em `SUSPENSA` até resolução. Fonte: validação de certificado.
- M41-R004 (RN-4): Quando uma administradora é suspensa, todos os `management_company_id`s vinculados ficam em `SUSPENSA` e novas operações são bloqueadas. Fonte: política de suspensão.
- M41-R005 (RN-5): Alteração de dados da administradora requer auditoría em `access_audit_log` com `country_code` obrigatório. Fonte: trilha de auditoría.

## 5. Modelo de dados

Tabela `administradoras` (nova, com RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `razão_social` | text | não | sim | unique por `management_company_id` | input admin_ph |
| `nome_fantasia` | text | sim | sim | — | input admin_ph |
| `cnpj` | text | não | sim | unique | input admin_ph |
| `inscricao_estadual` | text | sim | sim | — | input admin_ph |
| `data_fundacao` | date | não | não | — | input admin_ph |
| `status` | enum(`ATIVA`, `INATIVA`, `SUSPENSA`) | não | não | default: `ATIVA` | trigger |
| `data_desligamento` | timestamptz | sim | não | null quando `ATIVA` | trigger |
| `email` | text | sim | sim | — | input admin_ph |
| `telefone` | text | sim | sim | — | input admin_ph |
| `endereco_fiscal` | text | sim | sim | — | input admin_ph |
| `horario_atendimento` | jsonb | sim | não | — | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada administradora pertence a um `coproperty_id` específico.

Índices: `(cnpj)`, `(inscricao_estadual)`, `(status)`, `(country_code)`.

    70|Seed es-CO (2 administradoras): «Administradora Bogotá Centro» (Bogotá) e «Administradora Medellín Norte» (Medellín), com 2 copropriedades cada, status `ATIVA`, certificados vigentes, emails e telefones registrados, vinculadas a conjuntos 'Los Cedros' e 'Altos del Río' respectively.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/administradoras` | L1/L2 conforme escopo | query: `status?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/administradoras` | `admin_ph`, `platform_operator` | `{razão_social, nome_fantasia, cnpj, ...}` | administradora criada | 409 `já_existe`; 400 `invalid_cnpj`; 401 |
| GET | `/v1/administradoras/:id` | conforme escopo | — | administradora por ID | 404 `not_found`; 403 |
| PUT | `/v1/administradoras/:id` | `admin_ph`, `platform_operator` | `{razão_social, ...}` | administradora atualizada | 404; 400; 403 |
| DELETE | `/v1/administradoras/:id` | `admin_ph`, `platform_operator` | — | administradora removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para admin. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Já existe uma administradora registrada com este NIT para este conjunto.` |
| Erro `400 invalid_cnpj` | `NIT inválido. Formato e dígito verificador: [PENDENTE-ASESOR].` |
| Sucesso criação | `Administradora criada com sucesso.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `admin.criada` (admin_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `admin.atualizada` (admin_id, campos_alterados, `coproperty_id`, `request_id`, `occurred_at`)
- `admin.suspensa` (admin_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `admin.reativada` (admin_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `access.admin_crud.v1` (admin_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M2 memberships: nova administradora pode ser vinculada a novos `management_company_id`s via migration separada.
- M53 anti-fraude: cadastro de nova administradora herda controles M53-9 e M53-11 (PII, certificado).
- M60 faturamento: administradora vinculada à fatura do condomínio (M60-1).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, o pacote declara os documentos `CC`, `NIT` e `CE` (`country_packs/CO/document_types.json`); inscrição estadual: [PENDENTE-ASESOR]; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato documento | `cnpj: XX.XXX.XXX/XXXX-XX`; `inscricao_estadual` estado-specific | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Validação de certificado | vigência atual, emissor reconhecido, ICP-Brasil equivalent para CO | mecanismo genérico por `country_code` |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de NIT por `country_pack` (`country_packs/CO/document_types.json`); regra de verificação do NIT e equivalente de inscrição estadual: [PENDENTE-ASESOR].
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M40 para M42 (M41 não existe).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `administradoras`, APIs `/v1/administradoras*`, roles específicas, seeds es-CO.

    80|

## 10. Critérios de aceite e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M41-AC001 | M41-R001, M41-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar administradora via `/v1/administradoras` por `admin_ph` | 201; NIT único por conjunto; 409 se NIT duplicado no mesmo conjunto | `bun test apps/api/src/tenant/administradoras.test.ts` | exit 0 |
| M41-AC002 | M41-R003 | mesma seed | fixture | criar com certificado expirado | 409 `certificado_expirado`; status `SUSPENSA` | same command | exit 0 |
| M41-AC003 | M41-R004 | mesma seed | fixture | suspender administradora | todos `management_company_id`s → `SUSPENSA`; novas operações bloqueadas | `bun test apps/api/src/tenant/administradoras.test.ts` | exit 0 |
| M41-AC004 | M41-R005 | mesma seed | fixture | alterar dado de administradora | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-41 | Estrutura de tabela `administradoras` com RLS por `coproperty_id` | M41 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-42 | Apenas `admin_ph` e `platform_operator` criam administradora | M41 §4 | applied (política de acesso) |
| D-43 | Validação de certificado digital: vigência + emissor; se inválida → `SUSPENSA` | M41 §4 | applied (regra de negócio) |
| D-44 | Soft delete: `status` → `INATIVA`, `data_desligamento` preenchido; não remoção física | M41 §5 | applied (política de gestão) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M41-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`administradoras`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M41-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M41-Q02 (Q-2) | Qual o fluxo exato de validação de certificado digital (emissores aceitos, prazos)? Fonte: M41-R003 "vigência e emissor reconhecido". | a definir (sem dono na spec) | M41-R003; M41-AC002 | validação automática via serviço externo ou certificado auto-contido; texto provisório | — (sem fonte para recomendação) |
| M41-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para administração de administradoras? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M41-AC003 | `conselho` só leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M41-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M41 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M41-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M41 não registrado, salto M40→M42. Registrar como M41 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de administradoras (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de administradoras (G-PLATFORM-ADMIN aberto é bloqueador).
4. Validação de certificado digital sem serviço externo: risco de bloqueio se serviço indisponível; fallback para `SUSPENSA` mitiga.
5. Retenção Habeas Data em dados de certificado e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Cálculo de taxas condominiais (M60).
- Pagamento de faturas (M9).
- Assembleias e deliberações (M10).
- Gestão de condôminos (M2).
- Integração com bancos específicos para pagamentos (M60).
- Remoção física de registro de administradora (soft delete apenas via `status`).
- Integração com sistemas externos de certificado digital (serviço próprio).

## 15. Backlog executável

- M41-1: criar tabela `administradoras` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Épica E1 ext. Depende de G-TENANT.
- M41-2: roles `platform_operator`, `director`, `admin_ph` para CRUD de administradoras em `apps/api/src/auth/roles.ts`. Épica E1 ext. Depende de G-PLATFORM-ADMIN.
- M41-3: APIs CRUD `/v1/administradoras*` com Zod schema e validação es-CO. Épica E1 ext.
- M41-4: validação de certificado digital (vigência, emissor) e regra `SUSPENSA`. Épica E1 ext.
- M41-5: seed es-CO com 2 administradoras e 4 copropriedades. Épica E1 ext. Dados es-CO, idempotente.
- M41-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Épica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
   260|
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581/2012 (dados em dispositivo e certificado, Q-1, Q-3); `America/Bogota`; es-CO. O `country pack` CO declara os documentos `CC`, `NIT` e `CE` (`country_packs/CO/document_types.json`); inscrição estadual: [PENDENTE-ASESOR].
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de documento por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M41-AC001 (admin_ph cria administradora; NIT único por conjunto; 409 se duplicado); US-2+RN-2/RN-3/T-2/M41-AC002 (certificado inválido → 409 `certificado_expirado`; status `SUSPENSA`); US-3+RN-4/RN-5/T-3/M41-AC003 (suspender administradora → todos `management_company_id`s → `SUSPENSA`; novas operações bloqueadas); US-3+RN-5/T-4/M41-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação NIT e equivalente de inscrição estadual [PENDENTE-ASESOR] por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; certificado vigência+emissor; soft delete via `status`; auditoría append-only com `country_code`.
- **Cross-tenant / RLS regra C:** tabela `administradoras` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Administradora de A não aparece ao ativar B; revogar administrador de A não lista nem afeta o de B; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria administradora; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; residente sem acesso direto ao catálogo (informar-se via ticket/SAC). Residente de A não vê administradora de B nem seus dados; admin_ph de A não cria administradora em B (403 por `coproperty_id`).
- **Seed es-CO, 2 copropriedades e 2 administradoras:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), mesma administradora pode gerenciar múltiplos conjuntos; usuários es-CO de `admin_ph`, `director`, `conselho`, residente, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** admin_ph cadastra administradora, director vê catálogo, conselho filtra por status, residente informa-se via SAC; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
- **D20 onde relevante:** notificação/registro de administração é transporte/alerta, não canal paralelo de contato — cadastro de administradora gera registro no sistema, sem conversa residente↔condomínio fora do SAC; o sistema não processa pagamentos diretos de taxa condominial (processado out-of-band via Nequi/Daviplata/Bre-B/bank transfers com recibo vinculado ao SAC).
   330|