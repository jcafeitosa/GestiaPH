---
title: Runbook — cierre mensual y cartera
status: draft
locale: es-CO
owner: CFO (M8/M13)
refs: "#416 (RUN-7)"
---

# Runbook — cierre mensual y cartera

Cierre operativo mensual de una copropiedad: la administradora (L1) y su
contador dejan el período cuadrado y listo para rendición al consejo (M32).
Es un cierre **libro/cartera**, no la declaración fiscal ante la DIAN: eso lo
presenta el contador por su canal (ver [dian.md](../integrations/dian.md),
provider manual sin API).

## 1. Disparador

- Último día hábil del período o fecha de corte que fije el contrato de la
  administradora. Se ejecuta por copropiedad, nunca mezclando conjuntos.

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| Admin PH (L1) | Ejecutor: congela el período, concilia y emite reportes |
| Contador del cliente | Causación fiscal y fondo de imprevistos; confirma el cierre contable |
| CFO GestiaPH (dueño del runbook) | Estándar del procedimiento y soporte de plataforma ante diferencias |
| Consejo/tesorero | Recibe la rendición del período (M32) |

## 3. Procedimiento

1. **Corte del período:** desde la fecha de corte no se registran movimientos
  back-dated en el mes a cerrar; lo que llegue después va al período siguiente
   o a un ajuste asentado (paso 6).
2. **Conciliación de recaudo:** Wompi/banco vs libro de cartera (M8/M9).
   Cada diferencia queda clasificada: pago aplicado tarde, rechazo, duplicado
   o sin identificar. Las diferencias sin clasificar bloquean el cierre.
3. **Cartera y acuerdos:** reporte de mora por antigüedad, acuerdos de pago
   vigentes y su cumplimiento; saldo vencido por unidad listo para dunning
   (ver [runbook-dunning-suspension.md](runbook-dunning-suspension.md)).
4. **Causación:** gastos del período, fondo de imprevistos (Ley 675) y
   anticipos, confirmados con el contador.
5. **Emisión:** estados de cuenta y reporte de rendición del período para el
   consejo (M32). El cierre queda con acta/registro: período, fecha, ejecutor
   y diferencias resueltas.
6. **Reapertura (excepcional):** solo con asiento de ajuste firmado por Admin
   PH + contador, indicando causa y período afectado. Nada de editar en
   silencio un mes ya rendido.

## 4. Límites

- Recibo de pago ≠ factura electrónica DIAN: el cierre operativo no promete
  radicación fiscal (eso es el flujo M13/contador).
- Una diferencia de conciliación no se «cuadra» moviendo saldos entre unidades:
  se clasifica, se asienta con causa o queda abierta con responsable y fecha.
- El cierre de un conjunto nunca depende de «arreglar» datos de otro conjunto
  (aislamiento por `coproperty_id`).

## 5. Checklist de cierre

- [ ] Período congelado en la fecha de corte; sin movimientos back-dated posteriores
- [ ] Conciliación Wompi/banco vs libro sin diferencias sin clasificar
- [ ] Aging de cartera y acuerdos al día; rendición del período emitida al consejo
- [ ] Contador confirma causación/fondo; acta de cierre registrada en el ticket

## Referencias

- Spec cartera M8 (`docs/specs/modulos/M8-cartera.md`) y pagos M9 (`docs/specs/modulos/M9-pagos-en-linea.md`)
- Spec fiscal M13 (`docs/specs/modulos/M13-fiscal-contabilidad.md`)
- [DIAN — índice y estado real](../integrations/dian.md)
- [Runbook — dunning y suspensión](runbook-dunning-suspension.md)
