---
title: Licitación avanzada — subasta inversa y e-procurement (extensión M32)
status: draft
gap: GAP-17
locale_producto: es-CO
module_id: M32-ext
---

# GAP-17 — Compras competitivas avanzadas

Extensión **M32 Parte B** para conjuntos grandes y administradoras exigentes. Paridad parcial ERP sector público adaptado a PH privada (no SECOP).

## Alcance v2+

| Función | Descripción |
| --- | --- |
| Sobre cerrado digital | Ofertas cifradas hasta fecha |
| Matriz comparativa auto | Precio, plazo, experiencia |
| Subasta inversa | Proveedores bajan precio en ventana |
| Invitación M24 | Proveedores homologados |
| Adjudicación → M36 | BOARD_MAJORITY |

## Fuera de alcance

- Licitación pública estatal SECOP.
- Garantías bancarias electrónicas v1.

## Flujo subasta inversa (resumen)

1. Admin publica necesidad (cantidad, spec técnica M21/M23).
2. Proveedores invitados aceptan términos.
3. Ventana 2 h — pujas visibles solo ranking (opcional).
4. Cierre → informe comparativo → consejo aprueba.

## Gate

**G-ACCOUNTABILITY** — umbrales en reglamento conjunto.

## Fases

| Fase | Entregable |
| --- | --- |
| M32 P1 | Cotización simple (ya doc) |
| P2 | Sobre cerrado |
| P3 | Subasta inversa piloto 1 conjunto |

## Referencias

- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md)