---
title: Runbook — cutover M31 (cambio de administradora)
status: draft
locale: es-CO
owner: FDE C (implantación M31)
refs: "#416 (RUN-6)"
---

# Runbook — cutover de cambio de administradora (M31)

Procedimiento de corte cuando una copropiedad ya en GestiaPH cambia de
administradora. El checklist de campo vive en
[traspaso-administradora.md](../implantacion/traspaso-administradora.md); este
runbook agrega orden de ejecución, verificación y criterio de vuelta atrás.
La migración desde un sistema legado es otro flujo
([migracion-legado.md](../implantacion/migracion-legado.md)).

## 1. Disparador

- Acta de terminación/contrato nuevo firmados y **fecha de corte** acordada con
  el consejo. Sin fecha de corte firmada no hay ventana: hay conversaciones.

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| FDE C (dueño) | Secuencia completa del corte, acta de saldos, verificación post-cutover |
| Administradora saliente | Solo lectura desde el corte; entrega saldos y soportes |
| Administradora entrante | Opera desde el corte; confirma accesos y primer ciclo |
| Consejo (presidente) | Confirma acta de saldos y acceso al corte |
| CS/CPO | Comunicación a copropietarios (es-CO) y ticket de seguimiento |

## 3. Procedimiento

1. **Antes del corte:** acta con fecha/hora de corte, saldos de cartera por
   unidad firmados (saliente + entrante + consejo), inventario de accesos a
   migrar y ventana de mantenimiento comunicada a copropietarios.
2. **Titularidad de recaudo y facturación:** confirmar si el MID/comercio Wompi
   permanece (mismo titular) o se recrea; actualizar `payment_merchant`, llaves
   del nuevo operador y quién factura ante la DIAN desde el corte
   (ver [wompi.md](../integrations/wompi.md) §M31 y [dian.md](../implantacion/dian.md)).
   CS marca el caso como `PAYMENT_HANDOFF` en el ticket.
3. **Corte:** saliente pasa a solo lectura; la entrante opera. Ningún movimiento
   retroactivo al período saliente sin acta.
4. **Verificación post-cutover (mismo día):** login de la entrante OK, saldo
   inicial = acta de saldos, portería operando, y un pago real de bajo valor
   conciliado en el nuevo comercio antes de abrir el recaudo completo.
5. **Primer ciclo:** conciliación completa del primer ciclo tras el cutover
   (banco/Wompi vs libro cartera); diferencias se tratan como cartera del
   período nuevo, nunca como ajuste silencioso al acta.
6. **Cierre:** acta de entrega firmada con la lista «aún manual» de la semana
   (lo que el wizard todavía no automatiza) y ticket cerrado con evidencias.

## 4. Vuelta atrás y límites

- Si la entrante queda sin acceso o los saldos no cuadran con el acta **antes
  de registrar movimientos nuevos**, se revierte el corte (la saliente vuelve a
  operar) y se reprograma con acta nueva.
- Si ya hubo movimientos del nuevo operador, **no hay vuelta atrás**: se corrige
  hacia adelante con acta y conciliación del primer ciclo.
- Nunca cerrar el expediente con rechazos de pago abiertos del primer ciclo:
  cada rechazo Wompi post-cutover se concilia o se escala (ver
  [runbook-pago-wompi-no-reflejado.md](runbook-pago-wompi-no-reflejado.md)).

## 5. Checklist de cierre

- [ ] Acta de corte firmada (saliente, entrante, consejo) con saldos por unidad
- [ ] Wompi: MID/titular confirmados y `payment_merchant` actualizado; DIAN: facturador desde el corte definido
- [ ] Saliente en solo lectura; entrante operando; pago de prueba conciliado
- [ ] Primer ciclo conciliado sin diferencias abiertas; comunicación a copropietarios enviada

## Referencias

- [Traspaso de administradora (checklist de campo)](../implantacion/traspaso-administradora.md)
- [Wompi — estado real y checklist único](../integrations/wompi.md) (§M31)
- [Playbook de onboarding](../implantacion/playbook-onboarding.md) (§1 cuenta y estructura)
- Spec M31 (`docs/specs/modulos/M31-cambio-administradora.md`)
