---
modulo: M29
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M29 Plataforma de publicidad (Ads): especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhum código (banner Wi-Fi adjacente é M70). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Não há tabela, rota, contrato ou tela de campanha no repo (seção 9).
Status de preparação: `bloqueado` (G-ADS, G-MARKETPLACE, G-LEGAL-MKT ampliado e G-TENANT em `abierto`; D-3 e D-4 resolvidas por D-O3; D-10 `aceita`; demais D-n pendentes; ver seção 11).
Jurisdição aplicável: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; regras de categoria restrita, retenção e rotulagem entram como dado (`jurisdiction_rule`). Expansão: América Latina por pacote de país; Brasil fora do sistema (D-O1).

Fontes: [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md) (fonte de produto, `status: draft`), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md) (Capa C, exclusões), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M29, linha 66; E6 ext.), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) (gates), [analise-receitas-condominio](../../archive/2026-12/programa/analise-receitas-condominio.md) (R4, R5, D-R2, D-R3), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), debates [CCO](../../archive/2026-12/programa/debates/debate-cco.md) (rodadas 1 e 5; anexo G-ADS), [CCO detalle](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md), [Legal](../../archive/2026-12/programa/debates/debate-legal.md) (rodada 5 e mapa de gates), [CFO](../../archive/2026-12/programa/debates/debate-cfo.md), [Crítico](../../archive/2026-12/programa/debates/debate-critic.md), [cluster comercial-marketplace-ads-media](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md).

## 1. Escopo

Entra (planejado):
- Campanhas de publicidade paga (`campaigns`) de anunciantes em um conjunto (`coproperty_id`), com estados do produto: `Borrador · Pendiente aprobación · Activa · Pausada · Finalizada`.
- Criativos (`campaign_creatives`) com rótulo obrigatório de conteúdo patrocinado (ver D-9 sobre o texto).
- Superfícies de entrega autorizadas: banner do app (M9 ou M30), slot patrocinado de M20 (capa C), destaque de M27/M28 (capa C) e aviso patrocinado de M6 (capa `patrocinio`, RN-4).
- Segmentação limitada (RN-6) e limite de impressões por conjunto (RN-7).
- Relatório agregado por campanha e superfície (RN-12).
- Aprovação escrita pelo administrador PH, com registro em log de auditoria (M34).

Exclusões do sistema (detalhe e D-n na seção 14):
- Redes programáticas, RTB/OpenRTB, SSP, DSP, pixels de remarketing e ad server de terceiros em produção (RN-10; seção 14).
- Cobrança/checkout de anunciante no app (D20): o fee é faturado fora do app, sem retenção nem desconto da cota; o M29 registra campanha, aprovação e fee devido, sem rota de pagamento do anunciante.
- Campanhas de M20 que não sejam patrocinadas (`mídia indoor editorial`) e vitrine/diretório sem patrocínio (M20, M27, M28).
- Marketplace de ofertas de parceiros (M30) como produto; M29 só fornece a campanha paga que M30 consome.

Premissa de tenant: `coproperty_id` é o limite de dados. Visão de portfólio da administradora (`Director administradora`, produto) é leitura agregada por conjunto, sem misturar dados entre conjuntos (D-8 define se a administradora pode criar campanha em nome do conjunto).

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-ADS | `abierto` (l.68, l.121: Legal + CMO + CPO; l.94, l.341: CCO + CMO + Legal). Conflito de dono: D-1 | Qualquer campanha paga; GA de M29–M30; slot patrocinado de M20 | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.68, l.94, l.121, l.341 |
| G-MARKETPLACE | `abierto` (l.67, l.93); G-ADS exige G-MARKETPLACE (l.102) | Capa C de M27, M28 e M30; campanha de parceiro | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.67, l.93, l.102 |
| G-LEGAL-MKT ampliado | `abierto` (l.82, l.104: cobre patrocínio e menores). `en progreso` em l.27 e l.129 sem dossiê datado (D-O3(2)). Conflito: D-3 | Textos de campanha, rótulo, menores em zonas comuns | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.82, l.104; [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) l.214 (rascunho, mapa M29–M30 sem G-LEGAL-MKT) |
| G-LEGAL-MSA | `abierto` (l.28) | Contrato de anunciante externo (D-8) | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.28 |
| G-TENANT | `abierto` (l.80, l.327). `en progreso` em l.25 sem dossiê datado (D-O3(2)) | Toda tabela com `coproperty_id`; RLS fail-closed | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md); [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-PAY | não se aplica ao fee de anunciante (D20) | Faturamento externo do fee, sem checkout no app nem retenção da cota | [decisões D20](../../product/decisoes.md) |
| G-COMPLIANCE-AUDIT | `en progreso` (l.79) | Log append-only de aprovação e de mudança de regra | [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) (M34) |
| Pacote de país CO | `pendente CEO` (D-J1 de multi-país) | `jurisdiction_rule` de categorias restritas e rotulagem | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| Criterio fiscal de receita M29 | Sem decisão (cluster O12; CCO-8) | Fee de serviço, comissão, cobrança | [cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md); [analise-receitas](../../archive/2026-12/programa/analise-receitas-condominio.md) |

## 3. Atores e permissões e matriz de partes

Papéis do produto: anunciante (conjunto ou externo, D-8), admin PH, consejo, director de administradora, staff GestiaPH, residente. O RBAC atual não tem papel de campanha (seção 9).

| Ação | Anunciante | Admin PH | Consejo | Director administradora | Staff GestiaPH | Residente |
| --- | --- | --- | --- | --- | --- | --- |
| Criar e editar campanha (`Borrador`) | ✔ | ✔ | ✖ | ✔ (portfólio, D-8) | ✖ | ✖ |
| Enviar para aprovação | ✔ | ✖ | ✖ | ✔ | ✖ | ✖ |
| Aprovar ou rejeitar campanha local | ✖ | ✔ | ✔ (quando a política exigir consejo, RN-2) | ✖ | ✖ | ✖ |
| Pausar ou finalizar campanha | ✖ | ✔ | ✔ | ✔ | ✖ | ✖ |
| Ver relatório agregado do próprio conjunto | ✔ (próprias campanhas) | ✔ | ✔ | ✔ (por conjunto) | ✖ | ✖ |
| Ver relatório de outro conjunto | ✖ | ✖ | ✖ | ✖ (só agregado de portfólio) | ✖ | ✖ |
| Ativar entrega programática (RTB etc.) | ✖ | ✖ | ✖ | ✖ | ✖ (só com ata CEO) | ✖ |
| Cadastrar categoria restrita (`jurisdiction_rule`) | ✖ | ✖ | ✖ | ✖ | ✔ (após parecer, Q-2) | ✖ |
| Ver anúncio com rótulo | ✔ | ✔ | ✔ | ✔ | ✖ | ✔ |

Regras de acesso: toda leitura e escrita filtra por `coproperty_id` (RLS fail-closed, `apps/api/src/tenant/rls.ts:11–45`). Acesso cruzado entre conjuntos responde 403.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | anúncio identificado, sem ruído | ver só com rótulo de patrocinado, opt-out quando aplicável | — | anúncio rotulado | opt-out | — (receita ao Fondo de inversión y mejoras) | denúncia/SAC |
| Anunciante | alcance no conjunto | criar campanha em `Borrador`, relatório agregado próprio | criativo lícito, categoria permitida | próprias campanhas | enviar p/ aprovação | fee faturado fora do app; nunca retenção/desconto da cota (D20) | rejeição via SAC |
| Admin_ph | receita sem poluir comunicação | aprovar/rejeitar/pausar com log M34 | aprovação escrita registrada; limite de impressões | campanhas do conjunto | aprovação local | — | — |
| Consejo | receita extra transparente | aprovar quando a política exigir, relatório | destino da receita em acta | relatório agregado | política de ads | — | apontar campanha inadequada |
| Administradora/director | agregado da carteira sem misturar conjuntos | relatório por conjunto | não criar em nome do conjunto sem D-8 | agregado | portfólio (D-8) | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | ads sem rede programática | fee declarado | sem RTB/pixel de terceiros; categoria restrita como dado de jurisdição | métricas agregadas | — | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como admin PH, quero aprovar ou rejeitar cada campanha do meu conjunto, para que nenhum anúncio entre sem minha decisão.
- US-2: como anunciante, quero criar uma campanha com data, criativo e limite de impressões, para medir o alcance.
- US-3: como residente, quero identificar que um aviso é patrocinado, para não confundi-lo com comunicação do conjunto.
- US-4: como consejo, quero ver as campanhas ativas e o relatório agregado, para decidir sem depender do administrador.
- US-5: como director de administradora, quero ver o agregado de campanhas da carteira sem dados de outros conjuntos, para comparar sem misturar dados.
- US-6: como staff GestiaPH, quero que a regra de categoria restrita seja dado de jurisdição, para ajustar por país sem alterar código.

Regras de negócio:
- RN-1: campanha só é servida em estado `Activa`. Fonte: ciclo de estados em [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md).
- RN-2: campanha local exige aprovação escrita do admin PH; quando a política do conjunto exigir consejo, exige acta do consejo. Fonte: checklist de publicação (item 1) em produto e [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodada 5. Papel exato: D-8/Q-1.
- RN-3: todo criativo exibe o rótulo de conteúdo patrocinado. Texto do rótulo: D-9. Fonte: checklist item 2; [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) rodada 5.
- RN-4: aviso patrocinado de M6 é desligado por padrão e nunca aparece em aviso de PQRS ou de mora (`layer = patrocinio` rejeitado). Fonte: [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodada 1; [M6](M6-comunicaciones.md) RN-10 e T-8; risco R-CCO-1 em [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.197.
- RN-5: segmentação proibida por saúde, religião, menores, visitantes de portaria e residentes em mora ou com cartera vencida. Fonte: Crítico em [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) (anexo G-ADS, objeção 2); produto (lista de vedações). Lista definitiva de categorias sensíveis: Q-2.
- RN-6: segmentação permitida: conjunto (obrigatória), torre ou rango de unidades (opcional), idioma es-CO. Fonte: [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md) (segmentación).
- RN-7: campanha para de ser servida ao atingir `impression_cap` do conjunto. Fonte: spec original (capacidade) e produto (alcance documental).
- RN-8: campanha só é servida na janela `starts_on`–`ends_on`, em `America/Bogota`. Fonte: proposta de engenharia; fuso da seção 8.
- RN-9: limite de frequência por residente existe no produto (`Frequency cap por residente`, "Técnico post gate 4") mas o valor e a base legal não estão definidos: [PENDENTE-ASESOR] (D-11, Q-4).
- RN-10: entrega programática (SSP, DSP, RTB, OpenRTB, pixels de remarketing) bloqueada. Desbloqueio só por ata do CEO + G-ADS + parecer jurídico. Fonte: produto (exclusões); [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md) (exclusões); [M20](M20-medios-indoor.md) RN-1.
- RN-11: remarketing cross-conjunto: o produto exige consentimento explícito; a Capa C proíbe (rótulo de fonte "na v1"). Conflito: D-7.
- RN-12: relatório agregado por `campaign_id`, superfície e data, sem `resident_id`, sem PII e sem export de dados individuais. Fonte: [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodada 5 (agregados em DB-B); spec original (sem PII em relatório).
- RN-13: fee de serviço (percentual ou fixo) e comissão são parâmetros de configuração do CFO, estreitados por D22/D23 (2026-12-13): comissão só como fatura declarada plataforma→fornecedor/anunciante (B2B), nunca retenção/split sobre pagamento/CxP do condomínio nem sobre serviço ao residente (D20). D24 não fecha D-5: a receita de ads/comissão é da GestiaPH; se D-5 destinar parte ao conjunto, essa parte cai 100% no Fondo de inversión y mejoras (FINV), salvo ata de assembleia. Não há CPM público antes de o custo de suporte e o parecer legal estarem cobertos. Fonte: [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md) (monetização; "No publicar CPM públicos"). Valores: Q-5. O fee é faturado fora do app, sem checkout do anunciante nem retenção da cota (D20).
- RN-14: cuotas de administração e mora nunca compartilham tela de pagamento com banner comercial. Fonte: produto (Límites).
- RN-15: slot patrocinado em M20 respeita o limite de 1 slot patrocinado a cada 10 peças editoriais (rótulo de fonte "v1", M20 RN-3; D-4 de M20; Q-1 de M20). Fonte: [M20](M20-medios-indoor.md) RN-3.
- RN-16: valores monetários são inteiros na menor unidade da moeda do pacote de país (CO: COP), sem `float`. Fonte: [M20](M20-medios-indoor.md) RN-11; [M8](M8-cartera.md) RN-9.
- RN-17: categoria de anúncio restrita é registro de `restricted_category_rule` (dado por `country_code`), não constante de código. Lista e norma: [PENDENTE-ASESOR] (Q-2).
- RN-18: anunciante externo só tem portal após contrato no M22 e faturamento externo do fee (D20; sem checkout no app nem retenção da cota); sem contrato, sem acesso. Fonte: produto (Roles); depende de D-8 e G-LEGAL-MSA.

## 5. Modelo de dados

Todas as tabelas são propostas (planejadas), não existentes. Tenant key: `coproperty_id`, salvo `restricted_category_rule`, que é dado de jurisdição por `country_code`. `country_code` é obrigatório em toda tabela com valor ou regra.

Tabela `advertisers` (anunciante):

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | PK |
| coproperty_id | uuid | Não | Não | tenant key (D-8) |
| country_code | char(2) | Não | Não | `CO` |
| legal_name | text | Não | Não | razão social |
| tax_id | text | Sim | Sim | tipo conforme `document_types` do pacote de país |
| contact_email | text | Sim | Sim | |
| status | enum (`active`, `suspended`) | Não | Não | |
| created_at | timestamptz | Não | Não | UTC |

Índices: `unique(coproperty_id, tax_id)` quando `tax_id` não é nulo.

Tabela `campaigns`:

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | PK |
| coproperty_id | uuid | Não | Não | tenant key |
| country_code | char(2) | Não | Não | |
| advertiser_id | uuid | Não | Não | FK `advertisers` |
| name | text | Não | Não | nome comercial |
| status | enum (`draft`, `pending_approval`, `active`, `paused`, `finished`) | Não | Não | D-10 |
| starts_on | date | Não | Não | `America/Bogota` |
| ends_on | date | Não | Não | `ends_on >= starts_on` (check) |
| impression_cap | integer | Não | Não | `> 0` (check); RN-7 |
| created_by | uuid | Não | Não | |
| created_at | timestamptz | Não | Não | UTC |
| version | integer | Não | Não | controle de concorrência |

Índices: `(coproperty_id, status, ends_on)`; `(coproperty_id, advertiser_id)`.

Tabela `campaign_creatives`:

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | |
| campaign_id | uuid | Não | Não | FK `campaigns` |
| coproperty_id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| kind | enum (`text`, `image`) | Não | Não | |
| body | text | Não | Não | revisado por humano antes de `active` |
| label_text | text | Não | Não | rótulo fixo (RN-3; D-9) |
| media_ref | text | Sim | Não | referência ao arquivo, nunca PII |

Índices: `(campaign_id)`.

Tabela `campaign_surfaces`:

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| campaign_id | uuid | Não | Não | |
| coproperty_id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| surface | enum (`app_banner`, `m20_slot`, `m27_highlight`, `m28_highlight`, `m6_sponsored`) | Não | Não | |

Unicidade: `unique(campaign_id, surface)`.

Tabela `campaign_targeting`:

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | |
| campaign_id | uuid | Não | Não | |
| coproperty_id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| dimension | enum (`tower`, `unit_range`, `language`) | Não | Não | RN-5 e RN-6 |
| value | text | Não | Não | |

Unicidade: `unique(campaign_id, dimension, value)`. Dimensões sensíveis não existem no enum (RN-5).

Tabela `campaign_approvals` (imutável):

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | |
| campaign_id | uuid | Não | Não | |
| coproperty_id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| decided_by | uuid | Não | Sim | pessoa que decidiu (dado de pessoa) |
| decision | enum (`approved`, `rejected`) | Não | Não | |
| reason | text | Sim | Não | |
| consejo_act_ref | text | Sim | Não | referência à acta (RN-2) |
| decided_at | timestamptz | Não | Não | UTC |

Unicidade: `unique(campaign_id, decision_seq)` e `unique(coproperty_id, idempotency_key)`. Sem `UPDATE`/`DELETE` (log append-only, G-COMPLIANCE-AUDIT).

Tabela `campaign_daily_metrics` (agregado, sem indivíduo):

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| campaign_id | uuid | Não | Não | |
| coproperty_id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| surface | text | Não | Não | |
| metric_date | date | Não | Não | dia em `America/Bogota` |
| impressions | integer | Não | Não | `>= 0` |
| clicks | integer | Não | Não | `>= 0` |

PK: `(campaign_id, surface, metric_date)`. Sem `resident_id` (RN-12).

Tabela `restricted_category_rule` (dado de jurisdição, sem tenant):

| Coluna | Tipo | Nulo | PII | Observação |
| --- | --- | --- | --- | --- |
| id | uuid | Não | Não | |
| country_code | char(2) | Não | Não | |
| category_code | text | Não | Não | |
| source_ref | text | Não | Não | norma ou parecer (Q-2) |
| valid_from | date | Não | Não | |

Unicidade: `unique(country_code, category_code, valid_from)`.

Tabela `campaign_resident_frequency` (não criada até Q-4/D-11): `resident_id` (PII, sim), `campaign_id`, `window_date`, `count`. Única tabela com indivíduo; depende de parecer.

## 6. API

Planejada; nenhuma rota existe (seção 9). Escritas que geram fee faturável fora do app (D20) exigem `Idempotency-Key` (criação e aprovação de campanha com fee); não existe rota de checkout/cobrança do anunciante. Erros comuns: 401, 403 (papel ou `forbidden_coproperty`), 404, 409 (estado inválido), 422 (categoria restrita, segmentação sensível, datas inválidas).

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/v1/coproperties/:id/ads/advertisers` | admin_ph | `legal_name`, `tax_id`, `contact_email` | 201 `advertiser` | 403, 422 | Sim |
| POST | `/v1/coproperties/:id/ads/campaigns` | anunciante, admin_ph | `advertiser_id`, `name`, `starts_on`, `ends_on`, `impression_cap`, `creatives[]`, `surfaces[]`, `targeting[]` | 201 `campaign` (`draft`) | 403, 422 (RN-5, RN-17), 409 | Sim |
| POST | `/v1/coproperties/:id/ads/campaigns/:cid/submit` | anunciante, admin_ph | — | 200 `campaign` (`pending_approval`) | 403, 409, 422 (sem rótulo) | Não |
| POST | `/v1/coproperties/:id/ads/campaigns/:cid/approvals` | admin_ph; consejo quando RN-2 | `decision`, `reason`, `consejo_act_ref?` | 201 `campaign_approval` | 403, 409, 422 | Sim |
| POST | `/v1/coproperties/:id/ads/campaigns/:cid/pause` | admin_ph, consejo | — | 200 `campaign` (`paused`) | 403, 409 | Não |
| POST | `/v1/coproperties/:id/ads/campaigns/:cid/finish` | admin_ph, consejo | — | 200 `campaign` (`finished`) | 403, 409 | Não |
| GET | `/v1/coproperties/:id/ads/campaigns/:cid/report` | admin_ph, consejo, director_administradora | `from`, `to` | 200 `daily_metrics[]` agregado | 403 | Não |
| GET | `/v1/ads/portfolio/report` | director_administradora | `from`, `to` | 200 agregado por conjunto, sem dado de terceiros | 403 | Não |
| POST | `/v1/coproperties/:id/ads/programmatic` | — | — | 403 `programmatic_disabled` (flag desligada, RN-10) | 403 | Não |

## 7. Eventos

Planejados; publicados pelo outbox (ADR-020, [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)). Nome `domain.entity.action.v1`.

| Evento | Produtor | Consumidores | Quando |
| --- | --- | --- | --- |
| `ads.campaign.submitted.v1` | M29 | M34 (auditoria) | Campanha enviada à aprovação |
| `ads.campaign.approved.v1` | M29 | M34, faturamento externo do fee (D20; sem M9/checkout no app) | Aprovação registrada |
| `ads.campaign.rejected.v1` | M29 | M34 | Rejeição registrada |
| `ads.campaign.activated.v1` | M29 | M20, M27, M28, M30, M6 | Campanha entra em `active` |
| `ads.campaign.paused.v1` / `finished.v1` | M29 | M20, M27, M28, M30, M6 | Saída de entrega |
| `ads.metrics.aggregated.v1` | M29 | M32, M35 (opcional, D-12), DB-B agregado | Lote diário de métricas |

Não há evento por impressão individual. Entregas são contadas em lote (`campaign_daily_metrics`). Decisão de volume: proposta de engenharia, não fonte.

## 8. Requisitos não funcionais

Retenção: campanhas, aprovações e métricas agregadas: prazo [PENDENTE-ASESOR] (Q-3). `campaign_resident_frequency`, se aprovada, tem retenção [PENDENTE-ASESOR] (Q-4).

Auditoria: toda aprovação, rejeição, mudança de status e mudança de regra de jurisdição vai ao log append-only (M34). Aprovações são imutáveis.

Fuso: `America/Bogota` para `starts_on`, `ends_on` e `metric_date`. Timestamps em UTC.

Locale: es-CO para textos de produto e rótulo. Datas e moeda no formato do pacote de país.

Moeda: COP em inteiro na menor unidade (RN-16). Nenhum valor em `float`.

Limites: `impression_cap` > 0; no máximo 10 campanhas ativas por conjunto (proposta de engenharia; valor a validar pelo CFO, Q-5).

Pagamento (D20): o fee do anunciante é faturado fora do app, sem checkout no app, sem adaptador de pagamento acionado pelo M29 e sem retenção nem desconto da cota do residente/conjunto. O M29 só registra o fee devido (inteiro, RN-16) para o faturamento externo.

Jurisdição:
- CO (específico): Habeas Data (Ley 1581), regime de condomínio (Ley 675), publicidade enganosa (SIC; norma exata [PENDENTE-ASESOR], Q-6), categorias restritas (Q-2), tratamento de menores (Q-3).
- Reaproveitável LATAM: modelo de campanha, aprovação, rotulagem como dado, relatório agregado, RLS por `coproperty_id`, moeda inteira.

## 9. Estado real no repo

Verificação (`docs/` e `apps/`, grep):
- Sem rota `/v1/ads/*` em `apps/api/src/app.ts`.
- Sem tabela `campaign`, `advertiser` ou `ads` em `apps/api/db/migrations/` e `apps/api/src/db/schema.ts`.
- Sem contrato em `packages/contracts/src`.
- Sem papel de campanha em `apps/api/src/auth/roles.ts` (papéis existentes: `TESORERO_CONSEJO` l.13, l.28).
- Única proteção de tenant existente: `apps/api/src/tenant/rls.ts:11–45`; `apps/api/db/migrations/0001_tenant_rls.sql:1–9`.
- Hits de `ads` nos arquivos `apps/api/src/modules/domain/dev-fixtures.ts` e `apps/api/src/tenant/tenant-rls.test.ts` são falsos positivos (`padStart`, `pqrs` em strings).

Estado: `spec-only`. Nada deste módulo está implementado. Nenhuma fixture é usada.

## 10. Testes

Planejados; nenhum existe.

| ID | Cobre | Cenário | Resultado esperado |
| --- | --- | --- | --- |
| T-1 | US-1, RN-1 | Campanha em `pending_approval` servida | Não aparece em nenhuma superfície |
| T-2 | RN-2 | Aprovação por papel sem permissão | 403 |
| T-3 | RN-3 | Criativo sem `label_text` enviado | 422 |
| T-4 | RN-4 | `layer = patrocinio` em aviso de PQRS ou de mora | Rejeitado (ver M6 T-8) |
| T-5 | RN-5 | Segmentação por mora ou por menores | 422 |
| T-6 | RN-7, RN-8 | Impressões acima de `impression_cap`; campanha fora da janela | Parar de servir; não servir |
| T-7 | RN-10 | Criação de campanha programática com flag desligada | 403 `programmatic_disabled` |
| T-8 | RN-12 | Relatório com `resident_id` ou export individual | Campo ausente; teste de contrato |
| T-9 | Isolamento | Leitura de campanha de outro `coproperty_id` | 403 `forbidden_coproperty` |
| T-10 | Idempotency | Duas criações com a mesma `Idempotency-Key` | Uma campanha |
| T-11 | RN-16 | Valor de fee | Inteiro, sem `float` |
| T-12 | RN-17 | Categoria restrita lida de `restricted_category_rule` | Sem constante de país no código |

## 11. Debate e decisões

Debate é simulação, não decisão do CEO. Papéis sem fonte direta marcam [INFERÊNCIA].

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-4, D-5, D-6, D-7, D-8, D-12. Ata do CEO é a única porta para programática (RN-10). | Decisão, não debate. |
| CTO | RLS por `coproperty_id` antes de qualquer tabela; `impression_cap` e janela em banco; sem ad server de terceiros (D-6). [INFERÊNCIA] de arquitetura. | Impacto alto (G-TENANT). |
| SD | Rótulo "Contenido patrocinado" visível e não removível no criativo; tela de aprovação com estado `Pendiente aprobación`. [INFERÊNCIA] de UX; fonte de contrato em [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md) l.48. | Impacto médio. |
| SA | Capa C com container próprio, separado da entrega de M20 e M27 ([debate-sa](../../archive/2026-12/programa/debates/debate-sa.md) l.32). | Impacto médio (arquitetura). |
| DP | Sem PII em relatório (RN-12). `campaign_resident_frequency` é dado de pessoa: exige parecer (D-11, Q-4). [INFERÊNCIA] de dados mestres. | Impacto alto (privacidade). |
| CPO | Dono de G-ADS (l.68, l.121). Sem CPM público até suporte e legal (RN-13). Rótulo e superfícies conforme cluster ([cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md)). | Impacto alto. |
| CFO | Critério fiscal de receita M29 ausente (Q-5; CCO-8). Fee e comissão são configuração do CFO (RN-13). Proibição de frases de conformidade em anúncio ([debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md) rodada 5). | Impacto alto. |
| COO | Sem impacto direto: [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md) não trata M29. Motivo: sem debate específico. | Motivo: sem fonte. |
| CMO | Dono de G-ADS (l.68, l.94, l.121, l.341). Adoção de M30 >60 % (meta, [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md) l.162) condiciona banner. | Impacto médio. |
| CHRO | Sem impacto: M29 não toca dados de colaborador. Motivo: fora de escopo de pessoal. | Motivo: sem fonte. |
| CCO | Propõe o gate G-ADS e o checklist de publicação; modelo híbrido (fee plataforma + parte conjunto, R5). Propõe rótulo "Patrocinio" (R-CCO-3). Ver D-5 e D-9. | Impacto alto. |
| CCS | Sem impacto direto: sem debate sobre M29 em [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md). Motivo: sem debate próprio. | Motivo: sem fonte. |
| CSO | Segmentação por dado sensível (menores, saúde) viola Ley 1581 ([debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) l.48); log append-only exigido. | Impacto médio. |
| Legal | Escopo atual do asesor não cobre patrocínio pago, menores, opt-in de vitrine ou pantalla M20 sem RTB ([paquete-revision-legal-externa](../../archive/2026-12/programa/paquete-revision-legal-externa.md) l.14–22). Checklist rodada 5 ([debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) l.146–172). Change order: Q-1. | Impacto alto. |
| Crítico | C-1 a C-5 abaixo. | Impacto alto. |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Dono de G-ADS: "Legal + CMO + CPO" (l.68, l.121) ou "CCO + CMO + Legal" (l.94, l.341). | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): owner do G-ADS = CMO, igual à decisão do M20: mesmo gate, mesma decisão |
| D-2 | Escopo de GA do G-ADS: "M29–M30" (l.68, l.121) ou "M29; patrocinio M6/M28/M30" (l.94, l.341). | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): escopo do G-ADS limitado ao M29; patrocínios de M6, M28 e M30 com gate próprio: escopo mínimo por gate |
| D-3 | G-LEGAL-MKT ampliado é pré-requisito de G-ADS (critico l.104). O mapa de debate-legal l.214 (rascunho) não o inclui. Vale a regra mais restritiva (D-O3(5)): pré-requisito mantido. Parecer jurídico `[PENDENTE-ASESOR]` Q-1 (a). | critico l.104; debate-legal l.214 (draft); cluster O6 | `aceita` (mais restritivo) + `pendente asesor` |
| D-4 | Ola de M29: "Ola 5+" ([modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md) l.41, produto) prevalece sobre "Ola 5" ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) l.285, rascunho), D-O3(3). | produto l.41; debate-cco l.285 | `aceita` (produto) |
| D-5 | Destino da comissão: 100 % GestiaPH (produto) ou parte ao conjunto (CCO R5, D-R3 de [analise-receitas](../../archive/2026-12/programa/analise-receitas-condominio.md)). Consulta ao asesor sobre destino de receita sob Ley 675 (Q-7). | produto; debate-cco; analise-receitas D-R2, D-R3 | `pendente CEO` + CFO; parte jurídica `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: receita de bem comum físico é da copropiedad ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m29-d-5-destino-da-comissão-parte-jurídica-q-7))  D22/D23 (2026-12-13) estreitam a forma: só fatura declarada plataforma→fornecedor (B2B), sem retenção/split sobre pagamento do condomínio e nunca sobre serviço ao residente. D24 (2026-12-13) não fecha D-5 (receita da GestiaPH); parte do conjunto, se houver, 100% FINV salvo ata de assembleia. |
| D-6 | Ad server: a regra de G-ADS diz "sem ad server em produção" (rótulo "na v1", l.94); o produto prevê "servidor de ads propio". Definir se servidor próprio entra no sistema. | critico l.94; produto | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): sem servidor de anúncios na v1; entrega de campanha via M20 e M6: a regra do G-ADS proíbe ad server em produção na v1 |
| D-7 | Remarketing: produto permite com consentimento explícito; Capa C e cluster proíbem cross-tenant (RN-11). | produto; [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): remarketing fora da v1: privacidade e consentimento; retomar com gate próprio |
| D-8 | Anunciante: conjunto ou administradora em nome do conjunto (spec original) ou anunciante externo com portal após M22 e faturamento externo do fee (D20) (produto). Define RN-18 e G-LEGAL-MSA. | produto (Roles); [M22](M22-gestion-juridica.md) | `pendente CEO` |
| D-9 | Texto do rótulo: "Patrocinio" (R-CCO-3, M28, M6) ou "Contenido patrocinado" / "Patrocinado" (produto). Fixar um texto e validar com o asesor. | debate-cco; produto; [M28](M28-directorio-administradoras.md) l.39 | `pendente asesor` |
| D-10 | Estados de campanha: `Borrador · Pendiente aprobación · Activa · Pausada · Finalizada` (produto). A spec original tinha "programación" como estado; passa a ser janela de datas. | produto | `aceita` (produto) |
| D-11 | Limite de frequência por residente: valor e base legal. Depende de Q-4. | produto ("Técnico post gate 4") | `pendente asesor` |
| D-12 | Relatório de receita de M29 em M32/M35: opcional (produto) ou obrigatório em DB-B (CCO R5). | produto; debate-cco rodada 5 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): relatório de receita obrigatório em DB-B, conforme o CCO: decisão do CCO já registrada |
| D-13 | Redes programáticas, RTB, OpenRTB, SSP, DSP e pixels de remarketing: fora do sistema até ata do CEO, G-ADS e parecer jurídico (RN-10). | M29 RN-10; produto (exclusões); ecossistema (exclusões) | `pendente CEO` + asesor CO |
| D-14 | Mídia indoor editorial e slots de M20; vitrine e diretório (M27, M28): donos próprios; M29 só fornece campanha paga e destaque pago. | M20; M27; M28 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): mídia indoor editorial fica no M20; vitrine e diretório (M27 e M28) têm dono próprio: fronteira já definida |
| D-15 | Fee de campanha faturado fora do app (D20); sem cobrança online/checkout de anunciante no app nem retenção da cota. | [decisões D20](../../product/decisoes.md) | `[DECIDIDO-CEO 2026-12-12]` (D20); critério fiscal do fee segue Q-5 |
| D-16 | Parecer jurídico: fica com asesor CO; perguntas Q-1 a Q-7 `[PENDENTE-ASESOR]`. | seção 12 | `pendente asesor` |

Objeções do Crítico (C-n):
- C-1: campanha local sem revisão legal vira promessa de ingresso. Resposta: RN-2 e RN-3; aprovação do admin PH é obrigatória.
- C-2: segmentar "residentes morosos" é uso indevido de cartera. Resposta: RN-5 proíbe.
- C-3: CPM publicado antes de CFO e suporte. Resposta: RN-13; D-5 e Q-5.
- C-4: M6 patrocinio misturado com PQRS ou mora (R-CCO-1, [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.197). Resposta: RN-4 (templates separados, toggle off).
- C-5: ads sectoriais e menores sem G-ADS (R40, [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) l.178). Resposta: G-ADS é bloqueio; Q-2 e Q-3.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Autoriza change order ao asesor CO para incluir, além dos itens 1–7: (a) patrocínio pago e rotulagem de publicidade em M28/M29/M30; (b) tratamento de dados de menores em vitrine, directorio e campanhas; (c) opt-in Habeas Data in-app de vitrine e directorio; (d) contrato-tipo de pantalla M20 sem RTB? Qual data de dictamen registrada? | CEO; depois asesor CO | antes de G-ADS |
| Q-2 | Quais categorias de anúncio são proibidas ou restritas para residentes de propiedad horizontal em Colombia (alcohol, apuestas, crédito predatorio, salud sin registro, outras?), e com qual norma? | Asesor legal CO | antes de M29-2 |
| Q-3 | Qual prazo de retenção de campanhas, aprovações e métricas agregadas, e é permitido exibir anúncio com menores em zonas comuns (M20)? | Asesor legal CO | antes de M29-2 |
| Q-4 | Base legal e retenção de dado de navegação in-app e de `campaign_resident_frequency` (Habeas Data, Ley 1581); o cap por residente pode existir? | Asesor legal CO + DP | antes de M29-3 |
| Q-5 | Critério fiscal da receita de M29 (fee percentual ou fixo, comissão, valor COP, limite de campanhas ativas); quando CPM pode ser público? | CFO | antes de M29-4 |
| Q-6 | Qual norma de publicidad enganosa (SIC) se aplica a anúncio de beneficio ao conjunto? | Asesor legal CO | antes de M29-2 |
| Q-7 | Destino de receita de publicidade em condomínio sob Ley 675 (conjunto, administradora ou GestiaPH)? Liga a D-5. D24 (2026-12-13) não fecha esta pergunta nem D-5; só fixa que eventual parte do conjunto cai 100% no FINV, salvo ata. | Asesor legal CO + CFO | antes de M29-4 |

## 13. Riscos

- R-1: campanha local sem aprovação chega ao residente como comunicado oficial. Mitigação: RN-1, RN-2, T-1, T-2.
- R-2: patrocínio misturado com cobrança ou PQRS. Mitigação: RN-4, RN-14, T-4.
- R-3: segmentação por dado sensível ou por mora. Mitigação: RN-5, T-5; Q-2 e Q-3.
- R-4: programática entra sem ata. Mitigação: RN-10, T-7; flag desligada por padrão.
- R-5: fee e CPM publicados antes de critério fiscal. Mitigação: RN-13, D-5, Q-5.

## 14. Fora de escopo do sistema

- Redes programáticas, RTB, OpenRTB, SSP, DSP, pixels de remarketing (RN-10; G-ADS + ata CEO; D-13).
- Ad server de terceiros em produção (D-6).
- Remarketing cross-tenant (RN-11; D-7).
- Mídia indoor editorial e slots de M20 (M20; M29 só fornece campanha paga; D-14).
- Vitrine e diretório como produto (M27, M28; M29 só fornece destaque pago; D-14).
- Cobrança/checkout online de anunciante no app e retenção do fee da cota (D20; fee faturado fora do app, D-15).
- Parecer jurídico (asesor CO; Q-1 a Q-7; D-16).

## 15. Backlog

| ID | Épica | Item | Gate |
| --- | --- | --- | --- |
| M29-1 | E6 ext. | Fixar D-1 a D-4 (donos, escopo GA, G-LEGAL-MKT ampliado, Ola) e registrar em `critico-consolidado.md`. | G-ADS, G-LEGAL-MKT |
| M29-2 | E6 ext. | Tabelas `advertisers`, `campaigns`, `campaign_creatives`, `campaign_surfaces`, `campaign_targeting`, `campaign_approvals` com RLS por `coproperty_id` e `country_code`. | G-TENANT, G-ADS, Q-2, Q-3 |
| M29-3 | E6 ext. | Fluxo de aprovação (RN-1, RN-2), rótulo (RN-3) e máquina de estados; `Idempotency-Key` em criação e aprovação. | G-TENANT, G-COMPLIANCE-AUDIT, D-9, D-10 |
| M29-4 | E6 ext. | `campaign_daily_metrics` e relatório agregado (RN-12); registro do fee para faturamento externo (D20), sem checkout/M9. | Q-5, D-12 |
| M29-5 | E6 ext. | Segmentação (RN-5, RN-6) e limite de impressões (RN-7, RN-8). | G-ADS, Q-2 |
| M29-6 | E6 ext. | Flag de programática desligada e ata CEO (RN-10). | G-ADS, G-MARKETPLACE, D-6 |

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo e gates G-ADS/G-LEGAL-MKT aplicáveis; nenhum critério aqui libera rede programática, remarketing cross-conjunto ou checkout de anunciante.

- **US/RN/T sob medida:** US-1+RN-1/RN-2/T-1/T-2 (campanha só serve em `Activa`; aprovação escrita do `admin_ph` e acta do consejo quando a política exigir; aprovação por papel sem permissão → 403; `pending_approval` não aparece em nenhuma superfície); US-2 (anunciante cria em `Borrador` com datas, criativo e `impression_cap`, envia à aprovação e vê só o relatório agregado próprio); US-3+RN-3/T-3 (todo criativo com rótulo de patrocinado; sem `label_text` → 422); US-4 (consejo vê ativas e agregado sem depender do administrador); US-5 (director vê agregado da carteira por conjunto, sem dado de outro conjunto); US-6+RN-17/T-12 (categoria restrita lida de `restricted_category_rule` por `country_code`, sem constante de país). RN-4/T-4: `layer = patrocinio` rejeitado em aviso PQRS/mora e desligado por padrão em M6. RN-5/T-5: segmentação por saúde, religião, menores, visitantes ou mora → 422. RN-6: segmentação só conjunto/torre/rango/idioma es-CO. RN-7/RN-8/T-6: para no `impression_cap` e fora da janela `starts_on`–`ends_on` em `America/Bogota` não serve. RN-9: frequency cap por residente só com valor/base legal decididos. RN-10/T-7: programática → 403 `programmatic_disabled` sem ata CEO+G-ADS+parecer. RN-11: sem remarketing cross-conjunto na v1. RN-12/T-8: relatório agregado sem `resident_id`, sem PII e sem export individual. RN-13/RN-16/T-11: fee/comissão são parâmetro do CFO em inteiro na menor unidade COP, sem CPM público antes do critério fiscal. RN-14: banner nunca na tela de pagamento de cota/mora. RN-15: slot M20 no limite 1/10. RN-18: portal do anunciante externo só após contrato M22 e faturamento externo do fee. T-10: replay de criação com a mesma `Idempotency-Key` gera uma campanha.
- **Cross-tenant / RLS regra C:** `advertisers`, `campaigns`, `campaign_creatives`, `campaign_surfaces`, `campaign_targeting`, `campaign_approvals` e `campaign_daily_metrics` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-9 estendido: campanha, criativo, aprovação, métricas e relatório da copropiedade A inacessíveis a partir de B por lista, ID e relatório (403 `forbidden_coproperty`); anunciante de A não cria nem lê campanha em B; agregado de portfólio não mistura conjuntos.
- **Cross-role (§3):** anunciante cria/edita `Borrador`, envia e lê o próprio agregado (aprovar/pausar/relatório alheio → 403); `admin_ph` aprova/rejeita/pausa com log M34; consejo aprova quando a política exigir e lê agregado; director lê agregado por conjunto sem criar em nome do conjunto sem D-8; staff GestiaPH só cadastra categoria restrita após parecer (não aprova campanha); residente só vê anúncio rotulado, com opt-out quando aplicável, sem acesso a campanha/relatório.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com anunciante local es-CO, campanha em `Borrador`, `Pendiente aprobación`, `Activa` rotulada, `Pausada` e `Finalizada`, campanha no `impression_cap`, tentativa de segmentação por mora recusada e métricas diárias agregadas; usuários es-CO de anunciante, `admin_ph`, consejo, director, staff e residente nas duas, com o mesmo anunciante presente nas duas como registros separados.
- **Matriz de partes testada (§3):** residente identifica patrocínio, faz opt-out e denuncia via SAC (D21: contato de saída sobre a campanha gera registro SAC); anunciante decide enviar e contesta rejeição via SAC; `admin_ph` decide aprovação local registrada; consejo decide política/destino da receita em acta; administradora vê agregado sem misturar; plataforma declara o fee, sem RTB/pixel de terceiros, e a receita extra segue o destino aprovado (Fondo de inversión y mejoras quando aplicável).
- **D20 (resíduo corrigido):** nenhum checkout/cobrança do anunciante no app e nenhuma retenção/desconto do fee da cota — teste negativo de rota/contrato e de tela: aprovar campanha gera só o registro do fee devido para faturamento externo; nenhum evento de cobrança a M9, nenhuma tela de pagamento do anunciante e a cota do residente não muda.
