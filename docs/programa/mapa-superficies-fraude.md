# Mapa de superfícies de fraude — GestiaPH

Status: rascunho de análise interna (docs-only). Não é parecer jurídico. Fase atual: Colômbia (CO). Brasil fora de escopo de produto.

Termo de produto: "administradora". "Síndico" aparece aqui apenas como termo de pesquisa.

## 1. Escopo e método

- **Escopo:** 18 módulos da plataforma com superfície de dinheiro, decisão ou informação que um administrador, prestador, parceiro ou agente poderia usar em benefício próprio: M8, M9, M13, M24, M26, M28, M29, M30, M31, M32, M34, M39, M45, M46, M49, M50, M51, M52.
- **Método:** leitura das specs em `../specs/modulos/` e confronto com o código em `apps/api/`. Para cada módulo registrei o ponto de risco, quem decide, o controle especificado (com referência à spec), o controle ausente e a fonte de dados para um agente de cruzamento.
- **Estado do código:** nenhum controle dos módulos M8–M52 está implementado. Há RLS de base (`apps/api/src/tenant/rls.ts:11-46`), papéis (`apps/api/src/auth/roles.ts:6-35`) e fixtures. Todas as referências de "controle especificado" são planejadas, não operativas.
- **Limites:** não há busca de casos públicos neste documento (tarefa separada). Não descrevo técnicas de fraude de forma operacional; cada item traz padrão de risco, sinal e controle.
- **Lacunas de leitura:** M49 L404–880, M51 L304–440 (lido até a L440, com riscos e backlog), M52 L423–572 (testes restantes, estado real, decisões e backlog) não foram lidas integralmente. Não alteram os controles listados abaixo.

## 2. Mapa por módulo

Legenda de gates: "bloqueado" = depende de gate `abierto` ou `en progreso` em `docs/programa/critico-consolidado.md`.

### 2.1 Visão geral

| Módulo | Superfície de risco | Quem decide | Estado da spec |
| --- | --- | --- | --- |
| M8 cartera | aplicação e reversão de pagos, faixas de mora | contador (aplica e reverte) | bloqueado (G-TENANT, G-PAY, G-LEGAL-COBRANZA) |
| M9 pagos en línea | titular da cuenta Wompi, reversos, checkout sem RBAC | administradora (cuenta) × copropiedad (NIT) | parcial, bloqueado (G-PAY, G-TENANT, G-FISC) |
| M13 fiscal/contabilidad | emissão e anulação de FE; fechamento de período | contador (emite e anula) | spec-only |
| M24 proveedores | cadastro de fornecedor, OC, umbrales | admin PH (cadastra e aprova) | spec-only |
| M26 seguros | comissão de corretaje, renovação, siniestro | admin PH e director; consejo (acta) | bloqueado (G-LEGAL-OPS, D-2 CEO) |
| M28 directorio | licença de administradora, patrocínio | staff GestiaPH (validação humana única) | bloqueado (G-MARKETPLACE, G-LEGAL-MSA) |
| M29 ads | aprovação de campanha, fee, remarketing | admin PH (aprova); director (cria e pausa) | bloqueado (G-ADS, G-MARKETPLACE) |
| M30 parceiros | ficha de parceiro, cupons, badge "verificado" | admin PH (cria, aprova e suspende) | bloqueado (G-MARKETPLACE, G-ADS) |
| M31 cambio administradora | consentimento, corte, titular Wompi, saldos | presidente consejo + admin PH; consejo ratifica | bloqueado (G-MIGRATION-ADMIN, G-FISC) |
| M32 rendición/licitaciones | publicação de rendición, pesos de licitação | admin PH (compõe, publica e define pesos) | fixture; bloqueado (G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT) |
| M34 compliance | trilha de auditoria, conflitos de interesse | transversal (cruzamento) | spec-only; G-COMPLIANCE-AUDIT em progresso |
| M39 asistencia | marcação, HE, exportação de novedades | RH (admin) e aprovador de HE | bloqueado (G-RH-TIME-ENGINE, G-DPA-GEO) |
| M45 tesorería consejo | movimentos de fundo, extraordinárias, sub-ledger | tesorero (registra e vê) | stub |
| M46 secretaría/asamblea | redação de acta, envio para firma | secretario | bloqueado (G-LEGAL-ASM, G-LEGAL-ESIGN) |
| M49 concesiones | relatório de vendas, liquidação, destino de receita | contador (carrega e aprova); admin/director (carrega) | bloqueado (G-TENANT, G-PAY, G-FISC) |
| M50 infraestructura/energía/telecom | medição, fechamento de período, títulos de receita | admin PH (mede, fecha e gera título) | spec-only; bloqueado (G-TENANT, G-FISC) |
| M51 locación de espacios ociosos | contrato, ativação, cargo e receita | admin PH (cria, ativa, gera cargo e registra receita) | spec-only; bloqueado (G-TENANT, G-PAY, G-FISC) |
| M52 equipo operativo | cadastro de pessoal, avaliação, agentes | admin PH (cadastra e avalia) | spec-only; bloqueado (G-RH-*, G-AGENT-OPS) |

### 2.2 M8 — cartera

- **Ponto de risco:** aplicação de pago a obligación e reversão. Cobrança indevida por faixa de mora não definida.
- **Quem decide:** contador aplica pago e reverte (`M8-cartera.md` L36–37). Admin PH cria cargo e acuerdo. `tesorero_consejo` só lê (L34).
- **Controle especificado:** RBAC (L31–40); RN-1 `transaction.id` aplica uma vez (L51); RN-2 só `APPROVED` gera allocation (L52); RN-3 reversão com motivo obrigatório (L53); RN-9 valores em centavos bigint (L59); `Idempotency-Key` (L95); check `ledger_allocations` `kind='reversal' ⇒ reason<>''` (L71); auditoria (L109); testes T-1..T-9 (L142–150).
- **Controle ausente:** RBAC de cartera não implementado; único controle real é `requireTenantContext` (`apps/api/src/modules/finance/handlers.ts:14`). D-1 (ordem de aplicação) e D-2 (faixas de mora) pendentes → risco de cobrança indevida (RN-6).
- **Conflito:** quem aplica e reverte é o mesmo papel (contador), sem dupla aprovação do reverso. Ver conflito C-3.
- **Fonte para cruzamento:** `billing_charges` (unicidade `(coproperty_id, unit_id, period, concept)`, L69), `ledger_allocations`, `payment_agreements`; `payment_intents` (M9); eventos `billing.*`.

### 2.3 M9 — pagos en línea

- **Ponto de risco:** titular da conta de recebimento (Wompi); reversos; checkout que aceita valor do cliente; webhook sem validação de timestamp.
- **Quem decide:** admin PH configura credenciais; contador vê intent e faz reverso com motivo e auditoria (`M9-pagos-en-linea.md` L56–63; RN-10 pendente de asesor, Q-4/Q-5); divergência sobre quem reverte (`TESORERO_CONSEJO`) marcada `[PENDENTE-ASESOR]` (L64).
- **Controle especificado:** matriz (L56–63); checksum do webhook (`apps/api/src/wompi/webhook.ts:44-59`); dedupe por `payment_webhook_events`; RN-7 e D-3 sobre sandbox; RN-12 timestamp do webhook.
- **Controle ausente:**
  - `apps/api/src/app.ts:179-187` expõe rotas Wompi sem RBAC.
  - `apps/api/src/payments/wompi-routes.ts:55-64` aceita `amountInCents` e `reference` do cliente.
  - `wompi-routes.ts:108` é TODO(cartera); `:109-115` responde 200 sem persistir.
  - `apps/api/src/wompi/config.ts:28-30` faz fallback para sandbox com credenciais globais.
  - `createTransaction` não é chamado (`client.ts:49-66`).
- **Conflito:** titular Wompi. D-2 (judge D1, `judge-avaliacao-decisoes.md:38-62`) diz NIT da copropiedad; produto M31 (`docs/product/modulo-cambio-administradora.md:190,199,211,306`) aponta conta da administradora. Ver C-4.
- **Fonte para cruzamento:** `payment_intents`, `payment_webhook_events`, `payment_settlements`, `coproperty_wompi_credentials` (`merchant_mode` `direct_nit`|`platform_sandbox`, `secret_ref`); eventos `payment.intent.approved` (D-9) e `payment.settled`; conciliação M35.

### 2.4 M13 — fiscal/contabilidad (arquivo `M13-fiscal-contabilidad.md`)

- **Ponto de risco:** quem emite a FE também pode anular; fechamento de período; emissor fiscal com NIT errado.
- **Quem decide:** contador emite FE (L55) e anula com nota de crédito, com "aprobación admin" (L56); admin PH aprova; contador fecha período (L54); `revisor_fiscal` só lê (L54, L57).
- **Controle especificado:** RN-1 partida dobrada (L86); RN-2 período fechado (L87); RN-3 numeração por coproperty + NIT (L88); RN-4 imutabilidade XML/PDF com SHA-256 (L89); RN-5 rejeição DIAN (L90); RN-6 flag de produção FE (L91); RN-7 nota de crédito, sem DELETE (L92); RN-14 isolamento (L99); RN-15 `Idempotency-Key` (L100); RN-11 NIIF "BORRADOR — NO CERTIFICADO" (L96); RN-12 exógena pré-validada (L97). Tabelas `journal_entry`, `accounting_period` (`closed_by`), `fiscal_document_event` append-only (§8, L311–312).
- **Controle ausente:** papel `accountant_reviewer` (L52) inexistente em `roles.ts`; ledger sem RLS (B-6); emissor FE com NIT da copropiedad vs administradora (D-8/Q-1); assinatura de assembleia via M36 (B-8); revisor fiscal obrigatório (Q-6). Evidência: `apps/api/src/app.ts:81`, `:136-138`; `apps/api/src/modules/finance/handlers.ts:11-49` (fixture); `packages/contracts/src/finance.ts:3-9`.
- **Conflito:** emissor é também anulador, com aprovação só do admin PH (C-2).
- **Fonte para cruzamento:** `journal_entry`, `accounting_period`, `fiscal_document_event`; `payment_settlements` (M9); conciliação M35.

### 2.5 M24 — proveedores

- **Ponto de risco:** cadastro de fornecedor e ordem de compra (OC) pela mesma pessoa; fornecimento sem contrato ou seguro vencido.
- **Quem decide:** `admin_ph` cadastra vendor, contrato e OC; aprova OC até umbral 1 e submete (L49, L160). `director` cria OC, aprova até umbral 2 e fecha (L51, L163). `accountant` só vê; `tesorero_consejo` só vê OC; `presidente` e `secretario_consejo` votam acta (L47–58).
- **Controle especificado:** RN-2 unicidade `(coproperty_id, tax_id_type, tax_id)` (L75); RN-3 umbrales versionados (L75); RN-4 OC ≤ umbral 1 admin, ≤ umbral 2 director (D-3); acima disso, `Requiere acta consejo` (L76); RN-5 estados de OC (L77); RN-9 suspensão com motivo (L81); RN-10 póliza vencida (L82). Rotas planejadas: `POST /vendors` (L155), `PATCH /vendors/:id/status` (L157), `POST /purchase-orders` com `Idempotency-Key` (L159), `/approve` (L161), `/board-act` (L162), `/close` (L163), `/reopen` 409 (L164).
- **Controle ausente:** segregação entre cadastro de fornecedor e aprovação de OC (C-1); papel `purchasing` inexistente; quem edita umbrales (`PUT /approval-thresholds`, L165) está indefinido (D-8).
- **Fronteira:** M24 não cria pagamento; pagamentos ficam em M35/M13 (G-PAY).
- **Fonte para cruzamento:** `vendors` (tax_id), `purchase_orders`, `approval_thresholds` (versão), `contracts`, póliza de proveedor (M26, D-6); eventos `procurement.awarded` (M24 → M13 leitura).

### 2.6 M26 — seguros

- **Ponto de risco:** comissão de corretaje sem destinatário definido; renovação ou troca de corretora sem aprovação do consejo; siniestro sem apólice vigente.
- **Quem decide:** admin PH e director criam e editam apólice, abrem siniestro e editam matriz de riesgos (L49–57). Accountant só vê vencimentos. Consejo aprova renovação por acta (L53, D-3 pendente). `revisor_fiscal` lê matriz e comissões (L57).
- **Controle especificado:** RN-1 campos obrigatórios e `end_date ≥ start_date` (L70); RN-2 alertas 90/60/30 dias idempotentes, `UNIQUE(policy_id, threshold_days)` (L71, L88); RN-3 renovação gera nova apólice com `renewed_from_policy_id` (L72); RN-4 siniestro exige apólice vigente, senão 409 (L73); RN-5 vencida sem renovação gera obrigação `SEGURO` em M44 (L74); RN-6 copy aprovado por Legal (L75); RN-7 comissão não criada antes de D-2; append-only; declaração de conflito em M34; residente não lê `insurance_commissions` (L76; T-11); RN-8 valores em bigint (L77). Idempotency-Key (L98, T-10).
- **Controle ausente:** tabelas `policies`, `claims`, `insurance_commissions` inexistentes (§9, L156–160); rotas `/v1/policies` e `/v1/claims` inexistentes (`apps/api/src/app.ts:139` só expõe obligations). Alerta sem dono (C-2).
- **Conflito:** comissão de corretaje (C-1, crítico): intermediário, conjunto ou GestiaPH — D-2 pendente. Também D-1 (cotização × comparador), D-3 (consejo × admin PH), D-6 (apólice de fornecedor duplicada em M24 × M26).
- **Fonte para cruzamento:** `policies`, `policy_alerts`, `claims`, `insurance_commissions` (`broker_name`, `commission_minor`), `risk_matrix_items`; eventos `policy.*`, `claim.*`, `commission.recorded`.

### 2.7 M28 — directorio de administradoras

- **Ponto de risco:** licença falsa ou não verificada; administradora que se valida a si mesma; patrocínio disfarçado de recomendação; intenção de contato anônima.
- **Quem decide:** `staff` GestiaPH valida licença, auditado (L66). Administradora edita o próprio perfil (L67). Admin PH e presidente do consejo enviam intenção (Q-8, L68–69). Anônimo bloqueado (Q-4).
- **Controle especificado:** RN-1 fluxo DRAFT → PENDING_REVIEW → LICENSED; SUSPENDED exige `status_reason` (L88); RN-2 só LICENSED aparece (L89); RN-3 allowlist pública (L90); RN-4 licença decidida só por `staff`; administradora não valida a si mesma (L91; T-7); RN-5 patrocínio rotulado (L92); RN-6 disclaimer fail-closed (L93; T-8); RN-7 intenção anônima até match (L94; T-5); RN-8 CTA "Solicitar propuesta" (L95).
- **Controle ausente:** papel de validação documental inexistente — `staff` sem semântica (`roles.ts:17`); sem papel de administradora em `roles.ts`. Validação humana única (C-2, "página amarela").
- **Conflito:** patrocínio M28 × M29 (D-3); `LICENSED` × `verified_doc` (D-5); contagem de conjuntos (D-7); patrocinado proibido × aceito (D-12).
- **Fonte para cruzamento:** `management_company_license`, `management_company_profile` (`contact_email` é PII), `license_document` (M16, `verified_doc`), `directory_intent` (unicidade parcial `sent`), `directory_copy`; endpoints `POST /v1/directory/intents`, `POST /v1/admin/license-reviews/:id/decision` (staff).

### 2.8 M29 — ads

- **Ponto de risco:** campanha sem aprovação escrita do admin PH; segmentação discriminatória ou sobre população vulnerável; fee sem controle; remarketing entre conjuntos.
- **Quem decide:** anunciante cria campanha; admin PH aprova localmente (RN-2 aprovação escrita); consejo aprova quando RN-2 exige acta; `director_administradora` cria e pausa (L47–50); programática só com ata do CEO (L53).
- **Controle especificado:** RN-1 só campanha `Activa` serve; RN-3 rótulo patrocinado (D-9); RN-4 aviso M6 desligado por padrão, nunca em PQRS ou mora; RN-5 segmentação proibida por saúde, religião, menores, portaria ou mora; RN-7 `impression_cap`; RN-10 programática bloqueada; RN-11 remarketing cross-conjunto (conflito D-7); RN-12 relatório agregado sem PII; RN-13 fee CFO (Q-5); RN-14 cuotas e mora sem banner; RN-16 inteiros; RN-18 anunciante externo sem contrato M22 sem acesso. Endpoints (L214–224): `POST .../campaigns/:cid/approvals`, `pause`, `finish`, `GET .../report`, `GET /v1/ads/portfolio/report`.
- **Controle ausente:** sem RBAC de campanha (`roles.ts`); sem rota `/v1/ads/*`; sem tabela; `campaign_resident_frequency` não criada.
- **Conflito:** anunciante cria e pode aprovar (L217 "anunciante, admin_ph"); director cria e pausa; fee via M9 sem controle de quem aprova (C-5).
- **Fonte para cruzamento:** `advertisers`, `campaigns`, `campaign_approvals` (imutável, `decided_by`), `campaign_daily_metrics`, `restricted_category_rule`; eventos `ads.campaign.approved.v1` (→ M9 cobrança).

### 2.9 M30 — parceiros

- **Ponto de risco:** parceiro sem moderação, cupom sem limite de uso, selo "verificado" sem processo, queixas sem limiar.
- **Quem decide:** `admin_ph` cria, modera, aprova, rejeita e suspende (L49–52). `presidente_consejo` e `consejero` aprovam listagem acima de limite (D-6). Residente resgata cupom e denuncia. Parceiro propõe via M27 ou contrato direto.
- **Controle especificado:** RN-1 ficha nasce `pendiente`; RN-2 decisão append-only em `partner_moderation_decision`, rejeição com `reason`; RN-3 vencimento em `valid_to`; RN-4 `auto_renew` falso; RN-5 suspensão por queixas, limiar Q-5; RN-6 banner na home com adoção ≥ 60% (D-4); RN-9 selo "verificado" só com `verified_doc_id`; RN-10 menor não publicável; RN-11 revogação por Habeas Data; RN-12 M27 só vincula após moderação. Endpoints (L101–108): `POST /v1/partners/listings`, `.../decisions`, `.../suspend`, `history.pdf` (admin_ph).
- **Controle ausente:** limite de cupom e de uso; limiar de queixas (C-6); selo sem processo humano (C-4).
- **Conflito:** admin PH cria e aprova sem segunda aprovação; cupom público sem limite; D-6 admin PH × consejo; D-2 comissão/revenue share (CEO + CFO + CCO).
- **Fonte para cruzamento:** `partner_listings`, `partner_moderation_decision`, `coupons` (uso), `resident_complaints`; eventos de moderação.

### 2.10 M31 — câmbio de administradora

- **Ponto de risco:** troca de administradora com saldos, dados ou titular de fundos sem consentimento ou com saída em aberto; saliente com escrita após corte.
- **Quem decide:** copropiedad inicia (presidente_consejo + admin PH); saliente só confirma ou rejeita; entrante entra por convite; consejo ratifica fase 2 (§3, L29–34). Não há RBAC de M31.
- **Controle especificado:** estados DRAFT → BLOCKED_CONSENT → DATA_EXPORT → FISCAL_CUT → PAYMENT_HANDOFF → RLS_SWITCH → ACTIVE (+ DISPUTE). RN-1 sem 3 consentimentos → BLOCKED_CONSENT (L46); RN-2 consentimento com timestamp, IP e versão (L47); RN-3 corte em transação lógica única (L48); RN-4 `coproperty_id` e `unit_id` não mudam; RN-5 saliente sem escrita após corte, janela D-3 (7/30/14 dias); RN-6 sem rollback após commit.
- **Controle ausente:** `apps/api/src/app.ts:179` sem rota de troca de titular; `schema.ts:33-35` e `tenant/rls.ts:41` cobrem só isolamento base.
- **Conflito:** titular Wompi (D-5: D1 NIT × administradora, l.306); saliente × entrante com co-visibilidade (D-3); D-9 emissor fiscal; D-11 ata de saldos; D-8 quórum (C-6).
- **Fonte para cruzamento:** `migration_admin_request`, `migration_consent` (hash), `coproperty_management_history`, `inventory_export` (7 itens, hash), `jurisdiction_rule`; eventos `admin_transfer.*`; dependências M1, M8, M12, M28, M36, M38.

### 2.11 M32 — rendición y licitaciones (`M32-rendicion-licitaciones.md`)

- **Ponto de risco:** publicação de rendición pela própria administradora; processo de licitação com pesos definidos por quem publica; sobre aberto antes do fechamento; receita de locação sem contrato.
- **Quem decide:** `admin_ph` compõe e publica rendición (L200) e cria e publica licitação com pesos (L204–205). `accountant` edita blocos financeiros (L56). `presidente_consejo` aprova via M36 (L58); `consejero` aprova (L59); `tesorero_consejo` aprova [INFERÊNCIA] (L60); `secretario` registra acta (L61); `revisor_fiscal` lê log (L62); membro de comissão sem papel (D-7) abre sobre após cierre e declara conflito (L63).
- **Controle especificado:** RN-1 estados `borrador` → `pendiente_consejo` → `pendiente_asamblea` → `aprobada` (observada volta); RN-2 publicação só `aprobada` com M36 `completado` (409 `signature_not_completed`), PDF com hash M34, filtro no servidor; RN-3 checklist (período M13 fechado; conciliação M35 sem semáforo vermelho ou waiver do consejo; M36; matriz L3/L2; evento `accountability.*.published`); RN-4 limiares `UM_MENOR` < 3.000.000 COP e `UM_LICITACION` ≥ 15.000.000 COP ([PENDENTE-ASESOR] D-3, Q-2); RN-5 compra ≥ `UM_LICITACION` sem processo formal → 422 `formal_process_required`; RN-6 estados de licitação, terminais geram 409; RN-7 sobre fechado, acesso só após `fecha_cierre`, abertura registra `opened_by`/`opened_at` (L86); RN-8 matriz ponderada precio 40, plazo 20, experiencia 15, garantías 15, sostenibilidad 10 (soma 100, pesos gravados); RN-9 conflito não pontua (registro M34); RN-10 adjudicação com M36 (`BOARD_MAJORITY`/DUAL, D-5); RN-11 portal por nível mínimo/estándar/ampliado aprovado pelo consejo (D-4); RN-12 sempre proibido: nómina por pessoa, documento de morosos, saldo de terceiros, borradores NIIF, comentários internos; RN-R1 receita de locação só com `contract_id` vigente (422).
- **Controle ausente:** papel de comissão e `purchasing` inexistentes; sem tabela `bid`, `procurement_process` ou `accountability_period` (§9, L262–265); fixtures `apps/api/src/modules/domain/dev-fixtures.ts:143-161,334-343,510-513`; teste `apps/api/src/modules/p0-p1-routes.test.ts:41,89` fixa a fixture (T-14). Único RBAC real: `GET /v1/governance/rendicion-status` (`apps/api/src/modules/governance/handlers.ts:54-73`; `app.ts:133-134`).
- **Conflito:** mesma pessoa define o processo, os pesos e publica (C-7); `accountant` edita o que o admin publica (L56, L200).
- **Fonte para cruzamento:** `accountability_period`, `accountability_version.package_hash`, `procurement_process`, `bid` (`amount_minor`, `opened_by`), `bid_evaluation` (`conflict_declared`), `common_area_income`; `portal_publication_policy`; eventos `accountability.period.published`, `procurement.bid.opened` (M34), `procurement.awarded` (M24).

### 2.12 M34 — compliance

- **Ponto de risco:** trilha de auditoria alterável; checklist lido como certificado; conflito de interesse que pontua a própria licitação.
- **Quem decide:** transversal. Papéis: `platform_operator`, `director`, `admin_ph`, `accountant`, `revisor_fiscal`, consejo. Planejados: `platform_ops`, `platform_support`, `director_l1`, checklists de `admin_ph`, declarações de `board_member`.
- **Controle especificado:** programas LEY675-GOV, LEY675-FIN, HABEAS-1581, DIAN-OPS, SST-REF, CONTRATACION com estados `pendiente`/`cumplido`/`no_aplica`/`vencido`; evidência obrigatória em críticos; declaração de conflito anual e por evento; bloqueio de pontuação para quem declarou conflito; `audit_log` com `prev_hash` e `tenant`; alerta M6 < 7 dias; retenção 10 anos financeiro, 5 anos operacional; export ZIP para auditor. Critérios (L50–56): append-only (UPDATE/DELETE negados), hash encadeado, conflito não pontua, purga com trilha, copy sem "certificado" ou "certificación ISO", export sem PII, RLS cruzada negada.
- **Controle ausente:** sem `audit_log`, sem contexto `compliance`, sem declaração de conflito (`apps/api/src/db/schema.ts:1-80` só tem 3 tabelas). Sem WORM (decisão do CTO, L59–63). G-COMPLIANCE-AUDIT em progresso (critico:79) e G-DPA-BIO aberto (critico:71).
- **Conflito:** M34 é o cruzamento de todos os módulos, mas nenhum controle está implementado; o próprio log não tem prova de integridade.
- **Fonte para cruzamento:** `audit_log` (planejado), declarações de conflito, `campaign_approvals`, `bid_evaluation`, `ApprovalRecord` (M36 fixture).

### 2.13 M39 — asistencia (Colômbia)

- **Ponto de risco:** marcação fora de turno ou por pessoa não mapeada; HE sem pré-aprovação; biometria; exportação de novedades sem pacote aprovado; geofence sem opt-in.
- **Quem decide:** RH (admin) registra e gerencia exceções; aprovador de HE não está definido (M36 é o mecanismo previsto).
- **Controle especificado:** `AttendanceException` para marcação fora de turno; idempotência por dispositivo; recargos conforme pacote aprovado (export bloqueado sem pacote); export sem PILA/liquidação; geofence sem opt-in não avalia; `DeviceStaffMapping` rejeita não mapeado; nenhum endpoint devolve template biométrico (`M39-asistencia.md` L72–78).
- **Controle ausente:** nenhuma tabela, rota ou tela; biometria sem política (G-DPA-BIO-STAFF em progresso, critico:62); geofence (G-DPA-GEO aberto, critico:60).
- **Conflito:** quem registra a exceção e quem aprova a HE não está segregado.
- **Fonte para cruzamento:** `TimeEntry`, `AttendanceException`, `OvertimePreApproval` (M36), `TimeLedgerSnapshot`, `NoveltyExportBatch`, `DeviceStaffMapping`; cruzar com M11 (turnos) e M52 (cuadrante).

### 2.14 M45 — tesorería consejo

- **Ponto de risco:** movimento de fundo (imprevistos, extraordinária, retiro) sem acta; sub-ledger visível a quem também registra.
- **Quem decide:** `tesorero_consejo` registra movimento e vê sub-ledger. `hasCouncilShellAccess` dá só leitura de month-close (`apps/api/src/modules/finance/handlers.ts:17-19`), não permissão de sub-ledger.
- **Controle especificado (planejado):** fundo de imprevistos com saldo; extraordinária com referência à acta M10; bloqueio de movimento sem aprovação M36 (não implementado); critérios: extraordinária sem acta rejeitada; saldo = soma dos movimentos; tesorero A não vê B; retiro sem saldo rejeitado.
- **Controle ausente:** sem persistência; fixture `apps/api/src/modules/domain/dev-fixtures.ts:7-18` (`ApprovalRecord`, `module_ref` M36|M32|M10) sem uso real.
- **Conflito:** quem registra movimento vê o sub-ledger e é o tesorero: sem segregação de registro × conciliação (C-8, M35).
- **Fonte para cruzamento:** `fund_movements`, `fund_balances` (soma), referência de acta (M10), `ApprovalRecord`; conciliação M35.

### 2.15 M46 — secretaría/asamblea

- **Ponto de risco:** acta redigida e enviada para firma por quem não a valida; secretario firmando como consejero.
- **Quem decide:** `secretario_consejo` prepara convocatoria e acta; acesso só por `hasCouncilShellAccess` (`apps/api/src/modules/council/handlers.ts:19-49`; `apps/api/src/modules/governance/handlers.ts:13-52`).
- **Controle especificado:** secretario não vota nem firma como consejero (M36); critério: secretario negado como firmante em M36; acta em borrador até M36 concluir.
- **Controle ausente:** validação da acta antes da firma não definida (C-9); duplicidade `secretario_consejo` × `presidente_consejo` (M46-1); gates G-LEGAL-ASM e G-LEGAL-ESIGN abertos (critico:29, :50).
- **Fonte para cruzamento:** `ApprovalRecord` (M36), registro de atas (M10), `opened_by` de licitação (M32).

### 2.16 M49 — concesiones y autoservicio (`M49-concesiones-autoservicio.md`)

- **Ponto de risco:** relatório de vendas de operadora falso ou inflado; liquidação gerada e aprovada pela mesma pessoa; destino de receita de bem comum sem definição.
- **Quem decide:** `admin_ph` e `director` criam e editam contrato e espaço (L56, L58); consejo aprova contrato por acta (L57, D-4); `admin_ph` e `director` carregam relatório (L59); `accountant` carrega (L59), aprova relatório (L60) e gera e aprova liquidação (L61).
- **Controle especificado:** RN-1 campos obrigatórios e `valid_to > valid_from` (L80); RN-2 EXCLUDE de sobreposição (L81); RN-3 `economic_model` e termos em `concession_terms`, em bps (L82); RN-4 versão aprovada por `(contract_id, period)`, correção por `supersedes_id` (L83); RN-5 liquidação só com relatório aprovado, senão 422 (L84); RN-6 arredondamento (Q-4/D-8) (L85); RN-7 liquidação não é documento fiscal (L86; G-FISC); RN-8 `destination_fund` obrigatório (L87; D-2, Q-2); RN-9 aprovação de contrato exige `approval_act_id` (acta M10) (L88).
- **Controle ausente:** nenhuma tabela, rota ou tela de concesiones (§9); papel de concesiones inexistente; operadora sem login (D-11); relatório v2 por adaptador MCP (D-9) não existe.
- **Conflito (interno à matriz):** a regra da L66 diz que "quem carrega relatório (admin_ph, director) não aprova" e que "nenhum papel carrega e aprova o mesmo relatório (RN-4; T-8)". Mas a matriz dá a `accountant` ✔ em carregar (L59) e ✔ em aprovar (L60), e T-8 não cobre esse caso. Ver C-6.
- **Fonte para cruzamento:** `concession_contracts`, `concession_spaces`, `sales_reports` (versão, `supersedes_id`), `liquidations`, `destination_fund`; eventos da operadora (v2).

### 2.17 M50 — infraestrutura, energia, telecom (`M50-infraestructura-energia-telecom.md`)

- **Ponto de risco:** receita declarada pela operadora sem verificação; medição de eletroposto e solar alterada; título de receita gerado por quem mede e fecha.
- **Quem decide:** admin PH cadastra ativo e contrato, registra medição e títulos (L56). `accountant` lê e exporta (L57). Consejo aprova contrato quando o regimento exige (L59). `staff` registra leitura de medidor (L61). `porteria` lê ponto.
- **Controle especificado:** RN-1 contrato `borrador` sem alçada não gera títulos (D-M50-1, alçada indefinida); RN-2 percentual 0–100 validado; RN-3 período fecha só com declaração de faturamento bruto do operador (sem declaração, não fecha); RN-4 medição imutável após fechamento, correção por nova linha com motivo; RN-5 contrato vencido gera obrigação em M44; RN-6 remoção de ponto bloqueada com contrato vigente; RN-7 `country_code` + `regulatory_profile_id`. Endpoints (L113–121): `POST /v1/infra/contracts` (admin PH), `.../approve` (consejo), `.../periods/:id/close` (admin PH), `POST /v1/infra/meter-readings` (admin PH, staff), `.../import` (admin PH), `GET .../reports/revenue` (consejo, accountant). Erros 409 e 422.
- **Controle ausente:** nenhuma tabela, rota ou código (§9, L166–171); `apps/api/src/integrations` só tem `agents` e `openbot`. Medição existe só como produto (`modulo-gestion-energia-utilities.md`).
- **Conflito:** admin PH mede, fecha o período de receita e gera o título (L118–119) — mesma pessoa, sem segregação de medição × cobrança (C-10). Declaração do operador sem verificação (R-1, Q-2 auditoria). Alçada indefinida (D-M50-1).
- **Fonte para cruzamento:** `infra_points`, `infra_contracts`, `meter_readings` (imutáveis), `infra_periods`, `operator_revenue_declarations`, `revenue_titles`; eventos `infra.contract.approved`, `infra.period.closed` (M8, M13), `infra.reading.recorded` (M23), `infra.contract.expiring` (M44).

### 2.18 M51 — locación de espacios ociosos (`M51-locacion-espacios-ociosos.md`)

- **Ponto de risco:** contrato de bem comum ativado sem aprovação; locação de vaga privada como comum; cobrança sem base; receita sem destino.
- **Quem decide:** admin PH cria espaço, tarifa (proposta), contrato (rascunho), ativa contrato (L59), gera cargo mensal em M8 (L60), vê receita (L61) e registra receita (`POST .../revenue`, L235). Presidente e consejero aprovam tarifa e contrato (L56, L58; Q-6). `tesorero` e `accountant` veem receita (L61). Residente reserva sala (M7). Terceiro não residente bloqueado sem autorização expressa (D-7, L63).
- **Controle especificado:** RN-1 só propriedade comum (`leasable.ownership_basis`, Q-5); RN-2 EXCLUDE de sobreposição; RN-3 contrato aprovado só com consejo (Q-6); RN-4 ativo só com firma M36 (`document.signing.completed`); RN-5 tarifa com `source_ref` e aprovação do consejo (D-6); RN-6 cargo único `(lease_id, period)`; RN-7 percentual 5%–15% como hipótese (Q-8, D-5), sem cobrança sem relatório auditável; RN-8 destino de fundo obrigatório (D-3); RN-9 `amount_minor`; RN-10 não residente só com autorização expressa (D-7). Endpoints (L226–236): `POST /v1/lease-agreements` (admin PH; 422 `unauthorized_third_party`), `POST .../approval` (consejo), `POST .../activate` (admin PH; 409 `signature_pending`), `POST .../periods/generate` (admin PH), `POST .../revenue` (admin PH, accountant; 422 `destination_missing`, `report_missing`).
- **Controle ausente:** nenhuma tabela, rota ou tela (§9, L297–303). Unidades sem tabela no código; `billing_charges` só como proposta (M8, L69) sem `counterparty_id` (D-4); M7 aceita `unit_id` de residente sem vínculo (T-8 de M7, L180).
- **Conflito:** admin PH cria contrato, ativa, gera cargo e registra receita (L59–61, L235) — sem segregação (C-11). Admin PH e contador registram receita (L235). Sem verificação de que `approved` precede `activate` além do 409 planejado.
- **Fonte para cruzamento:** `leasable_spaces`, `lease_agreements`, `space_rates` (`source_ref`), `lease_periods`, `lease_revenue_entries` (`destination`), contrato M36; eventos `lease_agreement.activated.v1`, `lease_period.charge_requested.v1`, `lease_revenue.posted.v1`.

### 2.19 M52 — equipo operativo (`M52-equipo-operativo.md`)

- **Ponto de risco:** pessoal cadastrado e avaliado pela mesma pessoa; agente de IA com poderes de RH; assignação cruzada entre conjuntos da mesma administradora; cobertura falsa.
- **Quem decide:** `admin_ph` cria staff, assina assignação, edita role, supervisor e equipe, desliga assignação, publica cuadrante, registra competências e cria e fecha avaliação (L82–90). Supervisor propõe avaliação (L91). `director` (sob D-2) cria assignação `management_company` (L83). `accountant` vê indicadores agregados (L94). `consejo` vê cobertura agregada (L87, L94). `porteria` vê turno ativo (L81). `staff` vê perfil próprio e avaliação própria após fechamento (L89, L92).
- **Controle especificado:** RN-1 assignação com `coproperty_id`, `staff_id`, `team_code`, `role_code`, `valid_from`; RN-2 `management_company` exige assignação a conjunto, cada conjunto só vê o seu (D-2, C-4; T-3); RN-3 `vendor` sem contrato de trabalho; RN-4 role no catálogo (T-9); RN-5 competência vencida retira do cálculo de cobertura, sem apagar (Q-2, Q-4; T-7); RN-6 `vendor` sem `PerformanceReview` (T-4); RN-7 supervisor propõe, admin fecha; avaliação não visível ao consejo nem ao residente (D-7, Q-5; T-5, T-11); RN-8 sem 360 de residente; RN-9 cuadrante não cria marcação em M39 (T-8); RN-10 aviso de hueco por outbox (T-6); RN-11 jornada como `jurisdiction_rule`; RN-12 `country_code` obrigatório (T-10); RN-13 a RN-21: agente como colaborador (`employment = agent`), supervisor humano responsável obrigatório (admin PH); agente não aprova o que criou (RN-15, `segregation_of_duties` 403); HUMAN_ONLY (RN-16); escala 24/7 sem marcação (RN-17); afastamento aciona kill switch (RN-19); desligamento só por admin PH (RN-20); handoff com pacote de contexto (RN-21). Mandato do agente (§4.4, L213–218): escrita só no `coproperty_id`, sem leitura de M8, M13, M22, M24, sem alterar `staff_assignments`, `performance_reviews` ou `staff_competencies`. Ações HUMAN_ONLY (§4.3, L194–209): contratação de terceiros para cobrir hueco, assinatura de contrato de trabalho, entrega física de chaves, queixa formal, decisão de preço, desligamento, sanção disciplinária. Endpoints (L315–329) incluem `POST /v1/workforce/reviews` (supervisor propõe; admin fecha; 409 `vendor_staff_not_reviewable`, 409 `self_review`) e `POST /v1/workforce/agents/:id/suspend` (admin PH ou supervisor; 403 se o agente se suspende).
- **Controle ausente:** nenhuma tabela, rota ou contrato de pessoal no Postgres (§9, L397–403); roles de domínio `vigilancia`, `supervisor_seguridad`, `jefe_mantenimiento`, `administrativo_conjunto` ausentes em `roles.ts` (D-5); sem role de agente; sem RBAC de domínio; `role_not_in_rbac` 400 (RN-14). Única rota real: `GET /v1/workforce/tasks` e `PATCH /v1/workforce/tasks/:id` (`apps/api/src/app.ts:162-165`), fixture.
- **Conflito:** admin PH cadastra staff e assignação, cria e fecha avaliação e edita supervisor e role — mesma pessoa, sem segundo aprovador de RH (C-12). Agente só é limitado pelo mandato escrito; kill switch depende de G-AGENT-OPS (critico, conflito aberto em `cluster-agentes-integracoes.md:13`).
- **Fonte para cruzamento:** `staff_members` (PII, `document_number` cifrado), `staff_assignments` (unicidade ativa por `(coproperty_id, staff_id, role_code)`), `coverage_requirements`, `shift_plans`, `staff_competencies`, `performance_reviews` (`status`), `staff_change_log` (append-only, L301); eventos `staff.assignment_changed.v1`, `coverage.gap_detected.v1`, `staff.agent_suspended.v1`, `staff.agent_revoked.v1`.

## 3. Conflitos de controle

Cada conflito identifica quem tem o poder e quem deveria verificar. Os conflitos com (a)–(n) são os da análise; os demais foram numerados ao longo deste mapa.

| ID | Módulo(s) | Conflito | Por que importa | Controle sugerido (prevenção/detecção) |
| --- | --- | --- | --- | --- |
| C-1 | M24 | Admin PH cadastra fornecedor e aprova OC (até umbral 1) e submete; director cria OC e fecha. | Fornecedor criado por quem compra e aprova. | Separar cadastro de fornecedor (admin) e aprovação de OC (director/consejo); alerta de `vendor` criado e aprovado pela mesma pessoa. |
| C-2 | M13 | Contador emite FE e também anula com nota de crédito, com aprovação só do admin PH. | Emissor pode apagar o rasto fiscal. | Anulação exige papel diferente do emissor e `revisor_fiscal` ciente; motivo e trilha. |
| C-3 | M8 | Contador aplica pago e reverte sem dupla aprovação. | Reverso sem segunda assinatura. | Reverso com aprovação de papel distinto e motivo obrigatório (RN-3). |
| C-4 | M9 × M31 | Titular Wompi: NIT da copropiedad (judge D1) × conta da administradora (produto M31, l.306). | Administradora pode receber os fundos do condomínio. | Decisão de titular antes de produção; conta vinculada à copropiedad; alerta na troca de administradora. |
| C-5 | M30 × M29 | Admin PH cria ficha de parceiro e aprova; anunciante pode ser admin PH (M29 L217); fee via M9 sem controle de quem aprova. | Publicidade ou parceria aprovada por quem lucra. | Segunda aprovação (consejo) quando há relação; registro de conflito em M34. |
| C-6 | M49 | `accountant` carrega (L59) e aprova (L60) o mesmo relatório; regra da L66 diz o contrário. | Relatório de vendas aprovado por quem o carregou. | Corrigir a matriz; T-8 deve cobrir `accountant`; carga e aprovação por pessoas distintas. |
| C-7 | M32 | Admin PH compõe e publica rendición (L200) e define pesos da licitação e publica (L204–205). | Quem define processo e pesos é quem publica. | Pesos gravados por consejo ou comissão antes da abertura; publicação com papel distinto. |
| C-8 | M45 × M35 | Tesorero registra movimento e vê sub-ledger, sem segregação de registro × conciliação. | Fundo movimentado e conciliado pela mesma pessoa. | Conciliação por papel distinto (M35); tesorero não concilia o que registra. |
| C-9 | M46 | Secretario redige acta e a envia para firma sem validação prévia de outro papel. | Acta alterada antes da firma. | Revisão de acta por presidente ou revisor fiscal antes do envio (M36). |
| C-10 | M50 | Admin PH registra leitura de medidor, fecha período de receita e gera título (L118–119). | Mede, fecha e cobra. | Leitura por `staff`; fechamento e título por papel distinto; medição imutável (RN-4). |
| C-11 | M51 | Admin PH cria contrato, ativa, gera cargo mensal e registra receita (L59–61, L235). | Locação sem aprovação e cobrança sem segregação. | Ativação exige aprovação do consejo (RN-3) e registro de receita por `accountant`, não pelo admin. |
| C-12 | M52 | Admin PH cadastra staff, assina assignação e cria e fecha avaliação; edita supervisor e role. | Pessoal e avaliação sob a mesma mão. | Segundo aprovador de RH; avaliação fechada por papel distinto do cadastro. |
| C-13 | M26 | Comissão de corretaje: intermediário, conjunto ou GestiaPH, sem destinatário definido (D-2). | Comissão sem dono pode ser paga a quem decide a apólice. | Decisão D-2 antes de implementação; comissão registrada em M34 com declaração de conflito. |
| C-14 | M31 | Saliente e entrante com co-visibilidade durante a janela (D-3). | Saliente lê dados depois do corte. | Janela de leitura definida; saliente sem escrita após corte (RN-5). |
| C-15 | M28 | Validação de licença por `staff` único, humano (C-2 "página amarela"). | Licença falsa passa por uma pessoa só. | Dupla verificação por documento (M16) e `verified_doc`. |
| C-16 | M39 | RH registra exceção e aprova HE (M36) sem definição de quem aprova. | HE sem pré-aprovação. | `OvertimePreApproval` aprovado por papel distinto do registrador. |
| C-17 | M29 | Director cria e pausa campanha. | Campanha criada e encerrada pela mesma pessoa. | Pausa por papel distinto; `campaign_approvals` imutável. |

Nota: C-1 a C-17 são numeração deste mapa. A análise original usou (a)–(n); a correspondência é: (a)=C-1, (b)=C-2, (c)=C-3, (d)=C-4, (e)=C-5, (f)=C-17, (g)=C-13, (h)=C-8, (i)=C-9, (j)=C-15, (k)=C-14, (l)=C-7, (m)=C-6, (n)=C-12.

## 4. Fontes de dados para o agente de cruzamento

- **Tabelas planejadas (domínio):** `billing_charges`, `ledger_allocations`, `payment_intents`, `payment_webhook_events`, `payment_settlements`, `journal_entry`, `accounting_period`, `fiscal_document_event`, `vendors`, `purchase_orders`, `approval_thresholds`, `policies`, `claims`, `insurance_commissions`, `management_company_license`, `license_document`, `directory_intent`, `advertisers`, `campaigns`, `campaign_approvals`, `partner_listings`, `partner_moderation_decision`, `migration_admin_request`, `migration_consent`, `accountability_period`, `procurement_process`, `bid`, `bid_evaluation`, `fund_movements`, `concession_contracts`, `sales_reports`, `liquidations`, `infra_contracts`, `meter_readings`, `leasable_spaces`, `lease_agreements`, `lease_revenue_entries`, `staff_members`, `staff_assignments`, `performance_reviews`, `staff_change_log`.
- **Controle transversal:** `audit_log` (M34; `prev_hash`; planejado, não existe). Conciliação (M35). Aprovações (M36; `ApprovalRecord` fixture, `module_ref` M36|M32|M10).
- **Eventos:** `payment.intent.approved` (M9, D-9), `payment.settled`, `billing.*`, `policy.*`, `claim.*`, `commission.recorded`, `ads.campaign.approved.v1`, `accountability.period.published`, `procurement.bid.opened`, `procurement.awarded`, `infra.period.closed`, `lease_revenue.posted.v1`, `staff.assignment_changed.v1`, `staff.agent_suspended.v1`, `staff.agent_revoked.v1`, `admin_transfer.*`.
- **Regras de cruzamento sugeridas (padrão de sinal, não técnica):**
  1. Mesma identidade em duas etapas de um mesmo fluxo (cadastro × aprovação; emissão × anulação; carga × aprovação; medição × fechamento × título; ativação × cargo × receita).
  2. Mudança de titular, de administradora ou de conta sem consentimento ou ata registrada.
  3. Pagamento ou reverso sem `Idempotency-Key`, ou com valor divergente do intent.
  4. Comissão, fee ou receita sem destino ou sem contrato vigente.
  5. Staff ou fornecedor com documento duplicado entre conjuntos.
  6. Licença, apólice ou competência vencida em uso.
  7. Conflito declarado por pessoa que pontuou ou aprovou.

## 5. Lacunas de fonte e de código

- **Código:** nenhum controle de M8–M52 implementado. Não há tabela de domínio, rota de escrita ou RBAC de cartera, ads, parceiros, seguros, locação, pessoal ou licitação. Migrações `apps/api/db/migrations/0000_better_auth_core.sql` e `0001_tenant_rls.sql` não têm tabelas de domínio.
- **Papéis faltantes:** `purchasing`, `accountant_reviewer`, papel de seguros, de campanha, administradora saliente e entrante, validação documental, comissão de licitação, concesiones, `vigilancia`, `supervisor_seguridad`, `jefe_mantenimiento`, `administrativo_conjunto`, role de agente.
- **Auditoria:** sem `audit_log` com `prev_hash` (M34); sem WORM (decisão CTO).
- **Gates:** G-TENANT (en progreso em `critico-consolidado.md:25`, abierto em `:327` — conflito); G-PAY (`:32`, `:87`); G-FISC (`:31`, `:86`); G-LEGAL-MKT (`:27`, `:82`); G-LEGAL-ASM (`:29`, `:84`); G-COMPLIANCE-AUDIT (`:79`); G-DPA-BIO (`:71`); G-AGENT-OPS (conflito aberto em `cluster-agentes-integracoes.md:13`). D-13 pede decisão do CEO sobre os dois estados.
- **Fonte de dados externa:** operadora de concesiones (v2 via adaptador, D-9) e declaração de faturamento de operador (M50, R-1) não têm fonte verificável no mapa.
- **Leituras incompletas:** M49 L404–880, M51 L441+ (se houver), M52 L423–572.

## 5A. Base de conhecimento compartilhada

Escopo: o módulo anti-fraude é usado por todos os tenants e serve de base de conhecimento para os agentes. Esta seção separa o que pode ser global, o que é estritamente por tenant, o que só sai por agregação, e as regras de leitura e escrita. Identificadores desta seção: decisões `D-KB-n` e perguntas `Q-KB-n`, para não colidir com os D-n e Q-n das specs.

### 5A.1 O que pode ser global

- Tipologias de risco e padrões agrupados (seção 2 deste mapa), sem nome de tenant, pessoa ou fornecedor.
- Sinais de alerta definidos como regra (seção 4, regras 1 a 7), sem valores de tenant.
- Regras e controles especificados (RN-n das specs) como catálogo, com a referência à spec.
- Casos públicos com fonte (URL, data, veículo ou órgão, decisão). Pessoa física acusada não é nomeada; usar "administradora X (ciudad, año)". Só "condenado" ou "acusado" quando a fonte disser. Casos do Brasil ficam fora do produto.
- Checklists de controle (programas LEY675-GOV, LEY675-FIN, HABEAS-1581, DIAN-OPS, CONTRATACION da M34).
- Não entra no global: dado de residente, dado de pessoal, dado de contraparte, valor de pagamento, identificador de tenant, NIT.
- Risco: um caso público descrito com cidade, ano e valor pode identificar um conjunto. Publicar caso só depois de revisão de Legal (D-KB-2).

### 5A.2 O que fica estritamente por tenant

- Pagamentos e conciliação: `payment_intents`, `payment_webhook_events`, `payment_settlements`, `journal_entry`, `accounting_period`, `fund_movements`.
- Fornecedores e compras: `vendors` (tax_id), `purchase_orders`, `approval_thresholds`, `procurement_process`, `bid`, `bid_evaluation`.
- Contratos: `concession_contracts`, `infra_contracts`, `lease_agreements`, `policies`, `claims`, `insurance_commissions`.
- Pessoal: `staff_members`, `staff_assignments`, `staff_competencies`, `performance_reviews`, `staff_documents`, `TimeEntry`, `AttendanceException`.
- Alertas abertos e decisões: alertas de `policy_alerts`, `partner_moderation_decision`, `campaign_approvals`, declarações de conflito, `ApprovalRecord` (M36).
- Consentimentos de troca de administradora (`migration_consent`) e `inventory_export`.
- `audit_log` do tenant (M34).
- Regra: nenhum desses dados entra em base global, em embedding compartilhado ou em log de outro tenant.

### 5A.3 O que exige agregação ou anonimização antes de sair do tenant

Agregados candidatos: benchmark de preço por tipo de serviço, taxa de aprovação de licitações, aging de cobrança por faixa, frequência de cada tipologia de alerta, incidência de sinais por faixa de tamanho de conjunto.

Regras propostas (decisão para CTO e Legal):

- R-A1: célula publicada só com k tenants distintos. Proposta: k ≥ 5 (D-KB-3).
- R-A2: célula publicada só com n transações mínimas. Proposta: n ≥ 10 (D-KB-3).
- R-A3: nunca publicar min, max ou valor único de célula; usar percentis com supressão de cauda ou ruído (técnica por D-KB-4).
- R-A4: fornecedor nunca aparece em agregado por `tax_id`, nem por hash de `tax_id`. Hash de NIT é reversível por força bruta, porque o espaço de NIT é pequeno. Usar código de categoria de serviço.
- R-A5: alerta recorrente sai só como contagem por tipologia e faixa de período, com atraso mínimo (proposta: 90 dias), sem `tenant_id`, `coproperty_id` ou cidade quando a célula for pequena.
- R-A6: sem consulta por tenant individual sobre agregado; limite de consultas por agente e registro em `audit_log`.

Risco de re-identificação:

- Conjunto pequeno + categoria + período identificam um tenant mesmo sem nome.
- Duas consultas quase iguais, com um filtro a mais, revelam um valor de tenant por diferença. Mitigação: R-A6 e ruído (D-KB-4).
- Fornecedor único numa cidade é identificável pelo tipo de serviço. Mitigação: R-A1 e R-A4.
- Ley 1581: não há parecer se dado agregado é dado pessoal. Tratar como dado pessoal até parecer. `[PENDENTE-ASESOR]` Q-KB-1.

### 5A.4 Isolamento e Ley 1581

- G-TENANT (`docs/programa/critico-consolidado.md`): `en progreso` em :25, :80, :109 e :127; `abierto` em :327. Os dois estados coexistem no mesmo documento; ver D-13 da M51. Em :109 o job `tenant-rls` existe em `.github/workflows/ci.yml:63`, mas RLS de domínio e prefixo Redis/MQTT estão pendentes.
- Base real: RLS base em `apps/api/src/tenant/rls.ts:11-46`; `apps/api/db/migrations/0001_tenant_rls.sql` sem tabelas de domínio. Nenhuma tabela de domínio tem RLS aplicada.
- Controles exigidos antes de qualquer uso compartilhado:
  1. Conhecimento global em schema separado, sem `coproperty_id` nem FK para tenant.
  2. Leitura de tenant sempre por `coproperty_id` da sessão (ADR-001), nunca do body.
  3. Agregados gerados por job com papel de leitura agregada, sem acesso às tabelas brutas.
  4. Teste de fuga: nenhum agregado publicado contém `tenant_id`, `coproperty_id`, NIT ou nome.
  5. Publicação de conteúdo global com revisão humana.
- Ley 1581 (dados de residente, pessoal e contraparte): `[PENDENTE-ASESOR]` Q-9 (M51, M26), Q-1 (M52), Q-KB-1 (agregado é dado pessoal?), Q-KB-2 (base legal para usar dados de um tenant em benchmark de outro), Q-KB-3 (papel de controlador ou encargado: copropiedad ou administradora).

### 5A.5 O que o agente lê e o que pode escrever (ADR-019)

Regra geral: o agente segue as mesmas regras de um funcionário, com cargo, permissões e segregação de funções. Ele não tem acesso que o cargo humano equivalente não teria.

- Lê do global: tipologias, sinais, regras, checklists, casos públicos e agregados que passaram por R-A1 a R-A6.
- Lê do tenant: só os dados do tenant da sessão, com o papel do agente. Sem leitura de M8, M13, M22 e M24 pelo agente de conhecimento (mesmo mandato que M52 §4.4).
- Escreve no global: não diretamente. Propõe conteúdo e o conteúdo passa por revisão: CPO (texto de tipologia), Legal (caso público), CTO (regra técnica e agregado). Publicação só depois da aprovação humana.
- Escreve no tenant: só por fluxo aprovado. O agente que cria um alerta não o aprova (equivalente a M52 RN-15). Bloqueio, suspensão ou pagamento exigem decisão humana (HUMAN_ONLY).
- Agente de cruzamento: lê o tenant, escreve alerta no tenant, nunca no global. Agregado sai só pelo job de agregação.
- Registro: toda leitura de agregado e toda escrita do agente vão para `audit_log` (M34), planejado.

### 5A.6 Decisões (D-KB-n)

| ID | Decisão | Dono | Estado |
| --- | --- | --- | --- |
| D-KB-1 | Escrita de agente no global é proibida; só proposta com aprovação humana. | CEO + CTO | pendente |
| D-KB-2 | Quem revisa caso público antes de publicar (Legal) e quem revisa tipologia (CPO). | CPO + Legal | pendente |
| D-KB-3 | Valores de k (tenants) e n (transações) por célula. Proposta: k ≥ 5, n ≥ 10. | CTO + Legal | pendente |
| D-KB-4 | Técnica de proteção: supressão de cauda, ruído diferencial ou ambos. | CTO | pendente |
| D-KB-5 | Atraso mínimo para alerta recorrente agregado (proposta 90 dias). | CPO + Legal | pendente |
| D-KB-6 | Papel de agregação: job com leitura agregada, sem acesso às tabelas brutas. | CTO | pendente |
| D-KB-7 | Estado de G-TENANT (`en progreso` × `abierto`) antes de qualquer uso compartilhado. | CTO | pendente |
| D-KB-8 | Retenção de agregados e de caso público; quem remove. | Legal + CTO | pendente |
| D-KB-9 | Agente pode fechar alerta do tenant ou só propor fechamento? | CEO + CPO | pendente |
| D-KB-10 | Uso de dados de um tenant em benchmark de outro (finalidade e opt-in). | Legal + CEO | pendente |

### 5A.7 Perguntas para o asesor (Q-KB-n)

- Q-KB-1: agregado com k e n mínimos é dado pessoal sob Ley 1581? `[PENDENTE-ASESOR]`
- Q-KB-2: base legal para usar dados de um tenant em benchmark de outro tenant. `[PENDENTE-ASESOR]`
- Q-KB-3: papel de controlador e encargado entre copropiedad, administradora e GestiaPH no conhecimento compartilhado. `[PENDENTE-ASESOR]`


## 6. Pontos [PENDENTE-ASESOR]

Os itens abaixo dependem de asesor jurídico (lei penal, PH/Ley 675, Ley 1581, consumidor, tributário). Não são parecer.

- **Q-1** (M51, M13): receitas de bens comuns entram no fundo ordinário e reduzem a cuota? (Ley 675). Antes de fechar destino (D-3).
- **Q-2** (M50, M32): alçada de contrato de bem comum (regimento) e limiar de licitação (`UM_LICITACION`, `UM_MENOR`).
- **Q-3** (M51): aplicação de rendimentos de fundos de reserva.
- **Q-4** (M51): forma, registro, prazos e rescisão de contrato de bem comum.
- **Q-5** (M51, M30): quais espaços são comuns; limiar de queixas para suspensão de parceiro.
- **Q-6** (M51, M31): quem aprova locação de bem comum e acima de qual valor.
- **Q-7** (M51): tributos sobre arriendo e factura ao arrendatário (G-FISC).
- **Q-8** (M51): base do percentual sobre faturamento (5%–15%).
- **Q-9** (M51, M26): retenção e base legal dos dados de contraparte (Ley 1581).
- **Q-10** (M51): cargo por `counterparty_id` no M8.
- **Q-11** (M51): autorização de terceiro não residente.
- **M9:** RN-10 (reverso por contador; `TESORERO_CONSEJO` divergente), Q-4/Q-5.
- **M39:** [PENDENTE-ASESOR] jornada, HE, festivos, Ley 2101 (motor G-RH-TIME-ENGINE).
- **M52:** Q-1 (Ley 1581 de colaborador), Q-2 (habilitação de vigilancia), Q-4 (SST), Q-5 (avaliação e dados de desempenho), Q-8 (base do agente como colaborador).
- **M26:** D-J1 (CO) pendente CEO; RN-6 copy aprovado por Legal.
- **M32:** D-J1 (CO) pendente CEO; RN-4 limiares.

## 7. Link check

Referências a arquivos locais usadas neste documento (relativas a `docs/programa/`):

- `../specs/modulos/M8-cartera.md`, `M9-pagos-en-linea.md`, `M13-fiscal-contabilidad.md`, `M24-proveedores.md`, `M26-seguros.md`, `M28-directorio-administradoras.md`, `M29-ads.md`, `M30-parceiros.md`, `M31-cambio-administradora.md`, `M32-rendicion-licitaciones.md`, `M34-compliance.md`, `M39-asistencia.md`, `M45-tesoreria-consejo.md`, `M46-secretaria-asamblea.md`, `M49-concesiones-autoservicio.md`, `M50-infraestructura-energia-telecom.md`, `M51-locacion-espacios-ociosos.md`, `M52-equipo-operativo.md`.
- `critico-consolidado.md` (`docs/programa/critico-consolidado.md`), `cluster-agentes-integracoes.md` (conflito G-AGENT-OPS), `judge-avaliacao-decisoes.md` (D1), `modulo-gestion-energia-utilities.md`, `docs/product/modulo-cambio-administradora.md`.

A verificação de existência dos nomes de arquivo acima foi feita por glob (`docs/specs/modulos/`) e leitura direta. Os caminhos de código (`apps/api/...`) são referências textuais, não links.
