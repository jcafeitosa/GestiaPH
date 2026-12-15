---
title: Runbook — cancelación y offboarding del cliente
status: draft
locale: es-CO
owner: COO (CS)
refs: "#416 (RUN-9, RUN-3)"
---

# Runbook — cancelación de contrato y offboarding

Baja de un cliente SaaS (administradora o conjunto directo) con exportación de
sus datos, revocación de accesos y borrado/anonimización programado. La fecha
de borrado **no** la fija este runbook: la fija el acta de cancelación con
Legal según contrato y Ley 1581 (la revisión COO registró una contradicción de
fechas E1/E2 sin resolver; hasta firmarla, no se borra ni se conserva por inercia).

## 1. Disparador

- Solicitud de cancelación del cliente o decisión comercial de no renovar.
- Traspaso a otra administradora que sigue en GestiaPH: eso es cutover M31
  ([runbook-cutover-m31.md](runbook-cutover-m31.md)), no cancelación.

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| COO/CS (dueño) | Secuencia completa, comunicación al cliente, ticket único en el SAC |
| Legal + DPO/encarregado | Acta de cancelación, datos a exportar/conservar/borrar y plazos |
| CTO | Exportación técnica, revocación de llaves/accesos, acta de borrado |
| CFO | Última facturación, saldo a favor/en contra y conciliación final |
| Admin del cliente | Recibe la exportación y confirma recepción |

## 3. Procedimiento

1. **Acta de cancelación** con fecha efectiva, preaviso según contrato y
   responsable cliente. Sin acta no se inicia ninguna baja técnica.
2. **Exportación completa** al cliente (encargado exporta; titular es la
   administradora/conjunto): cartera, unidades y propietarios, documentos,
   histórico operativo y reportes del período contratado. Se entrega por
   canal seguro acordado y el cliente firma recepción. GestiaPH no exporta
   datos de residentes a terceros sin instrucción del titular.
3. **Revocación:** accesos de usuarios del cliente, llaves Wompi revocadas y
   `payments_enabled` desactivado ([wompi.md](../integrations/wompi.md) §7,
   offboarding), titular DIAN/facturación cerrado con el contador del cliente.
4. **Comunicaciones:** al cliente (es-CO) con alcance y fechas; si el consejo/
   residentes deben saberlo, lo comunica la administradora saliente, no
   Plataforma por fuera del SAC.
5. **Conservación y borrado:** conservar solo lo que la ley/contrato exige
   (con el plazo escrito en el acta) y borrar/anonimizar el resto en esa
   fecha, con acta técnica firmada (qué se borró, cuándo, con qué método).
   Incidente de privacidad durante el offboarding: va por el runbook de
   incidente ([runbook-incidente-privacidad.md](runbook-incidente-privacidad.md)).
6. **Cierre comercial:** última factura y saldos conciliados (ver
   [runbook-cierre-mensual-cartera.md](runbook-cierre-mensual-cartera.md)),
   ticket cerrado con acta de cancelación, recepción de exportación y
   compromiso de borrado fechado.

## 4. Límites

- No borrar antes de la exportación firmada ni después de la fecha del acta
  por olvido: ambas son incumplimiento frente al titular.
- No retener datos del cliente como garantía de pago: la conservación es la
  legal/contractual del acta, ni un día más por inercia.
- La cancelación de una administradora no borra los datos de conjuntos que
  siguen operando con otra administradora (cutover M31).

## 5. Checklist de cierre

- [ ] Acta de cancelación firmada (fecha efectiva, preaviso, responsables)
- [ ] Exportación entregada por canal seguro y recepción firmada por el cliente
- [ ] Accesos y llaves Wompi revocados; `payments_enabled` apagado; DIAN cerrado con el contador
- [ ] Acta de conservación/borrado con fechas y método; última facturación conciliada

## Referencias

- [Política de Tratamiento de Datos Personales](../legal/politica-tratamiento-datos-personales.md)
- [Runbook — incidente de privacidad (Ley 1581)](runbook-incidente-privacidad.md)
- [Runbook — cutover M31](runbook-cutover-m31.md) (cuando el cliente no se va de la plataforma)
- [Wompi — estado real y checklist único](../integrations/wompi.md) (§7 offboarding)
