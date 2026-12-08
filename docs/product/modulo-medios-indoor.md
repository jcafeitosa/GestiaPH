---
title: Módulo — Medios indoor (cartelería digital)
status: accepted
locale_producto: es-CO
mercado: Colombia
owner_decision: CEO 2026-12-08
module_id: M20
---

# Cartelería digital — gestión por la copropiedad

La **copropiedad** (vía **administrador PH** y **consejo de administración**, según reglamento) opera **pantallas en áreas comunes** sin depender de un CMS ajeno: lobby, recepción, ascensores, zonas sociales y portería (backoffice).

Conecta [comunicaciones](mercado-inicial-colombia.md) (**M6**), **IoT/MQTT** (**M12**) para salud del reproductor, y opcionalmente **cartera** (**M8**) / **reservas** (**M7**) en plantillas de contenido.

**Límite explícito:** cartelería editorial conjunto por defecto. Slots comerciales vía **M29 Ads** + flag `indoor_media_commercial_slots` + gates **G-MEDIA** / **G-ADS**.

## Prohibición programática (obligatoria)

| Regla | Detalle |
| --- | --- |
| **Por defecto** | **No** SSP/DSP, **no** RTB/OpenRTB, **no** píxeles de remarketing cross-site. |
| **Contenido** | Playlists **whitelist**: avisos conjunto, normativa interna, piezas del admin o campañas **gestionadas** GestiaPH con contrato explícito. |
| **Excepción** | Red programática solo con **acta CEO** + **G-MEDIA** + **G-ADS** + opinión legal — **fuera de v1**. |

Refuerzo contractual en anexo hardware y en UI admin: «Modo editorial — sin subastas de anuncios». Copy ventas: ver [gtm-es-co.md](../programa/gtm-es-co.md) (sin CPM programático ni «ingresos pasivos garantizados» por pantallas). Debate: [debate-cco-detalle-es-co.md](../programa/debates/debate-cco-detalle-es-co.md).

**Límite v1:** máx. 1 slot patrocinado cada 10 piezas editoriales ([debate-cco](../programa/debates/debate-cco.md) R1).

## Convención PT (engenharia) → es-CO (UI)

| Evitar en UI | Usar en UI (es-CO) |
| --- | --- |
| Digital signage, playlist | **Cartelería digital** / **lista de reproducción** |
| Screen / player | **Pantalla** / **reproductor** |
| Layout zone | **Zona de la pantalla** |
| Dayparting | **Horario de emisión** |
| CMS | **Centro de contenidos** (submódulo M20) |

## Personas y permisos

| Persona | Puede |
| --- | --- |
| **Administrador PH** | CRUD pantallas, listas, contenido, programación; publicar si política del conjunto lo permite |
| **Consejo / presidente** (rol configurable) | Aprobar contenido sensible (asamblea, sanciones, cobro); solo lectura operativa |
| **Director empresa administradora** | Vista portfolio: pantallas **offline** por sede (no editar contenido salvo delegación) |
| **Soporte GestiaPH** | Diagnóstico remoto (último heartbeat, versión player); sin editar contenido sin ticket |

RBAC: `coproperty_id` + permiso `indoor_media:read|write|publish|approve`.

## Inventario de pantallas

Por pantalla:

- **Nombre** (es-CO): «Lobby torre A», «Ascensor 1».
- **Ubicación física** (texto + opcional plano/foto).
- **Orientación** horizontal / vertical.
- **Resolución objetivo** (1080p, 4K).
- **Tipo de reproductor:** navegador kiosk (PWA fullscreen), Android TV app, agente ligero en Raspberry/mini PC.
- **Identidad técnica:** `player_id`, par `coproperty_id`, credencial MQTT **solo** tópico de su pantalla (ver **M12**).

## Contenido y listas de reproducción

### Tipos de slide

| Tipo | Origen | Notas |
| --- | --- | --- |
| **Aviso** | Publicación **M6** (checkbox «Mostrar en cartelería») | Una sola fuente de verdad |
| **Plantilla** | Biblioteca conjunto | Asamblea, mantenimiento programado, bienvenida, emergencia |
| **Imagen / PDF** | Subida admin | PDF = páginas como secuencia |
| **Video** | Subida o URL allowlist | Loop; límite tamaño por plan |
| **Widget datos** | M7 / M8 (solo lectura) | «Próximas reservas», «Recordatorio pago» **sin** datos personales identificables en lobby |

### Programación

- **Lista por defecto** + listas con **horario de emisión** (días, franjas).
- **Prioridad:** mensaje **emergencia** (incendio, corte agua) interrumpe lista (rol admin + PIN consejo opcional).
- **Vista previa** web antes de publicar.

### Flujo de aprobación (configurable)

| Modo | Comportamiento |
| --- | --- |
| **Directo** | Admin publica → reproductores en ≤ 60 s (objetivo) |
| **Consejo** | Borrador → «Pendiente aprobación» → consejo aprueba/rechaza con comentario |

## Reproductor (player)

- Descarga **manifiesto** (JSON) firmado o con etag; cache local offline.
- **Heartbeat** cada N min vía MQTT `…/indoor/{player_id}/health` (estado, versión, slide actual, almacenamiento).
- **Alertas:** pantalla offline > umbral → notificación admin (M6 push/email) + widget **W-A5**.
- **Modo kiosk:** sin barra URL; rotación automática; apagado horario opcional vía perfil pantalla.

No exige un solo fabricante de hardware; compatible con TV comercial + stick Android.

## Integraciones

| Módulo | Uso |
| --- | --- |
| **M6** | Avisos sincronizados |
| **M12** | MQTT health, comando «refrescar manifiesto», apagado lógico |
| **M7 / M8** | Widgets agregados (sin PII) |
| **M2** | Roles y feature flag por plan |

## Capa comercial y épica

| Atributo | Valor (CEO 2026-12-08) |
| --- | --- |
| **Capa** | **B** (promesa post-Ola 1; demo con 1 pantalla simulada) |
| **Prioridad demo** | **P2** |
| **Épica código** | **E2** ext. (player + MQTT) + **E6** ext. (CMS UI) |
| **Épica UX doc** | **UX-D9** — wireframe «Publicar aviso en lobby» |
| **Moat** | **D11** — cartelería ligada al mismo tenant que PQRS/cartera |

## Gates

| Gate | Criterio |
| --- | --- |
| **G-MEDIA** | Copy legal: derechos de imagen en eventos; prohibición publicidad engañosa; si `commercial_slots` → anexo reglamento + aprobación legal |

## Crítico (rodada única M20)

| Riesgo | Mitigación |
| --- | --- |
| Contenido difamatorio en pantalla pública | Aprobación consejo + auditoría quién publicó |
| Fuga PII en widgets lobby | Solo agregados; nunca nombre/unidad en pantalla pública por defecto |
| Dependencia de Internet en conjuntos con red inestable | Cache offline obligatoria en player |
| Scope «Netflix en ascensor» | Excluido; solo contenido del conjunto |

## Veredicto Judge (rubrica programa, CEO 2026-12-08)

| Dimensión | Nota | Nota |
| --- | --- | --- |
| Alineación CO / administradora | 4.5 | B2B conjunto, es-CO |
| Risco legal | 4.0 | Gate G-MEDIA |
| Dependencia técnica | 4.0 | Reusa M6/M12 |
| Scope creep | 4.5 | Capa B, sin ads por defecto |
| **Resultado** | **ACEPTAR M20** en catálogo y posicionamiento D11 |

## Referencias

- [Catálogo M20](../programa/catalogo-modulos.md)
- [Posicionamiento D11](posicionamento-soma-competidores.md)
- [Integración hardware / MQTT](../engineering/integracion-hardware-acceso.md)
- [Glosario es-CO](glossario-es-co.md)

---

---
title: Módulo M20 — Medios indoor
status: draft
locale_producto: es-CO
module_id: M20
debate: docs/programa/debates/debate-cco.md
---

# M20 — Medios indoor (pantallas en conjunto)

Pantallas en lobby, ascensor o zona común con **playlist editorial** controlada por la administración del conjunto y políticas GestiaPH.

## Objetivo comercial

- Refuerzo de comunicaciones **M6** con alta visibilidad.
- Ingreso **Capa C** por slots **patrocinados directos** (comercio local, constructora) — **no** por programática abierta.

## Prohibición programática (obligatoria)

| Regla | Detalle |
| --- | --- |
| **Por defecto** | **No** se conecta a SSP/DSP, **no** RTB/OpenRTB, **no** píxeles de remarketing cross-site. |
| **Contenido** | Solo playlists **whitelist**: avisos conjunto, normativa interna, piezas cargadas por admin o campañas **gestionadas** GestiaPH con contrato explícito. |
| **Excepción** | Cualquier red programática requiere **acta CEO** + **G-MEDIA** + **G-ADS** + opinión legal — **fuera de v1**. |

Esta prohibición es **contractual** en anexo hardware y en UI admin («Modo editorial — sin subastas de anuncios»).

## Capas comerciales

| Capa | Oferta |
| --- | --- |
| **A** | Demo playlist en sandbox; sin hardware |
| **B** | Hardware partner + software playlist; **solo editorial** |
| **C** | Slots patrocinados **directos** (máx. 1 cada 10 piezas editoriales en v1) |

## Pricing narrative

- **Capa B:** implementación one-time + fee mensual por pantalla (alineado a [gtm-es-co.md](../programa/gtm-es-co.md) — validar CFO antes de publicar cifras).
- **Capa C:** paquetes locales (p. ej. «Comercio zona 500 m») — **CPM fijo contractual**, no auction.

## Gate

**G-MEDIA** — pantalla piloto, playlist 2 semanas sin incidentes, consejo informado por escrito.

## Copy seguro (es-CO)

«Pantallas para **avisos del conjunto**; patrocinio local **opcional** y siempre identificado. **No** vendemos espacio a redes de anuncios automáticas en la versión estándar.»

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodadas 1 y 5

---

---
title: Módulo M20 — Medios indoor
status: draft
locale_producto: es-CO
module_id: M20
debate: docs/programa/debates/debate-cco.md
---

# M20 — Medios indoor (pantallas en conjunto)

Pantallas en lobby, ascensor o zona común con **playlist editorial** controlada por la administración del conjunto y políticas GestiaPH.

## Objetivo comercial

- Refuerzo de comunicaciones **M6** con alta visibilidad.
- Ingreso **Capa C** por slots **patrocinados directos** (comercio local, constructora) — **no** por programática abierta.

## Prohibición programática (obligatoria)

| Regla | Detalle |
| --- | --- |
| **Por defecto** | **No** se conecta a SSP/DSP, **no** RTB/OpenRTB, **no** píxeles de remarketing cross-site. |
| **Contenido** | Solo playlists **whitelist**: avisos conjunto, normativa interna, piezas cargadas por admin o campañas **gestionadas** GestiaPH con contrato explícito. |
| **Excepción** | Cualquier red programática requiere **acta CEO** + **G-MEDIA** + **G-ADS** + opinión legal — **fuera de v1**. |

Esta prohibición es **contractual** en anexo hardware y en UI admin («Modo editorial — sin subastas de anuncios»).

## Capas comerciales

| Capa | Oferta |
| --- | --- |
| **A** | Demo playlist en sandbox; sin hardware |
| **B** | Hardware partner + software playlist; **solo editorial** |
| **C** | Slots patrocinados **directos** (máx. 1 cada 10 piezas editoriales en v1) |

## Pricing narrative

- **Capa B:** implementación one-time + fee mensual por pantalla (alineado a [gtm-es-co.md](../programa/gtm-es-co.md) — validar CFO antes de publicar cifras).
- **Capa C:** paquetes locales (p. ej. «Comercio zona 500 m») — **CPM fijo contractual**, no auction.

## Gate

**G-MEDIA** — pantalla piloto, playlist 2 semanas sin incidentes, consejo informado por escrito.

## Copy seguro (es-CO)

«Pantallas para **avisos del conjunto**; patrocinio local **opcional** y siempre identificado. **No** vendemos espacio a redes de anuncios automáticas en la versión estándar.»

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodadas 1 y 5