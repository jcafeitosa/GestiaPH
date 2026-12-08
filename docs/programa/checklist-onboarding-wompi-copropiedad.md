---
title: Checklist onboarding Wompi por copropiedad (resumen programa)
status: accepted
canonical: ../integrations/checklist-onboarding-wompi-coproperty.md
locale: es-CO
gate: G-PAY
owners: CFO + CTO
decision: judge D1 — NIT copropiedad titular; GestiaPH orquesta
sources:
  - ../architecture/adr/ADR-002-wompi-payment-flow.md
  - ../engineering/integracion-wompi.md
  - ../product/modulo-pagos-residente.md
---

# Checklist — habilitar cobro Wompi en una copropiedad

> **Canónico operativo (CTO):** [checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md) — modos D1, credenciales y evidencia G-PAY.

**Ámbito:** un `coproperty_id` en producción o piloto sandbox con residentes reales. **No sustituye** contrato legal entre copropiedad y Wompi; GestiaPH solo orquesta técnica y operativa.

## 1. Datos legales y titular (D1)

| # | Ítem | Responsable | Evidencia |
| --- | --- | --- | --- |
| 1.1 | NIT y razón social de la **copropiedad** (titular comercial v1) | Admin conjunto / contador | Acta + Cámara de Comercio o equivalente PH |
| 1.2 | Representante legal firmante del contrato Wompi | Consejo / asamblea | Acta de autorización cobro digital |
| 1.3 | Cuenta de desembolso (banco) alineada al libro M8/M9 | Contador | Certificación bancaria |
| 1.4 | Si administradora firma por poder: poder vigente y anexo MSA GestiaPH | Legal / P-ADM | PDF en dossier M22 |
| 1.5 | Política de tratamiento de datos y T&C residente (cobro) publicados | Admin + Legal | URL o PDF en app |

## 2. Alta en Wompi (comercio)

| # | Ítem | Responsable | Evidencia |
| --- | --- | --- | --- |
| 2.1 | Cuenta comercio Wompi aprobada (KYC) para el NIT de la copropiedad | Titular | Estado `approved` en panel Wompi |
| 2.2 | Métodos de pago habilitados: mínimo **PSE** + **CARD** (Apple/Google Pay vía tarjeta tokenizada) | Titular + Wompi | Captura panel métodos |
| 2.3 | Ambiente sandbox probado antes de prod | CTO / QA | Registro transacción `APPROVED` sandbox |
| 2.4 | URL de webhook de producción registrada en Wompi | CTO | `https://api.<tenant>/v1/webhooks/wompi` (staging primero) |
| 2.5 | `events_secret` y `integrity_secret` rotados si hubo filtración | CTO | Bitwarden / secret manager |

## 3. Configuración en GestiaPH (por `coproperty_id`)

| # | Ítem | Responsable | Evidencia |
| --- | --- | --- | --- |
| 3.1 | Registro en `coproperty_wompi_credentials`: `pub_prod`, almacén seguro de `prv_prod`, `integrity_secret`, `events_secret` | CTO (E3) / Ops | Auditoría sin exponer llaves en logs |
| 3.2 | Flag `payments_enabled` solo tras checklist 1–2 completos | Admin P-ADM | Bitácora en `/admin` |
| 3.3 | Plan de cuotas M8 vinculado a referencias de cobro (`PaymentIntent`) | Contador | Prueba una unidad piloto |
| 3.4 | Copy es-CO en app residente: recibo de pago **≠** factura electrónica DIAN | CPO | Wireframe J pagos |
| 3.5 | Límites y comisiones Wompi visibles al residente (transparencia) | Admin | Texto legal revisado G-LEGAL-MKT |

## 4. Pruebas técnicas obligatorias (pre-GA por conjunto)

| # | Escenario | Resultado esperado |
| --- | --- | --- |
| 4.1 | Pago APPROVED vía Widget | `PaymentSettlement` único; cartera unidad actualizada |
| 4.2 | Reenvío mismo `transaction.id` (webhook duplicado) | Idempotente; sin doble abono |
| 4.3 | Webhook con checksum inválido | HTTP 403; sin cambio cartera |
| 4.4 | Pago DECLINED | Intent en estado final; sin comprobante contable |
| 4.5 | Runbook: “aprobado en Wompi, no en GestiaPH” | Operador resuelve en &lt; SLA definido G-OPS |

## 5. Go-live y operación

| # | Ítem | Responsable |
| --- | --- | --- |
| 5.1 | Comunicado a residentes (M6) con instrucciones de pago | Admin conjunto |
| 5.2 | Monitoreo primeras 72 h: webhooks, conciliación bancaria vs libro | Contador + CTO |
| 5.3 | Revisión mensual: métodos habilitados vs UI (no hardcode) | CPO |
| 5.4 | Offboarding: revocar llaves y desactivar `payments_enabled` | CTO + Admin |

## Crítico (rodada 5)

| Tipo | Comentario |
| --- | --- |
| Riesgo | Cobrar sin acta de autorización o titular incorrecto → responsabilidad legal y chargebacks |
| Evidencia | KYC Wompi y bank account deben coincidir con NIT copropiedad — validar en piloto #1 |
| Gate | **G-PAY** pasa a `cumplido` por conjunto solo con filas 1–5 cerradas + sign-off CFO en acta piloto |

## Referencias

- [ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md)
- [integracion-wompi.md](../engineering/integracion-wompi.md)
- [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) — D1