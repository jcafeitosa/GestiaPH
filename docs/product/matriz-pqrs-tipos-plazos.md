---
title: Matriz PQRS — tipos y plazos configurables
status: draft_pending_counsel
locale: es-CO
gate: G-LEGAL-PQRS
disclaimer: Borrador operativo GestiaPH. Plazos son **orientativos configurables por el consejo/administración** hasta dictamen del asesor legal CO (paquete [paquete-revision-legal-externa.md](../archive/2026-12/programa/paquete-revision-legal-externa.md)).
---

# Matriz PQRS (M5)

## Principios (producto)

1. El software **no** sustituye la obligación de la administración ni de GestiaPH ante terceros.
2. Cada tipo lleva `legal_basis_hint` (texto informativo) editable solo por rol **legal_tenant** / asesor.
3. SLA del SaaS (disponibilidad plataforma) **≠** plazo legal de respuesta al peticionario — copy separado en UI.

## Tipos sugeridos v1

| Código | Tipo (es-CO) | Quién radica | Plazo orientativo default (días hábiles) | Acción sistema | Nota legal / copy UI |
| --- | --- | --- | ---: | --- | --- |
| PQRS-PET | Petición | Copropietario / residente | 15 | Radicado, asignación, cierre con acta | «Plazo sugerido; la administración define el definitivo con su abogado.» |
| PQRS-QUE | Queja | Copropietario / residente | 15 | Igual | Idem |
| PQRS-REC | Reclamo | Copropietario / residente | 15 | Escalamiento a consejo opcional | Idem |
| PQRS-SUG | Sugerencia | Copropietario | 30 | Sin escalamiento legal automático | No genera obligación de respuesta escrita salvo política del conjunto |
| PQRS-DEN | Denuncia convivencia | Copropietario / residente | 10 | Enlace M25 expediente | Separar de sanción; sin «multa automática» |
| PQRS-ACC | Acceso / portería | Residente / visitante | 5 | Enlace M3/M4 | Sin prometer apertura de puerta por app |
| PQRS-PAG | Cartera / pago | Copropietario | 10 | Enlace M8/M9 | Recibo Wompi ≠ factura electrónica |
| PQRS-ASM | Asamblea / acta | Copropietario | 20 | Enlace M10 | Acta software = borrador hasta revisión jurídica del conjunto |
| PQRS-DAT | Datos personales (1581) | Titular | 10 | Flujo M34 + registro RNBD tenant | Canal dedicado; no mezclar con queja genérica |

## Parametrización por tenant

| Campo | Obligatorio | Descripción |
| --- | --- | --- |
| `pqrs_type_code` | Sí | Código tabla arriba |
| `response_days_business` | Sí | Entero ≥ 1 |
| `requires_board_notification` | No | Boolean |
| `public_transparency_m32` | No | Publicar resumen en portal M32 si consejo aprueba |

## Texto UI fijo (es-CO)

- Banner módulo: «GestiaPH registra y traza PQRS. Los plazos de respuesta los define la administración de la copropiedad conforme a la normativa y al reglamento interno.»
- Cierre ticket: «Respuesta emitida por [administración]. Radicado #[n]. Exporte disponible para su equipo jurídico.»

## Checklist cierre gate G-LEGAL-PQRS

| # | Ítem | Estado |
| --- | --- | --- |
| L1 | Matriz versionada en producto | ✅ Este documento |
| L2 | Dictamen asesor CO firma tipos/plazos | ⬜ Humano |
| L3 | Registro en [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) | Tras L2 |

## Operación por agente (ADR-019)

- El agente recibe, clasifica y enruta PQRS (M5/M25/M11) y controla plazos con dueño.
- Respuesta de fondo que exige decisión humana o texto jurídico: escala a humano con evidencia.
- Textos legales de cada tipo y plazo: sólo humano (G-LEGAL-PQRS) hasta dictamen.

## Referencias

- [debate-legal.md](../archive/2026-12/programa/debates/debate-legal.md) R1
- [mercado-inicial-colombia.md](mercado-inicial-colombia.md)
- [glossario-es-co.md](glossario-es-co.md)