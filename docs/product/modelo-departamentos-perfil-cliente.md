---
title: Modelo departamental — por perfil de cliente
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
---

# Departamentos completos según perfil de cliente

GestiaPH organiza el producto en **departamentos funcionales** (es-CO), cada uno con **alcance completo** para el perfil que corresponda: **empresa administradora**, **copropiedad** (conjunto), **contador**, **residentes** y **otros** actores PH Colombia.

**Principio:** un solo tenant y una API; los **paquetes departamentales** se activan por `management_company` / `coproperty` vía **M2** (feature flags U44).

**Dashboards por relación cliente:** operador plataforma (L0 **DB-0**) · administradora (L1) · conjunto (L2) · residente (L3) — [modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md), [mapa-dashboards-completo.md](../programa/mapa-dashboards-completo.md). **M14** compone los shells **DB-0–F**; cada DPT expone menús dentro del shell que corresponda al perfil (**P-PLT** solo L0; DPT de conjunto no en DB-0 salvo monitoreo).

## Perfiles de cliente (P-*)

| ID | Perfil | Descripción | Tenant principal |
| --- | --- | --- | --- |
| **P-PLT** | **Operador plataforma GestiaPH** | Console SaaS DB-0; billing L1, soporte auditado, telemetría global | `platform_id` (sin `coproperty_id` por defecto) |
| **P-ADM** | **Empresa administradora** | Gestiona N copropiedades; equipos RH, jurídico, financiero centralizados | `management_company_id` |
| **P-COP** | **Copropiedad / conjunto** | Una o pocas sedes; admin PH + consejo; puede tener empleados directos | `coproperty_id` |
| **P-AUTO** | **Autogestionado** | Sin empresa administradora externa; UI simplificada, mismos módulos base | `coproperty_id` |
| **P-CON** | **Contador / revisor** | Solo financiero-contable y soporte asamblea | scoped `coproperty_id[]` |
| **P-RES** | **Residente / copropietario** | Apps nativas; sin departamentos internos | unidad |
| **P-CAM** | **Campo** (portería / staff) | Apps Campo; operación y RH operativo | turno |
| **P-CTR** | **Constructora / entrega** | Onboarding masivo unidades (fase proyecto) | temporal |
| **P-OTR** | **Otros** (centro comercial PH, mixto uso) | Misma base PH; ver [GAP-16 PH mixto](modulo-copropiedad-mixta-centro-comercial.md) | `coproperty_id` |

## Catálogo de departamentos (DPT-*)

| DPT | Departamento (UI es-CO) | Spec / hub | Módulos M* |
| --- | --- | --- | --- |
| **DPT-01** | **Dirección y gerencia** | [dirección](departamento-direccion-gerencia.md) | M14 |
| **DPT-02** | **Administrativo** | [administrativo](departamento-administrativo-operaciones.md) | M1, M4, M5, M16, M18, M6 |
| **DPT-03** | **Financiero y tesorería** | [financiero](departamento-financiero-contabilidad.md) | M8, M9, M13 |
| **DPT-04** | **Contabilidad y fiscal (DIAN / NIIF)** | [contabilidad](modulo-contabilidad-dian-niif.md) | M13 |
| **DPT-05** | **Recursos humanos / talento humano** | [RH](departamento-rh-recursos-humanos.md) | M11 (+ M21 minuta) |
| **DPT-06** | **Jurídico y cumplimiento** | [jurídico](departamento-juridico-compliance.md) | M22, M25, M10 |
| **DPT-07** | **Operaciones y portería** | [portería](departamento-operaciones-porteria.md) | M3, M4, M12 |
| **DPT-08** | **Seguridad** | [seguridad DPT](departamento-seguridad-fisica.md) | M21 |
| **DPT-09** | **Mantenimiento e infraestructura** | [patrimonio](modulo-patrimonio-activos.md) | M11, M23 |
| **DPT-10** | **Compras y proveedores** | [proveedores](modulo-proveedores-contratos.md) | M24 |
| **DPT-11** | **Comunicaciones y medios** | [comunicaciones](departamento-comunicaciones-medios.md) | M6, M20, M19 |
| **DPT-12** | **Gobierno y asambleas** | [gobierno](departamento-gobierno-asambleas.md) | M10, M17 |
| **DPT-13** | **Seguros y riesgos** | [seguros](modulo-seguros-riesgos.md) | M26 |
| **DPT-14** | **Convivencia** | [convivencia](modulo-convivencia-sanciones.md) | M25 |
| **DPT-15** | **Tecnología e IoT** | [tecnología](departamento-tecnologia-iot.md) | M12 |
| **DPT-16** | **Marketplace, vitrine y publicidad** | [ecossistema-marketplace](modulo-ecossistema-marketplace.md) | M27–M30 |
| **DPT-17** | **Traspaso entre administradoras** | [cambio-administradora](modulo-cambio-administradora.md) | **M31** |
| **DPT-18** | **Atención al cliente (SAC)** | [SAC DPT](departamento-sac-atencion-cliente.md) | **M33** |
| **DPT-19** | **Transparencia, rendición y compras formales** | [transparencia](departamento-transparencia-compras.md) | **M32** |
| **DPT-20** | **Control interno y auditoría** | [control interno](departamento-control-interno.md) | **M34**, M37 |

## Matriz departamento × perfil (completo = ●)

Leyenda: **●** incluido en paquete estándar · **◐** parcial / rol limitado · **—** no aplica

| DPT | P-ADM | P-COP | P-AUTO | P-CON | P-RES | P-CAM | P-CTR | P-OTR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DPT-01 Dirección | ● portfolio | ◐ consejo | ◐ | ◐ informes | — | — | — | ● |
| DPT-02 Administrativo | ● | ● | ● | — | ◐ PQRS | ◐ | ◐ alta | ● |
| DPT-03 Financiero | ● | ● | ● | ◐ cartera | ◐ pago | — | — | ● |
| DPT-04 Contabilidad | ● multi | ● | ● | **●** | — | — | — | ● |
| DPT-05 RH | ● empresa + sede | ● | ● | — | — | ◐ mi expediente | — | ● |
| DPT-06 Jurídico | ● central + sede | ● | ● | — | — | — | — | ● |
| DPT-07 Operaciones | ● | ● | ● | — | ◐ visitas | **●** | — | ● |
| DPT-08 Seguridad | ● | ● | ● | — | ◐ alerta | **●** | — | ● |
| DPT-09 Mantenimiento | ● | ● | ● | — | — | **●** | — | ● |
| DPT-10 Proveedores | ● | ● | ● | ◐ facturas | — | — | — | ● |
| DPT-11 Comunicaciones | ● | ● | ● | — | **●** | ◐ | ◐ | ● |
| DPT-12 Gobierno | ● | ● | ● | ◐ actas | ◐ voto | — | — | ● |
| DPT-13 Seguros | ● | ● | ● | — | — | — | — | ● |
| DPT-14 Convivencia | ● | ● | ● | — | ● manual | ◐ reporte | — | ● |
| DPT-15 Tecnología | ● | ● | ● | — | — | ◐ | — | ● |
| DPT-16 Marketplace | ◐ | ● | ● | — | **●** M30 | — | — | ● |
| DPT-17 Traspaso administradora | ● cola | **●** iniciar | **●** iniciar | ◐ acta | — | — | — | ● |
| DPT-18 SAC | ◐ L0 escala | **●** L1 | **●** L2 | — | **●** tickets | ◐ campo | — | ● |
| DPT-19 Rendición / licitación | ◐ KPI | ● | ● | **●** certifica | ◐ portal | — | — | ● |
| DPT-20 Compliance | ◐ plataforma | ● | ● | ● | — | — | — | ● |

## Paquetes comerciales (CEO)

| Paquete | Perfiles | Departamentos |
| --- | --- | --- |
| **Enterprise administradora** | P-ADM + todos P-COP bajo tenant | **DPT-01–DPT-20** |
| **Conjunto completo** | P-COP / P-AUTO | **DPT-02–DPT-14** (sin consolidado multi-sede) |
| **Solo operación** | P-COP reducido | DPT-07, DPT-02, DPT-11, M5 |
| **Solo contador** | P-CON | DPT-03, DPT-04, DPT-12 lectura |
| **Residente + campo** | P-RES + P-CAM | apps nativas; sin web departamental |

Moat **D14** — departamentos integrados por perfil sin segundo ERP (RH, jurídico, financiero, administrativo en un tenant).

## Límites (todos los perfiles)

- **Nómina electrónica / PILA** — export + integración; no liquidador legal sustituto ([RH](departamento-rh-recursos-humanos.md)).
- **Despacho jurídico** — gestión y trazabilidad; no opinión legal automatizada (M22).
- **Centros comerciales P-OTR** — misma Ley 675 PH; reglas de locales y coeficientes en onboarding M1.

## Referencias

- [Catálogo M1–M34](../programa/catalogo-modulos.md)
- [Índice áreas conjunto](indice-modulos-gestion-conjunto.md)
- [Empresa administradora](modulo-empresa-administradora.md)

---

---
title: Modelo departamentos — perfil cliente (DPT)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
---

# Departamentos funcionales por perfil cliente

Mapa **departamento (DPT)** ↔ módulos ↔ roles RBAC. Complementa [modulo-empresa-administradora.md](modulo-empresa-administradora.md).

## Tabla resumen (COO + referencias cruzadas)

| ID | Nombre (es-CO) | Perfil cliente | Módulos principales | Rol sistema típico |
| --- | --- | --- | --- | --- |
| **DPT-01** | Dirección empresa | DB-B | M14, M8 (lectura) | `director` |
| **DPT-02** | Operaciones sede | DB-A | M3, M4, M6, M7 | `admin_ph`, `porteria` |
| **DPT-03** | Cartera y recaudo | Ambos | M8, M9 | `admin_ph`, `accountant` |
| **DPT-04** | Contabilidad y fiscal | Ambos | M13 | `accountant` |
| **DPT-05** | PQRS y convivencia | Ambos | M5 | `admin_ph` |
| **DPT-06** | Gobierno asambleas | Ambos | M10 | `admin_ph` |
| **DPT-07** | Coordinación multi-sede | DB-B | M14, M17, plantillas | `ops_coordinator` |
| **DPT-08** | Personal colaboradores | Ambos | M11 (tareas), personal | `supervisor`, `staff` |
| **DPT-09** | Patrimonio y mantenimiento | Ambos | M11, M15 | `maintenance_lead`, `staff` |
| **DPT-10** | Proveedores y compras | Ambos | M16 | `admin_ph`, `purchasing` |

## DPT-02 — Operaciones sede (detalle COO)

**Misión:** flujo día a día portería ↔ residentes ↔ zonas comunes.

| Capability | Módulo | Entregable documental |
| --- | --- | --- |
| Visitantes y acceso | M3 | [modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md) |
| Correspondencia y paquetes | M4 | [modulo-paqueteria.md](modulo-paqueteria.md) |
| Avisos operativos | M6 | [modulo-comunicaciones.md](modulo-comunicaciones.md) |
| Reservas | M7 | [modulo-reservas.md](modulo-reservas.md) |

**No incluye:** investigación de incidentes de seguridad (CSO vía **OPS-WF01**; **M21** en catálogo main = Wompi, no operación portería).

## DPT-07 — Coordinación multi-sede

**Misión:** misma calidad operativa en N conjuntos sin duplicar WhatsApp.

- Plantillas: checklists portería, reglas reserva, comunicados tipo.
- SLA comparativo entre sedes ([modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md)).
- Módulo **M17** — metadatos de operación empresa (plantillas, SLA portfolio).

## DPT-09 — Patrimonio y mantenimiento

- **M15** activos fijos del conjunto (ascensor, bomba, CCTV operativo como activo, no policy).
- **M11** órdenes de trabajo: preventivo, correctivo, emergencia; origen PQRS, MQTT, inspección.

Enlace obligatorio: OT → activo (`asset_id`) cuando aplique.

## DPT-10 — Proveedores y compras

- **M16** contratos, órdenes de compra, recepción, evaluación proveedor.
- Aprobaciones según monto y rol; no confundir con pago cartera residente (M8).

## Jerarquía organizacional (mermaid)

```mermaid
flowchart TB
  MC[Empresa administradora]
  MC --> DPT01[DPT-01 Dirección]
  MC --> DPT07[DPT-07 Coordinación ops]
  DPT07 --> CP1[Copropiedad A]
  DPT07 --> CP2[Copropiedad B]
  CP1 --> DPT02A[DPT-02 Ops sede]
  CP1 --> DPT09A[DPT-09 Mantenimiento]
  CP2 --> DPT02B[DPT-02 Ops sede]
```

Conjunto **solo DB-A** omite DPT-07; roles `ops_coordinator` no aplica.

---

---
title: Modelo departamentos — perfil cliente (DPT)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
---

# Departamentos funcionales por perfil cliente

Mapa **departamento (DPT)** ↔ módulos ↔ roles RBAC. Complementa [modulo-empresa-administradora.md](modulo-empresa-administradora.md).

## Tabla resumen (COO + referencias cruzadas)

| ID | Nombre (es-CO) | Perfil cliente | Módulos principales | Rol sistema típico |
| --- | --- | --- | --- | --- |
| **DPT-01** | Dirección empresa | DB-B | M14, M8 (lectura) | `director` |
| **DPT-02** | Operaciones sede | DB-A | M3, M4, M6, M7 | `admin_ph`, `porteria` |
| **DPT-03** | Cartera y recaudo | Ambos | M8, M9 | `admin_ph`, `accountant` |
| **DPT-04** | Contabilidad y fiscal | Ambos | M13 | `accountant` |
| **DPT-05** | PQRS y convivencia | Ambos | M5 | `admin_ph` |
| **DPT-06** | Gobierno asambleas | Ambos | M10 | `admin_ph` |
| **DPT-07** | Coordinación multi-sede | DB-B | M14, M17, plantillas | `ops_coordinator` |
| **DPT-08** | Personal colaboradores | Ambos | M11 (tareas), personal | `supervisor`, `staff` |
| **DPT-09** | Patrimonio y mantenimiento | Ambos | M11, M15 | `maintenance_lead`, `staff` |
| **DPT-10** | Proveedores y compras | Ambos | M16 | `admin_ph`, `purchasing` |

## DPT-02 — Operaciones sede (detalle COO)

**Misión:** flujo día a día portería ↔ residentes ↔ zonas comunes.

| Capability | Módulo | Entregable documental |
| --- | --- | --- |
| Visitantes y acceso | M3 | [modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md) |
| Correspondencia y paquetes | M4 | [modulo-paqueteria.md](modulo-paqueteria.md) |
| Avisos operativos | M6 | [modulo-comunicaciones.md](modulo-comunicaciones.md) |
| Reservas | M7 | [modulo-reservas.md](modulo-reservas.md) |

**No incluye:** investigación de incidentes de seguridad (CSO / M21).

## DPT-07 — Coordinación multi-sede

**Misión:** misma calidad operativa en N conjuntos sin duplicar WhatsApp.

- Plantillas: checklists portería, reglas reserva, comunicados tipo.
- SLA comparativo entre sedes ([modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md)).
- Módulo **M17** — metadatos de operación empresa (plantillas, SLA portfolio).

## DPT-09 — Patrimonio y mantenimiento

- **M15** activos fijos del conjunto (ascensor, bomba, CCTV operativo como activo, no policy).
- **M11** órdenes de trabajo: preventivo, correctivo, emergencia; origen PQRS, MQTT, inspección.

Enlace obligatorio: OT → activo (`asset_id`) cuando aplique.

## DPT-10 — Proveedores y compras

- **M16** contratos, órdenes de compra, recepción, evaluación proveedor.
- Aprobaciones según monto y rol; no confundir con pago cartera residente (M8).

## Jerarquía organizacional (mermaid)

```mermaid
flowchart TB
  MC[Empresa administradora]
  MC --> DPT01[DPT-01 Dirección]
  MC --> DPT07[DPT-07 Coordinación ops]
  DPT07 --> CP1[Copropiedad A]
  DPT07 --> CP2[Copropiedad B]
  CP1 --> DPT02A[DPT-02 Ops sede]
  CP1 --> DPT09A[DPT-09 Mantenimiento]
  CP2 --> DPT02B[DPT-02 Ops sede]
```

Conjunto **solo DB-A** omite DPT-07; roles `ops_coordinator` no aplica.