---
title: Integración Wompi (Colombia)
status: accepted
provider: https://wompi.co/
docs_oficial: https://docs.wompi.co/docs/colombia/inicio-rapido/
---

# Wompi — pasarela de pagos GestiaPH

**Decisión:** todos los pagos de **cuota de administración** en app residente usan **Wompi** (PSE, tarjeta, Nequi, Bancolombia, etc., según habilitación del comercio). Apple Pay / Google Pay se canalizan como **tarjeta tokenizada** vía flujo Wompi (Widget o API `CARD`), no como rail separado en GestiaPH.

Producto: [modulo-pagos-residente.md](../product/modulo-pagos-residente.md).

## Ambientes

| Ambiente | API base |
| --- | --- |
| Sandbox | `https://sandbox.wompi.co/v1` |
| Producción | `https://production.wompi.co/v1` |

Llaves: `pub_test_*` / `prv_test_*` (sandbox), `pub_prod_*` / `prv_prod_*` (prod). Ver [Ambientes y llaves](https://docs.wompi.co/docs/colombia/ambientes-y-llaves/).

## Variables de entorno (API)

| Variable | Uso |
| --- | --- |
| `WOMPI_ENV` | `sandbox` \| `production` |
| `WOMPI_PUBLIC_KEY` | Llave pública (checkout / app) |
| `WOMPI_PRIVATE_KEY` | Llave privada (crear transacción, servidor) |
| `WOMPI_INTEGRITY_SECRET` | Firma `signature:integrity` del Widget |
| `WOMPI_EVENTS_SECRET` | Validar webhooks (`X-Event-Checksum`) |

En producción multi-conjunto, las llaves por **copropiedad** vivirán en BD (`coproperty_wompi_credentials`); env global solo para dev/sandbox.

## Flujos

### 1. Checkout (Widget / WebView en app)

1. API obtiene `acceptance_token` y `accept_personal_auth` → `GET /merchants/{public_key}`.
2. API calcula integridad → `SHA256(reference + amount_in_cents + currency + integrity_secret)` ([Widget](https://docs.wompi.co/docs/colombia/widget-checkout-web/)).
3. Cliente abre Widget Wompi con llave pública, referencia, monto en **centavos COP**, tokens de aceptación, `signature:integrity`.
4. Residente paga (PSE, tarjeta, Nequi, …).
5. Wompi redirige a `redirect_url` y envía **webhook** `transaction.updated` → cartera + [comprobante contable](../product/modulo-contabilidad-dian-niif.md).

### 2. Transacción vía API (alternativa)

`POST /transactions` con llave privada — útil para orquestación server-side. Misma referencia única por intento GestiaPH.

### 3. Webhook

- Ruta GestiaPH: `POST /v1/webhooks/wompi`
- Validar [checksum](https://docs.wompi.co/docs/colombia/eventos/): valores en `signature.properties` sobre `data`, luego `timestamp`, luego `WOMPI_EVENTS_SECRET` → `SHA256` hex; comparar con header `X-Event-Checksum` o `signature.checksum`.
- Estados finales: `APPROVED`, `DECLINED`, `VOIDED`, `ERROR` → actualizar `PaymentIntent` y cartera (cuando exista módulo cartera).
- **Idempotencia:** mismo `transaction.id` no debe aplicar pago dos veces.

## Cuenta Wompi de GestiaPH y split (SaaS, marketplace, ads)

La mensualidad SaaS (M60), la comisión de marketplace (M27/M29) y los ads (M30) son
ingresos de **GestiaPH**, no de la copropiedad. Por eso se cobran en la cuenta Wompi
de GestiaPH, **separada** de la cuenta de cada copropiedad (decisión del CEO,
2026-12-10, ítem 4; D22/D23). La regla de separación es verificable en
`assertSeparatePlatformMerchantAccount` y el split se planea en
`apps/api/src/modules/pagos/domain/platform-split.ts`, solo en sandbox hasta que
exista el contrato firmado.

Dependencias externas (no se inventan en código):

| Dependencia | Dueño | Estado |
| --- | --- | --- |
| NIT propio de GestiaPH y RUT | CFO/CEO | pendiente de confirmar |
| Cuenta Wompi de GestiaPH (comercio propio, sandbox y producción) | CEO | pendiente |
| Resolución DIAN de numeración del emisor plataforma | CFO/contador | pendiente |
| Habilitación DIAN y set de pruebas (2 facturas, 1 nota débito, 1 nota crédito) | CFO/contador | pendiente |
| IVA, ReteIVA y ReteFuente de la factura SaaS | contador | pendiente |
| Split productivo habilitado por Wompi | CFO | bloqueado hasta contrato |

La factura electrónica de `platform_invoice` se prepara con el mismo puerto fiscal
de M13 (`platformInvoiceToPreInvoice` en `apps/api/src/modules/platform/billing-fiscal.ts`),
con el NIT de plataforma como emisor; nunca con el NIT de la copropiedad.

El caller de producción está conectado al flujo real de billing (#297): emitir factura o nota
de crédito crea su `platform_fiscal_document` en la misma transacción (`billing-fiscal-queue.ts`).
La configuración del emisor llega por entorno y es todo-o-nada (sin valores completos no se
prepara ninguna pré-factura y el documento queda `pendente_configuracao`):

| Variable | Uso |
| --- | --- |
| `GESTIAPH_FE_NIT`, `GESTIAPH_FE_LEGAL_NAME` | NIT y nombre legal del emisor plataforma |
| `GESTIAPH_FE_PREFIX`, `GESTIAPH_FE_RANGE_FROM`, `GESTIAPH_FE_RANGE_TO`, `GESTIAPH_FE_VALID_UNTIL` | Rango de numeración DIAN autorizado |
| `GESTIAPH_FE_PAYMENT_MEANS` | Medio de pago que pide el portal |
| `GESTIAPH_FE_TENANT_ID` (opcional, `gestiaph`), `GESTIAPH_FE_OFE_STATUS` (opcional, `ofe`), `GESTIAPH_FE_CONTINGENCY_DEADLINE_HOURS` (opcional, 48) | Identidad/calidad del emisor |

El documento fiscal del cliente sale de `platform_client_account` (`tax_id_type`/`tax_id`/
`legal_name`, migration 0139); el onboarding todavía no lo recolecta, así que en producción
actual el documento puede quedar `pendente_configuracao` (`customer_document_missing`) hasta
que el cadastro lo tenga. La nota de crédito parcial también queda pendiente
(`partial_credit_tax_split_pending`) hasta que el contador defina el rateio del IVA; la
reversión total sí se prepara con base e IVA exactos de la factura original. El IVA se
redondea half-up en unidad menor (P27 provisório), igual en billing y en el proveedor FE.

## Métodos de pago Wompi relevantes

| `payment_method.type` | UI residente |
| --- | --- |
| `PSE` | “Pagar con mi banco” |
| `CARD` | Tarjeta / wallets tokenizadas |
| `NEQUI` | Nequi (si habilitado) |
| `BANCOLOMBIA_TRANSFER` | Botón Bancolombia (si habilitado) |

Lista vigente en documentación Wompi; no hardcodear en UI sin consultar `payment_method_types` del comercio.

## Seguridad

- `WOMPI_PRIVATE_KEY` y `WOMPI_EVENTS_SECRET` solo en servidor.
- Rechazar webhooks sin checksum válido (403).
- Monto y referencia siempre generados en API; referencia = id interno `PaymentIntent` o UUID estable.

## Código en el repo

| Ruta | Rol |
| --- | --- |
| `apps/api/src/wompi/` | Cliente HTTP, integridad, verificación eventos |
| `apps/api/src/payments/` | Rutas HTTP GestiaPH |
| `apps/api/src/modules/pagos/domain/split.ts` | Planificador puro del split Wompi (sandbox) |
| `apps/api/src/modules/pagos/domain/platform-split.ts` | Split de ingresos propios de GestiaPH + separación de cuenta |
| `apps/api/src/modules/platform/billing-fiscal.ts` | Puente `platform_invoice` → pre-factura FE del emisor plataforma (+ config por entorno y split de reversión) |
| `apps/api/src/modules/platform/billing-fiscal-queue.ts` | Caller de producción: crea/registra el `platform_fiscal_document` en la transacción de billing (#297) |

## Referencias oficiales

- [Inicio rápido](https://docs.wompi.co/docs/colombia/inicio-rapido/)
- [Widget checkout](https://docs.wompi.co/docs/colombia/widget-checkout-web/)
- [Eventos y webhooks](https://docs.wompi.co/docs/colombia/eventos/)
- [Datos de prueba sandbox](https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/)