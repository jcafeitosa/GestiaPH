# GestiaPH — Módulo de cobrança: enquadramento, integração e spec consolidada

> **Auditoria B (2026-12-12) — D21:** contratos/rotas/tabelas abaixo não incluem o vínculo SAC (`sac_record_id` em todo contato de saída, transcrição de voz) — delta de spec pendente do dono C, sem mudar ledger nem cadência.

**Ordem:** Julio, 2026-12-12 — módulo de cobrança completo e integrado.
**Frente:** enquadramento/spec. **Assinatura:** Architect **C** + Database **C** +
Design Patterns **C** (A analisou; coordenação central Lume, hierarquia circular).
Desenho/documentação — nada disto é implementação.

**Base (não repetida, referenciada):**
`gestiaph-inadimplencia-relatorio.md` + anexos 01–06 (`../inadimplencia/`),
`../cobranca/` 01–05 (legal CO, modelos fija×variable, spec executável,
método variável, receitas extras/fundos), `../blueprint/06-backlog-ondas.md`
(B1.3/B1.4/B1.5, B2.2, seção D20), `gestiaph-dashboards-relatorio.md` (7 contextos).

**Princípios que mandam nesta spec:** matriz de partes do ecossistema (nenhuma
parte externa ao desenho); **D20** — só pagamentos do condomínio no app;
**regra C** — toda policy nova nasce `TO gestiaph_app` (+ FORCE RLS);
ledger único do dinheiro, sem duplicação.

---

## 0. Decisão reconciliada — módulo sim, ID novo não

### 0.1 O conflito a reconciliar

| Fonte | Conclusão anterior |
|---|---|
| Cobrança a residentes (`../cobranca/03`) | Sem módulo novo: M8 + M45 + M9 + M1; 18 tabelas + 1 estendida |
| Inadimplência (`gestiaph-inadimplencia-relatorio.md` §2) | Sem módulo novo: fatia nomeada de gestão de mora em M8 (dono) + M9 + M54 régua Ley 2300 + M22 jurídico; M58 absorvido como score interno; gatilho de reavaliação = BPO de cartera para terceiros (anexo 06, L-37/N-32) |
| Ordem nova do Julio | **Módulo de cobrança completo e integrado** |

As duas análises responderam "não" à pergunta *"criar um ID novo ao lado do
M8?"*. A ordem nova pede outra coisa: que cobrança seja **um módulo de
primeira classe** — nomeado, completo, com dono, fronteira, backlog, telas,
métricas e integração explícita com o sistema todo. Hoje ela é três fatias
espalhadas (B1.3 emissão, metade de B1.4 imputação, B1.5 régua) sem dono
único do ciclo inteiro: dono nominal M8, dono de fato nenhum (0 tabelas,
0 telas, 0 seed de cartera no clone; 97 testes de domínio órfãos).

### 0.2 Decisão

**Promover o M8 a módulo nomeado de cobrança integral** — catálogo:
**M8 · Cobranza integral (cartera, recaudo y mora)** — absorvendo
definitivamente as propostas **M54** (régua Ley 2300) e **M58** (score) como
subdomínios internos, com os dois IDs aposentados (nunca reusados). Nenhum
ID novo; o próximo ID livre continua **M80** (M79 está proposto para
ocupação/vínculos, decisão do Julio pendente no backlog). O ledger continua
**um só**, dono M8: `billing_charge` → `interest_accrual` →
`payment_allocation` → `unit_credit_ledger`.

Critérios (os mesmos da análise de inadimplência, reaplicados à ordem nova):

| Critério | Módulo próprio com ID novo (M80 ao lado do M8) | **M8 promovido a módulo (decisão)** |
|---|---|---|
| Dono dos dados | Dívida nasce no cargo (M8) e morre no pagamento (M9); M80 duplicaria ledger/aging/imputação ou viraria casca vazia sobre tabelas do M8 — fonte da verdade do dinheiro partida em dois donos | Um dono, um ledger; emissão, mora, acordo e baixa são estados do mesmo cargo |
| Identidade/gates | Devedor, acordo, contestação e jurídico são objetos do mesmo domínio; fronteira nova só cria cópia sensível a mais para vazar (Ley 1581) | Sensibilidade protegida por trava no banco (§4.6), não por fronteira de módulo |
| Custo de renomeação | Mover dono = reescrever referências em 14 módulos que tocam o tema + catálogo 77→80 (com M79) sem ganho funcional | Renomear no catálogo e no código (`modules/cartera` → `modules/cobranza`), referências M54/M58 viram subdomínio |
| Pedido do Julio | "Módulo completo" satisfeito só no rótulo | Satisfeito na substância: nome, dono C único, backlog guarda-chuva, telas por contexto, métricas/SLO e experimentação próprios (§0.3) |

**Fallback registrado:** se o Julio quiser ID novo por razões de catálogo/
comercial, a única forma aceitável é **renumerar M8 → M80 e aposentar o M8**
(nunca os dois vivos): custo estimado +1–2 sem-equipe de documentação/
referências, zero schema, zero migration. Dois módulos de dinheiro vivos ao
mesmo tempo é recusado por desenho.

**Gatilho de reavaliação (mantido do anexo 06):** módulo/produto separado só
se BPO de cobrança para terceiros virar negócio — exige os três: demanda
externa pagante recorrente + gate jurídico próprio + ledger separado provado.

### 0.3 O que muda em relação às análises anteriores (nomeado)

1. **Catálogo:** M8 renomeado "Cobranza integral"; M54 e M58 deixam de ser
   módulos propostos e viram subdomínios `cobranza/regua-ley2300` e
   `cobranza/score-interno`; IDs aposentados com ponteiro.
2. **Dono único do ciclo:** um C responsável por emissão → vencimento → mora
   → acordo/contestação → jurídico → paz y salvo. B1.3 + metade de B1.4 +
   B1.5 passam a ser fatias de um backlog guarda-chuva do módulo (§5), sem
   mudar onda nem ordem.
3. **Fronteira de código:** `apps/api/src/modules/cobranza/` com subpastas
   `emision/`, `cartera-mora/`, `acuerdos/`, `prevencion/`; contratos em
   `packages/contracts/src/cobranza.ts` (absorve o `finance.ts` previsto);
   eventos com prefixo único `cobranza.*` (§2).
4. **Superfície de produto:** telas agrupadas como módulo vendável/attach nos
   7 contextos (§4.4); métricas e SLO próprios (§4.8); seed único do módulo
   (§4.5) em vez de seeds por frente.
5. **Experimentação própria** com regras éticas (§3) — não existia nas
   análises anteriores.
6. **Integração explícita** módulo×direção×evento com o sistema todo (§2),
   incluindo anti-integrações (portería, marketplace D20, plataforma).
7. **Nada muda** em: modelo de dados (49 tabelas novas + 5 estendidas já
   especificadas), invariantes legais, gates (G-MOR), estimativas por épico
   (só dedupe de sobreposição, §5) e fila de migrations (§6).

### 0.4 Escopo do módulo

**Dentro (4 subdomínios):**
- **Emissão:** cuota fija mensual × cuota variable por liquidación de costos,
  sempre por coeficiente (Ley 675 art. 25-3); fundo de imprevistos ≥1%
  (art. 35); extraordinária, extras, multas com devido processo; receitas
  extras e 4 fundos com matriz de destinação (padrão 100% líquido ao Fondo
  de inversión y mejoras, art. 19 §2º).
- **Cartera/mora:** aging 7 buckets, juros teto 1,5×IBC sem anatocismo,
  estágios E0–E8, régua Ley 2300, score interno explicável.
- **Acordos e saídas:** promessa, acordo com alçada, contestação com pausa,
  hardship discreto, pronto pago, paz y salvo, provisão/castigo contábil.
- **Prevenção:** lembrete pré-vencimento, débito automático autorizado,
  link de pagamento recalculado no clique, experimentação ética (§3).

**Fora (dono nomeado, integração no §2):** trilho de pagamento (M9),
presupuesto/fundos como política (M45), expediente jurídico (M22), canal
(M74), contabilidade/DIAN (M13), conciliação bancária (M35), identidade/
vínculo (M1/M79), assembleia (M10/M46), PQRS (M5). **Nunca:** pagamento a
terceiro no app (D20), lista pública de devedores, cessão/factoring na v1,
score como decisão/preço, restrição de essencial, sanção/débito automático.

---

## 1. Matriz de partes (resumo — detalhe no anexo 05 de inadimplência)

12 partes + portería, cada uma vira permissão/tela/teste T-PARTE. Regra de
arbitragem: transferência **visível em agregado, privada em nominal,
decidida por humano com fundamento**.

| Parte | Vê | Decide | Paga/recebe | Contesta |
|---|---|---|---|---|
| Residente devedor | Próprio saldo discriminado, juros explicados | Pagar, prometer, acordar, contestar, hardship | Cuota + mora dentro do teto | Linha, juros, imputação — pausa o controvertido |
| Residente em dia | Própria conta + agregado do conjunto sem nomes | Pronto pago, assembleia | Cuota (financia o caixa que a mora atrasa — visível em agregado) | Própria conta; política em assembleia |
| Copropietário não residente | Conta da unidade à distância, paz y salvo | Acordo, canal autorizado | Cuota (solidariedade art. 29) | Idem devedor |
| Arrendatário | Só recorte do seu período (M79) | Pagar o período, contestar pagamento próprio | Conforme contrato; devedor legal segue o proprietário | Pagamento próprio; restrição que o atinge |
| Consejo | Agregado (schema sem campo nominal), provisão | Política, alçadas altas, castigo/condonação c/ assembleia | — | — (fiscaliza em agregado) |
| Administrador (pessoa) | Fila e caso completo, com audit nominal | Acordo na alçada, contestação, hardship | Assina título/paz y salvo | — |
| Administradora L1 | Semáforo multi-conjunto + drill-down auditado | Operação da régua dentro da política | Honorário de gestão (nunca rebate oculto) | — |
| Contador/revisor | Aging, provisão, castigo, export | Provisão (contador); revisor só leitura | — | Lançamento contábil |
| Advogado de cobro | Só casos do engagement (classe condomínio) | Estratégia jurídica c/ aprovação | Honorários 3 bolsos, repasse só fundamentado | — |
| Plataforma GestiaPH | Operação agregada, sem nominal | Gates, parâmetros de jurisdição | Assinatura/attach declarado | — |
| Fornecedor afetado pelo caixa | Só o próprio pagamento («Mi pago») | — | Recebe CxP; zero dado de devedor | Atraso do próprio pagamento |
| Colaborador afetado pelo caixa | Só o próprio pagamento | — | Salário/honorário; zero dado de devedor | Idem |
| Portería | **Nada** — 0 rotas, 0 telas, sem campo de saldo | Nunca cobra nem restringe | — | — |

9 tensões estruturais e arbitragens: anexo 05 §final (em-dia financia
devedor; consejo quer nomes × privacidade; advogado ganha por recuperação ×
acordo sustentável; etc.). 24 deltas de spec já incorporados.

---

## 2. Integração com o sistema todo — módulo × direção × evento

Direção: **→** módulo emite/expõe · **←** módulo consome · **⇄** troca ·
**⊘** anti-integração deliberada (ausência de função, testada).

| Módulo | Dir. | Evento / contrato | Regra |
|---|---|---|---|
| **M8 Cobranza (ledger)** | — | `billing_charge`, `interest_accrual`, `payment_allocation`, `unit_credit_ledger` append-only | Fonte única da verdade; saldo/aging/estágio derivados, sem tabela de saldo |
| **M9 Pagamentos** | ⇄ | ← `payment.confirmed/reversed` (Wompi/PSE/Nequi/Daviplata/Bre-B); → intent com `unit_id/invoice_id/purpose (cuota\|extra\|acuerdo)`, link recalculado no clique | Intent sem unidade/cargo não existe; webhook baixa cargo ou fica em exceção visível, nunca some |
| **M45 Presupuesto/fundos** | ⇄ | ← orçamento aprovado, política de fundos; → `reserve_fund_movement`, destinação de receitas extras | Fundo de imprevistos e FINV nunca cobrem mora individual; extra 100% líquido ao FINV por padrão |
| **M1 Unidades/coeficientes** | ← | Coeficiente vigente versionado, unidade, copropietário | Snapshot na emissão; mudança de coeficiente não reescreve passado |
| **Ocupação/vínculos (M79 proposto)** | ← | Pagador dono×inquilino, período do arrendatário, solidariedade art. 29 | Cobrança segue o proprietário; arrendatário vê/paga só o período; transferência de unidade gera paz y salvo/debt statement, dívida não some na venda |
| **M74 Notificações (Baileys D6)** | → | `cobranza.invoice.issued`, lembrete E0, régua E2–E5, promessa/acordo — template aprovado, opt-in, sem valor no WhatsApp (só link autenticado) | M74 é canal, não dono da régua: avaliador Ley 2300 decide antes; fila segura e reavalia na entrega (`sent_at` real); fallback in-app/push/email; sessão Baileys monitorada |
| **M5 PQRS** | ⇄ | ← contestação que nasce como PQRS vira `debt_dispute` com pausa; → status da disputa | Um só objeto de disputa; PQRS não cobra nem pausa por fora do módulo |
| **M10/M46 Assembleia** | ⇄ | ← ata: modelo de cuota, presupuesto, taxa de juros ≤ teto, pronto pago, extraordinária, condonação, publicação interna art. 30; → convocatória/ata com lista interna gated, quórum por coeficiente | Moroso vota (art. 37, padrão seguro); sinalização privada à mesa; decisão sem ata não ativa config |
| **M13 Contabilidade/DIAN** | → | Eventos de emissão/imputação/provisão/castigo p/ journal PUC; conta de cobro interna ≠ FE DIAN | Cuota não é fatura eletrônica; extras com IVA/FE conforme fonte; provisão NIIF por evidência, castigo ≠ condonação |
| **M35 Conciliação/tesouraria** | ⇄ | ← settlement conciliado confirma pagamento; → exceções (pagamento sem imputar) | Conciliar não imputa sozinho: imputação é do ledger M8 com ordem versionada |
| **M22 Jurídico** | ⇄ | → expediente com certificação discriminada (art. 48), prescrição 5+5 anos; ← marcos, honorários 3 bolsos, recuperação | Em jurídico a régua persuasiva para; título só com aprovação humana + G-MOR |
| **M36 Aprovações** | ← | Alçadas de acordo/desconto/restrição/castigo com segregação criador≠aprovador | Agente propõe, humano aprova; sem aprovação o banco recusa ativar |
| **M34 Audit** | → | Leitura nominal, exportação com finalidade, decisão e fundamento | Export nominal default desligado; marca d'água quando autorizado |
| **M32 Rendição/revisor** | → | Pacote mensal: recaudo, aging agregado, fundos, provisão | Residente vê agregado sem nomes; revisor leitura |
| **Dashboards 7 contextos** | → | BFF por shell (§4.4): plataforma agregado · administradora semáforo/fila · condomínio operação · consejo agregado · residente conta/acordo · profissional-condomínio (advogado/contador) engagement · profissional-residente **⊘ sem acesso** | Nenhuma consulta cruza `coproperty_id` por baixo do RLS; L1 agregado via views KPI estreitas + drill-down com troca de contexto auditada |
| **Agente/autonomia (M42/M64)** | ⇄ | Faixas A/B/C/C⊘: cálculo/lembrete/link = A; proposta de acordo/contestação = B; acordo fora da política, desconto, restrição, hardship, jurídico, castigo = C; rotular intenção/má-fé = C⊘ | Zero sanção, débito, voto ou condonação automáticos; policy engine determinístico versionado; kill-switch por tenant |
| **M3 Portería** | ⊘ | Nenhum evento, campo ou tela | Vigilante nunca sabe, cobra ou restringe; lint de schema/rota prova a ausência |
| **Marketplace (ambas classes)** | ⊘ | Nenhum pagamento a terceiro pelo trilho do módulo (D20) | Diarista/profissional-residente/fornecedor do residente: só dados de pagamento + comprovante + confirmação fora do app; classe condomínio paga via CxP (M24), nunca via intent de cuota; intent `purpose` é enum fechado sem valor de terceiro |
| **M24/M43 Fornecedores/licitação** | ← | CxP causado alimenta cuota variable (`billing_run_expense_line` com evidência) | Gasto sem suporte não rateia; permuta lança bruto dos dois lados, nunca líquido |
| **M75 Analytics/plataforma** | → | Agregados anonimizados (k-mínimo) de recaudo/mora | Sem nominal, sem benchmark que identifique conjunto/residente |

Eventos pelo outbox existente (M73), prefixo `cobranza.*`:
`config.activated`, `run.issued`, `invoice.issued`, `charge.created`,
`payment.allocated`, `agreement.signed/broken`, `dispute.opened/decided`,
`case.stage_changed`, `contact.blocked`, `paz_y_salvo.issued`,
`provision.snapshot`, `legal.started`. Consumidor sem contrato de aceite
não entra (dependência dura registrada no backlog).

---

## 3. Experimentação A/B ética

Cobrança é tema sensível: experimento nunca testa **quanto** a pessoa deve,
**se** ela tem direitos, nem **exposição/consequência**. Testa só
comunicação e desenho de saída, dentro da lei e da política aprovada.

**Pode testar:** copy de lembrete (lint anti-ameaça vale nos dois braços),
ordem de canais autorizados, horário dentro da janela do produto
(8–18h dias úteis), enquadramento do pronto pago, default do simulador de
acordo (dentro das alçadas), momento do lembrete E0 (D-5 × D-3 × D-1).
**Nunca testar:** taxa de juros, teto, restrição, publicação, carta
prejurídica/jurídico, central de risco, desconto fora de política, contato
fora da janela Ley 2300, qualquer coisa sobre hardship/disputa ativa.

| Regra | Desenho |
|---|---|
| Unidade de randomização | **Copropiedad (cluster)**, nunca residente dentro do mesmo conjunto — evita vizinho tratado diferente e contaminação; estratificar por tamanho e % mora basal |
| Grupo controle | Régua vigente aprovada (piso legal + política), nunca "sem aviso" nem retenção de direito: controle recebe tudo que a lei/política manda |
| Exclusões | Unidades em hardship, disputa, acordo vigente, prejurídico/jurídico fora de qualquer braço; opt-out de canal respeitado nos dois braços |
| Consentimento/transparência | Política de experimentação aprovada pelo consejo e registrada; residente pode sair do canal (opt-out) sem perder nenhuma saída (pagar/contestar/acordar); Ley 1581: dado mínimo, sem atributo sensível nem proxy |
| Métrica primária (pré-registrada) | % recaudo em 30 dias do vencimento (ou promessas cumpridas, conforme hipótese) — uma só por experimento, registrada antes de ligar |
| Guardrails | Opt-out, reclamação/PQRS de cobrança, contestação, quebra de acordo, contato bloqueado; qualquer guardrail piorando além do limite pré-registrado para o experimento |
| Critério de parada — dano | Reclamação ou opt-out +2 p.p. vs. controle (IC 95% exclui 0) → para imediato, volta ao controle, post-mortem ao consejo |
| Critério de parada — futilidade | Poder condicional <20% na análise intermediária pré-registrada → encerra sem "esticar" amostra |
| Critério de parada — eficácia | Só na análise final ou com alpha-spending pré-registrado; sem peeking semanal para declarar vitória |
| Tamanho/duração | Cálculo de poder por cluster antes (ICC declarado); mínimo 2 ciclos mensais completos; piloto com poucos conjuntos = leitura qualitativa, não significância fingida |
| Registro | Tabela `collection_experiment` + `collection_experiment_assignment` (cluster, braço, vigência, hipótese, métricas, critério de parada) — **2 tabelas novas deste enquadramento**, RLS regra C, escrita só com aprovação do consejo registrada |
| Resultado | Relatório agregado ao consejo (sem nominal); braço vencedor só vira política por decisão humana versionada, nunca auto-promoção |

---

## 4. Spec executável consolidada

Detalhe executável vive nas specs de origem; aqui o consolidado que o time
implementa sem reler três frentes. Divergência entre esta seção e a spec de
origem: vale a spec de origem e o centro reconcilia.

### 4.1 Tabelas — 51 novas + 5 estendidas, RLS regra C

Convenções de todas: `id uuid PK`, `coproperty_id NOT NULL` FK→`coproperties`
(exceção: 2 de jurisdição, referência global `country_code`-scoped, leitura
`gestiaph_app`, escrita só processo de plataforma auditado),
`country_code char(2)`, `UNIQUE(id, coproperty_id)` p/ FK composta,
**ENABLE + FORCE RLS**, policy única
`"<tabela>_tenant_isolation" FOR ALL TO gestiaph_app USING/WITH CHECK
(coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid)`,
grant mínimo (ledgers/log/eventos: `SELECT, INSERT`, sem `UPDATE/DELETE`).
Dinheiro `*_cents bigint` com CHECK de sinal e `% 100 = 0` em charge/linha.

| Grupo | Tabelas | Origem |
|---|---|---|
| Emissão/config | `billing_config_version`, `billing_unit_fee_rule`, `budget`, `budget_line`, `extra_charge_catalog`, `extraordinary_levy`, `reserve_fund`, `billing_run`, `billing_invoice`, `billing_invoice_line`, `billing_charge`, `extra_charge_assignment`, `interest_accrual`, `billing_run_expense_line` (14) | cobrança/03 §4 |
| Baixa/ledger | `payment`, `payment_allocation`, `unit_credit_ledger`, `reserve_fund_movement` (4) | cobrança/03 §4 |
| Receitas extras/fundos | 5 tabelas (fontes/contratos de exploração, destinação versionada, lançamentos) | cobrança/05 §3.1 |
| Mora/régua | `jurisdiction_holiday`, `jurisdiction_interest_rate`, `collection_policy_version`, `collection_contact_authorization`, `collection_template_version`, `collection_case`, `collection_case_event`, `collection_contact_log`, `payment_promise` (9) | inadimplência/04 §3.1 |
| Acordo/saídas | `payment_agreement`, `payment_agreement_charge`, `payment_agreement_installment`, `debt_dispute`, `hardship_plan`, `restriction_decision`, `paz_y_salvo_certificate`, `collection_provision_snapshot`, `collection_debt_decision` (9) | inadimplência/04 §3.1 |
| Jurídico/score/central | `collection_fee_ledger`, `collection_prescription_event`, `collection_legal_case`, `executive_title_certificate`, `executive_title_line`, `collection_score_snapshot`, `credit_bureau_consent`, `credit_bureau_report_event` (8) | inadimplência/04 §3.1 |
| Experimentação | `collection_experiment`, `collection_experiment_assignment` (2) | **novo, §3** |
| **Estendidas (5)** | `payment_intents` (+unit/invoice/purpose/acordo/promessa), `billing_config_version` (taxa de assembleia opcional ≤ teto), `billing_charge` (+`interest_bearing`), `interest_accrual` (+snapshot IBC/teto/pausas), `payment_allocation` (+parcela de acordo, ordem versionada) | cobrança/03 + inadimplência/04 §3.2 |

**Total: 51 novas + 5 estendidas.** Sem tabela de saldo, sem tabela/coluna/
view/rota de lista pública (lint de schema em CI reprova padrão
`public.*(debt|moros)`, `ranking`, `is_public` em cobrança e rota sem auth
lendo charge/case/score).

### 4.2 Contratos Zod — 66 schemas

22 (cobrança/03 §8.1) + 12 novos/3 estendidos (cobrança/05 §6.1) + 32
(inadimplência/04 §5.2), todos em `packages/contracts/src/cobranza.ts`,
compartilhados api↔web. Erro de domínio é código fechado es-CO, nunca
mensagem livre com dado nominal em log.

### 4.3 Rotas — 80, tenant context + papel + audit nominal

26 (cobrança/03 §8.2) + 14 (cobrança/05 §6.2) + 40 (inadimplência/04 §5.3),
agrupadas por contexto; leitura nominal sempre auditada (M34); consejo só
agregado por schema de resposta (sem campo nominal para vazar); portería e
profissional-residente com **0 rotas** do módulo (teste de ausência).

### 4.4 Telas por contexto (7) — copy es-CO, BFF por shell

| Contexto | Telas do módulo |
|---|---|
| Plataforma | Operação agregada (runs, contatos bloqueados, gates, IBC/feriados), sem drill-down nominal |
| Administradora L1 | Semáforo multi-conjunto (% recaudo, % mora, días de cartera), fila priorizada, fila de exceções, simulação fija×variable |
| Condomínio (administrador) | Config/modelo, preview/emissão, carteira/aging e fila, caso da unidade, aprovações, política/templates com evidência Ley 2300 |
| Consejo/governo | Dashboard agregado sem ranking, orçamento×ejecutado, fundo, aprovações/provisão |
| Residente | «Mi cuenta» (saldo discriminado, pagar, pronto pago), «Acuerdo de pago» (simulador/assinatura), «Ayuda y reclamos» (contestar, hardship, canais/opt-out), paz y salvo; arrendatário: «Mi período» |
| Profissional-condomínio | Advogado: casos do engagement + expediente; contador/revisor: aging/provisão/export (revisor leitura) |
| Profissional-residente | **0 telas** (D20 + isolamento de classe) |

Base: 18 telas de mora (inadimplência/04 §5.4) + telas de emissão/fundos
(cobrança/03 §9, cobrança/05) deduplicadas nos mesmos shells — «Mi cuenta»
é uma tela só, não três.

### 4.5 Seed demo es-CO idempotente

Um seed do módulo (`seed/modules/cobranza.ts`), IDs estáveis,
`onConflictDoNothing`, roda 2× sem duplicar: **CO_A** variable (6 unidades,
maior resto ao peso, fundo, extra, levy, 3 meses c/ parcial e mora),
**CO_B** fija ($850.000/unidade, fundo 150 bps, pronto pago, crédito,
reversão), **CO_E** mora (12 unidades E0–E8 + acordo dourado 3×$400.000 →
$1.251.840, 6×$208.640 + contestação + hardship), CO_C/CO_D sem cobrança
(provam não-configurado e cross-tenant). Datas relativas à âncora do mês
corrente America/Bogota; nomes neutros (`Unidad 101`…), nenhum rótulo de
pessoa; taxas IBC demo marcadas `source_ref='seed-demo'`.

### 4.6 Invariantes duras (banco, não convenção)

1. Juros nunca acima do teto 1,5×IBC parametrizado/versionado (dez/2026:
   IBC 19,51% E.A. → teto 29,27% E.A. ≈ 2,16%/mês, raiz 12); sem taxa do
   mês, não causa; anatocismo recusado por trigger; pausa grava 0 com motivo.
2. Contato `sent` fora da janela Ley 2300 (seg–sex 7–19h, sáb 8–15h, nunca
   domingo/feriado; produto 8–18h dias úteis, máx. 1/dia, 2/semana,
   1 canal/semana) impossível de gravar — só `blocked` como evidência;
   exige autorização ativa, template aprovado, destinatário com título;
   nunca referência/terceiro/vizinho/grupo.
3. Acordo sem aprovação humana impossível de ativar; criador≠aprovador;
   quebra retoma juros sem retroagir; entrada ≥10% (20% promessa quebrada,
   30% prejurídico/jurídico), até 6 parcelas padrão (7–12 administrador,
   >12 consejo).
4. Nenhuma lista pública de devedores (lint §4.1); publicação interna
   art. 30 desligada por padrão, gated por ata + audit por leitura.
5. Castigo contábil com `debt_extinguished=false`, sem DELETE; só
   condonação aprovada em assembleia baixa, visível via allocation própria.
6. Restrição só não-essencial com RPH + devido processo; enum sem valor
   essencial (acesso, garagem, citofonía, correspondência, água/luz/gás,
   voto não existem como valor).
7. Honorário fora da base de juros e do saldo até `pass_through`
   fundamentado (RPH/acordo/costas); nunca automático, nunca capitalizado.
8. Score 0–100 só com dados do próprio ledger, top-3 fatores explicáveis,
   allowlist sem sensível/proxy; proibido para preço, restrição, exposição
   ou decisão automática — só ordena fila.
9. D20: `payment_intents.purpose` enum fechado de valores do condomínio;
   nenhum intent, rota ou tela paga terceiro; teste de contrato prova.
10. Emissão idempotente com hash de snapshot; correção por delta sem apagar
    histórico; rateio maior-resto fecha ao peso (resíduo 0, desvio <1
    peso/unidade); coeficiente é sempre o índice de distribuição.

### 4.7 Testes nomeados

39 de mora (inadimplência/04 §7) + suíte de cobrança (T-FECHA propriedade,
T-EMISSÃO, T-FUNDO, T-EXTRA, T-MORA, T-PRONTO, T-CORREÇÃO) + 8 T-FON
(fundos) + novos deste enquadramento: **T-MOD-1** cross-tenant em todas as
51 tabelas; **T-MOD-2** cross-role por parte (12+portería, incl. 0 rotas
portería/profissional-residente); **T-MOD-3** D20 (intent de terceiro
recusado); **T-MOD-4** experimento (cluster, exclusões, parada por dano);
**T-PARTE** por parte do §1. Aceite de campo, não só CI: mês fecha sem
Excel, acordo assinado por residente real, contestação decidida no prazo.

### 4.8 Métricas/SLO do módulo

14 métricas de carteira sem humilhação (inadimplência anexo 03 §5: % mora,
días de cartera, migração de aging, recuperação, promessas cumpridas,
quebra/recaída de acordo, opt-out/reclamação) + 4 alertas precoces L1.
SLO: emissão mensal idempotente sem duplicar; contato bloqueado nunca
enviado (0 violações Ley 2300); statement p95 ≤300 ms (gatilho de
materialização registrado, sem tabela de saldo antes da medição).

---

## 5. Épicos, estimativa e corte vendável

Sem onda nova: o módulo detalha B1.3 + metade de B1.4 + B1.5 (Onda 1) e
B2.2 jurídico (Onda 2), sobre B0.5/B0.6 (papéis/audit) e B1.1 (M74).

| Bloco | Épicos | Sem-equipe |
|---|---|---|
| Emissão/fundos | E-COB-1..6 + delta variable + E-COB-7a/b receitas/fundos | ~25 |
| Mora/acordo/jurídico | E-MOR-1..8 (~23) + E-MOR-9..16 cobertura (+12 líquidas) | ~35 |
| Enquadramento (este doc) | Renomear catálogo/código, absorver M54/M58, experimentação (2 tabelas + relatório), T-MOD | ~2 |
| Sobreposição deduplicada | E-COB-5 mora/pronto pago × E-MOR; paz y salvo nos dois | −4 |
| **Total do módulo** | | **~58 sem-equipe** |

**Corte vendável v1 (~23 sem sobre B0.5/B0.6/B1.1 prontos):** E-COB-1+2+4
(11, emite e baixa nos dois modelos) + E-MOR-1..4 (12, régua legal, acordo,
contestação, hardship) — conjunto cobra com régua Ley 2300 sem jurídico,
sem restrição, sem central, sem publicação interna. **Pré-piloto sério:**
+fundo/extras (E-COB-3) e paz y salvo/subconjunto E-MOR-9..16 (+4) ≈
**~30 sem**. Jurídico/centrais (E-MOR-6/7) só com G-MOR assinado, Onda 2.

## 6. Migration em fatias na fila viva (sem slot prometido)

7 fatias, um turno cada na fila viva, snapshot regenerado da main do turno,
policy nova já `TO gestiaph_app` (gate B0.3 reprova `TO public`), seed e
testes cross-tenant/cross-role da fatia no mesmo PR. **Nenhum número de
slot nesta spec** — é o que a fila confirmar no turno.

| Ordem | Fatia | Conteúdo | Dependência dura |
|---|---|---|---|
| 1 | F1 configuração | config, fee_rule, budget, catalog, levy, reserve_fund + parâmetros de jurisdição/política (M1 da mora pode andar junto) | B0.5/B0.6 |
| 2 | F2 emissão | run, invoice, line, charge, assignment, accrual, expense_line | F1 |
| 3 | F3 baixa | payment, allocation, crédito, fundo + alter `payment_intents` | F2, B1.4 pasarela |
| 4 | M2 caso/sobrepostos | case, eventos, log, promessa, acordo, disputa, hardship, score + deltas accrual/allocation/intents | F2/F3 |
| 5 | M3 consequência interna | paz y salvo, restrição, provisão, castigo (flags desligadas) | M2 |
| 6 | EXP experimentação | 2 tabelas + atribuição por cluster | M2 (régua operável) |
| 7 | M4 jurídico/centrais | honorários, prescrição, legal case, título, central desligada | M3 + G-MOR, Onda 2 |

## 7. Gate jurídico CO — perguntas antes de ativar consequência real

Construir, semear, demonstrar e rodar em sombra: liberado. **Ativar por
tenant** exige dictamen de advogado CO de propiedad horizontal (+ contador
para provisão/castigo) registrado (`gate_mor_ref`), flags de consequência
nascendo `false`. Vender "conformidade Ley 675/2300" antes do gate é
proibido comercialmente.

1. Aplicabilidade da Ley 2300 à copropiedad/administradora e classificação
   de lembrete pré-vencimento/misto (E0 é cobrança?).
2. Modalidade IBC aplicável, ordem de imputação (juros×capital) e juros
   sobre multa/fundo/extraordinária.
3. Voto do moroso e restrição não-essencial no RPH concreto; devido
   processo mínimo.
4. Repasse de honorários prejurídicos e agencias en derecho; teto e forma.
5. Forma/mérito executivo do acordo e interrupção de prescrição (5+5 anos).
6. Autorização e checklist de centrais de risco (Ley 1266: aviso 20 dias,
   permanência máx. 4 anos).
7. Papéis Ley 1581 (responsável/encargado) entre copropiedad,
   administradora e GestiaPH; valor probatório do Baileys (D6).
8. Publicação interna art. 30: alcance, meio e prazo.
9. Cuota fija × regulamento: quando o fixo exige reforma de RPH/assembleia;
   percentuais do fundo de imprevistos e suspensão aos 50%.
10. Pronto pago: financiamento pelo orçamento e desconto invertido como
    mora disfarçada sujeita ao teto.
11. Receitas extras: IVA/FE por fonte, maiorias para exploração de longo
    prazo, gravame/destinação de fundos.
12. Experimentação (§3): consentimento do consejo basta? Dever de informar
    o residente do teste de comunicação?
13. D20: confirmar que dados de pagamento + comprovante + confirmação fora
    do app não configuram intermediação financeira da plataforma.

---

## Números crus

```text
Decisão            M8 promovido a módulo nomeado · 0 ID novo · M54+M58 absorvidos
Próximo ID livre   M80 (M79 proposto ocupação) · fallback renumerar M8→M80, nunca os dois
Estado hoje        0 tabelas/0 telas/0 seed de cartera · 97 testes de domínio órfãos
Tabelas            51 novas + 5 estendidas · RLS regra C TO gestiaph_app + FORCE
Contratos/rotas    66 Zod · 80 rotas · telas nos 7 contextos (portería/prof-residente: 0)
Partes             12 + portería · 9 tensões · integração 20 linhas módulo×direção×evento
Épicos             ~58 sem-equipe total · corte vendável ~23 · pré-piloto ~30
Migration          7 fatias na fila viva, sem slot prometido
Legal              teto 1,5×IBC ≈2,16%/mês (dez/2026) · prescrição 5+5 anos · gate G-MOR
```

**Assinatura:** Architect C · Database C · Design Patterns C — 2026-12-12.
