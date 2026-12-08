---
title: Debate CPO — UX y priorización MVP
status: draft
locale: es-CO
persona: CPO / UX
rodadas: 8
fecha: 2026-12-07
---

# Debate CPO (rodadas 2–3)

Documento de tensión producto: cada rodada expone posturas, crítica y decisión provisional para el **MVP demo vendible** en Colombia. Referencias canónicas: [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md), [marca-gestiaph.md](../../product/marca-gestiaph.md).

> **Documentos derivados:** [catalogo-modulos.md](../catalogo-modulos.md), [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md). Las épicas UX **UX-D1–UX-D8** de este debate se renombraron así en el catálogo para no colisionar con **E0–E6** de ingeniería (mandato programa: sin código hasta cierre CEO).

## Catálogo M1–M14 (referencia común)

Tabla canônica, épicas **E0–E6** e **UX-D1–UX-D8**: [catalogo-modulos.md](../catalogo-modulos.md). Widgets y jornadas: [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md).

> Las filas de este debate usan esos IDs (M3 portería, M5 PQRS, …). Si una rodada citaba otra numeración legacy del hub CEO, prevalece el catálogo consolidado (2026-12-07).

---

## Rodada 1 — Prioridad M1–M14 para MVP demo vendible

### Objetivo

Definir qué se muestra en una demo de **15–20 minutos** que cierre reunión comercial con administrador PH (no implementación completa).

### Posturas

| Postura | Argumento |
| --- | --- |
| **A — “Portería primero”** | Dolor diario visible; MQTT diferenciador; visitante + QR es escena memorable. |
| **B — “Cartera primero”** | El comprador pregunta por cobranza; sin M8/M9 la demo parece “solo portería”. |
| **C — “PQRS + comunicaciones”** | Cumplimiento Ley 675 y trazabilidad; bajo riesgo técnico vs pagos. |

### Crítica

- **A sin B:** Vende operación, no ROI financiero; el decisor contable desconecta.
- **B sin A:** Compite en tabla de precios con Siigo + Excel; pierde narrativa IoT GestiaPH.
- **C alone:** Demo aburrida en video; no hay “momento wow” en portería.
- Incluir **M10 asambleas** o **M13 contabilidad** en MVP demo es **scope creep**: integraciones y quórum legal no se validan en 20 minutos.
- **M12 IoT** en demo: obligatorio como **story** (vídeo o sandbox), no como hardware en cada piloto.

### Decisión provisional — cola MVP demo

```mermaid
flowchart TD
  subgraph p0 [P0 — demo obligatoria]
    M1[M1 Directorio]
    M2[M2 Auth / roles]
    M3[M3 Portería + visitantes]
    M5[M5 PQRS mínimo]
    M6[M6 Aviso masivo]
  end
  subgraph p1 [P1 — si hay 2ª demo]
    M4[M4 Paquetería]
    M7[M7 Reserva BBQ]
    M8[M8 Estado de cuenta]
  end
  subgraph p2 [P2 — post-cierre]
    M9[M9 Pagos]
    M11[M11 Mantenimiento]
    M12[M12 MQTT producción]
    M13[M13 Siigo]
    M10[M10 Asambleas]
    M14[M14 Dashboards avanzados]
  end
  p0 --> p1 --> p2
```

**Orden narrativo en sala:** M1 → M3 (ingreso visitante) → M5 (radicado PQRS) → M6 (aviso por incidente) → M8 lectura de cartera (aunque sea mock integrado).

---

## Rodada 2 — Superficies: 6 apps vs 2 PWA + web

### Objetivo

Cuántos artefactos instala o marca el usuario vs un solo producto con roles.

### Posturas

| Modelo | Superficies |
| --- | --- |
| **6 apps nativas** | Residente, Portería, Staff, Admin copropiedad, Director multi-PH, Contador |
| **2 PWA + web** | PWA “Campo” (portería + staff con rol), PWA “Residente”; **web** para admin, director y contador |

### Crítica (6 apps)

- Seis íconos en home = seis releases, seis reviews App Store, seis cadenas de actualización → equipo pequeño **muere en mantenimiento**.
- Portería y staff comparten dispositivo compartido en mostrador; dos apps = confusión y logout cruzado.
- Director y Admin PH en apps separadas duplican widgets con 80 % overlap.

### Crítica (2 PWA + web)

- PWA en iOS: push y “Add to Home” peor que Android; portería exige **capacitación** (“ábralo en Chrome, no en Safari” si no hay wrapper).
- Una PWA “Campo” mezcla permisos: error de UX si staff ve botón de “autorizar visitante” sin RBAC estricto.
- Web en móvil para admin urgente (apagar PQRS) puede sentirse “second class”.

### Decisión provisional

**2 PWA + 1 web responsive** para MVP demo; evaluar **Capacitor wrapper único** (“GestiaPH Campo”) solo si clientes piloto exigen icono en tienda.

```mermaid
flowchart LR
  subgraph clientes [Cliente]
    RES[PWA Residente]
    CAM[PWA Campo: portería + staff]
    WEB[Web: admin PH + director + contador]
  end
  subgraph core [GestiaPH]
    API[apps/api]
  end
  RES --> API
  CAM --> API
  WEB --> API
```

**Criterio de reapertura:** si NPS portería &lt; 40 por “no es app de verdad”, un solo binario Capacitor con **deep links por rol**, no seis apps.

---

## Rodada 3 — Dashboard Director vs Admin PH (widgets)

### Objetivo

Separar vista **multi-copropiedad** (empresa administradora) de vista **una copropiedad** (administrador en sitio o delegado).

### Posturas

| Widget | Director | Admin PH |
| --- | --- | --- |
| Salud cartera agregada | Sí | Solo su copropiedad |
| PQRS vencidos / SLA | Ranking por conjunto | Cola asignable |
| Incidentes portería hoy | Conteo multi-sede | Bitácora en vivo |
| Ocupación zonas comunes | Opcional | Calendario del día |
| MQTT alertas | Mapa de sedes | Puertas de su conjunto |

### Crítica

- **Un solo dashboard con toggle “todas mis copropiedades”** tenta al Admin PH a ver datos de otros conjuntos si RBAC falla — riesgo reputación y legal.
- **Duplicar 100 % widgets** en dos rutas duplica deuda; hace falta **capa de composición** (misma tarjeta, distinto `scope`: `tenant` vs `portfolio`).
- Director quiere **export CFO**; Admin PH quiere **acción** (reasignar PQRS). Mezclar en una tarjeta “PQRS” sin CTA claros frustra a ambos.
- Widget IoT sin hardware en demo = humo; mostrar **estado simulado** etiquetado “demo”.

### Decisión provisional

- Rutas: `/director` (portfolio) y `/admin` (single `coproperty_id`).
- Widgets compartidos con parámetro de ámbito; **no** mezclar ámbitos en una pantalla.
- MVP demo Director: **3 tarjetas** — cartera agregada (% mora), PQRS críticos por sede, resumen portería 24 h.
- MVP demo Admin: **4 tarjetas** — visitantes esperados, PQRS abiertos, próxima reserva zona común, aviso reciente.

```mermaid
flowchart TB
  subgraph widgets [Componentes UI]
    W1[Tarjeta cartera]
    W2[Tarjeta PQRS]
    W3[Tarjeta portería]
  end
  subgraph scopes [Ámbito]
    P[portfolio_id]
    T[coproperty_id]
  end
  P --> W1
  P --> W2
  T --> W1
  T --> W2
  T --> W3
```

---

## Rodada 4 — App Residente: pagos y visitantes

### Objetivo

Qué hace el residente **sin** convertir la PWA en super-app bancaria.

### Flujos mínimos

1. **Visitante:** precargar visita → QR o nombre en lista → notificación portería.
2. **Pagos:** ver estado de cuenta → pagar cuota → descargar comprobante / paz y salvo futuro.

### Crítica

- **Visitantes:** si el flujo tiene más de 4 pantallas, portería sigue recibiendo llamadas; el residente abandona si exige cédula del visitante con validación DIAN.
- **Pagos en MVP demo:** pasarela real (PSE, tarjeta) retrasa meses; **mock con recibo PDF** es honesto comercialmente si se dice “integración en roadmap”.
- Mezclar “pagar cuota” y “pagar reserva BBQ” sin claridad contable confunde al contador (M13).
- Permisos: **copropietario no residente** debe autorizar visitas sin ser tratado como residente en pagos (distinto titular de unidad).

### Decisión provisional

| Flujo | MVP demo | Producción temprana |
| --- | --- | --- |
| Visitante | CRUD invitación + QR estático renovable | QR dinámico + MQTT opcional |
| Pagos | Solo consulta saldo y historial mock | M9 con pasarela CO + conciliación M8 |

```mermaid
sequenceDiagram
  participant R as Residente PWA
  participant API as API GestiaPH
  participant P as Portería PWA
  R->>API: Crear visita (fecha, nombre)
  API->>P: Lista / push visitantes esperados
  P->>API: Marcar ingreso
  API->>R: Notificación ingreso
```

**Regla copy:** “Invitado” / “visitante”; nunca “huésped” genérico ni términos BR ([glossario](../../product/glossario-es-co.md)).

---

## Rodada 5 — App Portería y Staff: una o dos apps

### Objetivo

Portería (acceso, paquetes, bitácora) vs staff (mantenimiento, limpieza, órdenes).

### Posturas

| Opción | Pros | Contras |
| --- | --- | --- |
| **Dos apps** | Menos ruido en UI portero; permisos simples | Dos instalaciones en el mismo celular del conjunto |
| **Una PWA Campo con roles** | Un login, switch rol con re-auth PIN | Riesgo de sesión staff viendo datos de visitantes |

### Crítica

- En conjuntos pequeños, **la misma persona** hace portería y supervise mantenimiento → dos apps irritan.
- En torres grandes, portería es 24/7 y mantenimiento es diurno; **roles distintos, mismo binario** con RBAC es suficiente si hay **timeout corto** en pantalla de visitantes.
- Staff necesita **fotos y checklist offline**; portería necesita **latencia baja** en listas. Offline divergente en una sola codebase es complejidad real, no cosmética.
- Separar en dos apps **no elimina** el problema offline; solo duplica bundles.

### Decisión provisional

**Una PWA Campo** con:

- Login → selección de rol (si el usuario tiene varios) → shell distinto por rol.
- Portería: lista visitantes, paquetes, botón pánico MQTT (demo).
- Staff: cola M11 simplificada (3 estados: pendiente / en curso / hecho).

```mermaid
stateDiagram-v2
  [*] --> Login
  Login --> ShellPorteria: rol portería
  Login --> ShellStaff: rol staff
  ShellPorteria --> Login: cerrar turno
  ShellStaff --> Login: cerrar turno
```

**Reapertura:** app staff separada solo si offline-first staff bloquea releases de portería más de 2 sprints seguidos.

---

## Rodada 6 — Portal contador: separado o rol

### Objetivo

Siigo y contadores externos: ¿subdominio `contador.gestiaph.co` o pestaña en web admin?

### Posturas

| Separado | Rol en web admin |
| --- | --- |
| Marca confianza (“portal del contador”) | Menos superficie que mantener |
| SSO distinto, permisos solo lectura export | Riesgo de mezclar con operación diaria admin |

### Crítica

- Contador **no es** administrador PH; mezclarlo en el mismo menú genera tickets de “no encuentro el botón Siigo” y fuga de permisos si se reutiliza rol `admin`.
- Portal separado sin usuarios reales en demo = página fantasma; **rol `accountant`** con layout minimal en la misma SPA es más rápido para MVP.
- Export masivo y conciliación M8 requieren **auditoría**; el contador debe ver solo copropiedades explícitamente vinculadas (multi-tenant estricto).
- Prometer “igual que Siigo” en demo sin M13 integrado es **deuda comercial**.

### Decisión provisional

- **MVP demo:** rol `accountant` en web, ruta `/contador`, skin neutra, solo export CSV/PDF de movimientos mock.
- **Producción:** mismo rol; subdominio opcional vía reverse proxy (misma SPA), no segunda codebase.
- **Nunca** compartir credenciales admin PH con contador.

```mermaid
flowchart LR
  subgraph web [Web GestiaPH]
  A[Admin PH]
  D[Director]
  C[Contador /accountant]
  end
  A --> M8
  D --> M14
  C --> M13
```

---

## Rodada 7 — Accesibilidad y copy es-CO

### Objetivo

WCAG pragmático + voz de marca sin brasileñismos ni legalismo incomprensible.

### Checklist crítico

| Tema | Riesgo | Mitigación MVP |
| --- | --- | --- |
| Contraste portería (luz solar) | UI pastel ilegible | Modo alto contraste en PWA Campo |
| Tamaño tactil | Botones &lt; 44px con guantes | Mínimo 48px en acciones portería |
| Lectores de pantalla | Tablas PQRS ilegibles | Filas como cards en móvil |
| Copy | “Condominio”, “taxa”, PT en UI | Linter de copy + [glossario](../../product/glossario-es-co.md) |
| Fechas/moneda | UTC en UI | `America/Bogota`, COP con separador CO |
| Errores API | JSON crudo | Mensajes es-CO orientados a acción |

### Crítica

- “Accesibilidad completa AA en día 1” retrasa P0; **AA en flujos P0** (portería, PQRS crear, login) es negociable.
- IA que redacta avisos en español neutro suena **no colombiano**; plantillas humanas es-CO primero, IA asistida después.
- PDFs (estados de cuenta) con fuentes tiny = quejas de adultos mayores copropietarios — priorizar legibilidad sobre densidad.

### Decisión provisional

- Definición de hecho UX: flujos P0 pasan axe-core sin violaciones **critical/serious** en web; PWA Campo probada en Android gama media + brillo alto.
- Glosario bloqueante en PRs de `apps/web` para strings usuario.

---

## Rodada 8 — Síntesis backlog UX

### Decisiones consolidadas

| # | Tema | Decisión |
| --- | --- | --- |
| 1 | Módulos demo | P0: M1,M2,M3,M5,M6 + lectura M8; P1: M4,M7; P2: M9–M14 |
| 2 | Superficies | 2 PWA (Residente, Campo) + web admin/director/contador |
| 3 | Dashboards | Rutas separadas portfolio vs tenant; widgets parametrizados |
| 4 | Residente | Visitantes completos en demo; pagos consulta primero |
| 5 | Portería/Staff | Una PWA Campo, shells por rol |
| 6 | Contador | Rol `/contador`, no segunda app en MVP |
| 7 | a11y + copy | AA en P0; es-CO obligatorio; COP/Bogotá |

### Backlog UX priorizado (épiques documentales UX-D\*)

| Prioridad | Épica | Entregable demo |
| --- | --- | --- |
| UX-D1 | Onboarding y directorio M1 | Cargar conjunto demo en &lt; 10 min |
| UX-D2 | Portería visitantes M3 | Flujo residente → portería en &lt; 60 s |
| UX-D3 | PQRS radicado M5 | Crear + listar + SLA visual |
| UX-D4 | Comunicaciones M6 | Aviso push/email tras evento portería |
| UX-D5 | Dashboards M14 slice | Admin 4 widgets + Director 3 widgets |
| UX-D6 | PWA Campo roles M3/M11 | Switch portería/staff con PIN |
| UX-D7 | Residente cartera lectura M8 | Estado de cuenta mock coherente |
| UX-D8 | Design system es-CO | Tokens, contraste, glosario en Storybook o equivalente |

```mermaid
gantt
  title Backlog UX MVP demo (orden sugerido)
  dateFormat YYYY-MM-DD
  section P0
  UX-D1 Onboarding M1     :e1, 2026-01-01, 14d
  UX-D2 Visitantes M3     :e2, after e1, 14d
  UX-D3 PQRS M5           :e3, after e2, 10d
  UX-D4 Avisos M6         :e4, after e3, 7d
  section P0 visibilidad
  UX-D5 Dashboards slice  :e5, after e2, 14d
  UX-D6 PWA Campo         :e6, after e2, 14d
  section P1
  UX-D7 Cartera lectura   :e7, after e4, 10d
  UX-D8 Design system     :e8, 2026-01-01, 28d
```

### Riesgos abiertos (escalar a CTO / Legal)

1. Pasarela de pagos y facturación electrónica — dependencia M9/M13 y proveedor CO.
2. Ley 675 — textos de plazo PQRS sin firma jurídica.
3. MQTT en producción — hardware y soporte en sitio no escalable sin partners.

### Próximo paso documental

- [x] Versionar en main: [catalogo-modulos.md](../catalogo-modulos.md), [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md) (reconciliados con este debate; J7–J10 = flujos producto extendidos).
- [x] Hub programa: [README.md](../README.md) + debates CTO/Legal/CFO/CMO/Crítico/Integrações no repo.
- [x] Wireframes texto **J1–J6** — [wireframes-texto-j1-j6.md](../wireframes-texto-j1-j6.md).
- [x] Acta **G-SCOPE** — [acta-g-scope-ceo.md](../acta-g-scope-ceo.md).
- [ ] Figma / adaptación wireframes a **apps nativas** Swift/Kotlin — ver [modulo-apps-moviles-nativas.md](../../product/modulo-apps-moviles-nativas.md).

---

## Reapertura CEO (2026-12-08) — Apps nativas iOS / Android

**Sustituye** la decisión provisional de rodada 2 («2 PWA + web») como **promesa comercial final**:

| Antes (rodada 2) | Ahora (CEO) |
| --- | --- |
| PWA Residente + PWA Campo | **App Residente** + **App Campo** en **App Store** y **Google Play** |
| Capacitor opcional | **Swift** (iOS) y **Kotlin/Compose** (Android) — [apps-mobile-ios-android.md](../../engineering/apps-mobile-ios-android.md) |
| Web admin | Sin cambio |

PWA queda **solo** para demo Capa A interna hasta GA tienda. Crítica mitigada: NPS «no es app de verdad» y **Apple Pay / Google Pay** ([modulo-pagos-residente.md](../../product/modulo-pagos-residente.md)).

---

---
title: Debate CPO — UX y priorización MVP
status: draft
locale: es-CO
persona: CPO / UX
rodadas: 8
fecha: 2026-12-07
---

# Debate CPO (rodadas 2–3)

Documento de tensión producto: cada rodada expone posturas, crítica y decisión provisional para el **MVP demo vendible** en Colombia. Referencias canónicas: [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md), [glossario-es-co.md](../../product/glossario-es-co.md), [marca-gestiaph.md](../../product/marca-gestiaph.md).

> **Documentos derivados:** [catalogo-modulos.md](../catalogo-modulos.md), [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md). Las épicas UX **UX-D1–UX-D8** de este debate se renombraron así en el catálogo para no colisionar con **E0–E6** de ingeniería (mandato programa: sin código hasta cierre CEO).

## Catálogo M1–M14 (referencia común)

Tabla canônica, épicas **E0–E6** e **UX-D1–UX-D8**: [catalogo-modulos.md](../catalogo-modulos.md). Widgets y jornadas: [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md).

> Las filas de este debate usan esos IDs (M3 portería, M5 PQRS, …). Si una rodada citaba otra numeración legacy del hub CEO, prevalece el catálogo consolidado (2026-12-07).

---

## Rodada 1 — Prioridad M1–M14 para MVP demo vendible

### Objetivo

Definir qué se muestra en una demo de **15–20 minutos** que cierre reunión comercial con administrador PH (no implementación completa).

### Posturas

| Postura | Argumento |
| --- | --- |
| **A — “Portería primero”** | Dolor diario visible; MQTT diferenciador; visitante + QR es escena memorable. |
| **B — “Cartera primero”** | El comprador pregunta por cobranza; sin M8/M9 la demo parece “solo portería”. |
| **C — “PQRS + comunicaciones”** | Cumplimiento Ley 675 y trazabilidad; bajo riesgo técnico vs pagos. |

### Crítica

- **A sin B:** Vende operación, no ROI financiero; el decisor contable desconecta.
- **B sin A:** Compite en tabla de precios con Siigo + Excel; pierde narrativa IoT GestiaPH.
- **C alone:** Demo aburrida en video; no hay “momento wow” en portería.
- Incluir **M10 asambleas** o **M13 contabilidad** en MVP demo es **scope creep**: integraciones y quórum legal no se validan en 20 minutos.
- **M12 IoT** en demo: obligatorio como **story** (vídeo o sandbox), no como hardware en cada piloto.

### Decisión provisional — cola MVP demo

```mermaid
flowchart TD
  subgraph p0 [P0 — demo obligatoria]
    M1[M1 Directorio]
    M2[M2 Auth / roles]
    M3[M3 Portería + visitantes]
    M5[M5 PQRS mínimo]
    M6[M6 Aviso masivo]
  end
  subgraph p1 [P1 — si hay 2ª demo]
    M4[M4 Paquetería]
    M7[M7 Reserva BBQ]
    M8[M8 Estado de cuenta]
  end
  subgraph p2 [P2 — post-cierre]
    M9[M9 Pagos]
    M11[M11 Mantenimiento]
    M12[M12 MQTT producción]
    M13[M13 Siigo]
    M10[M10 Asambleas]
    M14[M14 Dashboards avanzados]
  end
  p0 --> p1 --> p2
```

**Orden narrativo en sala:** M1 → M3 (ingreso visitante) → M5 (radicado PQRS) → M6 (aviso por incidente) → M8 lectura de cartera (aunque sea mock integrado).

---

## Rodada 2 — Superficies: 6 apps vs 2 PWA + web

### Objetivo

Cuántos artefactos instala o marca el usuario vs un solo producto con roles.

### Posturas

| Modelo | Superficies |
| --- | --- |
| **6 apps nativas** | Residente, Portería, Staff, Admin copropiedad, Director multi-PH, Contador |
| **2 PWA + web** | PWA “Campo” (portería + staff con rol), PWA “Residente”; **web** para admin, director y contador |

### Crítica (6 apps)

- Seis íconos en home = seis releases, seis reviews App Store, seis cadenas de actualización → equipo pequeño **muere en mantenimiento**.
- Portería y staff comparten dispositivo compartido en mostrador; dos apps = confusión y logout cruzado.
- Director y Admin PH en apps separadas duplican widgets con 80 % overlap.

### Crítica (2 PWA + web)

- PWA en iOS: push y “Add to Home” peor que Android; portería exige **capacitación** (“ábralo en Chrome, no en Safari” si no hay wrapper).
- Una PWA “Campo” mezcla permisos: error de UX si staff ve botón de “autorizar visitante” sin RBAC estricto.
- Web en móvil para admin urgente (apagar PQRS) puede sentirse “second class”.

### Decisión provisional

**2 PWA + 1 web responsive** para MVP demo; evaluar **Capacitor wrapper único** (“GestiaPH Campo”) solo si clientes piloto exigen icono en tienda.

```mermaid
flowchart LR
  subgraph clientes [Cliente]
    RES[PWA Residente]
    CAM[PWA Campo: portería + staff]
    WEB[Web: admin PH + director + contador]
  end
  subgraph core [GestiaPH]
    API[apps/api]
  end
  RES --> API
  CAM --> API
  WEB --> API
```

**Criterio de reapertura:** si NPS portería &lt; 40 por “no es app de verdad”, un solo binario Capacitor con **deep links por rol**, no seis apps.

---

## Rodada 3 — Dashboard Director vs Admin PH (widgets)

### Objetivo

Separar vista **multi-copropiedad** (empresa administradora) de vista **una copropiedad** (administrador en sitio o delegado).

### Posturas

| Widget | Director | Admin PH |
| --- | --- | --- |
| Salud cartera agregada | Sí | Solo su copropiedad |
| PQRS vencidos / SLA | Ranking por conjunto | Cola asignable |
| Incidentes portería hoy | Conteo multi-sede | Bitácora en vivo |
| Ocupación zonas comunes | Opcional | Calendario del día |
| MQTT alertas | Mapa de sedes | Puertas de su conjunto |

### Crítica

- **Un solo dashboard con toggle “todas mis copropiedades”** tenta al Admin PH a ver datos de otros conjuntos si RBAC falla — riesgo reputación y legal.
- **Duplicar 100 % widgets** en dos rutas duplica deuda; hace falta **capa de composición** (misma tarjeta, distinto `scope`: `tenant` vs `portfolio`).
- Director quiere **export CFO**; Admin PH quiere **acción** (reasignar PQRS). Mezclar en una tarjeta “PQRS” sin CTA claros frustra a ambos.
- Widget IoT sin hardware en demo = humo; mostrar **estado simulado** etiquetado “demo”.

### Decisión provisional

- Rutas: `/director` (portfolio) y `/admin` (single `coproperty_id`).
- Widgets compartidos con parámetro de ámbito; **no** mezclar ámbitos en una pantalla.
- MVP demo Director: **3 tarjetas** — cartera agregada (% mora), PQRS críticos por sede, resumen portería 24 h.
- MVP demo Admin: **4 tarjetas** — visitantes esperados, PQRS abiertos, próxima reserva zona común, aviso reciente.

```mermaid
flowchart TB
  subgraph widgets [Componentes UI]
    W1[Tarjeta cartera]
    W2[Tarjeta PQRS]
    W3[Tarjeta portería]
  end
  subgraph scopes [Ámbito]
    P[portfolio_id]
    T[coproperty_id]
  end
  P --> W1
  P --> W2
  T --> W1
  T --> W2
  T --> W3
```

---

## Rodada 4 — App Residente: pagos y visitantes

### Objetivo

Qué hace el residente **sin** convertir la PWA en super-app bancaria.

### Flujos mínimos

1. **Visitante:** precargar visita → QR o nombre en lista → notificación portería.
2. **Pagos:** ver estado de cuenta → pagar cuota → descargar comprobante / paz y salvo futuro.

### Crítica

- **Visitantes:** si el flujo tiene más de 4 pantallas, portería sigue recibiendo llamadas; el residente abandona si exige cédula del visitante con validación DIAN.
- **Pagos en MVP demo:** pasarela real (PSE, tarjeta) retrasa meses; **mock con recibo PDF** es honesto comercialmente si se dice “integración en roadmap”.
- Mezclar “pagar cuota” y “pagar reserva BBQ” sin claridad contable confunde al contador (M13).
- Permisos: **copropietario no residente** debe autorizar visitas sin ser tratado como residente en pagos (distinto titular de unidad).

### Decisión provisional

| Flujo | MVP demo | Producción temprana |
| --- | --- | --- |
| Visitante | CRUD invitación + QR estático renovable | QR dinámico + MQTT opcional |
| Pagos | Solo consulta saldo y historial mock | M9 con pasarela CO + conciliación M8 |

```mermaid
sequenceDiagram
  participant R as Residente PWA
  participant API as API GestiaPH
  participant P as Portería PWA
  R->>API: Crear visita (fecha, nombre)
  API->>P: Lista / push visitantes esperados
  P->>API: Marcar ingreso
  API->>R: Notificación ingreso
```

**Regla copy:** “Invitado” / “visitante”; nunca “huésped” genérico ni términos BR ([glossario](../../product/glossario-es-co.md)).

---

## Rodada 5 — App Portería y Staff: una o dos apps

### Objetivo

Portería (acceso, paquetes, bitácora) vs staff (mantenimiento, limpieza, órdenes).

### Posturas

| Opción | Pros | Contras |
| --- | --- | --- |
| **Dos apps** | Menos ruido en UI portero; permisos simples | Dos instalaciones en el mismo celular del conjunto |
| **Una PWA Campo con roles** | Un login, switch rol con re-auth PIN | Riesgo de sesión staff viendo datos de visitantes |

### Crítica

- En conjuntos pequeños, **la misma persona** hace portería y supervise mantenimiento → dos apps irritan.
- En torres grandes, portería es 24/7 y mantenimiento es diurno; **roles distintos, mismo binario** con RBAC es suficiente si hay **timeout corto** en pantalla de visitantes.
- Staff necesita **fotos y checklist offline**; portería necesita **latencia baja** en listas. Offline divergente en una sola codebase es complejidad real, no cosmética.
- Separar en dos apps **no elimina** el problema offline; solo duplica bundles.

### Decisión provisional

**Una PWA Campo** con:

- Login → selección de rol (si el usuario tiene varios) → shell distinto por rol.
- Portería: lista visitantes, paquetes, botón pánico MQTT (demo).
- Staff: cola M11 simplificada (3 estados: pendiente / en curso / hecho).

```mermaid
stateDiagram-v2
  [*] --> Login
  Login --> ShellPorteria: rol portería
  Login --> ShellStaff: rol staff
  ShellPorteria --> Login: cerrar turno
  ShellStaff --> Login: cerrar turno
```

**Reapertura:** app staff separada solo si offline-first staff bloquea releases de portería más de 2 sprints seguidos.

---

## Rodada 6 — Portal contador: separado o rol

### Objetivo

Siigo y contadores externos: ¿subdominio `contador.gestiaph.co` o pestaña en web admin?

### Posturas

| Separado | Rol en web admin |
| --- | --- |
| Marca confianza (“portal del contador”) | Menos superficie que mantener |
| SSO distinto, permisos solo lectura export | Riesgo de mezclar con operación diaria admin |

### Crítica

- Contador **no es** administrador PH; mezclarlo en el mismo menú genera tickets de “no encuentro el botón Siigo” y fuga de permisos si se reutiliza rol `admin`.
- Portal separado sin usuarios reales en demo = página fantasma; **rol `accountant`** con layout minimal en la misma SPA es más rápido para MVP.
- Export masivo y conciliación M8 requieren **auditoría**; el contador debe ver solo copropiedades explícitamente vinculadas (multi-tenant estricto).
- Prometer “igual que Siigo” en demo sin M13 integrado es **deuda comercial**.

### Decisión provisional

- **MVP demo:** rol `accountant` en web, ruta `/contador`, skin neutra, solo export CSV/PDF de movimientos mock.
- **Producción:** mismo rol; subdominio opcional vía reverse proxy (misma SPA), no segunda codebase.
- **Nunca** compartir credenciales admin PH con contador.

```mermaid
flowchart LR
  subgraph web [Web GestiaPH]
  A[Admin PH]
  D[Director]
  C[Contador /accountant]
  end
  A --> M8
  D --> M14
  C --> M13
```

---

## Rodada 7 — Accesibilidad y copy es-CO

### Objetivo

WCAG pragmático + voz de marca sin brasileñismos ni legalismo incomprensible.

### Checklist crítico

| Tema | Riesgo | Mitigación MVP |
| --- | --- | --- |
| Contraste portería (luz solar) | UI pastel ilegible | Modo alto contraste en PWA Campo |
| Tamaño tactil | Botones &lt; 44px con guantes | Mínimo 48px en acciones portería |
| Lectores de pantalla | Tablas PQRS ilegibles | Filas como cards en móvil |
| Copy | “Condominio”, “taxa”, PT en UI | Linter de copy + [glossario](../../product/glossario-es-co.md) |
| Fechas/moneda | UTC en UI | `America/Bogota`, COP con separador CO |
| Errores API | JSON crudo | Mensajes es-CO orientados a acción |

### Crítica

- “Accesibilidad completa AA en día 1” retrasa P0; **AA en flujos P0** (portería, PQRS crear, login) es negociable.
- IA que redacta avisos en español neutro suena **no colombiano**; plantillas humanas es-CO primero, IA asistida después.
- PDFs (estados de cuenta) con fuentes tiny = quejas de adultos mayores copropietarios — priorizar legibilidad sobre densidad.

### Decisión provisional

- Definición de hecho UX: flujos P0 pasan axe-core sin violaciones **critical/serious** en web; PWA Campo probada en Android gama media + brillo alto.
- Glosario bloqueante en PRs de `apps/web` para strings usuario.

---

## Rodada 8 — Síntesis backlog UX

### Decisiones consolidadas

| # | Tema | Decisión |
| --- | --- | --- |
| 1 | Módulos demo | P0: M1,M2,M3,M5,M6 + lectura M8; P1: M4,M7; P2: M9–M14 |
| 2 | Superficies | 2 PWA (Residente, Campo) + web admin/director/contador |
| 3 | Dashboards | Rutas separadas portfolio vs tenant; widgets parametrizados |
| 4 | Residente | Visitantes completos en demo; pagos consulta primero |
| 5 | Portería/Staff | Una PWA Campo, shells por rol |
| 6 | Contador | Rol `/contador`, no segunda app en MVP |
| 7 | a11y + copy | AA en P0; es-CO obligatorio; COP/Bogotá |

### Backlog UX priorizado (épiques documentales UX-D\*)

| Prioridad | Épica | Entregable demo |
| --- | --- | --- |
| UX-D1 | Onboarding y directorio M1 | Cargar conjunto demo en &lt; 10 min |
| UX-D2 | Portería visitantes M3 | Flujo residente → portería en &lt; 60 s |
| UX-D3 | PQRS radicado M5 | Crear + listar + SLA visual |
| UX-D4 | Comunicaciones M6 | Aviso push/email tras evento portería |
| UX-D5 | Dashboards M14 slice | Admin 4 widgets + Director 3 widgets |
| UX-D6 | PWA Campo roles M3/M11 | Switch portería/staff con PIN |
| UX-D7 | Residente cartera lectura M8 | Estado de cuenta mock coherente |
| UX-D8 | Design system es-CO | Tokens, contraste, glosario en Storybook o equivalente |

```mermaid
gantt
  title Backlog UX MVP demo (orden sugerido)
  dateFormat YYYY-MM-DD
  section P0
  UX-D1 Onboarding M1     :e1, 2026-01-01, 14d
  UX-D2 Visitantes M3     :e2, after e1, 14d
  UX-D3 PQRS M5           :e3, after e2, 10d
  UX-D4 Avisos M6         :e4, after e3, 7d
  section P0 visibilidad
  UX-D5 Dashboards slice  :e5, after e2, 14d
  UX-D6 PWA Campo         :e6, after e2, 14d
  section P1
  UX-D7 Cartera lectura   :e7, after e4, 10d
  UX-D8 Design system     :e8, 2026-01-01, 28d
```

### Riesgos abiertos (escalar a CTO / Legal)

1. Pasarela de pagos y facturación electrónica — dependencia M9/M13 y proveedor CO.
2. Ley 675 — textos de plazo PQRS sin firma jurídica.
3. MQTT en producción — hardware y soporte en sitio no escalable sin partners.

### Próximo paso documental

- [x] Versionar en main: [catalogo-modulos.md](../catalogo-modulos.md), [dashboards-personas.md](../dashboards-personas.md), [jornadas-usuario.md](../jornadas-usuario.md) (reconciliados con este debate; J7–J10 = flujos producto extendidos).
- [x] Hub programa: [README.md](../README.md) + debates CTO/Legal/CFO/CMO/Crítico/Integrações no repo.
- [ ] Prototipos Figma o wireframes por jornada **J1–J6** — **sin** tocar `apps/` hasta cierre mandato CEO (ver pendientes en [jornadas-usuario.md](../jornadas-usuario.md)).
- [ ] Cerrar gate **G-SCOPE** en [critico-consolidado.md](../critico-consolidado.md) tras revisión CEO de [posicionamento-soma](../../product/posicionamento-soma-competidores.md) (doc versionado; gate sigue `abierto`).