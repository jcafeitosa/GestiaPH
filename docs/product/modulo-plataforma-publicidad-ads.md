---
title: Módulo — Plataforma de publicidad (Ads)
status: accepted
locale_producto: es-CO
module_id: M29
capa: C
prioridad_demo: P2
---

# Servicio completo de publicidad — gestionado por copropiedad

Plataforma **Ads** para crear campañas, inventario, segmentación, facturación interna y reportes. El **conjunto** (o **administradora** en nombre del conjunto) es el **anunciante/publisher** ante residentes; GestiaPH provee **infraestructura**.

Inventario comercial unificado **DPT-16**: una campaña, políticas por superficie (M6, M20, M27, M28, M30) — ver [ecossistema-marketplace](modulo-ecossistema-marketplace.md) y [debate-cco-detalle-es-co](../programa/debates/debate-cco-detalle-es-co.md).

## Fuera de alcance v1 (por defecto)

- Subastas RTB / header bidding y SSP/DSP externos.
- Integración producción con ad servers de terceros (interfaces stub solo documental).
- Programática hasta **acta CEO** + **G-ADS** + legal.

## Inventario de formatos

| Slot | Superficie |
| --- | --- |
| Banner inicio app Residente | M9 app |
| Card en «Servicios» | **M30** |
| Mensaje patrocinado en avisos | M6 (checkbox separado) |
| Cartelería indoor | M20 (slots comerciales) |
| Directorio administradoras | M28 (B2B destacado) |
| Vitrine profesionais | M27 (destaque) |

## Ciclo de campaña

```mermaid
flowchart LR
  A[Crear campaña] --> B[Aprobación admin/consejo]
  B --> C[Programación fechas]
  C --> D[Publicación]
  D --> E[Métricas impresiones/clicks]
  E --> F[Facturación interna o externa]
```

Estados: *Borrador · Pendiente aprobación · Activa · Pausada · Finalizada*.

## Segmentación

- Por conjunto (`coproperty_id` obligatorio).
- Por torre / rango unidades (opcional).
- Por idioma es-CO.
- **Prohibido** segmentación sensible (salud, religión) en UI.

## Roles

| Rol | Puede |
| --- | --- |
| Admin PH | CRUD campañas locales; aprobar parceiros M30 |
| Director administradora | Campañas portfolio + plantillas |
| Anunciante externo | Portal limitado **solo** tras contrato M22 + pago |
| Residente | Ver «Contenido patrocinado» + enlace política |

## Monetización GestiaPH (SaaS)

| Modelo | Descripción |
| --- | --- |
| Incluido plan | X impresiones/mes por conjunto |
| Overage | Paquetes impresiones |
| Comisión | % sobre campañas de terceros (config CFO) |

## Técnico (post gate 4)

- Servidor de ads propio (sin red programática externa por defecto).
- Eventos `ad_impression` / `ad_click` com auditoría; sin PII en logs de targeting.
- Frequency cap por residente.

## Checklist publicación campaña (debate-cco R4)

| # | Ítem | Obligatorio |
| --- | --- | --- |
| 1 | Aprobación escrita admin PH / consejo si política conjunto | Sí |
| 2 | Etiqueta «Contenido patrocinado» en creativo | Sí |
| 3 | Sin alcohol, apuestas, crédito predatorio, salud sin registro | Sí |
| 4 | Sin targeting a menores | Sí |
| 5 | Registro evento en audit log **M34** al publicar | Sí |
| 6 | Publicación reporte ingresos agregado **M32/M35** si aplica | Opcional conjunto |

## Gates

**G-ADS** — Ley 1581, etiquetado patrocinio, menores, alcohol/salud restringidos.  
**G-MEDIA** — cartelería física.

## Límites

- Sin remarketing cross-conjunto sin consentimiento explícito.
- Cuotas PH / mora **nunca** mezcladas con banners comerciales en la misma pantalla de pago.

---

---
title: Módulo M29 — Plataforma de publicidad (Ads)
status: draft
locale_producto: es-CO
module_id: M29
debate: docs/programa/debates/debate-cco.md
---

# M29 — Plataforma de publicidad (Ads)

Gestión de **campañas directas** sobre inventario **DPT-16** (M6 patrocinio, M20 slots, M28 B2B, M30 banners). **Solo Capa C** + gate **G-ADS**.

## Alcance documental (v1)

- Definición de campaña: anunciante, creatividades, fechas, superficies, tope de impresiones **por conjunto**.
- Aprobación **admin PH** por campaña antes de publicación.
- Reportes agregados por `coproperty_id` (impresiones, clics) — sin export PII.

## Fuera de alcance (prohibido en v1)

- Integración **producción** con ad servers (Google Ad Manager, Meta Audience Network, etc.).
- Subastas RTB / header bidding.
- Segmentación por datos sensibles (salud, menores, visitantes portería).

## Programática y M20

Las políticas de **M20** prevalecen: **prohibición de ads programática por defecto** en pantallas. M29 en v1 = **órdenes directas** y patrocinio rotulado; cualquier automatización de compra externa = bloqueado hasta acta CEO.

## Pricing narrative

- Fee de servicio % sobre media spend **o** fee fijo por campaña (validar CFO).
- **No** publicar CPM públicos hasta costo de soporte y legal cubiertos.

## Legal y menores

Extender checklist [debate-legal.md](../programa/debates/debate-legal.md): patrocinio, datos de navegación in-app, exposición a menores en zonas comunes (M20).

## Gate

**G-ADS** + **G-LEGAL-MKT** ampliado.

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodadas 1 y 5

---

---
title: Módulo M29 — Plataforma de publicidad (Ads)
status: draft
locale_producto: es-CO
module_id: M29
debate: docs/programa/debates/debate-cco.md
---

# M29 — Plataforma de publicidad (Ads)

Gestión de **campañas directas** sobre inventario **DPT-16** (M6 patrocinio, M20 slots, M28 B2B, M30 banners). **Solo Capa C** + gate **G-ADS**.

## Alcance documental (v1)

- Definición de campaña: anunciante, creatividades, fechas, superficies, tope de impresiones **por conjunto**.
- Aprobación **admin PH** por campaña antes de publicación.
- Reportes agregados por `coproperty_id` (impresiones, clics) — sin export PII.

## Fuera de alcance (prohibido en v1)

- Integración **producción** con ad servers (Google Ad Manager, Meta Audience Network, etc.).
- Subastas RTB / header bidding.
- Segmentación por datos sensibles (salud, menores, visitantes portería).

## Programática y M20

Las políticas de **M20** prevalecen: **prohibición de ads programática por defecto** en pantallas. M29 en v1 = **órdenes directas** y patrocinio rotulado; cualquier automatización de compra externa = bloqueado hasta acta CEO.

## Pricing narrative

- Fee de servicio % sobre media spend **o** fee fijo por campaña (validar CFO).
- **No** publicar CPM públicos hasta costo de soporte y legal cubiertos.

## Legal y menores

Extender checklist [debate-legal.md](../programa/debates/debate-legal.md): patrocinio, datos de navegación in-app, exposición a menores en zonas comunes (M20).

## Gate

**G-ADS** + **G-LEGAL-MKT** ampliado.

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodadas 1 y 5