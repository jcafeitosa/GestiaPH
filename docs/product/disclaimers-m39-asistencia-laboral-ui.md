---
title: Disclaimers UI — M39 asistencia y novedades laborales
status: draft
locale_producto: es-CO
gates: G-RH-TIME-ENGINE, G-RH-LABORAL
related: modulo-control-asistencia-ponto-colombia.md, ADR-007-colombian-labor-time-engine.md
---

# Copy es-CO — asistencia (borrador para abogado laboral CO)

**No usar en marketing público** hasta marcar checklist Legal. Sustituye lenguaje que implique liquidación de nómina o certificación MinTrabajo por parte de GestiaPH.

---

## 1. Mensajes globales (banner / pie de módulo)

| ID | Ubicación | Texto es-CO |
| --- | --- | --- |
| M39-D-01 | `/admin/asistencia` | «Los cálculos de recargos y horas extra son **referenciales** según parámetros configurados. La **liquidación definitiva** corresponde a su software de nómina, contador o asesor laboral.» |
| M39-D-02 | Cierre de periodo | «Al cerrar el periodo se genera el libro de asistencia y export de novedades. Revise con su proveedor de nómina antes de pagar.» |
| M39-D-03 | Export Buk/Siigo | «Este archivo es una **propuesta de novedades**. GestiaPH no presenta PILA ni emite desprendibles legales.» |

---

## 2. Conceptos ley (tooltips)

| Concepto UI | Tooltip corto |
| --- | --- |
| Recargo nocturno | «Recargo sobre jornada nocturna según parámetro del conjunto (referencia CST). Confirme con su asesor.» |
| Hora extra | «Requiere pre-aprobación según política del empleador.» |
| Ley 2101 | «Tope de horas ordinarias semanales según vigencia legal; alerta informativa, no dictamen.» |

---

## 3. Prohibido en UI y materiales (lista negativa)

- «Nómina electrónica integrada» / «liquidamos su nómina»
- «Cumplimiento garantizado MinTrabajo / UGPP»
- «Reemplazamos a Buk / GeoVictoria» (usar: «export compatible» o «operación en conjunto PH»)

---

## 4. Checklist gate G-RH-TIME-ENGINE

| # | Evidencia | Owner | Estado |
| --- | --- | --- | --- |
| T1 | Abogado CO aprueba pack `co-labor-2026-01` en ADR-007 | Legal ext. | ⬜ |
| T2 | M39-D-01…03 publicados en spec Figma/copy bank | CPO | ⬜ |
| T3 | Crítico re-review R41 | Crítico | ⬜ |

---

## Referencias

- [benchmark-asistencia-geovictoria-buk.md](benchmark-asistencia-geovictoria-buk.md)
- [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md)