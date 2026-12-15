---
title: Runbook — pago Wompi aprobado no reflejado
status: draft
locale: es-CO
owner: COO (SAC-L0)
refs: "#416 (RUN-4)"
---

# Runbook — pago aprobado en Wompi/PSE no reflejado en GestiaPH

Cubre el caso «aprobado en Wompi, no en GestiaPH» (prueba 5.5 de la integración
Wompi): el residente o la administradora reporta un pago **APPROVED** que no
aparece en cartera. Fuente técnica única: [wompi.md](../integrations/wompi.md).

## 1. Disparador y severidad

- Ticket SAC con `linked_payment_intent_id`, categoría de pagos. Caso individual: **P1** (matriz §1).
- Mismo síntoma en varios conjuntos o webhooks masivos fallidos: **P0**. Escala de inmediato al roster SAC-L0.
- **No** tratar como P3 ni pedirle al residente que «pague de nuevo».

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| SAC-L0 (dueño) | Ticket, primera respuesta, plantilla al cliente, seguimiento hasta cierre |
| CTO / Eng on-call | Diagnóstico de webhook/conciliación, reintento idempotente, causa raíz |
| Admin PH (L1) | Confirma con el residente el comprobante (sin pedir llaves ni datos bancarios por chat) |
| CFO (plataforma) | Conciliación bancaria vs libro cuando el caso es masivo o hay diferencia de monto |

## 3. Procedimiento

1. **Registrar evidencia mínima en el ticket:** `coproperty_id`, `payment_intent_id`/`reference`
   y `transaction.id` de Wompi, fecha/hora y canal del pago (PSE/tarjeta/widget).
   Nunca copiar llaves, tokens ni números completos de tarjeta en el ticket.
2. **Confirmar el estado en Wompi** (portal/dashboard del comercio): APPROVED,
   DECLINED o pendiente. Si DECLINED/pendiente bancario, va por el flujo de
   intentos de pago (M9), no por este runbook.
3. **Verificar el webhook:** ¿llegó `POST /v1/webhooks/wompi`?
   - Sin evento: pedir el **reenvío del webhook desde Wompi** para ese
     `transaction.id` (el reproceso es idempotente: un mismo `transaction.id`
     no abona dos veces).
   - Con evento y checksum inválido: el rechazo 403 sin cambio de cartera es
     correcto; escalar captura/diagnóstico al CTO, no forzar el abono.
   - Con evento válido y settlement aplicado: verificar que la cartera de la
     unidad refleja el abono y cerrar con el residente.
4. **Conciliar:** monto y `reference` del webhook contra el `payment_intent_id`
   y el saldo de la unidad. Monitoreo reforzado las primeras 72 h tras un
   incidente de webhooks (wompi.md §7): webhooks y conciliación bancaria vs libro.
5. **Responder al cliente** con la plantilla SAC-L0 de «Wompi no reflejado»
   (runbook SAC-L0): caso registrado, verificación de webhook y conciliación
   en curso, sin prometer plazos comerciales fuera de la matriz canónica.

## 4. Límites (qué no hacer)

- **Nunca** abonar a mano en cartera sin settlement del webhook o conciliación
  documentada: un abono manual sin fuente rompe la auditoría y puede duplicar.
- Nunca pedir al residente credenciales Wompi/bancarias ni reenviar comprobantes
  con datos completos por fuera del SAC.
- Si hay diferencia de monto entre Wompi y el intent, se detiene y escala a
  CFO/CTO: no se «ajusta» la cartera a ojo.

## 5. Checklist de cierre

- [ ] Estado en Wompi confirmado (APPROVED/DECLINED/pendiente) con evidencia en el ticket
- [ ] Webhook: recibido y válido, reenviado idempotentemente, o rechazado 403 con causa
- [ ] Cartera de la unidad refleja el abono una sola vez (o causa raíz documentada)
- [ ] Respuesta al cliente registrada; si fue masivo, postmortem M34 y ticket P0 cerrado

## Referencias

- [Wompi — estado real y checklist único](../integrations/wompi.md) (§4 webhooks, §5 prueba 5.5, §7 operación)
- [Runbook SAC-L0](runbook-sac-l0.md) (clasificación P1/P0 y plantilla «Wompi no reflejado»)
- [Matriz de SLA canónica](matriz-sla-canonica.md) §1 (ejemplos P0/P1)
- Spec pagos en línea M9 (`docs/specs/modulos/M9-pagos-en-linea.md`)
