---
title: Checklist — onboarding Wompi por copropiedad (D1 híbrido)
status: accepted
modules: M8, M9
decision: D1
gate: G-PAY
last_updated: 2026-12-08
---

# Onboarding Wompi por `coproperty_id`

**Decisión D1 (híbrido):** cada **copropiedad** opera comercio Wompi con **NIT del conjunto** (recaudo a cuenta del conjunto). GestiaPH actúa como **plataforma técnica** (orquestación, webhooks, UI es-CO, auditoría), no como titular único agregador de todos los pagos. Excepción documentada: conjunto demo/sandbox puede usar llaves globales de desarrollo.

**Tenant:** `coproperty_id` + RLS ([ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)). Sin implementación en `apps/` hasta gate 4.

## Modos (campo futuro `wompi_merchant_mode`)

| Modo | Quién es merchant Wompi | Uso |
| --- | --- | --- |
| `direct_nit` | NIT copropiedad (default producción) | Cuotas van a banco del conjunto |
| `platform_sandbox` | Llaves sandbox GestiaPH | Solo dev/staging por conjunto demo |

No mezclar llaves prod de un conjunto con otro `coproperty_id`.

---

## Checklist — copropiedad (Admin PH, copy es-CO)

Marcar por conjunto antes de habilitar «Pagar cuota en línea» (M8/M9).

### A. Datos legales y bancarios (conjunto)

- [ ] **NIT** del conjunto verificado (coincide con acta/administración vigente).
- [ ] **Razón social** y dirección para ficha Wompi.
- [ ] **Representante legal** identificado (cédula, correo, teléfono).
- [ ] **Cuenta bancaria destino** del conjunto (recaudo cuotas) — no cuenta personal del admin.
- [ ] Acta o autorización interna: habilitar pagos en línea vía GestiaPH (trazabilidad PQRS/compliance si aplica).

### B. Alta en Wompi (merchant por NIT conjunto)

- [ ] Cuenta comercio creada en [Wompi](https://wompi.co/) con NIT del conjunto (no NIT GestiaPH salvo `platform_sandbox`).
- [ ] Ambiente **sandbox** probado primero (`sandbox.wompi.co`).
- [ ] Métodos habilitados acordados: PSE, tarjeta (`CARD`), Nequi/Bancolombia según oferta Wompi del comercio.
- [ ] `acceptance_token` y políticas de privacidad del comercio aceptadas en panel Wompi.

### C. Credenciales por copropiedad (GestiaPH — servidor)

Registrar en almacén cifrado futuro `coproperty_wompi_credentials` (shell **DB-B** `/admin`, ver [blueprint](../architecture/blueprint-desenvolvimento.md)):

- [ ] `wompi_env`: `sandbox` | `production`
- [ ] `public_key` (`pub_test_*` / `pub_prod_*`)
- [ ] `private_key` (`prv_*`) — **solo servidor**, nunca SPA
- [ ] `integrity_secret` (Widget)
- [ ] `events_secret` (webhooks `X-Event-Checksum`)
- [ ] `merchant_public_key` o id comercio según doc Wompi vigente
- [ ] Fecha de rotación y responsable Admin PH

### D. Webhooks y URLs

- [ ] URL webhook GestiaPH registrada en Wompi: `POST /v1/webhooks/wompi` (prod) con TLS válido.
- [ ] `redirect_url` es-CO tras pago (residente): ruta «Estado del pago» / «Pago recibido».
- [ ] Prueba sandbox: evento `transaction.updated` → `APPROVED` actualiza `PaymentIntent` (idempotente por `transaction.id`).

### E. Producto y UI (es-CO)

- [ ] Textos revisados: *cuota de administración*, *pagar en línea*, *comprobante* — [glosario](../product/glossario-es-co.md).
- [ ] Sin prometer factura electrónica DIAN automática en la misma pantalla de pago (M13/E4 separado).
- [ ] Copropietario no titular de deuda: solo consulta cartera si aplica política del conjunto.

### F. Seguridad y operación

- [ ] Checksum webhook obligatorio; rechazar eventos sin firma válida.
- [ ] Monto y `reference` siempre generados en API (UUID / `payment_intent_id`).
- [ ] Log con `coproperty_id` en sistema restringido; sin llaves en agregadores públicos.
- [ ] Runbook: pago aprobado en Wompi no reflejado en cartera (reconciliación manual + reintento idempotente).

---

## Checklist — empresa administradora (multi-conjunto)

- [ ] Cada sede/conjunto con **credenciales Wompi propias** (D1 híbrido).
- [ ] Selector «Copropiedad activa» coherente con credenciales cargadas ([ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)).
- [ ] Director: KPIs agregados **sin** exponer llaves ni tokens entre conjuntos (M29).

---

## Evidencia para cerrar gate G-PAY (documental)

| Evidencia | Owner |
| --- | --- |
| Este checklist firmado por Admin PH + registro en ticket | CPO / Ops |
| Captura sandbox: pago PSE o tarjeta de prueba | CFO + CTO |
| ADR-002 aceptado en main (flujo settlement) | CTO |

---

## Referencias

- [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) — shells DB-A–F, módulos M21–M31
- [catalogo-modulos.md](../programa/catalogo-modulos.md) — M8, M9
- [judge-avaliacao-decisoes.md](../programa/judge-avaliacao-decisoes.md) — D1 (canónico main)
- Wompi: [ambientes y llaves](https://docs.wompi.co/docs/colombia/ambientes-y-llaves/), [eventos](https://docs.wompi.co/docs/colombia/eventos/)

---

---
title: Checklist — Onboarding Wompi por copropiedad
status: draft
locale_producto: es-CO
---

# Checklist — Onboarding Wompi (por `coproperty_id`)

Medios de pago en línea para **cuotas de administración**. El titular del comercio es la **copropiedad** (o representante legal documentado), independiente de la administradora de turno.

## Pre-requisitos

- [ ] `coproperty_id` activo en GestiaPH
- [ ] Documentos del conjunto (Cámara de comercio / RUT según aplique)
- [ ] Cuenta bancaria de desembolso aprobada por consejo
- [ ] Contacto financiero y correo de notificaciones Wompi

## Alta inicial

- [ ] Crear / vincular comercio Wompi asociado a `coproperty_id`
- [ ] KYC completado en pasarela
- [ ] Webhook de confirmación apuntando a entorno GestiaPH (staging → prod)
- [ ] Prueba cobro y reverso en sandbox

## M31 — Cambio de administradora

- [ ] Confirmar si el **MID/comercio** permanece (mismo titular) o se recrea
- [ ] Si cambia beneficiario: ventana de mantenimiento comunicada a copropietarios (es-CO)
- [ ] Actualizar `payment_merchant` en blueprint; CS marca PAYMENT_HANDOFF en caso M31
- [ ] Conciliación primer ciclo completo post-cutover

## Referencias

- [M31 — Cambio de administradora](../product/modulo-cambio-administradora.md)
- [Blueprint RLS](../architecture/blueprint-tenant-rls.md)