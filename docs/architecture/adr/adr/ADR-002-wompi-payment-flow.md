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