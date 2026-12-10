# M1 Directorio y onboarding: especificación técnica

Status de evidência: `parcial`. Schema M1-1 existe (`apps/api/src/db/schema.ts`; migration `apps/api/db/migrations/0003_m1_directorio_e0.sql`) com RLS e teste T-1 (`apps/api/src/tenant/m1-directorio-rls.test.ts`). Rotas `/v1/units`, `/v1/persons`, `/v1/coefficients/*` e `/v1/onboarding/imports` existem (`apps/api/src/app.ts:192-202`); sem UI de onboarding completo.
Status de preparação: `bloqueado` (G-TENANT, G-STAGING e regra de coeficiente sem fonte jurídica; decisões D-1 a D-7 abaixo; dono CEO para D-1, D-4, D-5, D-6; dono asesor para D-2, D-3).
Jurisdição aplicável: `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-7).

Evidência parcial relacionada: o isolamento por `coproperty_id` existe para `coproperties`, `memberships` e `management_companies` (`apps/api/db/migrations/0001_tenant_rls.sql:1-3`). As tabelas `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value` e `coproperty_management` têm RLS na migration `apps/api/db/migrations/0003_m1_directorio_e0.sql`. `jurisdiction_rule` tem RLS habilitado (`apps/api/db/migrations/0015_rls_gap.sql:12`) e a role de aplicação só lê (`apps/api/src/tenant/m1-directorio-rls.test.ts`, teste de somente leitura).

## Bloqueios

| Gate | Estado | Efeito em M1 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` na linha de estado; `abierto` na tabela 2026-12-08 | Sem RLS verificado para tabelas de unidad e persona; nenhuma escrita de produção antes do fechamento | `docs/programa/critico-consolidado.md:21` (en progreso) e `:327` (abierto). Conflito em D-1 |
| G-STAGING | `abierto` | Demo de onboarding (UX-D1, < 10 min) e import de piloto dependem de ambiente de staging | `critico-consolidado.md:26,81,128,328` |
| G-DOC-E0 | `cumplido` | Documentação E0 disponível; não libera código | `critico-consolidado.md:40` |
| G-LEGAL-OPS | `abierto` | Cobre expedientes, comparendos e multas a cartera. **Não cobre coeficientes nem quórum.** Regra de coeficiente fica com `[PENDENTE-ASESOR]` (Q-2) | `critico-consolidado.md:43`; `docs/programa/gates/cluster-juridico-privacidade.md:26` |
| M2 | Spec-only | Autorização por papel e auditoria de acesso a dados de persona dependem de M2 | `docs/specs/modulos/M2-acceso-roles.md` |

Liberação: o bloqueio de produção é G-TENANT, que está em conflito de status (ver D-1). O código de directorio já existe no repo (ver "Estado real no repo"). O teste cross-tenant de unidad (T-1) está em `apps/api/src/tenant/m1-directorio-rls.test.ts` e roda no job `tenant-rls` (`.github/workflows/ci.yml:101`, `bun test` em `apps/api`). O gate de E0 segue "GO condicionado" por G-TENANT e G-STAGING (`docs/programa/critico-consolidado.md:22,99`).

## Escopo

Entra (escopo completo): cadastro de copropiedad (L2) vinculada à administradora (L1); unidades (apartamento, local, parqueadero, depósito) com código único por copropiedad; copropietarios e residentes como personas vinculadas a unidad; coeficiente de copropiedad por unidad com versões, validação de soma e publicação imutável; onboarding em conjunto com carga inicial (manual e import CSV/Excel atômico); migração de legado de unidades (U48; U36 com M13); export de directorio (rota pendente de D-6).

Hierarquia de referência (`docs/product/modulo-empresa-administradora.md`): L1 administradora (`management_company_id`), L2 copropiedad (`coproperty_id`), L3 unidad, L4 personas. Estados de vínculo `coproperty_management`: `PENDING_ONBOARDING`, `ACTIVE`, `SUSPENDED`, `TRANSFERRING`, `TERMINATED`.

Não entra (módulo dono; não é recorte deste módulo): autenticação e RBAC (M2); cartera e cargos por unidad (M8); traspaso de administradora (M31); directorio B2B de administradoras licenciadas (M28, homônimo, ver D-5); contabilidade (M13), exceto import de legado; assembleias e quórum (M10 consome o coeficiente, não o calcula). Expansão para outro país da LatAm exige ADR própria e revisão de gates legais (README, Jurisdição; Q-9).

Público: administradora (`management_company`, admin_ph), directorio lido por copropietarios e residentes na própria unidad, e módulos consumidores M2, M8 e M10.

Épica: E0 (backlog M1-1 a M1-6).

## Atores e permissões

Legenda: ✔ permitido; ✖ negado (403 `forbiddenRole`, padrão de `apps/api/src/modules/operations/handlers.ts:58-59`); `pendente` = depende de decisão ou de M2.

| Ação | admin_ph | director | accountant | presidente_consejo / consejero | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- |
| Ver unidades e personas | ✔ | pendente (Q-5) | ✖ | leitura `pendente M2` | ✖ | própria unidad |
| Criar / editar unidad | ✔ | pendente (Q-5) | ✖ | ✖ | ✖ | ✖ |
| Importar CSV/Excel | ✔ | pendente (Q-5) | ✖ | ✖ | ✖ | ✖ |
| Ver coeficientes | ✔ | pendente (Q-5) | leitura | leitura `pendente M2` | ✖ | própria unidad |
| Alterar coeficiente vigente | ✔ com versão nova | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar directorio | ✔ com auditoria (D-6) | ✖ | ✖ | ✖ | ✖ | ✖ |

Papéis existentes em `apps/api/src/auth/roles.ts:6-20` (`director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `residente`, `copropietario`). Membro de teste `residente` em `apps/api/src/tenant/dev-store.ts:46-50` (fixture).

## Histórias e regras de negócio

Histórias em es-CO (padrão M8).

- **US-1.** Como administrador de PH, quiero registrar cada unidad de la copropiedad con su código, tipo y coeficiente, para tener el inventario base de cobro y votación. Critério: código único por copropiedad (RN-1). Fonte: `catalogo-modulos.md:27`.
- **US-2.** Como administrador de PH, quiero cargar el inventario completo desde un archivo, para no digitar cientos de unidades. Critério: import atómico (RN-5). Fonte: `docs/programa/playbook-onboarding-cliente.md:43,50,55,104-113`.
- **US-3.** Como administrador de PH, quiero que el sistema rechace coeficientes que no sumen el total, para evitar actas impugnables. Critério: RN-2 e RN-3. Fonte: `docs/programa/debates/debate-cfo.md:34`; `docs/programa/debates/debate-legal.md:102,115`.
- **US-4.** Como copropietario, quiero ver mi unidad y mi coeficiente vigente, para verificar mis datos. Critério: sólo a própria unidad (RN-4). Fonte: `docs/programa/debates/debate-cpo.md:182`.
- **US-5.** Como residente, quiero que la persona titular de la unidad autorice visitas, para que el sistema no me trate como titular. Critério: residente não é titular (RN-4). Fonte: `debate-cpo.md:182`.
- **US-6.** Como administradora, quiero vincular varias copropiedades a una cuenta, para operar mi cartera de conjuntos sin duplicar usuarios. Critério: RN-6. Fonte: `docs/programa/debates/debate-ccs.md:85-135`.

Regras de negócio (todas com `country_code`; valores atuais são `CO`):

- **RN-1.** `unit_code` é único por `coproperty_id`. Duplicado retorna 409 (`duplicateRecord`, `apps/api/src/tenant/errors.ts`). Fonte: `apps/api/src/db/schema.ts:177` (`unit_coproperty_code_unique`); `apps/api/src/modules/directorio/service.test.ts`.
- **RN-2.** Soma dos coeficientes da copropiedad na versão vigente deve ser 100 %. Fonte: `docs/programa/auditoria-individual-modulos-personas.md:40` (linha Validação Σ = 100 %). Verificação no publish: `apps/api/src/modules/directorio/service.ts:376`. Tolerância de arredondamento e tratamento de unidades com coeficiente zero: `[PENDENTE-ASESOR]` (Q-2, D-3).
- **RN-3.** Mudança de coeficiente cria nova versão com fecha de vigencia. Versão anterior fica imutável para actas já emitidas. Recalcular sem histórico gera actas impugnáveis. Fonte: `debate-cfo.md:34`. Estado: `pendente CEO` (D-4).
- **RN-4.** Copropietario é titular da unidad. Regra de visitas: `debate-cpo.md:182`. Residente é ocupante; direito de voto do residente: `[PENDENTE-ASESOR]` (Q-2).
- **RN-5.** Import é atómico: se uma linha falha, nenhuma linha é gravada (`apps/api/src/modules/directorio/service.ts:188-190`). Código de unidad já existente no inventário retorna 422 `importRowsInvalid` (`service.ts:208-221`); código repetido dentro do arquivo retorna 409 `duplicateRecord`.
- **RN-6.** Uma cuenta `management_company` pode administrar N copropiedades (`debate-ccs.md:11`: "Uma conta L1 + N oleadas `coproperty_id`"). Contagem como 1 licença L1 não verificada na fonte `[PENDENTE-ASESOR]`. Vínculo L1-L2 segue os estados de `modulo-empresa-administradora.md`.
- **RN-7.** Toda escritura de unidad ou coeficiente grava registro de auditoria com `actor_user_id`, `coproperty_id` e versão anterior (dependência M2).
- **RN-8.** Coeficiente usado em M10 (quórum) é snapshot da versão vigente no momento da convocatoria. Fonte: `docs/specs/modulos/M10-asambleas.md` (M10-4 depende de M1 implementado).

## Modelo de dados

Todas as tabelas abaixo existem no repo (`apps/api/src/db/schema.ts`; migração `apps/api/db/migrations/0003_m1_directorio_e0.sql`). As tabelas de copropiedad (`units`, `persons`, `unit_membership`, `coefficient_version`, `coefficient_value`) têm `coproperty_id` e RLS por `app.coproperty_id` (`apps/api/src/tenant/rls.ts:26-34`; ADR-001). `coproperty_management` tem `management_company_id` e `coproperty_id`. `jurisdiction_rule` é global, sem `coproperty_id`.

`country_code` (`char(2)`, não nulo) está em `coproperties`, `units`, `persons`, `coefficient_version`, `jurisdiction_rule` (`apps/api/src/db/schema.ts`, linhas 97, 168, 194, 253, 341). `coproperty_management` não tem a coluna. O valor `CO` aparece no seed (`apps/api/src/db/seed.ts:44`), não como default de schema.

| Tabela | Colunas principais | PII | Tenant | Restrições |
| --- | --- | --- | --- | --- |
| `unit` | `id uuid`, `coproperty_id`, `country_code char(2)`, `unit_code text`, `unit_type` (apartamento, local, parqueadero, deposito), `floor`, `area_m2 numeric`, `created_at`, `updated_at` | não | `coproperty_id` | `unique(coproperty_id, unit_code)` (RN-1); RLS |
| `person` | `id uuid`, `coproperty_id`, `country_code char(2)`, `document_type`, `document_number`, `full_name`, `email`, `phone`, `created_at` | sim | `coproperty_id` | `unique(coproperty_id, document_type, document_number)`; `document_type` é texto livre (`handlers.ts:202-207`), sem regra por país |
| `unit_membership` | `unit_id`, `person_id`, `coproperty_id`, `role` (copropietario, residente), `valid_from`, `valid_to` | não | `coproperty_id` | `check role in (...)`; no máximo um copropietario vigente por unidad (RN-4) |
| `coefficient_version` | `id`, `coproperty_id`, `country_code char(2)`, `version int`, `valid_from date`, `valid_to date`, `status` (draft, published, superseded) | não | `coproperty_id` | `unique(coproperty_id, version)`; published é imutável (RN-3); soma validada só na publicação (`service.ts:376`) |
| `coefficient_value` | `version_id`, `unit_id`, `coproperty_id`, `value numeric(10,6)` | não | `coproperty_id` | `unique(version_id, unit_id)`; soma validada na publicação, não por linha (`service.ts:376`; RN-2) |
| `coproperty_management` | `management_company_id`, `coproperty_id`, `status` (PENDING_ONBOARDING, ACTIVE, SUSPENDED, TRANSFERRING, TERMINATED), `started_at`, `ended_at` | não | ambos | `unique(management_company_id, coproperty_id)` ativo; estados de `modulo-empresa-administradora.md` |
| `jurisdiction_rule` | `country_code char(2)`, `rule_key text`, `rule_value jsonb`, `source_ref text`, `valid_from date` | não | global (sem tenant); RLS com política SELECT para `gestiaph_app` (`apps/api/db/migrations/0015_rls_gap.sql:10-13`) | primary key `(country_code, rule_key, valid_from)` (`schema.ts:348`); `source_ref` não vazio por `jurisdiction_rule_source_check` (`apps/api/db/migrations/0003_m1_directorio_e0.sql:43`; seção Jurisdição em `docs/specs/modulos/README.md:54-60`) |

Índices e restrições existentes: `unit_coproperty_code_unique` (`apps/api/src/db/schema.ts:177`); `person_coproperty_document_unique` (l.204); `unit_membership_one_active_owner`, índice único parcial em `unit_id` com `role='copropietario' and valid_to is null` (l.238); `unit_membership_coproperty_unit_idx` em `(coproperty_id, unit_id)` (l.241); `coproperty_management_one_active`, índice único parcial com `ended_at is null` (l.317). `coefficient_value` usa chave primária composta (l.270-291) e `jurisdiction_rule` chave primária composta (l.348).

Evidência de pontos de partida: `reservations.unit_id` é texto livre sem FK (validação em `apps/api/src/modules/operations/handlers.ts:248,270,289`; fixture com valor `"1204"` em `apps/api/src/modules/operations/store.ts:465`). Quando M1 existir, o campo precisa virar FK para `unit.id` (migração planejada; decisão de escopo em Q-6; registrado em M1-2).

## API e contratos

Rotas implementadas em `apps/api/src/app.ts:192-202`, com handlers em `apps/api/src/modules/directorio/handlers.ts`. `packages/contracts/src/` ainda não tem schema de unidad ou persona. Cabeçalho `X-Coproperty-Id` obrigatório (`apps/api/src/tenant/guard.ts:10-19`). `country_code` vem da copropiedad no contexto; não é parâmetro livre do cliente.

| Método | Rota | Papel | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| GET | `/v1/units` | admin_ph; director (carteira da copropiedad); consejo (leitura) · **brecha**: copropietario (própria) recebe 403 `forbiddenRole` (`handlers.ts:86`) | 200 lista paginada | 401 `unauthenticated` (`guard.ts:58`, `errors.ts:13-16`); 403 `forbiddenCoproperty` (`guard.ts:22,38`) ou `forbiddenRole` |
| POST | `/v1/units` | admin_ph | 201 | 400 validação; 403; 409 `duplicateRecord` (`unit_code` duplicado, RN-1) |
| PATCH | `/v1/units/:id` | admin_ph | 200 | 404 `unitNotFound` (`handlers.ts:259`); 409 `unitCoefficientChange` se o corpo traz `coefficient` (RN-3) |
| GET | `/v1/persons` | admin_ph; director e consejo (contato oculto, `personForReader`) | 200 | 403 `forbiddenRole` |
| POST | `/v1/persons` | admin_ph | 201 | 400; 409 `duplicateRecord` (documento duplicado) |
| GET | `/v1/coefficients/current` | admin_ph; director; consejo · **brecha**: copropietario (própria) recebe 403 `forbiddenRole` | 200 com soma e versão | 404 `coefficientsNotPublished` (`handlers.ts:294-301`) |
| POST | `/v1/coefficients/versions` | admin_ph | 201 draft | 400 validação; soma **não** validada na criação (`service.ts:276`; RN-2, Q-2) |
| POST | `/v1/coefficients/versions/:id/publish` | admin_ph | 200 | 422 `coefficientSumInvalid` se soma ≠ 100 % (`service.ts:376`) |
| POST | `/v1/onboarding/imports` | admin_ph | 201 `{inserted}` (`handlers.ts:288`) | 400 `validationFailed`; 413 `payloadTooLarge`; 422 `importRowsInvalid` (código de unidad já existente); 409 `duplicateRecord` (código repetido no arquivo) |

Export de directorio: sem rota no código. D-6 `aceita` (CEO, 2026-12-10): administrador e consejo exportam, com registro em log de auditoria. Pendente de implementação.

Padrão de erro: `errorResponse(...)` em es-CO (`apps/api/src/tenant/errors.ts`).

## Integrações e eventos

Eventos **planejados**, gravados no outbox na mesma transação (ADR-020, `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:19`):

- `directory.unit.created`, `directory.unit.updated`
- `directory.coefficient_version.published`
- `directory.import.completed`

Consumidores planejados: M10 (snapshot de coeficiente), M8 (cargos por unidad), M2 (vínculo persona-usuário). Nomenclatura de eventos ainda não tem convenção no repo para este domínio (Q-4). Não há evento de "unidad creada" em `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`.

Integração com legado (Excel, Siigo, ERP) é parte de M13 e U32/U36; M1 só fornece o formato de import (ver Escopo, Não entra).

## Requisitos não funcionais

- **Isolamento.** RLS em todas as tabelas de copropiedad; `set_config('app.coproperty_id', …, true)` (equivale a `SET LOCAL`) antes de qualquer consulta (ADR-001; `apps/api/src/tenant/rls.ts:26-34`). Fail closed sem contexto.
- **Jurisdição: específico da Colômbia (`CO`).** Regra de coeficiente com soma 100 % e vigência (Ley 675; artigo não localizado no repo, `[PENDENTE-ASESOR]`); `document_type` com valores colombianos (cédula de ciudadanía, NIT); moeda COP; fuso `America/Bogota`; locale es-CO; autoridade de dados e prazos de retención colombianos (`[PENDENTE-ASESOR]`, Q-3). Ley 2300 e DIAN não se aplicam ao directorio de M1; ficam com os módulos que os usam.
- **Jurisdição: reaproveitável em outro país.** RLS por `coproperty_id`, outbox de eventos, versionamento imutável de coeficiente, import atômico com relatório por linha, estados de `coproperty_management` e o modelo de unidad, persona e vínculo. Trocar só `jurisdiction_rule` (soma, documentos, moeda, fuso, locale) e as listas de `document_type` por `country_code`.
- **Regra por país, não constante.** Nenhum `if (country === 'CO')` no código de M1. A validação de soma lê `jurisdiction_rule` por `country_code`; `CO` é a única linha hoje. Expansão para outro país exige ADR própria e revisão de gates legais do país (`docs/specs/modulos/README.md`, seção Jurisdição).
- **Residência de dados e transferência internacional.** Dados de residentes de outros países: `[PENDENTE-ASESOR]` por país antes de cada expansão (Q-9).
- **Desempenho.** Import de até 1.000 unidades em lote com transação única; tempo alvo a propor pelo CTO (Q-7). Não é regra jurídica nem tem fonte no repo.
- **Retenção de dados pessoais.** Prazo de retención de documento, correo e teléfono de copropietarios e residentes: `[PENDENTE-ASESOR]` (Q-3). Fonte da pergunta: `docs/programa/gates/cluster-hardware-movel-integraciones.md:215`.
- **Auditoria.** Toda escritura registra ator, data e valor anterior (RN-7).
- **Idioma.** Mensagens de erro e UI em es-CO (`apps/web/src/locales/es-CO.ts`; `debate-cto.md:130`).
- **Segurança.** Pentest antes de cliente acima de 500 unidades (`debate-critic.md:250-258`).

## Estado real no repo (evidência)

| Item | Estado | Evidência |
| --- | --- | --- |
| Tabelas `unit`, `person`, `unit_membership`, `coefficient_*`, `jurisdiction_rule` | presente en schema y migraciones (`0003`) | `apps/api/src/db/schema.ts:161` (`units`), `:187` (`persons`), `:214` (`unitMemberships`), `:246` (`coefficientVersions`), `:270` (`coefficientValues`), `:338` (`jurisdictionRules`) |
| `country_code` em `coproperties`, `units`, `persons`, `coefficient_version`, `jurisdiction_rule` | presente | `apps/api/src/db/schema.ts:97,168,194,253,341` |
| RLS por `coproperty_id` em tabelas de tenant | presente; `jurisdiction_rule` com política SELECT para `gestiaph_app` | `apps/api/db/migrations/0001_tenant_rls.sql:1-11`, `0003_m1_directorio_e0.sql`, `apps/api/db/migrations/0015_rls_gap.sql:10-13` |
| Papéis de M1 | parcial | `apps/api/src/auth/roles.ts:6-20` |
| Guarda de tenant e contexto de RLS | parcial | `apps/api/src/tenant/guard.ts:10-19` (`requireTenantContext`); `apps/api/src/tenant/rls.ts:26-34` (GUC) |
| Teste de isolamento de coproperties e memberships | parcial | `apps/api/src/tenant/tenant-rls.test.ts:40-78` |
| Teste de isolamento de unidad | ausente | não há teste para unidad |
| Job CI de RLS | parcial | `.github/workflows/ci.yml:101` (job `tenant-rls`) |
| Rotas de unidad, persona, onboarding, coeficiente | parcial | GET/POST/PATCH `/v1/units`, GET/POST `/v1/persons`, `GET /v1/coefficients/current`, POST versions, POST publish e `POST /v1/onboarding/imports` (CSV de unidades, atômico) em `apps/api/src/modules/directorio/` (`app.ts:192-202`). Sem Excel, sem `Idempotency-Key`, sem 202/`import_id`. Copropietario recebe 403 em leitura (`handlers.ts:86`) |
| Schema de contrato de unidad | ausente | `packages/contracts/src/` (council, finance, governance, operations, reservations, security, tenant, workforce) |
| Rótulo de interface "Unidad" | parcial | `apps/web/src/locales/es-CO.ts:97` |
| `unit_id` em reservas | fixture | `apps/api/src/modules/operations/handlers.ts:248,270,289`; `apps/api/src/modules/operations/store.ts:465` |
| Membros de teste por papel | fixture | `apps/api/src/tenant/dev-store.ts:46-50` (membro `residente`) |

## Testes

Estado: T-1 existe (`apps/api/src/tenant/m1-directorio-rls.test.ts:50`); T-3 e T-6 parciais (`apps/api/src/modules/directorio/service.test.ts:87,93,134`); os demais estão planejados.

| ID | Tipo | Cenário | Cobre |
| --- | --- | --- | --- |
| T-1 | integração Postgres (CI `tenant-rls`) | Usuário de coproperty A não lê nem grava `unit` de coproperty B | RN-1, RLS |
| T-2 | integração | Soma de coeficientes ≠ 100 % é rejeitada em publish (422) | RN-2, US-3 |
| T-3 | integração | Import com uma linha inválida não grava nenhuma linha | RN-5, US-2 |
| T-4 | integração | Residente recebe 403 em POST `/v1/units` | Matriz de permissões |
| T-5 | integração | Publicar nova versão de coeficiente não altera versão anterior (imutabilidade) | RN-3 |
| T-6 | unidade | `unit_code` duplicado na mesma copropiedad retorna 409; em copropiedad distinta, aceita | RN-1 |
| T-7 | integração | Copropietario lê apenas a própria unidad | US-4, RN-4 |
| T-8 | unidade | Publicar versão com soma diferente de 100 % retorna 422 `coefficientSumInvalid`; sem regra por país | Validação Σ = 100 % |

Testes de contrato de rota (OpenAPI) só depois de M1-2. Testes de tolerância de arredondamento aguardam D-3.

## Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem principal: `docs/programa/debates/debate-cpo.md`, `debate-cfo.md`, `debate-ccs.md`, `debate-critic.md`, `debate-cto.md`, `debate-legal.md`, `docs/programa/playbook-onboarding-cliente.md`.

| Papel | Posição sobre M1 | Consequência |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | D-1, D-4, D-5, D-6 pendentes |
| CTO | Isolamento via RLS com `SET LOCAL` (ADR-001); jobs com conexão dedicada; spike de fuga cross-tenant em CI (`debate-cto.md:11-39`). | T-1, M1-1, M1-5 |
| SD | Contexto `tenant` e agregado de unidad com dono único; sem duas fontes de verdade (`debate-sd.md:22-27`). | Modelo de dados com `coproperty_id` como dono |
| SA | Fluxo de onboarding L1 → L2 → unidades, com playbook (`debate-sa.md:40`). | Backlog M1-2 e M1-4 |
| DP | Sem impacto direto. Dados pessoais de copropietarios exigem retenção definida (Q-3) e residência de dados por país (Q-9). | Q-3, Q-9 com asesor |
| CPO | M1 é P0 da demo; UX-D1 < 10 min; copropietario não é residente (`debate-cpo.md:42,64,182,323,335,349`). | US-4, US-5, RN-4, M1-4 |
| CFO | Coeficiente versionado com fecha de vigencia; recalcular sem histórico gera actas impugnáveis (`debate-cfo.md:34`). | RN-3, D-4, M1-3 |
| COO | Sem decisão específica de M1; M1 aparece em listas de docs de operação. | Sem impacto adicional |
| CMO | Sem impacto de copy de M1 hoje. | Sem impacto |
| CHRO | Sem impacto direto. Directorio unificado de RH é outro contexto. | Sem impacto |
| CCO | Directorio B2B (M28) é distinto de M1; diretório sem verificação vira phishing (`debate-cco.md:29,89,256,331`). Homônimo gera risco de confusão. | D-5 |
| CCS | Uma cuenta L1 com N copropiedades; piloto único; import de M1 em D0–D7; Company Admin sem auditoria de export é vetor de fuga (`debate-ccs.md:85-135`). | RN-6, RN-7, D-6, US-6 |
| CSO | Sem menção a M1 em `debate-cso.md`. [INFERÊNCIA] Persona (documento, e-mail, teléfono) é PII: acesso por papel e auditoria (RN-7, M2). | Q-3 (retención) e M2 |
| Legal | Votação sem coeficiente válido gera acta impugnável; checklist por tipo; sem certificação falsa (`debate-legal.md:102,115,213`). | RN-2, RN-4, Q-2 |
| Crítico | E0 GO especificação/ADR; GO condicionado para código; R7-H1 a H3; mitigação de cache com prefixo `{coproperty_id}:`; pentest antes de cliente acima de 500 unidades (`debate-critic.md:32,250-258,324`). | C-1 a C-3 |

Conflitos de fonte e decisões pendentes (D-<n>):

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | G-TENANT: `en progreso` na linha de estado. Estado canônico para liberar M1-1 e M1-5. | `critico-consolidado.md:21` | `aceita` (CEO, 2026-12-10): G-TENANT = `en progreso` |
| D-2 | Gate de coeficiente: o texto anterior usava G-LEGAL-OPS; a pergunta sobre coeficientes e quórum está em G-LEGAL-ASM. | `cluster-juridico-privacidade.md:24,26` (G-LEGAL-ASM, G-LEGAL-OPS); pergunta sobre coeficientes em `:235` (dentro de G-LEGAL-ASM, `:225-238`) | `pendente asesor` · **Delegada 2026-12-10:** coeficiente ligado ao G-LEGAL-ASM, não ao G-LEGAL-OPS (atribuição de gate, não conclusão jurídica) ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-3 | Tolerância de soma de coeficientes e tratamento de unidad com coeficiente zero. Sem fonte. | Sem fonte (Q-2) | `pendente asesor` · **Delegada 2026-12-10:** tolerância parametrizável por copropriedade com padrão 0 (exato); coeficiente zero rejeitado até orientação; segue `[PENDENTE-ASESOR]` ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-4 | Versionamento de coeficiente com vigencia entra em E0 ou depois. | `debate-cfo.md:34`; `catalogo-modulos.md:20` | `aceita` (CEO, 2026-12-10): vigência por data entra agora (E0). **Brecha:** `getCurrentCoefficients` (`apps/api/src/modules/directorio/service.ts:248-266`) toma a versão `published` mais recente por `version desc` e não filtra `valid_from <= hoy`. |
| D-5 | Homônimo "Directorio": M1 e M28. Nome de produto. | `catalogo-modulos.md:20`, `:47` | `aceita` (CEO, 2026-12-10): renomear o M1 (nome novo a definir) · **Delegada 2026-12-10:** novo nome do M1: "Unidades y personas" ([detalhe](../../programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-6 | Export de directorio por Company Admin: quem pode e com que auditoria. | `debate-ccs.md:134,140` | `aceita` (CEO, 2026-12-10): administrador e consejo exportam, com registro em log de auditoria |
| D-7 | Brasil (`BR`) fora do sistema (D-O1); nenhuma regra ou dado brasileiro entra no módulo. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

## Perguntas abertas

| ID | Pergunta | Dono | Bloqueia |
| --- | --- | --- | --- |
| Q-1 | Estado canônico de G-TENANT para liberar M1-1 (D-1) | CEO | M1-1, M1-5 |
| Q-2 | Regra jurídica de coeficiente: tolerância de soma, unidade de coeficiente zero, efeito de coeficiente no voto e no quórum virtual. `[PENDENTE-ASESOR]` | Asesor CO + Legal | M1-3, RN-2, RN-4 |
| Q-3 | Prazo de retención de dados pessoais de copropietarios e residentes. `[PENDENTE-ASESOR]` | Asesor CO + DP | Modelo `person` em produção |
| Q-4 | Convenção de nomes de eventos de directorio e prefixo de cache (`{coproperty_id}:`) | CTO | M1-1, eventos |
| Q-5 | Escopo de `director` (leitura ou escrita) e de consejo (leitura) no directorio | CPO + M2 | Matriz de permissões; resolvido (CPO): [DC-2](../../programa/decisoes-cpo-2026-12-09.md); engenharia aplica |
| Q-6 | Migração de `reservations.unit_id` para FK | SD | M1-2 |
| Q-7 | Tempo alvo de import de 1.000 unidades | CTO | M1-4 (NFR) |
| Q-8 | Export de directorio por Company Admin: quem pode e com que auditoria (D-6) | CEO + Legal | Respondida por D-6; rota de export pendente de implementação |
| Q-9 | Residência de dados e transferência internacional de dados de residentes, por país de expansão (LatAm, exceto Brasil, fora do sistema D-O1). `[PENDENTE-ASESOR]` por país | Asesor por país + DP | Expansão para cada país; não bloqueia CO |

## Riscos e dependências (máx 5)

1. **Coeficiente errado em acta.** Soma fora de 100 % ou versão sobrescrita gera acta impugnável. Mitigação: RN-2, RN-3, T-2, T-5. Depende de Q-2.
2. **Fuga cross-tenant em unidad.** Tabela nova sem RLS vaza dados de outra copropiedad. Mitigação: T-1 em CI; G-TENANT fechado. Depende de D-1.
3. **Homônimo M1/M28.** Confusão de produto e de sinal de verificação. Mitigação: D-5.
4. **Import parcial.** Linhas gravadas sem as demais corrompem o inventário. Mitigação: RN-5, T-3.
5. **Regra de país vazando para código.** Constante `CO` no código de validação impede expansão. Mitigação: `jurisdiction_rule` por `country_code` (T-8); revisão de PR contra constante de país.

## Fora de escopo

Itens fora do sistema GestiaPH. Não são recorte de fase deste módulo.

- Brasil (`BR`) fora do sistema (D-O1): nenhuma regra, integração, dado ou campo brasileiro. Dono: CEO. Estado: `aceita` (D-7).
- Parecer jurídico sobre coeficiente (tolerância, unidade de coeficiente zero, efeito no voto): não é produto de software; respondido pelo asesor CO. Dono: asesor CO. Estado: `pendente asesor` (D-2; Q-2).

## Backlog (IDs `M1-<n>`)

| ID | Item | Épica | Dependência de gate | Depende de |
| --- | --- | --- | --- | --- |
| M1-1 | Tabelas planejadas (`unit`, `person`, `unit_membership`, `coefficient_*`, `coproperty_management`, `jurisdiction_rule`) com RLS; `country_code` em `coproperties` e nas entidades de regra | E0 | G-TENANT fechado (D-1) | Q-4 |
| M1-2 | Rotas `/v1/units` e `/v1/persons`; FK de `reservations.unit_id` (Q-6) | E0 | G-TENANT | M1-1; M2 para papéis |
| M1-3 | Versões de coeficiente com soma validada por `jurisdiction_rule` e publicação imutável | E0 | Regra jurídica (Q-2) e D-3, D-4 | M1-1 |
| M1-4 | Onboarding em conjunto e import CSV/Excel atômico | E0 | G-STAGING (UX-D1) | M1-2, M1-3 |
| M1-5 | Teste cross-tenant de unidad no job `tenant-rls` (T-1) | E0 | G-TENANT | M1-1 |
| M1-6 | Auditoria de escritura e export de directorio | E0 | D-6 e M2 | M1-2 |

Ordem: M1-1 → M1-2 → M1-3 → M1-4; M1-5 em paralelo com M1-1; M1-6 depois de M2. M10-4 depende de M1 implementado (`M10-asambleas.md`).

Links relativos usados neste arquivo: `../../product/modulo-empresa-administradora.md`, `../../programa/catalogo-modulos.md`, `../../programa/critico-consolidado.md`, `../../programa/debates/debate-cpo.md`, `../../programa/debates/debate-cfo.md`, `../../programa/debates/debate-ccs.md`, `../../programa/debates/debate-critic.md`, `../../programa/debates/debate-cto.md`, `../../programa/debates/debate-legal.md`, `../../programa/playbook-onboarding-cliente.md`, `../../programa/gates/cluster-juridico-privacidade.md`, `../../programa/gates/cluster-hardware-movel-integraciones.md`, `../../programa/auditoria-individual-modulos-personas.md`, `../../programa/acta-tipo-traspaso-administradora.md`, `../../architecture/adr/ADR-001-multi-tenant-rls.md`, `../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md`, `../../architecture/blueprint-tenant-rls.md`, `../../engineering/plataforma-comunicaciones-notificaciones-eventos.md`, `../../product/modulo-directorio-administradoras-licenciadas.md`, `../../product/modulo-cambio-administradora.md`, `./M2-acceso-roles.md`, `./M8-cartera.md`, `./M10-asambleas.md`, `./M28-directorio-administradoras.md`, `./M31-cambio-administradora.md`, `./M13-fiscal-contabilidad.md`, `./README.md`.
