---
title: Apps móviles nativas — iOS (Swift) y Android
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
platforms: ios-swift, android-kotlin
---

# Apps nativas en App Store y Google Play

GestiaPH entrega **clientes móviles nativos** en **iOS (Swift)** y **Android (Kotlin)** además del **portal web** para administración. Sustituye la meta de producto «solo PWA en tienda» para residentes y campo; PWAs pueden existir como **fallback** en piloto, no como promesa comercial final.

## Superficies de producto (decisión CEO)

| Superficie | iOS | Android | Web |
| --- | --- | --- | --- |
| **Residente / copropietario** | App nativa **Swift** | App nativa **Kotlin** | Opcional lectura ligera |
| **Campo (portería + staff)** | App nativa **Swift** | App nativa **Kotlin** | — |
| **Admin PH, director, contador** | Web responsive (Safari/Chrome) | Idem | **Canónico**; opcional **M40 Escritorio** Win/Mac |

**No** se publican seis apps por rol (SIPHO-like); son **dos apps por plataforma** (Residente + Campo) con **RBAC y shells** internos.

## Apps en tienda (nombres es-CO sugeridos)

| App | Bundle / package (eng.) | Usuarios |
| --- | --- | --- |
| `GestiaPH Residente` | `co.gestiaph.resident` | Residente, copropietario |
| `GestiaPH Campo` | `co.gestiaph.field` | Portería, staff mantenimiento |

Código y repos: ver [ingeniería mobile](../../../engineering/apps-mobile-ios-android.md).

## Capacidades por app

### Residente

- Auth (Better Auth / tokens vía API).
- Visitantes, PQRS, reservas, comunicados.
- Estado de cuenta y **pagos**: **Apple Pay** (iOS), **Google Pay** (Android), PSE vía WebView o SDK Wompi según pasarela.
- Push (APNs / FCM).
- Idioma UI: **es-CO** ([glosario](../../../product/glossario-es-co.md)).

### Campo

- Shell **portería** vs **staff** (PIN al cambiar rol, UX-D6).
- Visitantes, paquetería, bitácora, PQRS operativo.
- **Accesibilidad:** tamaño de fuente ajustable en pantallas de portería (paridad operativa [SIPHO](../../../product/auditoria-sipho-sitio-completo-vs-gestiaph.md) — turnos con vigilantes mayores).
- Botón pánico / incidentes (**M21**).
- Órdenes mantenimiento (**M11**).
- Modo offline acotado (cola visitantes — sync al reconectar).

## Contrato con API

- **Única fuente de negocio:** `apps/api` (inglês).
- Apps: presentación + cache; **sin** reglas fiscales ni multi-tenant en cliente.
- OpenAPI / schema compartido; versionado API semver.

## Fases (sin código hasta gate item 4)

| Fase | Entregable |
| --- | --- |
| **E1** | API estable para visitantes + PQRS; shells nativos mínimos o PWA solo en dev interno |
| **E3** | Residente nativo GA con wallets + Wompi |
| **E5** | Campo nativo GA + staff |

**Capa comercial:** **Capa B** promete apps en tienda Residente; **Capa B+** Campo nativo; web admin siempre.

## Moat y competencia

- **D13** — Tienda nativa CO + wallets + mismo tenant que fiscal/PH (vs competidores solo PWA o 5 apps fragmentadas).
- **U56** — Apps iOS/Android Residente y Campo en stores.

## Crítico

| Riesgo | Mitigación |
| --- | --- |
| Cuatro codebases UI | 2 apps × 2 OS; diseño sistema compartido en Figma; API única |
| Review App Store / Play | Sin pagos in-app fuera de guidelines; wallets + cuota PH como bien documentado |
| Paridad features | Feature flags M2/U44 por plan |

## Gates

- **G-MOBILE-STORE** — Políticas de privacidad, cuenta demo review, screenshots es-CO.
- **G-PAY** — Wallets en builds nativos.

## Referencias

- [Pagos residente](modulo-pagos-residente.md)
- [Dashboards y personas](../../../archive/2026-12/programa/dashboards-personas.md)
- [Debate CPO — rodada 2 reapertura](../../../archive/2026-12/programa/debates/debate-cpo.md)