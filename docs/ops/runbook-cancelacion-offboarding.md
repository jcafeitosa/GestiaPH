---
title: Runbook — cancelación y offboarding del cliente
status: draft
locale: es-CO
owner: COO (CS)
refs: "#416 (RUN-9, RUN-3); #307 (RF-021)"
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

## 3.1 Formato de la exportación

- **Contenido:** inventario de **7 ítems** de la spec M31 (tabla
  `inventory_export`, endpoint `POST /v1/admin-transfers/:id/export`).
  La lista nominal de los 7 ítems no está publicada en `docs/`:
  `[PENDIENTE: lista de ítems, owner CPO + Arquitecto]`. Hasta cerrarla,
  este runbook no la inventa.
- **Integridad:** cada ítem lleva `payload_hash`. Regenerar la exportación
  debe dar el mismo hash (criterio T-9 de M31, inventario reproducible).
- **Registro:** `request_id`, `item`, `payload_hash`, `exported_at` por ítem
  exportado.
- **Entrega:** canal seguro acordado y recepción firmada por el cliente
  (paso 2 del procedimiento).

## 3.2 Plazos

| Plazo | Valor | Estado |
| --- | --- | --- |
| Ventana de lectura tras la exportación | 7 días (M31 D-3) | Provisional; revisión jurídica pendiente |
| Fecha de borrado o anonimización | La fija el acta firmada con Legal | `[PENDIENTE: decisión E1 vs E2, COO + Legal + CTO (#307)]` |
| Conservación mínima legal o contractual | Escrita en el acta, con plazo | `[PENDIENTE-ASESOR]` (M31 D-10 y Q-5) |

Ninguna fecha de esta tabla se toma como definitiva sin el acta firmada.

## 3.3 Base legal (Ley 1581 de 2012)

- Los datos de residentes y propietarios se tratan como dato personal del
  titular. Finalidad, minimización y retención se definen en M31 (D-10,
  residencia de datos, pendiente de asesor Q-5) y en la
  [Política de Tratamiento de Datos Personales](../legal/politica-tratamiento-datos-personales.md).
- Este runbook no fija plazos legales. Legal y DPO los confirman antes de
  pasar de `draft` a publicado.
- Si la exportación o el borrado dan un incidente, aplica el runbook de
  incidente de privacidad (Ley 1581): ver sección 3, paso 5.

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
- [ ] Exportación probada en tenant de prueba, con hash reproducible (criterio de #307; no verificado en este documento)

## Referencias

- [Política de Tratamiento de Datos Personales](../legal/politica-tratamiento-datos-personales.md)
- [Runbook — incidente de privacidad (Ley 1581)](runbook-incidente-privacidad.md)
- [Runbook — cutover M31](runbook-cutover-m31.md) (cuando el cliente no se va de la plataforma)
- [Wompi — estado real y checklist único](../integrations/wompi.md) (§7 offboarding)
