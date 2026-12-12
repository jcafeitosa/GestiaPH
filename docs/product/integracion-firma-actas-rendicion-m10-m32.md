---
title: Firma electrónica — actas (M10), rendición (M32) y asamblea (Colombia)
status: draft
gap: GAP-13
locale_producto: es-CO
modules: M10, M32, M36, M16
gate: G-LEGAL-ASM, G-LEGAL-ESIGN
---

# GAP-13 — Firma CO en actas y rendición de cuentas

Puente normativo-producto entre **M10 asambleas**, **M32 accountability** y motor **M36**. Competencia (Mi Conjunto, SIPHO, Edifia) promete «actas» y «informes»; GestiaPH diferencia **trazabilidad de voto + paquete firmado** sin certificar validez legal del acto.

> Revisión obligatoria abogado CO antes de marketing. Ver [paquete-revision-legal-externa.md](../archive/2026-12/programa/paquete-revision-legal-externa.md).

## Mapa documento → firma

| Artefacto origen | Generado en | Flujo M36 | Firmantes típicos |
| --- | --- | --- | --- |
| Acta asamblea ordinaria | M10 | `BOARD_QUORUM` + acta | Presidente + secretario (+ revisor si aplica) |
| Acta consejo | M16 plantilla | `BOARD_ALL` o `BOARD_MAJORITY` | Miembros consejo |
| Informe gestión trimestral | M32 rendición | `DUAL` | Admin PH + presidente consejo |
| Paquete NIIF balance | M13 C4 | `TRIPLE` | Contador + RF + representante legal |
| Adjudicación licitación | M32 Parte B | `BOARD_MAJORITY` | Consejo + admin |
| Publicación portal residente | M32 | N/A — solo versión **post** M36 `completado` | — |

## Secuencia asamblea (M10 → M36)

1. Asamblea virtual/presencial — quórum y votos **M10** (disclaimers Ley 675 / decretos asamblea virtual — debate-legal).
2. Sistema genera **borrador acta** PDF (plantilla es-CO).
3. Consejo revisa en **DB-D** (48 h configurables).
4. Se dispara **M36** `en_firma` con firmantes legales del reglamento.
5. PDF sellado → **M16** carpeta `GOV/ACTAS/YYYY` + enlace acta asamblea M10.
6. Copropietarios ven versión **aprobada** (sin borrador con PII de votación individual salvo política).

## Secuencia rendición (M32)

1. Contador cierra período → paquete borrador (M13 + anexos).
2. Admin PH presenta a consejo — voto **M36** `BOARD_MAJORITY` «aprueba rendición».
3. Tras firmas contables (**TRIPLE** si balance incluido) → publicación portal **transparencia U64**.
4. Si rechazo → flujo vuelve a borrador con comentarios (audit M34).

```mermaid
sequenceDiagram
  participant C as Contador
  participant M32 as M32 Rendición
  participant B as Consejo DB-D
  participant M36 as M36 Firma
  participant P as Portal residente
  C->>M32: Cierra paquete período
  M32->>B: Convocatoria aprobación
  B->>M36: Voto aprueba + solicitud firmas
  M36->>M32: PDF completado
  M32->>P: Publica versión aprobada
```

## Validez firma (copy base UI — borrador)

«La firma electrónica se realiza en la plataforma GestiaPH. La validez jurídica del documento depende del nivel de firma utilizado, del reglamento de propiedad horizontal, del quórum de la asamblea y de la normativa aplicable. Consulte a su asesor legal.»

Módulo: **GestiaPH Sign** — [ADR-005](../architecture/adr/ADR-005-firma-electronica-esign.md).

## Anti-patrones (abogado del diablo)

| Riesgo | Mitigación |
| --- | --- |
| Firmar acta sin quórum registrado M10 | Bloqueo M36 si `quorum_met=false` |
| Publicar rendición sin firmas M36 | Portal solo estado `publicado_firmado` |
| Firma admin por consejo | RBAC — admin no en rol `board_member` firmante |
| Mezclar votación M17 con acta M10 | M17 explícitamente no assembly |

## Wireframes

- [wireframes-texto-m32-m34-governanca.md](../archive/2026-12/programa/wireframes-texto-m32-m34-governanca.md)
- [wireframes-texto-m36-aprobaciones-firma.md](../archive/2026-12/programa/wireframes-texto-m36-aprobaciones-firma.md)

## Gates

| Gate | Evidencia cierre |
| --- | --- |
| **G-LEGAL-ASM** | Dictamen plantillas acta + quórum |
| **G-LEGAL-ESIGN** | Dictamen niveles firma CO + retención 1581 en custodia GestiaPH |
| **G-ACCOUNTABILITY** | Matriz portal Legal+CPO (R32) |

## Referencias

- [modulo-workflows-aprobacion-firma-electronica.md](modulo-workflows-aprobacion-firma-electronica.md)
- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md)
- [debate-legal](../archive/2026-12/programa/debates/debate-legal.md)