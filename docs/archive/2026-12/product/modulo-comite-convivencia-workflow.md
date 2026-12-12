---
title: Extensión — Comité de convivencia (workflow)
status: accepted
locale_producto: es-CO
extends: M25
---

# Comité de convivencia — workflow (ext. M25)

Distincto del **consejo de administración** (DB-D). Muchos reglamentos crean comité de convivencia para conflictos entre residentes.

## Alcance

| Incluido | Fuera |
| --- | --- |
| Citación a residentes | Sustituir autoridad policía |
| Acta comité + recomendación a consejo | Multas automáticas sin acta asamblea |
| Enlace PQRS M5 si origen radicado | |
| Comparendo M25 si consejo ratifica | |

## Roles

| Rol | Permiso |
| --- | --- |
| `miembro_comite_convivencia` | Ver expedientes convivencia |
| `presidente_comite_convivencia` | Convocar sesión |
| `admin_ph` | Secretaría técnica |
| `consejero` | Lectura post-recomendación |

## Flujo

PQRS convivencia → admin triage → comité agenda → sesión → acta → consejo (si sanción económica).

## Wireframe

Sección **W-M25-C1** en [wireframes-texto-m21-m26-operacion.md](../../../archive/2026-12/programa/wireframes-texto-m21-m26-operacion.md) (CEO anexo 2026-12-08).

## Gate

**G-LEGAL-OPS** — copy sin prometer «tribunal interno».