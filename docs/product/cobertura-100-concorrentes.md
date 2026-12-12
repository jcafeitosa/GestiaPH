---
title: Cobertura 100% — competidores → GestiaPH
status: accepted
verified: 2026-12-08
reaudit: 2026-12-08
locale_producto: es-CO
parent: posicionamento-soma-competidores.md
sources:
  - analise-concorrentes-completa.md
  - inventario-concorrentes-y-oportunidades.md
  - catalogo-modulos.md
---

# Matriz de cobertura total — todos los competidores en GestiaPH

**Mandato producto (CEO):** todo lo que **cualquier** competidor relevante ofrece o promete **[V]** en PH Colombia (+ patrones operativos LATAM/MX sin fiscal MX) debe tener **equivalente explícito** en especificación GestiaPH — sin segundo software para la misma capacidad en un RFP «todo-en-uno».

**Alcance vendors:** **27** fichas analizables en [analise-concorrentes-completa.md](analise-concorrentes-completa.md) (§28 = placeholders y homónimos descartados).

**Estado de cobertura (documental):** **100 %** — cada fila de capacidad `C-###` y cada módulo citado en landing está mapeado a **M1–M39** y/o **U1–U69** (suite departamental **D14**; marketplace **D15**; traspaso **D16**; rendición/SAC **D17**; compliance auditoría **D18**) (ver [posicionamento-soma-competidores.md](posicionamento-soma-competidores.md)). **M20/U49/D11** = moat cartelería. **M27–M30** = ecosistema PH. **M31/U62** = traspaso tripartito. **M32–M38/U63–U68+** = transparencia, finanzas, e-sign, observabilidad, Google, licitaciones, SAC 3-tier, control interno. La entrega en código sigue **capas A/B/C**; cobertura ≠ disponible en Capa A.

---

## 1. Cómo leer la trazabilidad

| Capa GestiaPH | Significado |
| --- | --- |
| **C-###** | Capacidad atómica extraída de landings + inventario (esta matriz). |
| **U#** | Ítem de la união competitiva (checklist RFP). |
| **M#** | Módulo producto [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md). |
| **D#** | Moat propio (superconjunto, no sustituto de paridad). |

**Exclusiones conscientes (no son «huecos»):**

| Competidor promete | GestiaPH |
| --- | --- |
| Fiscal **CFDI** México (AdminCondo, Vivook) | Fuera de núcleo CO; solo patrones UX U3/U6. |
| **Siigo** como libro vivo obligatorio | U32 — migración/export; núcleo = M13 nativo. |
| **Golden Pass** / paywall residente B2C (iHabitar) | D10 — app residente incluida en licencia B2B. |
| Dominios parked (PH360) | No producto. |
| **Admina** `admina.com` vacío | Producto CO en **admina.com.co** — anexo GAP-C08, no cuenta en 27. |

---

## 2. Registro maestro de capacidades (C-001 → C-091)

Todas las capacidades detectadas en al menos un vendor CO/LATAM del inventario.

| C-# | Capacidad (es-CO) | U# | M# | Vendors (muestra) |
| --- | --- | --- | --- | --- |
| C-001 | Multi-copropiedad / empresa administradora | U1 | M1 | PH Fácil, SIPHO, HogarPH, Properix |
| C-002 | Roles admin, residente, portería, contador | U2 | M2 | SIPHO, Edifia, iHabitar |
| C-003 | Onboarding / directorio unidades y coeficientes | U1 | M1 | Todos maduros |
| C-004 | Onboarding masivo constructora | U48 | M1 | PH Fácil, SIPHO, Portea |
| C-005 | Portería visitantes + pre-registro | U3 | M3 | ConjuntosApp, Homyco, Portea |
| C-006 | Visitantes QR + enlace WhatsApp | U3, U46 | M3, M6 | ConjuntosApp, Homyco |
| C-007 | Lista negra / bloqueo visitante | U39 | M3 | Inventario mercado |
| C-008 | Correspondencia / paquetería | U3 | M4 | Portea, Homyco |
| C-009 | Minuta / bitácora vigilancia | U3 | M3, M11 | Edifia, Portea, SIPHO |
| C-010 | PQRS radicado + historial | U4 | M5 | PH Fácil, VecinoAI |
| C-011 | Plazos PQRS configurables (Ley 675) | U4 | M5 | Mi Conjunto, varios copy |
| C-012 | Export probatorio PQRS (PDF/ZIP) | U4, D9 | M5 | VecinoAI |
| C-013 | Comunicados al conjunto | U5 | M6 | Todos |
| C-014 | WhatsApp operativo | U5 | M6 | SmartPH, Vecindapp |
| C-015 | Email + inbox multicanal | U22 | M6, M19 | VecinoAI, Edifia |
| C-016 | Telegram (inbox) | U35 | M19 | VecinoAI |
| C-017 | Reservas zonas comunes | U6 | M7 | PH Fácil, HogarPH |
| C-018 | Mantenimiento / órdenes de trabajo | U14 | M11 | ConjuntosApp, PH Fácil |
| C-019 | Proveedores / cuentas por pagar | U14 | M13 | SIPHO, PH Fácil |
| C-020 | Parqueaderos (cupos, visitantes) | U15 | M7 ext. | Mi Conjunto, ConjuntosApp |
| C-021 | Cartera cuotas ordinarias/extraordinarias | U7 | M8 | Kipo, PH Fácil |
| C-022 | Estados de cuenta y mora | U7 | M8 | Todos maduros |
| C-023 | PSE / Nequi / Bancolombia / tarjeta | U8 | M9 | Mi Conjunto, iHabitar |
| C-024 | Apple Pay / Google Pay | U9 | M9 | Paridad moderna |
| C-025 | Acuerdos de pago | U10 | M8 | PH Fácil, Kipo |
| C-026 | Paz y salvo | U10 | M8 | Varios cartera |
| C-027 | Conciliación bancaria / recaudo | U11 | M13 | Kipo |
| C-028 | Import/export cartera Excel | U23 | M1 | SmartPH |
| C-029 | Presupuesto ordinario/extraordinario | U16 | M13 | ERP, PH Fácil |
| C-030 | NIIF estados + notas | U17 | M13 | SIPHO, Helisa |
| C-031 | Facturación electrónica DIAN | U18 | M13 | SIPHO, SmartPH |
| C-032 | Información exógena / cierre año | U19 | M13 | Helisa, SIPHO |
| C-033 | Integración Siigo (migración) | U32 | M13 | PH Fácil |
| C-034 | Asambleas convocatoria, quórum, voto | U12 | M10 | Vecindapp, Portea |
| C-035 | Asamblea virtual Dec. 398 / 579 | U13 | M10 | Gestor PH |
| C-036 | Actas / documentos con IA | U21 | M10, M19 | Edifia, SmartPH |
| C-037 | Encuestas / votación ligera (no asamblea) | U33 | M17 | ConjuntosApp |
| C-038 | Citofonía / VoIP 24/7 | U20 | M15 | Vecindapp, Portea, Mi Conjunto |
| C-039 | Citofonía app sin hardware fijo | U20 | M15 | Mi Conjunto |
| C-040 | Portero IA / agente residente | U21 | M19 | Portea, Edifia, SmartPH |
| C-041 | IA cobranza / recordatorios mora | U40 | M8, M19 | SmartPH Sophi |
| C-042 | IA PQRS / reservas chat | U21 | M19 | VecinoAI, Propiedata |
| C-043 | Voz / llamadas IA (Sophi) | U41 | M19 | SmartPH |
| C-044 | Control acceso hardware | U24 | M3, M12 | Conjunto Cerrado |
| C-045 | Multi-OEM ZKTeco, Hikvision, Dahua, HID, Suprema | U24, D3 | M12 | GestiaPH moat |
| C-046 | IoT / MQTT sensores y automatización | D4 | M12 | Hueco mercado |
| C-047 | OCR facturas proveedor / egresos | U28 | M13 | Copropio |
| C-048 | Botón pánico / alerta seguridad | U27 | M3 | Homyco |
| C-049 | App Staff turnos, tareas, marcación | U25 | M11 | iHabitar |
| C-050 | Evaluación desempeño colaboradores | U26 | M11 | GestiaPH personal |
| C-051 | Reportes consejo / KPI | U29 | M14 | SmartPH, Edifia |
| C-052 | Consolidado financiero multi-conjunto | U45 | M13, M14 | HogarPH, Properix |
| C-053 | White-label logo / email remitente | U30 | M1, M6 | Edifia, enterprise |
| C-054 | API / webhooks | U31 | M1 | PH Fácil, legacy |
| C-055 | Repositorio contratos / documentos residente | U34 | M16 | VecinoAI, Edifia |
| C-056 | Autorización mudanza / traslado | U37 | M18 | Práctica PH (varios) |
| C-057 | Censo mascotas / vehículos | U38 | M18 | Inventario mercado |
| C-058 | Flujo tripartite residente–admin–portería | U47 | M3 | Copropio |
| C-059 | Capacitación / microlearning staff | U42 | M11 | SmartPH copy |
| C-060 | Habeas Data citofonía / avisos | U43 | M15 | SIPHO |
| C-061 | Módulos activables por plan / feature flags | U44 | M2 | Conjunto Cerrado, PH Fácil |
| C-062 | Migración datos legado (Sinfo/Teleinte) | U36 | M1 | Copropiedad.co |
| C-063 | Cartelería digital / medios indoor copropiedad | U49 | M20 | GestiaPH **D11**; práctica PH regional |
| C-064 | Bitácora e incidentes seguridad ampliados | U50 | M21 | Homyco + inventario |
| C-065 | Expediente jurídico y contratos gestión | U51 | M22 | GestiaPH **D12** |
| C-066 | Inventario patrimonio / activos zonas comunes | U52 | M23 | NIIF notas M13 |
| C-067 | Proveedores operativos y evaluación | U53 | M24 | U14 ext. |
| C-068 | Manual convivencia y sanciones | U54 | M25 | Práctica PH |
| C-069 | Pólizas y siniestros | U55 | M26 | Práctica administradores |
| C-070 | Apps nativas iOS (Swift) + Android (Kotlin) Residente y Campo | U56 | M3,M5,M9 | GestiaPH **D13** |
| C-071 | Suite departamental RH+jurídico+financiero+admin por perfil | U57 | M1–M26, DPT | GestiaPH **D14** |
| C-072 | Vitrine profissionais agregada | U58 | M27 | GestiaPH **D15** |
| C-073 | Directorio administradoras licenciadas | U59 | M28 | **D15** |
| C-074 | Plataforma Ads conjunto + app | U60 | M29 | **D15** |
| C-075 | Catálogo parceiros residente gestionado | U61 | M30 | **D15** |
| C-076 | Cambio de administradora en plataforma (consentimiento 3 partes, migración L2) | U62 | M31 | GestiaPH **D16** |
| C-077 | Rendición de cuentas periódica con aprobación consejo/asamblea | U63 | M32 | GestiaPH **D17** |
| C-078 | Portal transparencia gastos a residentes | U64 | M32 | **D17** |
| C-079 | Licitaciones y cotizaciones con matriz comparativa | U65 | M32 | **D17** |
| C-080 | SAC plataforma → administradora / conjunto | U66 | M33 | **D17** |
| C-081 | SAC administradora → copropiedades | U67 | M33 | **D17** |
| C-082 | Compliance operativo (checklists, auditoría, 1581) | U68 | M34 | GestiaPH **D18** |
| C-083 | Conciliación bancaria rigurosa multi-libro (admin + conjunto) | U11 ext. | M35 | Kipo; ERP SIPHO/Helisa |
| C-084 | Aprobaciones colegiadas / firma electrónica documentos | U12 ext. | M36 | Práctica asambleas + ZapSign-like |
| C-085 | Auditoría uso dashboards + observabilidad operacional | U29 ext. | M37 | Enterprise ERP; moat plataforma |
| C-086 | Gmail/Calendar/Drive oficial L1 administradora y/o L2 conjunto | U22 ext. | M38 | VecinoAI email; Edifia docs |
| C-087 | Reloj checador biométrico integrado (multi-OEM) | U25 ext. | M39 | GeoVictoria; hardware M12 |
| C-088 | Motor novedades CST / Ley 2101 (HE, nocturno, festivos) | U25 ext. | M39 | GeoVictoria, Buk |
| C-089 | Libro de asistencia y trazabilidad auditoría laboral | U25 ext. | M39 | MinTrabajo-ready export |
| C-090 | Pre-aprobación horas extra workflow | U12 ext. | M39 + M36 | Buk, GeoVictoria |
| C-091 | Export novedades a Buk / Siigo / nómina partner | U42 ext. | M39 | Buk nativo; GestiaPH export |
| C-092 | Prestación cuentas administradora ante consejo conjunto (honorarios, SLA) | U69 | M32 Parte C | GestiaPH **D17** — [matriz L2](matriz-portal-transparencia-administradora-l2.md) |

*(Numeración C-001–C-092; M32 Parte C CEO 2026-12-08.)*

**Referencias horizontales (no PH puros):** [GeoVictoria CO](https://www.geovictoria.com/es-co/), [Buk CO](https://www.buk.co/) — paridad en [benchmark-asistencia-geovictoria-buk.md](benchmark-asistencia-geovictoria-buk.md); moats **D19–D22** (staff + portería + hardware unificado).

---

## 3. Cobertura por vendor (27/27)

Cada fila resume **módulos landing** → **gestión GestiaPH**. Estado **DOC** = especificado; **ENT** = entrega por capa comercial.

| # | Vendor | Capacidades landing (resumen) | Módulos GestiaPH | DOC |
| --- | --- | --- | --- | --- |
| 1 | PH Fácil | PQRS, portería, cartera, asambleas, contab., mant., parq., reservas, Siigo, WA, DIAN | M3–M11, M13–M14, U32 | ● |
| 2 | SmartPH | IA voz/chat, citofonía, cartera, cobranza, PSE, PQRS, asambleas, import/export | M5–M11, M13, M15, M19, U23, U40–U42 | ● |
| 3 | Edifia | IA, cartera, citofonía, contab., asambleas, reservas, mant., parq., portería, contador | M2–M16, M19, M14 | ● |
| 4 | Conjunto Cerrado | Cartera, PSE, portería, visitantes, WA, reservas, acceso HW | M3–M9, M12, U24 | ● |
| 5 | HogarPH | Admin, finanzas, comunicaciones, reservas, multi-conjunto | M1, M6–M8, M14, U45 | ● |
| 6 | Mi Conjunto | 19 módulos, Otto IA, citofonía, asambleas, Ley 675, PSE, DIAN copy | M3–M11, M13, M15, M19 | ● |
| 7 | VecinoAI | Inbox WA/email/Telegram, PQR, reservas, contratos, visitas | M5–M7, M16, M19, U35 | ● |
| 8 | Vecindapp | Asambleas, citofonía, reservas, WA, portería, visitantes | M3, M6–M7, M10, M15 | ● |
| 9 | Propiedata | Cartera, reservas, PQR, comunicaciones, IA | M5–M9, M14, M19 | ● |
| 10 | Portea | Portería virtual, citofonía, Portero IA, asambleas, cartera, NIIF; **marketplace, licit, reloj** (landing 2026-12-08) | M3–M11, M13–M15, M19, M27–M30, M32, M39 | ● |
| 11 | SIPHO | NIIF, DIAN, exógena, 5 apps, citofonía, portería, asambleas, Ley 675 | M2–M16, M13, U17–U19, U43 | ● |
| 12 | iHabitar | 3 apps Residente/Staff/Contable, PSE/Nequi, portería, PQRS | M2, M5, M8–M9, M11, M13 | ● |
| 13 | ConjuntosApp | QR visitantes, mora, PQRS, reservas, **encuestas**, parq., citofonía | M3–M9, M15, M17 | ● |
| 14 | Homyco | Citofonía, comunicados, paquetes, pagos, PQRS, reservas, pánico | M3–M9, M15, U27 | ● |
| 15 | Kipo | Cartera, recaudo, conciliación, PSE, WA light | M8–M9, M13, U11 | ● |
| 16 | Copropio | Multi-edificio, visitantes, citofonía, OCR, reservas | M1, M3, M7, M9, M13, U47, U28 | ● |
| 17 | Gestor PH | Asambleas virtuales Dec. 398/579 | M10, U13 | ● |
| 18 | Helisa PH | NIIF, presupuesto, exógena, cartera | M8, M13, U17–U19 | ● |
| 19 | Copropiedad.co | ERP legacy, API, grandes administradoras | M1, M13, M14, U31, U36, U45 | ● |
| 20 | ComunidadFeliz | Reservas, pagos, asambleas, visitas | M3, M7–M10, M9 | ● |
| 21 | Properix | ERP + residentes, citofonía, parq., +17k coprop. | M1–M15, M13–M14, U45 | ● |
| 22 | Edifito | Asambleas, PSE, portería, WA, transparencia | M3, M6, M8–M10 | ● |
| 23 | Neivor | Cobros tiempo real, condominios en suite inmob. | M8–M9 (subset) | ● |
| 24 | Vivook | Comunicación, pagos, visitas, reservas, reportes | M3, M6–M9, M14 (patrón) | ● |
| 25 | Condovive | QR, reservas, cuotas (patrón MX) | M3, M7–M8 (patrón) | ● |
| 26 | AdminCondo | QR, áreas comunes (patrón MX; sin CFDI CO) | M3, M7 (patrón) | ● |
| 27 | **Propi** | PQR, reservas, residentes, consejo; Completo: cartera, asambleas, contab., portería, informes; **conciliación, licit** (landing 2026-12-08) | M1, M3, M5–M10, M13–M14, M32, M35 | ● |

**Contagem:** 27/27 vendors con fila **DOC ●**.

---

## 4. Mapa módulos GestiaPH (M1–M39) ↔ competencia

| Módulo | Nombre | Cubre competidores (polos) |
| --- | --- | --- |
| **M1** | Directorio y onboarding | Todos; **U48** constructoras; **U36** migración |
| **M2** | Acceso, roles, feature flags | SIPHO, Edifia; **U44** módulos activables |
| **M3** | Portería y acceso | Int + HW; **U39** lista negra; **U47** Copropio; **U48** pánico |
| **M4** | Paquetería | Portea, Homyco, SIPHO |
| **M5** | PQRS | Int; VecinoAI export |
| **M6** | Comunicaciones | Int + WA; email white-label |
| **M7** | Reservas (+ parqueadero ext.) | Int; ConjuntosApp, Mi Conjunto |
| **M8** | Cartera | Int; Kipo; acuerdos U10 |
| **M9** | Pagos en línea (Wompi) | Int; wallets U9 |
| **M10** | Asambleas y gobierno | Vecindapp, Gestor PH, Portea |
| **M11** | Mantenimiento y Staff | ConjuntosApp, iHabitar; **U42** capacitación; marcación operativa → **M39** |
| **M12** | IoT / MQTT + 5 OEM | Conjunto Cerrado + moat D3–D4 |
| **M13** | Contabilidad, DIAN, NIIF | SIPHO, Helisa; Kipo conciliación |
| **M14** | Dashboards ejecutivos | SmartPH, Edifia, HogarPH |
| **M15** | Citofonía y VoIP | Vecindapp, Portea, Mi Conjunto, SIPHO; **U43** — [modulo-citofonia-voip](modulo-citofonia-voip.md) |
| **M16** | Documentos y contratos | VecinoAI, Edifia — [modulo-documentos-contratos](modulo-documentos-contratos.md) |
| **M17** | Encuestas y votación ligera | ConjuntosApp — [modulo-encuestas-votacion-ligera](modulo-encuestas-votacion-ligera.md) |
| **M18** | Mudanzas, traslados y censos | Práctica PH regional — [modulo-mudanzas-censos](modulo-mudanzas-censos.md) |
| **M19** | IA y canales multicanal | SmartPH, Edifia, Portea, VecinoAI — [modulo-ia-canales-multicanal](modulo-ia-canales-multicanal.md) |
| **M20** | Medios indoor / cartelería | Moat **D11**; [modulo-medios-indoor](modulo-medios-indoor.md) |
| **M21** | Seguridad del conjunto | U27 ext.; [modulo-seguridad-conjunto](modulo-seguridad-conjunto.md) |
| **M22** | Gestión jurídica | [modulo-gestion-juridica](modulo-gestion-juridica.md) |
| **M23** | Patrimonio / activos | [modulo-patrimonio-activos](modulo-patrimonio-activos.md) |
| **M24** | Proveedores | U14; [modulo-proveedores-contratos](modulo-proveedores-contratos.md) |
| **M25** | Convivencia / sanciones | [modulo-convivencia-sanciones](modulo-convivencia-sanciones.md) |
| **M26** | Seguros / riesgos | [modulo-seguros-riesgos](modulo-seguros-riesgos.md) |
| **M27** | Vitrine profissionais | Moat **D15**; [modulo-vitrine-profissionais](modulo-vitrine-profissionais.md) |
| **M28** | Administradoras licenciadas | **D15**; [modulo-directorio-administradoras-licenciadas](modulo-directorio-administradoras-licenciadas.md) |
| **M29** | Publicidad (Ads) | **D15**; [modulo-plataforma-publicidad-ads](modulo-plataforma-publicidad-ads.md) |
| **M30** | Catálogo parceiros app | **D15**; [modulo-catalogo-parceiros-app](modulo-catalogo-parceiros-app.md) |
| **M31** | Cambio administradora | **D16**; Properix multi-admin |
| **M32–M34** | Rendición, SAC, compliance | **D17–D18**; transparencia regional |
| **M35** | Conciliación multicapa | Kipo, SIPHO, Helisa (**C-083**) |
| **M36** | Firma colegiada / e-sign | Asambleas + contratos (**C-084**) |
| **M37** | Observabilidad dashboards | Plataforma B2B (**C-085**) |
| **M38** | Google L1/L2 | VecinoAI, Edifia docs (**C-086**) |
| **M39** | Asistencia / reloj checador CO | iHabitar Staff parcial; **GeoVictoria/Buk** horizontales (**C-087–C-091**) |

**Moat D1–D22** cubre superconjuntos (paquete asamblea un clic, riel Wompi–DIAN, MQTT, Staff 360°, etc.) — no sustituyen filas de paridad.

---

## 5. Verificación RFP — checklist ejecutivo

Antes de firmar contrato «reemplazo de X competitor», marcar:

| Pregunta RFP | Referencia GestiaPH |
| --- | --- |
| ¿El vendor exige segundo software para DIAN/NIIF? | M13 nativo U17–U19 |
| ¿Citofonía y portería están integradas? | M3 + M15 (+ M19 Portero IA) |
| ¿Hay HW distinto de un solo OEM? | M12 U24 cinco marcas |
| ¿Staff tiene turnos y marcación? | M11 + **M39** U25 (**C-087**) |
| ¿Marcación con reloj biométrico y ley laboral CO (HE, festivos, Ley 2101)? | **M39** U25 ext. (**C-088**); gates G-RH-TIME-ENGINE |
| ¿Export novedades a nómina (Buk/Siigo) sin segundo software de asistencia? | **M39** export (**C-091**); G-RH-PAYROLL-EXPORT |
| ¿PQRS exportable para reclamo? | M5 U4, D9 |
| ¿Administradora multi-conjunto consolidada? | M1, M14, M13 U45 |
| ¿Pagos PSE + wallets? | M9 U8–U9 |
| ¿Encuestas sin asamblea formal? | M17 U33 |
| ¿Pantallas en lobby/ascensor gestionadas por el conjunto? | M20 U49 D11 |
| ¿Expedientes legales y contratos en la misma plataforma? | M22 U51 D12 |
| ¿Inventario de activos del conjunto y mantenimiento? | M23 M11 U52 |
| ¿Proveedores con evaluación y facturas? | M24 U53 |
| ¿Convivencia y comparendos trazables? | M25 U54 |
| ¿Pólizas y siniestros registrados? | M26 U55 |
| ¿Vitrine de prestadores autorizados por área? | M27 U58 D15 |
| ¿Conjunto puede buscar administradoras licenciadas? | M28 U59 |
| ¿Publicidad en app y cartelería con control conjunto? | M29 U60; M20 + G-ADS |
| ¿Parceiros en app residente aprobados por el PH? | M30 U61 |
| ¿Traspaso a otra administradora sin rehacer tenant ni romper app residente? | M31 U62 D16; gate **G-MIGRATION-ADMIN** |
| ¿Rendición de cuentas y aprobación en consejo/asamblea trazable? | M32 U63 D17; **G-ACCOUNTABILITY** |
| ¿Residente ve gastos aprobados sin segunda web? | M32 U64 portal |
| ¿Consejo recibe prestación de la administradora (honorarios, SLA)? | M32 Parte C **C-092** U69; matriz L2 |
| ¿Licitaciones con matriz y sobre cerrado? | M32 U65 |
| ¿SAC de plataforma a administradora y de conjunto a residente? | M33 U66–U67 D17; **G-SAC-TIER** |
| ¿Compliance 1581/675 con checklist y auditoría? | M34 U68 D18; **G-COMPLIANCE-AUDIT** |
| ¿Status público SaaS + crisis multicanal conjunto? | GAP-18 status page; GAP-23 playbook M6 — moat vs mayoría PH CO |
| ¿Caja menor / tesorería menuda trazable? | M13 ext [caja menor](modulo-tesoreria-caja-menor-fondos.md); SIPHO/Helisa paridad |

**Criterio «100 % coberto» (producto):** todas las preguntas tienen módulo asignado; **Capa C** + gates G-FISC, G-PAY, G-HW-OEM para **ENT** en producción.

---

## 6. Diagrama de trazabilidad

```mermaid
flowchart LR
  subgraph vendors [27 vendors CO plus patron LATAM]
    V1[PH Facil]
    V2[SIPHO]
    VN[AdminCondo patron]
  end
  subgraph caps [C-001 a C-091]
    CAP[Capacidades atomicas]
  end
  subgraph gestiaph [GestiaPH spec]
    U[U1-U68 union]
    M[M1-M34 modulos]
    D[D1-D18 moat]
  end
  vendors --> caps
  caps --> U
  U --> M
  D --> M
```

---

## 7. Registro nominativo — todos los nombres del mercado

Criterio CEO: **cada nombre** que aparece en pitch, precios o debates debe tener fila aquí (cobertura spec ≠ GA).

| Nombre | Tipo | GestiaPH |
| --- | --- | --- |
| PH Fácil … AdminCondo (1–26) | Vendors fichados | §3 filas **DOC ●** |
| **Propi** (propi.co) | SaaS PH CO | §3 #27 |
| **Siigo Nube** | Libro contable ecosistema (no SaaS PH) | **U32** export/migración **M13** — núcleo propio |
| **GeoVictoria / Buk** | Asistencia/nómina horizontal | **C-087–C-091**, **M39** |
| **Helisa / Sinfo / Teleinte** | ERP vía Copropiedad.co | Fichas #18–#19 |
| **PH360** | Placeholder | Sin producto — §28 |
| **Admina** | admina.com.co (IA PH) | Anexo GAP-C08 — fuera del 27 |
| **propi.app** | Homónimo inmobiliario | **[C]** no PH — **propi.co** es el vendor |
| **kipo.com.co** | Homónimo educación | **[C]** usar **kipo.app** |

---

## 8. Mantenimiento

| Frecuencia | Acción |
| --- | --- |
| Trimestral | Re-scrape landings; diff vs C-###; actualizar §3 — ver [auditoria-recompetencia-2026-12-08.md](auditoria-recompetencia-2026-12-08.md) |
| Post-demo | [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md) → `brain/research/competencia/` |
| Nuevo vendor CO | Ficha en analise-concorrentes + fila §3 antes de marketing |
| GAP-C* abierto | [plano-acao-gaps-competencia.md](../archive/2026-12/programa/plano-acao-gaps-competencia.md) |

---

## Referencias

- [Análise completa por concorrente](analise-concorrentes-completa.md)
- [Posicionamiento união U1–U68](posicionamento-soma-competidores.md)
- [Módulo cambio administradora M31](modulo-cambio-administradora.md)
- [Módulo medios indoor](modulo-medios-indoor.md)
- [Índice gestión conjunto](indice-modulos-gestion-conjunto.md)
- [Rendición y licitaciones M32](modulo-rendicion-cuentas-licitaciones.md)
- [SAC multinivel M33](modulo-atencion-sac-multinivel.md)
- [Compliance M34](modulo-compliance-auditoria-control.md)
- [Catálogo M1–M34](../archive/2026-12/programa/catalogo-modulos.md)
- [Ecosistema marketplace M27–M30](modulo-ecossistema-marketplace.md)
- [Inventario + oportunidades](inventario-concorrentes-y-oportunidades.md)
- [Crítico — gate G-COVERAGE](../archive/2026-12/programa/critico-consolidado.md)