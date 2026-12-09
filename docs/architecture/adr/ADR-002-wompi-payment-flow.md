# ADR-002: Wompi payment flow → billing → accounting

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Pagos residente (PSE, wallets) via [integracion-wompi.md](../../engineering/integracion-wompi.md). Competidores separam recaudo de libro contable (Kipo vs SIPHO).

**Titular comercial (Judge D1, 2026-12-08):** em produção v1 o contrato Wompi é do **NIT da copropiedad** (ou administradora quando MSA definir); GestiaPH **orquestra** checkout/webhooks/ledger com credenciais por `coproperty_id` — não agregador de fundos. Ver [judge-avaliacao-decisoes.md](../../programa/judge-avaliacao-decisoes.md#d1--titular-comercial-wompi).

## Decisão

1. `PaymentIntent` criado só server-side (amount, `unit_id`, reference).
2. Webhook `transaction.updated` APPROVED → idempotent `PaymentSettlement`.
3. `PaymentSettlement` emite evento interno `payment.settled`.
4. Consumers: atualizar **cartera** (saldo unidad); criar **comprobante contable** (Dr banco / Cr CxC).
5. Factura DIAN da cuota é **causación separada** (não duplicar em cada pagamento).

### Webhook e idempotência (debate R2)

| Camada | Chave / regra |
| --- | --- |
| Deduplicação PSP | `unique(provider, provider_event_id)` em `payment_webhook_events` |
| Negócio | `PaymentSettlement` uma vez por `wompi_transaction_id` APPROVED |
| Handler HTTP | Verificar `X-Event-Checksum`; **200 OK** após persistir evento (não após aplicar cartera) |

Fluxo: `POST /v1/webhooks/wompi` → validação → `INSERT` idempotente → **200** → worker (outbox ou fila Redis) aplica cartera + comprobante.

Estados `PaymentIntent` / transação Wompi (simplificado): `PENDING` → `APPROVED` | `DECLINED` | `VOIDED` | `ERROR`. Não regressar de estado final sem reversão explícita e auditoria.

Runbook obrigatório antes de prod: *“pago aprovado no Wompi, não refletido no GestiaPH”* — ver [integracion-wompi.md](../../engineering/integracion-wompi.md).

### Nomenclatura

Nome canônico deste ADR: `ADR-002-wompi-payment-flow.md`. Espelho opcional local: `brain/adr/ADR-002-wompi-payment-flow.md` (não versionado).

## Consequências

- (+) D2 diferencial produto (riel único).
- (−) Exige fila/idempotency store (Redis).
- (−) Reversos exigem nota crédito DIAN se factura já emitida.

## Crítico (rodada 5)

- **Risco:** processar webhook sem checksum = fraude — já coberto em código wompi; manter testes.
- **Evidência:** Apple/Google Pay rail depende de Wompi/card — validar com doc Wompi latest.
- **Veredicto:** seguir E3 após E0 auth.

---

# ADR-002: Wompi payment flow → billing → accounting

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Pagos residente (PSE, wallets) via [integracion-wompi.md](../../engineering/integracion-wompi.md). Competidores separam recaudo de libro contable (Kipo vs SIPHO).

## Decisão

1. `PaymentIntent` criado só server-side (amount, `unit_id`, reference).
2. Webhook `transaction.updated` APPROVED → idempotent `PaymentSettlement`.
3. `PaymentSettlement` emite evento interno `payment.settled`.
4. Consumers: atualizar **cartera** (saldo unidad); criar **comprobante contable** (Dr banco / Cr CxC).
5. Factura DIAN da cuota é **causación separada** (não duplicar em cada pagamento).

## Consequências

- (+) D2 diferencial produto (riel único).
- (−) Exige fila/idempotency store (Redis).
- (−) Reversos exigem nota crédito DIAN se factura já emitida.

## Crítico (rodada 5)

- **Risco:** processar webhook sem checksum = fraude — já coberto em código wompi; manter testes.
- **Evidência:** Apple/Google Pay rail depende de Wompi/card — validar com doc Wompi latest.
- **Veredicto:** seguir E3 após E0 auth.
