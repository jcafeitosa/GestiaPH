---
title: Copropiedad mixta y centro comercial (perfil P-OTR)
status: draft
gap: GAP-16
locale_producto: es-CO
profile: P-OTR
modules: M1, M7, M8, M14
---

# GAP-16 — PH mixto / centro comercial

Perfil **P-OTR** en [modelo-departamentos-perfil-cliente.md](../../../product/modelo-departamentos-perfil-cliente.md): conjuntos con **locales comerciales + residencial**, coeficientes heterogéneos, reglas de reserva y cartera distintas.

Mercado CO: torres mixtas Bogotá/Medellín; competidores residenciales raramente modelan **coeficiente comercial vs vivienda** explícitamente — extensión M1/M7/M8.

## Reglas de negocio (configurables)

| Dimensión | Residencial | Comercial (local) |
| --- | --- | --- |
| Tipo unidad `unit_kind` | `residential` | `commercial` |
| Coeficiente | PH estándar | Coeficiente local |
| Reservas zonas comunes | Prioridad horario familia | Bloques fuera horario comercial si política |
| Cartera cuota | Cuota vivienda | Cuota administración + CAM (referencia) |
| Portería | Visitantes personas | Proveedores local + horario carga |

## Onboarding M1 extendido

- Wizard pregunta: ¿Conjunto **solo residencial** o **mixto**?
- Si mixto: import plantilla unidades con columna `unit_kind`.
- Reglamento: adjunto REG con anexo comercios.

## Módulos afectados

| Módulo | Extensión |
| --- | --- |
| **M8** | Facturación separada por `unit_kind`; estados cuenta distintos |
| **M7** | Slots reserva pueden excluir locales comerciales de ciertas zonas |
| **M14** | Widgets DB-B segmentados residential vs commercial |
| **M3** | Visitante tipo `delivery_commercial` |
| **M32** | Rendición puede anexar ingresos arriendo locales comunes |

## UI copy (es-CO)

- No usar «apartamento» genérico — **unidad** / **local**.
- Filtros informes: «Solo residencial» | «Solo comercial» | «Todo el conjunto».

## Límites

- GestiaPH **no** sustituye contrato arrendamiento local comercial (M22 + LEG).
- Licencias uso suelo: fuera de alcance — nota admin.

## Gate

**G-SCOPE** — nicho; GA residencial no bloqueado si mixto en P3.

## Fases

| Fase | Entregable |
| --- | --- |
| Doc | Este spec + flags M1 |
| P2 | `unit_kind` en modelo + informes M8 |
| P3 | Reglas reserva avanzadas M7 |

## Referencias

- [mercado-inicial-colombia.md](../../../product/mercado-inicial-colombia.md)
- [modulo-reservas-zonas-comunes.md](modulo-reservas-zonas-comunes.md)