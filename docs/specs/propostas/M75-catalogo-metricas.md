---
modulo: M75
anexo: catalogo-metricas
estado: parcial
completude: 30
dono: ARQ
prioridade: P1
---

# M75 Catálogo de métricas e matriz de gaps de emissão (rascunho)

Complementa [M75](M75-vision-360-analytics-prediccion.md). Estado: `documentado`, para debate. Fórmulas são a definição de referência; versão `v1`, mudança cria `v2` sem reescrever histórico.

Convenções:
- Chave `dominio.nombre`. Unidades: `count`, `minor` (centavos COP, bigint), `bps` (1 % = 100), `seconds`, `gauge_count`.
- Grão diário no fuso da copropiedad. Semana e mês por soma ou recálculo da razão (nunca média de razões).
- Dono = módulo que emite o dado e responde pela correção. Eventos propostos com 4 segmentos + `.vN`; nomes finais seguem o registro do ADR-034.
- Fonte hoje: `T` tabela já na `main`; `T+` tabela em PR aberto; `S` só spec (sem tabela). Emissão: `E0` já emite evento; `E1` falta evento (o módulo dono deve emitir); `SN` coleta por foto diária de estado, sem evento.
- Público: `A` admin PH, `D` director (carteira, agregado), `C` consejo (leitura), `P` plataforma (só tabelas `platform_*`). Sensível `*` gera `DashboardWidgetViewed`.

## 1. Finanzas y cartera (M8, M9, M13, M35, M45, M54, M55, M58)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| cartera.billed_minor | Σ cobrado emitido no dia | minor | S, E1 `cartera.charge.invoice.issued.v1` | M8 | A D C * |
| cartera.collected_minor | Σ pago aplicado | minor | S, E1 `payments.payment.charge.applied.v1` | M9 | A D C * |
| cartera.collection_rate_bps | collected ÷ billed do período | bps | derivada | M75 | A D C * |
| cartera.overdue_balance_minor | saldo vencido no fim do dia | minor | S, SN | M8 | A D C * |
| cartera.aging_bucket_minor | saldo vencido por faixa (1-30, 31-60, 61-90, 91+; faixas D-2 do M8) | minor | S, SN | M8 | A D C * |
| cartera.delinquent_units_bps | unidades com mora ÷ unidades ativas (só razão, sem lista) | bps | S, SN | M8 | A D C * |
| cartera.payment_agreements_active | acuerdos de pago vigentes | gauge_count | S, E1 `cartera.agreement.payment.activated.v1` | M54 | A D * |
| cartera.agreements_compliance_bps | acuerdos cumpridos ÷ vencidos no período | bps | S, E1 | M54 | A D * |
| cartera.days_sales_outstanding | saldo vencido ÷ cobrança média diária 90 d | seconds | derivada | M75 | A D C * |
| payments.online_share_bps | pagos online ÷ pagos totais | bps | S, E1 | M9 | A D |
| payments.failure_rate_bps | pagos recusados ÷ tentativas | bps | T (`wompi_webhook_events`), E1 | M9 | A D P |
| finance.expense_minor_by_rubric | gasto por rubro | minor | S, E1 `finance.expense.entry.posted.v1` | M13 | A D C * |
| finance.budget_execution_bps | gasto acumulado ÷ orçamento do rubro | bps | S, E1 `finance.budget.version.approved.v1` | M13 | A D C * |
| finance.reserve_fund_minor | saldo do fondo de imprevistos (Ley 675 art. 35) | minor | S, SN | M13 | A D C * |
| finance.cash_runway_days | saldo de caixa ÷ saída média diária 90 d | seconds | derivada | M75 | A D C * |
| finance.reconciliation_pending_count | movimentos bancários sem conciliar | gauge_count | S, SN | M35 | A * |
| finance.treasury_approvals_pending | aprovações de pagamento pendentes (M36) | gauge_count | T (`approval`), SN | M45 | A C |

## 2. Acceso y portería (M2, M3, M4, M12, M72)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| access.visits_count | visitantes registrados | count | T (`visitor_log`), E1 `access.visit.entry.registered.v1` | M3 | A D |
| access.visits_by_hour | visitas por hora do dia (dim hora) | count | T, E1 | M3 | A |
| access.walkin_wait_p90_seconds | p90 de espera até autorização | seconds | T+, E1 `access.visit.entry.authorized.v1` | M3 | A D |
| access.pre_authorized_share_bps | visitas pré-autorizadas ÷ totais | bps | T+, E1 | M3 | A D |
| access.denied_count | acessos negados | count | T, E1 | M3 | A D |
| access.parcels_received | paquetes recebidos | count | T (`parcel`), E1 `access.parcel.item.received.v1` | M4 | A D |
| access.parcels_pending_over_72h | paquetes pendentes > 72 h | gauge_count | T, SN | M4 | A D |
| access.parcel_pickup_p90_seconds | p90 chegada até entrega | seconds | T, E1 | M4 | A |
| access.workers_on_site_peak | pico de trabalhadores autorizados presentes | gauge_count | S, E1 `access.worker.entry.registered.v1` | M72 | A * |
| access.door_unlock_count | aberturas de porta por canal | count | S, E1 `iot.door.lock.unlocked.v1` | M12 | A |
| access.unlock_failure_rate_bps | falhas ÷ tentativas | bps | S, E1 | M12 | A D |

## 3. Reservas y áreas comunes (M7, M20, M56)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| reservations.requested | solicitações (dim área) | count | T (`reservation`), E1 `reservations.booking.request.created.v1` | M7 | A D |
| reservations.occupancy_bps | horas reservadas ÷ horas disponíveis da área | bps | T, SN | M7 | A D C |
| reservations.no_show_rate_bps | não comparecimentos ÷ confirmadas | bps | T, E1 | M7 | A D |
| reservations.cancellation_rate_bps | canceladas ÷ confirmadas | bps | T, E1 | M7 | A D |
| reservations.approval_lead_p90_seconds | p90 de pedido até decisão | seconds | T, E1 | M7 | A |
| reservations.fee_revenue_minor | tarifas cobradas | minor | S, E1 | M7 | A D C * |
| parking.occupancy_bps | vagas ocupadas ÷ vagas | bps | S, SN | M56 | A D |

## 4. Mantenimiento y activos (M11, M23, M12, M26)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| maintenance.tasks_opened | OT abertas (dim prioridade, categoria) | count | T (`work_task`), E1 `maintenance.task.order.opened.v1` | M11 | A D |
| maintenance.tasks_backlog | OT abertas no fim do dia | gauge_count | T, SN | M11 | A D C |
| maintenance.backlog_over_sla | OT além do SLA (RN-6 do M14) | gauge_count | T, SN | M11 | A D |
| maintenance.mttr_seconds | média de abertura até conclusão | seconds | T, E1 `maintenance.task.order.completed.v1` | M11 | A D |
| maintenance.first_time_fix_bps | OT concluídas sem reabrir ÷ concluídas | bps | T, E1 `...reopened.v1` | M11 | A D |
| maintenance.preventive_share_bps | preventivas ÷ total | bps | T, E1 | M11 | A D C |
| maintenance.emergency_count | OT de emergencia | count | T, E1 | M11 | A D C |
| maintenance.cost_minor_by_asset_class | custo por classe de ativo | minor | S, E1 | M11/M24 | A D C * |
| assets.failures_by_class | falhas por classe de ativo (elevador, bomba, portón...) | count | S, E1 `assets.asset.failure.recorded.v1` | M23 | A D |
| assets.age_over_lifespan_bps | ativos além da vida útil ÷ ativos | bps | S, SN | M23 | A D C |
| iot.device_offline_bps | dispositivos sem sinal > 15 min ÷ total | bps | T+ (`edge_device`), SN | M12 | A |
| insurance.policies_expiring_30d | apólices a vencer em 30 d | gauge_count | S, SN | M26 | A D C |

## 5. PQRS, convivencia y SAC (M5, M25, M33)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| pqrs.opened | PQRS abertas (dim tipo, categoria) | count | T (`pqrs`), E1 `pqrs.case.request.opened.v1` | M5 | A D C |
| pqrs.backlog | abertas no fim do dia | gauge_count | T, SN | M5 | A D C |
| pqrs.resolution_p90_seconds | p90 abertura até resposta final | seconds | T, E1 `pqrs.case.request.resolved.v1` | M5 | A D C |
| pqrs.overdue_bps | fora do prazo legal ÷ abertas | bps | T, SN | M5 | A D C |
| pqrs.satisfaction_bps | respostas ≥ 4 ÷ respostas (pesquisa M17) | bps | S, E1 | M17 | A D C |
| pqrs.repeat_topic_share_bps | tópicos recorrentes ÷ total (por categoria, não por pessoa) | bps | T, SN | M5 | A D |
| coexistence.cases_opened | casos de convivencia abertos (dim tipo, sem partes) | count | S, E1 | M25 | A D C * |
| coexistence.due_process_overdue | casos fora do prazo de debido proceso | gauge_count | S, SN | M25 | A * |
| sac.tickets_sla_breach_bps | tickets fora do SLA ÷ total | bps | T (`sac_ticket`), E1 | M33 | A D |

## 6. Seguridad y Frigate (M21, M71, M12)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| security.incidents | incidentes (dim tipo, severidade, zona) | count | T (`security_incident`), E1 `security.incident.case.reported.v1` | M21 | A D C * |
| security.alerts_raised | alertas M21/M53 | count | T (`security_alert`), E0 | M21/M53 | A D * |
| security.alert_response_p90_seconds | p90 de alerta até reconhecimento | seconds | T, E1 | M21 | A D |
| security.false_alarm_rate_bps | alertas descartados ÷ alertas | bps | T, E1 | M21 | A D |
| security.camera_uptime_bps | câmeras online ÷ câmeras, tempo ponderado | bps | T (`camera`, `edge_event`), SN | M71 | A D |
| security.detections_by_zone | detecções por zona e tipo de objeto (sem placas, sem rostos) | count | T (`edge_event`), E1 | M71 | A * |
| security.after_hours_events | eventos fora do horário de zona restrita | count | T, E1 | M71 | A * |
| security.recording_consent_coverage_bps | gravações com consentimento ÷ gravações | bps | T (`recording_consent`), SN | M65 | A D |

## 7. Wi-Fi (M70)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| wifi.active_credentials | credenciais ativas de residentes | gauge_count | T (`wifi_credential`), SN | M70 | A |
| wifi.sessions | sessões por SSID de área | count | S, E1 `wifi.session.radius.accounted.v1` | M70 | A |
| wifi.concurrent_peak | pico de dispositivos simultâneos | gauge_count | S, E1 | M70 | A |
| wifi.bytes_total | tráfego por SSID | count | S, E1 | M70 | A |
| wifi.guest_logins | logins do convidado `gest` | count | S, E1 | M70 | A |
| wifi.nas_offline_bps | NAS sem sinal ÷ NAS | bps | T (`wifi_nas_device`), SN | M70 | A |

Sem MAC nem IP em fato (privacidade M70).

## 8. Pessoal y operación (M52, M39, M72, plantão)

Todas agregadas por equipe com n ≥ 5 (RN-6). Sem indicadores individuais.

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| staff.headcount_by_role | pessoal ativo por função | gauge_count | T+ M52, SN | M52 | A D * |
| staff.turnover_90d_bps | saídas 90 d ÷ média de pessoal | bps | T+, E1 `workforce.employment.contract.ended.v1` | M52 | A D * |
| staff.absence_rate_bps | horas ausentes ÷ horas escaladas | bps | S, E1 | M39 | A D * |
| staff.overtime_share_bps | horas extras ÷ horas totais | bps | S, E1 | M39 | A D * |
| staff.labor_cost_minor | custo de nómina da copropiedad | minor | S, E1 | M52/M13 | A D C * |
| staff.coverage_gaps | turnos sem cobertura | count | S, E1 | M52 | A * |
| staff.contractor_active | contratistas e prestadores com acesso ativo | gauge_count | S, SN | M72 | A * |
| oncall.contacts_complete_bps | funções com plantão configurado ÷ funções | bps | T (`oncall_contact`), SN | M52-14 | A |

## 9. Gobierno y asambleas (M10, M36, M44, M34, M46)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| governance.assembly_quorum_bps | coeficiente presente ÷ 100 % na última assembleia | bps | S, E1 `governance.assembly.quorum.verified.v1` | M10 | A D C |
| governance.assembly_attendance_bps | unidades representadas ÷ unidades | bps | S, E1 | M10 | A D C |
| governance.votes_participation_bps | votos emitidos ÷ elegíveis (M36 e M17) | bps | T (`approval_vote`), E1 | M36 | A D C |
| governance.approvals_pending | aprovações pendentes | gauge_count | T (`approval`), SN | M36 | A C |
| governance.approval_cycle_p90_seconds | p90 de pedido até decisão | seconds | T, E1 | M36 | A C |
| governance.obligations_due_30d | obrigações legais a vencer em 30 d | gauge_count | T (`obligation`), SN | M44 | A D C |
| governance.obligations_overdue | obrigações vencidas | gauge_count | T, SN | M44 | A D C |
| governance.fraud_holds_open | atos retidos por M53 | gauge_count | S, E1 | M53 | A C * |

## 10. Proveedores y marketplace (M24, M43, M30)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| vendors.active_contracts | contratos ativos | gauge_count | T+ M16/M43, SN | M43 | A D C |
| vendors.contracts_expiring_30d | a vencer em 30 d | gauge_count | T+, SN | M16 | A D C |
| vendors.on_time_delivery_bps | OT de prestador concluídas no prazo ÷ concluídas | bps | S, E1 | M43 | A D |
| vendors.spend_concentration_bps | gasto do maior prestador ÷ gasto total (alerta de dependência) | bps | S, derivada | M43 | A D C * |
| vendors.rating_avg_x100 | nota média dos prestadores (×100) | count | S, E1 | M43 | A D |
| vendors.quotes_savings_minor | economia de cotização vs. preço de referência | minor | S, E1 | M43 | A D C * |

## 11. Comunicaciones y engagement (M6, M17, M69, M19)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| comms.notices_sent | avisos enviados por canal | count | S, E1 `comms.notice.broadcast.sent.v1` | M6 | A D |
| comms.read_rate_bps | lidos ÷ entregues | bps | S, E1 `comms.notice.broadcast.read.v1` | M6 | A D C |
| comms.delivery_failure_bps | falhas ÷ envios por canal | bps | S, E1 | M6 | A D |
| engagement.active_residents_bps | residentes com login ≥ 1 em 30 d ÷ residentes | bps | T (`session`), SN | M2 | A D C |
| engagement.app_adoption_bps | residentes com push ou app ÷ residentes | bps | T (`push_subscription`), SN | M2/M69 | A D |
| engagement.survey_response_bps | respostas ÷ convidados | bps | T+ M17, E1 | M17 | A D C |
| engagement.ai_assistant_questions | perguntas à IA e % resolvido sem humano | count | S, E1 | M19 | A D |

## 12. Documentos, compliance y unidades (M16, M34, M1, M18, M67)

| Chave | Fórmula | Un. | Fonte / emissão | Dono | Público |
| --- | --- | --- | --- | --- | --- |
| docs.expiring_30d | documentos e contratos a vencer em 30 d | gauge_count | T+ M16, SN | M16 | A D C |
| compliance.dsar_open_over_deadline | pedidos de titular fora do prazo | gauge_count | S, SN | M34 | A D * |
| compliance.consents_valid_bps | consentimentos vigentes ÷ exigidos | bps | T (`recording_consent`), SN | M34 | A D |
| units.total / units.occupied_bps | unidades e ocupação (proprietário vs. arrendado, sem identificar) | gauge_count | T (`unit`, `unit_membership`), SN | M1 | A D C |
| units.moves_in_out | mudanzas entrada e saída | count | S, E1 | M18 | A D |
| units.coefficient_total_check | Σ coeficientes = 100 % (integridade) | bps | T (`coefficient_version`), SN | M1 | A D |

## 13. Administradora (carteira) e plataforma

Carteira (`/director`, derivadas, sem tabela própria; leitura por política RLS):
- `portfolio.copropiedades_active`, `portfolio.units_managed`, `portfolio.collection_rate_weighted_bps` (ponderada por cobrança, não média simples), `portfolio.sla_breach_rank`, `portfolio.health_heatmap` (domínio × copropiedad), `portfolio.revenue_per_unit_minor` (receita da administradora, M31/M60).
- `portfolio.contract_risk` (risco de perder contrato de uma copropiedad): fatores de NPS de PQRS, backlog vencido, mora crescente, trocas de consejo, assembleias sem quórum, prazos de contrato (M31). Faixa e fatores visíveis.

Plataforma (`/plataforma/analitica`, só `platform_*` e saúde agregada de tenants):
- MRR, churn, ARPA, CAC por canal, funil de vendas (M61), tempo de onboarding (M62), incidentes e jobs (M63), flags, adoção por módulo (contagem de tenants que usam o módulo, sem dado de conjunto), custo de IA por tenant (M19). Dono M59–M63.

## 14. Previsões e alertas precoces (camada de predição)

| Previsão | Modelo v1 | Histórico mínimo | Alertas |
| --- | --- | --- | --- |
| Taxa de recaudo e mora do próximo mês e trimestre (agregado) | ETS sazonal sobre `collection_rate_bps`; consome agregado do M58 como regressor | 12 meses (6 sem sazonalidade) | recaudo previsto < limiar; mora > P90 próprio |
| Execução de orçamento por rubro | projeção de ritmo (run-rate sazonal) | 6 meses | previsão de estouro > X % do orçamento |
| Falha de manutenção por classe de ativo | taxa de Poisson/NB e Weibull sobre intervalos entre falhas; CUSUM | 12 falhas por classe | falhas recentes > esperado; vida útil esgotando |
| Incidentes de segurança | NB com sazonalidade hora/dia da semana; z-score robusto | 90 dias | pico anômalo por zona |
| Volume e prazo de PQRS | ETS semanal; fila ÷ capacidade | 12 semanas | previsão de vencimento de prazo legal |
| Rotação de equipe (função, n ≥ 5) | taxa móvel + intervalo; sem fatores individuais | 12 meses | tendência de saída por função |
| Risco de perder contrato (administradora) | pontuação explicável por fatores com pesos visíveis | 6 meses | cruza limiar |
| Churn SaaS (plataforma) | sobrevivência (Kaplan-Meier) + fatores de adoção | 12 meses | conta em risco |

Anomalia genérica sobre qualquer métrica `flow`: STL robusto + MAD; cooldown padrão 7 d; severidade por distância e por impacto monetário.

## 15. Matriz de gaps de emissão (o que cada módulo precisa emitir)

Estado em 2026-12-10 (main `d3586a4`): `appendEvents` só tem emissores em plataforma (suporte), LiveKit (gravação e intercom) e `security_alert`. Nenhum módulo de domínio emite evento de negócio.

| Módulo | Tabela na `main` | Emite hoje | Falta emitir (mínimo para M75) | Prioridade |
| --- | --- | --- | --- | --- |
| M3 portería | `visitor_log` | não | entrada, autorização, negação | P1 |
| M4 paquetería | `parcel` | não | recebido, entregue | P1 |
| M5 PQRS | `pqrs` | não | aberta, respondida, resolvida (com prazo) | P1 |
| M7 reservas | `reservation` | não | criada, decidida, cancelada, no-show | P1 |
| M11 mantenimiento | `work_task` | não | aberta, atribuída, concluída, reaberta, custo | P1 |
| M21/M53 seguridad | `security_incident`, `security_alert` | alerta sim (E0), incidente não | incidente reportado, resposta | P1 |
| M71 Frigate | `camera`, `edge_event` | não (edge→MQTT) | detecção agregada por zona, saúde da câmera | P1 |
| M36 aprovações | `approval`, `approval_vote` | não | decisão, voto | P2 |
| M44 obrigações | `obligation` | não | vencida, cumprida | P2 |
| M2 acceso e sessões | `session`, `access_audit_log` | auditoria L0 | login de residente (contagem) | P2 |
| M33 SAC | `sac_ticket` | não | SLA estourado | P2 |
| M8/M9/M13/M35/M45 finanzas | nenhuma (cores puros em #195, migração 0058+) | não | cobrança, pagamento, mora, gasto, orçamento (a maior lacuna) | P0 |
| M10/M46 asambleas | nenhuma (0059) | não | quórum, participação | P2 |
| M52/M39/M72 pessoal | nenhuma (0056 e M72) | não | contratos, escala, ausência (agregado) | P2 |
| M43/M16/M24 fornecedores e docs | nenhuma (0085, 0057) | não | contrato, entrega, nota | P2 |
| M70 Wi-Fi | `wifi_credential`, `wifi_nas_device` | não | contabilidade RADIUS agregada | P3 |
| M6/M17/M19 comunicações | nenhuma (em PR) | não | enviado, lido, falhou, resposta | P2 |
| M23 patrimonio | nenhuma | não | ativo, falha | P2 |
| M12 IoT | parcial | não | abertura de porta, dispositivo offline | P3 |
| M58 score | nenhuma (spec) | não | só o agregado por copropiedad | P3 |

Ação: o CEO inclui na DoD de cada módulo "emite os eventos da linha deste catálogo e traz teste de contrato do payload sem PII". Onde o módulo ainda não tem tabela, a métrica nasce como `sin_datos`, e o painel mostra a cobertura em vez de zero.

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-benchmarking-anonimo-portfolio.md`: GAP-24: métricas comparativas L1 opt-in, regras de anonimização → proposta M75 §1/§4 (spec não cita o arquivo)

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Admin_ph (A) | métrica definida e corrigível pelo dono | ver métricas do conjunto, sensível gera DashboardWidgetViewed | fórmula versionada v1, mudança cria v2 sem reescrever histórico | conjunto | — | cota (D20) | apontar métrica errada ao dono |
| Director/administradora (D) | carteira agregada comparável | agregado da carteira | razão recalculada, nunca média de razões | carteira agregada | — | assinatura (M60) | via SAC/contrato |
| Consejo (C) | leitura p/ fiscalizar | métricas publicadas ao consejo | sem lista nominal em razão de mora | leitura | — | — | apontar divergência |
| Plataforma (P) | catálogo e gaps de emissão fechados | só tabelas platform_* | dono emite evento (E1) ou foto diária (SN) | plataforma | — | custo da operação | — |
| Residente | não ser exposto por métrica | habeas data; só razão/agregado | — | publicado | — | cota (D20) | SAC/PQRS |

### Aceite e testes numerados

US-M75C-1 dono de módulo emite a métrica do catálogo. **Aceite:** chave `dominio.nombre` com fórmula, unidade, fonte/emissão, dono e público; gap E1 vira backlog do módulo dono, não do M75.

- T-M75C-1 fórmula v2 não reescreve histórico v1.
- T-M75C-2 razão de período recalculada da soma, não média de razões.
- T-M75C-3 métrica sensível gera DashboardWidgetViewed; público P não vê dado de tenant.
- T-M75C-4 seed es-CO: métricas demo de cartera/acceso sem dado real.
