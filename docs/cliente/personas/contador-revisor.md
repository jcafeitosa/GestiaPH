---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Manual — Contador y revisor fiscal

Para `accountant` y `revisor_fiscal`. Demo: `dev-accountant@gestiaph.local`
(revisor fiscal aún sin login demo — handoff FDE-11/12; shell propio de
contador también es handoff FDE-20).

## Cierre de mes

1. Conciliar recaudo (Wompi/banco) contra cartera.
2. Causar gastos con soporte; sin soporte no hay gasto.
3. Balance y estado de cartera para consejo/administración.
4. DIAN: facturación según resolución vigente
   ([implantación DIAN](../../implantacion/dian.md)); sin PT/resolución
   no se emite factura electrónica.

## Excepciones

- **Diferencia de conciliación**: se investiga antes del cierre, no se
  ajusta "a la brava".
- **Revisor pide soporte**: se entrega el documento, no una captura.
- **Cierre tardío**: se comunica fecha nueva al consejo; nunca cerrar
  con cifras provisionales presentadas como finales.
