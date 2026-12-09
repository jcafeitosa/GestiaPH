# Integração de módulos: concessões, infraestrutura, locação de espaços e equipe operativa (M49–M52)

Status: `propuesto`. Documento de arquitetura, não é ADR aceito e não é spec de módulo. Nenhuma decisão `D-A*` abaixo está aceita. Os módulos M49–M52 seguem `bloqueado` até as decisões de §12.

Convenção de referência: `M<n>:<linha>` = `docs/specs/modulos/M<n>-*.md:<linha>`. `D-A<n>` = decisão deste documento. `D-n` sem prefixo = decisão já registrada no módulo citado (ex.: `M51 D-2`). `[INFERÊNCIA]` = afirmação sem fonte no repositório.

Termos de produto em es-CO (administrador, consejo, residente, copropietario, cuota, cartera, vigilante, portería, zona común).

---

## 1. Escopo e relação com ADR-019 e ADR-017

**Escopo.** Integração entre os quatro módulos novos (M49 concesiones, M50 infraestructura/energía/telecom, M51 locación de espacios ociosos, M52 equipo operativo) e os módulos existentes que eles tocam: M3, M4, M5, M6, M7, M8, M9, M10, M11, M12, M13, M14, M16, M20–M24, M26, M29, M30, M32, M34, M35, M36, M39, M43–M46. Fora de escopo: UI, migrações, código, e qualquer alteração em M49–M52 e em `analise-receitas-condominio.md` (somente leitura).

**ADR-019 (accepted).** Regra base: o agente opera por padrão dentro de mandato; humano só para `HUMAN_ONLY` ou `ApprovalRequest` por exceção (`ADR-019…md:19–27`). Mecanismo: mandato, `ApprovalRequest`, trilha `AiRun`/`ToolCall`, kill switch, degradação (`ADR-019…md:29–35`). Lista `HUMAN_ONLY` em `ADR-019…md:37–51`. Este documento aplica cada item do §2 de ADR-019 aos quatro módulos.

**Modelo de agente como colaborador.** Ajuste do CEO: agentes têm as mesmas regras e permissões de um funcionário humano, operam 24/7, têm cargo e função. A proposta já existe como `M52 D-16` (`M52:65`), com decisão `pendente CEO + CHRO + Legal + CTO`. Este documento a referencia como `D-A15 = M52 D-16`; não cria segunda decisão. Não é ADR aceito.

**ADR-017 (MCP adapters).** Toda integração externa (pagamento, extracto bancário, DIAN, mensajería, medidor) entra como adaptador por capacidade (`multi-pais-nucleo-y-adaptadores.md:71–80`). Nomes de tool MCP neste documento são proposta.

**Dependência de ADR-020.** Envelope, outbox e `processed_event` estão em `proposed` (`ADR-020…md:20,31`; G-COMMS-PLATFORM `propuesto`, `critico-consolidado.md:75`). Todos os eventos do §5 dependem dele.

**Jurisdição.** Escopo: Colômbia, única implementação; outros países seguem D-J1 (não decidido). País é dado (`country_code`, country pack `multi-pais…md:46–65`, `jurisdiction_rule` `multi-pais…md:40`), nunca constante de código. Brasil fora do sistema (D-O1); guarda em `multi-pais…md` §7 (mecanismo: D-J3).

---

## 2. Matriz de dependências

Tipos: **D** dado, **E** evento, **A** API, **G** gate. Cada linha = uma dependência mapeada. Total: **34 dependências**.

| # | Origem → Destino | Tipo | Dependência | Fonte |
|---|---|---|---|---|
| 1 | M49 → M8 | D | Liquidação gera receivable; `receivable_ref` nulo até D-5 | M49:106; M8:69 (`billing_charges` só `unit_id`) |
| 2 | M49 → M8 | E | `concession.settlement.approved` consumido por M8 | M49:143 |
| 3 | M49 → M45 | E/D | Destino do fundo (`destination_fund`) consumido por tesouraria; M45 sem tabela nem API | M49:143; M49:87 (RN-8); M45:31,34 |
| 4 | M49 → M13 | E | Causación do settlement | M49:143; M13:291–297 |
| 5 | M49 → M23 | E/D | `concession.space.assigned` e `concession.contract.approved` vinculam bem; `asset_id` nulo | M49:139–140; M49:102; M23:164–167 |
| 6 | M49 → M26 | D | `policy_id` de RC da operadora; vigência cobre `valid_from–valid_to` | M49:89 (RN-10); M26:37 |
| 7 | M49 → M34 | E | Auditoria de contrato, relatório e settlement | M49:139,141,142 |
| 8 | M49 → M10 | D | `approval_act_id` do contrato (acta do consejo) | M49:101 |
| 9 | M49 → M16 | D | `document_id` do contrato e do relatório | M49:101,105 |
| 10 | M49 → M36 | G | Firma do contrato | M16:197; ADR-005 |
| 11 | M49 → M7 | D | Espaço duplica inventário (`concession_spaces`) x M51 dono de `leasable_spaces` | M49:102; M51:355 (D-2) |
| 12 | M50 → M16 | E/D | `infra.contract.approved` arquiva aprovação; `infra_documents.m16_document_id` | M50:131; M50:97 |
| 13 | M50 → M8 | E | `infra.period.closed` gera título | M50:132 |
| 14 | M50 → M13 | E | Lançamento do período (G-FISC) | M50:132 |
| 15 | M50 → M23 | E/D | `infra_sites.asset_id` (nullable); `infra.reading.recorded` | M50:95; M50:133 |
| 16 | M50 → M44 | E | `infra.contract.expiring` cria obrigação de renovação | M50:134 (RN-5 M50:83) |
| 17 | M50 → M30 / M24 | D | `counterparty_id` aponta M30 ou M24 | M50:96 |
| 18 | M50 → M12 | D | Leitura de medidor de eletroposto é manual ou CSV (P1/P2); M12 não consome medidor hoje | M50:18, M50:98; M12:178–181 `[INFERÊNCIA]` quanto a telemetria futura |
| 19 | M51 → M7 | E/A | `leasable_space.status_changed.v1` para agenda; M7 consulta disponibilidade | M51:246; M7:101–121 |
| 20 | M51 → M8 | E/D | `lease_agreement.activated.v1` e `lease_period.charge_requested.v1` (cria `billing_charges`) | M51:247,249; M8:69 |
| 21 | M51 → M9 | E | Cobrança de locação gera `payment_intents` | M51:249; M9:165 |
| 22 | M51 → M16 | D/E | Contrato `active` só com `document.signing.completed` | M51:88 (RN-4); M51:256; M16:209 |
| 23 | M51 → M36 | G | Firma do contrato de locação | M51:88; M36:41 |
| 24 | M51 → M13 | E/D | `lease_revenue.posted.v1` com `ledger_ref` | M51:250 |
| 25 | M51 → M45 | D | Destino de fundo (RN-8); sem destino, lançamento rejeitado | M51:92; M45:38–39 |
| 26 | M51 → M32 | E | `lease_revenue.posted.v1` alimenta prestação de contas | M51:250; M32:216–221 |
| 27 | M51 → M20 | D | Fachadas e medios indoor pertencem a M20 | M51:16; M51:355 (D-9) |
| 28 | M52 → M11 | E/A | `staff.assignment_changed.v1` para reatribuição; tarefas reais em `GET/PATCH /v1/workforce/tasks` | M52:305; `apps/api/src/app.ts:162–165`; M11:158–163 |
| 29 | M52 → M3 | E | `staff.assignment_changed.v1` para portería | M52:305; M3:175 |
| 30 | M52 → M14 | E | `coverage.gap_detected.v1`, `performance_review.closed.v1` | M52:307,309 |
| 31 | M52 → M6 | E | `staff.competency_expiring.v1` e `coverage.gap_detected.v1` para avisos | M52:306–307; M6:128 |
| 32 | M52 → M39 | E | `shift_plan.published.v1` alimenta M39; agente com `coverage_mode = continuous` não é marcado | M52:308; M52:278 (RN-17); M39 sem tabela de eventos `[INFERÊNCIA]` |
| 33 | M52 → M16 / M23 / M24 | D | `staff_documents.file_ref` em M16; EPP em M23; vendor em M24 | M52:61 (D-10), M52:170 (RN-3), M52:202 |
| 34 | M52 → ApprovalRequest / kill switch | A/G | Reativação, afastamento e reatribuição cross-team exigem aprovação; afastamento = suspensão | M52:186 (RN-19); M52:426 (T-14); ADR-019:29–35 |

**Dependências de gate.** Por módulo, gates bloqueantes (fonte: `critico-consolidado.md`):

| Módulo | Gates bloqueantes | Estado no gate map |
|---|---|---|
| M49 | G-TENANT, G-PAY, G-FISC, G-COMPLIANCE-AUDIT, G-COMMS-PLATFORM, G-SCOPE | G-TENANT `en progreso` (L25) vs `abierto` (L80); G-PAY `en progreso` (L32); G-FISC `en progreso` (L31) |
| M50 | G-TENANT, G-FISC, G-PAY, G-LEGAL-OPS, D-M50-2 (G-INFRA-LEGAL) | G-LEGAL-OPS `abierto` (L43) |
| M51 | G-TENANT, G-PAY, G-FISC, G-LEGAL-ESIGN, G-LEGAL-ASM, G-LEGAL-COBRANZA, G-FIN-RECON, G-COMPLIANCE-AUDIT, G-MARKETPLACE, G-COMMS-PLATFORM | G-LEGAL-ESIGN `abierto` (L50); G-LEGAL-ASM `en progreso` (L29) vs `abierto` (L84); G-FIN-RECON `doc cumplido` (L45) |
| M52 | G-RH-LABORAL, G-RH-EVAL, G-RH-TIME-ENGINE, G-RH-PAYROLL-EXPORT, G-DPA-GEO, G-DPA-BIO-STAFF, G-AGENT-OPS, G-AGENT-OS | G-RH-LABORAL `abierto` (L57); G-AGENT-OPS `en progreso` (L74) vs `aberto` (`gates/cluster-agentes-integracoes.md:13`); G-AGENT-OS `abierto` (L36) |

---

## 3. Entidades compartilhadas e donos

| Entidade | Dono proposto | Consumidores | Situação e decisão |
|---|---|---|---|
| **Contraparte** (`counterparties`) | Nova entidade; dono técnico CTO | M51 `lease_counterparties` (PII cifrada, M51:167–168); M50 `counterparty_id` (M50:96); M49 `operator_id_ref` (M49:101); M8 cobrança | Reconciliar em uma tabela com `kind` ∈ {`resident`, `third_party`, `operator`, `vendor`}. **D-A2.** |
| **Contrato** (motor) | Recomendado: motor único `contracts` com `contract_kind` ∈ {`concession`, `lease`, `infra_use`} | M16 (documento), M36 (firma), M10 (acta), M26 (póliza) | Recomendação: **um motor** com status comum e tabelas por domínio como extensão (`concession_contracts` M49:101, `lease_agreements` M51, `infra_contracts` M50:96). Motivo: mesma máquina de estados (`draft→pending_signature→active→terminated/expired`), mesma firma e mesma aprovação. **D-A1.** |
| **Ativo** (bem físico) | M23 | M49 `asset_id` (M49:102), M50 `asset_id` (M50:95), M11 OT por `asset_id` | M23 é dono do bem; contrato não é dono do bem. |
| **Espaço comercial** (inventário) | M51 (`leasable_spaces`, dono declarado) | M49 `concession_spaces` (M49:102), M50 `infra_sites` (M50:95), M7 agenda | Inventário único; M49 e M50 referenciam por FK. **D-A3 = M51 D-2 ratificada.** |
| **Faturamento / cobrança** | M8 (`billing_charges`) | M51 `lease_periods` (M51 `charge_id`), M50 `infra.period.closed`, M49 receivable | M8 precisa de `counterparty_id` (hoje só `unit_id`, M8:69). **D-A4.** |
| **Pagamento** | M9 (`payment_intents`, M8:70) via `PaymentProvider` | M8, M51 (M51:249), M49 settlement | Saída de pagamento a terceiro: HUMAN_ONLY (D-A10). |
| **Contabilidade** | M13 | M49 (causación, M49:143), M50 (M50:132), M51 `ledger_ref` | Lançamento sempre por M13; nenhum módulo novo escreve diário direto. |
| **Tesouraria / destino de receita** | M45 (catálogo de fundos) | M49 RN-8 (M49:87), M51 RN-8 (M51:92) | M45 é stub (M45:31 sem tabela; M45:34 sem API). Dono do catálogo **D-A5** (= D-R2). |
| **Aprovação** (`ApprovalRequest`) | Mecanismo transversal (ADR-019 §2) | Todos; agente e humano (M52:186) | Dono de política: `D-14` (M52). **D-A12** referencia. |
| **Tarefa / posto** | M11 (tarefa, OT) e M52 (`staff_posts`, `shift_plans`, M52:277–279) | M3 portería, M7 bloqueio por OT, M39 | Tarefa é de M11; posto e escala são de M52. |
| **Ambiente / espaço comum** | M7 (reservas) consome M51 | M51 `leasable_spaces` | Ver "Espaço comercial". |
| **Agente / colaborador** | M52 (`staff_members`, `employment = agent`, D-16); runtime M42 (`agent_id`); kill switch e ApprovalRequest: M19 RN-16 e M52 D-14 | Todos os módulos que o agente opera | Cadastro em M52; mandato em §6. **D-A15 = M52 D-16.** |

---

## 4. Fluxos ponta a ponta

Legenda: **Ag** agente (dentro de mandato, §6); **Hu** humano; **HO** HUMAN_ONLY (ADR-019 §3). Toda ação de agente grava `AiRun` e `ToolCall` com o humano mandante (§6.2).

### (a) Concessão de vending com repasse mensal

Iniciador: **Hu** (administrador e consejo) aprova o contrato. A operadora é externa.

1. **Hu** (consejo) aprova o contrato com acta (`M49` `approval_act_id`, M49:101). **HO:** aprovação do consejo. Evento: `concession.contract.approved` (M49:139). Ferramenta: `POST /v1/concessions/:id/approval` (M49). Trilha: acta M10 + `ToolCall`.
2. **Hu** (operadora via portal) envia relatório mensal de vendas: `POST /v1/concessions/:id/sales-reports` (M49). Evento: `concession.sales_report.submitted` (M49:141).
3. **Ag** `agente-concesiones` valida o relatório (consistência, período, moeda do pack). Se dentro da tolerância de `approval_policies` (D-A9), aprova como segundo ator: `POST /v1/sales-reports/:id/approval` (M49). A regra `approved_by ≠ submitted_by` (M49:105) é a segregação de funções. Evento: `concession.sales_report.approved` (M49:142). Fora da tolerância: `ApprovalRequest` para humano (ADR-019 §2).
4. **Ag** calcula o settlement: canon fijo (m² × tarifa vigente) + `bps` × vendas brutas aprovadas (M49 RN-5, M49:84). Ferramenta proposta: `concession.settlement.compute` (`POST /v1/concessions/:id/settlements`, M49). Sem relatório aprovado → 422.
5. **Ag** submete o settlement; **Hu** aprova se acima do limite de valor (D-A9). Evento: `concession.settlement.approved` (M49:143). Consumidores: M8 (receivable, D-5 de M49), M45 (destino, RN-8 M49:87), M13 (causación, G-FISC), M34.
6. Cobrança e repasse: a cobrança à operadora segue M8 → M9. O **repasse** da PH à operadora (pagamento de saída a terceiro) é **HO** (D-A10): humano aprova no `ApprovalRequest`, com tesorero (M45) e CFO.
7. Trilha: `AiRun` do agente, `ToolCall` por tool, acta M10 da aprovação, auditoria M34 (M49:139–143).

### (b) Antena com canon anual

Iniciador: **Hu** (administrador) negocia; o contrato é aprovado pelo consejo.

1. **Hu** negocia e aprova o contrato (`infra.contract.approved`, M50:131). **HO:** aprovação do consejo e revisão jurídica (D-M50-2, G-INFRA-LEGAL). Arquivo em M16 (M50:131).
2. Canon anual: contrato `fijo_m2` ou `porcentaje_bruto` (M50:96). **Ag** `agente-infra` abre o período anual (`infra_revenue_periods`, M50:97) e calcula o valor a partir da tarifa com `source_ref` (sem constante, M50 RN-2 em M50:80).
3. **Hu** fecha o período: `POST /v1/infra/periods/:id/close` (M50). **HO:** fechamento contábil (G-FISC, ADR-019 §3). Evento: `infra.period.closed` (M50:132).
4. Consumidores: M8 gera o título (cobrança a `counterparty_id`, D-A4); M13 lança (M50:132).
5. Renovação: **Ag** consulta contratos com vencimento e cria obrigação em M44 (`infra.contract.expiring`, M50:134; RN-5 M50:83). A renovação em si é **HO** (ato contratual, G-LEGAL-ESIGN).
6. Trilha: `AiRun`, `ToolCall`, acta do consejo, evento em M34.

### (c) Eletroposto com medição e cobrança por consumo

Iniciador: **Ag** `agente-infra` ingere a leitura. A regra de cobrança por residente depende de Q-4 (M50 Q-5).

1. **Ag** registra leitura: `POST /v1/infra/meter-readings` ou `POST /v1/infra/meter-readings/import` (M50). Fontes P1 manual e P2 CSV (M50:18, M50:98). Evento: `infra.reading.recorded` (M50:133) → M23 (histórico do ativo).
2. Fechamento do período de medição. **HO:** fechamento contábil (G-FISC). Medição é imutável depois do fechamento; correção gera nova linha com motivo (M50 RN-4, M50:82).
3. Cálculo do consumo: delta entre leituras × tarifa com `source_ref`. Tarifa sem fonte não é inserida.
4. Cobrança ao operador (contrato) segue o modelo do contrato. Cobrança ao residente por kWh **bloqueada por Q-4**; sem rateio aprovado, não há cobrança ao residente (M50:24 proíbe fatura por kWh e revenda de energia).
5. Cobrança: `infra.period.closed` (M50:132) → M8 (`counterparty_id`, D-A4) → M9 `payment_intents`.
6. **HO:** correção de medição após fechamento (D-A11). Trilha: `AiRun`, `ToolCall`, `ApprovalRequest` quando há correção.

### (d) Locação de vaga extra por mês com inadimplência

Iniciador: **Hu** (administrador) aprova o contrato; **Ag** gera as cobranças mensais.

1. **Hu** aprova o contrato de locação (`lease_agreements` em `draft`, M51). Consejo ou asamblea quando exigido (M51 D-7). **HO:** assinatura (G-LEGAL-ESIGN, ADR-019 §3).
2. Firma completa em M36 → `document.signing.completed` (M51:256; M16:209). Só então o contrato vai a `active` (M51 RN-4, M51:88). Evento: `lease_agreement.activated.v1` (M51:247) → M8, M6, M34. Sem firma: `409 signature_pending` (M51:233).
3. Mensal: **Ag** `agente-locacion` gera `lease_periods` (`POST /v1/lease-agreements/:id/periods/generate`, M51) e emite `lease_period.charge_requested.v1` (M51:249). M8 cria `billing_charges` com `counterparty_id` (D-A4); M9 cria `payment_intents`.
4. Receita: `lease_revenue.posted.v1` (M51:250) → M13 (`ledger_ref`), M45 (destino, RN-8 M51:92), M32 (prestação de contas).
5. Inadimplência: **Ag** envia recordatorios dentro do mandato (ADR-019 §4) e respeita os limites de contato (Q-3, Ley 2300/2023, ADR-019 art. 3). Mora segue M8, com faixas pendentes de Q-10.
6. Cobrança jurídica e rescisão por inadimplência: **HO** (G-LEGAL-COBRANZA, D-A11). Evento de rescisão: `lease_agreement.terminated.v1` (M51:248) só depois da decisão humana.
7. Trilha: `AiRun`, `ToolCall` com o mandante, `ApprovalRequest` em toda exceção, eventos em M34.

### (e) Cobertura de posto de segurança quando faltar um vigilante

Iniciador: **sistema** (M52 detecta a lacuna); **Ag** cobre; **Hu** decide o que é físico.

1. Detecção: `coverage_requirements` (M52:278) versus `shift_plans` publicados (M52:279). Lacuna gera `coverage.gap_detected.v1` (M52:307) → M6, M14.
2. **Ag** `agente-personal` busca cobertura interna com competência (`staff_competencies`, M52:286) dentro da mesma equipe. Reatribuição com `staff.assignment_changed.v1` (M52:305). Reatribuição cross-team exige `ApprovalRequest` (M52 T-15).
3. **Ag** cobre as funções **digitais** do posto dentro do mandato: registro de visitas e acesso (M3, M12 `access.unlock.requested` em M12:178–181), monitoramento de alarmes (M21, M21:223), planilha de rondas. Ag escala ao humano por handoff com contexto quando a função exige presença física.
4. **HO:** qualquer ação física (intervenção, ronda física, revisão de alarme no local) e contratação de vigilante de terceiro (D-A12; CFO em ADR-019 §3; M52 §11.1).
5. **Ag** não altera `role_code` nem `valid_to` (M52 T-14, M52:426). Ativação de vínculo e assinatura de contrato de trabalho seguem o pré-cadastro (M52:202); a assinatura é HUMAN_ONLY (ADR-019 §3).
6. Trilha: `AiRun` com mandante (supervisor humano do posto, §6.2), `ToolCall`, `ApprovalRequest`, evento em M34.

---

## 5. Catálogo de eventos proposto

Formato: `<contexto>.<agregado>.<fato>.v<n>` (ADR-020:20). Subject = `type` (ADR-020:31). `coproperty_id` no envelope, não no subject. Eventos só via outbox (ADR-020, `proposed`). Eventos MQTT ficam só para hardware (M12). Pagamento e contrato não usam MQTT (M9:183).

**Tabela A — eventos novos (M49–M52), com sufixo `.v1`, conforme ADR-020:20.** Nome na coluna "Fonte" é o da spec.

| Evento proposto | Produtor | Consumidores | Fonte |
|---|---|---|---|
| `concession.contract.approved.v1` | M49 | M34, M23 | M49:139 |
| `concession.space.assigned.v1` | M49 | M23 | M49:140 |
| `concession.sales_report.submitted.v1` | M49 | M34 | M49:141 |
| `concession.sales_report.approved.v1` | M49 | M34 | M49:142 |
| `concession.settlement.approved.v1` | M49 | M8, M45, M13, M34 | M49:143 |
| `concession.terminated.v1` | M49 | M23, M26, M34 | M49 (tabela de eventos) |
| `infra.contract.approved.v1` | M50 | M16, M34 | M50:131 |
| `infra.period.closed.v1` | M50 | M8, M13 | M50:132 |
| `infra.reading.recorded.v1` | M50 | M23 | M50:133 |
| `infra.contract.expiring.v1` | M50 | M44 | M50:134 |
| `leasable_space.status_changed.v1` | M51 | M7, M14 | M51:246 |
| `lease_agreement.activated.v1` | M51 | M8, M6, M34 | M51:247 |
| `lease_agreement.terminated.v1` | M51 | M8, M6, M34 | M51:248 |
| `lease_period.charge_requested.v1` | M51 | M8, M9 | M51:249 |
| `lease_revenue.posted.v1` | M51 | M13, M35, M32, M14 | M51:250 |
| `staff.assignment_changed.v1` | M52 | M3, M11, M14 | M52:305 |
| `staff.competency_expiring.v1` | M52 | M6 | M52:306 |
| `coverage.gap_detected.v1` | M52 | M6, M14 | M52:307 |
| `shift_plan.published.v1` | M52 | M39 | M52:308 |
| `performance_review.closed.v1` | M52 | M14 | M52:309 |

**Tabela B — eventos existentes que os módulos novos consomem ou que já têm nome em outra forma (conflito em §11).**

| Evento (nome na spec) | Produtor | Consumidores | Forma proposta | Fonte |
|---|---|---|---|---|
| `billing.charge.created` | M8 | M9, M14 | `billing.charge.created.v1` (D-A6) | M8:100 |
| `billing.allocation.created` | M8 | M13, M9 | `billing.allocation.created.v1` (D-A6) | M8:100; M9:178–180 |
| `payment.settled` | M9 | M8, M13 | `payment.settled.v1` (D-A6; ADR-002) | M9:176–180 |
| `payment.intent.approved` | M9 | M8, M35 | D-9 de M9 decide o nome (D-A6) | M9:178 |
| `document.signing.completed` | M16 (consumido por M51, M36) | M51, M49, M16 | `document.signing.completed.v1` (D-A6, D-A8) | M16:209; M51:256 |
| `sign.envelope.completed` | M36 (proposta, conflito) | M16 | Remover, ou manter só um nome (D-A6) | M36:41 |
| `accounting.journal_entry.posted` | M13 | M14, M34 | `.v1` (D-A6) | M13:291–297 |
| `accounting.period.closed` | M13 | M34, M14, M31 | `.v1` (D-A6) | M13:291–297 |
| `fiscal.document.issued` | M13 | M8, M34 | `.v1` (D-A6) | M13:291–297 |
| `pqrs.case.created.v1` | M5 | M11, M6 | Já com `.v1` | M5:132–133 |
| `workforce.task.assigned.v1` / `completed.v1` | M11 | M14, M6 | Já com `.v1` | M11:158–163 |
| `workforce.work_order.status_changed.v1` | M11 | M6, M7 | Já com `.v1` | M11:158–163 |
| `asset.status_changed.v1` | M23 | M11, M14 | Já com `.v1` | M23:164–167 |
| `asset.warranty_expiring.v1` | M23 | M6 | Já com `.v1` | M23:164–167 |
| `communications.notice.published.v1` | M6 | M34 | Já com `.v1` | M6:128 |
| `governance.assembly.convened.v1` … `acta_signed.v1` | M10 (acta_signed: M36) | M6, M16, M34, M46 | Já com `.v1` | M10:183–188 |
| `ads.campaign.approved.v1` | M29 | M34, M9 | Já com `.v1` | M29:233 |
| `ParcelReceived` / `ParcelDelivered` | M4 | M6, KPI | `parcel.received.v1` (PascalCase, conflito) | M4:142–145 |
| `iot.broker.down` | M12 / monitor | M34, operação | `iot.broker.down.v1` (sem topic de integração, M12 D-12) | M3:175; M12:178–181 |

**Tabela C — eventos propostos sem fonte no repositório (`[INFERÊNCIA]`).** Ficam aqui porque o ADR-019 descreve o mecanismo mas não nomeia eventos.

| Evento proposto | Produtor | Consumidores | Base |
|---|---|---|---|
| `approval.request.created.v1` | Mecanismo de aprovação | Humano responsável, M34 | `[INFERÊNCIA]` (ADR-019:29–35 cita `ApprovalRequest` sem evento) |
| `approval.request.resolved.v1` | Mecanismo de aprovação | Agente solicitante, M34 | `[INFERÊNCIA]` |
| `agent.kill_switch.activated.v1` | Mecanismo de kill switch | Todos os módulos com agente, M34 | `[INFERÊNCIA]` (ADR-019:29–35; M52:186 RN-19) |
| `agent.run.completed.v1` | Runtime do agente | M34 (trilha) | `[INFERÊNCIA]` (`AiRun` citado em ADR-019 e M52:186) |

---

## 6. Mandato de agentes

### 6.1 Regras de funcionário (ajuste do CEO, proposta D-A15 = M52 D-16)

(a) **Mesmo RBAC humano.** O Role de cada agente vem de `apps/api/src/auth/roles.ts:6–19`, pelo mesmo modelo de um humano de mesmo cargo (M52 RN-14). Nunca `platform_operator`; sem superusuário. Role fora de `roles.ts` não é atribuído: a atribuição retorna 400 `role_not_in_rbac` até a decisão D-17 (M52:487). Papéis de domínio (`vigilancia`, `administrativo_conjunto`, etc.) ficam no catálogo de cargos (M52 `staff_role_catalog`, M52:253) e não concedem acesso a outro módulo (M52 D-5, M52:475).

(b) **Segregação de funções igual à humana.** `approved_by ≠ submitted_by` (M49:105); agente não aprova o que criou ou executou (M52 RN-15, 403 `segregation_of_duties`); agente não altera `role_code` nem `valid_to` (M52 T-14, M52:426); reatribuição cross-team exige `ApprovalRequest` aprovada por humano diferente do solicitante (M52 T-15, M52:427).

(c) **Cargo, função e supervisor.** Cada agente é um `staff_members` com `employment = agent` (M52 D-16, M52:65 e M52:486). Campos obrigatórios (M52 RN-13): `agent_id` (registro do runtime, M42), `full_name` (nome de exibição; sem documento, telefone ou e-mail), `funcion`, `role_code` (cargo), `team_code` (área), `supervisor_staff_id` apontando a humano ativo, `coproperty_id` e `country_code`. Sem um deles: 400 `agent_profile_incomplete`. Função de posto: `staff_posts` (M52:277).

(d) **HUMAN_ONLY e ApprovalRequest valem para agente com a mesma regra.** Nenhuma exceção por ser agente.

(e) **24/7.** Cobertura contínua por posto é `coverage_mode = continuous` (M52 RN-17, M52:278). Agente em escala contínua não passa por marcação de ponto (M39 não se aplica; o registro de execução é `AiRun` início e fim mais `ToolCall`, M52 RN-17). O supervisor humano responde pelo posto e revisa o expediente periodicamente (M52 RN-18, M52:185).

(f) **Suspensão = kill switch; desligamento = revogação.** Afastamento ou suspensão (`staff_assignments.status = suspended`) aciona kill switch e manda pendências à fila humana (M52 RN-19, M52:186; RN-21). Reativação só por `ApprovalRequest` aprovada por humano diferente do solicitante (M52:186). Desligamento revoga permissões do `staff_members` e dos mandatos; é emenda proposta ao ADR-019 §3 (M52 D-11, M52:481), pendente CEO + Legal.

(g) **Trilha com mandante.** Toda ação de agente grava `AiRun` (cabeçalho) e `ToolCall` (cada chamada, com resultado, inclusive negado, M52 T-14) com `mandante_staff_id` (humano responsável). Append-only.

(h) **Handoff com pacote de contexto.** Quando o agente não pode atuar (suspensão, fora de mandato, sem permissão, erro repetido ou excepção sem resposta no prazo D-15), a tarefa vai ao supervisor humano ou ao humano de plantão do `team_code`, com `run_id`, tarefa, último `ToolCall`, motivo, prazo e ações já executadas. Sem pacote, não há handoff (M52 RN-21, M52:188). Abre `ApprovalRequest` quando a decisão exige aprovação (ADR-019 §2).

### 6.2 Mandato por módulo

Nomes de tool: proposta. Limite de valor: `approval_policies` por coproperty (D-A9). Enquanto D-A9 não for decidida, o agente não tem mandato de valor (bloqueio por padrão).

| Módulo / agente | Ferramentas (proposta) | Limite de valor | Dados acessíveis | HUMAN_ONLY |
|---|---|---|---|---|
| `agente-concesiones` (M49) | `concession.sales_report.validate`, `concession.sales_report.approve` (dentro de tolerância), `concession.settlement.compute`, `concession.settlement.submit` | Dentro de `approval_policies` (D-A9) | Contratos, relatórios, espaços; sem PII de operadora persona natural além do necessário (`pii_class = personal`, M49:101) | Aprovação do contrato (acta); repasse a terceiro (D-A10); rescisão (D-A11) |
| `agente-infra` (M50) | `infra.meter_reading.record`, `infra.meter_reading.import`, `infra.period.prepare` | Período calculado; sem valor de cobrança sem D-A9 | Sites, contratos, medições; sem revenda de energia (M50:24) | Fechamento contábil (G-FISC); correção após fechamento (D-A11); assinatura (G-LEGAL-ESIGN) |
| `agente-locacion` (M51) | `lease.period.generate`, `lease.charge.request`, `lease.collection.reminder`, `lease.revenue.post` | Mensalidade de contrato aprovado; sem alterar tarifa (D-6 de M51, RN-5 M51:89) | Contratos, cobranças, contato do locatário; PII cifrada (M51 Q-9) | Assinatura (G-LEGAL-ESIGN); cobrança jurídica (G-LEGAL-COBRANZA); rescisão (D-A11) |
| `agente-admin-conjunto` (M52) | `staff.pre_register`, `staff.schedule.draft`, `coverage.analyze`, `staff.reassign.same_team` | Não se aplica | `staff_*`, escalas, competências; sem dados de saúde (G-DPA-BIO-STAFF) | Desligamento (M52 D-11); afastamento disciplinar (M52 D-12); contrato de trabalho (ADR-019 §3, G-LEGAL-ESIGN) |
| `agente-personal` (M52) | `shift_plan.publish` (condicional), `staff.assignment.request`, `coverage.gap.escalate` | Não se aplica | Escalas, competências, tarefas M11 | Reatribuição cross-team (M52 T-15 → ApprovalRequest); contratação de terceiros (D-A12) |
| `agente-cobranza` (M8/M51) | `billing.collection.reminder`, `billing.reconcile` (proposta) | Sem negociação de valor | Cartera, contatos | Cobrança jurídica (G-LEGAL-COBRANZA, ADR-019 §3) |

---

## 7. Contrato de API (namespaces propostos)

Não repete endpoints de M49–M52 nem de módulos existentes. Lista somente o que é transversal e não existe em spec. Todas as rotas são proposta.

| Rota proposta | Método | Finalidade | Idempotência |
|---|---|---|---|
| `/v1/counterparties` | GET, POST; PATCH `/:id` | Contraparte única (D-A2) | `Idempotency-Key` em POST |
| `/v1/contracts` | GET (índice cruzado por `contract_kind`) | Leitura unificada do motor (D-A1) | Não se aplica (leitura) |
| `/v1/approval-requests` | GET, POST; POST `/:id/resolve` | `ApprovalRequest` (ADR-019 §2; M52 D-14) | `Idempotency-Key` em POST e resolve |
| `/v1/ai-runs` | GET; GET `/:id/tool-calls` | Trilha append-only (somente leitura) | Não se aplica |
| `/v1/agents/:staff_id/suspension` | POST | Kill switch do agente (suspende mandato) | `Idempotency-Key` |
| `/v1/agents/:staff_id/revocation` | POST | Desligamento: revoga permissões (D-A13) | `Idempotency-Key` |
| `/v1/kill-switches` | GET; PUT por escopo | Kill switch por módulo e coproperty (D-A13) | `Idempotency-Key` em PUT |
| `/v1/approval-policies` | GET; PUT | Limites de valor do mandato (D-A9) | `Idempotency-Key` em PUT |
| `/v1/treasury/revenue-destinations` | GET; POST (dono M45) | Catálogo de fundos por país (D-A5). M45 não tem API hoje (M45:34) | `Idempotency-Key` em POST |

**Erro estruturado.** Padrão proposto: `{ "error": { "code": "<snake_case>", "message_es_co": "<texto>" } }` (M8, M51). Conflitos em §11 (C-5). Códigos de idempotência: 409 `idempotency_conflict` quando a chave é reutilizada com corpo diferente. Códigos existentes em M49 (`{ error: "<code>", message }`) e M7 (`{ error, message }`, `errors.ts:32–40`) entram em D-A8.

**Idempotência.** Obrigatória em escritas financeiras e aprovações (M8:95; M51 `Idempotency-Key` em `lease_periods`). Tabela compartilhada `api_idempotency_keys` (D-A7; proposta vinda de M49 §8).

**Paginação.** `?cursor=&limit=` com `limit` máximo 100; resposta `{ "data": [...], "next_cursor": "..." }` `[INFERÊNCIA]` (nenhum módulo lido define paginação).

---

## 8. Modelo de dados compartilhado

**Tabelas novas (propostas, sem migration).**

| Tabela | Motivo | Campos-chave | Decisão |
|---|---|---|---|
| `contracts` | Motor único de contrato (D-A1) | `id`, `coproperty_id`, `country_code`, `contract_kind`, `status`, `counterparty_id`, `document_id` (M16), `approval_act_id` (M10), `policy_id` (M26) | D-A1 |
| `counterparties` | Contraparte única (D-A2) | `id`, `coproperty_id`, `kind`, `country_code`, `document_hmac`, `document_enc` (M51 Q-9) | D-A2 |
| `approval_requests` | Mecanismo ADR-019 §2 | `id`, `coproperty_id`, `requested_by` (agente ou humano), `approver_staff_id`, `scope`, `status`, `expires_at` | D-A12 |
| `approval_policies` | Limites de valor (D-A9) | `id`, `coproperty_id`, `country_code`, `module`, `max_amount_minor`, `version` | D-A9 |
| `ai_runs` / `tool_calls` | Trilha append-only | `id`, `coproperty_id`, `mandante_staff_id`, `agent_staff_id`, `tool`, `result`, `created_at` | Ratifica M52 §4.4 |
| `kill_switches` | Kill switch por escopo | `id`, `scope` (agent, module, coproperty, platform), `coproperty_id`, `active`, `reason` | D-A13 |
| `api_idempotency_keys` | Idempotência compartilhada | `key`, `coproperty_id`, `route`, `request_hash`, `response` | D-A7 |
| `revenue_destinations` | Catálogo de fundos (D-A5) | `id`, `coproperty_id`, `country_code`, `fund_code`, `source_ref` | D-A5 (dono M45) |

**Reaproveitamento (sem tabela nova).**

| Necessidade | Tabela existente | Ajuste |
|---|---|---|
| Cobrança a não residente | `billing_charges` (M8:69) | Adicionar `counterparty_id`, `unit_id` nulo (D-A4) |
| Pagamento | `payment_intents` (M8:70 → M9) | Nenhum |
| Lançamento de receita | `ledger_allocations` (M8:71) e M13 | `ledger_ref` (M51) |
| Espaços comuns | `leasable_spaces` (M51) | M49 `concession_spaces` e M50 `infra_sites` referenciam (D-A3) |
| Bem físico | M23 `assets` | `asset_id` nulo em M49/M50 |
| Funcionário / agente | `staff_members`, `staff_assignments` (M52:252–294) | `employment = agent` (M52 D-16) |
| Tarefa | M11 `workforce.tasks` (`app.ts:162–165`) | Nenhum |
| Documento | M16 `documents` | `document_id` (M49:101, M51, M52:61) |
| Firma | M36 | Nome de evento em C-11 |

**Não se cria nenhuma tabela de receita de concessão fora de `concession_settlements` (M49:106) e `lease_revenue_entries` (M51).** Motivo: C-1 (receita de bem comum misturada com cuota, M51:380).

---

## 9. Multi-tenant e RLS

- `coproperty_id` obrigatório em todas as entidades novas: `contracts`, `counterparties`, `approval_requests`, `approval_policies`, `ai_runs`, `tool_calls`, `kill_switches`, `api_idempotency_keys`, `revenue_destinations`, e nas tabelas de M49–M52 (M49:97; M50:95–98; M51:335). Base: ADR-001 (`adr/ADR-001-multi-tenant-rls.md`); código de referência `apps/api/src/tenant/rls.ts:20–29` (`withUserContext`), `:31` (`withTenantContext`).
- `country_code` onde a regra depende de país: `contracts`, `counterparties` (tipo de documento), `staff_members`, `staff_assignments`, `competency_requirements`, `shift_plans`, `approval_policies`, `revenue_destinations`, `infra_regulatory_profiles` (M50:101). Sem `country_code` → 400 `country_code_required` (M52 RN-12, M52:179).
- Valores de tarifa e percentual são linhas com `source_ref`, nunca constante (M49 RN-3 M49:82; M51 RN-5 M51:89; M50 RN-2 M50:80).
- **G-TENANT é bloqueante.** Nenhuma tabela nova entra em código sem RLS e teste de vazamento entre tenants. Estado: `en progreso` (`critico-consolidado.md:25`) vs `abierto` (L80), conflito C-2.
- Testes de aceitação propostos: `coproperty_id` obrigatório; leitura cruzada devolve zero linhas; `counterparties` com PII cifrada não vaza entre tenants.

---

## 10. Ordem de implementação por dependência (ondas)

| Onda | Escopo | Gates que bloqueiam | Depende de |
|---|---|---|---|
| **0 — Fundação transversal** | ADR-020 aceito (envelope, outbox); `approval_requests`, `approval_policies`, `ai_runs`, `tool_calls`, `kill_switches`, `api_idempotency_keys`; D-A1, D-A6, D-A7, D-A8, D-A9, D-A13 | G-TENANT, G-COMMS-PLATFORM (`propuesto`), G-AGENT-OPS | Decisões CEO + CTO |
| **1 — Pessoas e agentes** | `staff_members` com `employment = agent`; cargo, supervisor e `coproperty_id` (M52 §3.3); pré-cadastro | G-RH-LABORAL, G-DPA-GEO, G-DPA-BIO-STAFF, G-AGENT-OS, G-RH-TIME-ENGINE | Onda 0; D-A15 (M52 D-16) |
| **2 — Inventário e contraparte** | `counterparties` (D-A2); `leasable_spaces` (M51, D-A3); `billing_charges.counterparty_id` (D-A4) | G-TENANT, G-FISC (para M8) | Onda 0 |
| **3 — Contratos** | `contracts` (D-A1); `lease_agreements` (M51), `concession_contracts` (M49), `infra_contracts` (M50) como extensão; firma M36 | G-LEGAL-ESIGN, G-LEGAL-ASM, G-LEGAL-OPS, G-LEGAL-COBRANZA | Ondas 1 e 2 |
| **4 — Fluxos financeiros** | Settlement de concessão (M49), período de infra (M50), `lease_periods` e receita (M51); M8 e M9 em uso; M13 | G-PAY, G-FISC, G-FIN-RECON, G-SCOPE | Onda 3; D-A5 (M45) |
| **5 — Medição e cobertura 24/7** | Leituras de medidor (M50); cobertura contínua (M52); `coverage.gap_detected.v1` | G-AGENT-OPS, G-RH-TIME-ENGINE | Ondas 1 e 4 |
| **6 — Marketplace e mídia** (fora de escopo desta onda) | Comissão marketplace (D-R3); M20 e M29 | G-MARKETPLACE, G-LEGAL-MKT, G-ADS | Decisão D-R3 (CEO+CFO+CCO) |

Regra de ordem: nenhuma onda começa antes do gate de sua linha. G-TENANT vale para todas.

---

## 11. Conflitos de fonte

Cada conflito tem D-n ou D-A e dono.

| # | Conflito | Fontes | D-n / dono |
|---|---|---|---|
| C-1 | IDs M1–M48 colidem com M49–M52; M41 inexistente | `catalogo-modulos.md`; M49:3 | M49 D-1 / CEO + PM |
| C-2 | G-TENANT `en progreso` vs `abierto` | `critico-consolidado.md:25,109,127` vs `:80,327` | PM / CTO |
| C-3 | G-SCOPE `cumplido` vs `en progreso` vs `abierto` | `critico-consolidado.md:38` vs `:126` vs `:91` | PM |
| C-4 | G-AGENT-OPS `en progreso` vs `aberto` | `critico-consolidado.md:74` vs `gates/cluster-agentes-integracoes.md:13` | CTO / PM |
| C-5 | Formato de erro: M7 `{error,message}`; M8/M51 `{error:{code,message_es_co}}`; M16 códigos MAIÚSCULOS; M49 `{error,message}` | M7 `apps/api/src/tenant/errors.ts:32–40`; M8:95; M16:197; M49 | D-A8 / CTO |
| C-6 | `billing_charges` só com `unit_id` vs `counterparty_id` exigido | M8:69 vs M50:96, M51:168, M51 D-4 | D-A4 / dono M8 + CFO |
| C-7 | Valores monetários: `amount_cents` (M8) vs `amount_minor` (M49, M51) vs `value_ref_minor` (M23 RN-5) | M8:59 (RN-9); M51 RN-9 / D-12; M23 | CFO + CTO |
| C-8 | Mora: 31 dias (M8) vs faixas da análise (R7) | M8; `analise-receitas-condominio.md` R7 | Q-10 / dono M8 |
| C-9 | ID de documento duplicado | M16 vs M52 D-10 | M52 D-10 / dono M16 |
| C-10 | Versão de evento: `.v1` (M5, M11, M23, M29, M51, M52) vs sem sufixo (M8:100, M9:176–180, M13:291–297, M16:206–210, M49:139–143, M50:131–134) vs PascalCase (M4:142–145) | ADR-020:20 manda `.v<n>` | D-A6 / CTO |
| C-11 | `document.signing.completed` (M16:209; consumido por M51:256) vs `sign.envelope.completed` (M36:41) | M16, M36 | D-A6 / donos M16 e M36 |
| C-12 | `payment.intent.approved` (M9:178) vs `payment.settled` (ADR-002) | M9, ADR-002 | M9 D-9 / dono M9 |
| C-13 | Gates com dois estados: G-LEGAL-MKT, G-LEGAL-ASM, G-FISC, G-PAY | `critico-consolidado.md:27,29,31,32` vs `:82,84,86,87`; M51 D-13 | M51 D-13 / PM + asesor |
| C-14 | `concession.settlement.approved` consumido por M8 e M45 sem gate pronto | M49:143; M45 sem gate próprio | D-A5 / dono M45 |
| C-15 | Alternativa "estender M8" para fundos mistura caixa de fundos | M45:55 | D-A5 / CFO |
| C-16 | `administrativo_conjunto` é grupo de primeira classe vs papel operativo | M52:252; produto `modulo-personal-colaboradores.md` | M52 D-3 / CEO |
| C-17 | `ShiftPlan` (M52:279) vs `StaffShift` (produto e M39) | M52 D-4 | M52 D-4 / CHRO |
| C-18 | `iot.broker.down` no runbook sem topic de integração | M12:178–181; M12 D-12 (`M12:313`) | M12 D-12 / dono M12 |
| C-19 | Inventário de espaço em três lugares: M49 `concession_spaces`, M50 `infra_sites`, M51 `leasable_spaces` | M49:102; M50:95; M51:355 | D-A3 / CEO + CTO |
| C-20 | Papéis de domínio (`agente-personal`, `administrativo`) não existem em `roles.ts:6–19` | `apps/api/src/auth/roles.ts:6–19`; M52:127 | M52 D-5 / CTO + CHRO |
| C-21 | M45 sem tabela e sem API, mas `ApprovalRecord` de fixture cita `module_ref = "M36" \| "M32" \| "M10"` | M45:31,34; `apps/api/src/modules/domain/dev-fixtures.ts:7–18` | Dono M45 / CFO |
| C-22 | Fixtures reais de tarefa e reserva (`app.ts:153–165`) são rotas de fixture, não de spec | `apps/api/src/app.ts:153–165`; M7:101–121; M11:141–150 | Dono M7 e M11 / CTO |

---

## 12. Decisões pendentes consolidadas

Decisões deste documento (`D-A*`), mais referências a decisões já abertas nas specs (não repetidas).

| ID | Decisão | Dono | Bloqueia |
|---|---|---|---|
| D-A1 | Motor de contrato único `contracts` (`contract_kind`) vs quatro tabelas. Recomendado: único, extensões por domínio | CTO + CEO | Onda 3 |
| D-A2 | Entidade única `counterparties` (reconcilia M51 `lease_counterparties`, M50, M49, M8) | CTO + Legal (PII) + CFO | Ondas 2–4 |
| D-A3 | Inventário comum `leasable_spaces` (dono M51); M49 e M50 referenciam (ratifica M51 D-2) | CEO + CTO | Onda 2 |
| D-A4 | `billing_charges` com `counterparty_id` e `unit_id` opcional (muda M8:69) | Dono M8 + CFO (ref. M51 D-4, M49 D-5) | Onda 2 |
| D-A5 | Catálogo de destino de receita (fundos) em M45; decisão de não estender M8 | CFO + asesor (= D-R2) | Ondas 4 |
| D-A6 | Padrão de nome de evento `.v<n>` (ADR-020:20) e migração dos nomes sem versão (C-10, C-11, C-12) | CTO | Onda 0 |
| D-A7 | Tabela compartilhada `api_idempotency_keys` (proposta de M49 §8) | CTO | Onda 0 |
| D-A8 | Envelope de erro único (C-5) | CTO + SA | Onda 0 |
| D-A9 | Limites de valor por agente em `approval_policies`. Sem decisão, o agente não tem mandato de valor | CEO + CFO (= D-R1, D-R4) | Ondas 1 e 4 |
| D-A10 | HUMAN_ONLY adicional: pagamento de saída a terceiro (repasse de concessão, pago a operador de infra) | CFO (ADR-019 §3) | Onda 4 |
| D-A11 | HUMAN_ONLY adicional: rescisão de contrato de locação, concessão ou infra; correção de medição após fechamento | CEO + asesor legal | Onda 3 |
| D-A12 | Funções físicas de posto (ronda física, intervenção, contratação de vigilante) são HUMAN_ONLY; dono da política de `ApprovalRequest` (M52 D-14) | COO + Legal + asesor (Q-2) | Onda 5 |
| D-A13 | Hierarquia do kill switch: agente, módulo, coproperty e plataforma | CTO + CEO | Onda 0 |
| D-A14 | Ferramentas MCP por adaptador (ADR-017) com nomes aprovados | CTO | Onda 0 |
| D-A15 | Agente como colaborador (= M52 D-16). Não é ADR aceito | CEO + CHRO + Legal + CTO | Onda 1 |

**Referências a decisões já abertas nas specs (não repetidas):** M49 D-1 a D-12; M50 D-M50-1, D-M50-2, D-R1 a D-R3; M51 D-1 a D-13; M52 D-1 a D-17; análise D-R1 a D-R6 (`docs/programa/analise-receitas-condominio.md`).

---

## 13. Perguntas ao asesor (sem parecer)

- **Q-1 (Ley 675).** Contratos de concesión, locación e infraestructura com terceiros em PH: qual o rito de aprovação (consejo, asamblea) e quais limites valem. Refs.: M51 Q-6, M49 Q-2 (destino de receita e aprovação).
- **Q-2 (vigilancia).** Quais funções de posto de vigilancia podem ser exercidas sem presença física, e quais obrigações legais exigem presença humana. Ref.: M52 Q-2.
- **Q-3 (Ley 2300/2023).** Aplicabilidade a cobrança de PH e limites de contato automatizado (ADR-019 art. 3).
- **Q-4 (eletroposto).** Regra de rateio do consumo a residentes. Ref.: M50 Q-5.
- **Q-5 (percentual).** Faixa de percentual sobre faturamento bruto e tratamento tributário (IVA, retenciones). Refs.: M49 Q-1, M51 Q-7, M51 Q-8 (RN-7).
- **Q-6 (firma e documento eletrônico).** Validade de documento eletrônico e firma para contratos de locação e concessão (ADR-005; Ley 527/1999 `[PENDENTE-ASESOR]`, ADR-019).
- **Q-7 (responsabilidade do agente).** Imputação legal de ações feitas por agente com humano mandante. Ref.: M52 D-16.
- **Q-8 (dados pessoais).** Base legal e retenção de dados de locatários e operadores persona natural (Ley 1581). Refs.: M51 Q-9, M52 Q-1.
- **Q-9 (seguro).** Exigência e mínimos de RC da operadora de concesión. Ref.: M49 Q-5; M26 RN-6.
- **Q-10 (mora).** Prazo e juros de mora na cobrança de PH: 31 dias (M8) ou faixas (análise R7). Ref.: C-8.

---

## 14. Link check

Links relativos escritos neste documento (base: `docs/architecture/`). Resultado da verificação: ver linha de resumo ao final desta seção.

| Link | Alvo |
|---|---|
| `../specs/modulos/M49-concesiones-autoservicio.md` | M49 |
| `../specs/modulos/M50-infraestructura-energia-telecom.md` | M50 |
| `../specs/modulos/M51-locacion-espacios-ociosos.md` | M51 |
| `../specs/modulos/M52-equipo-operativo.md` | M52 |
| `../specs/modulos/README.md` | padrão de módulos |
| `../programa/critico-consolidado.md` | mapa de gates |
| `../programa/analise-receitas-condominio.md` | análise de receitas |
| `../programa/gates/cluster-agentes-integracoes.md` | gate de agentes (C-4) |
| `multi-pais-nucleo-y-adaptadores.md` | multi-país |
| `adr/ADR-001-multi-tenant-rls.md` | RLS |
| `adr/ADR-002-wompi-payment-flow.md` | pagamento |
| `adr/ADR-005-firma-electronica-esign.md` | firma |
| `adr/ADR-007-colombian-labor-time-engine.md` | jornada |
| `adr/ADR-013-agent-os-platform-runtime.md` | runtime de agentes |
| `adr/ADR-017-external-services-mcp-adapters.md` | adaptadores MCP |
| `adr/ADR-019-operacion-por-agentes-humanos-residuales.md` | operação por agentes |
| `adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md` | eventos |
| `../specs/modulos/M3-porteria.md` | portería |
| `../specs/modulos/M4-paqueteria.md` | paquetería |
| `../specs/modulos/M5-pqrs.md` | PQRS |
| `../specs/modulos/M6-comunicaciones.md` | comunicações |
| `../specs/modulos/M7-reservas.md` | reservas |
| `../specs/modulos/M8-cartera.md` | cartera |
| `../specs/modulos/M9-pagos-en-linea.md` | pagamentos |
| `../specs/modulos/M10-asambleas.md` | assembleias |
| `../specs/modulos/M11-mantenimiento.md` | manutenção |
| `../specs/modulos/M12-iot-mqtt.md` | IoT e MQTT |
| `../specs/modulos/M13-fiscal-contabilidad.md` | fiscal e contabilidade |
| `../specs/modulos/M14-dashboards.md` | dashboards |
| `../specs/modulos/M16-documentos-contratos.md` | documentos e contratos |
| `../specs/modulos/M20-medios-indoor.md` | medios indoor |
| `../specs/modulos/M21-seguridad-conjunto.md` | segurança |
| `../specs/modulos/M23-patrimonio.md` | patrimônio |
| `../specs/modulos/M24-proveedores.md` | fornecedores |
| `../specs/modulos/M26-seguros.md` | seguros |
| `../specs/modulos/M29-ads.md` | ads |
| `../specs/modulos/M30-parceiros.md` | parceiros |
| `../specs/modulos/M32-rendicion-licitaciones.md` | prestação de contas |
| `../specs/modulos/M34-compliance.md` | compliance |
| `../specs/modulos/M35-finanzas-conciliacion.md` | conciliação |
| `../specs/modulos/M36-firma-aprobaciones.md` | firma e aprovações |
| `../specs/modulos/M39-asistencia.md` | assistência |
| `../specs/modulos/M44-calendario-obligaciones.md` | calendário de obrigações |
| `../specs/modulos/M45-tesoreria-consejo.md` | tesouraria |
| `../specs/modulos/M46-secretaria-asamblea.md` | secretaria de assembleia |
| `../specs/modulos/M42-agent-os.md` | runtime de agentes (`agent_id`) |
| `../specs/modulos/M19-ia-canales.md` | IA e canais; RN-16 de kill switch e ApprovalRequest (citado por M52 D-14) |

Verificação executada: (1) links markdown relativos neste documento: 0; (2) caminhos relativos em crase (`../specs/...`, `../programa/...`, `adr/...`) testados por existência a partir de `docs/architecture/`: 0 quebrados. Nomes de arquivo citados sem caminho (ex.: `critico-consolidado.md`) são citações, não links, e ficam fora do check.

Observação de escopo: referências de código (`apps/...`) e `path:line` estão em código inline, não em links, e não entram neste check.
