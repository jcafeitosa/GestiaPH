---
title: Wompi — operación y checklist de onboarding por copropiedad
status: accepted
locale: es-CO
gate: G-PAY
decision: D1 — NIT copropiedad titular; GestiaPH orquesta
---

# Wompi — estado real y checklist único de onboarding

> **Fuente única operativa.** Este archivo funde los dos checklists que
> vivían en paralelo (`docs/integrations/checklist-onboarding-wompi-coproperty.md`
> y `docs/programa/checklist-onboarding-wompi-copropiedad.md`, hoy stubs que
> apuntan aquí). Decisión: [ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md).
> Referencia técnica de estudio: [integracion-wompi.md](../engineering/integracion-wompi.md).

## Estado real en código: ✅ real

- Cliente, integridad, webhook y config: `apps/api/src/wompi/`
  (`client.ts` es el único `fetch` externo de la API).
- Intents, rutas y webhook de pagos: `apps/api/src/payments/`.
- Adapter de cartera: `apps/api/src/modules/cartera/adapters/wompi.ts`.
- Variables (sin ellas, Wompi queda apagado): `WOMPI_ENV`, `WOMPI_PUBLIC_KEY`,
  `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`
  (ver `apps/api/src/env.ts` / `apps/api/src/wompi/config.ts`).

## Decisión D1 (híbrido)

Cada **copropiedad** opera comercio Wompi con **NIT del conjunto** (recaudo
a cuenta del conjunto). GestiaPH actúa como **plataforma técnica**
(orquestación, webhooks, UI es-CO, auditoría), no como titular único
agregador de todos los pagos. Excepción: conjunto demo/sandbox puede usar
llaves globales de desarrollo. Tenant: `coproperty_id` + RLS
([ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)).
**No sustituye** el contrato legal entre copropiedad y Wompi.

### Modos (campo `wompi_merchant_mode`)

| Modo | Quién es merchant Wompi | Uso |
| --- | --- | --- |
| `direct_nit` | NIT copropiedad (default producción) | Cuotas van a banco del conjunto |
| `platform_sandbox` | Llaves sandbox GestiaPH | Solo dev/staging por conjunto demo |

No mezclar llaves prod de un conjunto con otro `coproperty_id`.

## Checklist por copropiedad (antes de habilitar «Pagar cuota en línea», M8/M9)

### 1. Datos legales y bancarios (conjunto)

- [ ] **NIT** del conjunto verificado (coincide con acta/administración vigente); razón social y dirección para ficha Wompi.
- [ ] **Representante legal** identificado (cédula, correo, teléfono).
- [ ] **Cuenta bancaria destino** del conjunto (recaudo cuotas) — no cuenta personal del admin; certificación bancaria.
- [ ] Acta o autorización interna: habilitar pagos en línea vía GestiaPH (trazabilidad PQRS/compliance si aplica). Si administradora firma por poder: poder vigente y anexo MSA GestiaPH.
- [ ] Política de tratamiento de datos y T&C residente (cobro) publicados.

### 2. Alta en Wompi (merchant por NIT conjunto)

- [ ] Cuenta comercio creada en [Wompi](https://wompi.co/) con NIT del conjunto (no NIT GestiaPH salvo `platform_sandbox`); KYC aprobado.
- [ ] Ambiente **sandbox** probado primero (`sandbox.wompi.co`): transacción `APPROVED` registrada.
- [ ] Métodos habilitados acordados: mínimo PSE + tarjeta (`CARD`); Nequi/Bancolombia según oferta Wompi del comercio.
- [ ] `acceptance_token` y políticas de privacidad del comercio aceptadas en panel Wompi.

### 3. Credenciales por copropiedad (GestiaPH — servidor)

Registrar en almacén cifrado `coproperty_wompi_credentials` (shell **DB-B**
`/admin`, ver [blueprint](../architecture/blueprint-desenvolvimento.md)):

- [ ] `wompi_env`: `sandbox` | `production`
- [ ] `public_key` (`pub_test_*` / `pub_prod_*`)
- [ ] `private_key` (`prv_*`) — **solo servidor**, nunca SPA
- [ ] `integrity_secret` (Widget) y `events_secret` (webhooks `X-Event-Checksum`); rotar si hubo filtración
- [ ] `merchant_public_key` o id comercio según doc Wompi vigente
- [ ] Fecha de rotación y responsable Admin PH
- [ ] Flag `payments_enabled` solo tras checklist 1–2 completos; plan de cuotas M8 vinculado a referencias de cobro (`PaymentIntent`)

### 4. Webhooks y URLs

- [ ] URL webhook GestiaPH registrada en Wompi: `POST /v1/webhooks/wompi` (staging primero, prod con TLS válido).
- [ ] `redirect_url` es-CO tras pago (residente): ruta «Estado del pago» / «Pago recibido».
- [ ] Checksum webhook obligatorio; rechazar eventos sin firma válida (HTTP 403, sin cambio de cartera).
- [ ] Monto y `reference` siempre generados en API (UUID / `payment_intent_id`).

### 5. Pruebas técnicas obligatorias (pre-GA por conjunto)

| # | Escenario | Resultado esperado |
| --- | --- | --- |
| 5.1 | Pago APPROVED vía Widget | `PaymentSettlement` único; cartera unidad actualizada |
| 5.2 | Reenvío mismo `transaction.id` (webhook duplicado) | Idempotente; sin doble abono |
| 5.3 | Webhook con checksum inválido | HTTP 403; sin cambio cartera |
| 5.4 | Pago DECLINED | Intent en estado final; sin comprobante contable |
| 5.5 | Runbook: “aprobado en Wompi, no en GestiaPH” | Operador resuelve en < SLA definido G-OPS (reconciliación manual + reintento idempotente) |

### 6. Producto y UI (es-CO)

- [ ] Textos revisados: *cuota de administración*, *pagar en línea*, *comprobante* — [glosario](../product/glossario-es-co.md).
- [ ] Sin prometer factura electrónica DIAN automática en la misma pantalla de pago (M13/E4 separado; recibo de pago ≠ factura electrónica DIAN).
- [ ] Límites y comisiones Wompi visibles al residente (transparencia).
- [ ] Copropietario no titular de deuda: solo consulta cartera si aplica política del conjunto.

### 7. Seguridad, operación y go-live

- [ ] Log con `coproperty_id` en sistema restringido; sin llaves en agregadores públicos.
- [ ] Monitoreo primeras 72 h: webhooks, conciliación bancaria vs libro.
- [ ] Revisión mensual: métodos habilitados vs UI (no hardcode).
- [ ] Offboarding: revocar llaves y desactivar `payments_enabled`.

### Empresa administradora (multi-conjunto)

- [ ] Cada sede/conjunto con **credenciales Wompi propias** (D1 híbrido).
- [ ] Selector «Copropiedad activa» coherente con credenciales cargadas ([ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)).
- [ ] Director: KPIs agregados **sin** exponer llaves ni tokens entre conjuntos (M29).

### M31 — Cambio de administradora

- [ ] Confirmar si el **MID/comercio** permanece (mismo titular) o se recrea — ver [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md).
- [ ] Si cambia beneficiario: ventana de mantenimiento comunicada a copropietarios (es-CO); conciliación primer ciclo completo post-cutover.
- [ ] Actualizar `payment_merchant` en blueprint; CS marca PAYMENT_HANDOFF en caso M31.

## Evidencia para cerrar gate G-PAY (por conjunto)

| Evidencia | Owner |
| --- | --- |
| Este checklist firmado por Admin PH + registro en ticket | CPO / Ops |
| Captura sandbox: pago PSE o tarjeta de prueba | CFO + CTO |
| ADR-002 aceptado en main (flujo settlement) | CTO |
| Filas 1–7 cerradas + sign-off CFO en acta piloto | CFO |

Riesgo si se salta: cobrar sin acta de autorización o con titular incorrecto
→ responsabilidad legal y chargebacks; KYC Wompi y cuenta bancaria deben
coincidir con el NIT de la copropiedad — validar en piloto #1.

## Referencias

- [ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md) ·
  [integracion-wompi.md](../engineering/integracion-wompi.md) ·
  [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) (M8, M9) ·
  [judge-avaliacao-decisoes.md](../archive/2026-12/programa/judge-avaliacao-decisoes.md) (D1)
- Wompi: [inicio rápido](https://docs.wompi.co/docs/colombia/inicio-rapido/) ·
  [ambientes y llaves](https://docs.wompi.co/docs/colombia/ambientes-y-llaves/) ·
  [eventos](https://docs.wompi.co/docs/colombia/eventos/)
