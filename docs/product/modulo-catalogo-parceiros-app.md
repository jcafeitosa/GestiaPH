---
title: Módulo — Catálogo de parceiros en app residentes
status: accepted
locale_producto: es-CO
module_id: M30
capa: B-C
prioridad_demo: P2
---

# Catálogo de parceiros — ads, aprovação e gestão pelo conjunto

**Parceiros** entram via **publicidad (M29)** ou contrato directo; aparecem no **app Residente** (Swift/Kotlin) em catálogo «Servicios y beneficios»; o **condomínio** aprova, monitora y gestiona contratos y vigencia.

## Fluxo end-to-end

| Paso | Actor | Acción |
| --- | --- | --- |
| 1 | Parceiro / anunciante | Propuesta campaña + ficha servicio |
| 2 | Admin PH | Revisa términos, precio residente, vigencia |
| 3 | Consejo (opcional) | Aprueba si monto o exclusividad |
| 4 | Sistema | Publica en catálogo tras pago M29 o cuota convenida |
| 5 | Residente | Ve oferta; solicita o redime cupón |
| 6 | Admin | Dashboard conversiones, denuncias, baja |

## Ficha parceiro (es-CO)

- Nombre comercial, categoría, descripción, logo, T&C, vigencia.
- Enlace vitrine M27 si mismo prestador.
- Cupón / código / deep link externo (allowlist).
- SLA atención PQRS si servicio falla (opcional enlace M5 tipo «reclamo comercio»).

## Gestión condominio

- Lista **Activos / Pendientes / Vencidos / Rechazados**.
- Renovación automática **off** por defecto.
- Suspensión inmediata por quejas repetidas (M25 convivencia si aplica).

## Relación con vitrine M27

| Concepto | M27 | M30 |
| --- | --- | --- |
| Foco | Profissional/prestador reputação | Oferta comercial al residente |
| Origen | Cadastros M24 opt-in | Ads M29 + contrato |
| Pago | Destaque opcional | Campaña / comisión |

## Perfiles

- **P-RES**: solo catálogo **aprobado** de su `coproperty_id`.
- **P-ADM**: gestión completa + reportes para consejo.

## Gates

G-ADS · G-MARKETPLACE · G-LEGAL-OPS (contratos tipo)

## Integraciones

M29 · M6 push nuevo parceiro · M22 contrato · M8 cargos si convenio cobra cuota en cartera (configurável, acta)