---
modulo: M16
estado: parcial
completude: 75
dono: INT
prioridade: P1
---

# M16 Documentos y contratos: spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 75% · P1 · dono INT — [índice único de módulos](../../modulos/README.md). 8 tabelas (0098), 14 rotas, web admin+residente, S3; destrava M23/M26. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Revisão DoR 2026-12-11: correções de evidência e gates aplicadas; estado de preparação segue bloqueado até parecer do qa-spec.

Status de evidência: `parcial`. Há código M16 no HEAD desta branch (`apps/api/src/modules/documents/`, rotas em `apps/api/src/app.ts:525-550`, tabelas em `apps/api/src/db/schema.ts:1786-2018`, migração `apps/api/db/migrations/0098_m16_m53.sql`); testes existem mas não foram executados nesta revisão. Implementação em revisão no PR #224 (`feat(documents): M16`, draft, aberto). Ver seção 9.
Status de preparação: `bloqueado`. Bloqueiam: G-LEGAL-ESIGN, G-LEGAL-ASM, G-LEGAL-MSA e G-GOOGLE-WORKSPACE abertos; Q-5 (nome do módulo, CEO) sem decisão, que bloqueia M16-1. G-TENANT foi cumprido somente na etapa 1/E0.2 por ADR-036; isso não declara M16 completo nem GO de produção, e B' segue como gate de go-live. Dono: CEO (D-2, D-7, D-15 pendentes; Q-5); asesor (D-5, D-6 provisórios; Q-1 a Q-3, Q-7). D-1, D-3, D-8, D-9, D-16 a D-18 estão `aceita` por delegação do dono ao coordenador (2026-12-10), sem marca CEO (seção 12).
Jurisdição: `CO`. O núcleo é neutro: nenhuma constante de país no código; regras legais entram como dado em `jurisdiction_rule`. Países além de CO dependem de pacote próprio (D-7).

Fontes: [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) (draft), [modulo-workflows-aprobacion-firma-electronica](../../product/modulo-workflows-aprobacion-firma-electronica.md) (M36, accepted), [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md), [ADR-018](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md).

## 1. Escopo

Entra (escopo completo do módulo):
- Repositório documental por copropiedad, com pastas por categoria: GOV, REG, LEG, FIN, PRV, INS, SST (taxonomia da fonte de produto; ver D-9).
- Versões de documento, estados `draft → in_review → approved → published → superseded → archived`, e publicação a residentes (wireframe J18 em [wireframes-texto-j17-j18-citofonia-documentos](../../archive/2026-12/programa/wireframes-texto-j17-j18-citofonia-documentos.md)).
- Anexos de actas de M10 e rendição de M32 como documentos publicáveis.
- Registro de acesso por documento (log append-only).
- Ponte com M38 em modo somente metadados (ADR-018).
- Solicitação de firma via M36 com espelho de estado no documento (ver RN-7).
- Pacote de país para validade de assinatura e de contrato (seção 8): regras como dado, adaptador por `country_code`, `CO` como única implementação.

Fora do sistema: ver seção 14 (cada item com D-n).

Sequência de entrega pela fonte de produto (citação, não limite): P1 repositório, RBAC e upload; P2 versões e publicação; P3 ponte M38 e firma M36. Épica no catálogo: `E6 ext.` ([catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md), linha `| **M16** | Documentos y contratos |`, hoje na linha 35).

## 2. Bloqueios

| Gate / ADR | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-TENANT | **Cumprida na etapa 1/E0.2** por ADR-036 (2026-12-11, `[DECIDIDO-CEO 2026-12-11, revogável]`, seguindo parecer do CISO sobre a main `8d9152ed`). Isso não é GO de produção nem conclusão de M16 | T-12 continua obrigatório como prova do módulo; a etapa 2/B' é gate de go-live | [ADR-036](../../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md), seção "Fechamento do gate G-TENANT"; [decisoes-autonomas](../../archive/2026-12/programa/gates/decisoes-autonomas.md) L19 |
| G-LEGAL-ASM | `abierto` (registro canônico) | publicação de actas | [decisoes-autonomas](../../archive/2026-12/programa/gates/decisoes-autonomas.md) L43 |
| G-LEGAL-ESIGN | `abierto` (dono Legal + CPO). Não consta em `decisoes-autonomas.md` | solicitudes de firma e copy de validez | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L46; [cluster-juridico-privacidade](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md) |
| G-LEGAL-MSA | `abierto` (não consta em `decisoes-autonomas.md`) | contrato SaaS e anexo 1581 antes do primeiro pagador | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L24; [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) L147 |
| G-GOOGLE-WORKSPACE | `abierto` (registro canônico) | ponte Drive (M38) | [decisoes-autonomas](../../archive/2026-12/programa/gates/decisoes-autonomas.md) L36; [debate-cto-m37-m38-plataforma](../../archive/2026-12/programa/debates/debate-cto-m37-m38-plataforma.md) L41 (sem produção até DPA) |
| ADR-005 | `accepted` (CEO, 2026-12-08) | firma nativa sem provedor externo | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| ADR-018 | `accepted` | titularidade Google do conjunto | [ADR-018](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md) |
| ADR-020 | `proposed` | outbox e envelope de eventos | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (campo `status`) |
| Pacote de país (D-J1) | proposta; ADR-022 não existe em `docs/architecture/adr/` | `jurisdiction_rule` e adaptadores de firma/validade | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |

## 3. Atores, permissões e matriz de partes

Papéis reais (`Role` em `apps/api/src/auth/roles.ts:6`): `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `supervisor_seguridad`, `staff`, `residente`, `copropietario`. O papel `legal_external` citado na fonte de M36 não existe em `roles.ts` (D-8).

Matriz planejada (V = ver; E = editar draft; A = aprovar via M36; P = publicar; X = arquivar; L = ver log de acesso). Vazio = sem acesso.

| Papel | GOV / REG / PRV / INS / SST | LEG | FIN | Ações |
| --- | --- | --- | --- | --- |
| `admin_ph` | V, E | V se delegado (Q-8) | V | E, P, X |
| `director` | V | V | V | P, X, L |
| `accountant` | V | sem acesso | V, E | E em FIN |
| `presidente_consejo` | V | V | V | A |
| `consejero` | V | V | sem acesso | A |
| `tesorero_consejo` | V | sem acesso | V | A em FIN |
| `secretario_consejo` | V, E | V | sem acesso | A, P (actas) |
| `revisor_fiscal` | V | sem acesso | V | L |
| `porteria`, `staff` | sem acesso | sem acesso | sem acesso | nenhuma |
| `residente`, `copropietario` | V somente `published` | sem acesso | sem acesso | nenhuma |

Regra: apenas o consejo aprova conforme quórum de M36. `admin_ph` não firma como consejo.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | consultar actas, reglamento e documentos publicados do conjunto | ver e baixar só `published` do próprio tenant (RN-10) | não redistribuir documento interno obtido por outro canal | publicados (exceto LEG/FIN) | — | cuota que financia o repositório (M8/M9) | SAC/PQRS sobre documento ausente, desatualizado ou publicação indevida |
| Admin_ph (administradora) | repositório ordenado por categoria, prova de publicação | subir, editar draft, publicar aprovado, arquivar | nunca aprovar/firmar como consejo; LEG só com delegação (Q-8); hash e categoria corretos (RN-1/RN-4) | GOV/REG/PRV/INS/SST/FIN; LEG se delegado | publicação e arquivamento dentro da máquina de estados (RN-2) | — (honorários da administradora fora de M16) | — |
| Director | visão completa e trilha de acesso | ver todas as categorias, publicar, arquivar, ver log | não editar draft (fronteira provada no #761); não aprovar sem quórum M36 | todas as categorias + `document_access_log` | publicação/arquivamento | — | apontar acesso indevido pelo log |
| Consejo (presidente/consejero/tesorero/secretario) | governança documental e actas fiéis | aprovar via M36 conforme quórum; secretario publica actas e edita draft | aprovação só pelo fluxo M36 (RN-7), nunca edição manual de status | GOV/REG/LEG; FIN conforme papel (§3) | aprovação (A) | — | impugnar acta/documento pelo canal de governança (M10/M46) |
| Accountant | suporte documental financeiro | ver GOV/REG/PRV/INS/SST, editar draft FIN | sem acesso a LEG; FIN íntegro para rendição (M32) | FIN + categorias gerais | draft FIN | — | — |
| Revisor_fiscal | fiscalizar sem alterar | ver categorias gerais e FIN, ver log de acesso | somente leitura; sem LEG | GOV/REG/PRV/INS/SST/FIN + log | — | — | observação de revisoría sobre documento ausente/inconsistente |
| Portería/staff/supervisor_seguridad | — | sem acesso ao repositório | não solicitar documento interno por fora do sistema | nada | — | — | SAC interno se documento operacional faltar |
| Profissional externo (advogado/contador do conjunto ou do residente) | documento do caso que atende | acesso só por concessão registrada (`document_download_grant`) e limitada ao documento | uso restrito à finalidade; sem papel `legal_external` no código (D-8) | só o documento concedido | — | honorários fora do app (regra de pagamentos: terceiro nunca pelo app) | SAC sobre concessão negada/expirada |
| Plataforma (GestiaPH) | isolamento tenant, retenção e prova de acesso | — | RLS por `coproperty_id`, `storage_ref` tenant-scoped (RN-5), log append-only na leitura (RN-11), retenção por `jurisdiction_rule` (RN-9), sem copy de validez legal sem dictamen (RN-8, G-LEGAL-ESIGN) | metadados operacionais, sem conteúdo de tenant (D16: suporte somente leitura auditado) | — | custo de storage/operação | — |
| Google Drive do conjunto (M38) | não duplicar arquivos | — | ponte só metadados + `drive_file_id`, bytes não copiados (RN-6, ADR-018); sem produção até DPA (G-GOOGLE-WORKSPACE) | metadados vinculados | — | conta do conjunto, fora da plataforma | — |

Aceite da matriz: nenhum papel fora da tabela §3 ganha acesso por esta
matriz; `published` é o único estado visível ao residente; aprovação
continua exclusiva do consejo via M36; toda leitura de conteúdo grava
log (RN-11). Testes que provam as fronteiras: suíte de regras de
documentos (`apps/api/src/modules/documents/rules.test.ts`, incl. a
negativa de edição de draft pelo director do #761) e testes
cross-tenant do módulo.

## 4. Histórias e regras

US-1: Como `admin_ph`, quero subir um documento com categoria e versão, para manter o repositório do conjunto.
US-2: Como `secretario_consejo`, quero publicar uma acta aprovada, para que os residentes a consultem.
US-3: Como `residente`, quero ver só os documentos publicados do meu conjunto, para não acessar material interno.
US-4: Como `admin_ph`, quero solicitar firma de um documento via M36, para registrar aprovação formal (bloqueado por G-LEGAL-ESIGN).
US-5: Como `director`, quero ver quem acessou cada documento, para auditoria (M34).
US-6: Como `director`, quero vincular uma pasta de Drive do conjunto (metadados apenas), para não duplicar arquivos (M38).

RN-1: Categoria é um dos valores GOV, REG, LEG, FIN, PRV, INS, SST. Fonte: [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md). Lista pendente de confirmação (D-9).
RN-2: Transições fora da máquina de estados são rejeitadas (409). Publicação só a partir de `approved`. Fonte: produto.
RN-3: Soft-delete por 30 dias antes de purga. Valor de produto, sem fonte legal: `[PENDENTE-ASESOR]` (Q-2, D-6).
RN-4: Upload calcula SHA-256 no servidor e compara com o informado pelo cliente. Divergência: 422. Fonte: produto (hash SHA-256 nos metadados).
RN-5: `storage_ref` é tenant-scoped; nenhum caminho global. Fonte: [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) (storage tenant-scoped).
RN-6: Pasta Drive vinculada guarda só metadados e `drive_file_id`; bytes não são copiados. Fonte: [ADR-018](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md).
RN-7: Status `approved` só é gravado quando M36 emite `document.signing.completed` (status `completado`). Nunca por edição manual. Mapeamento de estados em D-2. Fonte: [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) e [M36](../../product/modulo-workflows-aprobacion-firma-electronica.md).
RN-8: Nenhum texto de UI ou API afirma equivalência notarial ou validez legal sem dictamen. Copy de validez de firma depende de G-LEGAL-ESIGN. Disclaimer Ley 527 em toda tela de firma (decisão do [debate-cfo-m35-m36](../../archive/2026-12/programa/debates/debate-cfo-m35-m36-finanzas-aprobaciones.md) L43). Base legal: `[PENDENTE-ASESOR]` (Q-1).
RN-9: Período de retenção por categoria vem de `retention_policy` (política única, abaixo), não de `jurisdiction_rule` (`retention.<categoria>`), não de constante. Valores de produto (GOV permanente + mínimo legal; FIN 10 anos; LEG arquivo + 5 anos; SST 20 anos referencial) são proposta de produto `[PENDENTE-ASESOR]` (Q-2, D-5), não prazo legal. **Política única (#392):** o período mora em `retention_policy` ([retencao-politica-unica.md](../../seguranca/retencao-politica-unica.md): uma linha por país/categoria, `period_months` nulo = não purgar, purga desligada por padrão), não em `jurisdiction_rule` nem em constante; a linha entra só por parecer, com base legal e gatilho. Biometria/reconhecimento facial: fora do sistema (D-18 aceita; ver divergência de huella de staff em M39, `[PENDENTE-CSO]`).
RN-10: Acesso de residente é filtrado por `status = published` e `coproperty_id` da sessão (RLS). Fonte: produto (RLS por `coproperty_id`).
RN-11: Toda leitura de conteúdo (download) grava `document_access_log` na mesma transação. Fonte: produto (DocumentAccessLog).

## 5. Modelo de dados

As tabelas `document_*` existem em `apps/api/src/db/schema.ts` (`documentFolders` :1786, `documentAssets` :1807, `documentVersions` :1852, `documentPublications` :1898, `documentAccessLog` :1935, `documentSignatureRequests` :1963, `documentApprovalUses` :1993, `documentDownloadGrants` :2018) e na migração `apps/api/db/migrations/0098_m16_m53.sql` (RLS habilitado). Os campos abaixo são o contrato da spec; divergências de nome ou de tipo estão em §9. Tabelas com `coproperty_id` recebem RLS com `current_setting('app.coproperty_id')`, padrão de `apps/api/src/db/schema.ts`. `country_code` é `char(2)` ISO 3166-1 alpha-2 em toda entidade com regra ou valor de jurisdição.

`document_folder`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | chave de tenant, RLS |
| country_code | char(2) | não | não | jurisdição |
| category | text (enum) | não | não | GOV, REG, LEG, FIN, PRV, INS, SST |
| name | text | não | não | |
| created_at | timestamptz | não | não | |

Unicidade: `(coproperty_id, category, name)`.

`document_asset`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| folder_id | uuid | não | não | FK `document_folder` |
| title | text | não | não | |
| status | text (enum) | não | não | máquina de estados RN-2 |
| current_version_id | uuid | sim | não | FK `document_version` |
| deleted_at | timestamptz | sim | não | soft-delete RN-3 |
| created_by | uuid | não | sim | referência a pessoa |
| created_at, updated_at | timestamptz | não | não | |

Índices: `(coproperty_id, status)`, `(coproperty_id, folder_id)`.

`document_version`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| asset_id | uuid | não | não | FK |
| version_no | integer | não | não | sequencial por asset |
| storage_ref | text | não | não | tenant-scoped (RN-5) |
| sha256 | char(64) | não | não | RN-4 |
| size_bytes | bigint | não | não | |
| mime_type | text | não | não | lista permitida |
| created_by | uuid | não | sim | |
| created_at | timestamptz | não | não | |

Unicidade: `(asset_id, version_no)`. Índice: `(coproperty_id, sha256)`.

`document_publication`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| asset_id, version_id | uuid | não | não | |
| published_by | uuid | não | sim | |
| published_at | timestamptz | não | não | |
| audience | text | não | não | `residents` |

Unicidade parcial: uma publicação ativa por `version_id`.

`document_access_log` (append-only)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| asset_id | uuid | não | não | |
| actor_person_id | uuid | não | sim | identifica quem leu |
| action | text | não | não | `view`, `download` |
| created_at | timestamptz | não | não | |

Retenção do log: `jurisdiction_rule` (`retention.access_log`), `[PENDENTE-ASESOR]`.

`signature_request` (espelho de M36)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| version_id | uuid | não | não | FK `document_version` |
| m36_envelope_id | uuid | não | não | unicidade |
| mirrored_status | text | não | não | estado copiado de M36 |

`jurisdiction_rule` (catálogo global, sem `coproperty_id`; existe em `apps/api/src/db/schema.ts`, `jurisdictionRules`, :708)
| Campo (schema real) | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| country_code | char(2) | não | não | parte da PK |
| rule_key | text | não | não | parte da PK; ex.: `retention.gov`, `esign.validity_basis`, `contract.signing_authority`, `document.package` |
| rule_value | jsonb | não | não | valor da regra (a spec antiga chamava `value`) |
| source_ref | text | não | não | fonte citada; check `length > 0` (`jurisdiction_rule_source_check`) |
| valid_from | date | não | não | parte da PK (a spec antiga chamava `effective_from`) |

PK: `(country_code, rule_key, valid_from)`. Tabela de catálogo, sem RLS por tenant; `gestiaph_app` tem só SELECT, escrita pelo owner via migração revisada. A coluna `legal_status` (`verified` / `PENDENTE-ASESOR`) citada em §8 não existe no schema; é lacuna a fechar antes de M16-7 (ver §9).

## 6. API

As rotas `/v1/documents*` existem em `apps/api/src/app.ts:525-550` (handlers em `apps/api/src/modules/documents/handlers.ts`). A tabela abaixo é o contrato alvo; rotas presentes no código e ausentes aqui são listadas em §9.

Escritas com `Idempotency-Key` (recomendado, sem escrita financeira): `POST` de upload, versão, aprovação e publicação. Mesma chave com corpo igual retorna a resposta original; corpo diferente retorna 409 `IDEMPOTENCY_CONFLICT`.

| Método | Caminho | Papel | Entrada | Resposta | Erros (HTTP + código) |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/documents/folders` | `admin_ph`, `director`, `accountant`, `secretario_consejo`, `residente` (só publicados) | — | 200 lista de pastas | 401 `UNAUTHENTICATED`; 403 `FORBIDDEN_ROLE` |
| POST | `/v1/documents/assets` | `admin_ph`, `secretario_consejo` | `category`, `title`, `sha256`, `mime_type`, `size_bytes` + arquivo | 201 `document_asset` com versão 1 | 400 `VALIDATION_FAILED`; 413 `FILE_TOO_LARGE`; 415 `UNSUPPORTED_MEDIA_TYPE`; 422 `HASH_MISMATCH`; 422 `JURISDICTION_RULE_MISSING` |
| GET | `/v1/documents/assets?category=` | por RBAC (seção 3) | query | 200 lista paginada | 400 `VALIDATION_FAILED` |
| GET | `/v1/documents/assets/:id` | por RBAC | — | 200 `document_asset` | 404 `NOT_FOUND` (inclusive outro tenant) |
| POST | `/v1/documents/assets/:id/versions` | `admin_ph`, `secretario_consejo` | arquivo, `sha256` | 201 `document_version` | 409 `INVALID_STATE_TRANSITION` (status `archived`); 422 `HASH_MISMATCH` |
| POST | `/v1/documents/assets/:id/submit-review` | `admin_ph`, `secretario_consejo` | — | 200 | 409 `INVALID_STATE_TRANSITION` |
| POST | `/v1/documents/assets/:id/approve` | `consejero`, `presidente_consejo`, `tesorero_consejo` (quórum via M36) | `envelope_id` | 200 | 403 `FORBIDDEN_ROLE`; 409 `QUORUM_NOT_MET` |
| POST | `/v1/documents/assets/:id/publish` | `secretario_consejo`, `director`, `admin_ph` | `version_id` | 201 `document_publication` | 409 `INVALID_STATE_TRANSITION` (não `approved`) |
| POST | `/v1/documents/assets/:id/archive` | `director`, `admin_ph` | — | 200 | 409 `INVALID_STATE_TRANSITION` |
| GET | `/v1/documents/assets/:id/download` | por RBAC | — | 200 URL assinada de vida curta; grava `document_access_log` | 403 `FORBIDDEN_ROLE`; 404 `NOT_FOUND` |
| GET | `/v1/documents/assets/:id/access-log` | `director`, `revisor_fiscal` | query | 200 lista | 403 `FORBIDDEN_ROLE` |
| POST | `/v1/documents/assets/:id/signature-requests` | `admin_ph` | `version_id`, firmantes | 201 (planejado) | 409 `SIGNATURE_GATE_CLOSED` (enquanto G-LEGAL-ESIGN aberto); 422 `JURISDICTION_RULE_MISSING` |
| POST | `/v1/documents/drive-links` | `director` (M38) | `drive_file_id` | 201 metadados | 409 `GOOGLE_NOT_CONNECTED` (G-GOOGLE-WORKSPACE) |

## 7. Eventos

Entrega: outbox transacional por ADR-020 (`proposed`): a linha `domain_event` é gravada na mesma transação da mudança de estado, e o relay publica no transporte de eventos. Nenhum evento de M16 usa MQTT (MQTT é de M12, IoT). A referência de outbox em [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) L39 aponta para ADR-002, que trata de Wompi (D-3).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `document.version.created` | M16 | M34 (trilha) | `event_id`, `coproperty_id`, `country_code`, `asset_id`, `version_id`, `occurred_at`, `actor_person_id` | outbox |
| `document.asset.published` | M16 | M6 (aviso ao residente), M34 | mesmo + `publication_id` | outbox |
| `document.asset.archived` | M16 | M34 | mesmo | outbox |
| `document.signing.completed` | M36 | M16 (RN-7) | `event_id`, `coproperty_id`, `country_code`, `envelope_id`, `version_id`, `occurred_at` | outbox (M36) |
| `document.signing.declined` | M36 | M16 | mesmo, sem `version_id` novo | outbox (M36) |

Consumidores são idempotentes por `event_id` (`processed_event`, ADR-020).

## 8. NFR

Jurisdição (CO) e reutilização:
- Específico de Colômbia (não reutilizar sem adaptação): Ley 675/2001 (atas e reglamento de PH; mínimo de retenção GOV, `[PENDENTE-ASESOR]`); Ley 527/1999 (base de validez de mensagem de dados e firma, `[PENDENTE-ASESOR]`); Ley 1581/2012 (habeas data, ROPA via M34, `[PENDENTE-ASESOR]`); `America/Bogota`, `es-CO` e `COP` como valores do pacote CO.
- Reaproveitável: modelo com `country_code`; taxonomia de categorias por configuração; máquina de estados; hash SHA-256; log de acesso append-only; outbox; RLS; contrato de envelope de firma; adaptador de validade.
- Integrações de documento e firma seguem o núcleo em [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md): país novo exige pacote próprio, revisão de advogado local e ADR.

Pacote de país para assinatura e validade contratual:
1. Dados, não código: `jurisdiction_rule` com `rule_key` `esign.validity_basis`, `esign.levels`, `contract.signing_authority`, `document.pii_basis`, `retention.<categoria>`. Cada linha traz `source_ref` e `legal_status`.
2. Adaptador: interface `SignatureValidityPolicy` resolvida por `country_code` em um registro de pacotes. Nenhum desvio por país existe no núcleo.
3. Implementação de pacote: `CO` (único existente; demais países, D-7). Ausência de regra para o `country_code` do tenant retorna 422 `JURISDICTION_RULE_MISSING`; não há valor padrão.
4. Guarda de país sem pacote (D-J3, D-7, `pendente CEO`): criação de tenant ou documento com `country_code` sem pacote `jurisdiction_rule` é recusada na aplicação.
5. Evidência de firma não é tratada como equivalente entre países: cada pacote declara seu nível de validez.

Outros requisitos:
- Retenção: por `jurisdiction_rule` (RN-9). Purga somente por job com registro em M34.
- Auditoria: `document_access_log` e `document.*` no outbox; retenção do log `[PENDENTE-ASESOR]`.
- Fuso e locale: `America/Bogota` e `es-CO` vêm do pacote CO, aplicados por copropiedade; datas em `timestamptz`.
- Moeda: somente em PRV, quando houver valor de contrato, em ISO 4217 pelo pacote (CO = `COP`).
- Residência de dados: local de `storage_ref` por país é `[PENDENTE-ASESOR]` (D-J5, Q-6).
- Performance: download por URL assinada de vida curta; nenhum arquivo passa pelo banco.

## 9. Estado real no repo

Evidência de cada item (verificada com grep/git no HEAD desta branch, 2026-12-11):
- Papéis reais: `Role` em `apps/api/src/auth/roles.ts:6`. Inclui `platform_*` e `supervisor_seguridad`, ausentes da lista da seção 3 antes desta correção. `legal_external` não existe.
- Rotas reais: `apps/api/src/app.ts:525-550` (`/v1/documents/folders`, `assets`, `assets/:id`, `versions`, `submit-review`, `return-draft`, `approve`, `publish`, `archive`, `download`, `access-log`, `signature-requests`, `drive-links`, `files/:coproperty_id/:grant_id`). Divergências com §6: `DELETE /v1/documents/assets/:id` (`app.ts:529`), `POST .../return-draft` (`:536`) e `GET /v1/documents/files/:coproperty_id/:grant_id` (`:550`) estão no código e não na §6. Handlers: `apps/api/src/modules/documents/handlers.ts`; regras: `rules.ts`; serviço: `service.ts`.
- Aprovações: são Postgres, não fixture. Tabela `approval` em `apps/api/src/db/schema.ts:847` e `approvalVote` em `:879`; o store `apps/api/src/modules/governance/store.ts` (tipo `ApprovalRecord`, :11) lê via `approval`. Rota: `POST /v1/governance/approvals/:id/vote` em `app.ts:390`. `apps/api/src/modules/domain/dev-fixtures.ts` não contém `ApprovalRecord`.
- Esquema de banco: `apps/api/src/db/schema.ts`: `managementCompanies` (:73), `coproperties` (:91), `memberships` (:122); tabelas `document_*` em :1786-2018; `jurisdictionRules` (`jurisdiction_rule`) em :708-720, com colunas diferentes da §5 (`rule_value`, `valid_from`, sem `legal_status`).
- Migrações: `apps/api/db/migrations/0098_m16_m53.sql` cria as tabelas `document_*` com RLS. A `jurisdiction_rule` tem comentário de origem em `schema.ts:1780`; confirmar em migração antes de M16-7.
- RLS real: `apps/api/db/migrations/0001_tenant_rls.sql:1-3` (coproperties, management_companies, memberships).
- Contratos: `packages/contracts/src/operations.ts:9` (`council_signature_required`). Schemas de documento em `packages/contracts/src/`: não verificado nesta revisão.
- Web: `apps/web/src/features/documentos/` (`pages/DocumentosPage.tsx`, `DocumentoDetailPage.tsx`, `ResidenteDocumentosPage.tsx`; componentes `UploadDocumentDialog`, `ApproveDocumentDialog`, `SignatureGateCard`, `AccessLogCard`). A string `Requiere firma del consejo` não existe em `apps/web/src/locales/es-CO.ts` (busca vazia nesta revisão); a referência anterior a `es-CO.ts:56` foi removida.
- Armazenamento: `apps/api/src/modules/documents/storage.ts` (e `s3-storage.test.ts`). A spec anterior dizia que não havia código de upload; isso está desmentido.
- Testes existentes: `apps/api/src/modules/documents/rules.test.ts`, `documents-db.test.ts`, `storage.test.ts`, `s3-storage.test.ts`. Não executados nesta revisão; os testes T-1 a T-13 de §10 continuam planejados como casos alvo.
- Implementação e PR: o código M16 é tocado pelo PR #224 (`feat(documents): M16`, draft, aberto, head `claude/project-thread-j8t9st`, base `main`). Lista de arquivos do PR inclui `apps/api/db/migrations/0057_m16_documentos.sql`, que não existe no HEAD desta branch; a numeração de migração do PR e do HEAD diverge e deve ser conciliada antes do merge.

Estado de evidência: `parcial` (código presente, testes não executados nesta revisão). Os itens de §5 e §6 que não batem com o código estão listados acima.

## 10. Testes

Testes planejados (serão escritos com a implementação; não são executados nesta fase). Cada um falha se o defeito indicado existir.

- T-1 (RN-10, US-3): residente lista documentos de outra copropiedade e documentos não publicados. Falha se o filtro de `status` ou RLS faltar.
- T-2 (RN-4): upload com `sha256` do cliente diferente do calculado retorna 422 e não grava versão. Falha se o servidor confiar no hash do cliente.
- T-3 (RN-2): `published → draft` retorna 409 e status não muda. Falha se a máquina de estados não for aplicada na escrita.
- T-4 (RN-7, C-2): evento `document.signing.declined` não altera `approved`. Falha se a aprovação for gravada por cópia de estado.
- T-5 (RN-8, Q-1): solicitação de firma com `SIGNATURE_GATE_CLOSED` ativo não cria envelope. Falha se o gate não for lido da configuração.
- T-6 (seção 8, pacote): tenant com `country_code` sem `jurisdiction_rule` recebe 422 e não usa valor de CO. Falha se houver padrão de país no código.
- T-7 (RN-6): vínculo Drive não grava bytes nem `storage_ref`. Falha se a ponte copiar conteúdo.
- T-8 (RN-3): soft-delete oculta o asset sem apagar `document_version`. Falha se o delete for físico na requisição.
- T-9 (RN-11): download grava `document_access_log` na mesma transação; se a escrita de log falhar, o download falha. Falha se o log for gravado depois e falhar em silêncio.
- T-10 (seção 6, Idempotency-Key): mesmo `POST` com mesma chave retorna a mesma versão; corpo diferente retorna 409. Falha se houver versões duplicadas.
- T-11 (seção 7, outbox): `publish` com falha na transação não emite `document.asset.published`. Falha se o evento for publicado fora da transação.
- T-12 (G-TENANT): leitura de `GET /v1/documents/assets/:id` de outro `coproperty_id` retorna 404. Falha se o RLS não estiver ativo na transação.
- T-13 (seção 8, guarda de país): criação de documento com país fora da fase recebe recusa. Falha se o registro de pacotes carregar país não aprovado.

## 11. Debate e decisões

Debate de simulação (não é decisão do CEO). Posições derivadas das fontes citadas.

| Papel | Posição | Objeção / condição | Fonte |
| --- | --- | --- | --- |
| CEO | Custódia e nome do módulo são decisões da CEO (D-1, Q-5). | Sem decisão, M16-1 não começa. | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md), linha `| **M16** |` (:35) e linha do nome alternativo "Proveedores y compras" (Q-5) |
| CTO | RLS por `coproperty_id`; storage tenant-scoped; outbox por ADR-020. | G-TENANT cumprido na etapa 1/E0.2 por ADR-036; isso não comprova tabelas ou testes de M16. Cada tabela M16 exige RLS e teste de fuga próprios; B' permanece gate de go-live. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); critico L25 |
| SD | Contexto `documents` separado de `governance` e de `finance`. | Evita acoplar aprovação de M36 ao repositório. | [M36](M36-firma-aprobaciones.md) |
| SA | Adaptador de validade e de storage por interface; M36 e M38 como integrações por evento. | Sem provedor de firma externo (ADR-005). | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| DP | Pacote de país como dado; `country_code` em toda entidade com regra; sem constante de país. | Residência de dados é `[PENDENTE-ASESOR]` (D-J5). | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| CPO | Fases P1–P3; residente lê só publicados; taxonomia de produto. | Taxonomia é draft (D-9); G-LEGAL-ASM bloqueia atas. | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) |
| CFO | Firma só com G-LEGAL-ESIGN; custo de storage e retenção como parâmetros. | Disclaimer Ley 527 em toda UI de firma (debate-cfo L41–L43). | [debate-cfo-m35-m36](../../archive/2026-12/programa/debates/debate-cfo-m35-m36-finanzas-aprobaciones.md) |
| COO | Publicação de atas pelo secretário; traspaso de administradora como pacote de documentos. | Traspaso depende de M31 e do modelo de acta. | [M31](M31-cambio-administradora.md); [acta-tipo-traspaso](../../archive/2026-12/programa/acta-tipo-traspaso-administradora.md) |
| CMO | Nenhuma copy de "contrato válido" ou "notarial". | Viola ADR-005 se usada. | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| CHRO | Sem impacto direto: contrato trabalhista não está na taxonomia. | Se SST entrar com dado de trabalhador, reabrir com DP e CHRO. | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) |
| CCO | Contratos PRV de proveedores (M24) seguem este repositório. | Contrato SaaS com administradora é G-LEGAL-MSA, separado. | [M24](M24-proveedores.md); critico L28 |
| CCS | Residente acessa só publicados; avisos via M6. | Aviso de publicação depende de M6 aprovado. | [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md) |
| CSO | Log de acesso, criptografia em repouso e URL assinada de vida curta. | Documento com PII de residente exige avaliação de residência de dados (Q-6). | [cluster-juridico-privacidade](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md) |
| Legal | Validez de firma, retenção e MSA exigem advogado local. | Sem dictamen, nenhuma copy de validez (G-LEGAL-ESIGN). | [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) L5 e L147 |
| Crítico | Bloqueia qualquer uso como prova legal sem dictamen. | C-1 a C-5 abaixo. | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) |

Objeções do Crítico:
- C-1: vender firma como notarial ou com validez legal garantida. Proibido (ADR-005).
- C-2: `approved` gravado sem `completado` de M36 cria registro sem evidência.
- C-3: retenção por número sem fonte é falha de conformidade. Todos os prazos ficam `[PENDENTE-ASESOR]`.
- C-4: GestiaPH custodiar arquivos oficiais do conjunto sem DPA e sem decisão de custódia (D-1).
- C-5: desvio por país codificado no núcleo (ramo condicional por código de país) torna a expansão um fork.

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Custódia de arquivos oficiais: GestiaPH guarda os arquivos firmados (produto M16/M36, "nuestra custodia") ou o conjunto mantém a titularidade no Drive (ADR-018). | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md); [ADR-018](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md) | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): GestiaPH guarda os arquivos firmados, com cópia na titularidade do conjunto; texto jurídico de custódia sujeito à revisão do asesor; **reconciliação RF-124 (2026-12-14):** esta é a fonte canônica (`storage_ref` do M16) e o M38 D-13/RN-6 foram alinhados a ela — a cópia no Drive do conjunto é espelho `drive_file_id`, não fonte primária; a titularidade do conteúdo segue do conjunto (ADR-018) |
| D-2 | Mapeamento de estados: M36 (`borrador`, `en_firma`, `completado`, `rechazado`, `vencido`) para M16 (`draft`…`archived`); proposta `completado → approved`. | [M36](../../product/modulo-workflows-aprobacion-firma-electronica.md); produto M16 | pendente CEO |
| D-3 | Referência de outbox: ADR-005 L39 cita ADR-002 (Wompi); outbox está em ADR-020 (`proposed`). | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) L39; [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md); [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): a referência de outbox é o ADR-020; corrigir a citação no ADR-005 quando o ADR-020 for aceito: referência cruzada corrigida, sem mudar decisão |
| D-4 | Estado de G-LEGAL-ASM: `abierto` (D-O3 §3; critico L29 `en progreso` vs L84 `abierto`). | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) | resolvido |
| D-5 | Períodos de retenção por categoria (FIN 10 anos, LEG +5, SST 20, GOV mínimo legal). | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: FIN 10 anos, LEG vigência +10, SST 20, GOV permanente ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m16-d-5-retenção-por-categoria)) |
| D-6 | Soft-delete de 30 dias. | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: sem fonte legal; não vale para pedido de supressão do titular ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m16-d-6-janela-de-soft-delete-de-30-dias)) |
| D-7 | Pacote de país para validade de firma e de contrato (`jurisdiction_rule` + adaptador), com CO como única implementação. Referência a ADR-022 removida (ADR-022 não existe no repo); depende de D-J1. | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) | pendente CEO (D-J1) |
| D-8 | Papel `legal_external` citado por M36 não existe em `roles.ts:6-19`. | [M36](M36-firma-aprobaciones.md); `apps/api/src/auth/roles.ts` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): criar o papel legal_external em roles.ts, exigido pelo M36: papel já citado por outra spec |
| D-9 | Taxonomia de categorias (GOV, REG, LEG, FIN, PRV, INS, SST) e status de produto `draft`. | [modulo-documentos-contratos](../../product/modulo-documentos-contratos.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): adotar a taxonomia GOV, REG, LEG, FIN, PRV, INS, SST e o status draft: taxonomia de produto já proposta |
| D-10 | Status de ADR-006: `accepted` (`ADR-006-google-workspace-delegation.md` L3). | [ADR-006](../../architecture/adr/ADR-006-google-workspace-delegation.md) | resolvido (accepted, D-O3 §2) |
| D-11 | Sem notarização nem equivalência notarial. | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) | aceita (ADR-005, 2026-12-08) |
| D-12 | Drive: somente metadados e `drive_file_id`. | [ADR-018](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md) | aceita (ADR-018) |
| D-13 | RLS por `coproperty_id` em toda tabela de tenant. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | aceita (ADR-001); G-TENANT cumprido na etapa 1/E0.2 por ADR-036, não GO de produção; etapa 2/B' segue como gate de go-live |
| D-14 | Integração com ZapSign ou DocuSign fora do sistema. | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) | `aceita (ADR-005)` |
| D-15 | Modelos de contrato jurídico validados por advogado local fora do sistema (G-LEGAL-MSA). Dono: Legal externo; decisão CEO. | Seção 14 desta spec | `pendente CEO` |
| D-16 | OCR de faturas fora deste módulo (M48). | Seção 14 desta spec | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): OCR de faturas fica fora do M16 (M48): fronteira já definida |
| D-17 | Emissão de documento fiscal fora deste módulo (M13/DIAN). | Seção 14 desta spec; [M13](./M13-fiscal-contabilidad.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): emissão de documento fiscal fica fora do M16 (M13 e DIAN): fronteira fiscal |
| D-18 | Biometria e reconhecimento facial de qualquer tipo fora do sistema. | Seção 14 desta spec | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): biometria e reconhecimento facial ficam fora do sistema: minimização de dados biométricos |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é o nível de firma e a base de validez (Ley 527/1999) aplicáveis a atas, contratos e comunicados de PH na Colômbia? | Asesor legal CO (via Legal) | antes de M16-6 |
| Q-2 | Quais são os prazos de retenção por categoria (GOV, FIN, LEG, SST, log de acesso) e qual o mínimo legal de cada um? | Asesor legal CO | antes de M16-1 |
| Q-3 | Qual é o dictamen de G-LEGAL-ASM para publicar atas e modalidade de assembleia? | Legal + CPO | antes de M16-4 |
| Q-4 | O DPA com Google está assinado, e quais escopos de Drive são aceitos? | Legal externo + CFO | antes de M16-5 |
| Q-5 | Qual é o nome canônico do módulo: "Documentos y contratos" (linha `| **M16** |` do catálogo) ou "Proveedores y compras" (nome alternativo citado em fonte anterior; não encontrado no catálogo atual)? **Bloqueia M16-1; sem marca CEO.** | CEO | antes de M16-1 |
| Q-6 | Onde os arquivos podem residir e quais transferências internacionais são permitidas (D-J5)? | Asesor por país + CSO | antes de M16-2 |
| Q-7 | Quem tem autoridade para assinar contrato em nome do conjunto: consejo ou administração (Ley 675)? | Asesor legal CO | antes de M16-6 |
| Q-8 | O papel de advogado externo (D-8) terá acesso a LEG, e com que delegação? | CEO | antes de M16-3 |

Decisões D-n pendentes, sem marca de decisão (não marcadas aqui como decididas):

| ID | Decisão pendente | Dono | Prazo |
| --- | --- | --- | --- |
| D-2 | Mapeamento de estados M36 → M16 (proposta `completado → approved`). Sem marca `[DECIDIDO-CEO]`. | CEO | sem prazo registrado; bloqueia M16-6 |
| D-7 | Pacote de país para validade de firma e de contrato (depende de D-J1). Sem marca `[DECIDIDO-CEO]`. | CEO | sem prazo registrado; bloqueia M16-7 |
| D-15 | Modelos de contrato jurídico validados por advogado local fora do sistema (G-LEGAL-MSA). Sem marca `[DECIDIDO-CEO]`. | CEO (dono externo: Legal externo) | sem prazo registrado; bloqueia M16-5 |
| Q-5 | Nome canônico do módulo. **Bloqueia M16-1; sem marca CEO.** | CEO | antes de M16-1 |

Aceitas por delegação do dono ao coordenador (2026-12-10), sem marca CEO, pendentes de ratificação: D-1, D-3, D-8, D-9, D-16, D-17, D-18.

## 13. Riscos

1. Firma sem G-LEGAL-ESIGN: documento tratado como aprovado sem validez comprovada (C-1, C-2). Mitigação: T-4 e T-5.
2. Retenção referencial: prazos errados geram descarte indevido ou guarda excessiva (C-3). Mitigação: Q-2 antes de M16-1.
3. Titularidade Google e DPA: arquivos do conjunto em conta do administrador (ADR-018, G-GOOGLE-WORKSPACE). Mitigação: somente metadados (RN-6) e Q-4.
4. Vazamento entre copropiedades se o RLS falhar: G-TENANT cumprido na etapa 1/E0.2 por ADR-036, não por conclusão de M16. Mitigação: T-12 segue obrigatório como prova do módulo; B' permanece gate de go-live.
5. Nome e alcance conflitantes (Q-5, D-9): implementação de escopo errado. Mitigação: decisão CEO antes de M16-1.

## 14. Fora de escopo

- Notarização, certificado CSD e firma qualificada (D-11).
- Integração com ZapSign ou DocuSign (D-14).
- Modelos de contrato validados por advogado local (D-15).
- OCR de faturas, M48 (D-16).
- Documento fiscal, M13/DIAN (D-17).
- Biometria e reconhecimento facial (D-18).
- Países além de `CO`: pacote de país pendente (D-7).

## 15. Backlog

Épica de referência: `E6 ext.` (linha `| **M16** |` do catálogo, :35). Prioridade de produto P1–P3 (fonte; não limite).

- M16-1: modelo `document_folder`, `document_asset`, `document_version`, `document_publication`, `document_access_log` com `country_code`, RLS e índices (prioridade de produto P1). Dependência de gate: G-TENANT, Q-2, Q-5, D-9.
- M16-2: upload com SHA-256 no servidor e `storage_ref` tenant-scoped (prioridade de produto P1). Dependência de gate: G-TENANT, Q-6.
- M16-3: máquina de estados, publicação a residentes e log de acesso (prioridade de produto P2). Dependência de gate: G-TENANT, Q-8.
- M16-4: anexos de atas de M10/M32 publicáveis (prioridade de produto P2). Dependência de gate: G-LEGAL-ASM, Q-3, D-4.
- M16-5: ponte M38 somente metadados (prioridade de produto P3). Dependência de gate: G-GOOGLE-WORKSPACE, G-LEGAL-MSA, Q-4, D-10.
- M16-6: solicitud de firma via M36 e espelho de estado (prioridade de produto P3). Dependência de gate: G-LEGAL-ESIGN, Q-1, Q-7, D-2, D-3.
- M16-7: `jurisdiction_rule` e registro de `SignatureValidityPolicy` com CO como única implementação (prioridade de produto P3). Dependência de gate: D-7 (ADR-022, D-J1), Q-1.

## 16. Implementação (2026-12-10) e decisões [DECIDIDO-CEO 2026-12-10, revogável]

Estado de evidência: `parcial` (backend, migração 0057, UI e testes entregues; ver PR). Código em `apps/api/src/modules/documents/`, UI em `apps/web/src/features/documentos/`.

- D-11 `superseded` é por versão (`document_version.superseded_at`), não por ativo. Nova versão de um ativo `published` leva o ativo a `draft` e reabre a revisão; a publicação anterior segue visível até a nova ser publicada. Isto reinterpreta T-3: `published → draft` direto continua proibido, só há reabertura por nova versão.
- D-1 a D-4 armazenamento: interface `DocumentStorage` com adaptador de sistema de arquivos tenant-scoped; adaptador S3-compatível depois. Limite de upload 25 MiB, MIME permitido: PDF, PNG, JPEG, DOCX, XLSX.
- `DELETE /v1/documents/assets/:id` (soft delete, RN-3) para `director` e `admin_ph`, necessário para T-8.
- Aprovação: `envelope_id` é o id de uma aprovação M36 em estado `approved`; `tesorero_consejo` aprova só FIN; LEG e FIN não são publicáveis a residentes.
- Códigos de erro em snake_case (convenção do repositório).
- Pacote CO: `jurisdiction_rule` com `document.package` e `retention.*` (valores legais `PENDENTE-ASESOR`, [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]).
- Consumo do poder de apoderado (M10, RN-6): contrato de leitura por `person_id` + `unit_id` + data; dono é M1/M2, M16 não cria tabela de poderes.
- Download: URL de uso único (`document_download_grant`), amarrada a ativo, versão, ator e copropiedad, vida de 120 s, consumida de forma atômica na rota de arquivo [DECIDIDO-CEO 2026-12-10, revogável].
- Armazenamento: adaptador S3 (`S3DocumentStorage`, SeaweedFS do compose) quando `DOCUMENT_S3_BUCKET` está definido; o adaptador de sistema de arquivos fica só para dev e testes. Testado contra SeaweedFS 4.57 local.
- Aprovação M36 consumida uma vez (`document_approval_use`), criada depois da versão; residente lê a publicação ativa e nunca metadados de rascunho.

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-12): `GET /v1/documents/assets/:id` de outro `coproperty_id` retorna 404 e listagens não vazam metadados; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em pastas/documentos/versões/publicações/log, com `storage_ref` tenant-scoped (RN-5).
- [ ] Cross-role 403: `porteria`/`staff` sem acesso documental; residente/copropietario só veem `published` (US-3/RN-10/T-1) e categorias LEG/FIN fora da matriz da §3 retornam 403 `forbidden_role`; `admin_ph` não firma como consejo.
- [ ] US-1/RN-1/RN-4/T-2: upload exige categoria GOV/REG/LEG/FIN/PRV/INS/SST e SHA-256 calculado no servidor; hash divergente → 422 sem gravar versão.
- [ ] RN-2/T-3: transição fora de `draft → in_review → approved → published → superseded → archived` → 409 sem mudar status; publicação só de `approved` (US-2: acta aprovada publicada para residentes).
- [ ] US-4/RN-7/T-4,T-5: `approved` só via evento M36 `document.signing.completed`, nunca edição manual; `declined` não aprova e gate de firma fechado não cria envelope; RN-8: nenhum copy afirma equivalência notarial sem dictamen.
- [ ] US-5/RN-11/T-9: todo download grava `document_access_log` na mesma transação — se o log falha, o download falha; director consulta o log (auditoria M34).
- [ ] US-6/RN-6/T-7: ponte M38/Drive guarda só metadados e `drive_file_id`, sem copiar bytes nem gravar `storage_ref`.
- [ ] RN-3/RN-9/T-6,T-8,T-13: soft-delete de 30 dias oculta sem apagar versões; retenção por categoria vem de `jurisdiction_rule` (país sem regra → 422, sem usar valor de CO).
- [ ] T-10/T-11 + D20/D21: mesmo `POST` com mesma `Idempotency-Key` retorna a mesma versão (corpo diferente → 409) e `publish` sem commit não emite evento; contrato com terceiro nunca é pago no app (só dados de pagamento fora do app, D20) e pedido/contestação documental vai pelo SAC único (D21, saída registrada e voz transcrita).
- [ ] Seed demo es-CO: reglamento de propiedad horizontal publicado, acta de asamblea aprobada, contrato de vigilancia PRV em revisão, póliza INS vigente e documento FIN restrito, em conjunto fictício de Bogotá; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.
