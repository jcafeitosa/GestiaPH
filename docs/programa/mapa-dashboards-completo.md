---
title: Mapa completo de dashboards GestiaPH
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
modules: M14
---

# Mapa completo de dashboards (DB-0 → DB-F)

Referencia rápida de **todos** los shells. Detalle por capa: [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md). Plataforma SaaS L0: [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md). Widgets MVP: [dashboards-personas.md](dashboards-personas.md).

```mermaid
flowchart TB
  subgraph L0 [L0 GestiaPH interno]
    DB0[DB-0 /platform]
  end
  subgraph L1 [L1 Cliente plataforma]
    DBA[DB-A /director]
  end
  subgraph L2 [L2 Copropiedad]
    DBB[DB-B /admin]
    DBC[DB-C /contador]
    DBD[DB-D /consejo]
  end
  subgraph L3 [L3 Comunidad y campo]
    DBE[DB-E App Residente]
    DBF[DB-F App Campo]
  end
  DB0 --> DBA
  DBA --> DBB
  DBB --> DBE
  DBB --> DBF
  DBB --> DBC
  DBB --> DBD
```

## Tabla maestra

| ID | Nombre (es-CO) | Ruta / superficie | Capa | Persona / rol | Ámbito datos | Fase |
| --- | --- | --- | --- | --- | --- | --- |
| **DB-0** | Plataforma SaaS | Web `/platform` | **L0** | `superadmin`, `platform_operator`, … | Plataforma global | E1+ doc; post-Gate 4 |
| **DB-A** | Portfolio empresa | Web `/director` | L1 | `director`, P-ADM | N `coproperty_id` | P0 demo |
| **DB-B** | Operación conjunto | Web `/admin` | L2 | `admin_ph`, coordinación | `coproperty_id` activo | P0 demo |
| *(DB-B)* | Centro jurídico y cobranza | `/admin/centro-juridico` | L2 | Admin PH, consejo lectura | M22+M8; proveedor L1 o L2 | P2 doc |
| *(DB-A)* | Centro jurídico portfolio | `/director/centro-juridico` | L1 | Director, `legal_ops_l1` | Servicios facturados a L2 | P2 doc |
| **DB-C** | Contabilidad | Web `/contador` | L2 | `accountant`, P-CON | Subset copropiedades | P2 |
| **DB-D** | Consejo | Web `/consejo` | L2 | Consejo, presidente, tesorero, secretario, RF | Lectura + aprobaciones M32/M36 | **P1** |
| **DB-E** | Comunidad | App **GestiaPH Residente** (iOS/Android) | L3 | `residente`, `copropietario` | `unit_id` | Capa B nativo |
| **DB-F** | Campo | App **GestiaPH Campo** (iOS/Android) | L2/L3 | `porteria`, `staff` | Turno en conjunto | Capa B nativo |

## Un solo API, siete shells

| Principio | Implementación |
| --- | --- |
| **M14** | Motor de layout, widgets y permisos por shell |
| **RLS** | L2/L3: `app.coproperty_id`; L1: políticas portfolio; L0: `platform/*` sin mezcla |
| **UI** | Español Colombia en todas las superficies cliente; DB-0 igual es-CO |
| **Integración** | Drill-down DB-A → DB-B; DB-0 → tenant → vista cliente con banner soporte |

## Trazabilidad UX demo

| Épica | Shells |
| --- | --- |
| UX-D5 | W-A1–A6 (DB-B), W-D1–D3 (DB-A) |
| Roadmap | W-D4–D6 (DB-A), W-B7–B9 (DB-B), W-E1–E2 (DB-E), W-P0–P8 (DB-0) |