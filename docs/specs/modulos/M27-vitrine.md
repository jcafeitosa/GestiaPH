---
modulo: M27
estado: parcial
completude: 25
dono: INT
prioridade: P2
---

# M27 Vitrine de profesionales: spec técnica

> **Estado auditado (2026-12-12):** `parcial` · 25% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Contratos Zod + cliente web; **sem backend** (rotas inexistentes). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Nenhuma rota, tabela, contrato ou tela de vitrine existe no repo (seção 9).
Status de preparação: `bloqueado` (decisões D-2 a D-8, D-10 a D-13, D-15 a D-18 pendentes com CEO; D-14 e o contrato de reseñas e de pedido de contato (seções 6, 6.1 e 7.1) decididos em 2026-12-10 [DECIDIDO-CEO 2026-12-10, revogável]; D-1 e D-9 resolvidas por D-O3, ver seção 11; G-MARKETPLACE aberto; pareceres [PENDENTE-ASESOR] em Q-1 a Q-4 e Q-9; itens legais provisórios marcados [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] na seção 11).
Jurisdição: `CO` (pacote de país inicial). Núcleo neutro: nenhuma constante de país no código; categorias, tipos de documento, dias hábeis, moeda e regras de consentimento entram como dado (`country_pack`, `jurisdiction_rule`, `profile_categories`).

Fontes: [modulo-vitrine-profissionais](../../product/modulo-vitrine-profissionais.md) (produto, seções Activación, Privacidad, Pricing, Quem vê o quê, Regras), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md), [modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md), [wireframes M27–M30](../../archive/2026-12/programa/wireframes-texto-m27-m30-marketplace.md), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M27 linha 64; seção "Marketplace y dashboards (M27–M30)" linha 274), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [gtm-es-co](../../archive/2026-12/programa/gtm-es-co.md) (Capas B/C), debates [CCO](../../archive/2026-12/programa/debates/debate-cco.md) (rodada 2, rodada 5, anexo G-MARKETPLACE) e [CCO detalle](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (rodada 5), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (planejado):
- Perfil público opt-in de **prestadores M24** (`vendors`) e de **colaboradores ou técnicos vinculados** (M11), por área de serviço es-CO.
- Ativação por conjunto em duas camadas: conselho/admin ativa o módulo; profissional aceita termos e publica perfil (produto, Activación).
- Aprovação local da listagem pelo admin PH: só perfis aprovados pelo conjunto aparecem a seus residentes.
- Verificação de documento e moderação de referências antes de o perfil ficar `visible`.
- Denúncia de perfil com fila de moderação do admin PH.
- Reseñas de profissionais com vínculo de serviço documentado (RN-9), moderadas antes de aparecer e lidas por conjunto (seção 6). Sem avaliação pública aberta (D-14).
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
- **Fronteira D20 (Julio, 2026-12-12):** pagamento de serviço de terceiro nunca
  passa pelo app; destaque/assinatura pagos à plataforma são receita SaaS da
  plataforma, não pagamento ao terceiro. A monetização do marketplace classe
  residente reconcilia com D20: sem retenção, sem pagamento protegido e sem
  comissão sobre valor pago ao terceiro — lead fee/assinatura declarados.

Público: prestadores e colaboradores (escrita de perfil), admin PH e consejo (ativação e moderação), residentes (leitura e solicitação de contato), outro conjunto (descoberta sem dados operativos internos).

Superfície: web admin PH (moderação, `/admin`) e app residente (leitura). Shell DB-B e DB-E conforme catálogo.

Épica: E6 ext. (catálogo, linha 64). Prioridade P2.

Conflito de ID (resolvido por D-O3(4)): `catalogo-modulos.md` l.64 (tabela maestra, "Vitrine de profissionais") × l.299 (seção "Marketplace y dashboards (M27–M30)", "Marketplace conjunto"). M27 = Vitrine (catálogo l.7 e l.64). O item "Marketplace conjunto" perde o ID M27 e recebe ID livre no registro M27-01 (dono SD; próximo livre M76 no índice). Registrado como D-1.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-MARKETPLACE | `abierto` (critico-consolidado l.67, l.93, l.120) | GA comercial de M27; listado público; ativação em produção | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md); [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) anexo. Escopo GA em conflito: l.67/l.120 "GA M27–M28" × l.93 "GA comercial M27 + M30" (M28 D-9) |
| G-TENANT | `abierto` (critico-consolidado l.327; `en progreso` em l.25, l.80, l.109 sem dossiê datado que o sustente, D-O3(2)); conflito interno registrado em M24 (C-6) | toda tabela com `coproperty_id`; RLS fail-closed; projeção de descoberta cross-tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-LEGAL-MKT | `abierto` (critico-consolidado l.82, l.110; `en progreso` em l.27 e l.129 sem dossiê datado, D-O3(2)) | copy es-CO do perfil, termos e texto de Habeas Data exibidos ao público | [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) rodada 5 |
| G-LEGAL-MSA | `abierto` (l.28, l.83, l.130); co-requisito de G-MARKETPLACE (l.93) | ativação em conjunto pagante | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| M24 operativo em Capa B | M24 `bloqueado` ([M24-proveedores](M24-proveedores.md) §2) | ativação do módulo (RN-1) | [modulo-vitrine-profissionais](../../product/modulo-vitrine-profissionais.md) Activación, passo 1 e "Sem M24" |
| Pacote de país CO (D-J1) | `pendente CEO` | categorias, `document_types`, dias hábeis, moeda da Capa C | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| G-ADS | `abierto` (l.94) | somente Capa C com patrocínio pago (M29); não bloqueia Capa B | [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodada 5 |
| G-OUTBOX-RELAY | `aberto` no código: o relay lê todos os conjuntos, mas `event_store` só tem policy de tenant e `gestiaph_app` não tem escopo de relay (`apps/api/src/events/event-store-outbox.ts`, cabeçalho) | entrega de qualquer evento da seção 7; sem o escopo o relay não publica nada e não acusa erro | código |
| `processed_event` (ADR-020 §3) | `aberto`: a tabela não existe em `apps/api/src` nem em `apps/api/db` | idempotência de consumidor (T-23) | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |

Ativação em produção exige G-MARKETPLACE, que exige os critérios 1 a 5 do anexo CCO: G-TENANT e G-LEGAL-MSA cumpridos no tenant piloto, M24 em Capa B, moderador PH designado com política de dados publicada, adoção residente ≥40% no piloto e runbook de moderação documentado.

## 3. Atores e permissões e matriz de partes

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

Regras: o consejo ativa o módulo (`presidente_consejo` ou `admin_ph`); o admin PH aprova e modera. `platform_operator` não lê dados de perfil de nenhum conjunto. Vitrine de outro conjunto é visível só na projeção pública (seção 5). Leitura do listado e de reseñas (seção 6): `residente`, `copropietario`, `consejero`, `presidente_consejo`, `tesorero_consejo`, `secretario_consejo` e `admin_ph`; só `admin_ph` vê reseñas `pending` e `rejected`. Nenhum papel lê o autor de uma reseña (D-14).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | profissional confiável perto de casa | ver listado aprovado, solicitar contato (lead), reseñar com vínculo documentado | contato verdadeiro; sem avaliação pública aberta | listado do conjunto | solicitar contato | paga o terceiro fora do app, registra comprovante (D20) | denúncia de perfil/SAC |
| Profissional/prestador (M24) | clientes e reputação justa | perfil opt-in, responder reseña, revogar perfil | documento verificado, termos, dados de pagamento próprios (Nequi/Daviplata/Bre-B/QR) | próprio perfil e leads | publicar/revogar | lead fee/assinatura à plataforma, nunca comissão sobre o serviço (D20) | moderação via SAC |
| Admin_ph | vitrine segura no conjunto | ativar, aprovar listagem local, moderar denúncia/reseña | moderação antes de publicar; sem telefone direto no listado | fila de moderação | aprovação local | — | — |
| Consejo | risco reputacional controlado | ativar/desativar módulo | política de categorias | agregado | ativação | — | apontar perfil inadequado |
| Administradora | padrão de vitrine da carteira | agregado | capacitar moderação | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Outro conjunto | descoberta sem dado interno | ver perfil público aprovado | — | só público | — | — | denúncia |
| Plataforma (GestiaPH) | marketplace sem pagamento de terceiro | lead fee/assinatura declarados | verificação documental, sem estrela importada sem permissão | métricas de lead | — | custo da operação | — |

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

`profile_reviews` (reseñas; RLS FORCE por `coproperty_id`)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `coproperty_id` | uuid (conjunto do autor) | não | não | index (`coproperty_id`, `profile_id`, `moderation_status`) |
| `profile_id` | uuid fk `professional_profiles` | não | não | idem |
| `author_user_id` | uuid | não | sim (interno; nunca em resposta de API nem em evento) | — |
| `rating` | smallint, `between 1 and 5` | não | não | — |
| `body` | text, até 1000 caracteres | sim | sim (texto livre; moderado antes de `approved`) | — |
| `service_kind` | enum `vendor`, `collaborator` | não | não | — |
| `service_source_id` | uuid (`vendors` de M24 ou vínculo de M11; RN-9) | não | não | index (`service_source_id`) |
| `service_month` | date (dia 1 do mês do serviço) | não | não | — |
| `moderation_status` | enum `pending`, `approved`, `rejected` | não | não | idem |
| `moderated_by`, `moderated_at` | uuid, timestamptz | sim | não | — |

Regra: a reseña só é criada com serviço documentado entre o autor e o profissional (RN-9). A escrita fica fora deste contrato (backlog M27-8). `profile_references` (RN-2) não muda: é a referência curada pelo admin PH para verificação, não uma avaliação do residente.

`contact_leads` (RLS FORCE por `coproperty_id`)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `id` | uuid pk | não | não | — |
| `profile_id` | uuid fk `professional_profiles` | não | não | index (`profile_id`, `requested_at`) |
| `coproperty_id` | uuid (conjunto do residente solicitante) | não | não | index (`coproperty_id`, `requested_at`) |
| `requester_user_id` | uuid | não | sim (interno; nunca em resposta de API nem no evento) | — |
| `requester_unit_id` | uuid (vínculo com unidade) | sim | sim (não sai do conjunto) | — |
| `channel` | enum `contact`, `service` | não | não | — |
| `origin` | enum `vitrine_listing`, `intranet_ficha` | não | não | — |
| `idempotency_key` | uuid | não | não | unique (`coproperty_id`, `idempotency_key`) |
| `requested_at` | timestamptz | não | não | — |

Pedido de contato não é prova de serviço (RN-9).

Projeções (somente leitura; atualizadas pelos eventos da seção 7):
- `vitrine_public_listing` (cross-tenant, sem `coproperty_id`, sem PII): `profile_id`, `country_code`, `category_code`, `area_code`, `display_name`, `aggregate_rating` (nulo enquanto `review_count` estiver abaixo do limiar de D-17), `review_count`, `recommending_count`, `badge_code`. É a única fonte de dados públicos de perfil entre conjuntos (RN-3, T-3, T-4).
- `vitrine_coproperty_listing` (RLS FORCE por `coproperty_id`): uma linha por (conjunto, perfil) com aprovação `approved` (`profile_listings`). Copia os campos públicos e os agregados no momento da atualização. É a única fonte do listado do residente; não faz join em tabela operativa.


## 6. API

Planejada. Nenhuma rota existe (seção 9). Todas as rotas de tenant ficam sob `/v1/coproperties/:coproperty_id/vitrine/...`: `withTenantContext` exige escopo de conjunto (`apps/api/src/tenant/rls.ts:78`, `TenantScope.copropertyId`), e a versão anterior, com `/v1/vitrine/...` sem conjunto, não tinha como definir o escopo de RLS. Leitura cross-tenant não tem rota nesta versão (D-10 pendente). Papel = matriz da seção 3.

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
| GET | `/v1/coproperties/:coproperty_id/vitrine/professionals` | `residente`, `copropietario`, `consejero`, `presidente_consejo`, `tesorero_consejo`, `secretario_consejo`, `admin_ph` (D-7) | query `category_code`, `area_code`, `limit` (1–50, padrão 20), `cursor` | 200 `{items, next_cursor}`; item: `profile_id`, `display_name`, `category_code`, `area_code`, `aggregate_rating`, `review_count`, `recommending_count`, `badge_code` (RN-10) | 400 categoria, área ou cursor inválidos; 401 sem sessão; 404 sem vínculo com o conjunto; 429 |
| GET | `/v1/coproperties/:coproperty_id/vitrine/professionals/:profile_id/reviews` | mesmos papéis de leitura | query `limit` (1–50, padrão 20), `cursor`, `moderation_status` (só `admin_ph`; padrão `approved`) | 200 `{items, next_cursor}`; item: `id`, `profile_id`, `rating`, `body`, `service_kind`, `service_month`, `created_at`, `author_label` (fixo `verified_resident`); só `admin_ph` recebe também `moderation_status` e `moderated_at` | 400 query ou cursor inválidos; 401 sem sessão; 403 `moderation_status` pedido por papel sem permissão; 404 perfil não `approved` no conjunto, ou `suspended`/`revoked` para quem não é `admin_ph`; 429 |
| POST | `/v1/coproperties/:coproperty_id/vitrine/professionals/:profile_id/contact-requests` | `residente`, `copropietario` | header `Idempotency-Key` (UUID, obrigatório); body `channel` (`contact` ou `service`) e `origin` (`vitrine_listing` ou `intranet_ficha`) | 201 `{id, profile_id, channel, requested_at}`; sem telefone, e-mail ou dado do residente | 400 sem `Idempotency-Key`; 404 perfil não `approved` no conjunto; 409 mesma chave com corpo diferente; 422 `channel` ou `origin` fora do enum; 429 limite (6.1) |
| POST | `/v1/coproperties/:coproperty_id/vitrine/premium` | `admin_ph` (Capa C) | `category_code`, período | 201 com `Idempotency-Key` | 400 sem `Idempotency-Key`; 200 repetido com mesma resposta; 409 limite de Capa B (D-3) |

### 6.1 Contrato de reseñas e de pedido de contato [DECIDIDO-CEO 2026-12-10, revogável]

- Autenticação: sessão obrigatória (a mesma do app residente, M2). Autorização: papel da matriz (seção 3) e vínculo ativo com o `coproperty_id` da rota. Sem vínculo: 404, não 403 (mesmo critério de T-11).
- Escopo: toda rota roda em `withTenantContext({userId, copropertyId, managementCompanyId})`. RLS FORCE em `profile_reviews`, `contact_leads` e `vitrine_coproperty_listing`. A leitura de reseñas usa só o `coproperty_id` da rota: reseña de outro conjunto não aparece nem por ID (404).
- Agregado: `aggregate_rating` e `review_count` vêm de `vitrine_public_listing`, calculados sobre todos os conjuntos, somente como números. Texto e autor de reseña nunca saem do conjunto de origem.
- Visibilidade de moderação: `approved` para todos os papéis de leitura; `pending` e `rejected` só para `admin_ph`. `author_user_id` não sai em nenhuma resposta, nem para `admin_ph`. Denúncia contra autor é fluxo próprio, pendente.
- Paginação: cursor opaco (base64url de `created_at` e `id` da última linha); ordem `created_at desc, id desc`; `limit` máximo 50; sem offset. Cursor inválido: 400.
- Limites de taxa (valores provisórios até Q-7 e D-18): janela fixa com a mesma tabela `rate_limit` e o mesmo algoritmo de `consumePublicQuota` (`apps/api/src/security/public-rate-limit.ts:30`), com chave autenticada `vitrine:<recurso>:<user_id>:<coproperty_id>`. Leitura: 120 requisições por minuto por usuário e conjunto. Pedido de contato: 5 por perfil em 24 h e 20 por dia por usuário e conjunto. Excedido: 429 com `Retry-After`.
- Erros: código estável e mensagem em es-CO (texto de UI). Nunca SQL, stack ou identificador de autor.
- Consumidor previsto: intranet residente (M69 §3). Em `main` não há chamada: `apps/web/src/features/residente/api.ts` só chama `/v1/common-areas` e `/v1/pqrs`. A intranet deve usar exatamente as rotas acima. Divergências na seção 9.
- Escrita de reseña (`POST .../reviews`): fora deste contrato; contrato próprio no backlog (M27-8), depois de D-14 aplicada e Q-9.

## 7. Eventos

Nomes no padrão `<contexto>.<agregado>.<fato>.v<n>` (ADR-020 §2). O CHECK de `event_store` (`apps/api/db/migrations/0004_event_store.sql:18`) aceita exatamente três segmentos de nome mais a versão: `vitrine.contact_request.created.v1` passa; quatro segmentos de nome (`a.b.c.d.v1`) e dois (`vitrine.activated.v1`) são rejeitados. Por isso todos os nomes da versão anterior foram renomeados (`vitrine.activated` virou `vitrine.module.activated.v1`, por exemplo). Toda mudança de estado grava o evento na mesma transação (`apps/api/src/events/event-store.ts`, `appendEvents`). Os eventos dependem de G-OUTBOX-RELAY e de `processed_event` (seção 2).

| Evento | Quando | Produtor | Consumidor |
| --- | --- | --- | --- |
| `vitrine.module.activated.v1` | ativação do módulo (RN-1 completo) | M27 | M34, M6 (aviso ao admin) |
| `vitrine.professional_consent.recorded.v1` | aceite de termos antes de publicar | M27 | M34 |
| `vitrine.professional.published.v1` | perfil passa a `visible` (RN-2) | M27 | projeções `vitrine_public_listing` e `vitrine_coproperty_listing`, M14 |
| `vitrine.professional.revoked.v1` | revogação (RN-8) | M27 | projeções (remoção), M34 |
| `vitrine.profile_listing.decided.v1` | `approved` ou `removed` pelo admin PH | M27 | M34, projeção `vitrine_coproperty_listing` |
| `vitrine.profile_report.opened.v1` | denúncia criada (RN-7) | M27 | fila do admin PH, M34 |
| `vitrine.profile_report.due_soon.v1` | 1 dia útil antes de `due_at` | M27 | M6 (aviso ao admin) |
| `vitrine.review.moderated.v1` | reseña passa a `approved` ou `rejected` | M27 | projeções (`aggregate_rating`, `review_count`), M34 |
| `vitrine.contact_request.created.v1` | pedido de contato criado (7.1) | M27 | M6 (aviso ao profissional), M34 |

### 7.1 Contrato de `vitrine.contact_request.created.v1` [DECIDIDO-CEO 2026-12-10, revogável]

- Produtor: handler de `POST .../contact-requests` (seção 6), único escritor de `contact_leads`.
- Stream: `contact_request:<contact_request_id>`, `stream_version = 1`. `coproperty_id` do envelope é o conjunto do residente.
- Envelope (colunas de `event_store`): `event_id`, `coproperty_id`, `country_code`, `occurred_at`, `actor_user_id` = residente (fica no envelope, não no payload), `correlation_id` (do cabeçalho do pedido ou novo).
- Payload, somente estes campos: `contact_request_id` (uuid), `profile_id` (uuid), `channel` (`contact` | `service`), `origin` (`vitrine_listing` | `intranet_ficha`), `requested_at` (timestamptz ISO 8601).
- Proibido no payload: nome, telefone, e-mail, unidade, `requester_user_id`, texto livre (`message`, `body`). `assertNoPiiInPayload` (`apps/api/src/events/pii-guard.ts:46`) roda com as chaves extras `unit_id`, `requester_user_id`, `message`, `body`. Teste de contrato compara as chaves do payload com esta lista (T-20).
- Entrega: `contact_leads` e evento são gravados na mesma transação. Se ela falha, nenhum dos dois existe (T-22). O relay (ADR-020 §3) publica com `Nats-Msg-Id = event_id` e grava `published_at` por linha, só após o PubAck.
- Idempotência: `UNIQUE (coproperty_id, idempotency_key)`. Reenvio com a mesma chave não insere lead nem evento (o insert conflita e nada é anexado). Consumidor grava `processed_event (consumer, event_id)` na mesma transação do efeito e confirma só depois do commit. Entrega é at-least-once: o consumidor tolera repetição.
- Consumidores: M6, que avisa o profissional com texto fixo ("Hay una nueva solicitud de contacto en GestiaPH"), sem identidade nem unidade do residente. O profissional vê o detalhe por rota própria (contrato posterior). M34, que registra auditoria.
- Produtor de dados do profissional: M6 lê o contato do profissional no conjunto de origem do perfil, com o próprio escopo de tenant, nunca pelo evento (R-6).
- Não é prova de serviço: o pedido não comprova vínculo para reseña (RN-9). M69 §3 assumia o contrário; corrigido.
- ID do evento: ADR-020 pede UUIDv7; `event_store.event_id` usa default aleatório (`apps/api/src/db/schema.ts:680`). Divergência registrada na seção 9.

## 8. Requisitos não funcionais

Retenção: consentimentos, denúncias, referências, reseñas e leads têm prazo `[PENDENTE-ASESOR]` (Q-3). Nenhum prazo numérico é definido nesta spec; provisório em L-2 (seção 11).
Auditoria: log append-only de ativação, consentimento, aprovação de listagem, moderação, denúncia e revogação (M34).
Fuso e locale: `America/Bogota` para SLA de denúncia e para dias hábeis (pacote CO); textos de produto em es-CO; documentação em pt-BR; timestamps em UTC (`timestamptz`).
Moeda: Capa C em COP, vinda do pacote de país; `amount_minor bigint` quando houver valor.
Desempenho: listado e reseñas paginados por cursor (6.1); leitura só pelas projeções `vitrine_coproperty_listing` e `vitrine_public_listing`, sem join em tabela operativa; limite de taxa em leitura e em contato (Q-7; valores em 6.1).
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
- Web: `apps/web/src/App.tsx` lista as rotas `/`, `/consejo*`, `/admin*`, `/porteria`. Nenhuma rota de vitrine.
- Tabelas: nenhuma tabela de perfil, consentimento, listagem ou denúncia em `apps/api/src/db/schema.ts` nem nas migrations.
- Contratos: nenhum schema de vitrine em `packages/contracts/src`.
- Nova verificação (2026-12-10, `vitrina|reseña|resena|contact` em `apps/api` e `apps/web`): nenhum código de vitrine ou de reseña. Os únicos hits são de outros módulos (`oncall-contacts`, `platform/sales` `contact-reveal`, `directorio`).
- Intranet residente (M69 §3; PR #222 = commit `93fefb9`, que só altera documentação): `apps/web/src/features/residente/api.ts` chama `/v1/common-areas` e `/v1/pqrs`; `ResidentePage` e `ResidenteZonasPage` não chamam vitrine. Não há chamada de reseña nem de pedido de contato para adaptar; o contrato das seções 6 e 6.1 é a referência.
- Divergências M69 × contrato (corrigidas aqui; M69 recebe nota própria): (a) M69 §3 diz que o pedido de contato comprova vínculo para reseña, e RN-9 exige serviço documentado; (b) M69 §3 e o D-4 dão a D-14 como decidida no M27, mas esta spec a marcava `pendente CEO`; agora está decidida; (c) M69 não define rota; define-se aqui.
- Divergências código × spec: (a) eventos da versão anterior tinham um ou dois segmentos de nome e seriam rejeitados pelo CHECK (`apps/api/db/migrations/0004_event_store.sql:18`); (b) `event_store.event_id` usa UUID aleatório (`apps/api/src/db/schema.ts:680`), ADR-020 pede UUIDv7; (c) `processed_event` não existe; (d) o relay não tem escopo cross-tenant (`apps/api/src/events/event-store-outbox.ts`, cabeçalho); (e) a nota D-11 de M43 chama de três segmentos o nome `vendor_bid.submitted.v1`, que tem dois; o código de M43 (`vendor.bid.submitted.v1`) já tem três e passa no CHECK.

Conclusão: `spec-only`. Nenhum código de vitrine existe; a rota de `vendor-bids` é de M43.

## 10. Testes

Planejados (nenhum existe). Mapeados a US e RN. Cada um falha com um defeito plausível de consumidor.

- T-1 (US-1, RN-1): ativação com M24 não operativo → 409. Defeito: vitrine ativa sem canal de denúncia.
- T-2 (RN-2): perfil sem documento verificado ou sem referência aprovada não aparece em `GET /v1/coproperties/:coproperty_id/vitrine/professionals`. Defeito: profissional não verificado listado como confiável.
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
- T-13 (RN-1, US-2): ativação repetida do módulo não duplica o evento `vitrine.module.activated.v1`. Defeito: auditoria inflada.
- T-14 (§6.1, RN-3): residente do conjunto A lista reseñas de um perfil; nenhuma reseña do conjunto B aparece, nem por ID (404). Defeito: reseña de outro conjunto vaza.
- T-15 (§6.1): nenhuma resposta de reseña ou de listado contém `author_user_id`, `requester_user_id`, unidade, nome do autor, telefone ou e-mail (teste de contrato, como T-3). Defeito: autor identificado.
- T-16 (§6.1, moderação): `pending` e `rejected` não aparecem para `residente`, `consejero` ou `presidente_consejo`; `admin_ph` recebe `moderation_status`; residente com `moderation_status` na query recebe 403. Defeito: conteúdo recusado exibido.
- T-17 (§6): `limit=51` → 400; cursor de outro perfil → 400; reseña inserida entre duas páginas não repete nem pula itens. Defeito: lista sem limite ou inconsistente.
- T-18 (§6.1, RN-3): a 121.ª leitura no mesmo minuto e o 6.º pedido de contato no dia recebem 429 com `Retry-After`. Defeito: raspagem do listado.
- T-19 (seção 7): `vitrine.contact_request.created.v1` passa `EVENT_TYPE_PATTERN` e é aceito pelo CHECK em banco real (teste de DB); nomes de dois ou quatro segmentos são recusados. Defeito: evento rejeitado em produção, como em M43.
- T-20 (§7.1, RN-3): `assertNoPiiInPayload` passa e o conjunto de chaves do payload é exatamente o da seção 7.1; payload com `unit_id` falha. Defeito: PII ou texto livre no barramento.
- T-21 (§6, §7.1): duas requisições com a mesma `Idempotency-Key` geram um lead e um evento; mesma chave com corpo diferente → 409. Defeito: pedido de contato duplicado.
- T-22 (§7.1): rollback da transação não deixa evento no `event_store` sem lead, nem lead sem evento. Defeito: evento sem estado ou estado sem evento.
- T-23 (§7.1, ADR-020 §3): consumidor recebe o mesmo `event_id` duas vezes e produz um único efeito (`processed_event`). Defeito: notificação duplicada ao profissional.

## 11. Debate e decisões

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../archive/2026-12/programa/fila-decisoes-2026-12-10.tsv). Estado: `pendente`, salvo D-14, decidida em 2026-12-10 [DECIDIDO-CEO 2026-12-10, revogável]. A fila não registra estado; a resposta vai para a linha correspondente. Mantém os IDs `D-n` já citados no texto da spec. Premissas assumidas no contrato da seção 6, não decididas: D-5 = só lead; D-7 = listado só para autenticados; D-10 = sem leitura cross-tenant de reseñas.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-10 | Definir se descoberta cross-tenant é padrão ou exige opt-in separado | CEO | `pendente CEO` |
| D-11 | Definir fonte de colaboradores: M11 conforme produto ou catálogo | CEO | `pendente CEO` |
| D-12 | Definir quem verifica documento e qual documento aceita verificação | CEO | `pendente CEO` |
| D-13 | Manter verificação expedita (Capa C) fora desta spec até D-4 | CEO+CFO | `pendente CEO` |
| D-14 | Manter avaliação pública aberta e reputação externa fora do sistema | CEO+CCO | `decidida 2026-12-10` [DECIDIDO-CEO 2026-12-10, revogável] |
| D-15 | Confirmar pagamento do destaque só via adaptador de pagamento por país | CEO+CFO | `pendente CEO` |
| D-16 | Confirmar M30, M29 e M28 como módulos próprios fora de M27 | CEO | `pendente CEO` |
| D-17 | Limiar mínimo de reseñas para exibir `aggregate_rating` | CEO+CCO | `pendente CEO` |
| D-18 | Valores de limite de taxa de leitura e de contato (6.1), provisórios até Q-7 | CTO+CEO | `pendente CEO` |
| D-2 | Definir significado de "M24 operativo" para ativar vitrine (Capa B) | CEO | `pendente CEO` |
| D-3 | Definir limite de perfis ativos por categoria no listado básico Capa B | CEO+CFO | `pendente CEO` |
| D-4 | Validar fee mensal do destaque Capa C em COP | CEO+CFO | `pendente CEO` |
| D-5 | Definir canal de contato: só lead ou telefone direto pela política do conjunto | CEO | `pendente CEO` |
| D-6 | Definir texto do badge: "registrado en conjunto" ou "conjuntos que recomendam" | CEO | `pendente CEO` |
| D-7 | Definir listado público anônimo ou só para residentes autenticados | CEO | `pendente CEO` |
| D-8 | Confirmar prazo de 24 h para saída da vitrine após revogação | CEO | `pendente CEO` |

Debate é simulação, não decisão do CEO. Fontes: [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) (rodadas 2 e 5, anexo G-MARKETPLACE), [debate-cco-detalle-es-co](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (rodada 5), [gtm-es-co](../../archive/2026-12/programa/gtm-es-co.md). Papel sem fonte marca [INFERÊNCIA].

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
- D-1: ID canônico de M27 é Vitrine (tabela maestra, catálogo l.64; catálogo l.7). Resolvido por D-O3(4): "Marketplace conjunto" (catálogo l.299) perde M27; ID novo pendente no registro M27-01 (dono SD). Estado: `aceita`.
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
- D-14: Avaliação pública aberta e integrações de reputação externa fora do sistema (debate-cco rodada 2: "sin estrellas importadas de Google sin permiso"). Estado: `decidida 2026-12-10` [DECIDIDO-CEO 2026-12-10, revogável], recomendação da spec aplicada: sem avaliação pública aberta; reseña só com serviço documentado (RN-9), moderada antes de `approved`, autor nunca identificado a terceiros; sem importação de estrelas externas.
- D-15: Pagamento do destaque entra só como adaptador de pagamento por país (seção 8), fora desta spec até D-4 e do pacote de país. Estado: `pendente CEO` + CFO.
- D-16: Catálogo de ofertas e parceiros premium (M30), anúncios (M29; G-ADS) e diretório de administradoras (M28) são módulos próprios, fora de M27. Estado: `pendente CEO`.
- D-17: Limiar mínimo de reseñas para exibir `aggregate_rating` (proposta: 5; evita identificar o autor pela média de uma reseña). Estado: `pendente CEO`.
- D-18: Valores de limite de taxa (6.1), provisórios até Q-7. Estado: `pendente CEO`.

Decisões de contrato (2026-12-10):
- D-C1 [DECIDIDO-CEO 2026-12-10, revogável]: rotas de tenant sob `/v1/coproperties/:coproperty_id/vitrine/...` (seção 6), com `withTenantContext`.
- D-C2 [DECIDIDO-CEO 2026-12-10, revogável]: reseñas lidas só pelo conjunto da rota; agregado entre conjuntos só como número (6.1).
- D-C3 [DECIDIDO-CEO 2026-12-10, revogável]: nomes de evento com três segmentos de nome e versão, como o CHECK exige (`vitrine.contact_request.created.v1`). Quatro segmentos são recusados. Mudar o CHECK exige migration e revisão do ADR-020, não proposta aqui.
- D-C4 [DECIDIDO-CEO 2026-12-10, revogável]: payload sem PII e sem texto livre; identidade do residente só no envelope (7.1).
- D-C5 [DECIDIDO-CEO 2026-12-10, revogável]: entrega por outbox na mesma transação, idempotência por `Idempotency-Key` e `processed_event` (7.1).
- L-1 [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: autor de reseña nunca exibido a terceiros (outro residente, profissional ou conjunto). Minimização sob a Ley 1581 (Q-1).
- L-2 [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: sem prazo numérico de retenção para `profile_reviews` e `contact_leads`; `author_user_id` anonimizado quando o vínculo do residente com o conjunto terminar. Prazo legal: Q-3.
- L-3 [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: reseñas moderadas antes de exibir. O regime de reseñas no Estatuto do Consumidor (Ley 1480 de 2011) não foi avaliado: Q-9.

Objeções do Crítico:
- C-1: Vitrine sem RLS provado expõe telefones entre conjuntos (incidente Ley 1581). Resposta: T-3, T-4 e G-TENANT.
- C-2: M27 sem M24 deixa denúncias sem canal transacional. Resposta: RN-1, T-1, D-2.
- C-3: "Marketplace incluído" sem limite gera suporte infinito em conjuntos de 400 unidades. Resposta: RN-11, D-3.
- C-4: Badge lido como recomendação ou aprovação GestiaPH. Resposta: RN-10, D-6.
- C-5: Perfil com copy de "certificado" sem evidência. Resposta: RN-9 e revisão de copy (G-LEGAL-MKT).
- C-6: G-LEGAL-MKT aparece em estados conflitantes no crítico. Resposta: D-9.
- C-7: pedido de contato lido como prova de serviço para reseña (M69 §3). Resposta: RN-9 e 7.1 (pedido não é evidência).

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
| Q-9 | Regime de reseñas (Ley 1480 de 2011, Estatuto do Consumidor): dever de moderar, exibir ou responder reseña. Estado `[PENDENTE-ASESOR]`; M69 P3 já aponta a dúvida. | Asesor legal CO | antes de M27-8 |

## 13. Riscos e dependências

- R-1: Vazamento de telefone ou PII de profissional entre conjuntos. Mitigação: projeção sem PII (T-3, T-4), RLS e G-TENANT.
- R-2: Vitrine ativa antes de M24 operativo, com denúncias sem canal. Mitigação: RN-1, D-2, T-1.
- R-3: Badge lido como certificação ou aprovação GestiaPH. Mitigação: RN-10, D-6, C-4 e C-5.
- R-4: Dados de profissional sem consentimento válido ou sem prazo de retenção. Mitigação: Q-1, Q-3, RN-5 e T-8.
- R-5: Suporte sem limite por listado em conjuntos grandes. Mitigação: RN-11, D-3 e T-12.
- R-6: Eventos não entregues, porque o relay não tem escopo cross-tenant e `processed_event` não existe. Mitigação: G-OUTBOX-RELAY e `processed_event` antes de M27-9; T-22, T-23. Para o aviso ao profissional, M6 lê o contato no conjunto de origem, não no evento.
- R-7: Pedido de contato usado como prova de serviço para reseña. Mitigação: RN-9, 7.1 e `service_source_id` obrigatório na reseña.
- R-8: Agregado de poucas reseñas identifica o autor. Mitigação: D-17 (limiar), `author_label` fixo e T-15.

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
| M27-7 | E6 ext. | Leitura do listado por conjunto e de reseñas aprovadas (6, 6.1), com `vitrine_coproperty_listing` e RLS. | G-TENANT, G-MARKETPLACE, M27-3, D-17, D-18 |
| M27-8 | E6 ext. | Escrita de reseña com vínculo de serviço, moderação e `vitrine.review.moderated.v1`. | D-14 (decidida), Q-9, M27-4 |
| M27-9 | E6 ext. | Pedido de contato (6, 7.1) com `contact_leads`, idempotência, outbox e consumidores M6 e M34. | G-OUTBOX-RELAY, `processed_event`, D-5, D-18 |
