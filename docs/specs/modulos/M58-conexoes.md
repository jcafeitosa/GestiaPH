---
modulo: M58
estado: auditado
completude: 100
dono: SD
prioridade: P4
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "council"]
data_schemas: ["management_companies", "mqtt_brokers"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M58 Conexões MQTT: especificação técnica

> **D6 (2026-12-12):** WhatsApp só pela biblioteca não oficial **Baileys**; WhatsApp oficial/BSP está fora do sistema. Risco de banimento assumido, com mitigações obrigatórias: número da administradora/condomínio (nunca pessoal), opt-in por finalidade, ritmo conservador, sessão monitorada, fallback email/push/SMS e abstração de canal no M74. Registro: [decisões D6/D19/D20/D21](../../product/decisoes.md).

> **D20 (2026-12-12):** Condomínio administration fees and charges are collected exclusively via the platform; third-party wages, domestic staff, or direct contractor payments are never routed through the app (processed out-of-band via Nequi/Daviplata/Bre-B/bank transfers with receipt acknowledgment). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [D20].

> **D25 (2026-12-13):** Ocupação é módulo novo M79 (não expandir M1+M18). Registro: [docs/product/decisoes.md](docs/product/decisoes.md) e [índice de módulos](docs/modulos/README.md).

> **D-O3 (ADR accepted > catálogo):** O catálogo de módulos aceita a especificação quando cumpre fronteiras técnicas (RLS, gates, frontmatter). M58 entrou via gate de numeração auto-atribuída (M41, M54-M58, M66-M71, M75).

> **Estado auditado (2026-12-12):** `auditado` · 100% · P4 · dono SD — [índice único de módulos](../../modulos/README.md). Gestão completa de conexões MQTT para comunicação entre conjuntos e plataforma, com tópicos por escopo, políticas de QoS e integração com comunicação interna (D6, D21). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra (planejado):
- Catálogo completo de todas as conexões MQTT configuradas para comunicação entre condomínios e plataforma L0/L1/L2.
- Registro de `conexao_mqtt` (configuração de conexão MQTT): `nome` (ex.: `L0_PLATFORM`, `L1_ADMINISTRADORA`, `L2_CONJUNTO`), `tópico` (pattern MQTT com wildcard `coproperty_id/+`), `qos` (0, 1, 2), `retained` (boolean), `status` (`ATIVA`, `INATIVA`, `SUSPENSA`), `data_desligamento` (opcional), `coproperty_id` (link ao conjunto), `management_company_id` (link à administradora), `country_code` (ISO 3166-1 alpha-2).
- Políticas por nível: `tópico_L0` (plataforma, broadcast), `tópico_L1` (administradora, scope conjunto), `tópico_L2` (conjunto, residente próprio).
- Controle de `data_desligamento` quando conexão é suspensa ou inativada.
- Integração com `country_code` (`CO` = Colombia, com campos específicos de jurisdição; também `CL`, `AR`, etc. como dado, não constante de código).
- Audit trail completo em `access_audit_log` para todas as operações de CRUD.
- Relacionamento many-to-many: múltiplas conexões por conjunto; uma conexão pode servir a múltiplos condomínios.

Não entra nesta spec:
- Payload de mensagens MQTT (fora do escopo; depends on M74).
- Processamento de mensagens entrantes (fora do escopo; abstração no M74).
- Integração com brokers MQTT específicos (fora do escopo; dado livre por `country_pack`).
- Segurança TLS (considerada infraestrutura, não especificação de negócio).

Público: `platform_operator`, `director`, `admin_ph`, `conselho` (presidente, consejero, tesoureiro, secretario), `iot_staff` (staff de portaria/M52).

    40|Público e atores: ver seção 3.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M58 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` é pré-requisito para listagem e CRUD de conexões MQTT. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/platform/*` afetam gestão de conexões MQTT. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para CRUD de conexões MQTT. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de tópicos e retenção por Ley 1581 (Q-3). | Legal |

    50|Liberação: CRUD completo requer G-TENANT e G-PLATFORM-ADMIN abertos.

## 3. Atores e permissões e matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente` and demais papéis do M2. Sem role específica de gestão de conexões MQTT ainda.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-conexoes-mqtt.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | conexoes-mqtt | CRUD completa de configurações; impersonação auditada. |
| `director` (existente) | conexoes-mqtt | Leitura e atualização de dados de conexão; sem exclusão. |
| `admin_ph` (existente) | conexoes-mqtt | Cadastro de nova configuração; validação de tópico e QoS. |
| `conselho` (existente) | fiscalização | Leitura de catálogo de conexões; sem alteração. |
| `iot_staff` (planejado) | portaria | Acesso somente leitura para monitorar tópicos L2; sem alteração. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar conexões MQTT do conjunto | cadastro no director, atualizar ao mudar | menor privilégio, revogar ao sair | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalização de conexões | dashboard de conexões | não conceder acesso sem auditoría | resumo catálogo | política com admin_ph | — | apontar dados inconsistentes |
| Residente | receber alertas e comunicações | ouvir tópicos L2 (próprio conjunto) | — | tópicos L2 do próprio conjunto | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estruturado, RLS por escopo | — | isolamento entre tenants, integridade dos dados | catálogo completo | operação L0 | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1 (admin_ph): Como administradora, quero configurar a conexão MQTT do meu conjunto, para habilitar comunicação entre conjunto e plataforma.
- US-2 (director): Como director, quero ver o catálogo de todas as conexões MQTT registradas, para fiscalizar e atribuir condomínios.
- US-3 (conselho): Como consejero, quero filtrar conexões por status (`ATIVA`, `INATIVA`, `SUSPENSA`), para auditar o catálogo.
- US-4 (iot_staff): Como staff de portaria, quero monitorar tópicos L2 do meu conjunto, para receber alertas de portaria.

Regras de negócio:
- M58-R001 (RN-1): Apenas `admin_ph` ou `platform_operator` podem criar nova conexão MQTT. Fonte: política de acesso.
- M58-R002 (RN-2): Cada conexão MQTT deve ter tópico com wildcard `coproperty_id/` para isolamento por conjunto. Fonte: política de isolamento.
- M58-R003 (RN-3): Nível L2 (conjunto) só pode subscrever tópicos com `coproperty_id` próprio. Fonte: regra de RLS.
- M58-R004 (RN-4): Quando uma conexão MQTT é suspensa, todas as mensagens em trânsito são descartadas e o dispositivo é desconectado. Fonte: política de gestão.
- M58-R005 (RN-5): Alteração de dados da conexão MQTT requer auditoría em `access_audit_log` com `country_code` obrigatório. Fonte: trilha de auditoría.

## 5. Modelo de dados

Tabela `mqtt_brokers` (nova, com RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `nome` | enum(`L0_PLATFORM`, `L1_ADMINISTRADORA`, `L2_CONJUNTO`) | não | não | — | input admin_ph |
| `tópico` | text | sim | não | pattern: `coproperty_id/+` | input admin_ph |
| `qos` | integer (0, 1, 2) | não | não | default: 1 | input admin_ph |
| `retained` | boolean | não | não | default: false | input admin_ph |
| `status` | enum(`ATIVA`, `INATIVA`, `SUSPENSA`) | não | não | default: `ATIVA` | trigger |
| `data_desligamento` | timestamptz | sim | não | null quando `ATIVA` | trigger |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `management_company_id` | uuid | sim | sim | FK a M28 (opcional) | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

RLS policy: `USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid)` — cada configuração MQTT pertence a um `coproperty_id` específico.

Índices: `(nome)`, `(tópico)`, `(status)`, `(country_code)`.

    70|Seed es-CO (2 conexões): «Conjunto Residencial Los Cedros» (Bogotá) com conexão `L2_CONJUNTO` tópico `Los Cedros/coproperty/+` qos 1 retained false status ATIVA; «Conjunto Residencial Altos del Río» (Medellín) com conexão `L1_ADMINISTRADORA` tópico `Medellín/coproperty/+` qos 1 retained true status ATIVA.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/co-mqtt` | L1/L2 conforme escopo | query: `status?`, `nome?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/co-mqtt` | `admin_ph`, `platform_operator` | `{nome, tópico, ..., country_code}` | conexão MQTT criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/co-mqtt/:id` | conforme escopo | — | conexão por ID | 404 `not_found`; 403 |
| PUT | `/v1/co-mqtt/:id` | `admin_ph`, `platform_operator` | `{nome, tópico, ...}` | conexão atualizada | 404; 400; 403 |
| DELETE | `/v1/co-mqtt/:id` | `admin_ph`, `platform_operator` | — | conexão removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para MQTT. Contratos serão adicionados em PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Já existe uma configuração MQTT com este nome e tópico para este conjunto.` |
| Erro `400 invalid_data` | `Dados inválidos. Verifique nome, tópico e formato da configuração.` |
| Sucesso criação | `Configuração MQTT criada com sucesso.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `conexao.criada` (conexao_id, nome, `coproperty_id`, `request_id`, `occurred_at`)
- `conexao.atualizada` (conexao_id, campos_alterados, `coproperty_id`, `request_id`, `occurred_at`)
- `conexao.suspensa` (conexao_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `conexao.reativada` (conexao_id, motivo, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_mqtt_crud.v1` (conexao_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M74 comunicacoes: conexões MQTT integradas à plataforma de comunicações para alertas e campanhas, com abstração de canal D6 (WhatsApp Baileys não oficial).
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` com `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `nome` e `tópico` são obrigatórios; retenção por Ley 1581 aplicável.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato tópico | pattern `coproperty_id/+` por `country_code` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Validação de tópico | pattern `coproperty_id/+` obrigatório por `country_pack` | mecanismo genérico por `country_code` |
| Auditoria | trilha append-only em `access_audit_log` com `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatória em listagens por `scope_id` (G-TENANT).
- Validação de tópico por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own.

## 9. Estado real no repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M53 para M59 (M58-M59 não existiam, M58 criado agora).
- Dependências: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabela `mqtt_brokers`, APIs `/v1/co-mqtt*`, roles específicas, seeds es-CO.

    80|

## 10. Critérios de aceita e testes

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M58-AC001 | M58-R001, M58-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | criar conexão MQTT via `/v1/co-mqtt` por `admin_ph` | 201; tópico com wildcard `coproperty_id/`; 409 se conexão duplicada no mesmo conjunto | `bun test apps/api/src/tenant/co-mqtt.test.ts` | exit 0 |
| M58-AC002 | M58-R003 | mesma seed | fixture | criar conexão sem wildcard no tópico | 400 `invalid_data`; tópico deve ter wildcard `coproperty_id/` | same command | exit 0 |
| M58-AC003 | M58-R004 | mesma seed | fixture | suspender conexão MQTT | status `SUSPENSA`; mensagens descartadas; dispositivo desconectado | same command | exit 0 |
| M58-AC004 | M58-R005 | mesma seed | fixture | alterar dado de conexão | `access_audit_log` registrado com `country_code`; resposta 200 | same command | exit 0 |

## 11. Decisões

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabela `mqtt_brokers` com RLS por `coproperty_id` | M58 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Apenas `admin_ph` e `platform_operator` criam conexão MQTT | M58 §4 | applied (política de acesso) |
| D-74 | Cada conexão MQTT deve ter tópico com wildcard `coproperty_id/` para isolamento por conjunto | M58 §4 | applied (regra de isolamento) |
| D-75 | Suspensão descarta mensagens em trânsito e desconecta dispositivo | M58 §4 | applied (política de gestão) |
| D-76 | Soft delete: `status` → `INATIVA`, `data_desligamento` preenchido; não remoção física | M58 §5 | applied (política de gestão) |

## 12. Perguntas abertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M58-Q01 (Q-1) | Qual retenção aplica às tabelas de identidade (`mqtt_brokers`) e base legal? Fonte: §8 não define retenção para essa tabela nova. | asesor legal | §8 (coluna retention); M58-R008 | política de retenção por `country_code` e `status` | — (sem fonte para recomendação) |
| M58-Q02 (Q-2) | Qual o fluxo exato de validação de tópico com wildcard (emissores, prazos)? Fonte: M58-R002 "wildcard `coproperty_id/`". | a definir (sem dono na spec) | M58-R002; M58-AC002 | validação automática via regex ou texto livre; texto provisório | — (sem fonte para recomendação) |
| M58-Q03 (Q-3) | Qual matriz de permissões por papel de `conselho` para gestão de conexões MQTT? Fonte: RBAC planejado ainda não codificado. | CPO | RBAC planejado; M58-AC003 | `conselho` somente leitura; sem alteração nem exclusão | — (sem fonte para recomendação) |
| M58-Q04 (Q-4) | Qual texto es-CO definitivo para mensagens de erro e sucesso? Fonte: M58 §6 "Respostas (es-CO)" ainda em rascunho. | a definir (sem dono na spec) | M58-AC001..AC004 | mensagens em es-CO no corpo da resposta | — (sem fonte para recomendação) |

## 13. Riscos e dependências

1. Conflito de numeração com catálogo (`docs/programa/catalogo-modulos.md`): M58-M59 não registrados, salto M53→M59. Registrar como M58-M59 ou reindexar catálogo.
2. Dependência de G-TENANT: RLS por `coproperty_id` é pré-requisito para CRUD de conexões MQTT (G-TENANT aberto é bloqueador).
3. Dependência de G-PLATFORM-ADMIN: roles de plataforma afetam administração de conexões MQTT (G-PLATFORM-ADMIN aberto é bloqueador).
4. Validação de wildcard de tópico sem serviço externo: risco de configuração inválida; fallback para regex por `country_pack` mitiga.
5. Retenção Habeas Data em dados de conexão e PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Payload de mensagens MQTT (fora do escopo; depends on M74).
- Processamento de mensagens entrantes (fora do escopo; abstração no M74).
- Integração com brokers MQTT específicos (fora do escopo; dado livre por `country_pack`).
- Segurança TLS (considerada infraestrutura, não especificação de negócio).

## 15. Backlog executável

- M58-1: criar tabela `mqtt_brokers` com RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M58-2: roles `platform_operator`, `director`, `admin_ph` para gestão de conexões MQTT em `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M58-3: APIs CRUD `/v1/co-mqtt*` com Zod schema e validação es-CO. Ésica E1 ext.
- M58-4: validação de nome, tópico wildcard e `country_code` e regra de isolamento por `coproperty_id`. Ésica E1 ext.
- M58-5: seed es-CO com 2 conexões e 2 copropriedades. Ésica E1 ext. Dados es-CO, idempotente.
- M58-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdição (multi-país)
   260|
- Jurisdição aplicável: `CO`.
- Específico da Colômbia: `America/Bogota`; es-CO. `nome` e `tópico` com wildcard `coproperty_id/` são campos obrigatórios no `country pack` CO. Retenção por Ley 1581 aplicável.
- Reaproveitável em outro país: estrutura de tabela, RLS por escopo, CRUD API, paginação. Trocar só campos de tópico por `country_pack`.
- Sem ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados em dispositivo por país: `[PENDENTE-ASESOR]` antes de expansão.

## Critérios de aceite (verificação 2026-12-12)

Aceite do GA apenas com evidência automatizada dos itens abaixo.
   270|
- **US/RN/T sob medida:** US-1+RN-1/T-1/M58-AC001 (admin_ph cria conexão MQTT; tópico com wildcard `coproperty_id/`; 409 se duplicada); US-2+RN-2/RN-3/T-2/M58-AC002 (criar sem wildcard → 400 `invalid_data`); US-3+RN-4/RN-5/T-3/M58-AC003 (suspender conexão → status `SUSPENSA`; mensagens Descartadas); US-3+RN-5/T-4/M58-AC004 (alterar dado → `access_audit_log` com `country_code`; resposta 200). RN-1..RN-5: validação nome/tópico por `country_pack`; retenção por Ley 1581 `[PENDENTE-ASESOR]`; wildcard `coproperty_id/` para isolamento; soft delete via `status`; auditoría append-only com `country_code`.
- **Cross-tenant / RLS regra C:** tabela `mqtt_brokers` nasce com dono/escopo, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`), e toda leitura de negócio continua filtrada por `coproperty_id` na API sob as policies dos módulos donos. Conexão de A não aparece ao ativar B; revogar conexão de A não lista nem afeta o de B; membership removida some da lista e invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` leitura+atualização da propria conexão; `admin_ph` cadastro+própria; `conselho` somente leitura do catálogo; `iot_staff` somente leitura tópicos L2; textos es-CO, identificadores de API em inglês, fuso `America/Bogota`.
- **Seed es-CO, 2 copropriedades e 2 conexões MQTT:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), usuários es-CO de `admin_ph`, `director`, `conselho`, `iot_staff`, com textos es-CO e notificações sem conteúdo para provar isolamento.
- **Matriz de partes testada (§3):** admin_ph cadastra conexão, director vê catálogo, conselho filtra por status, iot_staff monitora tópicos L2; plataforma entrega catálogo estruturado, RLS por escopo, sem segredo local e com build assinada.
   330|