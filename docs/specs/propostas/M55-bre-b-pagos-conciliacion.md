---
modulo: M55
estado: dominio
completude: 10
dono: DB
prioridade: P1
---

# M55 Pagos y conciliación por Bre-B: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `dominio` · 10% · P1 · dono DB — [índice único de módulos](../../modulos/README.md). Desenho sobre `payment_intents`; processador Bre-B de cobrança não cotado/contratado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado`. Não é `pronto`: decisões CEO fechadas em 2026-12-10 (CEO delegado); D-4 de asesor resolvida provisoriamente; Q-1 respondida (ver seção 12).
Estado de evidência: `spec-only`.
Estende: M9 (pagos en línea), M35 (finanzas y conciliación), M8 (cartera).

Gates:
- G-PAY: `en progreso`. Bloqueia GA de pagos. Contrato e KYC piloto Wompi pendentes.
- G-FIN-RECON: `aberto`. Bloqueia conciliação automática (M35).
- G-TENANT: `aberto`.

Fontes:
- Bre-B, sistema de pagos inmediatos interoperado (Banco de la República): [¿Qué es Bre-B?](https://banrep.gov.co/es/bre-b/que-es). Segundo o Banrep, o sistema já opera com milhões de transações diárias e uma segunda fase para pagos empresariais e do governo (fonte: [noticia Banrep](https://banrep.gov.co/es/noticias/bre-b-cumple-un-anio-en-colombia)).
- Concorrência que declara Bre-B: TREBET e ConjuntosApp (ver [oportunidades-concorrencia-2026-12.md](../../product/oportunidades-concorrencia-2026-12.md)). Declaração de landing, não verificada em produção.
- Módulos: [M9](../modulos/M9-pagos-en-linea.md), [M35](../modulos/M35-finanzas-conciliacion.md), [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md).

## 1. Escopo

Entra:
- Cobro a la unidad mediante llave Bre-B (teléfono, e-mail, documento o llave de comercio) con código QR o link de pago, como medio adicional a Wompi.
- Llave del conjunto (llave de recaudo) asociada a la cuenta de la copropiedad, con referencia única por unidad.
- Conciliación automática: el abono se asocia a la unidad por referencia, sin correo bancario.
- Recibo de pago al residente (no factura electrónica; M13 cubre DIAN).
- Pago parcial, igual que M9 (D-11 de M9).

No entra: adquirencia y KYC del procesador (depende del proveedor elegido); factura electrónica (M13); recaudo en efectivo (N14, sin propuesta aún).

Público: residente, admin PH, contador (conciliación), administradora (vista consolidada de solo lectura).

Jurisdição: `CO`. Bre-B é sistema colombiano; em outro país não se reaproveita, entra como adaptador de pagamento por país.

Épica: sugerida E3 (intents y settlement) con extensión a E4 (conciliación). `[PENDENTE-CEO]`.

## 2. Bloqueios

- G-PAY: sem contrato e sem confirmação de API Bre-B no procesador escolhido, não há cobro real. Só mock.
- G-FIN-RECON: conciliação automática precisa de regra aprovada pelo CFO.
- G-TENANT: isolamento da llave y de la referencia por tenant.
- Ação CTO antes de desenho: confirmar se Wompi (ou outro proveedor) expõe Bre-B por API. Hoje sem evidência no repo.

## 3. Atores e permissões

| Ação | Residente | Admin PH | Contador | Administradora |
| --- | --- | --- | --- | --- |
| Pagar cuota propia con Bre-B | ✔ própria unidad | ✖ | ✖ | ✖ |
| Configurar llave del conjunto | ✖ | ✔ | ✖ | ✖ (salvo mandato) |
| Ver conciliación | ✖ | ✔ | ✔ | ✔ leitura |
| Conciliar manualmente | ✖ | ✔ | ✔ | ✖ |

## 4. Histórias e regras de negócio

- US-1: Como residente, quero pagar mi cuota con mi llave Bre-B, para pagar al instante desde mi app bancaria.
- US-2: Como contador, quero que cada abono llegue ya asociado a su unidad, para cerrar sin digitar.
- RN-1: Cada cobro Bre-B tiene referencia única por unidad y cargo; el abono sin referencia válida va a cola de conciliación manual, nunca a una unidad por aproximación.
- RN-2: Monto cobrado igual o menor al saldo del cargo (como M9 RN-11).
- RN-3: Abono duplicado (mismo id de transacción Bre-B) no genera segundo settlement (idempotencia).
- RN-4: Recibo se emite al confirmarse el abono; no hay recibo por intento.
- RN-5: Registro de cada conciliación manual con usuario y motivo.

## 5. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `bre_b_keys` | id, coproperty_id, key_type, key_hash, status, created_at | sim | sim (llave, hasheada) | Llave en claro solo en respuesta puntual; nunca en log |
| `bre_b_payment_intents` | id, coproperty_id, unit_id, charge_id, amount_cop_cents bigint, reference, status, expires_at | sim | não | Índice único (coproperty_id, reference) |
| `bre_b_settlements` | id, coproperty_id, intent_id, provider_tx_id, amount_cop_cents, received_at, country_code='CO' | sim | não | UNIQUE (provider_tx_id) |
| `reconciliation_queue` | id, coproperty_id, settlement_id, reason, resolved_by, resolved_at | sim | não | Abonos sin referencia válida |

## 6. API (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| POST | `/v1/bre-b/intents` | residente | 201; 409 `CHARGE_ALREADY_PAID`; header `Idempotency-Key` |
| GET | `/v1/bre-b/intents/:id` | residente, admin | 200; 404 fora do tenant |
| POST | `/v1/bre-b/webhooks` | proveedor (assinatura) | 200 só após commit; 401 assinatura inválida |
| GET | `/v1/conciliacion/cola` | admin, contador | 200 paginado |
| POST | `/v1/conciliacion/cola/:id/resolver` | admin, contador | 200; 409 se já resolvido; `Idempotency-Key` |

Erros: `CHARGE_ALREADY_PAID`, `AMOUNT_EXCEEDS_BALANCE`, `INVALID_SIGNATURE`, `REFERENCE_NOT_FOUND`.

## 7. Eventos

- `payment.bre_b.settled` (produtor: M55; consumidores: M8 para baixa de cargo, M35 para conciliación, M37 para auditoria). Entrega por outbox.
- `reconciliation.item.queued` (produtor: M55; consumidor: M35 y dashboard de contador).

## 8. Requisitos não funcionais

- Idempotência em todo webhook e em todo intent.
- Assinatura do webhook validada antes de qualquer escrita.
- Retenção de transacciones: `[PENDENTE-ASESOR]` (fiscal y contable).
- Fuso `America/Bogota`; moneda COP en centavos (`bigint`).
- Nenhum dado de llave em log.

## 9. Estado real no repo

- Não há menção a Bre-B em `docs/` antes deste documento (grep "Bre-B" em `docs/product`: 0 resultados, segundo a análise de 2026-12-08).
- M9 tem checagem de checksum de webhook Wompi e `200` sem persistir (ver M9 seção 9). Essa base pode ser reaproveitada como padrão de webhook.

## 10. Testes (planejados)

- T-1 (RN-1): abono sem referencia válida vai a `reconciliation_queue`, não a unidade alguma.
- T-2 (RN-3): mesmo `provider_tx_id` entregue duas vezes gera um só settlement.
- T-3 (RN-2): intent acima do saldo retorna 409.
- T-4 (tenant): llave de tenant A não resolve referencia de tenant B.
- T-5 (webhook): assinatura inválida retorna 401 e não escreve.
- T-6 (log): nenhuma llave em claro em log (teste de varredura).

## 11. Debate e decisões

Debate de 15 papéis: **registrado por escrito pelo CEO delegado em 2026-12-10** (não é uma sessão com os 15 agentes). Pontos de partida (de `reanalisis-competencia-gaps-oportunidades-2026-12.md`, pergunta 1):

| Papel | Ponto de partida |
| --- | --- |
| CEO | Entra como medio adicional, não como substituto de Wompi. |
| CTO | Depende de API Bre-B no procesador. Sem evidência hoje. |
| SD / SA | Referência única por cargo; settlement com UNIQUE na transacción. |
| DP | Llave hasheada. Sem llave em log. |
| CPO | Medio que el residente pide; diferencial de conciliación. |
| CFO | Reduce costo de conciliación; procesador y comisión a cotizar. |
| COO | Cola de conciliación manual obligatória. |
| CMO / CCO / CCS / CSO | Sem impacto até GA. |
| CHRO | Sem impacto. |
| Legal | Sem objeção se o flujo fica registrado y con recibo (asesor confirma). |
| Crítico | Risco: aceitar abono sem referencia e atribuir a unidad errada. Mitigação: RN-1 fail closed. |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Bre-B entra no backlog como fase de M9 | Reanálisis, pergunta 1 | aceita CEO (delegado, 2026-12-10), condicionada a Q-1 |
| D-2 | Procesador de Bre-B | G-PAY | **revisada (CEO delegado, 2026-12-10)**: a documentação oficial de Wompi cobre Bre-B só para **desembolsos** (`POST /v2/payouts`, resolução de chave `GET /v2/breb/keys/resolve`, webhooks `transaction.updated` e `payout.updated` assinados). **Cobrança Bre-B não está documentada.** Decisão: M55 se divide em M55-A (desembolsos Bre-B via Wompi) e M55-B (cobrança Bre-B, pendente de procesador com API de cobrança documentada). M55-B não bloqueia M9 v1. Fonte: [guia Wompi Bre-B](https://docs.wompi.co/en/docs/colombia/guia-integracion-breb/) |
| D-3 | Comisión e quem paga | CFO | aceita CEO (delegado): comissão não é repassada ao residente na v1; valor a cotizar com CFO |
| D-4 | Retenção de transações e de chaves | Fiscal e DP | **resolvido provisoriamente**: 5 anos para suporte contábil e transações (Estatuto Tributário, conservação de livros e papéis, art. 632, a confirmar). Chaves hasheadas; retenção da chave só enquanto o vínculo estiver ativo. Confirmação: `[PENDENTE-ASESOR]` |
| D-5 | Llave de recaudo por conjunto ou por unidad | Producto | aceita CEO (delegado): llave do conjunto com referência por unidad |

### M55-B: procesador provisional para cobro Bre-B (CEO delegado, 2026-12-10)

Comparação feita só com documentação oficial dos proveedores. M55-B é pós-v1 e não bloqueia M9.

| Proveedor | Cobro Bre-B documentado | Evidência oficial | Lacunas | Veredicto |
| --- | --- | --- | --- | --- |
| Wompi | Não (só desembolsos) | [guía Bre-B](https://docs.wompi.co/en/docs/colombia/guia-integracion-breb/) | Sem cobro | Descartado para cobro |
| Bamboo Payment | Sim: QR (`BBQ`) e llave dinámica (`BBK`) via API | [docs Bre-B](https://docs.bamboopayment.com/docs/bre-b) | Origem e licença não declaradas na doc; nomes dos eventos de webhook não listados; expiração de llave dinámica máxima 10 min; sem tarifas nem limites | **Escolha provisional** |
| EBANX | Sim: pay-in `breb` (CO, COP), resposta com QR | [docs EBANX Bre-B](https://docs.ebanx.com/docs/pay-in/processing/payment-methods/country-specific/colombia/breb) | Só URL de sandbox; eventos de webhook não nomeados; expiração padrão não informada; sem tarifas | Alternativa 1 |
| ePayco | Anunciado na imprensa, sem documentação de API localizada | [Valora Analitik](https://www.valoraanalitik.com/epayco-integra-bre-b-a-su-plataforma-y-habilita-pagos-inmediatos-para-mas-de-15-millones-de-comercios/) | Página de docs redirecionou para outro domínio, não verificado | Alternativa 2, se a verificação de origem e licença exigir proveedor colombiano |
| Kushki | Não verificado | Portal de docs protegido por senha | Sem evidência | Fora |

**Escolha provisional:** Bamboo Payment para M55-B, por ter o fluxo de cobro Bre-B mais explícito na documentação oficial (QR, llave dinámica, webhook de resultado final, reversão automática quando o valor não bate).

**Condições antes de contratar (CTO):**
1. Confirmar origem e licença do proveedor. Se a exigência for proveedor colombiano, a alternativa é ePayco, depois de verificar a documentação.
2. Obter a lista de eventos de webhook e a URL de produção.
3. Obter tarifas e limites por escrito.
4. Validar em sandbox a reversão por valor divergente e a expiração.


## 12. Perguntas abertas

- Q-1 (CTO): **respondida pela documentação oficial de Wompi**: Bre-B só para desembolsos. Ação: avaliar procesador com API de cobrança Bre-B documentada (não bloqueia M9 v1).
- Q-2 (CFO): cotizar a comissão do procesador e confirmar que não é repassada ao residente (D-3, valor pendente).
- Q-3 (asesor): requisitos de recibo e de retenção para pagos inmediatos. `[PENDENTE-ASESOR]`

## 13. Riscos e dependências

1. API Bre-B indisponível no procesador escolhido: a proposta fica em mock.
2. Abono mal atribuído: mitigado por RN-1 e cola manual.
3. Dependência de G-PAY (KYC y contrato).
4. Concorrentes já declaram o meio; o diferencial precisa estar na conciliação, não no meio.
5. Custo de comisión pode afetar a tarifa ao residente.

## 14. Fora de escopo

- Recaudo en efectivo (Efecty, Baloto): proposta N14, sem spec ainda.
- Nómina por Bre-B (pagos empresariales): fora deste escopo; relevante só para M11/M39 futuros.
- Factura electrónica: M13.
- Outros países: fora desta fase.

## 15. Backlog (proposto)

| ID | Tarefa | Épica | Gate |
| --- | --- | --- | --- |
| M55-1 | Avaliar procesador com API de cobrança Bre-B (Q-1, não bloqueante) | — | G-PAY |
| M55-2 | Modelo de intents, settlements y cola | E3 | G-TENANT |
| M55-3 | Webhook con assinatura e idempotência (T-2, T-5) | E3 | G-PAY |
| M55-4 | Conciliação automática y cola manual (T-1) | E4 | G-FIN-RECON |
| M55-5 | Llaves hasheadas y varredura de log (T-6) | E3 | G-TENANT |

## Matriz de partes, aceite e testes (frente C, 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente pagador | pagar cuota na hora pela llave | recibo ao confirmar; pago parcial; referência única da sua unidade | pagar ≤ saldo do cargo | próprio recibo e saldo | meio de pago (Bre-B/Wompi) | cuota do condomínio no app (D20: só condomínio) | SAC (D21) com comprovante |
| Admin PH | recaudo sem digitação | configurar llave do conjunto (mandato) | llave só da conta da copropiedad | conciliación completa | llave, conciliação manual | custo do procesador (transparente) | apontar abono mal associado |
| Contador | fechar sem digitar | cola manual com motivo | registrar cada conciliação manual | conciliación e cola | conciliação manual | — | — |
| Administradora | cartera ao dia na sua carteira | leitura da conciliación | não configurar llave sem mandato | leitura | — | — | apontar divergência |
| Consejo/tesorero | dinheiro do conjunto rastreável | relatório de recaudo | — | agregado | política com contador | — | assembleia |
| Plataforma (GestiaPH) | rail adicional sem custodiar | — | idempotência, assinatura de webhook, llave nunca em log; D20 sem pago a terceiro | métricas sem llave | procesador (G-PAY) | custo da operação | — |

### Aceite e testes numerados

US-M55-1 residente paga cuota com Bre-B e o abono cai associado à unidade. **Aceite:** sem referência válida nada se associa por aproximação; duplicado não gera segundo settlement; recibo só após confirmação.

- T-M55-1 abono sem referência válida vai à cola manual (= T-1 da §10).
- T-M55-2 mesmo `provider_tx_id` duas vezes, um settlement (= T-2).
- T-M55-3 intent acima do saldo retorna 409 (= T-3).
- T-M55-4 cross-tenant: llave de A não resolve referência de B (= T-4).
- T-M55-5 webhook com assinatura inválida retorna 401 sem escrever (= T-5).
- T-M55-6 varredura de log sem llave em claro (= T-6); seed es-CO: intent demo COP sem llave real.
