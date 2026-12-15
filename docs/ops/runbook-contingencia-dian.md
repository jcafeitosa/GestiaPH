---
title: Runbook — contingencia DIAN (facturación)
status: draft
locale: es-CO
owner: CFO (M13)
refs: "#416 (RUN-5)"
---

# Runbook — contingencia DIAN

Qué hacer cuando la DIAN (o el canal vigente de radicación) no está disponible
y hay documentos del período sin radicar. Estado real hoy: provider
`manual-dian` (portal gratuito de la DIAN, **sin API ni PT conectado**); ver
[dian.md](../integrations/dian.md). Este runbook no autoriza facturación
electrónica automática: eso exige PT/software propio habilitado según ADR-003.

## 1. Disparador y severidad

- Portal DIAN inaccesible o rechazos repetidos al radicar en el portal gratuito.
- Certificado digital o resolución de facturación vencida detectada antes de emitir.
- P2 operativa (documentos en cola); escala a P1 si el vencimiento de la
  **obligación de emitir** pone al cliente en riesgo (lo confirma el contador).

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| CFO (dueño del runbook) | Decide contingencia, comunica al cliente/contador, cierra la contingencia |
| Contador del cliente | Confirma plazos y obligaciones legales de la contingencia (base oficial DIAN) |
| Admin PH (L1) | Etapado interno: el libro opera sin FE mientras dura la contingencia |
| CTO | Cola del provider `manual-dian` (`queue.ts`), reintentos y evidencia técnica |

## 3. Procedimiento

1. **Declarar la contingencia en el ticket** con fecha/hora de inicio, causa
   (portal caído, certificado, resolución) y universo afectado (documentos en
   rango). Sin esta declaración no hay contingencia válida: solo hay demora.
2. **Congelar la promesa:** comunicar al cliente, en es-CO, que los documentos
   quedan en contingencia y que el libro interno opera; **no** prometer factura
   electrónica ni fechas de radicación que no confirma el contador.
3. **Mantener los documentos en la cola** del provider (`manual-dian` /
   `queue.ts`): nada se emite por fuera del flujo, nada se numera a mano,
   nada se «resuelve» con un CUFE o acuse inventado.
4. **Verificar el bloqueo real:** portal DIAN, certificado vigente y resolución
   habilitada (rango y vigencia). Si el bloqueo es certificado/resolución, la
   contingencia no termina con «reintentar»: termina cuando el contador
   renueva/habilita y lo confirma por escrito.
5. **Al recuperarse el canal:** radicar la cola en orden, guardar el acuse de
   cada documento y conciliar cantidades (emitidos = radicados).
6. **Cerrar la contingencia** en el ticket con inicio, fin, causa y conciliación;
   informar al cliente el nuevo estado de cada documento.

## 4. Límites (qué no hacer)

- No emitir con resolución vencida ni con certificado de otro NIT.
- No cambiar el número ni la fecha de un documento ya registrado para «hacerlo
  calzar»: la corrección es con el contador y queda en el libro.
- Los plazos legales de la contingencia DIAN **no** los fija este runbook: los
  confirma el contador con base oficial vigente y se citan en el ticket.

## 5. Checklist de cierre

- [ ] Contingencia declarada con inicio, causa y universo de documentos
- [ ] Cliente y contador informados (sin promesa de FE automática)
- [ ] Cola radicada en orden tras la recuperación; acuses guardados
- [ ] Cantidades conciliadas: documentos del período = radicados; ticket cerrado

## Referencias

- [DIAN — índice y estado real](../integrations/dian.md) (provider `manual-dian`, sin API)
- [DIAN en la implantación](../implantacion/dian.md) (datos de campo: NIT, resolución, certificado, PT)
- Spec fiscal M13 (`docs/specs/modulos/M13-fiscal-contabilidad.md`)
- ADR-003 estrategia DIAN (`docs/architecture/adr/ADR-003-dian-strategy.md`)
