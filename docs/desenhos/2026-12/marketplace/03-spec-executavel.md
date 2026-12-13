# GestiaPH — Marketplace de fornecedores: spec executável (frente 3)

> **AUDITORIA-C (2026-12-12) + decisão D22/D23 (2026-12-13):** D20/D23 supersedem E-MKT-7 como desenhado originalmente (retenção Wompi/comissão/dispersão a terceiro) e toda menção a pagar retido/pagamento protegido na classe B: pagamento fora do app, só dados de pagamento + comprovante + confirmação do recebedor; classe B **sem % transacional**, monetização por lead fee/assinatura fora do app. Comissão de insumo classe condomínio **decidida (D22)**: só fatura declarada plataforma→fornecedor, declarada ao consejo, nunca retenção/split sobre pagamento/CxP, 0% sobre contrato recorrente, faixa 2–5% a testar (D-MKT-1 aberta). O corpo abaixo já reflete esse estado; estimativa de ~24 sem e E-MKT-7 (3 sem) ficam **superestimadas até reestimar** o delta D20/D22/D23.


**Data:** 2026-12-12 · **Coordenação:** Lume (centro) · **Assinam:** Banco de Dados C (modelo/RLS/engagement/seed) + Design Patterns C (contextos/telas/contratos) + Arquiteto de Soluções C (enquadramento/fronteiras/épicos)
**Fontes:** relatório-mestre de módulos (M43 70%, M24 20%, M27 25%), `../blueprint/06-backlog-ondas.md` (B2.11, B3.1), `05-dashboards-marketplace.md` §2/§5 (7 contextos, 2 classes), specs padrão `../manutencao/02` e `../checkpoints/02`, clone `GestiaPH` em `106d24a6`, journal até `0105`.
**Regras inegociáveis:** RLS regra C — policy nova `TO gestiaph_app` + `FORCE` + FK composta com tenant onde há tenant; nunca o helper `copropertyIsolation` (ainda emite `TO public`, `schema.ts:36-43`); D6 — WhatsApp via Baileys (não oficial, número da administradora/condomínio, opt-in, ritmo conservador, fallback email/push, abstração de canal no M74); fila de migrations um turno por vez, **sem slot prometido** (0106 #514 → #659 → #634 na frente); seed demo es-CO idempotente; documento pt-BR, código/identificadores em inglês, produto es-CO; **backlog não é editado aqui** — o coordenador integra os épicos do §7.

## 0. Números crus e tese

```
Catálogo            77 módulos (M1–M78 sem M41) · marketplace já tem dono triplo:
                    M24 Proveedores 20% · M27 Vitrine 25% · M43 Portal proveedor 70%
                    (+ M30 parceiros 0%, M28 administradoras 0% — fora deste corte)
Código hoje         M43 real: 8 tabelas (0092), 6 rotas, selo criptográfico, ~5.400 l.
                    procurement c/ testes · M24: domínio puro órfão 579 l., 0 rota/tabela
                    M27: contratos Zod + cliente web intranet, backend ZERO
                    Papéis: 18 em roles.ts — nenhum de fornecedor/profissional
Desenho alvo        16 tabelas novas + 1 estendida (vendor_accounts) · ~34 rotas · 16 contratos Zod
                    · 7 contextos (SEM 8º shell, §1.3) · 9 épicos (~24 sem-equipe;
                    corte vendável catálogo+engagement = 8 sem)
```

**Tese:** o marketplace não nasce do zero nem precisa de módulo novo — nasce de **ligar três peças que já existem separadas**: o fornecedor verificado que licita no M43, o cadastro/contrato que o M24 só desenhou em domínio puro, e a vitrine que o M27 só contratou no cliente. A peça que falta entre elas é uma só: **identidade global do fornecedor + engagement por copropiedad** como fronteira de isolamento. Quem vende é a administradora (catálogo verificado multi-conjunto, compra coletiva, contrato marco) e depois o residente (vitrine sem pagamento pelo app — D20). Comissão zero sobre contrato recorrente da copropiedad e comissão de insumo só por fatura declarada plataforma→fornecedor, nunca retenção/split sobre CxP (classe A, D22); classe B sem % transacional, lead fee/assinatura fora do app (D23).

**Fronteiras (o que isto não é):** não é licitação (M43 dono do sobre cerrado; aqui consome adjudicação), não é manutenção (M11 dono de OT/plano; aqui o fornecedor recebe e executa), não é contabilidade/CxP (M13/M35 donos do dinheiro da copropiedad; aqui origina contrato/fatura), não é folha nem execução de vigilância/aseo (D10/B16: orquestrar + verificar; licença SuperVigilancia e folha são do prestador), não é imobiliária (B22 descartada; vitrine cobre demanda), não é canal (M74 envia; aqui emite evento M73), não é ads (M29; destaque só rotulado "Patrocinado", nunca ranking pago disfarçado).

---

## 1. Enquadramento no catálogo (sem duplicar M43)

### 1.1 Decisão: estender M24+M27, consumir M43 — nenhum módulo novo

| Peça | Módulo dono | Estado | Papel no marketplace |
|---|---|---|---|
| Licitação sobre cerrado, abertura em dupla, selo | **M43** Portal proveedor (70%, W2) | real (0092) | **consumido**: adjudicação origina engagement+contrato; identidade `vendor_accounts` é a raiz reusada |
| Cadastro/gestão de fornecedor por copropiedad, contrato, avaliação institucional | **M24** Proveedores (20%) | domínio puro órfão | **dono classe A**: engagement, contrato, desempenho por conjunto |
| Vitrine, reseña, contato residente↔prestador | **M27** Vitrine (25%) | contrato+cliente, sem backend | **dono classe B**: perfil público, job, reputação |
| Catálogo de parceiros / administradoras licenciadas | M30 (0%) / M28 (0%) | spec-only | expansão W3 sobre o mesmo perfil verificado; fora do corte |
| Notificação / eventos / audit | M74 (gargalo) · M73 · M34 | parcial | aviso, trilha, prova de verificação/disputa |
| Pagamento classe B | fora do app (D20/D23) | — | só dados de pagamento do recebedor + comprovante + confirmação; sem retenção/dispersão/comissão transacional |

**Justificativa:** (1) M43 já resolveu a parte mais difícil e sensível (selo, abertura em dupla, identidade global sem membership — RN-8 no código); duplicar cadastro de fornecedor no marketplace criaria duas identidades para a mesma empresa e quebraria a trilha licitação→contrato. (2) M24 e M27 já são os donos catalogados das duas classes; o que falta é backend e a ponte (engagement), sem módulo novo para o marketplace (o M79 é ocupação/vínculos, decidido em D25, 2026-12-13 — não confundir). (3) Backlog já tem as casas: **B2.11** (profissional classe condomínio, W2) e **B3.1** (marketplace classe residente, W3) — os épicos do §7 fatiam esses dois, sem épico duplicado.

### 1.2 Estado atual no código (evidência, clone `106d24a6`)

| Camada | Evidência | Estado |
|---|---|---|
| Identidade fornecedor | `vendor_accounts` (`schema.ts:1300`): global, **sem `coproperty_id`**, `auth_user_id` único, policy self `TO public` — comentário RN-8: "a vendor is not a member of any coproperty; its permission is per bid" | **fundação certa, escopo mínimo**: só nome legal, tax_id, país, email verificado; sem membros, perfil, categorias, verificação |
| Licitação M43 | `vendor_invitations/bids`, `bid_openings/approvals/index`, `vendor_bid_integrity_alerts`, `vendor_bid_seal_keys` (0092); policy restritiva "hidden until opened"; 6 rotas (`app.ts:683-690`): lookup/submit públicos por `X-Vendor-Token`, convite admin, abertura em dupla, lista consejo; web `features/proveedor/` | real e maduro; fornecedor entra **por token de convite**, não logado; sem conta operável, sem pós-adjudicação |
| M24 domínio | `modules/proveedores/domain/vendors.ts` (579 l. + 748 de teste): thresholds, tax-id, dinheiro bigint — **zero import fora do teste**, sem tabela/rota/contrato Zod | domínio órfão clássico (padrão da auditoria) |
| M27 vitrine | `packages/contracts/src/vitrine.ts` (6 schemas: profissional, reseña, contact-request) + `features/intranet/marketplace-api.ts` + páginas `IntranetProveedoresPage/FichaPage`; comentário no contrato: "M69 intranet is a consumer only" | cliente chama rotas que **não existem** na API; backend 0 |
| Papéis/contexto | 18 papéis em `auth/roles.ts`; nenhum `proveedor/profesional/marketplace_provider`; `memberships` exige copropiedad (FK + policy de vínculo ativo 0085) | fornecedor logado não tem papel nem shell; engagement não existe |
| Seed | `seed/modules/`: tenants/users/memberships/residents/spatial/workforce/intranet — **sem fornecedores** | demo não mostra marketplace |
| RLS helper | `copropertyIsolation` emite `TO public`; GUCs `app.coproperty_id`, `app.management_company_id`, `app.user_id` (`schema.ts:27-34`) | regra C exige helper novo (B0.3) antes da fatia 1 |

**Completude honesta do marketplace de fornecedores: ≈25%** (licitação pronta, identidade embrionária, catálogo/vitrine/engagement/comprovante/billing zerados). Gate anti-órfão: nenhuma fatia mergeia só com domínio — tabela+rota+tela+seed+teste cross-tenant no mesmo PR.

### 1.3 Contexto fornecedor: NÃO é o 8º shell — reconciliação com os 7

Os 7 contextos do blueprint 05 já incluem **6 Profissional-condomínio** (`/profesional/*`) e **7 Profissional-residente** (`/prestador/*`). O fornecedor-empresa (vigilância, ascensores, aseo — pessoa jurídica com N funcionários) não é um contexto novo: é o **perfil-empresa dentro do contexto 6**, e a mesma empresa vendendo a residentes é o perfil vitrine dentro do contexto 7. Criar um 8º shell `/proveedor/*` separado duplicaria navegação, BFF e matriz de permissão para a mesma identidade.

```
vendor_account (1 identidade global verificada — empresa ou pessoa)
├── vendor_member × N users        (owner/admin/operator/technician da empresa)
├── engagement × N copropiedades   → contexto 6 (classe A: contrato, OT, licitação M43)
├── vitrine profile + jobs         → contexto 7 (classe B: residente, pagamento fora do app, reseña)
└── (o dono pode ser residente)    → contexto 5, vínculo separado, dado não atravessa
```

Regras: um shell, seletor de contexto ativo explícito ("Actúas como: Ascensores Andina — Conjunto X" × "Tu vitrine" × "Residente Apto 501"), troca auditada e cache resetado (regra transversal 05 §2); a rota pública atual `/proveedor/invitacion` (token M43) permanece como entrada sem login e passa a oferecer "crear cuenta" que vincula o convite à identidade. Telas do fornecedor contam dentro dos contextos 6/7 — o total de contextos continua **7**.

---

## 2. Modelo de dados e fronteira de isolamento

### 2.1 Princípio: fornecedor não é tenant nem membership

Três planos, três regimes de RLS — confundir os planos é o defeito que este desenho existe para evitar:

| Plano | Tabelas | Tenant? | Quem lê |
|---|---|---|---|
| **Global** (identidade/catálogo) | `vendor_accounts` (existe), `vendor_member`, `supplier_category`, `supplier_profile`, `supplier_offering`, `supplier_verification` | **não** — sem `coproperty_id` | o próprio fornecedor (self), plataforma (verificação), leitura pública **só dos campos de vitrine opt-in** |
| **Engagement** (classe A) | `supplier_engagement`, `supplier_contract`, `supplier_evaluation`, `supplier_framework_agreement` (plano administradora) | sim, `coproperty_id` (ou `management_company_id` no marco) | staff/consejo do conjunto **e** o fornecedor daquele engagement — ninguém mais |
| **Transação** (classe B) | `service_job`, `service_job_event`, `service_review`, `service_dispute`, `marketplace_billing_entry` | ancorado (`coproperty_id`+`unit_id` p/ portería) mas **não** legível pelo tenant | só os participantes (residente × fornecedor) + plataforma em disputa |

**Por que não membership:** membership concede papel dentro do tenant (admin, staff, residente) e arrasta o GUC de copropiedad para tudo que a pessoa toca; fornecedor com membership em 30 conjuntos viraria 30 papéis e vazaria por qualquer rota que confie no papel. Engagement é mais estreito: concede acesso **a linhas nomeadas** (o próprio engagement, seu contrato, suas OT, suas faturas) num conjunto, com `valid_from/valid_to` obrigatórios e revogação imediata — autorização nova por engagement, verificação reaproveitada (05 §5.3 regra 4).

**Mecanismo de sessão (GUCs):** além dos existentes, novo GUC transacional `app.vendor_account_id`. Fluxo: usuário loga → API resolve `vendor_member` → fornecedor escolhe engagement ativo → transação fixa `app.coproperty_id` (do engagement) **e** `app.vendor_account_id`; staff do conjunto fixa só `app.coproperty_id` (vendor GUC nulo). Policies de engagement combinam os dois:

```sql
-- padrão das tabelas de engagement (regra C)
CREATE POLICY supplier_engagement_tenant ON supplier_engagement
  TO gestiaph_app
  USING (coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid)
  WITH CHECK (coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid);
CREATE POLICY supplier_engagement_vendor_scope ON supplier_engagement
  AS RESTRICTIVE TO gestiaph_app
  USING (nullif(current_setting('app.vendor_account_id',true),'') IS NULL
         OR vendor_account_id = nullif(current_setting('app.vendor_account_id',true),'')::uuid);
```

Ou seja: tenant isola o conjunto; a policy **restritiva** estreita o fornecedor às próprias linhas dentro dele. Tabelas filhas sem `vendor_account_id` próprio (ex.: OT M11 atribuída ao fornecedor) ganham a restritiva via `EXISTS` no engagement/contrato — padrão declarado por tabela no PR, nunca policy ampla. Classe B usa restritiva de participante (`resident_user_id = app.user_id OR vendor_account_id = app.vendor_account_id`), e o admin do conjunto **não** lê preço/chat do job: vê só o ingresso na portería (M3), como manda 05 §5.3.

### 2.2 Tabelas

Convenção da casa: `id uuid PK`, `created_at/updated_at timestamptz`, ator onde relevante; dinheiro `amount_minor bigint + currency char(3)` (padrão M43, nunca numeric); FK composta `(coproperty_id, x_id) → x(coproperty_id, id)` nas tabelas de tenant. Migration só no turno confirmado da fila viva, em 3 fatias (§7), sem slot prometido.

**Plano global (sem tenant — exceções declaradas, policy self/plataforma `TO gestiaph_app`):**

| Tabela | Colunas-chave | Índices / constraints |
|---|---|---|
| `vendor_accounts` (**estender**) | + `kind(persona_natural\|empresa)`, `display_name`, `status(pendiente\|verificado\|suspendido\|bloqueado)`, `verified_until`, `home_city_code`, `suspended_reason?` | mantém `unique(auth_user_id)` do dono; status só muda por verificação (§2.3) |
| `vendor_member` | `vendor_account_id, user_id, member_role(owner\|admin\|operator\|technician), status, invited_by/at, accepted_at` | `unique(vendor_account_id, user_id)`; ≥1 owner ativo (trigger); técnico é quem executa OT/ronda em campo |
| `supplier_category` (catálogo plataforma) | `slug, name_es, class_scope(condominio\|residente\|ambas), risk_level(bajo\|medio\|alto), requires_license bool, license_kind?, commission_bps_default?, active, sort` | `unique(slug)`; leitura autenticada; escrita só plataforma |
| `supplier_profile` (vitrine opt-in) | `vendor_account_id, headline_es, description_es, logo_document_id?, service_area_codes text[] (ciudad/zona), languages, public_visible bool, accepts_resident_jobs bool, accepts_condo_engagements bool` | `unique(vendor_account_id)`; público só se `public_visible AND vendor status=verificado` (view estreita, §2.3) |
| `supplier_offering` | `vendor_account_id, category_slug, title_es, description_es, pricing_model(fijo\|desde\|por_hora\|cotizacion), base_amount_minor?, currency, warranty_days?, active` | `idx(vendor_account_id, active)`; `idx(category_slug, active)` p/ busca |
| `supplier_verification` | `vendor_account_id, doc_kind(rut\|camara_comercio\|tarjeta_profesional\|licencia_supervigilancia\|poliza_cumplimiento\|poliza_rc\|pila\|antecedentes\|certificacion_tecnica\|identidad), document_ref (hash+storage key, sem blob), issued_on, expires_on?, status(pendiente\|aprobado\|rechazado\|vencido), reviewed_by/at, review_note?` | `idx(vendor_account_id, doc_kind, status)`; documento vencido ⇒ suspensão de novos engagements/jobs (job diário + alerta M44/M74 30/15/5) |
| `supplier_rating_aggregate` (materializado) | `vendor_account_id, class_scope, jobs_completed, rating_avg, rating_count, recommending_count, updated_at` | PK `(vendor_account_id, class_scope)`; só job concluído/confirmado alimenta (RN-9); nota exibida só com ≥3 reseñas |

**Plano engagement (tenant, regra C + restritiva vendor):**

| Tabela | Colunas-chave | Índices / constraints |
|---|---|---|
| `supplier_engagement` | `coproperty_id, vendor_account_id, source(licitacion_m43\|directa\|marco_administradora\|migracion), source_bid_id?→M43, category_slugs text[], status(propuesto\|activo\|suspendido\|terminado), valid_from, valid_to, conflict_declaration_at, created_by` | `unique(coproperty_id, vendor_account_id, valid_from)`; `idx(coproperty_id, status)`; `idx(vendor_account_id, status)`; check `valid_to > valid_from`; contador≠revisor e demais conflitos: constraint de exclusão por categoria na mesma copropiedad (§5) |
| `supplier_contract` (M24/M16) | `coproperty_id, engagement_id, document_id→M16, scope_es, billing(mensual\|por_visita\|por_evento\|por_obra), amount_minor, currency, starts_on, ends_on, sla_hours?, penalty_text?, auto_renew, status` | `idx(coproperty_id, ends_on, status)`; alertas renovação 90/60/30 (M44/M74); contrato vencido bloqueia nova OT faturável |
| `supplier_evaluation` (classe A) | `coproperty_id, engagement_id, contract_id?, period_month, scores jsonb (cumplimiento/calidad/precio/comunicacion 1–5), comment_es, evaluated_by, vendor_response_es?, vendor_responded_at?` | `unique(coproperty_id, engagement_id, period_month)`; visível a outra copropiedad só agregada + opt-in B2B do fornecedor |
| `supplier_coproperty_visibility` | `coproperty_id, vendor_account_id, state(visible\|oculto\|bloqueado), decided_by, reason?` | PK composta; conjunto pode ocultar/bloquear fornecedor da sua vitrine sem afetar outros conjuntos |
| `supplier_framework_agreement` (plano administradora) | `management_company_id, vendor_account_id, category_slugs, terms_es, price_table jsonb, valid_from/to, status` + opt-in por conjunto vira `supplier_engagement(source=marco_administradora)` | RLS por `app.management_company_id`; conjunto só entra com aceite do admin/consejo (compra coletiva B9 sem imposição) |

**Plano transação classe B (participante, restritiva dura):**

| Tabela | Colunas-chave | Índices / constraints |
|---|---|---|
| `service_job` | `coproperty_id, unit_id, resident_user_id, vendor_account_id, offering_id?, category_slug, title_es, description_es, photo_document_ids uuid[], status(solicitado\|cotizado\|aceptado\|agendado\|en_curso\|completado\|confirmado\|en_disputa\|cancelado), quoted_amount_minor?, payment_data_ref?, payment_proof_document_id?, payment_confirmed_by_vendor_at?, scheduled_at?, access_code_ref?→M3, completed_at?, confirmed_by_resident_at?, idempotency_key` | `unique(idempotency_key)`; `idx(vendor_account_id, status)`; `idx(resident_user_id, status)`; preço total congelado no aceite (Ley 1480: total antes de aceitar); **sem `commission_bps`** — classe B sem % transacional (D23), pagamento fora do app com comprovante e confirmação do recebedor (D20) |
| `service_job_event` (append-only) | `job_id, kind(cotizacion\|aceptacion\|mensaje\|foto\|cancelacion\|no_show\|confirmacion\|disputa\|resolucion), actor_type(residente\|proveedor\|plataforma), body_es?, document_id?, amount_minor?` | sem UPDATE/DELETE; chat da plataforma é a trilha da disputa; contato pessoal só pós-aceite |
| `service_review` | `job_id, author_type(residente\|proveedor), rating 1–5, body_es, response_es?, moderated_status` | `unique(job_id, author_type)`; só após `completado/confirmado`; direito de resposta |
| `service_dispute` | `job_id, opened_by, reason_code, status(abierta\|en_mediacion\|resuelta), resolution(rehacer\|acuerdo_partes\|sin_acuerdo), resolved_by/at, amount_minor?` | sem valor retido pela plataforma (D20/D23): plataforma media com evidência/comprovante, não movimenta dinheiro nem é parte; eventual reembolso é entre as partes, fora do app |
| `marketplace_billing_entry` (plataforma, append-only) | `vendor_account_id, job_id?, engagement_id?, kind(lead_fee\|assinatura\|comissao_insumo_faturada), amount_minor, currency, invoice_ref, status(emitida\|paga\|anulada), idempotency_key` | `unique(idempotency_key)`; billing declarado plataforma→fornecedor (lead/assinatura classe B fora do app, D23; comissão de insumo por fatura declarada, D22) — **sem retenção/dispersão/split** sobre pagamento do residente ou CxP classe A |

### 2.3 RLS e exceções declaradas

- **Regra C sem exceção de forma:** toda policy nova `TO gestiaph_app`, `ENABLE`+`FORCE`, grant mínimo por tabela/coluna; teste de catálogo `pg_policies` reprova `TO public` novo. As policies legadas do M43 (`vendor_accounts_self TO public`, lookup por token) entram na varredura #634 com cuidado nomeado (a de `bid_opening_index` quebra se reescrita mecanicamente — auditoria M31–M45 §2.1).
- **Plano global:** `vendor_accounts/vendor_member/supplier_*` com policy self (`auth_user_id = app.user_id` ou membro ativo) + policy plataforma de verificação (papel `platform_*` via grant, escrita só de `status/reviewed_*` por coluna). **Leitura pública de vitrine** nunca é policy ampla na tabela: view estreita `supplier_vitrine_public` (`security_invoker=off` justificado no PR, exceção tipo lookup de token) expondo só campos opt-in de fornecedor verificado e visível naquele conjunto — sem tax_id, sem documento, sem contato direto pré-aceite.
- **Documento de verificação** não mora em M16 (que é tenant): storage próprio com hash, acesso só dono + revisor plataforma, download auditado (M34). Nunca dado de verificação no WhatsApp.
- **L1 administradora:** agregado multi-conjunto por views KPI estreitas + drill-down com troca de contexto auditada; marco é dado da administradora (GUC próprio), engagement continua dado do conjunto.
- **Jobs** (vencimento de verificação, lembrete de confirmação de comprovante, rating) rodam um tenant/participante por transação com GUC fixado; nenhum job lê cruzado "para facilitar".

---

## 3. Contratos Zod e rotas API

### 3.1 Contratos (`packages/contracts/src/marketplace.ts`, parse runtime; `vitrine.ts`/`procurement.ts` existentes são consumidos, não duplicados)

- `SupplierCategoryResponse` — catálogo com `class_scope/risk_level/requires_license`.
- `VendorAccountCreate/Update` — kind, nome legal/display, cidade; `VendorMemberInvite/Accept/RoleUpdate`.
- `SupplierProfileUpdate` — vitrine opt-in, áreas, aceita classe A/B; refine: `public_visible ⇒ status=verificado` (servidor).
- `SupplierOfferingCreate/Update` — categoria, modelo de preço; refine `fijo/desde/por_hora ⇒ base_amount_minor`.
- `SupplierVerificationSubmit` (doc_kind, datas, upload) / `VerificationReview` (plataforma: aprovar/rejeitar com motivo).
- `SupplierSearchQuery/Response` — busca por categoria/área/texto com rating agregado e selos (verificado, licencia vigente); **sem** contato direto no payload.
- `EngagementPropose/Accept/Suspend/Terminate` — origem, categorias, vigência, declaração de conflito obrigatória.
- `SupplierContractCreate/Update` — vigência/valor/SLA; refine `ends_on > starts_on`.
- `SupplierEvaluationCreate` + `EvaluationResponse` (resposta do fornecedor).
- `FrameworkAgreementCreate` + `FrameworkOptIn` (conjunto aceita marco).
- `ServiceJobCreate` (residente: categoria, descrição, fotos, data) / `ServiceJobQuote` (fornecedor: valor total, alcance, garantia e dados de pagamento do recebedor — sem comissão no payload, D23) / `ServiceJobAccept/Cancel/Confirm` / `ServiceJobPaymentProof` (comprovante do pagamento fora do app + confirmação do recebedor, D20) / `ServiceJobMessage`.
- `ServiceReviewCreate`, `ServiceDisputeOpen/Resolve`.
- `MarketplaceBillingResponse` — fatura declarada de lead fee/assinatura/comissão de insumo (fornecedor vê a sua; consejo vê a comissão de insumo declarada da sua copropiedad, D22; plataforma vê tudo). Sem retenção/dispersão.
- Eventos M73 `marketplace.*.v1` (engagement.activated|suspended, verification.expiring|expired, job.quoted|accepted|completed|disputed|payment_confirmed, contract.expiring) com ids mínimos, sem PII nem valor em canal de aviso.

### 3.2 Rotas (papéis: PLT plataforma · DIR director L1 · ADM admin conjunto · CON consejo · RES residente · VEN fornecedor logado (membro) · TEC técnico do fornecedor)

| Método | Path | Papel |
|---|---|---|
| GET | `/v1/marketplace/categories` | autenticado |
| POST/PATCH | `/v1/marketplace/vendor-account` · GET `/v1/marketplace/vendor-account/me` | VEN (owner) |
| GET/POST/PATCH | `/v1/marketplace/vendor-account/members` (+ `/invite`, `/accept`) | VEN owner/admin |
| GET/PUT | `/v1/marketplace/profile` · GET/POST/PATCH `/v1/marketplace/offerings` | VEN |
| POST/GET | `/v1/marketplace/verifications` (upload/lista própria) | VEN |
| GET/POST | `/v1/platform/marketplace/verifications` · POST `.../:id/review` · POST `.../vendors/:id/suspend` | PLT |
| GET | `/v1/marketplace/suppliers?category&area&q` · GET `/v1/marketplace/suppliers/:id` (ficha vitrine) | RES, ADM, CON (escopo do conjunto: visibilidade §2.2) |
| POST | `/v1/marketplace/suppliers/:id/contact-request` (reusa contrato M27) | RES, ADM |
| GET/POST | `/v1/marketplace/engagements` · POST `.../:id/accept|suspend|terminate` | ADM propõe/encerra · VEN aceita · CON leitura |
| GET/POST/PATCH | `/v1/marketplace/contracts` | ADM escrita · CON/VEN leitura do próprio |
| POST/GET | `/v1/marketplace/evaluations` · POST `.../:id/response` | ADM avalia · VEN responde |
| GET/POST | `/v1/admin/marketplace/frameworks` · POST `/v1/marketplace/frameworks/:id/opt-in` | DIR cria · ADM/CON aceita no conjunto |
| GET | `/v1/admin/marketplace/suppliers` (catálogo L1: verificações vencendo, contratos, desempenho agregado) | DIR |
| POST/GET | `/v1/marketplace/jobs` · GET `/v1/marketplace/jobs/:id` | RES cria/lê os seus · VEN lê os seus |
| POST | `/v1/marketplace/jobs/:id/quote|accept|cancel|start|complete|confirm|messages` | VEN cota/executa · RES aceita/confirma |
| POST | `/v1/marketplace/jobs/:id/review` · POST `/v1/marketplace/jobs/:id/dispute` | participantes |
| GET/POST | `/v1/platform/marketplace/disputes` · POST `.../:id/resolve` | PLT (mediação) |
| GET | `/v1/marketplace/billing` · `/v1/marketplace/vendor-account/invoices` | VEN (suas faturas) · CON (comissão de insumo declarada do conjunto) · PLT |
| — | licitação continua nas 6 rotas M43 existentes; adjudicação chama serviço interno de engagement (sem rota nova pública) | — |

Toda rota de engagement exige GUC de tenant do contexto ativo; rota de job exige participante; rota pública de vitrine (SEO, M30) é expansão W3 e nasce da view estreita, nunca da tabela.

---

## 4. Telas por contexto (7 — fornecedor dentro de 6/7)

| Contexto | Telas | Vê / não vê |
|---|---|---|
| **Plataforma** | fila de verificação documental (aprovar/rejeitar c/ validade); catálogo de categorias/monetização declarada; fornecedores suspensos; mediação de disputas; receita declarada agregada (lead/assinatura/fatura de insumo) | documentos só p/ revisão auditada; sem operar engagement de conjunto (support session) |
| **Administradora L1** | catálogo verificado da carteira; verificações/contratos vencendo multi-conjunto; contratos marco + opt-ins; desempenho agregado por fornecedor; compra coletiva (→ licitação M43 multi-conjunto) | agregados + drill-down auditado; não impõe fornecedor ao conjunto |
| **Condomínio (ADM)** | buscar fornecedor verificado; meus engagements/contratos c/ vencimento; propor engagement/licitação; avaliar fornecedor; ocultar/bloquear na vitrine do conjunto | tudo do conjunto; não vê jobs/preço de residente |
| **Governo/consejo** | contratos e avaliações; adjudicações M43 e resultado; aprovação de marco/contrato > umbral (M36); informe de fornecedores p/ rendición M32 | leitura + aprovar; não edita perfil do fornecedor |
| **Residente** | vitrine do conjunto (categorias, busca, ficha c/ selos e reseñas); solicitar/cotizar; pagar fora do app e registrar comprovante; agenda e código de ingresso; chat; confirmar e avaliar; disputa | não vê contrato/avaliação institucional do conjunto nem outro residente |
| **Profissional-condomínio (6) — incl. fornecedor-empresa** | conta da empresa + membros/técnicos; verificação documental e vencimentos; meus engagements por conjunto (seletor de contexto); licitações M43 logado; contratos, OT atribuídas, faturas; avaliação recebida + resposta | só engagements próprios; sem outro conjunto; sem dado de residente além do necessário à visita |
| **Profissional-residente (7)** | vitrine/perfil e ofertas; solicitações e cotizações; agenda; dados de pagamento, comprovantes a confirmar e faturas de lead/assinatura; reseñas e resposta | só jobs próprios; reseña B não alimenta avaliação A nem vice-versa |

Copy es-CO obrigatória na classe B: "GestiaPH conecta; el contrato es entre tú y el prestador" + preço total e dados de pagamento do prestador declarados antes do aceite, com pagamento fora do app e registro de comprovante (D20/D23; sem pagamento protegido nem comissão transacional).

---

## 5. Seed demo es-CO idempotente (fornecedores + catálogo)

Seed em `apps/api/src/db/seed/modules/marketplace.ts`, registrado em `seed/index.ts`, upsert por chave natural (`slug`, `tax_id` demo, `unique(coproperty_id, vendor_account_id, valid_from)`), IDs estáveis, rodar 2× = mesmo estado, datas relativas a `CURRENT_DATE` (America/Bogota). Sobre os 2 conjuntos demo existentes:

```
Categorías   12: vigilancia · aseo · ascensores · bombas_planta · fumigacion ·
             jardineria · plomeria · electricidad · cerrajeria · pintura ·
             abogado_ph · contador (class_scope e risk_level preenchidos)
Proveedores  8 verificados: 3 empresas classe A (vigilancia c/ licencia, ascensores,
             aseo) · 2 ambas classes (plomeria, electricidad) · 3 classe B
             (cerrajeria, pintura, contador) — c/ perfil, 1–3 ofertas cada,
             verificaciones vigentes + 1 venciendo en 20 días (alerta demo)
             + 1 pendiente de revisión (fila plataforma) + 1 suspendido (doc vencido)
Engagements  conjunto A: vigilancia/ascensores/aseo activos c/ contrato (1 venciendo
             en 45 días) · conjunto B: ascensores activo (mesmo fornecedor, 2
             engagements — prova isolamento) · 1 propuesto aguardando aceite
Marco        1 contrato marco de fumigación da administradora, opt-in do conjunto A,
             conjunto B ainda não (demo de compra coletiva sem imposição)
Jobs B       6: 2 confirmados c/ comprovante e reseña mutua · 1 en_curso agendado c/ código portería ·
             1 cotizado aguardando aceite (preço total exibido, sem comissão) · 1 en_disputa
             c/ comprovante anexado · 1 cancelado c/ política exibida
Personas     owner+operador+técnico da empresa de vigilancia, plomero persona natural,
             residente solicitante, director L1, revisor plataforma
```

Contagens assertadas em teste de seed; nenhum token/segredo real no fixture (documentos demo são placeholders com hash).

---

## 6. Testes cross-tenant/cross-role e aceite verificável

**Cross-tenant / fronteira engagement:** (1) fornecedor com engagement em A não lê engagement/contrato/OT/fatura de B nem com id conhecido (404); (2) fornecedor sem engagement não lê nada de conjunto algum, mesmo verificado e visível na vitrine; (3) FK composta rejeita contrato de A apontando engagement de B; (4) restritiva vendor: sessão de fornecedor X com GUC do conjunto A não lê linha do fornecedor Y no mesmo conjunto; (5) técnico (member) só vê OT atribuídas ao seu engagement, não preço do contrato; (6) marco da administradora não cria engagement sem opt-in do conjunto; (7) L1 agregado não expõe conjunto fora do vínculo; (8) nenhuma policy `TO public` nas tabelas novas (`pg_policies`).

**Cross-role / classes:** residente não vê contrato/avaliação classe A; admin/consejo não lê preço/chat/comprovante de job classe B (payload sem os campos); mesma identidade nas duas classes sem vazamento (reseña B ∉ avaliação A; clientes B invisíveis em A); conflito bloqueado — advogado do conjunto não é contratado via job contra esse conjunto, contador≠revisor na mesma copropiedad (constraint), avaliador de licitação não é prestador dela; plataforma sem support session não opera engagement; portería vê ingresso do prestador, não o job.

**Domínio/dinheiro:** documento vencido suspende novos engagements/jobs e alerta 30/15/5; adjudicação M43 cria engagement uma única vez (idempotente); reseña sem job concluído/confirmado é rejeitada; nota só exibe com ≥3 reseñas; preço total congelado no aceite e exibido antes, sem comissão classe B (D23); comprovante registrado pelo residente e confirmado pelo recebedor uma única vez (idempotency), sem retenção/dispersão; billing declarado (lead/assinatura/fatura de insumo D22) nunca compensa nem é retido da CxP classe A; cancelamento/no-show aplica política exibida; aviso Baileys respeita opt-in/janela com fallback registrado (mock M74), sem valor/documento no WhatsApp; seed 2× = mesmo estado.

**Aceite verificável (frente pronta quando):**
1. Fornecedor demo verificado aparece na vitrine do conjunto A, oculto no B (visibilidade), com selos e reseñas só de jobs concluídos.
2. E2E classe A: licitação M43 adjudicada → engagement → contrato → OT executada por técnico → avaliação c/ resposta → vencimento alertado.
3. E2E classe B: solicitar → cotizar (preço total exibido, sem comissão) → pagar fora do app → registrar comprovante → código portería → executar → recebedor confirma pagamento → confirmar → avaliar; disputa com trilha em teste, sem movimentação de dinheiro pela plataforma.
4. Suítes cross-tenant/cross-role/domínio verdes; zero policy `TO public` nova; checks do repo verdes.

---

## 7. Épicos fatiados por onda (dono C + estimativa)

Estimativa em semanas-equipe (1 B + 1 Worker + revisão C), sem espera de fila de migrations. Casas no backlog: **B2.11** (W2, classe A) e **B3.1** (W3, classe B) — o coordenador integra; **este documento não edita o backlog**. Fatiamento de migration: fatia 1 = plano global + engagement (E-MKT-1/2); fatia 2 = contrato/avaliação/marco (E-MKT-3/4); fatia 3 = job/comprovante/billing/disputa (E-MKT-6/7); cada fatia um turno na fila viva, operável sozinha.

| # | Épico | Onda | Dono C | Est. | Depende de |
|---|---|---|---|---|---|
| E-MKT-1 | Identidade+verificação: estender `vendor_accounts`, `vendor_member`, categorias, perfil/ofertas, verificação documental c/ validade e fila plataforma | W2 | Banco de Dados | 3 sem | slot migration; B0.3 helper regra C |
| E-MKT-2 | Engagement: fronteira GUC vendor + restritivas, aceite/conflito/vigência, conta logada contextos 6/7, vínculo convite M43→conta, seed §5 (parte A) | W2 | Banco de Dados (+Arquiteto) | 3 sem | E-MKT-1; B0.5 vínculos |
| E-MKT-3 | Contrato/avaliação classe A: `supplier_contract` M24/M16, alertas vencimento, avaliação institucional c/ resposta, adjudicação M43→engagement idempotente | W2 | Design Patterns | 2 sem | E-MKT-2; M16/M36/M44 |
| E-MKT-4 | L1 administradora: catálogo multi-conjunto, marco + opt-in, compra coletiva → licitação, desempenho agregado | W2 | Arquiteto | 2 sem | E-MKT-3; vínculo L1 (B1.10) |
| E-MKT-5 | Vitrine classe B sem dinheiro: busca/ficha/reseñas sobre backend M27, contact-request, visibilidade por conjunto, telas residente | W2–W3 | Design Patterns | 2 sem | E-MKT-1/2 |
| E-MKT-6 | Job transacional: solicitar→cotizar→aceitar→agendar (código M3)→executar→confirmar, chat-trilha, cancelamento/no-show | W3 | Arquiteto | 3 sem | E-MKT-5; M3 portería; M74 |
| E-MKT-7 | Pagamento fora do app + billing declarado: dados de pagamento do recebedor, comprovante/confirmação, lead fee/assinatura classe B e fatura declarada de comissão de insumo (D22/D23), disputa com trilha — **sem retenção/dispersão/split a terceiro** | W3 | Banco de Dados | 3 sem (reestimar) | E-MKT-6; gate fiscal sobre a fatura declarada |
| E-MKT-8 | Reputação/confiança completos: rating agregado, moderação c/ resposta, suspensão por classe, conflito A×B automatizado | W3 | Design Patterns | 2 sem | E-MKT-6/7 |
| E-MKT-9 | Expansão: vitrine pública SEO (view estreita), M30 parceiros, M28 administradoras sobre perfil verificado, marketplace vecinal | W3+ | Arquiteto | 4 sem | E-MKT-5; decisão Julio |

Total: **9 épicos, ~24 semanas-equipe**; corte vendável mínimo = E-MKT-1+2+3 (**8 semanas**, fecha B2.11: fornecedor verificado, logado, com engagement e contrato — sem tocar dinheiro de residente). Classe B (E-MKT-6+7) sem dinheiro pelo app (D20/D23): não depende de settlement Wompi/Bre-B a terceiro.

**Riscos/decisões registradas (sem travar o corte W2):** D22/D23 decididas (2026-12-13) — classe A 0% em contrato recorrente e comissão de insumo só por fatura declarada (faixa 2–5% a testar, D-MKT-1 aberta, parametrizado por categoria, não constante); classe B sem % transacional (lead fee/assinatura fora do app); retenção/dispersão/split proibidos, gate fiscal/jurídico incide sobre a fatura declarada antes do E-MKT-7 (Ley 1480/1581); verificação inicial manual assistida (automação em registros oficiais é expansão); Baileys pode cair/ser banido (D6 — fallback email/push é requisito, aviso nunca carrega documento/valor); empregada doméstica/cuidado: plataforma não é empregadora, conteúdo de obrigações sem folha na v1.

**Assinatura:** Banco de Dados C (planos de isolamento, engagement/RLS, billing declarado, seed) · Design Patterns C (7 contextos sem 8º shell, contratos, telas, reputação) · Arquiteto de Soluções C (enquadramento M24/M27/M43, fronteiras, épicos) — via coordenação Lume.
