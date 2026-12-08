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

---

---
title: Módulo M30 — Catálogo de parceiros (app residente)
status: draft
locale_producto: es-CO
module_id: M30
debate: docs/programa/debates/debate-cco.md
---

# M30 — Catálogo de parceiros en la app residente

Ofertas, convenios y servicios **aprobados** para copropietarios dentro de la app GestiaPH.

## Flujo

1. Parceiro o admin propone listing (texto, imagen, vigencia, cupón opcional).
2. **Moderación admin PH** (aprobar / rechazar).
3. Publicación en catálogo residente; banner home solo si política del conjunto lo permite.

## Moderación conjunto

- Moderador por defecto: rol **administración PH**.
- Historial de decisiones exportable (PDF) para consejo.
- Listing expira automáticamente al fin de vigencia.

## Revenue share (Capa C)

| Elemento | Regla |
| --- | --- |
| Modelo | % sobre ventas con cupón **o** fee fijo campaña — en anexo al MSA del conjunto |
| Transparencia | Copy «Parte del beneficio apoya al conjunto» |
| Contabilidad | Reporte mensual; no mezclar con recaudo cuotas sin criterio CFO |
| Capa B | **Sin** revenue share; máx. N ofertas (p. ej. 10) |

## Relación M27

Profesional en vitrine **M27** puede publicar oferta en M30 con segunda aprobación.

## Inventario

Banners M30 integran **DPT-16**; sin redes programáticas en Capa B.

## Adopción residente

No mostrar banner home M30 hasta adopción ≥60 % unidades (meta CMO) salvo waiver consejo documentado.

## Gate

**G-MARKETPLACE**; revenue share requiere además criterio fiscal CFO.

## Referencias

- [debate-cco.md](../programa/debates/debate-cco.md) — rodada 4
- [gtm-es-co.md](../programa/gtm-es-co.md)

---

---
title: Módulo M30 — Catálogo de parceiros (app residente)
status: draft
locale_producto: es-CO
module_id: M30
debate: docs/programa/debates/debate-cco.md
---

# M30 — Catálogo de parceiros en la app residente

Ofertas, convenios y servicios **aprobados** para copropietarios dentro de la app GestiaPH.

## Flujo

1. Parceiro o admin propone listing (texto, imagen, vigencia, cupón opcional).
2. **Moderación admin PH** (aprobar / rechazar).
3. Publicación en catálogo residente; banner home solo si política del conjunto lo permite.

## Moderación conjunto

- Moderador por defecto: rol **administración PH**.
- Historial de decisiones exportable (PDF) para consejo.
- Listing expira automáticamente al fin de vigencia.

## Revenue share (Capa C)

| Elemento | Regla |
| --- | --- |
| Modelo | % sobre ventas con cupón **o** fee fijo campaña — en anexo al MSA del conjunto |
| Transparencia | Copy «Parte del beneficio apoya al conjunto» |
| Contabilidad | Reporte mensual; no mezclar con recaudo cuotas sin criterio CFO |
| Capa B | **Sin** revenue share; máx. N ofertas (p. ej. 10) |

## Relación M27

Profesional en vitrine **M27** puede publicar oferta en M30 con segunda aprobación.

## Inventario

Banners M30 integran **DPT-16**; sin redes programáticas en Capa B.

## Adopción residente

No mostrar banner home M30 hasta adopción ≥60 % unidades (meta CMO) salvo waiver consejo documentado.

## Gate

**G-MARKETPLACE**; revenue share requiere además criterio fiscal CFO.

## Referencias

- [debate-cco.md](../programa/debates/debate-cco.md) — rodada 4
- [gtm-es-co.md](../programa/gtm-es-co.md)