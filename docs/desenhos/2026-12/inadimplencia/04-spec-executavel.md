# GestiaPH — Inadimplência (gestão de mora): spec executável, anexo 04

> **AUDITORIA-C (2026-12-12):** D21 (SAC canal único) não estava aplicada neste documento: todo contato residente↔condomínio e condomínio↔administradora passa pelo SAC no app; todo contato de saída do condomínio gera registro no SAC antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. Avisos/escalonamentos/chat descritos aqui devem nascer como registro SAC, não como canal paralelo.


**Assinatura:** Arquiteto C + Banco de dados C + Design Patterns C, sob a Lume (centro).
**Data:** 2026-12-12 · **Anexo 04** da frente de inadimplência.
**Base lida e reconciliada:** `01-estado-atual-clone.md` (0 tabelas de cartera;
M8 domínio órfão com aging/`lateInterest`/`allocatePayment`/`planDunning`;
M9 Wompi desligado; M54 = `contact-window` puro órfão; M58/M22 só proposta/spec),
`02-marco-legal-desenho-sensivel.md` (Ley 675 art. 30/48, Ley 2300, Ley 1581,
Ley 1266, prescrição 5+5, anatocismo proibido, essenciais intocáveis),
`03-desenho-funcional-jornada.md` (estágios E0–E8, sobrepostos acordo/disputa/
hardship, bandas A/B/C, anti-padrões), `../cobranca/03-spec-executavel.md`
(18 tabelas + `payment_intents` estendida — **reusadas aqui, delta marcado**),
`../blueprint/06-backlog-ondas.md` (B1.3 cartera, B1.4 recaudo,
B1.5 cobrança Ley 2300, B2.2 jurídico).
**Regras vigentes:** sem módulo novo · RLS regra C `TO gestiaph_app` + FORCE RLS ·
dinheiro `bigint` centavos, cobrança em pesos inteiros · contratos Zod em
`packages/contracts` · seed es-CO idempotente · D6 Baileys (sem WhatsApp
oficial) · fila de migrations viva, **nenhum slot prometido**.

> **Números crus:** **0 módulo novo** (fatia nomeada de gestão de mora dentro de
> M8 dono + M9 + M54 régua + M22 jurídico; M58 absorvido como score interno
> explicável; M74 canal) · **26 tabelas novas + 5 estendidas** (delta sobre a
> spec de cobrança) · **32 contratos Zod** · **40 rotas** · **18 telas** em
> todos os contextos das partes (§5) · **39 testes nomeados** · **8 épicos E-MOR-1..8, ~23 sem-equipe**
> (corte vendável E-MOR-1..4 = 12 sem, Onda 1 dentro de B1.5 sobre B1.3/B1.4/B1.1;
> jurídico Onda 2 dentro de B2.2) · migration em **4 fatias** na fila viva ·
> **gate G-MOR** (advogado CO) antes de ativar qualquer consequência real.

> ⚠️ **Gate G-MOR (não bloqueia construir nem rodar em sombra/demo; bloqueia
> consequência real e vender validade legal):** aplicabilidade plena da
> Ley 2300 à cobrança PH, modalidade IBC, imputação, voto do moroso, restrição
> não-essencial em RPH concreto, repasse de honorários, forma/mérito do acordo,
> interrupção de prescrição, centrais de risco, papéis Ley 1581 e valor
> probatório do Baileys seguem `[VALIDAR ADVOGADO CO]` (anexo 02 §12). Cada
> consequência (restrição, carta prejurídica, título executivo, publicação
> interna, reporte a central) só ativa por tenant com registro de gate +
> fundamento RPH/assembleia (§8.3). Nenhum percentual/prazo legal é constante
> no código: é parâmetro versionado com fonte.

---

## 0. Decisão de arquitetura em uma página

1. **Sem módulo novo, um dono.** M8 Cartera é dono da dívida (charge, ledger,
   aging, juros, acordo, paz y salvo, provisão/castigo). M54 é a régua
   (política, autorização de canal, template aprovado, log de contato com
   travas Ley 2300). M9 recebe (intent com finalidade `acuerdo` já previsto na
   spec de cobrança). M22 é o expediente jurídico sobre o mesmo caso. M58 não
   vira módulo: é uma função pura de priorização com snapshot explicável dentro
   de M8. M74 entrega; quem decide se pode contactar é M54, antes do canal.
2. **Estágio derivado, sobreposto persistido.** E0–E4 derivam do charge vencido
   mais antigo + saldo (função pura sobre o ledger da cobrança); ninguém marca
   residente como moroso. O que persiste é o **caso** (`collection_case`) e os
   sobrepostos com decisão humana: promessa, acordo, contestação, hardship,
   restrição, prejurídico/jurídico, castigo. Sobreposto pausa/desvia a régua
   sem apagar histórico (anexo 03 §0.3).
3. **A lei vira invariante de banco, não `if` de handler.** Juros acima do teto
   parametrizado, contato `sent` fora da janela Ley 2300, acordo ativo sem
   aprovação humana e castigo que extingue dívida são **impossíveis de gravar**
   (CHECK/trigger/grant, §3.3). Handler bugado ou agente apressado bate no banco.
4. **Um só ledger.** Mora, acordo, contestação e jurídico leem/escrevem o
   `billing_charge` + `payment_allocation` + `interest_accrual` da spec de
   cobrança. Acordo não cria dívida paralela: congela snapshot dos charges
   (`payment_agreement_charge`) e as parcelas são baixadas por allocation.
   Castigo é decisão contábil sobre o mesmo saldo — o saldo de cobrança
   continua existindo para paz y salvo e venda.
5. **Anti-exposição por construção.** Não existe tabela, coluna, view, rota ou
   tela de lista pública/ranking de devedores (§3.3, invariante I-MOR-5).
   Consejo vê agregado; a relação nominal obrigatória de convocatória/ata
   (Ley 675 arts. 30/39) é consulta autenticada de M10 sobre o ledger, com
   audit — não é uma lista persistida nem exportável por padrão. Portería não
   tem o dado no contexto (não é permissão desligada: a rota não existe).
6. **Dinheiro, punição e ato jurídico nunca automáticos** (bandas A/B/C do
   anexo 03 §7): sistema calcula/lembra/prepara (A); acordo dentro da política
   e contestação são B; desconto de juros, restrição, hardship, prejurídico,
   jurídico, castigo, paz y salvo e reporte a central são C. Silêncio nunca
   aprova nada — exceto contestação sem decisão no prazo, que se resolve **a
   favor do residente** (anexo 03 §4.1).

### 0.1 Reconciliações entre os anexos (decisões desta spec)

| Conflito | Resolução |
|---|---|
| Régua do anexo 03 (dias úteis 8–18h, sáb 9–13h, 1/dia e 2/semana) × Ley 2300 do anexo 02 (seg–sex 7–19h, sáb 8–15h, domingo/feriado proibido, 1/dia e 1 canal/semana após contato direto) | Janela legal é o **teto duro** no trigger; a régua do produto é o **default mais estreito** na política versionada (configurável só para apertar, nunca além da lei). Contatos: máx. 1 `sent`/dia/unidade, máx. 2/semana, **1 canal/semana** — os dois anexos cabem sem afrouxar nenhum. |
| `late_interest_annual_bps` fixo na config de cobrança × teto mensal SFC (1,5×IBC, dez/2026 = 29,27% E.A. ≈ 2,16%/mês) | O campo da cobrança vira **taxa de assembleia** (opcional, só pode ser inferior); a taxa aplicada em cada accrual é `min(assembleia, teto_do_mês)` vinda de `jurisdiction_interest_rate` versionada com resolução SFC. Sem taxa do mês cadastrada, accrual não grava (fail-closed). |
| `lateInterest` do domínio M8 (bps/365 simples) × fórmula do anexo 02 (E.A.→mensal por raiz 12, pro-rata /30) | Um só cálculo canônico: mensal equivalente por raiz 12 gravado em ppm no accrual; pro-rata diária = mensal/30. Dividir E.A. por 12 é erro bloqueado por teste dourado. O domínio órfão é adaptado, não duplicado. |
| Imputação D-1 da cobrança (antiguidade; juros antes de capital) × anexo 02 §2.2 `[VALIDAR]` arts. 1653 ss. | Mantida como ordem default **configurável e registrada em cada allocation**; G-MOR valida. O essencial já é invariante: imputação visível linha a linha, nunca oculta. |
| Publicação interna permitida (art. 30) × «nunca exposição» do anexo 03 | Default **desligada**; ativável só com decisão de assembleia/RPH registrada + gate G-MOR + aviso prévio ao devedor (anexo 02 §3.3). Convocatória/ata (obrigatórias) são consulta autenticada, não publicação. Fora do conjunto: proibido sem exceção. |
| Score M58 proposta pós-piloto × segmentação do anexo 03 §2.3 | Absorvido já como função pura + snapshot explicável (sem coleta nova, só ledger), uso restrito a ordenar fila. Não é decisão, preço, restrição nem efeito sobre direito. |

## 1. Estado real e enquadramento

Clone verificado no anexo 01 (HEAD `176bc6ef`, journal até 0108): **0 tabelas**
de cartera/cobro, M8 domínio puro órfão (51 testes, 0 chamador), M9 com
`payment_intents`/`wompi_webhook_events` desligados nas duas pontas, M54 só
`contact-window.ts` órfão (19 testes), M22/M58 0 código, M74 sem spec/código de
envio. A spec de cobrança (anexo irmão) já desenha a base que esta spec
**pressupõe**: emissão, `billing_charge`, fatura, `interest_accrual`,
`payment`/`payment_allocation`, crédito, fundo, intent com unidade/fatura e
finalidade `acuerdo`. Esta spec é o delta de **mora**: o que acontece quando o
charge vence e não é pago, até acordo, jurídico ou castigo.

| Módulo | Papel nesta spec | Onda/épico |
|---|---|---|
| **M8 Cartera** (dono) | Caso, estágio/aging, juros com teto, promessa, acordo, contestação, hardship, paz y salvo, provisão/castigo, score interno | B1.5 (sobre B1.3) |
| **M54 Cobranza Ley 2300** | Política de régua, autorização de canal, template aprovado + lint, log de contato com travas, evidência | B1.5 |
| **M9 Pagos** | Intent/abono/parcela de acordo; webhook → allocation (circuito da cobrança §7.1) | B1.4 |
| **M22 Gestión jurídica** | Prejurídico, título executivo (art. 48), expediente, engagement do profissional classe condomínio, marcos, honorários | B2.2 |
| **M58 Score** (absorvido) | Snapshot explicável de recuperabilidade p/ ordenar fila; sem módulo, sem tela própria | B1.5 |
| **M74 Notificaciones** | Entrega in-app/push/email/WhatsApp Baileys opt-in (D6), recibo; consome decisão do M54 | B1.1 |
| **M34 Audit / M36 Aprovações** | Trilha de leitura nominal, decisão humana e exportação; alçadas de acordo/castigo | B0.6/B1.7 |
| **M10 Assembleia** | Relação de mora p/ convocatória/ata (consulta), sinal privado à mesa sobre voto | B1.6 |
| **M13 Contábil / M35 Conciliação** | Consome eventos p/ provisão/deterioro e journal; castigo contábil | B2.1 |
| **M7 Reservas / M25 Convivência** | Aplica restrição não-essencial aprovada na reserva (nunca na portería); multa só via devido processo | B1.9/B2.3 |

## 2. Princípios e invariantes (testáveis)

- **I-MOR-1 — Teto parametrizado.** Taxa aplicada ≤ `min(taxa_assembleia,
  1,5×IBC_do_mês)`; sem IBC do mês com fonte, não causa juros. Conversão
  E.A.→mensal por raiz 12; pro-rata /30; piso ao peso.
- **I-MOR-2 — Sem anatocismo.** Juros só sobre capital aberto de cada charge
  (ordinária/fundo/extraordinária; multa só se RPH expresso registrado).
  Nunca sobre juros, honorários ou saldo de acordo em dia/contestado/hardship.
- **I-MOR-3 — Contato só dentro da lei.** `sent` exige canal autorizado e não
  revogado, janela Ley 2300 (America/Bogota, feriados CO), 1/dia, 2/semana,
  1 canal/semana, template aprovado, destinatário devedor/co-devedor com
  título (nunca referência/vizinho/grupo) e nenhuma pausa vigente. Fora disso,
  só grava `blocked` — que é evidência, não contato.
- **I-MOR-4 — Humano decide consequência.** Acordo ativo, desconto/isenção de
  juros, restrição, hardship, prejurídico, jurídico, castigo/condonação, paz y
  salvo e reporte a central exigem `approved_by` humano com papel e fundamento
  registrados. Agente/serviço não aprova (banda B/C; C⊘ rotular pessoa).
- **I-MOR-5 — Anti-exposição.** Nenhuma tabela/coluna/view/rota de lista
  pública ou ranking; nominal só em fila de trabalho de quem cobra, caso do
  jurídico com engagement, própria dívida do residente e relação
  convocatória/ata autenticada — tudo com audit. Consejo = agregado.
- **I-MOR-6 — Essenciais intocáveis.** Restrição só de bem/serviço comum
  não-essencial enumerado, com RPH + devido processo + decisão humana. Acesso,
  garagem privada, citofonía, correspondência, água/luz/gás e voto (default)
  nunca são moeda de cobrança; integração de acesso nunca recebe flag de mora.
- **I-MOR-7 — Castigo ≠ perdão.** Write-off baixa ativo contra provisão e
  **não extingue** a dívida; condonação e cessão são decisões distintas, com
  alçada própria. Histórico nunca se apaga (append-only, sem DELETE).
- **I-MOR-8 — Prescrição visível e respeitada.** Semáforo por charge (5 anos
  executiva, +5 ordinária), interrupções registradas com evidência; cuota
  prescrita conhecida não se cobra como executiva sem revisão jurídica.
- **I-MOR-9 — Tenant e papel em tudo.** Toda tabela tenant-scoped com
  `coproperty_id`, FK composta, FORCE RLS `TO gestiaph_app`; L1 só conjuntos
  com vínculo ACTIVE; jurídico só casos do engagement; portería sem rota.
- **I-MOR-10 — Linguagem neutra.** UI/copy em es-CO sem `moroso` como
  identidade, sem ameaça, sem prazo falso, sempre com saída
  (pagar/contestar/acordar). Template fora do lint não salva.

## 3. Modelo de dados — 26 tabelas novas + 5 estendidas (delta da cobrança)

Convenções idênticas às da spec de cobrança §4 (sem exceção): `id uuid PK`,
`coproperty_id NOT NULL`, `country_code`, `created_at/by`,
`UNIQUE(id, coproperty_id)` p/ FK composta, **ENABLE + FORCE RLS**, policy
`"<tabela>_tenant_isolation" FOR ALL TO gestiaph_app` com GUC
`app.coproperty_id`, grant mínimo (ledgers/log/eventos: `SELECT, INSERT`).
Exceções declaradas: as 2 tabelas de jurisdição (1–2) são referência global
`country_code`-scoped, leitura p/ `gestiaph_app`, escrita só por processo de
plataforma auditado — nunca por tenant.

### 3.1 Tabelas novas

| # | Tabela | Dono | Colunas-chave / unicidade / CHECK |
|---|---|---|---|
| 1 | `jurisdiction_holiday` | M54 | `country_code, holiday_date, name_es_co, source_ref`; unique `(country_code, holiday_date)`. Calendário CO que o trigger Ley 2300 consulta |
| 2 | `jurisdiction_interest_rate` | M8 | `country_code, period_month (YYYY-MM), ibc_ea_bps, cap_ea_bps, resolution_ref, source_url, valid_from/to`; unique `(country_code, period_month)`; CHECK `cap_ea_bps ≤ ceil(1.5×ibc_ea_bps)` e `> 0`. Ex.: dez/2026 IBC 1951 bps → teto 2927 bps |
| 3 | `collection_policy_version` | M54 | vigência por período, `status (draft\|approved\|active\|superseded)`, janela do produto (dentro da lei), `max_contacts_per_day ≤ 1`, `max_contacts_per_week ≤ 2`, `max_channels_per_week ≤ 1`, limiares E3/E4/E5 (dias e nº cuotas), alçadas de acordo (parcelas/desconto por papel), `internal_publication_enabled` default `false` + `assembly_decision_ref`, `credit_bureau_enabled` default `false`, `gate_mor_ref`, `assembly_act_ref/approval_id`; unique parcial 1 ativa por período; CHECK janela ⊆ janela legal e publicação/central exigem fundamento não-vazio |
| 4 | `collection_contact_authorization` | M54 | `unit_id, party_user_id, party_kind (owner\|co_owner\|tenant\|guarantor), channel (in_app\|push\|email\|whatsapp\|sms\|phone\|letter), purpose (billing_reminder\|collection\|agreement), destination_ref` (ponteiro M74, sem número em claro aqui), `granted_at, grant_evidence_ref, revoked_at, revoke_source`; unique parcial 1 ativa por (unidade, pessoa, canal, finalidade). Sem linha ativa = sem canal |
| 5 | `collection_template_version` | M54 | `code, stage (E0..E5\|promise\|agreement\|dispute), channel, body_es_co, variables jsonb, contains_amount bool, lint_status, approved_by/at, version, active`; unique `(coproperty_id, code, version)`; CHECK template `whatsapp/sms` ⇒ `contains_amount = false` (D6: sem valor/documento, só link autenticado) |
| 6 | `collection_case` | M8 | `unit_id, status (open\|closed), overlay (none\|promise\|agreement\|dispute\|hardship\|prejuridico\|juridico\|written_off), owner_user_id, opened_at, closed_at, close_reason`; unique parcial 1 `open` por unidade. Estágio E0–E4 **não** é coluna: deriva do ledger |
| 7 | `collection_case_event` | M8/M22 | append-only: `case_id, kind (opened\|overlay_changed\|promise_made\|promise_broken\|agreement_signed\|agreement_broken\|dispute_opened\|dispute_decided\|hardship_started\|restriction_applied\|restriction_lifted\|prejuridico_approved\|legal_started\|legal_milestone\|writeoff_approved\|recovered\|closed), actor_kind (system\|human\|agent\|lawyer), actor_user_id, reason_es_co, payload jsonb, occurred_at`. Marcos jurídicos (demanda/mandamiento/embargo/sentencia/pago) são `legal_milestone` com `payload.milestone` |
| 8 | `collection_contact_log` | M54 | append-only: `case_id, unit_id, party_user_id, channel, template_version_id, policy_version_id, status (scheduled\|sent\|blocked\|delivered\|read\|replied\|failed\|opted_out), blocked_reason, actor_kind (system\|human\|lawyer), actor_user_id, m74_message_ref, scheduled_at, sent_at, outcome`; trigger §3.3 valida todo `sent` |
| 9 | `payment_promise` | M8 | `case_id, unit_id, amount_cents > 0, promised_date, status (active\|kept\|broken\|cancelled), confirmed_by_user_id` (residente confirma; silêncio não promete), `confirmed_at, resolved_at`; unique parcial 1 ativa por unidade |
| 10 | `payment_agreement` | M8 | `case_id, unit_id, status (draft\|pending_approval\|approved\|active\|completed\|broken\|cancelled), total_cents, capital_cents, interest_cents, fee_cents, down_payment_cents, installments_count, interest_benefit (suspended_while_current\|reduced\|maintained), discount_interest_cents ≥ 0, requested_by_kind (resident\|admin\|agent_proposal), created_by, approved_by, approved_at, approver_role, approval_basis_ref, signed_at, document_hash, hardship_plan_id, broken_at, completed_at`; CHECKs/trigger §3.3 (sem aprovação humana não ativa) |
| 11 | `payment_agreement_charge` | M8 | `agreement_id, charge_id, capital_snapshot_cents, interest_snapshot_cents, fee_snapshot_cents`; unique `(agreement_id, charge_id)`. Congela a discriminação na assinatura; charge em acordo ativo não causa juros novos (I-MOR-2) |
| 12 | `payment_agreement_installment` | M8 | `agreement_id, seq ≥ 1, due_date, amount_cents > 0, capital_cents, interest_cents, status (pending\|paid\|overdue\|cancelled)` derivado de allocation, `grace_until`; unique `(agreement_id, seq)`; CHECK soma das parcelas = total do acordo (trigger) |
| 13 | `debt_dispute` | M8 | `case_id, unit_id, charge_id` nulo = saldo, `contested_cents > 0, reason_code (unrecognized_charge\|payment_not_applied\|liquidation_error\|interest_error\|prescription\|other), description, evidence_refs jsonb, status (open\|in_review\|accepted\|rejected\|withdrawn), opened_by, opened_at, decision_due_at, decided_by, decided_at, decision_reason_es_co`; valor contestado pausa cobrança/juros/restrição/reporte |
| 14 | `hardship_plan` | M8 | `case_id, unit_id, category_code` amplo (`income_loss\|health\|family_emergency\|other` — sem detalhe sensível), `plan_kind (pause\|extended_agreement\|minimum_installment), pause_from/to, review_date, status (pending\|active\|completed\|revoked), approved_by/at, approval_basis_ref`; CHECK ativo exige aprovador humano e `review_date` |
| 15 | `restriction_decision` | M8 | `case_id, unit_id, restriction_kind (amenity_reservation\|social_hall\|gym\|pool\|sports_court\|visitor_parking)`, `rph_basis_ref, due_process_notice_at, defense_deadline_at, decided_by/at, starts_at, ends_at, lifted_at, lift_reason, status (proposed\|active\|lifted\|expired)`; CHECK enum **sem** essencial (acesso/citofonía/correspondência/serviço/voto não existem como valor) e ativa exige fundamento + devido processo vencido |
| 16 | `paz_y_salvo_certificate` | M8 | `unit_id, kind (clean\|with_agreement\|debt_statement), balance_snapshot_cents, agreement_id, issued_at, signed_by, valid_until, verification_hash, supersedes_id`; CHECK `clean ⇒ balance = 0`, `with_agreement ⇒ agreement_id NOT NULL e saldo = saldo do acordo`, `debt_statement ⇒ balance > 0`. QR verifica hash, não expõe saldo a terceiro |
| 17 | `collection_provision_snapshot` | M8/M13 | `period_month, unit_id, bucket (1_30\|31_60\|61_90\|91_180\|181_360\|over_360), balance_cents, provision_bps, provision_cents, policy_ref, computed_at, approved_by` (contador/consejo); unique `(coproperty_id, period_month, unit_id, bucket)`. Estimativa contábil, nunca desconto ao devedor |
| 18 | `collection_debt_decision` | M8 | `case_id, unit_id, kind (writeoff_accounting\|condonation\|cession_record), amount_cents > 0, provision_snapshot_ref, assembly_act_ref, approved_by/at, approver_role, accounting_entry_ref, counterparty_ref` (cessão), `debt_extinguished bool`; CHECK `writeoff_accounting ⇒ debt_extinguished = false`; `condonation/cession ⇒ assembly_act_ref NOT NULL`. Castigo não apaga dívida por construção |
| 19 | `collection_fee_ledger` | M22/M8 | append-only, três bolsos: `case_id, kind (contracted_fee\|pass_through\|court_costs), amount_cents` assinado, `basis_kind (rph_clause\|signed_agreement\|court_order\|contract_admin), basis_ref, professional_ref, status`; CHECK `pass_through ⇒ basis_kind ∈ (rph_clause, signed_agreement, court_order)`. Honorário nunca entra na base de juros nem no capital |
| 20 | `collection_prescription_event` | M8/M22 | append-only: `charge_id, unit_id, kind (written_request\|agreement_recognition\|demand_filed\|demand_notified\|payment_partial), occurred_at, evidence_ref, validated_by/at`; semáforo por charge = `due_date + 5 anos` (executiva) / `+10` (ordinária), reiniciado só por evento validado |
| 21 | `collection_legal_case` | M22 | `case_id, unit_id, phase (prejuridico\|juridico), engagement_ref` (profissional classe condomínio), `approved_by/at, approval_basis_ref, executive_title_id, court_name, radicado, filed_at, status (open\|settled\|judgment\|closed_unrecovered)`; CHECK `juridico ⇒ executive_title_id NOT NULL e aprovador humano`; em jurídico a régua persuasiva para (trigger do log) |
| 22 | `executive_title_certificate` | M22 | `legal_case_id, unit_id, total_cents, capital_cents, interest_cents, fee_cents, generated_by, signed_by` (administrador/representante legal), `signed_at, document_hash, supersedes_id`; certificado do art. 48, sem requisito adicional além dos anexos legais registrados |
| 23 | `executive_title_line` | M22 | `certificate_id, charge_id, period_month, kind, due_date, capital_cents, interest_cents, allocated_cents, balance_cents, rate_snapshot_ref`; unique `(certificate_id, charge_id)`; CHECK soma das linhas = total do certificado (trigger) e `balance ≥ 0` |
| 24 | `collection_score_snapshot` | M8 (M58) | `unit_id, computed_at, score 0..100, model_version, factors jsonb` (top-3 explicáveis, códigos de allowlist), `input_hash, expires_at`; CHECK score entre 0 e 100 e fatores ⊆ allowlist do modelo (sem atributo sensível/proxy). Leitura só fila de trabalho; consejo/residente/portería sem rota |
| 25 | `credit_bureau_consent` | M8 | `unit_id, party_user_id, operator_code, granted_at, evidence_ref, revoked_at`; autorização individual prévia expressa (Ley 1266 art. 8); RPH/assembleia não substituem |
| 26 | `credit_bureau_report_event` | M8 | append-only: `unit_id, consent_id, kind (pre_notice_1\|pre_notice_2\|reported\|updated\|removed\|corrected), amount_cents, sent_at, operator_ref`; trigger: `reported` exige consentimento ativo, política com central habilitada + gate, aviso prévio ≥ 20 dias corridos (2 avisos se ≤ 15% SMLMV), sem disputa/acordo em dia/hardship e mora ≤ 18 meses |

### 3.2 Tabelas estendidas (delta sobre a spec de cobrança — reusar, não duplicar)

| Tabela (cobrança) | Delta desta spec |
|---|---|
| `billing_config_version` | `late_interest_annual_bps` passa a ser **taxa de assembleia opcional** (`assembly_interest_ea_bps`, nulo = teto legal); ativação valida `≤ cap` do mês vigente ou recusa. `grace_days` mantido. Nenhuma outra coluna de mora aqui — régua vive em `collection_policy_version` |
| `billing_charge` | `+ interest_bearing bool` (default `true` p/ ordinária/fundo/extraordinária; `false` p/ multa salvo RPH expresso com `interest_basis_ref`), `+ interest_basis_ref`. Sem coluna de estágio/lista; aging e prescrição derivam de `due_date` + allocations + eventos |
| `interest_accrual` | `+ jurisdiction_rate_id, ibc_ea_bps, cap_ea_bps, applied_ea_bps, applied_monthly_ppm, cap_monthly_ppm, status (accrued\|paused_dispute\|paused_agreement\|paused_hardship\|paused_policy), pause_ref_id`; `amount_cents ≥ 0` (pausa grava 0 com motivo — prova de que não cobrou); CHECKs §3.3 |
| `payment_allocation` | `+ agreement_installment_id` nulo, `+ allocation_order_version` (ordem aplicada registrada); `kind` ganha `agreement_installment` e `condonation` (baixa por decisão, distinguível de dinheiro) |
| `payment_intents` (M9) | `purpose='acuerdo'` já previsto na cobrança; `+ agreement_installment_id, + promise_id` nulos, FK composta tenant. Link tokenizado recalcula valor no clique; detalhe só autenticado |

Reusadas **sem delta**: `billing_invoice/line`, `payment`, `unit_credit_ledger`,
`reserve_fund/movement` e demais tabelas da cobrança. Saldo, aging, estágio e
saldo de acordo são **derivados** (sem tabela de saldo, padrão I6 da cobrança);
índices `(coproperty_id, unit_id, due_date)` em charge,
`(unit_id, sent_at)` em contact_log, `(case_id, occurred_at)` em case_event.

### 3.3 Invariantes duras no banco (o coração desta spec)

1. **Juros nunca acima do teto parametrizado.** Trigger em `interest_accrual`:
   `applied_ea_bps ≤ cap_ea_bps = jurisdiction_interest_rate.cap_ea_bps` do
   `period_month`, `applied_ea_bps ≤ assembly_interest_ea_bps` quando houver,
   `applied_monthly_ppm = floor(((1+applied_ea_bps/10000)^(1/12)−1)×10^6)`
   (tolerância 1 ppm), `amount_cents ≤ floor(capital_base_cents ×
   applied_monthly_ppm × days / (10^6×30)) + 100` (piso ao peso) e
   `capital_base_cents ≤ charge.amount_cents − capital já imputado` com
   `charge.interest_bearing = true`. Accrual `paused_*` exige `amount = 0`.
   Sem linha de taxa do mês: INSERT recusado.
2. **Contato fora da janela Ley 2300 impossível de registrar como enviado.**
   Trigger `BEFORE INSERT/UPDATE` em `collection_contact_log` quando
   `status='sent'`: converte `sent_at` p/ America/Bogota e exige seg–sex
   7:00–19:00 ou sáb 8:00–15:00, fora de `jurisdiction_holiday`, dentro da
   janela mais estreita da política ativa; autorização ativa p/
   (unidade, pessoa, canal, finalidade) em `sent_at`; template aprovado e
   ativo; `party_kind ∈ (owner, co_owner, tenant, guarantor)` com título
   registrado; contagens do dia/semana/canal da unidade abaixo dos tetos da
   política (e dos tetos legais 1/2/1); nenhuma pausa vigente (acordo em dia,
   hardship ativo, promessa ativa, disputa sobre o saldo cobrado, jurídico com
   `actor_kind ≠ lawyer`). Violação ⇒ exceção; o chamador grava `blocked` com
   motivo. Fila do M74 **segura** e reavalia na entrega: vale o `sent_at` real,
   não o agendamento.
3. **Acordo sem aprovação humana impossível.** CHECKs + trigger de transição:
   `status='active'` exige `approved_by/at` com `approver_role ∈
   (admin_ph, director, consejo_*)`, `signed_at`, `document_hash`, entrada
   imputada (`payment_allocation` ≥ `down_payment_cents`) e soma das parcelas
   = total; `discount_interest_cents > 0`, `installments_count > 12` ou saldo
   > 12 cuotas exigem `approval_basis_ref` de consejo/assembleia conforme
   alçada da política; `approved_by ≠ created_by` quando quem criou é
   administradora/agente (residente pede, humano aprova; agente só propõe).
   Quebra não retroage: juros retomam da `broken_at` sobre capital restante —
   accrual com período anterior à quebra sobre saldo acordado é recusado pelo
   trigger de pausa.
4. **Nenhuma tabela/coluna de lista pública de devedores.** Gate de CI
   (schema lint): reprova tabela/view/coluna nova com padrão
   `public.*(debt|moros|delinquen)`, `(debt|moros).*public`, `ranking`,
   `is_public` em tabelas de cobrança, e rota sem autenticação que leia
   charge/case/score. Publicação interna (art. 30) não é tabela: é consulta
   autenticada gated por política + decisão de assembleia, com audit por
   leitura. Exportação nominal exige finalidade registrada (M34) e marca
   d'água; default é não exportar.
5. **Castigo não apaga dívida.** CHECK `writeoff ⇒ debt_extinguished=false`;
   grant sem `DELETE` em charge/allocation/accrual/case_event/contact_log;
   consulta de saldo de cobrança ignora write-off (só a visão contábil o
   exclui); `paz_y_salvo clean` lê o saldo de cobrança — unidade castigada com
   saldo não emite limpo. Pagamento espontâneo pós-castigo imputa normal e
   gera evento `recovered`. Só `condonation` aprovada em assembleia baixa via
   allocation `kind='condonation'` — visível, nunca silenciosa.
6. **Essencial e honorário fora do alcance.** Enum de restrição sem valor
   essencial (tabela 15); `pass_through` sem fundamento recusado (tabela 19);
   honorário fora da base de juros (invariante 1) e fora do saldo do residente
   até virar `pass_through` fundamentado ou costas judiciais.
7. **Score sem sensível e sem efeito.** Fatores fora da allowlist do
   `model_version` recusados; nenhuma rota de consejo/residente/portería/
   jurídico lê score; score não alimenta restrição, preço, desconto nem
   decisão de jurídico (só ordena fila — teste de contrato).

## 4. Motor executável (funções puras + jobs com trava)

Domínio em `apps/api/src/modules/cartera/domain/` (estende o órfão existente,
sem I/O, `bigint`, determinístico): `stage.ts`, `interest.ts` (adapta
`lateInterest`), `dunning-plan.ts` (estende `planDunning` + `contact-window`
do M54, reconciliando a duplicidade com M44 citada no anexo 01 §3.4 — uma só
implementação de janela, parametrizada por política/jurisdição),
`agreement.ts`, `score.ts`, `prescription.ts`. Handler só lê snapshot em
transação, chama o puro, grava com as travas do §3.3.

### 4.1 Estágio, aging e fila

- `deriveStage(charges, allocations, overlays, today)`: E0 prevención (charge
  emitido não vencido), E1 vencimiento (dia D), E2 mora temprana 1–30, E3 media
  31–90, E4 tardía 91–180, E5 prejurídico (overlay aprovado, >180d ou limiar
  da política), E6 jurídico (overlay), E7 acordo (overlay transversal), E8
  castigo (decisão contábil; estágio de cobrança continua derivando por trás).
  Pagamento parcial recalcula pela idade do vencido mais antigo restante —
  nunca «reseta» estágio com saldo vencido.
- Aging por charge e natureza: `corriente · 1–30 · 31–60 · 61–90 · 91–180 ·
  181–360 · >360`, juros como linha própria. Alimenta dashboard, provisão e
  semáforo de prescrição sem expor nome fora da fila.
- Fila de trabalho da administradora/administrador: casos abertos ordenados
  por score (§4.5) e idade, com próximo passo sugerido (banda A, sugestão sem
  efeito), dono humano nomeado a partir de E3 e alerta de contato humano
  vencido (>30d sem contato registrado em 15d). Segmentos operacionais do
  anexo 03 §2.2 são derivados diários, expiram sozinhos e nunca aparecem ao
  residente nem em documento externo.

### 4.2 Régua de contato (M54 sobre M74)

Job diário (America/Bogota) gera intenções a partir da política ativa e do
estágio: E0 D-5/D-1, E1 dia D, E2 D+1/D+7/D+15/D+25, E3 contato humano
D+35/D+45/D+60/D+75, E4 revisão D+95/notificação formal D+110, E5 carta
assinada. Cada intenção passa, **na entrega**, pelo avaliador puro
`evaluateContact(policy, authorizations, log, overlays, holidays, now)` →
`send | hold_until | blocked_reason`; só `send` chama o M74 e grava `sent`
(trigger revalida). Template aprovado com lint (sem nome de terceiro, ameaça,
prazo falso, valor em WhatsApp/SMS ou ausência de saída — pagar/contestar/
acordar). Ligação só humana a partir de E3, registrada no mesmo log. Baileys
(D6): opt-in por finalidade, 1:1, número da administradora/conjunto, sem
valor/documento, ritmo conservador, fallback in-app/email; prazo formal nunca
conta do «visto» do WhatsApp. Opt-out revoga o canal na hora
(`collection_contact_authorization.revoked_at`) sem bloquear extrato no app
nem notificação formal registrada.

### 4.3 Acordo, promessa, contestação, hardship

- **Simulação (A):** saldo discriminado hoje; cenários pagar hoje / abono /
  3-6-9-12 parcelas com entrada, datas, total mensal somando a cuota corriente
  e consequência da quebra. Simulação não obriga nem congela juros (>5 dias
  recalcula).
- **Regras default da política** (configuráveis por assembleia/consejo com piso
  do produto): entrada ≥10% (≥20% com promessa/acordo quebrado em 12m; ≥30%
  em E5/E6), prazo ≤6 padrão, 7–12 administrador, >12 consejo; parcela mínima
  ≥25% da cuota corriente; cuota corriente segue vencendo à parte; sem juros
  de financiamento e sem novos juros de mora sobre saldo acordado enquanto em
  dia (benefício condicional aprovado); pronto pago da cuota corriente
  mantido se paga no prazo. Desconto/isenção de juros: banda C, motivo e teto;
  capital ordinário/fundo só assembleia.
- **Ciclo:** pedido/proposta → aprovação humana por alçada → assinatura
  eletrônica (documento com saldo discriminado, benefício, cláusula de quebra
  e reconhecimento) → entrada imputada → `active`, régua pausa e lembretes
  viram de parcela (D-3/D-1/D, dentro da janela). Graça de 5 dias; quebra =
  parcela não paga após graça ou 2 em atraso → benefício cessa **da quebra**,
  sem retroagir, sem multa nova, saldo volta ao estágio real, novo acordo com
  entrada maior e aprovação reforçada. Cumprido → certificado no app; após
  12 meses al día sai da segmentação ativa.
- **Promessa:** só com confirmação do residente (data+valor); pausa contatos
  até data+2 dias; quebrada conta p/ segmentação e entrada maior, nunca multa.
- **Contestação:** abre da linha do extrato ou PQRS/email registrado; efeito
  imediato de pausa de cobrança/juros/restrição/reporte sobre o valor
  contestado (accrual `paused_dispute` = 0); evidência anexada automática
  (charge, liquidação, allocations); decisão humana em ≤10 dias úteis;
  silêncio da gestão = aceita no valor contestado (reversão compensatória);
  improcedente explica linha a linha sem juros retroativos do período de
  análise e sem punição por contestar. Erro sistêmico corrige em lote.
- **Hardship:** pedido discreto, categoria ampla, documento opcional (sem dado
  de saúde); plano banda C com prazo e revisão (pausa 1–3 meses de régua/juros,
  acordo estendido ou parcela mínima temporária); durante o plano, um canal e
  uma pessoa de referência, zero contato fora do combinado, nada nominal ao
  consejo/portería/vizinhos; cumprido não piora segmento nem score.

### 4.4 Prejurídico, jurídico, prescrição, provisão e castigo

- **E5 prejurídico:** aprovação humana (administrador + consejo conforme
  política) monta expediente digital (estado discriminado, log, promessas,
  acordos/quebras, contestações/decisões, atos de assembleia) com hash;
  carta assinada pelo administrador, prazo real 15–30 dias, oferta final de
  acordo. Requerimento escrito registrado como evento de prescrição só com
  prova de envio/recebimento validada (WhatsApp sozinho não basta).
- **E6 jurídico:** decisão humana gera `executive_title_certificate`
  discriminado quota a quota (art. 48) assinado pelo representante legal;
  engagement entrega o caso ao profissional classe condomínio, que vê **só**
  esse expediente e registra marcos; régua persuasiva para (só advogado
  contata, pelo processo). Recuperação entra pelo ledger com imputação
  normal; honorários nos três bolsos (§3.1 tabela 19), repasse só com
  fundamento. Insolvência/acordo de reorganização sinalizado pausa cobrança e
  exige revisão jurídica. Centrais de risco: desligado por padrão; ativar é
  checklist Ley 1266 completo (§3.3, tabela 26), nunca ameaça sem reporte real.
- **Prescrição:** semáforo por charge (verde <4 anos, âmbar 4–5, vermelho >5
  executiva/>10 total), fila de decisão antes de prescrever, interrupções só
  por evento validado. Produto não cobra como executiva cuota prescrita
  conhecida sem revisão jurídica, mesmo sabendo que prescrição se alega.
- **Provisão/deterioro:** snapshot mensal por bucket com política do contador
  (referência de desenho 10/25/50/75/100% por idade — calibrar, não é norma;
  grupo NIIF por tenant é decisão contábil). Juros de carteira duvidosa sem
  inflar receita conforme política registrada.
- **Castigo:** só com provisão prévia, gestão de cobro documentada e aprovação
  consejo/assembleia; baixa contábil contra provisão, dívida viva (I-MOR-7),
  recuperação posterior reativa e vira receita. Condonação e cessão são
  decisões separadas com acta; marketplace de venda de cartera **não** existe
  na v1 (só registro de cessão aprovada externamente com checklist).

### 4.5 Score interno explicável (M58 absorvido)

Função pura sobre o próprio ledger: idade do saldo, valor em cuotas,
pontualidade 12m, promessas cumpridas/quebradas, abonos recentes, acordo
anterior, canal válido → 0–100 (maior = mais recuperável sem jurídico em
90 dias) + top-3 fatores em linguagem operacional («promesa rota reciente»,
«abono parcial hace 10 días»). Sem coleta nova, sem atributo sensível/proxy,
sem dado de terceiro. Usos permitidos: ordenar fila, sugerir canal/horário,
dimensionar provisão. Proibidos: preço, desconto, restrição, exposição,
decisão automática de jurídico, qualquer efeito sobre direito. Snapshot
expira (recalculado diário) e só a fila de trabalho o lê.

## 5. Todas as partes do ecossistema — permissões, rotas e telas

Princípio permanente (Julio, 2026-12-12): **tudo analisado de todos os lados
das partes envolvidas; nenhuma parte é externa ao desenho.** A matriz de
partes é o anexo 05 (paralelo); esta seção é a tradução executável dela em
permissão/rota/tela. Regra geral: cada parte vê o **mínimo necessário ao seu
papel**, a dívida nominal só circula entre quem cobra, quem deve e quem
decide com fundamento — e quem é afetado pelo caixa (fornecedor, colaborador)
vê o próprio pagamento, nunca o devedor que o afetou.

### 5.1 Matriz de permissões por parte

| Parte | Vê | Faz | Nunca vê / nunca faz |
|---|---|---|---|
| **Devedor (copropietário em mora)** | Própria dívida discriminada (capital por natureza, juros com taxa/dias/base, allocations), acordo, contestação, hardship, paz y salvo, autorizações de canal | Pagar/abonar, simular/pedir acordo, prometer, contestar, pedir hardship, revogar canal | Dado de outra unidade, segmento, score, log interno, fila |
| **Copropietário em dia** | Própria conta al día, agregado do conjunto (% mora, aging por bucket, recuperação — sem nomes), relação convocatória/ata autenticada quando assembleia | Pagar, participar/votar, pedir paz y salvo | Lista nominal rotineira, score, quem deve quanto fora do ato de assembleia |
| **Copropietário não residente** | Idem copropietário (residente ou em mora), 100% remoto: extrato, acordo, paz y salvo, atos | Idem, com assinatura eletrônica e canal autorizado à distância | Ser cobrado via arrendatário/portería como recadeiro; perder direito por não residir |
| **Arrendatário/tenedor** | Só o que lhe é atribuído no período da locação registrada (cuotas do seu período se o contrato o põe a pagar, próprios pagamentos/abonos, contestação do próprio pagamento) | Pagar/abonar o atribuído, contestar pagamento próprio, autorizar canal próprio | Dívida histórica do proprietário, saldo total da unidade, prescrição/jurídico do dono, paz y salvo da unidade, ser reportado por dívida do dono (e vice-versa) |
| **Consejo** | **Agregado**: % mora, aging, recuperação, provisão, nº/saldo de acordos, custo de cobrança; detalhe nominal só p/ decisão específica com fundamento, acesso registrado e prazo | Aprovar política/alçadas, acordo fora da política, restrição, castigo/condonação (com assembleia quando exigido) | Lista nominal rotineira, score, log de contatos, dado de hardship |
| **Administrador del conjunto** | Caso completo das unidades do seu conjunto, régua, log, acordos, expedientes | Aprovar acordo na alçada, decidir contestação, assinar prejurídica/título/paz y salvo, propor restrição/castigo | Outros conjuntos; aprovar o que ele mesmo criou fora da alçada; contato fora da janela (banco bloqueia) |
| **Administradora L1** | Por conjunto (troca de contexto auditada): fila, caso, log, score com fatores; multi-conjunto só KPI agregado (%, días de cartera, semáforo) | Operar fila, contato humano, propor acordo, drill-down auditado | Cruzar dado pessoal entre conjuntos, exportar nominal sem finalidade, ver conjunto sem vínculo ACTIVE |
| **Contador** | Aging/provisão por bucket e unidade do conjunto do engagement, snapshots, castigos, honorários, eventos p/ journal | Propor política de provisão, confirmar lançamento contábil de castigo/recuperação | Contatar devedor, decidir acordo/restrição, score, log de contato |
| **Revisor fiscal** | Leitura: aging, provisão, castigos/condonações com acta, paz y salvo emitidos, trilha de aprovação | Emitir dictamen/observação sobre a carteira | Escrever/decidir qualquer ato de cobrança; dado de hardship |
| **Advogado de cobro (profissional classe condomínio)** | Só casos com engagement ativo: expediente, ledger discriminado, log, título, marcos, honorários do caso | Registrar marcos, honorários contratados, propor acordo judicial (aprovação humana do conjunto) | Carteira inteira, outros casos, score de quem não é caso, contato fora Ley 2300 |
| **Plataforma (GestiaPH L0)** | Agregado operacional sem nominal: conjuntos por estágio agregado, contatos bloqueados por motivo, gates, taxas/feriados de jurisdição | Publicar taxa IBC/feriados com fonte, operar gate, suporte sem drill-down financeiro | Saldo/nome de devedor, fatura de residente, score, exportar carteira de tenant |
| **Fornecedor afetado pelo caixa** | **Próprio pagamento**: fatura/OC, estado (programado/pago/atrasado), previsão e motivo genérico de liquidez do conjunto («recaudo del mes en curso») | Consultar estado, cobrar a copropiedad pelo canal contratual | Quem deve, % mora nominal, aging, qualquer dado de devedor — mora de vizinho não é explicação que ele recebe |
| **Colaborador afetado pelo caixa** | **Próprio pagamento**: salário/honorário, estado e previsão via empregador (administradora/empresa/conjunto conforme vínculo M52) | Consultar estado pelo canal do empregador | Idem fornecedor; nunca é usado como cobrador/recadeiro de dívida |
| **Portería/vigilância** | Nada de dívida | Nada de cobrança | Tudo: sem rota, sem campo de saldo, sem restringir acesso/visita/encomenda por mora |

Toda leitura nominal fora do fluxo normal e toda exportação geram audit M34
(quem, quando, unidade, finalidade). Papéis reais de `auth/roles.ts` +
engagements (contador/advogado/fornecedor) e vínculo de locação registrado;
papel novo só se B0.5 o criar — esta spec não inventa papel.

### 5.2 Contratos Zod — 32 schemas

Em `packages/contracts/src/finance.ts` (estende o da cobrança; dinheiro como
string de centavos no fio, erro `{error:{code,message_es_co}}`):
`collectionStageSchema`, `collectionPolicyVersionSchema`,
`createCollectionPolicySchema`, `contactAuthorizationSchema`,
`collectionTemplateSchema`, `collectionCaseSchema`,
`collectionQueueItemSchema`, `collectionContactLogSchema`,
`contactEvidenceReportSchema`, `paymentPromiseSchema`,
`agreementSimulationRequestSchema`, `agreementSimulationResultSchema`,
`paymentAgreementSchema`, `agreementInstallmentSchema`,
`debtDisputeSchema`, `createDebtDisputeSchema`, `hardshipPlanSchema`,
`restrictionDecisionSchema`, `pazYSalvoSchema`,
`provisionSnapshotSchema`, `debtDecisionSchema`,
`collectionFeeSchema`, `prescriptionStatusSchema`,
`legalCaseSchema`, `executiveTitleSchema`, `legalMilestoneSchema`,
`collectionScoreSchema`, `unitDelinquencyStatementSchema` (copropietário),
`tenantStatementSchema` (arrendatário, recorte do período),
`consejoDelinquencyDashboardSchema` (agregado, sem campo nominal — o schema
não tem onde pôr nome), `ownPaymentImpactSchema` (fornecedor/colaborador),
`platformCollectionOpsSchema` (agregado sem nominal) — **32**.
Schema de escrita exige aprovação/motivo/fundamento que a regra pede; Zod
recusa antes do banco, trigger é a segunda linha.

### 5.3 Rotas — 40, por contexto (tenant context + papel + audit nominal)

| Contexto | Rotas |
|---|---|
| Administradora L1 (4) | `GET /v1/collection/l1/summary` · `GET /v1/collection/l1/queue` · `GET /v1/collection/l1/cases/:id` (drill-down auditado) · `GET /v1/collection/l1/contact-evidence` (agregado Ley 2300) |
| Administrador del conjunto (12) | `GET/POST /v1/collection/policy` · `POST /v1/collection/policy/:id/activate` · `GET/POST /v1/collection/templates` · `GET /v1/collection/cases` · `GET /v1/collection/cases/:id` · `GET /v1/collection/cases/:id/contact-log` · `POST /v1/collection/agreements/:id/approve` · `POST /v1/collection/disputes/:id/decide` · `POST /v1/collection/hardship/:id/approve` · `POST /v1/collection/restrictions` · `POST /v1/collection/paz-y-salvo` |
| Copropietário — residente, não residente, em dia ou em mora (8) | `GET /v1/collection/my/statement` · `POST /v1/collection/my/agreement-simulations` · `POST /v1/collection/my/agreements` · `POST /v1/collection/my/agreements/:id/sign` · `POST /v1/collection/my/promises` · `POST /v1/collection/my/disputes` · `POST /v1/collection/my/hardship` · `GET/PUT /v1/collection/my/contact-authorizations` |
| Arrendatário (3) | `GET /v1/collection/tenant/statement` (recorte do período) · `POST /v1/collection/tenant/disputes` (pagamento próprio) · `GET/PUT /v1/collection/tenant/contact-authorizations` |
| Consejo agregado (3) | `GET /v1/collection/consejo/dashboard` · `GET /v1/collection/consejo/provision` · `GET /v1/collection/consejo/approvals` (decisão específica nominal só via aprovação com fundamento + audit) |
| Jurídico engagement (4) | `GET /v1/collection/legal/cases` · `GET /v1/collection/legal/cases/:id/expediente` · `POST /v1/collection/legal/cases/:id/milestones` · `POST /v1/collection/legal/cases/:id/fees` |
| Contador / revisor fiscal (3) | `GET /v1/collection/accounting/aging-provision` · `POST /v1/collection/accounting/provision-snapshots` (contador propõe; revisor só lê) · `POST /v1/collection/accounting/writeoffs/:id/confirm-entry` |
| Fornecedor / colaborador (1) | `GET /v1/collection/own-payment-impact` (só o próprio pagamento; resposta sem nenhum campo de devedor/mora nominal) |
| Plataforma (2) | `GET /v1/platform/collection/ops` (agregado) · `POST /v1/platform/jurisdiction/rates-holidays` (publica IBC/feriados com fonte, auditado) |

Total **40**. Pagamento/abono/parcela reusa M9 (`payment_intents` com
finalidade); paz y salvo do copropietário lê da rota do administrador após
assinatura e fica disponível em `my/statement`. Não existe rota de portería,
rota pública, nem rota de lista nominal p/ consejo/plataforma/fornecedor.
OpenAPI no mesmo PR de cada fatia.

### 5.4 Telas — 18, por contexto (copy es-CO, BFF por shell)

- **Administradora L1 (2):** semáforo multi-conjunto (% mora, días de cartera,
  variação 30d, alerta precoce com causa provável) e fila priorizada por
  score com caso completo e log — troca de conjunto auditada.
- **Administrador del conjunto (4):** carteira/aging e fila do conjunto; caso
  da unidade (extrato, régua, log, promessas, acordo, disputa, hardship sem
  detalhe sensível); aprovações (acordo/disputa/hardship/restrição) com pacote
  de evidência; política/templates com lint e evidência Ley 2300 exportável.
- **Copropietário (3):** «Mi cuenta» (saldo discriminado, juros explicados,
  pagar/abonar, paz y salvo), «Acuerdo de pago» (simulador, assinatura,
  parcelas, benefício e quebra claros) e «Ayuda y reclamos» (contestar linha,
  hardship discreto, canais autorizados/opt-out). Em dia e não residente usam
  as mesmas telas; em dia vê também o agregado do conjunto sem nomes.
- **Arrendatário (1):** «Mi período» — só cuotas/pagamentos do seu período,
  pagar e contestar pagamento próprio; sem saldo histórico do proprietário.
- **Consejo (2):** dashboard agregado (métricas do anexo 03 §5, sem ranking
  nem mapa que identifique unidade) e aprovações/provisão (decisão específica
  com fundamento quando nominal for indispensável).
- **Jurídico (2):** casos do engagement e expediente do caso (título
  discriminado, marcos, honorários nos três bolsos, prescrição).
- **Contador/revisor (1):** aging/provisão/castigo com export contábil e
  trilha de aprovação; revisor em leitura.
- **Fornecedor (1) e colaborador (1):** «Mi pago» — estado e previsão do
  próprio pagamento, motivo genérico de liquidez, canal de contato; nenhum
  dado de mora de terceiros.
- **Plataforma (1):** operação agregada (contatos bloqueados, gates, taxas
  IBC/feriados) sem drill-down nominal.
- **Portería: 0 telas** — o dado não existe naquele shell.

## 6. Seed demo es-CO idempotente — um conjunto em todos os estágios

Novo módulo `apps/api/src/db/seed/modules/delinquency.ts`, IDs estáveis,
`onConflictDoNothing`, roda 2× sem duplicar, datas **relativas a uma âncora**
(1º dia do mês corrente America/Bogota) para os estágios nunca apodrecerem.
Não toca CO_A/CO_B da cobrança (CO_B segue provando cross-tenant e estado sem
mora); cria **CO_E «Conjunto Residencial Demo Mora»** com política ativa
(régua default, publicação interna desligada, central desligada), taxas IBC
demo dos últimos 14 meses marcadas `source_ref='seed-demo'` (cap pela fórmula
1,5×IBC; dez/2026 real 1951→2927 bps quando a âncora cair nele), feriados CO
do ano, templates aprovados E0–E5 e 12 unidades com nomes neutros
(`Unidad 101`…`112`, nenhum rótulo de pessoa):

| Unidade | Estado semeado | Prova |
|---|---|---|
| 101 | E0 prevención, cuota a vencer, pronto pago disponível | lembrete sem cobrança |
| 102 | E1 vencimiento hoje | link recalculado |
| 103 | E2 mora temprana 12d; proprietário **não residente**, WhatsApp opt-in | contato 1:1 sem valor, gestão remota |
| 104 | E3 mora media 45d, promessa quebrada, contato humano registrado | fila/score, entrada maior em acordo futuro |
| 105 | E4 mora tardía 120d, notificação formal enviada | aging 91–180, provisão |
| 106 | E5 prejurídico aprovado, carta assinada, prazo correndo | expediente, honorário contratado sem repasse |
| 107 | E6 jurídico com engagement, título discriminado, charge de 61 meses | advogado só neste caso; semáforo prescrição âmbar/vermelho |
| 108 | E7 acordo vigente em dia (exemplo dourado anexo 03 §8: 3 cuotas de $400.000, juros $51.840 a 2,16%/mês, total $1.251.840 em 6×$208.640, 2 parcelas pagas) | régua pausada, paz y salvo com ressalva |
| 109 | E8 castigo contábil aprovado com provisão 100%, saldo vivo | castigo ≠ perdão; não emite paz limpo |
| 110 | Contestação aberta sobre 1 charge, accrual pausado = 0 | pausa de juros/cobrança do valor contestado |
| 111 | Hardship ativo aprovado, categoria ampla, revisão futura | zero contato fora do combinado |
| 112 | Em dia, com **arrendatário** registrado pagando o período e proprietário em dia | visões distintas dono × arrendatário; agregado sem nome |

Partes semeadas: administrador del conjunto, administradora L1 com vínculo
ACTIVE só em CO_E (+CO_A), consejo, contador e revisor fiscal (leitura),
advogado com engagement só no caso 107, fornecedor com fatura própria
«programada por liquidez» e colaborador com pagamento próprio em estado —
ambos **sem nenhum campo de devedor** na resposta, e usuário de portería que
recebe 403/sem rota em tudo de cobrança. Log de contatos com `sent` dentro da
janela e `blocked` fora dela (domingo, 2º contato no dia, canal revogado) como
evidência Ley 2300 demonstrável sem SQL manual.

## 7. Testes nomeados — 39 (aceite técnico mínimo por fatia)

- **T-JUROS-01 teto:** accrual com `applied > cap` do mês é recusado pelo
  banco; config com taxa de assembleia acima do teto não ativa.
- **T-JUROS-02 assembleia menor:** taxa de assembleia < teto é a aplicada e o
  snapshot guarda as duas.
- **T-JUROS-03 sem taxa do mês:** mês sem `jurisdiction_interest_rate` não
  causa juros (fail-closed), alerta operacional à plataforma.
- **T-JUROS-04 anatocismo:** juros só sobre capital aberto por charge; base
  com juros/honorário embutido é recusada; 12 meses de accrual fecham com o
  cálculo manual simples.
- **T-JUROS-05 conversão:** E.A.→mensal por raiz 12 (29,27% → ≈2,16%);
  dividir por 12 falha o caso dourado do anexo 03 §8 ($51.840).
- **T-JUROS-06 multa:** charge `multa` sem `interest_basis_ref` não causa
  juros de 1,5×IBC.
- **T-LEY2300-01 janela:** `sent` seg 06:59, seg 19:01, sáb 15:01 é recusado;
  seg 07:00/18:59 e sáb 08:00/14:59 grava (America/Bogota, inclusive com
  servidor em UTC).
- **T-LEY2300-02 domingo/feriado:** `sent` em domingo e em feriado CO
  semeado é recusado mesmo dentro do horário.
- **T-LEY2300-03 frequência:** 2º `sent` no dia, 3º na semana e 2º canal na
  semana são recusados; resposta do devedor não libera rajada.
- **T-LEY2300-04 autorização:** canal sem autorização ativa ou revogado
  (opt-out) não grava `sent`; extrato no app continua acessível.
- **T-LEY2300-05 terceiro:** destinatário fora de
  owner/co_owner/tenant/guarantor com título é recusado (referência, vizinho,
  grupo não têm representação possível).
- **T-LEY2300-06 pausas:** acordo em dia, promessa ativa, hardship,
  contestação do saldo e jurídico (ator ≠ advogado) bloqueiam `sent` de
  cobrança; lembrete de parcela do acordo dentro da janela grava.
- **T-LEY2300-07 WhatsApp D6:** template com valor/documento não salva;
  sem opt-in de finalidade não envia; mensagem sem valor + link autenticado.
- **T-LEY2300-08 evidência:** toda tentativa fora da regra vira `blocked` com
  motivo e entra no relatório de evidência; nenhum `blocked` conta como contato.
- **T-IMPUT-01 ordem:** pagamento imputa charge mais antigo, juros antes de
  capital, ordem e versão registradas; extrato mostra linha a linha.
- **T-IMPUT-02 parcial:** abono parcial sempre aceito, estágio recalcula pelo
  vencido restante, excedente vira crédito (cobrança §7.4).
- **T-IMPUT-03 parcela idempotente:** webhook repetido da parcela do acordo
  não duplica allocation nem baixa duas parcelas.
- **T-ACORDO-01 aprovação humana:** acordo sem `approved_by` humano, com
  aprovador = criador fora da alçada, sem assinatura ou sem entrada imputada
  não vira `active` (banco recusa; agente não aprova).
- **T-ACORDO-02 alçada:** desconto de juros, >12 parcelas ou saldo >12 cuotas
  sem fundamento consejo/assembleia é recusado.
- **T-ACORDO-03 quebra sem retroagir:** quebrar na parcela 4 retoma juros da
  quebra sobre capital restante; período em dia não gera juros retroativos;
  sem multa nova.
- **T-ACORDO-04 cumprido:** última parcela conciliada fecha acordo, unidade
  al día se cuota corriente em dia, certificado emitido, histórico preservado.
- **T-ACORDO-05 soma:** parcelas somam o total discriminado ao peso; entrada
  abaixo do piso da política (10/20/30%) não ativa.
- **T-DISPUTA-01 pausa:** valor contestado pausa cobrança, juros (accrual 0
  com motivo), restrição e reporte; restante segue normal.
- **T-DISPUTA-02 silêncio:** sem decisão em 10 dias úteis, contestação é
  aceita no valor contestado com reversão compensatória.
- **T-DISPUTA-03 improcedente:** explicação linha a linha, sem juros
  retroativos do período de análise, régua retoma sem punição.
- **T-PAZ-01 limpo:** saldo derivado 0 emite `clean` assinado com QR; saldo
  > 0 recusa limpo e emite `debt_statement` discriminado.
- **T-PAZ-02 acordo:** acordo vigente em dia emite com ressalva e saldo do
  acordo; acordo quebrado aparece como saldo aberto.
- **T-PAZ-03 castigo:** unidade castigada com saldo não emite limpo;
  pagamento pós-castigo reativa e só então limpa.
- **T-PRESC-01 semáforo:** charge cruza âmbar aos 4 anos e vermelho aos 5
  (executiva)/10 (ordinária), cuota a cuota.
- **T-PRESC-02 interrupção:** só evento validado com evidência reinicia a
  contagem; WhatsApp sem prova não interrompe.
- **T-PRESC-03 prescrita:** cuota prescrita conhecida não entra em título
  executivo sem revisão jurídica registrada.
- **T-SCORE-01 explicável:** score mostra top-3 fatores da allowlist;
  fator sensível/proxy é recusado; mesma entrada ⇒ mesmo score.
- **T-SCORE-02 sem efeito:** score não altera preço/desconto/restrição/
  jurídico; consejo/residente/portería/jurídico sem engagement não leem score.
- **T-EXPOS-01 schema:** lint reprova tabela/view/coluna/rota de lista
  pública ou ranking de devedores; policy nova `TO public` reprova CI (B0.3).
- **T-EXPOS-02 cross-tenant:** carteira/caso/log/score de CO_E invisíveis em
  CO_B, inclusive via L1 sem vínculo ACTIVE e via jurídico de outro caso.
- **T-EXPOS-03 cross-role:** portería sem rota; consejo só agregado (schema
  sem campo nominal); plataforma sem nominal; fornecedor/colaborador só
  próprio pagamento sem campo de devedor; residente em unidade alheia 403.
- **T-EXPOS-04 arrendatário:** vê só o recorte do seu período; dívida
  histórica/jurídico/paz do proprietário inacessíveis; reporte cruzado
  dono×arrendatário impossível.
- **T-EXPOS-05 jurídico:** engagement lê só o caso dele (107), não a fila nem
  outro caso; sem engagement, 403 com audit.
- **T-EXPOS-06 essencial/voto:** restrição de acesso/citofonía/
  correspondência/serviço não é representável; restrição não-essencial sem
  RPH+devido processo+decisão humana não ativa; moroso vota por padrão e
  bloqueio exige RPH+parecer no tenant; acesso nunca recebe flag de mora.

## 8. Épicos, ondas, gate e migração

### 8.1 Épicos E-MOR-1..8 (~23 sem-equipe)

| Épico | Dono C | Escopo | Depende | Sem. | Onda/backlog |
|---|---|---|---|---|---|
| E-MOR-1 Fundação legal parametrizada | Banco de dados + Segurança | Tabelas 1–5, taxa IBC/feriados com fonte, política versionada, autorização de canal, template+lint, trigger Ley 2300/teto | B0.5/B0.6, cobrança F1–F2 | 3 | Onda 1 · B1.5 |
| E-MOR-2 Caso, estágio, aging e score | Design Patterns + DB | Tabelas 6–7, 24; `deriveStage`, fila priorizada, dashboard agregado consejo/L1, métricas anexo 03 §5 | E-MOR-1, B1.3 | 2,5 | Onda 1 · B1.5 |
| E-MOR-3 Régua e promessas | Integrações + FDE | Tabela 8–9; job de régua sobre M74 (in-app/push/email/Baileys opt-in), avaliador de contato, log/evidência, promessa | E-MOR-1/2, B1.1 M74, B1.4 | 3 | Onda 1 · B1.5 |
| E-MOR-4 Acordo, contestação e hardship | Arquiteto + DB | Tabelas 10–14; simulador, alçadas, assinatura, quebra sem retroagir, disputa com pausa, hardship discreto | E-MOR-2/3, M36 | 3,5 | Onda 1 · B1.5 |
| E-MOR-5 Paz y salvo, restrição, provisão e castigo | DB + Segurança | Tabelas 15–18; certificado com ressalva, restrição não-essencial com devido processo, snapshot de provisão, castigo≠perdão | E-MOR-4, B2.1 (journal) | 2,5 | Onda 1→2 · B1.5/B2.1 |
| E-MOR-6 Prejurídico, título e prescrição | FDE + Segurança | Tabelas 19–23; expediente com hash, carta assinada, certificado art. 48 discriminado, honorários 3 bolsos, semáforo 5/10 anos | E-MOR-4/5, G-MOR | 3 | Onda 2 · B2.2 |
| E-MOR-7 Jurídico e centrais (desligado) | FDE + Integrações | Engagement, marcos, recuperação pelo ledger; tabelas 25–26 com checklist Ley 1266 atrás de gate | E-MOR-6, B2.2/B2.11 | 2,5 | Onda 2 · B2.2 |
| E-MOR-8 Partes, telas, seed e aceite de campo | System Designer + FDE | 18 telas/5+ contextos (§5.4), seed CO_E, anti-exposição ponta a ponta, aceite com administradora real | E-MOR-1..7 (fatiável por épico) | 3 | Onda 1→2 |

**Corte vendável mínimo: E-MOR-1..4 = 12 sem-equipe** sobre B1.3/B1.4/B1.1
prontos — conjunto cobra com régua legal, acordo, contestação e hardship sem
jurídico, sem restrição, sem central e sem publicação interna. E-MOR-5 entra
antes do primeiro piloto sério (paz y salvo é pedido de campo desde o dia 1);
E-MOR-6/7 só com G-MOR assinado. Fundação (E-MOR-1) pode começar no fim da
Onda 0 junto a B0.5/B0.6, mas só vende na Onda 1 com carteira/recaudo/canal.

### 8.2 Migração em 4 fatias na fila viva (sem slot prometido)

| Fatia | Tabelas | Por quê nesta ordem |
|---|---|---|
| M1 — parâmetros e régua | 1–5 + delta `billing_config_version`/`billing_charge` | Sem consequência: destrava política, autorização, template e travas; seed de taxas/feriados |
| M2 — caso e sobrepostos | 6–14, 24 + delta `interest_accrual`/`payment_allocation`/`payment_intents` | Fila, acordo, disputa, hardship e score sobre o ledger da cobrança F2/F3 |
| M3 — consequência interna | 15–18 | Paz y salvo, restrição, provisão e castigo — só ativa com gate por tenant (§8.3) |
| M4 — jurídico e centrais | 19–23, 25–26 | Expediente/título/honorários/prescrição e central desligada; Onda 2 |

Cada fatia: um turno na fila viva (journal do clone em 0108 na verificação;
próximo slot é o que a fila confirmar no turno — **não** escrever número nesta
spec), snapshot regenerado da main do turno, policy nova já `TO gestiaph_app`
(gate B0.3 reprova `TO public`), seed da fatia no mesmo PR, testes
cross-tenant/cross-role da fatia verdes antes do merge. Dependência dura:
M2 só depois das fatias F2/F3 da cobrança (charge/allocation existem); M1 pode
andar em paralelo a F1.

### 8.3 Gate jurídico CO — G-MOR (antes de ativar consequência real)

Construir, semear, demonstrar e rodar em sombra não exige gate. **Ativar por
tenant** qualquer consequência exige registro `gate_mor_ref` na política com
dictamen de advogado CO de propiedad horizontal cobrindo, no mínimo: (1)
aplicabilidade Ley 2300 e classificação de lembrete pré-vencimento/misto;
(2) modalidade IBC, imputação e juros sobre multa; (3) voto do moroso e
restrição não-essencial no RPH concreto; (4) repasse de honorários
prejurídicos e tarifas de agencias en derecho; (5) forma/mérito do acordo e
interrupção de prescrição; (6) autorização e checklist de centrais de risco;
(7) papéis Ley 1581 (responsável/encargado) entre copropiedad, administradora
e GestiaPH e valor probatório do Baileys; (8) publicação interna art. 30.
Contador CO valida em paralelo grupo NIIF, provisão e castigo. Flags por
consequência na política (`internal_publication_enabled`,
`credit_bureau_enabled`, restrição, carta prejurídica, título) nascem
`false`/bloqueadas e só ligam com gate + fundamento RPH/assembleia do tenant;
vender «conformidade Ley 2300/675» antes do gate é proibido comercialmente.

## 9. Aceite verificável (campo, não só CI)

1. Administradora real opera a fila de um conjunto piloto por 30 dias: nenhum
   contato fora de janela/canal/frequência (log de evidência), opt-out
   respeitado, zero reclamação procedente de cobrança.
2. Residente em mora simula, assina acordo, paga entrada e parcela pelo canal
   online e vê a imputação discriminada sem intervenção da administradora;
   quebra simulada não retroage juros.
3. Contestação de charge real pausa o valor, decide em ≤10 dias úteis e o
   extrato corrigido fecha ao peso; hardship não aparece para consejo/portería.
4. Consejo lê só agregado; portería, fornecedor e colaborador provam em teste
   de campo que não acessam dado de devedor; arrendatário não vê dívida do dono.
5. Paz y salvo limpo/com ressalva/de dívida emitidos corretamente, inclusive
   unidade castigada sem limpo; título executivo discriminado confere com o
   ledger quota a quota (quando G-MOR liberar E-MOR-6).
6. Checks verdes, 0 policy `TO public` nova, seed CO_E idempotente, specs
   M8/M22/M54/M58 atualizadas no mesmo PR de cada fatia (M58 marcada absorvida).

## 10. Riscos, decisões e entrada pronta para o backlog

| # | Item | Tratamento |
|---|---|---|
| R1 | Cobrar acima do teto ou capitalizar juros por erro de taxa | Teto parametrizado + trigger + teste dourado; sem taxa do mês, não causa |
| R2 | Régua virar assédio ou exposição (risco SIC/tutela/reputação) | Travas no banco, lint de copy, anti-exposição por schema, log de evidência |
| R3 | Baileys banido ou tratado como canal oficial/prova legal | D6 transparente, opt-in, sem valor, fallback, prazo formal fora do WhatsApp |
| R4 | Acordo que a família não aguenta quebra e piora a mora | Simulador mostra cuota corriente + parcela; parcela mínima; hardship |
| R5 | Honorário repassado sem base virar cobrança indevida | Três bolsos; `pass_through` só com fundamento; fora da base de juros |
| R6 | Castigo/condonação maquiando carteira antes de assembleia | Provisão prévia, gestão documentada, acta, dívida viva, revisor lê |
| R7 | Score virar rótulo ou decisão automática | Allowlist, explicável, só fila, invisível a consejo/residente/portería |
| D-J | Decisões só do Julio | Nenhuma bloqueia E-MOR-1..4. Defaults registrados: publicação interna desligada, centrais desligadas, voto do moroso permitido, score absorvido sem módulo — mudar qualquer um é decisão explícita com G-MOR |

```markdown
## Inadimplência — gestão de mora (2026-12-12, ordem do Julio)
**Sem módulo novo:** fatia nomeada dentro de M8 (dono) + M9 + M54 (régua
Ley 2300) + M22 (jurídico); M58 absorvido como score interno explicável;
M74 canal (Baileys D6 opt-in). Estágios E0–E8 derivados do ledger da
cobrança, sobrepostos acordo/contestação/hardship com decisão humana,
juros com teto mensal SFC parametrizado sem anatocismo, contato `sent`
fora da janela Ley 2300 impossível no banco, acordo sem aprovação humana
impossível, nenhuma tabela/rota de lista pública de devedores, castigo
não apaga dívida, prescrição 5+5 visível, honorários em três bolsos,
centrais de risco desligadas. Todas as partes do ecossistema com
permissão própria: devedor, em dia, não residente, arrendatário (recorte
do período), consejo agregado, administrador, administradora L1,
contador/revisor (provisão/aging), advogado só no engagement, plataforma
sem nominal, fornecedor/colaborador só o próprio pagamento, portería sem
dado. 26 tabelas novas + 5 estendidas (delta da cobrança), 32 contratos
Zod, 40 rotas, 18 telas, 39 testes nomeados, seed CO_E com os 9 estágios.
8 épicos E-MOR-1..8, ~23 sem-equipe; corte vendável E-MOR-1..4 = 12 sem
na Onda 1 dentro de B1.5 sobre B1.3/B1.4/B1.1, jurídico Onda 2 em B2.2.
Spec executável em `04-spec-executavel.md`.
Migration em 4 fatias na fila viva, sem slot prometido; regra C
`TO gestiaph_app`. **Gate G-MOR:** advogado CO (+ contador p/ provisão)
antes de ativar restrição, prejurídico, título, publicação interna ou
central de risco em tenant real.
```

---

**Assinatura:** Arquiteto C + Banco de dados C + Design Patterns C — desenho
pronto para o centro fatiar em PRs por E-MOR/fatia de migration, respeitando
a fila viva e um dono por arquivo/PR. Nenhum arquivo do backlog ou do clone
foi editado por esta frente.
