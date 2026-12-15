---
modulo: M30
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M30 Catálogo de parceiros (app residente): spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhum código. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Não há tabela, rota, fixture ou teste de parceiros ou listings no repo (seção 9).
Status de preparação: `bloqueado` (D-1 identidade do ID, D-2 comissão, D-7 pré-requisito M24; G-MARKETPLACE e G-ADS `abierto`).
Jurisdição: `CO`. O núcleo é neutro: nenhuma constante de país no código; regras legais, umbrales e limites entram como dado (`jurisdiction_rule`, `country_code`).

Fontes: [modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md) (draft), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) (M30 linha 67; linha 283 em seção marcada como obsoleta), [ceo-orquestracao](../../archive/2026-12/programa/ceo-orquestracao.md) (decisão 2026-12-08, M30 = catálogo de parceiros), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [análise de receitas](../../archive/2026-12/programa/analise-receitas-condominio.md) (R5, D-R3), [cluster comercial-marketplace-ads-media](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) (rodada 4 e rodada 5), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (planejado):
- Ficha de parceiro (nome, categoria, descrição, logo, termos, vigência, cupom ou link permitido) com estado `pendiente` ao ser criada.
- Moderação pelo admin PH: aprovar, rejeitar ou pedir mudanças, com histórico exportável em PDF.
- Catálogo aprovado no app residente, filtrado por `coproperty_id`.
- Gestão pelo conjunto nas abas Activos, Pendientes, Vencidos e Rechazados.
- Expiração automática no fim da vigência; renovação automática desligada por padrão.
- Suspensão por queixas repetidas, com vínculo opcional a M25.
- Modelo Capa B (catálogo moderado, sem revenue share, máximo N ofertas ativas; sugestão de N = 10 em [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), D-9).

Não entra nesta spec:
- Revenue share (Capa C): depende de D-2 e D-3 (criterio fiscal do CFO).
- Cobrança/checkout do parceiro ou do residente pela oferta no app (D20): fee/cota convenida do parceiro é faturado fora do app, sem retenção da cota; o residente paga o parceiro fora do app.
- Banner home antes de adoção de 60 % (meta CMO, salvo waiver registrado; D-4).
- Patrocínio pago e publicidade de terceiros (M29, G-ADS).
- Redes programáticas e ad server (vedadas pelo [cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md) Rodada 4; D-11).
- Vitrine de profissionais (M27) e administradoras licenciadas (M28), exceto ligação por ficha.

Público: P-RES lê somente o catálogo aprovado do próprio `coproperty_id`; P-ADM modera e gera relatórios. Shell: App Residente e DB-B (`/admin`).

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-MARKETPLACE | `abierto` (critico-consolidado l.67) | GA de listados M30 | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| G-ADS | `abierto` (l.68) | banner patrocinado, M29, patrocínio pago | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| G-LEGAL-MKT | `abierto` (regra D-O3 3; conflito C-2 com cluster l.27 `en progreso`) | copy de cupom, patrocínio rotulado, dados de menores, opt-in Habeas Data | [cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md) |
| G-LEGAL-OPS | `abierto` (l.43) | contrato-tipo de listing | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| G-LEGAL-MSA | `abierto` (l.28) | faturamento externo de fee/cota convenida do parceiro (D20, sem checkout no app nem retenção da cota) e revenue share (anexo ao MSA) | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) |
| G-TENANT | `abierto` (regra D-O3 3; conflito C-1 com critico l.25 `en progreso`) | toda tabela com `coproperty_id`; RLS fail-closed | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| Identidade do ID M30 | conflito (D-1) | planejamento de épica E6 | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) l.67 × l.283 |
| Pré-requisito M24 Capa B | identidade de M24 em aberto (D-7) | G-MARKETPLACE (critério "M24 Capa B") | [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) l.147 |
| Comissão e destino da receita | `pendente CEO + CFO + CCO` (D-R3) | Capa C e prestação de contas M32 | [análise de receitas](../../archive/2026-12/programa/analise-receitas-condominio.md) l.45 |

## 3. Atores e permissões e matriz de partes

Papéis reais (verificados): `admin_ph`, `residente`, `copropietario` em `apps/api/src/auth/roles.ts:6-19`. Não existe RBAC de M30 no código.

| Ator | Pode (planejado) | Não pode |
| --- | --- | --- |
| `admin_ph` (P-ADM) | Criar ficha interna, moderar, aprovar, rejeitar, suspender, ver histórico e relatório de adoção | Publicar sem decisão registrada; aprovar listing de outro `coproperty_id` |
| `presidente_consejo` / `consejero` | Aprovar listing acima do limite de monto ou com exclusividade, se D-6 confirmar | Moderar rotina |
| `residente` / `copropietario` | Ler catálogo aprovado do próprio `coproperty_id`; resgatar cupom; denunciar listing | Ver `pendiente`, `rechazado`, `vencido` ou `suspendido`; ver histórico de moderação |
| Parceiro (fora do sistema) | Propor ficha via M27 ou contrato direto (D-6) | Editar listing publicado sem nova moderação |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | cupom/oferta útil e verdadeira | catálogo aprovado do próprio conjunto, resgatar, denunciar | termos do cupom | só aprovado vigente | resgatar | paga o parceiro fora do app (D20) | denúncia/SAC |
| Parceiro | clientes do conjunto | propor ficha, renovar com nova aprovação | termos claros, vigência, sem público menor de idade | própria ficha | propor/renovar | fee/cota convenida faturado fora do app se houver, sem retenção da cota do residente (D20) | moderação via SAC |
| Admin_ph | catálogo moderado | aprovar/rejeitar/suspender com registro e motivo | decisão registrada; expiração automática | fila e histórico | moderação | — | — |
| Consejo | benefício ao conjunto comprovável | aprovar exclusividade/monto alto (D-6) | política de parceiros | relatório de adoção | exclusividade | — | apontar oferta inadequada |
| Administradora | padrão de parceiros da carteira | agregado | capacitar moderação | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | catálogo sem revenue share oculto | — | rótulo Patrocinado; sem ad server de terceiros | métricas de adoção | — | custo da operação | — |

## 4. Histórias e regras

US-1: Como `admin_ph`, quero aprovar ou rejeitar uma ficha pendente, para que só ofertas revisadas cheguem ao residente.
US-2: Como residente, quero ver as ofertas aprovadas do meu conjunto, para aproveitar cupons locais.
US-3: Como `admin_ph`, quero acompanhar vigência e vencimentos, para renovar ou retirar ofertas a tempo.

Regras (RN):
- RN-1: Ficha nasce `pendiente`; não aparece no catálogo do residente ([modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md)).
- RN-2: Toda decisão de moderação gera registro em `partner_moderation_decision` com autor, data e decisão. Rejeição exige `reason` não vazio.
- RN-3: Listing `aprobado` só vai ao catálogo dentro de `valid_from` e `valid_to`. Ao atingir `valid_to`, passa a `vencido` sem ação manual.
- RN-4: Renovação automática vem desligada por padrão; renovar exige nova aprovação.
- RN-5: Suspensão por queixas repetidas tira o listing do catálogo na hora e registra motivo. Vínculo com denúncia de M25 é opcional (Q-5 define o limiar).
- RN-6: Banner home só é exibido com adoção ≥ 60 % de unidades ativas, salvo waiver registrado (D-4). Enquanto não houver waiver, a flag fica `false`.
- RN-7: Residente lê apenas listings com o próprio `coproperty_id` (RLS).
- RN-8: Cupom e patrocínio aparecem com rótulo "Patrocinado" e com a frase de benefício ao conjunto somente após D-5 e revisão do asesor.
- RN-9: Listing com "verificado" só existe com documento anexado (`verified_doc`); sem documento, a etiqueta não aparece ([cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md) Rodada 3).
- RN-10: Menor de idade como parceiro ou público-alvo não é publicável (vitrine e campanhas; [modulo-vitrine-profissionais](../../product/modulo-vitrine-profissionais.md)).
- RN-11: Revogação de consentimento Habeas Data remove o listing do catálogo e guarda timestamp e versão do texto (depende de G-LEGAL-MKT, D-8).
- RN-12: Profissional de M27 pode vincular oferta em M30 somente após moderação ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodada 4).

## 5. Modelo de dados

Sem tabela no repo. Modelo planejado (nomes em inglês; sem migration):

`partner_listing`:
- `id`, `coproperty_id` (obrigatório, RLS), `country_code` (`CO`).
- `partner_name`, `category`, `description`, `logo_document_id` (M16, opcional), `terms_document_id` (M16).
- `status`: `pendiente | aprobado | rechazado | vencido | suspendido`.
- `offer_model`: `capa_b | capa_c` (Capa C só após D-2 e D-3).
- `valid_from`, `valid_to` (`timestamptz`, UTC), `auto_renew` (default `false`), `verified_doc_id` (nullable).
- `created_by`, `created_at`, `updated_at`.

`partner_moderation_decision` (append-only):
- `id`, `listing_id`, `coproperty_id`, `decided_by`, `decision`: `aprobado | rechazado | pidio_cambios | suspendido`, `reason` (obrigatório em `rechazado` e `suspendido`), `decided_at`.

`partner_coupon`:
- `id`, `listing_id`, `coproperty_id`, `country_code`, `code` (texto público, não segredo), `discount_type`, `discount_value_minor` (quando houver valor), `valid_from`, `valid_to`.
- Monetário: `amount_minor bigint`, moeda vinda do `country_pack` (COP em CO).

Índices planejados: `(coproperty_id, status, valid_to)` em `partner_listing`; `(listing_id, decided_at)` em `partner_moderation_decision`.

Regra jurídica como dado: limite de ofertas ativas (N, D-9), limiar de queixas (Q-5) e prazo de moderação (5 dias úteis, interno, [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md)) entram em `jurisdiction_rule` ou em parâmetro de conjunto, não como constante no código.

## 6. API

Planejada, não implementada (nenhuma rota `/v1/partners*` ou `/v1/marketplace*` em `apps/api/src/app.ts`):

| Método e rota | Papel | Função |
| --- | --- | --- |
| `POST /v1/partners/listings` | `admin_ph` | Cria ficha em `pendiente` |
| `GET /v1/partners/listings?status=` | `admin_ph` | Lista por estado (Activos, Pendientes, Vencidos, Rechazados) |
| `POST /v1/partners/listings/:id/decisions` | `admin_ph` | Aprova, rejeita ou pede mudanças (`reason` obrigatório em rejeição) |
| `POST /v1/partners/listings/:id/suspend` | `admin_ph` | Suspende com motivo |
| `GET /v1/partners/listings/:id/history.pdf` | `admin_ph` | Histórico de moderação em PDF |
| `GET /v1/residente/partners/listings` | `residente`, `copropietario` | Catálogo aprovado do próprio `coproperty_id` |

Respostas de erro: `422` (rejeição sem motivo; rótulo "Patrocinado" ausente em listing patrocinado), `403` (residente em rota de moderação), `404` (listing de outro `coproperty_id`).

## 7. Eventos

Planejados (nenhum emitido hoje):
- `partner.listing.submitted`, `partner.listing.approved`, `partner.listing.rejected`, `partner.listing.suspended`, `partner.listing.expired`.
- `partner.banner.flag_changed` (quando adoção cruza 60 % ou há waiver).

Consumidores planejados: M6 (aviso de nova oferta, toggle `off` por padrão), M25 (queixa vinculada), M29 (publicação com fee faturado fora do app, D20; G-ADS), registro do fee/cota convenida para faturamento externo (nunca cobrança/checkout no app nem retenção da cota via M8).

## 8. Requisitos não funcionais

Retenção de histórico de moderação e de cupons: `[PENDENTE-ASESOR]` (Q-3). Nenhum prazo é definido nesta spec.
Auditoria: `partner_moderation_decision` é append-only (G-COMPLIANCE-AUDIT, M34).
Fuso e locale: `valid_to` avaliado em `America/Bogota`; copy de produto em es-CO; documentação em pt-BR; timestamps em UTC.
Moeda: `amount_minor bigint`; COP vem do `country_pack`.
Desempenho: catálogo paginado por cursor; leitura do residente com índice `(coproperty_id, status, valid_to)`; expiração em job diário com relógio injetado.

Separação Colômbia vs reaproveitável:

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo) |
| --- | --- | --- |
| Moderação e consejo | exigência de consejo por monto e exclusividade em `jurisdiction_rule` (`[PENDENTE-ASESOR]`, Q-1) | `partner_moderation_decision` e fluxo de decisão |
| Dados pessoais | Ley 1581 de 2012 para contato de parceiro e de residente (`[PENDENTE-ASESOR]`, Q-2) | campos com `consent_version` e `consent_at` |
| Publicidade | rótulo "Patrocinado" e textos proibidos (G-LEGAL-MKT) | campo `disclosure_label` vindo de dado |
| Pagamento e cota | fee do parceiro faturado fora do app (D20), sem retenção da cota do residente | registro do fee devido; nenhum checkout de parceiro/residente pela oferta no app |
| Moeda e fuso | COP, `America/Bogota` | `currency_code`, `timezone` do pacote |
| Revenue share | fora desta spec (D-2, D-3) | — |

Integrações que tocam pagamento, fiscal, documento ou banco referenciam [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).

## 9. Estado real no repo

Verificado com grep em `apps/api/src`, `apps/web/src`, `packages/contracts/src` e `apps/api/db/migrations`:
- Tabelas: `apps/api/src/db/schema.ts` (`managementCompanies`), `:29` (`coproperties`), `:50` (`memberships`). Nenhuma tabela de parceiros, listing ou cupom.
- Migrations: `apps/api/db/migrations/0000_better_auth_core.sql`, `0001_tenant_rls.sql`. Sem parceiros.
- Rotas: nenhuma `/v1/partners*` ou `/v1/marketplace*` em `apps/api/src/app.ts`. A única rota de "vendor" é `apps/api/src/app.ts:174` (`GET /v1/public/vendor-bids/:token`), que é M43 e não M30.
- Handler `apps/api/src/modules/procurement/handlers.ts:3` é stub de M43.
- `apps/api/src/integrations/agents/constants.ts:7` menciona "marketplace", mas é alias de agentes (ADR-015), sem relação com M30.
- Contratos: `packages/contracts/src/` sem schema de parceiros.
- Web: nenhuma tela de parceiros, cupom ou listing em `apps/web/src`.
- RLS: `apps/api/db/migrations/0001_tenant_rls.sql:1-9` e `apps/api/src/tenant/rls.ts:11-45` existem e servem de base para `partner_listing`.
- Papéis: `apps/api/src/auth/roles.ts:6-19`.
- Fixture: nenhuma em `apps/api/src/modules/domain/dev-fixtures.ts`.

Conclusão: `spec-only`. Nada do M30 foi implementado.

## 10. Testes

Planejados (nenhum existe). Mapeados a US/RN com defeito plausível.

- T-1 (US-2, RN-7): residente de `coproperty_id` A não lê listing de B, nem por ID (404). Defeito: vazamento cross-tenant; bloqueante de G-TENANT.
- T-2 (RN-1): listing `pendiente` e `rechazado` ausentes do catálogo residente. Defeito: oferta não moderada publicada.
- T-3 (RN-3): listing some do catálogo em `valid_to` com relógio controlado em `America/Bogota`. Defeito: oferta vencida visível.
- T-4 (RN-6): banner home não renderiza com 39 %; renderiza com 40 %/60 % conforme D-4 e waiver. Defeito: banner antes da meta.
- T-5 (RN-2): rejeição sem `reason` → 422; decisão gera linha em `partner_moderation_decision`. Defeito: rejeição sem motivo.
- T-6 (RN-8): listing patrocinado sem rótulo "Patrocinado" é rejeitado na validação do contrato de API. Defeito: patrocínio sem rótulo.
- T-7 (RN-9): badge "verificado" só com `verified_doc_id`; sem documento retorna "no verificado". Defeito: certificação falsa.
- T-8 (RN-10): perfil de menor não é publicável. Defeito: menor exposto.
- T-9 (RN-11): revogação de consentimento remove listing e guarda versão do texto. Defeito: dado de titular publicado após revogação.
- T-10 (RN-4): `auto_renew` vem `false`; listing vencido não é renovado sem nova aprovação. Defeito: renovação silenciosa.
- T-11 (§3): `residente` e `copropietario` recebem 403 em todas as rotas de moderação. Defeito: residente altera status.
- T-12 (RN-5): suspensão sem `reason` → 422; suspensão tira do catálogo no mesmo ciclo. Defeito: suspensão sem rastro.

## 11. Debate e decisões

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../archive/2026-12/programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-1 | Confirmar identidade do ID M30: catálogo de parceiros ou dashboard integrado | CEO | `pendente CEO` |
| D-11 | Redes programáticas e ad server fora do sistema (cluster Rodada 4) | CEO+CCO | `pendente CEO` |
| D-2 | Comissão de marketplace e mídia: parte ao condomínio ou só GestiaPH | CEO+CFO+CCO | `pendente CEO` |
| D-3 | Critério fiscal para revenue share da Capa C (não existe no repo) | CFO | `pendente` |
| D-4 | Umbral de adoção: 40% para abrir piloto ou 60% para banner home | CEO+CMO | `pendente CEO` |
| D-5 | Copy de cupom e frase "Beneficio al conjunto" | asesor+Legal | `pendente asesor` |
| D-6 | Quem aprova parceiros: admin PH ou consejo por monto/exclusividade | CEO+asesor | `pendente asesor` |
| D-7 | Identidade de M24 como pré-requisito de G-MARKETPLACE | CEO | `pendente CEO` |
| D-8 | Change order do asesor para patrocínio, menores, opt-in e contrato de pantalla | CEO | `pendente CEO` |
| D-9 | Número máximo de ofertas ativas na Capa B (sugestão 10) | CEO+CMO | `pendente CEO` |

Debate é simulação, não decisão do CEO. Papéis sem fonte específica em M30 estão marcados `[INFERÊNCIA]`. Fontes: [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [cluster](../../archive/2026-12/programa/gates/cluster-comercial-marketplace-ads-media.md), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [catálogo de parceiros](../../product/modulo-catalogo-parceiros-app.md).

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-4, D-6, D-7, D-8, D-10 (decisão, não debate). | Decisão. |
| CTO | RLS por `coproperty_id` em `partner_listing` antes de qualquer leitura do residente; testes cross-tenant (T-1) [INFERÊNCIA]. | Impacto alto (G-TENANT). |
| SD | Estados `pendiente`, `aprobado`, `rechazado` visíveis ao admin; rótulo "Patrocinado" no card [INFERÊNCIA]. | Impacto médio (UX de moderação). |
| SA | M30 é entidade de L2 (conjunto); L1 vê só agregado, fora desta spec [INFERÊNCIA]. | Impacto médio (tenant). |
| DP | Dados de contato de parceiro e de resgate de cupom mínimos; consentimento Habeas Data com versão do texto (cluster, CCO-5). | Impacto alto (Q-2). |
| CPO | Banner home só após D-4; badge "verificado" só com documento (cluster, Rodada 3, dono CPO). | Impacto médio. |
| CFO | Revenue share sem criterio fiscal fica fora de escopo até D-3; [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md) não traz regra específica de revenue share (cluster). | Impacto alto. |
| COO | Moderação em conjunto sem pessoal fica sem SLA real; "moderación voluntaria colapsa" ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) riscos) [INFERÊNCIA]. | Impacto médio. |
| CMO | Meta de adoção ≥ 60 % para banner home; banner que compete com PQRS gera churn (catálogo de parceiros; debate-cco l.131). | Impacto alto (RN-6). |
| CHRO | Sem impacto: M30 não cria papel interno nem personal; moderação usa `admin_ph` existente. | Motivo: sem papel novo. |
| CCO | Proponente do modelo: Capa B moderado sem revenue share; Capa C com revenue share; G-MARKETPLACE depende de M24 Capa B e moderador nomeado ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) rodadas 4 e 5). | Impacto alto (dono de G-MARKETPLACE). |
| CCS | Sem fonte específica; educação do residente sobre "Patrocinado" e cupom [INFERÊNCIA]. | Impacto baixo. |
| CSO | Sem fonte específica; segurança por RLS e log append-only (G-COMPLIANCE-AUDIT, M34) [INFERÊNCIA]. | Impacto médio. |
| Legal | Copy de cupom, patrocínio e dados de menores dependem de change order do asesor (cluster, Rodada 2); M29–M30 exige G-ADS e G-MARKETPLACE ([debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) l.214). | Impacto alto (Q-1 a Q-3). |
| Crítico | C-1 "riesgo reputacional bajo" (debate-cco l.169) deve ser alto; C-2 ID M30 conflita (catálogo l.283); C-3 limiares 40 % e 60 % sem base de cálculo; C-4 badge "verificado" sem processo humano; C-5 revenue share sem criterio CFO; C-6 suspensão sem limiar ([debate-critic](../../archive/2026-12/programa/debates/debate-critic.md)). | Impacto alto. |

Decisões (D-n; nenhuma escolhida silenciosamente):
- D-1: Identidade do ID M30. Fontes conflitam: M30 = Catálogo de parceiros ([catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) l.67; decisão CEO 2026-12-08 em [ceo-orquestracao](../../archive/2026-12/programa/ceo-orquestracao.md) l.211) × M30 = Dashboard integrado Admin (catálogo l.283, seção marcada obsoleta). Estado: `pendente CEO` (retirar l.283 ou renumerar o dashboard).
- D-2: Comissão de marketplace e de mídia: parte do condomínio ou só GestiaPH; como aparece na prestação de contas M32 (D-R3). Dono: CEO + CFO + CCO. Estado: `pendente CEO`.
- D-3: Criterio fiscal para revenue share Capa C (catálogo de parceiros l.44 exige; não existe no repo). Dono: CFO. Estado: `pendente CFO`.
- D-4: Umbral de adoção: 40 % para abrir piloto ([debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) l.147, l.193) × 60 % para banner home (debate-cco l.135; catálogo de parceiros l.40). Base de cálculo: unidades ativas. Estado: `pendente CEO` + CMO.
- D-5: Copy de cupom e frase "Beneficio al conjunto" (transparência de patrocínio). Estado: `pendente asesor` + Legal (G-LEGAL-MKT).
- D-6: Quem aprova: `admin_ph` (padrão, debate-cco R4) ou consejo por monto ou exclusividade (proposta de produto, opcional). Estado: `pendente CEO` + asesor (Ley 675).
- D-7: Identidade de M24 como pré-requisito de G-MARKETPLACE (comunicaciones ou Proveedores; cluster C-6). Estado: `pendente CEO`.
- D-8: Change order do asesor CO para patrocínio pago, menores, opt-in Habeas Data e contrato de pantalla (cluster, Rodada 2). Estado: `pendente CEO`.
- D-9: Número máximo de ofertas ativas em Capa B (sugestão 10, [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) e catálogo de parceiros l.28). Estado: `pendente CEO` + CMO.
- D-10: Estado canônico de G-TENANT (`en progreso` × `abierto`) e de G-LEGAL-MKT (`en progreso` × `abierto`) (cluster C-1 e C-2). Estado: `abierto` por D-O3 regra 3 (sem dossiê datado vale o mais restritivo).
- D-11: redes programáticas e ad server fora do sistema, vedadas pelo cluster Rodada 4. Dono: CEO + CCO. Estado: `pendente CEO`.

Objeções (C-n, do Crítico):
- C-1: "riesgo reputacional bajo" em [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) l.169 é erro de redação; exposição cross-tenant é alta. Resposta: corrigir após autorização do CEO (debate aceito); T-1 é bloqueante.
- C-2: ID M30 em duas fontes. Resposta: D-1.
- C-3: 40 % e 60 % sem base de cálculo. Resposta: D-4 e T-4.
- C-4: badge "verificado" sem processo humano. Resposta: RN-9 e T-7.
- C-5: revenue share sem criterio CFO. Resposta: fora de escopo até D-3.
- C-6: suspensão sem limiar nem SLA escrito. Resposta: Q-5 e RN-5.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Consejo: exigência de acta e de aprovação por monto ou exclusividade, e reparto de receita de cupom, conforme reglamento de PH e Ley 675 de 2001. | Asesor legal CO | antes do primeiro piloto |
| Q-2 | Ley 1581 de 2012: contato de parceiro, dados de resgate de cupom e opt-in Habeas Data in-app. | Asesor legal CO + Legal | antes de G-MARKETPLACE |
| Q-3 | Retenção do histórico de moderação, cupons e listings expirados. | Asesor legal CO | antes de GA |
| Q-4 | Restrições sectoriais de categorias de parceiro e lista de categorias proibidas (G-ADS). | Asesor legal CO | antes de G-ADS |
| Q-5 | Limiar de queixas para suspensão e SLA de moderação (5 dias úteis, interno). | CCO | antes do piloto |
| Q-6 | Tenant e RLS de `partner_listing` antes de G-TENANT `cumplido`: quais testes exigidos no CI. | CTO | antes de E6 |

## 13. Riscos

- R-1: Identidade do ID M30 diverge entre catálogo e decisão CEO; épica planejada no ID errado. Mitigação: D-1 antes de planejar E6.
- R-2: G-MARKETPLACE e G-ADS `abierto` bloqueiam GA; sem eles, só catálogo sem patrocínio pode avançar, decisão CCO. Mitigação: D-8 e D-7.
- R-3: Revenue share sem criterio fiscal. Mitigação: D-3; Capa C fora de escopo.
- R-4: Copy de cupom e "beneficio al conjunto" sem aprovação de G-LEGAL-MKT. Mitigação: D-5 e Q-2.
- R-5: Dependência de M27, M29 e M24 não implementados. Mitigação: ordem de publicação em D-7 e M30-5.

## 14. Fora de escopo

- Redes programáticas e ad server (D-11; dono CEO + CCO; `pendente CEO`).
- Revenue share Capa C (D-2 e D-3; dono CEO + CFO; `pendente CEO` e `pendente CFO`).
- Banner home antes de adoção de 60 % (D-4; dono CEO + CMO; `pendente CEO`), salvo waiver registrado.

## 15. Backlog

Ordem de dependência. Sem épica definida até D-1.

- M30-1: decisão de identidade do ID M30 e retirada da linha obsoleta em catálogo (D-1). Dono: CEO. Bloqueante de planejamento.
- M30-2: modelo `partner_listing`, `partner_moderation_decision`, `partner_coupon` com RLS e `country_code`. Gate: G-TENANT, G-MARKETPLACE. Dependência: D-10.
- M30-3: fluxo de moderação admin PH com histórico, expiração e suspensão. Gate: G-MARKETPLACE. Dependência: Q-5.
- M30-4: catálogo residente com filtro por `coproperty_id`. Gate: G-MARKETPLACE, G-TENANT.
- M30-5: integração M29 (publicação com fee faturado fora do app, D20, sem checkout nem retenção da cota). Gate: G-ADS. Dependência: D-8, D-3.
- M30-6: flag de banner home por adoção (D-4). Depende de métrica de adoção (CMO).

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo e gates G-MARKETPLACE/G-ADS/G-LEGAL-MKT aplicáveis; revenue share Capa C continua fora até D-2/D-3.

- **US/RN/T sob medida:** US-1+RN-1/RN-2/T-2/T-5 (ficha nasce `pendiente` fora do catálogo; aprovar/rejeitar/pedir mudanças gera `partner_moderation_decision` com autor/data e rejeição sem `reason` → 422; histórico exportável); US-2+RN-3/T-3 (residente vê só `aprobado` dentro de `valid_from`–`valid_to`; ao atingir `valid_to` em `America/Bogota` vira `vencido` e some sem ação manual); US-3+RN-4/T-10 (abas Activos/Pendientes/Vencidos/Rechazados; `auto_renew` nasce `false` e renovar exige nova aprovação). RN-5/T-12: suspensão por queixas tira do catálogo no mesmo ciclo, com motivo (sem motivo → 422) e vínculo M25 opcional. RN-6/T-4: banner home só com adoção ≥ limiar decidido ou waiver registrado; sem waiver, flag `false`. RN-8/T-6: cupom/patrocínio com rótulo «Patrocinado» validado no contrato, frase de benefício só após D-5/asesor. RN-9/T-7: badge «verificado» só com `verified_doc`. RN-10/T-8: menor como parceiro ou público-alvo não publicável. RN-11/T-9: revogação Habeas Data remove do catálogo e guarda timestamp/versão do texto. RN-12: profissional M27 só vincula oferta após moderação. Máximo de ofertas ativas da Capa B conforme N decidido (D-9), sem revenue share oculto.
- **Cross-tenant / RLS regra C:** `partner_listing`, `partner_moderation_decision` (append-only) e `partner_coupon` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-1 estendido/RN-7: residente de A não lê listing de B por catálogo nem ID (404); `admin_ph` de A não modera, aprova nem vê histórico de B; cupom resgatado em A não vale em B.
- **Cross-role (§3):** `admin_ph` cria ficha interna e modera com decisão registrada (publicar sem decisão → recusado); `presidente_consejo`/`consejero` só aprovam acima do limite/exclusividade se D-6 confirmar, sem moderar rotina; residente/copropietario lê aprovado vigente, resgata cupom e denuncia (403 em toda rota de moderação, T-11; `pendiente`/`rechazado`/`vencido`/`suspendido` e histórico invisíveis); parceiro propõe ficha via M27/contrato e não edita listing publicado sem nova moderação.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com parceiros es-CO (panadería, gimnasio, lavandería) em `pendiente`, `aprobado` vigente com cupom rotulado, `vencido`, `rechazado` com motivo e `suspendido` por queixas, um com badge verificado documentado e um sem documento; usuários es-CO de `admin_ph`, consejo e residente nas duas, com o mesmo parceiro presente nas duas como listings separados.
- **Matriz de partes testada (§3):** residente resgata oferta verdadeira, paga o parceiro fora do app (D20) e denuncia via SAC (D21: contato de saída sobre a oferta gera registro SAC); parceiro propõe/renova com nova aprovação e contesta moderação via SAC; `admin_ph` decide moderação com registro/motivo e expiração automática; consejo decide exclusividade/monto alto e vê adoção; administradora vê agregado da carteira; plataforma impõe rótulo «Patrocinado» sem ad server de terceiros nem revenue share oculto.
- **D20 (resíduo corrigido):** nenhum checkout/cobrança do parceiro ou do residente pela oferta no app e nenhuma retenção do fee/cota convenida da cota do residente — teste negativo de rota/contrato e de tela: publicar/renovar gera só o registro do fee devido para faturamento externo; resgatar cupom não cria cargo em M8 nem altera a cota.
