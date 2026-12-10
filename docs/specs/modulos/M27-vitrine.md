# M27 Vitrine de profesionales: spec técnica

Status de evidência: `spec-only`. Nenhuma rota, tabela, contrato ou tela de vitrine existe no repo (seção 9).
Status de preparação: `bloqueado` (decisões D-2 a D-8 e D-10 a D-16 pendentes com CEO; D-1 e D-9 resolvidas por D-O3, ver seção 11; G-MARKETPLACE aberto; pareceres [PENDENTE-ASESOR] em Q-1 a Q-4).
Jurisdição: `CO` (pacote de país inicial). Núcleo neutro: nenhuma constante de país no código; categorias, tipos de documento, dias hábeis, moeda e regras de consentimento entram como dado (`country_pack`, `jurisdiction_rule`, `profile_categories`).

Fontes: [modulo-vitrine-profissionais](../../product/modulo-vitrine-profissionais.md) (produto, seções Activación, Privacidad, Pricing, Quem vê o quê, Regras), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md), [modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md), [wireframes M27–M30](../../programa/wireframes-texto-m27-m30-marketplace.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (M27 linha 64; seção "Marketplace y dashboards (M27–M30)" linha 274), [critico-consolidado](../../programa/critico-consolidado.md), [gtm-es-co](../../programa/gtm-es-co.md) (Capas B/C), debates [CCO](../../programa/debates/debate-cco.md) (rodada 2, rodada 5, anexo G-MARKETPLACE) e [CCO detalle](../../programa/debates/debate-cco-detalle-es-co.md), [debate-legal](../../programa/debates/debate-legal.md) (rodada 5), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (planejado):
- Perfil público opt-in de **prestadores M24** (`vendors`) e de **colaboradores ou técnicos vinculados** (M11), por área de serviço es-CO.
- Ativação por conjunto em duas camadas: conselho/admin ativa o módulo; profissional aceita termos e publica perfil (produto, Activación).
- Aprovação local da listagem pelo admin PH: só perfis aprovados pelo conjunto aparecem a seus residentes.
- Verificação de documento e moderação de referências antes de o perfil ficar `visible`.
- Denúncia de perfil com fila de moderação do admin PH.
- Contato por ação "Solicitar contacto" do residente, que gera um lead (não telefone direto no listado).
- Listado por categoria (catálogo es-CO por país) e por área (cidade ou barrio).
- Capa B: listado básico com limite por categoria. Capa C: destaque pago por categoria (ver D-3 e D-4).

Exclusões do sistema (detalhe e D-n na seção 14):
- Catálogo de ofertas, cupons e parceiros premium (M30).
- Anúncios e campanhas (M29; G-ADS).
- Diretório de administradoras licenciadas (M28).
- Verificação expedita (Capa C, produto, opcional one-time): fora desta spec até D-13 (depende de D-4).
- Avaliação pública aberta de profissionais e importação de estrelas de terceiros (CCO, rodada 2: "sin estrellas importadas de Google sin permiso").
- Integrações externas de reputação.
- Pagamento do destaque: entra só como adaptador de pagamento por país (seção 8).

Público: prestadores e colaboradores (escrita de perfil), admin PH e consejo (ativação e moderação), residentes (leitura e solicitação de contato), outro conjunto (descoberta sem dados operativos internos).

Superfície: web admin PH (moderação, `/admin`) e app residente (leitura). Shell DB-B e DB-E conforme catálogo.

Épica: E6 ext. (catálogo, linha 64). Prioridade P2.

Conflito de ID (resolvido por D-O3(4)): `catalogo-modulos.md` l.64 (tabela maestra, "Vitrine de profissionais") × l.299 (seção "Marketplace y dashboards (M27–M30)", "Marketplace conjunto"). M27 = Vitrine (catálogo l.7 e l.64). O item "Marketplace conjunto" perde o ID M27 e recebe ID livre a definir no catálogo (registro M27-01). Registrado como D-1.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-MARKETPLACE | `abierto` (critico-consolidado l.67, l.93, l.120) | GA comercial de M27; listado público; ativação em produção | [critico-consolidado](../../programa/critico-consolidado.md); [debate-cco](../../programa/debates/debate-cco.md) anexo. Escopo GA em conflito: l.67/l.120 "GA M27–M28" × l.93 "GA comercial M27 + M30" (M28 D-9) |
| G-TENANT | `abierto` (critico-consolidado l.327; `en progreso` em l.25, l.80, l.109 sem dossiê datado que o sustente, D-O3(2)); conflito interno registrado em M24 (C-6) | toda tabela com `coproperty_id`; RLS fail-closed; projeção de descoberta cross-tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-LEGAL-MKT | `abierto` (critico-consolidado l.82, l.110; `en progreso` em l.27 e l.129 sem dossiê datado, D-O3(2)) | copy es-CO do perfil, termos e texto de Habeas Data exibidos ao público | [debate-legal](../../programa/debates/debate-legal.md) rodada 5 |
| G-LEGAL-MSA | `abierto` (l.28, l.83, l.130); co-requisito de G-MARKETPLACE (l.93) | ativação em conjunto pagante | [critico-consolidado](../../programa/critico-consolidado.md) |
| M24 operativo em Capa B | M24 `bloqueado` ([M24-proveedores](M24-proveedores.md) §2) | ativação do módulo (RN-1) | [modulo-vitrine-profissionais](../../product/modulo-vitrine-profissionais.md) Activación, passo 1 e "Sem M24" |
| Pacote de país CO (D-J1) | `pendente CEO` | categorias, `document_types`, dias hábeis, moeda da Capa C | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| G-ADS | `abierto` (l.94) | somente Capa C com patrocínio pago (M29); não bloqueia Capa B | [debate-cco](../../programa/debates/debate-cco.md) rodada 5 |

Ativação em produção exige G-MARKETPLACE, que exige os critérios 1 a 5 do anexo CCO: G-TENANT e G-LEGAL-MSA cumpridos no tenant piloto, M24 em Capa B, moderador PH designado com política de dados publicada, adoção residente ≥40% no piloto e runbook de moderação documentado.

## 3. Atores e permissões

Papéis reais: `apps/api/src/auth/roles.ts:6-19` (`admin_ph`, `presidente_consejo`, `consejero`, `residente`, `copropietario`, `porteria`, `staff`, `platform_operator`, entre outros). Não existe papel de profissional. O papel `professional` é proposto (Q-6).

Matriz planejada (✔ = permitido; ✔ própria = só o próprio perfil; ✖ = negado):

| Papel | Criar ou editar perfil | Ver listado público | Ativar módulo | Aprovar listagem local | Moderar referência e denúncia | Solicitar contato | Revogar perfil |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `admin_ph` | ✖ | ✔ | ✔ | ✔ | ✔ | ✖ | ✔ |
| `presidente_consejo` | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| `consejero`, `tesorero_consejo`, `secretario_consejo` | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `professional` (proposto, Q-6) | ✔ própria | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ própria |
| `residente`, `copropietario` | ✖ | ✔ | ✖ | ✖ | ✖ (pode denunciar) | ✔ | ✖ |
| `porteria`, `staff` | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `platform_operator` | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Regras: o consejo ativa o módulo (`presidente_consejo` ou `admin_ph`); o admin PH aprova e modera. `platform_operator` não lê dados de perfil de nenhum conjunto. Vitrine de outro conjunto é visível só na projeção pública (seção 5).

## 4. Histórias e regras de negócio

US-1: Como `admin_ph`, quero ativar a vitrine só quando M24 estiver operativo, para que denúncias tenham canal transacional.
US-2: Como prestador ou colaborador vinculado, quero aceitar termos e publicar meu perfil com consentimento, para decidir o que aparece.
US-3: Como `admin_ph`, quero aprovar localmente cada listagem, para que o residente veja só profissionais que o meu conjunto aprovou.
US-4: Como residente, quero filtrar profissionais por categoria e área e pedir contato, sem ver dados pessoais no listado.
US-5: Como `admin_ph`, quero moderar referências e denúncias, para retirar perfis problemáticos.
US-6: Como residente de outro conjunto, quero descobrir profissionais sem ver dados operativos internos do conjunto de origem.

Regras:
- RN-1: Ativação exige, nesta ordem: (1) conjunto em Capa B com M24 comunicações transacionais operativas (não só stub Capa A); (2) política de dados e moderador PH designado; (3) `presidente_consejo` ou `admin_ph` ativa o módulo; (4) profissional aceita termos e publica perfil. Sem M24 operativo, a ativação responde 409 (produto: "Sem M24: no activar vitrine en producción"). O critério "operativo" é D-2.
- RN-2: Perfil fica `visible` só com (a) documento verificado do tipo previsto em `country_pack.document_types` e (b) pelo menos uma referência com `moderation_status = approved` (produto, Privacidad e calidad; debate-cco rodada 2). Sem as duas, o perfil fica `pending_verification` e não entra no listado público.
- RN-3: O listado público expõe só: nome de exibição, categoria, área (cidade ou barrio), agregado de avaliação por volume, quantidade de conjuntos aprovados e badge (RN-10). Não expõe telefone, e-mail, `tax_id`, documento nem endereço (contrato, T-3).
- RN-4: Contato só por "Solicitar contacto" do residente, que cria um lead (`contact_leads`). Telefone direto do profissional só se a política do conjunto permitir (D-5).
- RN-5: Consentimento Habeas Data é registrado antes da publicação, com finalidade, versão do texto, campos visíveis e data (`profile_consents`). Texto, base legal e prazo de guarda: `[PENDENTE-ASESOR]` (Q-1, Q-3). Revogação grava `revoked_at` e tira o perfil da vitrine (RN-8).
- RN-6: Perfis de menores não são publicados. O campo `age_confirmed` precisa ser verdadeiro na publicação. A forma de verificação e o critério de idade: `[PENDENTE-ASESOR]` (Q-2).
- RN-7: Denúncia cria `profile_reports` com `due_at` = criação + 5 dias hábiles (SLA interno de produto). Dias hábiles e feriados são dado do pacote de país; a natureza legal do prazo é `[PENDENTE-ASESOR]` (Q-4).
- RN-8: Revogação (pelo profissional ou pelo admin) muda o status para `revoked` e tira o perfil da projeção pública. Objetivo de produto: até 24 horas (produto, Regras); sem fonte legal (D-8).
- RN-9: Avaliação só de serviços documentados no GestiaPH (M11 ou M24). Não se promete "profesional certificado" sem evidência anexada.
- RN-10: O badge de recomendação é "registrado en conjunto", que indica cadastro e aprovação do conjunto, não aprovação GestiaPH (debate-cco rodada 2). A contagem de conjuntos aparece como dado agregado. Texto final: D-6.
- RN-11: Capa B: listado básico incluído na licença, com limite de perfis ativos por categoria (valor D-3). Capa C: destaque por categoria com fee mensal (valor D-4); cobrança via adaptador de pagamento por país. Pagamento exige `Idempotency-Key`.
- RN-12: Categoria e área são lidas de `profile_categories` por `country_code`. Nenhuma categoria é constante de código.

## 5. Modelo de dados

Todas as tabelas: `id uuid pk`, `created_at timestamptz`, `created_by uuid`. Chave de tenant: `coproperty_id` (origem do cadastro ou do conjunto que decide). `country_code char(2)` em toda entidade com regra ou valor de jurisdição. Nomes planejados em inglês; nenhuma tabela existe (seção 9).

`professional_profiles`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `coproperty_id` | uuid (origem) | não | não | index (`coproperty_id`, `status`) |
| `country_code` | char(2) | não | não | index (`country_code`, `category_code`) |
| `source_kind` | enum `vendor`, `collaborator` | não | não | unique (`source_kind`, `source_id`, `coproperty_id`) |
| `source_id` | uuid (`vendors` de M24 ou vínculo de M11) | não | não | idem |
| `display_name` | text | não | sim | — |
| `category_code` | text (fk `profile_categories`) | não | não | index (`country_code`, `category_code`) |
| `area_code` | text (cidade ou barrio, dado do país) | sim | não | index (`country_code`, `area_code`) |
| `status` | enum `draft`, `pending_verification`, `visible`, `suspended`, `revoked` | não | não | index (`status`) |
| `status_reason` | text | sim (obrigatório se `suspended` ou `revoked`) | não | — |

`profile_categories`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `country_code` | char(2) | não | não | unique (`country_code`, `code`) |
| `code` | text | não | não | idem |
| `label_es_co` | text | não | não | — |
| `active` | boolean | não | não | — |

`profile_consents`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`) |
| `country_code` | char(2) | não | não | — |
| `purpose_version` | text | não | não | — |
| `visible_fields` | jsonb (lista de campos publicados) | não | não | — |
| `age_confirmed` | boolean | não | não | — |
| `accepted_at` | timestamptz | não | não | — |
| `revoked_at` | timestamptz | sim | não | — |

`profile_verifications`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`) |
| `document_type` | text (`country_pack.document_types`) | não | não | — |
| `document_id` | uuid (M16) | não | não | — |
| `verified_by` | uuid | não | não | — |
| `verified_at` | timestamptz | não | não | — |

`profile_listings` (aprovação local por conjunto)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `coproperty_id` | uuid (conjunto que aprova) | não | não | unique (`coproperty_id`, `profile_id`) |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`) |
| `status` | enum `pending`, `approved`, `removed` | não | não | index (`coproperty_id`, `status`) |
| `decided_by`, `decided_at` | uuid, timestamptz | sim | não | — |

`profile_references`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`, `moderation_status`) |
| `coproperty_id` | uuid (conjunto que registra) | não | não | — |
| `description` | text | não | não | — |
| `moderation_status` | enum `pending`, `approved`, `rejected` | não | não | — |
| `moderated_by`, `moderated_at` | uuid, timestamptz | sim | não | — |

`profile_reports`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`) |
| `coproperty_id` | uuid (conjunto do denunciante) | não | não | index (`coproperty_id`, `status`, `due_at`) |
| `reporter_user_id` | uuid | não | sim | — |
| `reason` | text | não | sim (conteúdo livre) | — |
| `status` | enum `open`, `resolved`, `dismissed` | não | não | index (`status`, `due_at`) |
| `due_at` | timestamptz (RN-7) | não | não | — |

`contact_leads`
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`, `requested_at`) |
| `coproperty_id` | uuid (residente solicitante) | não | não | index (`coproperty_id`) |
| `requester_unit_id` | uuid | não | sim (vínculo com unidade) | — |
| `requested_at` | timestamptz | não | não | — |

Projeção pública `vitrine_public_listing` (leitura, sem PII): colunas `profile_id`, `country_code`, `category_code`, `area_code`, `display_name`, `aggregate_rating`, `recommending_count`, `badge_code`. Atualizada por evento (seção 7). É a única fonte do listado cross-tenant (RN-3, T-3, T-4).

## 6. API

Planejada. Nenhuma rota existe (seção 9). Prefixo proposto `/v1/coproperties/:coproperty_id/vitrine/...` para escrita do conjunto e `/v1/vitrine/...` para leitura cross-tenant da projeção. Papel = matriz da seção 3.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/coproperties/:coproperty_id/vitrine/activation` | `presidente_consejo`, `admin_ph` | `enabled: true` | 201 | 409 M24 não operativo (RN-1); 422 pré-requisitos incompletos |
| POST | `/v1/coproperties/:coproperty_id/professionals` | `professional` (Q-6) | `source_kind`, `source_id`, `category_code`, `area_code`, `consent{purpose_version, visible_fields, age_confirmed}` | 201 `draft` | 400 sem consentimento; 404 `source_id` fora do tenant; 422 categoria fora de `profile_categories`; 422 `age_confirmed` falso (RN-6) |
| POST | `/v1/coproperties/:coproperty_id/professionals/:id/verification` | `admin_ph` | `document_type`, `document_id` | 200 `pending_verification` ou `visible` (RN-2) | 422 `document_type` fora de `country_pack.document_types` |
| POST | `/v1/coproperties/:coproperty_id/professionals/:id/references` | `admin_ph` | `description` | 201 `pending` | 422 sem descrição |
| PATCH | `/v1/coproperties/:coproperty_id/professionals/:id/references/:refId` | `admin_ph` | `moderation_status` | 200 | 409 já moderada |
| PATCH | `/v1/coproperties/:coproperty_id/listings/:id` | `admin_ph` | `status`: `approved` ou `removed` | 200 | 409 perfil não `visible`; 403 papel insuficiente |
| POST | `/v1/coproperties/:coproperty_id/professionals/:id/revoke` | `professional`, `admin_ph` | `status_reason` | 200 `revoked` | 422 sem motivo; 409 já revogado |
| POST | `/v1/coproperties/:coproperty_id/reports` | `residente`, `copropietario` | `profile_id`, `reason` | 201 `open` (`due_at` RN-7) | 404 perfil não `visible` |
| PATCH | `/v1/coproperties/:coproperty_id/reports/:id` | `admin_ph` | `status`, `resolution_note` | 200 | 409 fora de `open`; 422 sem nota |
| GET | `/v1/vitrine/professionals` | `residente`, `copropietario`, `presidente_consejo`, `admin_ph` (D-7) | `category_code`, `area_code`, cursor | 200 (projeção, sem PII) | 401 sem sessão; 400 categoria inválida |
| POST | `/v1/vitrine/professionals/:id/contact-requests` | `residente`, `copropietario` | — | 201 lead | 404 perfil fora de `visible`; 429 limite de taxa (Q-7) |
| POST | `/v1/coproperties/:coproperty_id/vitrine/premium` | `admin_ph` (Capa C) | `category_code`, período | 201 com `Idempotency-Key` | 400 sem `Idempotency-Key`; 200 repetido com mesma resposta; 409 limite de Capa B (D-3) |

## 7. Eventos

Planejados; dependem de ADR-020 (`proposed`, outbox e envelope), como em M24. Auditoria em M34.

| Evento | Quando | Consumidor |
| --- | --- | --- |
| `vitrine.activated` | ativação do módulo (RN-1 completo) | M34, M6 (aviso ao admin) |
| `professional.consent_recorded` | aceite de termos antes de publicar | M34 |
| `professional.published` | perfil passa a `visible` (RN-2) | projeção `vitrine_public_listing`, M14 |
| `professional.revoked` | revogação (RN-8) | projeção (remoção), M34 |
| `profile_listing.decided` | `approved` ou `removed` por admin PH | M34, projeção |
| `profile.report_opened` | denúncia criada (RN-7) | fila admin PH, M34 |
| `profile.report_due_soon` | 1 dia hábil antes de `due_at` | M6 (aviso ao admin) |
| `contact.requested` | residente solicita contato (RN-4) | M6 (aviso ao profissional), M34 |

Payload mínimo: identificadores e status; nunca telefone, e-mail ou documento.

## 8. Requisitos não funcionais

Retenção: consentimentos, denúncias, referências e leads têm prazo `[PENDENTE-ASESOR]` (Q-3). Nenhum prazo é definido nesta spec.
Auditoria: log append-only de ativação, consentimento, aprovação de listagem, moderação, denúncia e revogação (M34).
Fuso e locale: `America/Bogota` para SLA de denúncia e para dias hábeis (pacote CO); textos de produto em es-CO; documentação em pt-BR; timestamps em UTC (`timestamptz`).
Moeda: Capa C em COP, vinda do pacote de país; `amount_minor bigint` quando houver valor.
Desempenho: listado paginado por cursor; leitura pela projeção, sem join em tabela operativa; limite de taxa em consulta e em contato (Q-7).
Integração de pagamento e documento (Capa C, verificação): passa pelo adaptador por país, conforme [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md). Nenhum provedor de pagamento é chamado direto da spec.

Separação Colômbia vs reaproveitável:

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo LATAM) |
| --- | --- | --- |
| Categorias de serviço | `profile_categories` com `country_code = CO` (lista es-CO do produto) | tabela `profile_categories` por país |
| Documento de verificação | tipos de `country_pack.document_types` (CO) | campo `document_type` genérico + `document_id` (M16) |
| Habeas Data | texto, base legal e prazo `[PENDENTE-ASESOR]` (Ley 1581 de 2012, a confirmar pelo asesor) | `profile_consents` com `purpose_version` e `jurisdiction_rule` |
| Dias hábeis e feriados (denúncia) | calendário CO no pacote | cálculo de `due_at` por calendário do país |
| Moeda e fuso (Capa C) | COP, `America/Bogota` | `currency_code`, `timezone` lidos do pacote |
| Pagamento de destaque | adaptador de provedor CO | adaptador por país (fora desta spec, ver multi-país) |

Brasil fora do sistema (D-O1): nenhum requisito, termo ou integração brasileira.

## 9. Estado real no repo

Verificado com grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src` e `apps/api/db/migrations` por `vitrine|professional|habeas`: nenhum resultado.
- Rota de procurement: `apps/api/src/app.ts:96` (`vendorBid: "GET /v1/public/vendor-bids/:token"`) e `apps/api/src/app.ts:174` (`.get("/v1/public/vendor-bids/:token", ...)`). É M43 (stub), não vitrine.
- Papéis: `apps/api/src/auth/roles.ts:6-19`. Sem papel de profissional.
- Web: `apps/web/src/App.tsx:57-71` lista as rotas `/`, `/consejo*`, `/admin*`, `/porteria`. Nenhuma rota de vitrine.
- Tabelas: nenhuma tabela de perfil, consentimento, listagem ou denúncia em `apps/api/src/db/schema.ts` nem nas migrations.
- Contratos: nenhum schema de vitrine em `packages/contracts/src`.

Conclusão: `spec-only`. Nenhum código de vitrine existe; a rota de `vendor-bids` é de M43.

## 10. Testes

Planejados (nenhum existe). Mapeados a US e RN. Cada um falha com um defeito plausível de consumidor.

- T-1 (US-1, RN-1): ativação com M24 não operativo → 409. Defeito: vitrine ativa sem canal de denúncia.
- T-2 (RN-2): perfil sem documento verificado ou sem referência aprovada não aparece em `GET /v1/vitrine/professionals`. Defeito: profissional não verificado listado como confiável.
- T-3 (RN-3): resposta do listado não contém telefone, e-mail, `tax_id` nem documento (teste de contrato). Defeito: vazamento de PII no listado.
- T-4 (RN-3, US-6): perfil de origem do conjunto A não aparece por ID nem por listado para o conjunto B em campos operativos internos (404 ou projeção sem campos). Defeito: fuga cross-tenant (bloqueante de G-TENANT).
- T-5 (RN-8): após `revoke`, o perfil sai da projeção na leitura seguinte. Defeito: perfil revogado continua visível.
- T-6 (RN-7): denúncia cria `due_at` = 5 dias hábeis, pulando feriados do pacote CO. Defeito: prazo de SLA errado.
- T-7 (RN-6): `age_confirmed = false` → 422 na publicação. Defeito: perfil de menor publicado.
- T-8 (RN-5): publicação sem `profile_consents` registrado → 400; com consentimento, `accepted_at` anterior a `visible`. Defeito: publicação sem consentimento.
- T-9 (RN-4): `contact-requests` cria lead e não devolve telefone na resposta. Defeito: telefone exposto no fluxo de contato.
- T-10 (RN-12): categoria fora de `profile_categories` para o `country_code` → 422. Defeito: categoria de outro país aceita.
- T-11 (matriz §3): `residente` e `copropietario` recebem 403 em aprovação, moderação e revogação de terceiros; `admin_ph` de outro conjunto recebe 404 em listagem de um conjunto que não é o seu. Defeito: escalonamento de privilégio.
- T-12 (RN-11): segundo pagamento de destaque com mesma `Idempotency-Key` gera um único registro. Defeito: cobrança duplicada.
- T-13 (RN-1, US-2): ativação repetida do módulo não duplica o evento `vitrine.activated`. Defeito: auditoria inflada.

## 11. Debate e decisões

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-10 | Definir se descoberta cross-tenant é padrão ou exige opt-in separado | CEO | `pendente CEO` |
| D-11 | Definir fonte de colaboradores: M11 conforme produto ou catálogo | CEO | `pendente CEO` |
| D-12 | Definir quem verifica documento e qual documento aceita verificação | CEO | `pendente CEO` |
| D-13 | Manter verificação expedita (Capa C) fora desta spec até D-4 | CEO+CFO | `pendente CEO` |
| D-14 | Manter avaliação pública aberta e reputação externa fora do sistema | CEO+CCO | `pendente CEO` |
| D-15 | Confirmar pagamento do destaque só via adaptador de pagamento por país | CEO+CFO | `pendente CEO` |
| D-16 | Confirmar M30, M29 e M28 como módulos próprios fora de M27 | CEO | `pendente CEO` |
| D-2 | Definir significado de "M24 operativo" para ativar vitrine (Capa B) | CEO | `pendente CEO` |
| D-3 | Definir limite de perfis ativos por categoria no listado básico Capa B | CEO+CFO | `pendente CEO` |
| D-4 | Validar fee mensal do destaque Capa C em COP | CEO+CFO | `pendente CEO` |
| D-5 | Definir canal de contato: só lead ou telefone direto pela política do conjunto | CEO | `pendente CEO` |
| D-6 | Definir texto do badge: "registrado en conjunto" ou "conjuntos que recomendam" | CEO | `pendente CEO` |
| D-7 | Definir listado público anônimo ou só para residentes autenticados | CEO | `pendente CEO` |
| D-8 | Confirmar prazo de 24 h para saída da vitrine após revogação | CEO | `pendente CEO` |

Debate é simulação, não decisão do CEO. Fontes: [debate-cco](../../programa/debates/debate-cco.md) (rodadas 2 e 5, anexo G-MARKETPLACE), [debate-cco-detalle-es-co](../../programa/debates/debate-cco-detalle-es-co.md), [debate-legal](../../programa/debates/debate-legal.md) (rodada 5), [gtm-es-co](../../programa/gtm-es-co.md). Papel sem fonte marca [INFERÊNCIA].

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-5, D-6, D-7, D-12. Ativação de Capa B só após checklist do CCO. | Decisão, não debate. |
| CTO | Tabelas com `coproperty_id` e RLS antes de qualquer leitura; projeção pública sem PII; feature flag por conjunto; limite de taxa (Q-7). | Alto (G-TENANT). |
| SD | Lista do residente com "Solicitar contacto" e fila de moderação do admin, conforme wireframes; badge sem linguagem de certificação. | Médio (UX). [INFERÊNCIA] |
| SA | Descoberta cross-tenant lê só a projeção, nunca a tabela operativa de outro conjunto. [INFERÊNCIA] | Alto (limite L2). |
| DP | Consentimento por finalidade e versão; minimização de PII; sem perfil de menor; contato só via lead (RN-3 a RN-6). [INFERÊNCIA] | Alto. |
| CPO | Co-dono de G-MARKETPLACE (critico-consolidado l.67, l.120); copy de perfil sem promessa de resultado. | Alto. |
| CFO | Preços de Capa B e C não validados; sem receita prometida; valores em D-3 e D-4 (Q-5). | Alto. |
| COO | Moderação com SLA de 5 dias hábeis e runbook de moderação (anexo CCO, critério 5). | Alto (operação). |
| CMO | Copy es-CO passa pelo checklist da rodada 5 do debate-legal antes de qualquer peça pública (G-LEGAL-MKT). | Alto. |
| CHRO | Colaboradores (M11) e pessoal de fornecedor como fonte de perfil; não cria vínculo laboral. [INFERÊNCIA] | Médio. |
| CCO | Vitrine só em Capa B após checklist; Capa A/demo com dados fictícios sem contato real; badge "registrado en conjunto" (rodada 2). | Alto. |
| CCS | Sem impacto direto nesta spec: adoção residente ≥40% é critério de G-MARKETPLACE (CCO), não tarefa de CCS. | Motivo: métrica coberta pelo gate. |
| CSO | Log append-only, RLS e mínimo de PII para consentimento e denúncia. [INFERÊNCIA] | Alto. |
| Legal | Habeas Data, menores, prazo de denúncia e retenção: `[PENDENTE-ASESOR]` (Q-1 a Q-4); copy sem claims normativos (rodada 5). | Alto. |
| Crítico | C-1 a C-6 (abaixo). | Alto. |

Decisões:
- D-1: ID canônico de M27 é Vitrine (tabela maestra, catálogo l.64; catálogo l.7). Resolvido por D-O3(4): "Marketplace conjunto" (catálogo l.299) perde M27; ID novo a definir no catálogo (M27-01). Estado: `aceita`.
- D-2: Significado de "M24 operativo" para ativação (Capa B com comunicações transacionais em produção, não stub). Fonte: produto, Activación passo 1; debate-cco rodada 2 e anexo G-MARKETPLACE critério 2. Estado: `pendente CEO`.
- D-3: Limite de perfis ativos por categoria no listado básico de Capa B (produto: "p. ej. 3 activos", valor a validar). Fonte: produto Pricing; gtm-es-co l.15. Estado: `pendente CEO` (validar com CFO).
- D-4: Fee mensal do destaque de Capa C em COP (produto: "validar CFO"). Fonte: produto Pricing; gtm-es-co l.116. Estado: `pendente CEO` (validar com CFO).
- D-5: Canal de contato: só lead, ou telefone direto quando a política do conjunto permitir (produto: "no exponer teléfono directo si política conjunto"). Estado: `pendente CEO`.
- D-6: Texto do badge. Produto usa "conjuntos que recomendam"; debate-cco rodada 2 decide "registrado en conjunto" e proíbe "aprobado GestiaPH"; M28 proíbe "Recomendado por GestiaPH" sem programa formal. Estado: `pendente CEO`.
- D-7: Listado público anônimo (fora de login) ou só residentes autenticados. Fonte: produto "Quem vê o quê" e debate-cco rodada 2 ("no scraping en listado público"). Estado: `pendente CEO`.
- D-8: Prazo de saída da vitrine após revogação (24 horas). Fonte: produto Regras, marcado como objetivo, sem fonte legal. Estado: `pendente CEO`.
- D-9: Estado de G-LEGAL-MKT = `abierto`. Resolvido por D-O3(2): `en progreso` (critico l.27, l.129) não tem dossiê datado; vale o estado mais restritivo. Estado: `aceita`.
- D-10: Descoberta cross-tenant ("vitrine global conforme política") é padrão ou depende de opt-in separado do conjunto de origem. Fonte: produto "Quem vê o quê". Estado: `pendente CEO`.
- D-11: Fonte de colaboradores: produto cita "colaboradores (M11)"; catálogo l.45 define M11 como Mantenimiento (E5). Estado: `pendente CEO`.
- D-12: Quem verifica o documento e qual documento aceita a verificação (rótulo de fonte "v1"; humano, como em M28 rodada 3). Fonte: debate-cco rodada 3; produto Activación. Estado: `pendente CEO`.
- D-13: Verificação expedita (Capa C, produto, opcional one-time) fica fora desta spec até D-4 e de spec própria. Fonte: produto Activación e Pricing. Estado: `pendente CEO` + CFO.
- D-14: Avaliação pública aberta e integrações de reputação externa fora do sistema (debate-cco rodada 2: "sin estrellas importadas de Google sin permiso"). Estado: `pendente CEO` + CCO.
- D-15: Pagamento do destaque entra só como adaptador de pagamento por país (seção 8), fora desta spec até D-4 e do pacote de país. Estado: `pendente CEO` + CFO.
- D-16: Catálogo de ofertas e parceiros premium (M30), anúncios (M29; G-ADS) e diretório de administradoras (M28) são módulos próprios, fora de M27. Estado: `pendente CEO`.

Objeções do Crítico:
- C-1: Vitrine sem RLS provado expõe telefones entre conjuntos (incidente Ley 1581). Resposta: T-3, T-4 e G-TENANT.
- C-2: M27 sem M24 deixa denúncias sem canal transacional. Resposta: RN-1, T-1, D-2.
- C-3: "Marketplace incluído" sem limite gera suporte infinito em conjuntos de 400 unidades. Resposta: RN-11, D-3.
- C-4: Badge lido como recomendação ou aprovação GestiaPH. Resposta: RN-10, D-6.
- C-5: Perfil com copy de "certificado" sem evidência. Resposta: RN-9 e revisão de copy (G-LEGAL-MKT).
- C-6: G-LEGAL-MKT aparece em estados conflitantes no crítico. Resposta: D-9.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Texto, base legal e finalidades do consentimento Habeas Data para publicar perfil profissional, conforme Ley 1581 de 2012. Estado `[PENDENTE-ASESOR]`. | Asesor legal CO + DP | antes de G-MARKETPLACE |
| Q-2 | Critério de idade para perfil e forma de verificação (RN-6). Estado `[PENDENTE-ASESOR]`. | Asesor legal CO + Legal | antes de M27-3 |
| Q-3 | Prazo de retenção de consentimentos, denúncias, referências e leads (RN-5, RN-7). Estado `[PENDENTE-ASESOR]`. | Asesor legal CO + DP | antes do piloto |
| Q-4 | O prazo de denúncia de 5 días hábiles é só SLA interno ou há prazo legal aplicável; calendário de días hábiles e festivos. Estado `[PENDENTE-ASESOR]`. | Asesor legal CO | antes de M27-4 |
| Q-5 | Validar valores de D-3 (limite Capa B) e D-4 (fee Capa C). | CFO + CEO | antes de Capa C |
| Q-6 | Forma de acesso do profissional: conta própria com papel `professional` ou convite via M24. | CTO + CPO | antes de M27-2 |
| Q-7 | Limite de taxa de consulta do listado e de solicitações de contato (valor). | CTO | antes de M27-3 |
| Q-8 | Copy es-CO do perfil, termos e badge conforme checklist da rodada 5 do debate-legal. | CMO + Legal externo | antes de M27-5 |

## 13. Riscos e dependências

- R-1: Vazamento de telefone ou PII de profissional entre conjuntos. Mitigação: projeção sem PII (T-3, T-4), RLS e G-TENANT.
- R-2: Vitrine ativa antes de M24 operativo, com denúncias sem canal. Mitigação: RN-1, D-2, T-1.
- R-3: Badge lido como certificação ou aprovação GestiaPH. Mitigação: RN-10, D-6, C-4 e C-5.
- R-4: Dados de profissional sem consentimento válido ou sem prazo de retenção. Mitigação: Q-1, Q-3, RN-5 e T-8.
- R-5: Suporte sem limite por listado em conjuntos grandes. Mitigação: RN-11, D-3 e T-12.

## 14. Fora de escopo do sistema

- Destaque pago (Capa C; D-4) e verificação expedita (D-13) como produto implementado.
- Catálogo de ofertas e parceiros premium (M30; D-16).
- Anúncios e campanhas (M29; G-ADS; D-16).
- Diretório de administradoras licenciadas (M28; D-16).
- Avaliação pública aberta e integrações de reputação externa (D-14).
- Pagamento do destaque (adaptador por país; D-15).
- Pessoal de fornecedor como funcionário (ver D-7 de M24).

## 15. Backlog

| ID | Épica | Item | Gate |
| --- | --- | --- | --- |
| M27-1 | E6 ext. | Modelo de perfil, consentimento e categorias com RLS por `coproperty_id` e `country_code` (`professional_profiles`, `profile_consents`, `profile_categories`). | G-TENANT, G-MARKETPLACE |
| M27-2 | E6 ext. | Ativação por conjunto com feature flag, checagem de M24 operativo e aceite de termos (RN-1). | G-MARKETPLACE, M24, D-2 |
| M27-3 | E6 ext. | Projeção pública `vitrine_public_listing` sem PII e endpoint de listado (T-3, T-4). | G-TENANT, G-MARKETPLACE, D-7 |
| M27-4 | E6 ext. | Fila de denúncia, moderação e SLA de 5 dias hábeis com calendário do pacote (RN-7). | G-MARKETPLACE, Q-4 |
| M27-5 | E6 ext. | Copy es-CO aprovada para perfil, termos e badge (RN-10). | G-LEGAL-MKT, D-6, Q-8 |
| M27-6 | E6 ext. | Destaque Capa C com fee validado e pagamento por adaptador (RN-11). | G-ADS, D-4, Q-5 |
