---
title: Runbook — dunning y suspensión por mora
status: draft
locale: es-CO
owner: COO
refs: "#416 (RUN-8)"
---

# Runbook — dunning y suspensión por mora

Dos pistas distintas que no deben mezclarse:

1. **Mora del residente ante el conjunto** (cartera M8): la cobra la
   administradora/conjunto. GestiaPH provee aging, avisos y acuerdos; la
   decisión de cobro es del cliente (L1/L2).
2. **Mora del cliente SaaS ante GestiaPH** (suscripción de la administradora/
   conjunto): la suspende Plataforma (COO) según contrato. Solo afecta el
   acceso aplicativo comercial; **nunca** el control de acceso físico.

Todo contacto con el cliente nace en el SAC y queda registrado (canal único,
D21); la voz se transcribe con el audio vinculado. Ningún cobro por fuera del SAC.

## 1. Disparador

- Pista residente: unidad entra en mora según aging de M8 tras el cierre mensual.
- Pista plataforma: factura SaaS vencida sin pago ni acuerdo registrado.

## 2. Roles

| Rol | Responsabilidad |
| --- | --- |
| COO (dueño) | Secuencia de avisos, decisión de suspensión de plataforma, reactivación |
| Admin PH (L1) / administrador del conjunto (L2) | Dunning al residente y acuerdos de pago de su cartera |
| CS/CPO | Comunicación al cliente en es-CO y registro en el SAC |
| Legal | Plazos, intereses y validez de la suspensión según contrato/ley (no los fija este runbook) |

## 3. Procedimiento — pista residente (L1/L2)

1. Identificar la mora en el aging post-cierre (no por memoria ni por chat).
2. Aviso al residente por los canales del conjunto con estado de cuenta:
   monto, período y cómo pagar/registrar un acuerdo. Texto en es-CO del glosario.
3. Si no paga: intimación formal del conjunto y oferta de acuerdo de pago
   (M8 acuerdos) con seguimiento de cumplimiento.
4. Escalar solo por la vía del conjunto (jurídico/cobranza del cliente).
   GestiaPH no bloquea accesos físicos (portería, torniquetes, reservas de
   emergencia) por mora de cartera sin instrucción legal expresa del cliente
   y revisión de Legal: la portería es seguridad, no palanca de cobro.

## 4. Procedimiento — pista plataforma (SaaS)

1. Vencimiento detectado el día de corte de facturación de plataforma.
2. Aviso previo al cliente (administradora y contacto de facturación) con
   factura, fecha límite contractual y consecuencias exactas según contrato.
3. Si no hay pago ni acuerdo: **segunda intimación** con fecha de suspensión
   anunciada. Los plazos concretos salen del contrato firmado, no de este runbook.
4. Suspensión: se limita el acceso aplicativo comercial de la cuenta
   (administradora/conjunto). **No** se apagan portería, control de acceso,
   registro de visitantes ni comunicaciones de emergencia ya programadas.
5. Reactivación inmediata al confirmar pago o acuerdo firmado, con registro
   en el SAC y confirmación al cliente el mismo día.

## 5. Límites (qué no hacer)

- No suspender por teléfono ni por WhatsApp informal: toda intimación vive en
  el SAC con evidencia.
- No amenazar con cortes de servicios públicos, portería o accesos que el
  contrato no autoriza; ante la duda, Legal antes que presión.
- No mezclar pistas: la mora de un residente no suspende la cuenta de su
  administradora, y la mora SaaS de una administradora no se cobra a los residentes.

## 6. Checklist de cierre

- [ ] Pista correcta identificada (residente vs SaaS) con evidencia de aging/factura
- [ ] Avisos e intimaciones registrados en el SAC, en es-CO, con fechas contractuales citadas
- [ ] Acuerdo de pago o confirmación de pago adjuntos; reactivación ejecutada si aplica
- [ ] Verificado: portería y control de acceso físico nunca quedaron bloqueados por mora

## Referencias

- [Runbook — cierre mensual y cartera](runbook-cierre-mensual-cartera.md) (aging origen del dunning)
- [Matriz de SLA canónica](matriz-sla-canonica.md) (SAC-L0/L1/L2)
- [Runbook SAC-L0](runbook-sac-l0.md) (canal único y registro)
- Spec cartera M8 (`docs/specs/modulos/M8-cartera.md`)
