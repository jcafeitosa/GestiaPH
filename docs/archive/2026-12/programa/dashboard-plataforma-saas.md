---
title: Dashboard plataforma SaaS — DB-0 superadmin
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M14, transversal
route: /platform
shell_id: DB-0
---

# Dashboard de la plataforma SaaS (DB-0)

GestiaPH opera como **multi-tenant B2B2C**. Los operadores internos de GestiaPH usan el shell **DB-0** para salud global del negocio, ciclo de vida de clientes L1, cumplimiento transversal (DIAN PT, Wompi orquestación), marketplace B2B y soporte auditado — **sin mezclar** datos operativos de un conjunto salvo **modo soporte** con trazabilidad.

**Mapa integrado de todos los dashboards:** [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) (L0–L3, DB-0–F).

## 1. Capa L0 vs clientes L1–L3

| Capa | Quién | Shell | Ruta / app | Ámbito datos |
| --- | --- | --- | --- | --- |
| **L0** | Operador GestiaPH | **DB-0** | Web `/platform` | `platform_id` — **sin** RLS de `coproperty_id` en vistas agregadas |
| **L1** | Cliente GestiaPH (administradora o coprop. directa) | **DB-A** | `/director` | `management_company_id` + portfolio |
| **L2** | Copropiedad administrada | **DB-B/C/D** | `/admin`, `/contador`, `/consejo` | Un `coproperty_id` (o subset contador) |
| **L3** | Comunidad y campo | **DB-E/F** | Apps nativas | `unit_id` o turno en `coproperty_id` |

```mermaid
flowchart TB
  L0[DB-0 Plataforma /platform]
  L1[DB-A Portfolio /director]
  L2[DB-B/C/D Conjunto web]
  L3[DB-E/F Apps Residente y Campo]
  L0 -->|provisiona tenants| L1
  L1 -->|gestiona| L2
  L2 -->|atiende| L3
  L0 -.->|soporte auditado impersonación| L2
```

## 2. Personas y roles (código inglés)

| Rol sistema | Persona interna | Permisos DB-0 |
| --- | --- | --- |
| `superadmin` | CTO / fundadores | Todo + feature flags + secrets metadata (no valores) |
| `platform_operator` | Ops, billing, CS lead | Tenants, facturación SaaS, health, marketplace admin |
| `platform_support` | Nivel 1–2 soporte | Lectura tenants + **soporte acotado** (ticket vinculado) |
| `platform_finance` | CFO interno | MRR, conciliación licencias, revenue share Ads |
| `platform_compliance` | Legal / fiscal interno | DIAN PT, auditorías, retención datos |

**Regla crítica:** ningún rol L0 hereda automáticamente roles L1/L2. El drill-down a `/admin` de un cliente exige **acción explícita** «Iniciar sesión de soporte» con `support_session_id`, motivo, TTL ≤ 4 h, y log inmutable.

## 3. Shell DB-0 — estructura UI (es-CO)

| Zona | Contenido |
| --- | --- |
| **Header** | «Plataforma GestiaPH» · entorno (`Producción` / `Staging`) · alertas globales |
| **Nav primaria** | Inicio · Clientes · Facturación SaaS · Pagos · Fiscal · IoT · Marketplace · Traspasos · Sistema · Auditoría |
| **Home** | KPIs W-P0–W-P8 (§5) |
| **No mostrar** | PQRS de una unidad, nómina de portería, saldo de cuenta de un residente (salvo soporte acotado con máscara PII) |

### Rutas hijas (MVP documental → implementación E1+)

| Ruta | Función |
| --- | --- |
| `/platform` | Home ejecutivo plataforma |
| `/platform/tenants` | Lista L1: administradoras y copropiedades directas |
| `/platform/tenants/:managementCompanyId` | Detalle cliente + sedes L2 + estado licencia |
| `/platform/coproperties` | Vista transversal L2 (búsqueda NIT, estado onboarding) |
| `/platform/billing` | Facturas SaaS, planes, mora licencia, upgrades |
| `/platform/payments` | Volumen Wompi agregado, webhooks fallidos (sin PAN) |
| `/platform/fiscal` | PT DIAN activos, cola FE, SLA por tenant (agregado) |
| `/platform/iot` | Brokers MQTT, edge agents, tenants sin heartbeat |
| `/platform/marketplace` | M27–M30: campañas globales, disputas, revenue share |
| `/platform/transfers` | Cola M31 traspasos administradora |
| `/platform/system` | Latencia API, jobs, colas, versiones desplegadas |
| `/platform/audit` | Log cross-tenant: soporte, cambios rol, exports |

## 4. Integración con shells cliente (M14)

| Mecanismo | DB-0 |
| --- | --- |
| **Biblioteca widgets** | Misma tarjeta con `scope: platform` ([dashboards-personas](dashboards-personas.md)) |
| **Drill-down** | Tenant card → `/platform/tenants/:id` → opcional «Abrir portfolio» (DB-A) en ventana con banner «Vista cliente» |
| **Módulos** | M14 compone layout; menú lateral enlaza a **contextos de plataforma** (no DPT-01–15 de conjunto) |
| **API** | Endpoints `platform/*` sin `SET LOCAL app.coproperty_id`; policies separadas `platform_role` |

```mermaid
flowchart LR
  subgraph shells [Shells M14]
    DB0[DB-0 platform]
    DBA[DB-A director]
    DBB[DB-B admin]
  end
  Lib[Widget library scope]
  API[apps/api]
  DB0 --> Lib
  DBA --> Lib
  DBB --> Lib
  Lib --> API
```

## 5. Widgets home DB-0 (roadmap)

| ID | Widget (es-CO) | Métrica / CTA | Fuente |
| --- | --- | --- | --- |
| **W-P0** | MRR y variación 30 días | ARR implícito · drill-down facturación | Billing SaaS |
| **W-P1** | Clientes L1 activos | Administradoras + P-AUTO · churn 90d | tenant |
| **W-P2** | Copropiedades L2 | Total activas · nuevas / mes | tenant |
| **W-P3** | Usuarios L3 MAU | Apps Residente + invitados activos | analytics |
| **W-P4** | Recaudo Wompi (agregado) | Volumen COP 7d · tasa fallo webhooks | payments |
| **W-P5** | Salud DIAN PT | % FE aceptadas 24h · PT en degradación | accounting |
| **W-P6** | IoT / MQTT | Edge online % · tenants sin sync 24h | iot |
| **W-P7** | Marketplace | Impresiones Ads 7d · revenue share pendiente | marketplace |
| **W-P8** | Traspasos M31 | En curso · bloqueados por consentimiento | transfer |

**Demo Capa A:** W-P4–P6 pueden mostrar datos simulados con badge «Entorno demo».

## 6. Módulos × DB-0 (solo lo que aplica a L0)

Leyenda: **●** operación plataforma · **◐** monitoreo / lectura · **—** no aplica en L0

| Módulo | DB-0 | Notas |
| --- | --- | --- |
| M1 Directorio | ◐ | Solo metadatos tenant (no unidades L3) |
| M8–M9 Cartera / pagos conjunto | ◐ | Agregados Wompi; no estados de cuenta unidad |
| M13 Contabilidad conjunto | ◐ | PT y SLA; no libro de un conjunto |
| M14 Dashboards | **●** | Home DB-0 |
| M19 IA / canales | ◐ | Límites BSP y costos plataforma |
| M27–M30 Marketplace | **●** | Gobierno campañas, catálogo global, disputas |
| M31 Traspaso | **●** | Cola y escalación soporte |
| M3–M7, M10–M12, M15–M26 | ◐ o — | Solo alertas cross-tenant (SLA, hardware caído) |

Detalle operativo conjunto permanece en **DB-B**; portfolio en **DB-A**.

## 7. Facturación SaaS (transversal L0)

No sustituye **M8** (cuotas PH). Ámbito separado:

| Entidad (inglés) | Descripción |
| --- | --- |
| `saas_plan` | Paquetes (Enterprise administradora, Conjunto completo, Solo residentes) |
| `saas_subscription` | Vinculado a `management_company_id` o copropiedad directa L1 |
| `saas_invoice` | Factura GestiaPH → cliente L1 (distinta de FE cartera conjunto) |

Widgets W-P0 y ruta `/platform/billing` son la cara visible; implementación futura en bounded context **`platform`** ([blueprint](../../../architecture/blueprint-desenvolvimento.md)).

## 8. Seguridad y cumplimiento

| Control | Detalle |
| --- | --- |
| **Aislamiento** | DB-0 en despliegue puede compartir SPA con prefijo ruta; middleware exige rol L0 |
| **PII** | Listados L3 enmascarados; export requiere `platform_compliance` + ticket |
| **Impersonación** | Banner permanente es-CO: «Sesión de soporte — auditada» |
| **Gates** | **G-PLATFORM-ADMIN** (roles, auditoría, separación API) antes de GA interno |

## 9. Wireframes texto — Home DB-0

```
┌─────────────────────────────────────────────────────────────┐
│ Plataforma GestiaPH          [Producción]  🔔  Ops User ▼   │
├──────────┬──────────────────────────────────────────────────┤
│ Inicio   │  MRR $XXX (+Y%)     L1 activos XX    L2 XXX       │
│ Clientes │  MAU L3 XXXX        Wompi 7d $…       PT DIAN ✓    │
│ Facturac.│ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │
│ …        │ │ W-P0    │ │ W-P1    │ │ W-P4    │ │ W-P5    │   │
│          │ └─────────┘ └─────────┘ └─────────┘ └─────────┘   │
│          │ Traspasos M31 (3) · MQTT 2 sedes sin heartbeat    │
│          │ [Ver cola traspasos]  [Tenants en mora licencia]  │
└──────────┴──────────────────────────────────────────────────┘
```

## 10. Paquetes comerciales y visibilidad DB-0

DB-0 **no** se vende a clientes. Solo personal GestiaPH y partners auditados bajo NDA (futuro: portal revendedor limitado **sin** DB-0 completo).

## Referencias

- [Modelo clientes y dashboards DB-0–F](modelo-clientes-dashboards-integrados.md)
- [Dashboards y personas](dashboards-personas.md)
- [Catálogo M14](catalogo-modulos.md)
- [CEO — decisión dashboards integrados](ceo-orquestracao.md)