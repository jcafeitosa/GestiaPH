---
title: Dashboards y personas — GestiaPH
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
sources:
  - debates/debate-cpo.md
  - catalogo-modulos.md
  - modelo-clientes-dashboards-integrados.md
  - ../product/glossario-es-co.md
---

# Dashboards y apps por persona

**Convención UI:** español Colombia ([glosario](../product/glossario-es-co.md)). **Código:** inglés.

**Módulos:** IDs **M1–M30** en [catalogo-modulos.md](catalogo-modulos.md). Esta página define **MVP demo (P0)**; al final, referencia de roadmap completo.

## Modelo integrado (CEO 2026-12-08)

**GestiaPH interno (L0)** opera la plataforma en **DB-0** `/platform`. La **administradora** (cliente L1) gestiona **conjuntos** L2; cada conjunto atiende **residentes** L3. Todos usan la misma plataforma con **dashboards diferenciados** e **integrados**:

| Documento | Contenido |
| --- | --- |
| [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) | **DB-0** L0: MRR, tenants, Wompi/DIAN/IoT agregados, M31 |
| [mapa-dashboards-completo.md](mapa-dashboards-completo.md) | Tabla maestra **DB-0–F** |
| [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) | Capas **L0–L3**, mapa módulos × dashboard |
| [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md) | Departamentos DPT × perfil P-* |

**Plataforma:** **DB-0** `/platform`. **Shells web cliente:** **DB-A** `/director` · **DB-B** `/admin` · **DB-C** `/contador` · **DB-D** `/consejo` (fase 2). **Apps:** **DB-E** Residente · **DB-F** Campo.

## Superficies (decisión programa)

| Superficie | Personas | Notas |
| --- | --- | --- |
| **Web plataforma** `/platform` | Ops GestiaPH, soporte, finance interno (**P-PLT**) | **DB-0**; sin mezcla con UI de conjunto |
| **Web** responsive | Admin PH, Director, Contador | Admin y Director **rutas distintas** |
| **App Residente** (iOS Swift / Android Kotlin) | Residente, copropietario no residente | Tienda; Apple Pay / Google Pay en GA |
| **App Campo** (iOS Swift / Android Kotlin) | Portería, Staff mantenimiento | Tienda; **shell por rol** + PIN al cambiar |
| **PWA / web móvil** | Solo demo Capa A interna | Sustituida por nativo en Capa B ([apps móviles](../product/modulo-apps-moviles-nativas.md)) |

## Personas

| Persona | Rol sistema | Objetivo | Copropiedades |
| --- | --- | --- | --- |
| **Operador plataforma** | `platform_operator` / `superadmin` | Salud SaaS, tenants, billing, integraciones globales (**L0**) | N/A (vista agregada) |
| **Director** | `director` / portfolio | Salud de cartera y operación en **varias** copropiedades (**cliente L1**; conjuntos = L2) | N (empresa administradora) |
| **Administrador PH** | `admin_ph` | Operar **una** copropiedad día a día (**ámbito L2**) | 1 activa (selector si tiene varias) |
| **Portería** | `porteria` | Ingresos, paquetes, bitácora | 1 |
| **Staff** | `staff` | Órdenes de mantenimiento | 1 |
| **Residente** | `residente` | Visitas, PQRS, reservas, consulta cartera | 1 unidad |
| **Copropietario** | `copropietario` | Puede autorizar visitas sin habitar; cartera según titularidad | 1+ unidades |
| **Contador** | `accountant` | Export y lectura contable | Solo copropiedades vinculadas |

**Crítica de diseño:** no mezclar en una sola vista datos de portfolio y operación de sede (riesgo RBAC y confianza).

## Rutas web (MVP)

| Ruta | Shell | Persona | Ámbito datos |
| --- | --- | --- | --- |
| `/platform` | **DB-0** | Operador plataforma | Global L0 |
| `/admin` | DB-B | Admin PH | `coproperty_id` activo |
| `/director` | DB-A | Director | `portfolio_id` / agregado tenant-safe |
| `/contador` | DB-C | Contador | subset copropiedades asignadas |
| `/consejo` | DB-D | Consejo, presidente, tesorero, secretario, RF (lectura) | `coproperty_id` lectura + aprobaciones M36 — **P1** CEO 2026-12-08 |
| `/director/centro-juridico` | DB-A | Centro jurídico portfolio | `portfolio_id`; servicios L1→L2 |
| `/admin/centro-juridico` | DB-B | Centro jurídico conjunto | `coproperty_id`; asesoría + cobranza M22/M8 |

Rutas hijas DB-0: ver [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §3.

Selector obligatorio en header: **«Copropiedad activa»** (es-CO) en **DB-B** y al drill-down desde **DB-A**.

## Widgets — Administrador PH (MVP demo, UX-D5)

| # | Widget | Métrica / CTA | Módulo |
| --- | --- | --- | --- |
| W-A1 | Visitantes hoy | Lista esperados + contador | M3 |
| W-A2 | PQRS abiertos | Cola con SLA color + «Asignar» | M5 |
| W-A3 | Próxima reserva | Primer evento zona común del día | M7 |
| W-A4 | Último aviso | Título + fecha envío | M6 |
| W-A5 | Pantallas cartelería | Online / offline + CTA «Centro de contenidos» | M20 |
| W-A6 | Incidentes abiertos | Conteo + severidad (seguridad) | M21 |

## Widgets — Plataforma SaaS DB-0 (post-MVP / ops)

| # | Widget | Métrica | Módulo |
| --- | --- | --- | --- |
| W-P0 | MRR | Variación 30d | Billing SaaS, M14 |
| W-P1 | Clientes L1 | Activos / churn | tenant |
| W-P4 | Wompi agregado | Volumen 7d, fallos webhook | M9 |
| W-P8 | Traspasos M31 | Cola global | M31 |

Lista completa W-P0–P8: [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §5.

## Widgets — Director (MVP demo, UX-D5)

| # | Widget | Métrica | Módulo |
| --- | --- | --- | --- |
| W-D1 | Cartera agregada | % mora por copropiedad (ranking) | M8 |
| W-D2 | PQRS críticos | Conteo vencidos por sede | M5 |
| W-D3 | Portería 24 h | Ingresos / incidentes por conjunto | M3 |

**Demo:** estado MQTT puede ser **simulado** con etiqueta «Entorno demo» (debate CPO rodada 3).

## Componentes compartidos

Misma tarjeta UI con prop `scope`:

- `platform` → métricas globales GestiaPH (DB-0)
- `tenant` → una copropiedad
- `portfolio` → agregación con desglose por sede al expandir

```mermaid
flowchart TB
  subgraph platform [/platform — DB-0]
    WP0[W-P0 MRR]
    WP1[W-P1 L1 activos]
  end
  subgraph admin [/admin — Admin PH]
    WA1[W-A1 Visitantes]
    WA2[W-A2 PQRS]
    WA3[W-A3 Reserva]
    WA4[W-A4 Aviso]
  end
  subgraph director [/director — Director]
    WD1[W-D1 Cartera agregada]
    WD2[W-D2 PQRS críticos]
    WD3[W-D3 Portería 24h]
  end
  subgraph shared [Biblioteca widgets]
    CardPqrs[Tarjeta PQRS]
    CardCartera[Tarjeta cartera]
  end
  CardPqrs --> WA2
  CardPqrs --> WD2
  CardCartera --> WD1
```

## PWA — pantallas home (no son dashboards clásicos)

| PWA | Pantalla home | Acciones primarias |
| --- | --- | --- |
| Residente | «Mi unidad» + accesos rápidos | Invitar visitante, nuevo PQRS, ver saldo |
| Campo (portería) | Lista visitantes + buscar | Marcar ingreso, paquete, bitácora |
| Campo (staff) | Mis órdenes | Cambiar estado, foto (futuro offline) |

## Accesibilidad (P0)

- Portería: botones ≥ 48px, modo alto contraste.
- PQRS en móvil: **cards**, no tablas anchas.
- Fechas `America/Bogota`; montos COP formato Colombia.

## Roadmap completo (referencia post-MVP)

Mapa de superficies y widgets adicionales cuando E2–E4 estén activos:

| Persona | Superficie | Objetivo ampliado |
| --- | --- | --- |
| Operador GestiaPH | Web **DB-0** `/platform` | MRR, tenants, salud Wompi/DIAN/MQTT, Ads revenue |
| Director administradora | Web — **Tablero empresa** | Recaudo %, aging, sync hardware, cierre NIIF |
| Administrador PH | Web — **Tablero conjunto** | Salud lectores acceso, comunicado borrador |
| Portería | PWA Campo | Remoto apertura auditada, timeline OEM |
| Residente | PWA Residente | Pagar (Apple/Google Pay / PSE), factura DIAN PDF |
| Contador | Web **Portal contable** | Libro, DIAN, cierre NIIF, paquete asamblea |
| Colaborador | PWA Staff | Marcación, agenda — ver [modulo-personal](../product/modulo-personal-colaboradores.md) |

```mermaid
flowchart LR
  subgraph web [Portal web]
    D[Director]
    A[Admin PH]
    C[Contador]
  end
  subgraph mobile [PWA]
    P[Portería]
    R[Residente]
    S[Staff]
  end
  API[apps/api] --> web
  API --> mobile
```

### Navegación global (web admin, futuro)

```mermaid
flowchart TB
  root[Selector copropiedad]
  root --> op[Operación]
  root --> fin[Finanzas]
  root --> gov[Gobierno]
  root --> cfg[Configuración]
  op --> porteria[Portería]
  op --> pqrs[PQRS]
  op --> reservas[Reservas]
  fin --> cartera[Cartera]
  fin --> contabilidad[Contabilidad]
  gov --> asambleas[Asambleas]
  cfg --> hardware[Dispositivos acceso]
  cfg --> usuarios[Usuarios y roles]
```

## Crítico (consolidado)

| Tipo | Comentário |
| --- | --- |
| Risco | Múltiples superficies exigen **Better Auth** multi-app desde E0. |
| Evidência | Apple/Google Pay requer app nativa ou WebView certificada — definir stack mobile antes de prometer botões. |
| Decisão | Portal contador: **mesmo SPA**, layout distinto por role. |

## Trazabilidad

- Debate: [debate-cpo.md](debates/debate-cpo.md) rodadas 2, 3, 6, 7.
- Jornadas demo: [jornadas-usuario.md](jornadas-usuario.md) J1–J6.

---

---
title: Dashboards y personas — GestiaPH
status: draft
locale_producto: es-CO
last_updated: 2026-12-07
sources:
  - debates/debate-cpo.md
  - catalogo-modulos.md
  - ../product/glossario-es-co.md
---

# Dashboards y apps por persona

**Convención UI:** español Colombia ([glosario](../product/glossario-es-co.md)). **Código:** inglés.

**Módulos:** IDs **M1–M14** en [catalogo-modulos.md](catalogo-modulos.md). Esta página define **MVP demo (P0)**; al final, referencia de roadmap completo.

## Superficies (decisión programa)

| Superficie | Personas | Notas |
| --- | --- | --- |
| **Web** responsive | Admin PH, Director, Contador | Admin y Director **rutas distintas** |
| **PWA Residente** | Residente, copropietario no residente (visitas) | Pagos: solo consulta en demo |
| **PWA Campo** | Portería, Staff mantenimiento | Un instalable; **shell por rol** + PIN al cambiar |

## Personas

| Persona | Rol sistema | Objetivo | Copropiedades |
| --- | --- | --- | --- |
| **Director** | `director` / portfolio | Salud de cartera y operación en **varias** copropiedades | N (empresa administradora) |
| **Administrador PH** | `admin_ph` | Operar **una** copropiedad día a día | 1 activa (selector si tiene varias) |
| **Portería** | `porteria` | Ingresos, paquetes, bitácora | 1 |
| **Staff** | `staff` | Órdenes de mantenimiento | 1 |
| **Residente** | `residente` | Visitas, PQRS, reservas, consulta cartera | 1 unidad |
| **Copropietario** | `copropietario` | Puede autorizar visitas sin habitar; cartera según titularidad | 1+ unidades |
| **Contador** | `accountant` | Export y lectura contable | Solo copropiedades vinculadas |

**Crítica de diseño:** no mezclar en una sola vista datos de portfolio y operación de sede (riesgo RBAC y confianza).

## Rutas web (MVP)

| Ruta | Persona | Ámbito datos |
| --- | --- | --- |
| `/admin` | Admin PH | `coproperty_id` activo |
| `/director` | Director | `portfolio_id` / agregado tenant-safe |
| `/contador` | Contador | subset copropiedades asignadas |

Selector obligatorio en header: **«Copropiedad activa»** (es-CO) cuando el usuario tiene más de una membresía.

## Widgets — Administrador PH (MVP demo, UX-D5)

| # | Widget | Métrica / CTA | Módulo |
| --- | --- | --- | --- |
| W-A1 | Visitantes hoy | Lista esperados + contador | M3 |
| W-A2 | PQRS abiertos | Cola con SLA color + «Asignar» | M5 |
| W-A3 | Próxima reserva | Primer evento zona común del día | M7 |
| W-A4 | Último aviso | Título + fecha envío | M6 |

## Widgets — Director (MVP demo, UX-D5)

| # | Widget | Métrica | Módulo |
| --- | --- | --- | --- |
| W-D1 | Cartera agregada | % mora por copropiedad (ranking) | M8 |
| W-D2 | PQRS críticos | Conteo vencidos por sede | M5 |
| W-D3 | Portería 24 h | Ingresos / incidentes por conjunto | M3 |

**Demo:** estado MQTT puede ser **simulado** con etiqueta «Entorno demo» (debate CPO rodada 3).

## Componentes compartidos

Misma tarjeta UI con prop `scope`:

- `tenant` → una copropiedad
- `portfolio` → agregación con desglose por sede al expandir

```mermaid
flowchart TB
  subgraph admin [/admin — Admin PH]
    WA1[W-A1 Visitantes]
    WA2[W-A2 PQRS]
    WA3[W-A3 Reserva]
    WA4[W-A4 Aviso]
  end
  subgraph director [/director — Director]
    WD1[W-D1 Cartera agregada]
    WD2[W-D2 PQRS críticos]
    WD3[W-D3 Portería 24h]
  end
  subgraph shared [Biblioteca widgets]
    CardPqrs[Tarjeta PQRS]
    CardCartera[Tarjeta cartera]
  end
  CardPqrs --> WA2
  CardPqrs --> WD2
  CardCartera --> WD1
```

## PWA — pantallas home (no son dashboards clásicos)

| PWA | Pantalla home | Acciones primarias |
| --- | --- | --- |
| Residente | «Mi unidad» + accesos rápidos | Invitar visitante, nuevo PQRS, ver saldo |
| Campo (portería) | Lista visitantes + buscar | Marcar ingreso, paquete, bitácora |
| Campo (staff) | Mis órdenes | Cambiar estado, foto (futuro offline) |

## Accesibilidad (P0)

- Portería: botones ≥ 48px, modo alto contraste.
- PQRS en móvil: **cards**, no tablas anchas.
- Fechas `America/Bogota`; montos COP formato Colombia.

## Roadmap completo (referencia post-MVP)

Mapa de superficies y widgets adicionales cuando E2–E4 estén activos:

| Persona | Superficie | Objetivo ampliado |
| --- | --- | --- |
| Director administradora | Web — **Tablero empresa** | Recaudo %, aging, sync hardware, cierre NIIF |
| Administrador PH | Web — **Tablero conjunto** | Salud lectores acceso, comunicado borrador |
| Portería | PWA Campo | Remoto apertura auditada, timeline OEM |
| Residente | PWA Residente | Pagar (Apple/Google Pay / PSE), factura DIAN PDF |
| Contador | Web **Portal contable** | Libro, DIAN, cierre NIIF, paquete asamblea |
| Colaborador | PWA Staff | Marcación, agenda — ver [modulo-personal](../product/modulo-personal-colaboradores.md) |

```mermaid
flowchart LR
  subgraph web [Portal web]
    D[Director]
    A[Admin PH]
    C[Contador]
  end
  subgraph mobile [PWA]
    P[Portería]
    R[Residente]
    S[Staff]
  end
  API[apps/api] --> web
  API --> mobile
```

### Navegación global (web admin, futuro)

```mermaid
flowchart TB
  root[Selector copropiedad]
  root --> op[Operación]
  root --> fin[Finanzas]
  root --> gov[Gobierno]
  root --> cfg[Configuración]
  op --> porteria[Portería]
  op --> pqrs[PQRS]
  op --> reservas[Reservas]
  fin --> cartera[Cartera]
  fin --> contabilidad[Contabilidad]
  gov --> asambleas[Asambleas]
  cfg --> hardware[Dispositivos acceso]
  cfg --> usuarios[Usuarios y roles]
```

## Crítico (consolidado)

| Tipo | Comentário |
| --- | --- |
| Risco | Múltiples superficies exigen **Better Auth** multi-app desde E0. |
| Evidência | Apple/Google Pay requer app nativa ou WebView certificada — definir stack mobile antes de prometer botões. |
| Decisão | Portal contador: **mesmo SPA**, layout distinto por role. |

## Trazabilidad

- Debate: [debate-cpo.md](debates/debate-cpo.md) rodadas 2, 3, 6, 7.
- Jornadas demo: [jornadas-usuario.md](jornadas-usuario.md) J1–J6.

---

---
title: Dashboards y personas — GestiaPH
status: draft
locale_producto: es-CO
last_updated: 2026-12-07
sources:
  - debates/debate-cpo.md
  - catalogo-modulos.md
  - ../product/glossario-es-co.md
---

# Dashboards y apps por persona

**Convención UI:** español Colombia ([glosario](../product/glossario-es-co.md)). **Código:** inglés.

**Módulos:** IDs **M1–M14** en [catalogo-modulos.md](catalogo-modulos.md). Esta página define **MVP demo (P0)**; al final, referencia de roadmap completo.

## Superficies (decisión programa)

| Superficie | Personas | Notas |
| --- | --- | --- |
| **Web** responsive | Admin PH, Director, Contador | Admin y Director **rutas distintas** |
| **PWA Residente** | Residente, copropietario no residente (visitas) | Pagos: solo consulta en demo |
| **PWA Campo** | Portería, Staff mantenimiento | Un instalable; **shell por rol** + PIN al cambiar |

## Personas

| Persona | Rol sistema | Objetivo | Copropiedades |
| --- | --- | --- | --- |
| **Director** | `director` / portfolio | Salud de cartera y operación en **varias** copropiedades | N (empresa administradora) |
| **Administrador PH** | `admin_ph` | Operar **una** copropiedad día a día | 1 activa (selector si tiene varias) |
| **Portería** | `porteria` | Ingresos, paquetes, bitácora | 1 |
| **Staff** | `staff` | Órdenes de mantenimiento | 1 |
| **Residente** | `residente` | Visitas, PQRS, reservas, consulta cartera | 1 unidad |
| **Copropietario** | `copropietario` | Puede autorizar visitas sin habitar; cartera según titularidad | 1+ unidades |
| **Contador** | `accountant` | Export y lectura contable | Solo copropiedades vinculadas |

**Crítica de diseño:** no mezclar en una sola vista datos de portfolio y operación de sede (riesgo RBAC y confianza).

## Rutas web (MVP)

| Ruta | Persona | Ámbito datos |
| --- | --- | --- |
| `/admin` | Admin PH | `coproperty_id` activo |
| `/director` | Director | `portfolio_id` / agregado tenant-safe |
| `/contador` | Contador | subset copropiedades asignadas |

Selector obligatorio en header: **«Copropiedad activa»** (es-CO) cuando el usuario tiene más de una membresía.

## Widgets — Administrador PH (MVP demo, UX-D5)

| # | Widget | Métrica / CTA | Módulo |
| --- | --- | --- | --- |
| W-A1 | Visitantes hoy | Lista esperados + contador | M3 |
| W-A2 | PQRS abiertos | Cola con SLA color + «Asignar» | M5 |
| W-A3 | Próxima reserva | Primer evento zona común del día | M7 |
| W-A4 | Último aviso | Título + fecha envío | M6 |

## Widgets — Director (MVP demo, UX-D5)

| # | Widget | Métrica | Módulo |
| --- | --- | --- | --- |
| W-D1 | Cartera agregada | % mora por copropiedad (ranking) | M8 |
| W-D2 | PQRS críticos | Conteo vencidos por sede | M5 |
| W-D3 | Portería 24 h | Ingresos / incidentes por conjunto | M3 |

**Demo:** estado MQTT puede ser **simulado** con etiqueta «Entorno demo» (debate CPO rodada 3).

## Componentes compartidos

Misma tarjeta UI con prop `scope`:

- `tenant` → una copropiedad
- `portfolio` → agregación con desglose por sede al expandir

```mermaid
flowchart TB
  subgraph admin [/admin — Admin PH]
    WA1[W-A1 Visitantes]
    WA2[W-A2 PQRS]
    WA3[W-A3 Reserva]
    WA4[W-A4 Aviso]
  end
  subgraph director [/director — Director]
    WD1[W-D1 Cartera agregada]
    WD2[W-D2 PQRS críticos]
    WD3[W-D3 Portería 24h]
  end
  subgraph shared [Biblioteca widgets]
    CardPqrs[Tarjeta PQRS]
    CardCartera[Tarjeta cartera]
  end
  CardPqrs --> WA2
  CardPqrs --> WD2
  CardCartera --> WD1
```

## PWA — pantallas home (no son dashboards clásicos)

| PWA | Pantalla home | Acciones primarias |
| --- | --- | --- |
| Residente | «Mi unidad» + accesos rápidos | Invitar visitante, nuevo PQRS, ver saldo |
| Campo (portería) | Lista visitantes + buscar | Marcar ingreso, paquete, bitácora |
| Campo (staff) | Mis órdenes | Cambiar estado, foto (futuro offline) |

## Accesibilidad (P0)

- Portería: botones ≥ 48px, modo alto contraste.
- PQRS en móvil: **cards**, no tablas anchas.
- Fechas `America/Bogota`; montos COP formato Colombia.

## Roadmap completo (referencia post-MVP)

Mapa de superficies y widgets adicionales cuando E2–E4 estén activos:

| Persona | Superficie | Objetivo ampliado |
| --- | --- | --- |
| Director administradora | Web — **Tablero empresa** | Recaudo %, aging, sync hardware, cierre NIIF |
| Administrador PH | Web — **Tablero conjunto** | Salud lectores acceso, comunicado borrador |
| Portería | PWA Campo | Remoto apertura auditada, timeline OEM |
| Residente | PWA Residente | Pagar (Apple/Google Pay / PSE), factura DIAN PDF |
| Contador | Web **Portal contable** | Libro, DIAN, cierre NIIF, paquete asamblea |
| Colaborador | PWA Staff | Marcación, agenda — ver [modulo-personal](../product/modulo-personal-colaboradores.md) |

```mermaid
flowchart LR
  subgraph web [Portal web]
    D[Director]
    A[Admin PH]
    C[Contador]
  end
  subgraph mobile [PWA]
    P[Portería]
    R[Residente]
    S[Staff]
  end
  API[apps/api] --> web
  API --> mobile
```

### Navegación global (web admin, futuro)

```mermaid
flowchart TB
  root[Selector copropiedad]
  root --> op[Operación]
  root --> fin[Finanzas]
  root --> gov[Gobierno]
  root --> cfg[Configuración]
  op --> porteria[Portería]
  op --> pqrs[PQRS]
  op --> reservas[Reservas]
  fin --> cartera[Cartera]
  fin --> contabilidad[Contabilidad]
  gov --> asambleas[Asambleas]
  cfg --> hardware[Dispositivos acceso]
  cfg --> usuarios[Usuarios y roles]
```

## Crítico (consolidado)

| Tipo | Comentário |
| --- | --- |
| Risco | Múltiples superficies exigen **Better Auth** multi-app desde E0. |
| Evidência | Apple/Google Pay requer app nativa ou WebView certificada — definir stack mobile antes de prometer botões. |
| Decisão | Portal contador: **mesmo SPA**, layout distinto por role. |

## Trazabilidad

- Debate: [debate-cpo.md](debates/debate-cpo.md) rodadas 2, 3, 6, 7.
- Jornadas demo: [jornadas-usuario.md](jornadas-usuario.md) J1–J6.