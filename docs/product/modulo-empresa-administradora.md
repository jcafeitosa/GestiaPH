---
title: Módulo — Empresa administradora (cobertura completa)
status: draft
locale_producto: es-CO
---

# Empresa administradora — GestiaPH end-to-end

GestiaPH debe **atender de forma completa** a las **empresas administradoras de propiedad horizontal** en Colombia: una cuenta corporativa, **muchos conjuntos**, un solo equipo operativo y financiero, con aislamiento estricto entre copropiedades.

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md), [modelo departamentos por perfil](modelo-departamentos-perfil-cliente.md) (RH, jurídico, financiero, administrativo y demás **DPT-01–DPT-15**), [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md), [modulo-pagos-residente.md](modulo-pagos-residente.md) y [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md).

## Comprador y jerarquía de tenants

| Nivel | Entidad (es-CO) | Rol en GestiaPH |
| --- | --- | --- |
| **1** | **Empresa administradora** (NIT, razón social) | **Cliente GestiaPH (L1)** — factura SaaS |
| **2** | **Copropiedad** / conjunto | **Cliente operativo** de la administradora + `coproperty_id` (RLS) |
| **3** | **Unidad** (apartamento, local, parqueadero) | Cartera, residentes, coeficiente |
| **4** | **Personas** | Copropietario, residente, colaborador, contador (**usuarios finales L3**) |

Código: `management_company_id` → muchas `coproperty_id`. Un administrador puede trabajar solo un conjunto o **todos** los de su empresa según RBAC.

**Dashboards:** portfolio **DB-A** `/director` vs operación sede **DB-B** `/admin` — ver [modelo clientes y dashboards integrados](../programa/modelo-clientes-dashboards-integrados.md).

**Traspaso de copropiedad:** [M31 cambio de administradora](modulo-cambio-administradora.md) — consentimiento tripartite (conjunto + admin saliente + admin entrante) y migración integral del `coproperty_id` sin cambiar identidad del conjunto ante residentes.

## Personas dentro de la administradora

| Rol | Acceso típico |
| --- | --- |
| **Director / gerente** | KPI consolidado, mora, PQRS, rentabilidad por conjunto |
| **Administrador PH** (por conjunto) | Operación diaria de una o más copropiedades |
| **Contador / auxiliar contable** | Libro contable, **facturación DIAN**, cierre **NIIF**, paquete asamblea, exógena |
| **Coordinador portería / operaciones** | Turnos, personal, minutas, MQTT (multi-sede) |
| **Soporte / PQRS** | Bandeja multiconjunto con contexto |
| **Implementación / onboarding** | Alta de conjunto, import unidades, migración cartera |

## Capacidades “completas” esperadas por administradoras

### Operación (por conjunto y consolidada)

- Portería, visitantes, QR, paquetes, hardware **ZKTeco / Hikvision / Dahua / HID / Suprema** y MQTT ([control de acceso](modulo-control-acceso-hardware.md)).
- PQRS con radicado, SLAs, reportes por administradora.
- Comunicados; dominio de correo propio opcional (`comunicados@tuempresa.com`) — paridad mercado Edifia **[V]**.
- Reservas, asambleas, mantenimiento.
- [Proveedores y contratación](modulo-proveedores-contratos.md) (**M24**).
- [Personal y colaboradores](modulo-personal-colaboradores.md) con asignación multi-conjunto.
- [Seguridad operativa](modulo-seguridad-conjunto.md) (**M21**), [patrimonio](modulo-patrimonio-activos.md) (**M23**), [seguros](modulo-seguros-riesgos.md) (**M26**).

### Finanzas y cartera

- **Cuotas de administración** y cargos por unidad; cuotas extraordinarias; acuerdos de pago.
- **Recaudo** vía [pagos en app residente](modulo-pagos-residente.md) + registro manual + import extractos.
- Estados de cuenta, mora, **paz y salvo** (reglas configurables).
- Tablero **consolidado**: cartera total, % recaudo, aging, proyección.
- **Libro contable, DIAN y NIIF** por conjunto ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)); consolidado NIIF a nivel empresa administradora.

### Gobierno y cumplimiento

- Documentos, actas, asambleas; trazabilidad PQRS.
- [Gestión jurídica](modulo-gestion-juridica.md) (**M22**): expedientes, contratos, plazos con abogado externo.
- [Convivencia y sanciones](modulo-convivencia-sanciones.md) (**M25**) alineadas al reglamento PH.
- Auditoría: quién modificó cartera, reversó pago, cerró periodo, cerró incidente o expediente.

### Plataforma administradora

| Función | Descripción |
| --- | --- |
| **Selector de conjunto** | Un login; cambio de contexto sin re-autenticar |
| **Plantillas** | PQRS, comunicados, rubricas evaluación, checklists portería replicables |
| **Onboarding conjunto** | Wizard: unidades, coeficientes, cuentas banco recaudo, pasarela pagos |
| **Migración** | Import cartera/saldos desde Excel o export competidor |
| **Marca** | Logo administradora en app residente (white-label ligero) |
| **API / webhooks** | Integraciones constructoras y CRM administradoras |

## Modelo de permisos (resumen)

```
ManagementCompany
  ├── Coproperty A  (datos aislados)
  ├── Coproperty B
  └── StaffAssignments (colaboradores empresa + por conjunto)

User ──membership──► ManagementCompany + scope Coproperty[]
```

- **Nunca** filtrar solo en UI: **RLS en PostgreSQL** por `coproperty_id`; roles empresa solo ven conjuntos asignados.

## Métricas que la administradora compra GestiaPH

- Menos mora (pagos in-app + recordatorios).
- Menos tiempo en Excel/WhatsApp entre conjuntos.
- Un solo lugar para PQRS, portería, cartera y personal.
- Trazabilidad ante consejo y copropietarios.

## Fases (prioridad producto)

| Fase | Entregable administradora |
| --- | --- |
| **A** | Cuenta empresa + multi-conjunto + RBAC + selector |
| **B** | Cartera + **pagos residente** + conciliación + paz y salvo |
| **C** | Consolidado NIIF multi-conjunto + exógena + reportes gerencia — ver [GAP-11 consolidado grupo](modulo-consolidado-financiero-grupo-administradora.md) |
| **D** | White-label, plantillas, API, onboarding asistido |

**A+B** son requisito para vender “atendemos administradoras completo”; no solo portería.

## Perfiles y paquetes departamentales

Ver matriz completa **P-ADM / P-COP / P-AUTO / P-CON / P-OTR** en [modelo-departamentos-perfil-cliente.md](modelo-departamentos-perfil-cliente.md).

| Departamento | Doc |
| --- | --- |
| Administrativo | [departamento-administrativo-operaciones.md](departamento-administrativo-operaciones.md) |
| Financiero y contable | [departamento-financiero-contabilidad.md](departamento-financiero-contabilidad.md) |
| RH / talento humano | [departamento-rh-recursos-humanos.md](departamento-rh-recursos-humanos.md) |
| Jurídico y compliance | [departamento-juridico-compliance.md](departamento-juridico-compliance.md) |

## Referencias

- [Modelo departamentos y perfiles](modelo-departamentos-perfil-cliente.md)
- [Índice áreas de gestión del conjunto](indice-modulos-gestion-conjunto.md)
- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Pagos residente](modulo-pagos-residente.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)

---

---
title: Módulo — Empresa administradora (L1)
status: draft
locale_producto: es-CO
---

# Empresa administradora (L1)

Cuenta **GestiaPH** para una **empresa de administración de propiedad horizontal** que gestiona **una o más copropiedades** desde un mismo panel.

## Objetivo

- Onboarding único de la administradora (KYC, usuarios, permisos).
- Alta de copropiedades (N conjuntos) sin duplicar identidad corporativa.
- Reportes consolidados y handoff estándar a módulos operativos (portería, PQRS).

## Entidades (referencia)

| Entidad | Clave | Notas |
| --- | --- | --- |
| Empresa administradora | `management_company_id` | NIT, razón social, contacto CS. |
| Vínculo conjunto | `coproperty_management` | Estado: `PENDING_ONBOARDING`, `ACTIVE`, `SUSPENDED`, `TRANSFERRING` (M31), `TERMINATED`. |
| Copropiedad | `coproperty_id` | Siempre el aislamiento primario; ver [blueprint RLS](../architecture/blueprint-tenant-rls.md). |

## Onboarding (resumen)

Ver playbook operativo: [playbook-onboarding-cliente.md](../programa/playbook-onboarding-cliente.md) — track **P-ADM**.

1. Contrato comercial y plan (copropiedades incluidas / overage).
2. Usuario owner + roles (operaciones, cartera, soporte).
3. Por cada copropiedad: datos legales, unidades, coeficientes, usuarios consejo.
4. Checklist transversal pagos: [checklist Wompi](../integrations/checklist-onboarding-wompi-coproperty.md).

## Relación con otros módulos

- **M28 — Directorio:** visibilidad opcional en marketplace de conjuntos que buscan administradora.
- **M31 — Cambio:** cuando un conjunto **entra** o **sale** del portafolio; consentimiento tripartito obligatorio.

## KPI CS (primer valor)

| Día | Hito |
| --- | --- |
| 30 | Portería o PQRS en producción en ≥1 copropiedad. |
| 60 | ≥50% copropiedades del contrato con usuarios activos. |
| 90 | Cartera o integración contable piloto (si contratado). |

---

---
title: Módulo — Empresa administradora (cobertura completa)
status: draft
locale_producto: es-CO
---

# Empresa administradora — GestiaPH end-to-end

GestiaPH debe **atender de forma completa** a las **empresas administradoras de propiedad horizontal** en Colombia: una cuenta corporativa, **muchos conjuntos**, un solo equipo operativo y financiero, con aislamiento estricto entre copropiedades.

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md), [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md), [modulo-pagos-residente.md](modulo-pagos-residente.md) y [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md).

## Comprador y jerarquía de tenants

| Nivel | Entidad (es-CO) | Rol en GestiaPH |
| --- | --- | --- |
| **1** | **Empresa administradora** (NIT, razón social) | Cliente SaaS; facturación de la licencia GestiaPH |
| **2** | **Copropiedad** / conjunto | `coproperty_id` — aislamiento de datos (RLS) |
| **3** | **Unidad** (apartamento, local, parqueadero) | Cartera, residentes, coeficiente |
| **4** | **Personas** | Copropietario, residente, colaborador, contador |

Código: `management_company_id` → muchas `coproperty_id`. Un administrador puede trabajar solo un conjunto o **todos** los de su empresa según RBAC.

## Personas dentro de la administradora

| Rol | Acceso típico |
| --- | --- |
| **Director / gerente** | KPI consolidado, mora, PQRS, rentabilidad por conjunto |
| **Administrador PH** (por conjunto) | Operación diaria de una o más copropiedades |
| **Contador / auxiliar contable** | Libro contable, **facturación DIAN**, cierre **NIIF**, paquete asamblea, exógena |
| **Coordinador portería / operaciones** | Turnos, personal, minutas, MQTT (multi-sede) |
| **Soporte / PQRS** | Bandeja multiconjunto con contexto |
| **Implementación / onboarding** | Alta de conjunto, import unidades, migración cartera |

## Capacidades “completas” esperadas por administradoras

### Operación (por conjunto y consolidada)

- Portería, visitantes, QR, paquetes, hardware **ZKTeco / Hikvision / Dahua / HID / Suprema** y MQTT ([control de acceso](modulo-control-acceso-hardware.md)).
- PQRS con radicado, SLAs, reportes por administradora.
- Comunicados; dominio de correo propio opcional (`comunicados@tuempresa.com`) — paridad mercado Edifia **[V]**.
- Reservas, asambleas, mantenimiento, proveedores.
- [Personal y colaboradores](modulo-personal-colaboradores.md) con asignación multi-conjunto.

### Finanzas y cartera

- **Cuotas de administración** y cargos por unidad; cuotas extraordinarias; acuerdos de pago.
- **Recaudo** vía [pagos en app residente](modulo-pagos-residente.md) + registro manual + import extractos.
- Estados de cuenta, mora, **paz y salvo** (reglas configurables).
- Tablero **consolidado**: cartera total, % recaudo, aging, proyección.
- **Libro contable, DIAN y NIIF** por conjunto ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)); consolidado NIIF a nivel empresa administradora.

### Gobierno y cumplimiento

- Documentos, actas, asambleas; trazabilidad PQRS.
- Auditoría: quién modificó cartera, reversó pago, cerró periodo.

### Plataforma administradora

| Función | Descripción |
| --- | --- |
| **Selector de conjunto** | Un login; cambio de contexto sin re-autenticar |
| **Plantillas** | PQRS, comunicados, rubricas evaluación, checklists portería replicables |
| **Onboarding conjunto** | Wizard: unidades, coeficientes, cuentas banco recaudo, pasarela pagos |
| **Migración** | Import cartera/saldos desde Excel o export competidor |
| **Marca** | Logo administradora en app residente (white-label ligero) |
| **API / webhooks** | Integraciones constructoras y CRM administradoras |

## Modelo de permisos (resumen)

```
ManagementCompany
  ├── Coproperty A  (datos aislados)
  ├── Coproperty B
  └── StaffAssignments (colaboradores empresa + por conjunto)

User ──membership──► ManagementCompany + scope Coproperty[]
```

- **Nunca** filtrar solo en UI: **RLS en PostgreSQL** por `coproperty_id`; roles empresa solo ven conjuntos asignados.

## Métricas que la administradora compra GestiaPH

- Menos mora (pagos in-app + recordatorios).
- Menos tiempo en Excel/WhatsApp entre conjuntos.
- Un solo lugar para PQRS, portería, cartera y personal.
- Trazabilidad ante consejo y copropietarios.

## Fases (prioridad producto)

| Fase | Entregable administradora |
| --- | --- |
| **A** | Cuenta empresa + multi-conjunto + RBAC + selector |
| **B** | Cartera + **pagos residente** + conciliación + paz y salvo |
| **C** | Consolidado NIIF multi-conjunto + exógena + reportes gerencia |
| **D** | White-label, plantillas, API, onboarding asistido |

**A+B** son requisito para vender “atendemos administradoras completo”; no solo portería.

## Referencias

- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Pagos residente](modulo-pagos-residente.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)

---

---
title: Módulo — Empresa administradora (cobertura completa)
status: draft
locale_producto: es-CO
---

# Empresa administradora — GestiaPH end-to-end

GestiaPH debe **atender de forma completa** a las **empresas administradoras de propiedad horizontal** en Colombia: una cuenta corporativa, **muchos conjuntos**, un solo equipo operativo y financiero, con aislamiento estricto entre copropiedades.

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md), [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md), [modulo-pagos-residente.md](modulo-pagos-residente.md) y [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md).

## Comprador y jerarquía de tenants

| Nivel | Entidad (es-CO) | Rol en GestiaPH |
| --- | --- | --- |
| **1** | **Empresa administradora** (NIT, razón social) | Cliente SaaS; facturación de la licencia GestiaPH |
| **2** | **Copropiedad** / conjunto | `coproperty_id` — aislamiento de datos (RLS) |
| **3** | **Unidad** (apartamento, local, parqueadero) | Cartera, residentes, coeficiente |
| **4** | **Personas** | Copropietario, residente, colaborador, contador |

Código: `management_company_id` → muchas `coproperty_id`. Un administrador puede trabajar solo un conjunto o **todos** los de su empresa según RBAC.

## Personas dentro de la administradora

| Rol | Acceso típico |
| --- | --- |
| **Director / gerente** | KPI consolidado, mora, PQRS, rentabilidad por conjunto |
| **Administrador PH** (por conjunto) | Operación diaria de una o más copropiedades |
| **Contador / auxiliar contable** | Libro contable, **facturación DIAN**, cierre **NIIF**, paquete asamblea, exógena |
| **Coordinador portería / operaciones** | Turnos, personal, minutas, MQTT (multi-sede) |
| **Soporte / PQRS** | Bandeja multiconjunto con contexto |
| **Implementación / onboarding** | Alta de conjunto, import unidades, migración cartera |

## Capacidades “completas” esperadas por administradoras

### Operación (por conjunto y consolidada)

- Portería, visitantes, QR, paquetes, hardware **ZKTeco / Hikvision / Dahua / HID / Suprema** y MQTT ([control de acceso](modulo-control-acceso-hardware.md)).
- PQRS con radicado, SLAs, reportes por administradora.
- Comunicados; dominio de correo propio opcional (`comunicados@tuempresa.com`) — paridad mercado Edifia **[V]**.
- Reservas, asambleas, mantenimiento, proveedores.
- [Personal y colaboradores](modulo-personal-colaboradores.md) con asignación multi-conjunto.

### Finanzas y cartera

- **Cuotas de administración** y cargos por unidad; cuotas extraordinarias; acuerdos de pago.
- **Recaudo** vía [pagos en app residente](modulo-pagos-residente.md) + registro manual + import extractos.
- Estados de cuenta, mora, **paz y salvo** (reglas configurables).
- Tablero **consolidado**: cartera total, % recaudo, aging, proyección.
- **Libro contable, DIAN y NIIF** por conjunto ([modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md)); consolidado NIIF a nivel empresa administradora.

### Gobierno y cumplimiento

- Documentos, actas, asambleas; trazabilidad PQRS.
- Auditoría: quién modificó cartera, reversó pago, cerró periodo.

### Plataforma administradora

| Función | Descripción |
| --- | --- |
| **Selector de conjunto** | Un login; cambio de contexto sin re-autenticar |
| **Plantillas** | PQRS, comunicados, rubricas evaluación, checklists portería replicables |
| **Onboarding conjunto** | Wizard: unidades, coeficientes, cuentas banco recaudo, pasarela pagos |
| **Migración** | Import cartera/saldos desde Excel o export competidor |
| **Marca** | Logo administradora en app residente (white-label ligero) |
| **API / webhooks** | Integraciones constructoras y CRM administradoras |

## Modelo de permisos (resumen)

```
ManagementCompany
  ├── Coproperty A  (datos aislados)
  ├── Coproperty B
  └── StaffAssignments (colaboradores empresa + por conjunto)

User ──membership──► ManagementCompany + scope Coproperty[]
```

- **Nunca** filtrar solo en UI: **RLS en PostgreSQL** por `coproperty_id`; roles empresa solo ven conjuntos asignados.

## Métricas que la administradora compra GestiaPH

- Menos mora (pagos in-app + recordatorios).
- Menos tiempo en Excel/WhatsApp entre conjuntos.
- Un solo lugar para PQRS, portería, cartera y personal.
- Trazabilidad ante consejo y copropietarios.

## Fases (prioridad producto)

| Fase | Entregable administradora |
| --- | --- |
| **A** | Cuenta empresa + multi-conjunto + RBAC + selector |
| **B** | Cartera + **pagos residente** + conciliación + paz y salvo |
| **C** | Consolidado NIIF multi-conjunto + exógena + reportes gerencia |
| **D** | White-label, plantillas, API, onboarding asistido |

**A+B** son requisito para vender “atendemos administradoras completo”; no solo portería.

## Referencias

- [Contabilidad DIAN + NIIF](modulo-contabilidad-dian-niif.md)
- [Pagos residente](modulo-pagos-residente.md)
- [Competencia PH Colombia](competencia-ph-colombia.md)
- [Arquitectura](../architecture/overview.md)