---
title: Módulo — Portal proveedor (cotizaciones y licitación)
status: accepted
locale_producto: es-CO
module_id: M43
parent: M32 Parte B, M24
gate: G-VENDOR-PORTAL
---

# M43 — Portal proveedor (extranet)

Complementa **M32 Parte B** (sobre cerrado) y **M24** (maestro proveedores). Objetivo: el proveedor **no** reciba cotizaciones solo por WhatsApp/email sin trazabilidad.

## Alcance

| Incluido | Fuera v1 |
| --- | --- |
| Invitación por token + NIT proveedor | Subasta inversa pública (GAP-17 avanzado) |
| Carga propuesta PDF + ítems línea | Pago al proveedor desde portal |
| Sobre cerrado hasta fecha corte | Certificación calidad ISO |
| Aceptación términos M34 conflicto interés | |
| Notificación ganador / perdedor | |

## Actores

| Actor | Superficie |
| --- | --- |
| Admin PH / compras | DB-B M32 wizard licitación |
| Consejo | DB-D aprobación umbral M36 |
| Proveedor | `/proveedor/invitacion/:token` (sin login tenant; token scoped) |

## Flujo

1. Admin crea proceso M32-B → selecciona proveedores M24 → envía invitación.
2. Proveedor abre token, valida NIT, acepta T&C, sube propuesta antes de `closes_at`.
3. Sistema bloquea lectura de ofertas hasta corte (solo comité evaluador designado).
4. Comité registra puntaje → recomendación → consejo si umbral.
5. Adjudicación → orden M24 + eventual CxP M13.

## Seguridad

- Token un uso / rotación; expiración 30d configurable.
- Archivos en storage tenant-scoped; antivirus scan (roadmap).
- Auditoría M34: `vendor_bid.submitted`, `vendor_bid.opened` (solo roles evaluador).

## API (roadmap)

| Ruta | Fase |
| --- | --- |
| `POST /v1/vendor-invitations` | E4 |
| `GET /v1/public/vendor-bid/:token` | E4 |
| `POST /v1/public/vendor-bid/:token/submit` | E4 |

## Wireframes

Texto: [wireframes-texto-m43-portal-proveedor.md](../../../archive/2026-12/programa/wireframes-texto-m43-portal-proveedor.md).

## Referencias

- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md)
- [modulo-proveedores-contratos.md](modulo-proveedores-contratos.md)