---
title: Auditoría sipho.com.co completa vs GestiaPH
status: accepted
locale: pt-BR
method: scrape HTML 2026-12-08 (home + blog + PDF brochure); sin login sipho.app
parent: investigacao-p0-competencia-documental.md
---

# SIPHO — inventario de sitio vs plataforma GestiaPH

**Pregunta:** ¿GestiaPH tiene (en documentación de producto y roadmap) todo lo que SIPHO publica en su web?

**Alcance web SIPHO:** el dominio **no** es multi-página clásico; es **landing SPA** + artículo SEO + PDF + portal aparte.

| URL | HTTP | Contenido |
| --- | --- | --- |
| [sipho.com.co/](https://sipho.com.co/) | 200 | Home única (secciones Producto, Contabilidad, CC, Módulos, Precios, FAQ, Contacto vía anclas) |
| […/mejores-software-propiedad-horizontal-colombia](https://sipho.com.co/mejores-software-propiedad-horizontal-colombia) | 200 | Comparativa 6 vendors (ago 2026) |
| […/brochure/Sipho_Sistema_Integrado_de_Propiedad_Horizontal.pdf](https://sipho.com.co/brochure/Sipho_Sistema_Integrado_de_Propiedad_Horizontal.pdf) | 200 | Brochure 17 págs. (complemento; texto no extraído en esta pasada) |
| [sipho.app](https://www.sipho.app) | — | Portal **Ingresar** (fuera de alcance login demo) |
| `/precios`, `/modulos`, … | 404 | Rutas no publicadas; contenido vive en la home |

**Fuentes internas GestiaPH:** [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) M1–M40, [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md), fichas M# en `docs/product/`.

---

## 1. Inventario funcional SIPHO (home + blog) **[V]**

### 1.1 Contabilidad y fiscal CO

| # | Capacidad SIPHO (copy público) | GestiaPH M# / C# | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 1 | Contabilidad PH en línea «lista DIAN» | M13, C-030–C-032 | ● [contabilidad](modulo-contabilidad-dian-niif.md) | NO-GO **G-FISC** |
| 2 | NIIF: balance, ER, flujo, presupuesto | M13 fase C3 | ● | NO-GO |
| 3 | Facturación electrónica cuotas | M13 C2, ADR-003 | ● | NO-GO |
| 4 | Exógena **12 formatos** (1001, 1003, 1005–1012, 2275, 2276) | M13 fase C5, C-032, debate CFO | ● (lista en C5) | NO-GO |
| 5 | IVA, retención, **ReteICA** preconfig | M13 impuestos | ◐ detalle ReteICA en roadmap fiscal | NO-GO |
| 6 | CxP + tesorería + egresos | M13, M24 | ● | NO-GO |
| 7 | **OCR/email/foto** facturas proveedor → CxP automático | U28, C-047; RADIAN [dian-radian](../engineering/dian-radian-recepcion-fe.md) C5 | ◐ SIPHO GA; GestiaPH **C5/GAP-12** | NO-GO |
| 8 | Conciliación bancaria automática | M35, C-083 | ● | NO-GO **G-FIN-RECON** |
| 9 | App **Gestión Financiera** contador | M13 roles + app nativas | ● | NO-GO |
| 10 | Paquete estados asamblea «1 clic» + balance firmado | M13 paquete + M10 + M36 | ● | NO-GO **G-LEGAL-ESIGN** |
| 11 | Multi-conjunto misma cuenta email | M1, P-ADM | ● | E0 |

### 1.2 Operación portería y residentes

| # | Capacidad SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 12 | App Residentes iOS/Android: PSE, visitas, paquetería, reservas, asambleas, PQRS, documentos, **Mi vivienda** (personas, vehículos, bicicletas, mascotas) | M3–M10, M16, M18 | ● | E1+ / apps P1 |
| 13 | Botón **SOS / pánico** → vigilante | M21 incidentes + M3 | ● | P1 slice |
| 14 | App Vigilantes: visitantes, paquetería, parqueaderos, vehículos, validar reservas, **cambio turno**, novedades, **tamaño letra** | M3, M4, M11, M7, M39 turnos | ●; a11y letra ◐ **GAP-SIPHO-07** | E1 |
| 15 | PQRS con trazabilidad + **calificación** PQRS/paquetería/reservas por residente | M5 C-010; **GAP-SIPHO-01** | ◐ spec añadido M5 | E1 |
| 16 | Paquetería foto + aviso push | M4, C-008 | ● | E1 ext. |
| 17 | Parqueaderos visitantes y residentes; **cobro** visitante (blog) | M7 ext. U15, C-020 | ● | P1 |
| 18 | Reserva **y pago** zonas comunes en línea | M7 + M8/M9 | ● | P1/P2 |
| 19 | Dashboard KPIs admin (cartera, mora, PQRS) | M14 DB-B | ● | P0 slice |
| 20 | Proveedores / reportes gerenciales | M24, M14 | ● | P2 |

### 1.3 Citofonía (diferencial SIPHO)

| # | Capacidad SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 21 | Llamada **red celular** PSTN; residente **sin app** para contestar; **sin internet**; número oculto Ley 1581 | M15 **Modo C** + U43 C-060; **GAP-SIPHO-03** prioridad comercial CO | ● [citofonía](modulo-citofonia-voip.md) | P2 partner |
| 22 | App Citofonía dedicada (portería) | M15 superficie App Campo | ◐ | P2 |
| 23 | Hardware opcional celular portería (~$500k) | Hardware no core; M12 OEM | ○ | — |

### 1.4 Asambleas y gobierno

| # | Capacidad SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 24 | Quórum en vivo, voto coeficiente, poderes, acta automática | M10, C-034 | ● | E6 **G-LEGAL-ASM** |
| 25 | SIPHO **no graba** asamblea (solo herramienta) | M10 disclaimers | ● | — |

### 1.5 Pagos y medios

| # | SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 26 | PSE (costo propietario), Nequi, Daviplata, tarjetas, recurrente | M9 Wompi D1, ADR-002 | ● | **G-PAY** |
| 27 | Visa/MC/Amex logos marketing | M9 | ● | G-PAY |

### 1.6 Centros comerciales

| # | SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 28 | Misma stack PH: coeficientes locales, parqueaderos CC, portería comercial | P-OTR [centro comercial](modulo-copropiedad-mixta-centro-comercial.md) | ● | P2 |

### 1.7 Plataforma y servicio

| # | SIPHO | GestiaPH | Doc | Impl. |
| --- | --- | --- | --- | --- |
| 29 | 5 apps nativas (Admin, Residente, Citofonía, Portería, Financiera) | [apps nativas](modulo-apps-moviles-nativas.md) | ● | P1 |
| 30 | Azure 99,9 %, Microsoft Partner | Infra propia (stack-catalog) | ◐ | Ops |
| 31 | Soporte WA ilimitado, capacitación, 10 días prueba, sin permanencia | M33 SAC L0; comercial | ◐ ≠ SLA producto | Ops |
| 32 | Ley 675 + 1581 en copy | M34, U43, mercado | ● | Transversal |
| 33 | Analítica / reportes | M14, M37 observabilidad | ● | P2 |
| 34 | Migración de software anterior (blog) | M1 U36, M31, Siigo U32 | ● | P2 |

### 1.8 Precios públicos SIPHO **[V]** (≤20 inmuebles)

| Plan | Desde COP/mes | GestiaPH |
| --- | --- | --- |
| Citofonía + App Residentes | $70.000 | Benchmark [competencia-precios-publicos.md](competencia-precios-publicos.md); modelo comercial propio TCO |
| Contabilidad + App Residentes | $60.000 | idem |
| Todo incluido (5 apps + contab.) | $95.000 | idem |

---

## 2. Blog comparativo (claims extra)

| Claim SIPHO en blog | GestiaPH |
| --- | --- |
| Parqueaderos con **cobro automático** a visitantes | U15 M7 ext. — validar flujo cobro automático en demo SIPHO **GAP-C01** |
| «Todo conectado a la misma contabilidad» | Moat diseño M13+M3…M8 event bus — blueprint |
| Vecindapp / CF / Propiedata / Kipo / Helisa como alternativas | [analise-concorrentes-completa.md](analise-concorrentes-completa.md) |

---

## 3. Veredicto ejecutivo

### 3.1 ¿Tenemos **todo** en documentación?

| Área | Cobertura doc GestiaPH vs SIPHO web |
| --- | --- |
| Fiscal CO (NIIF, FE, exógena, conciliación) | **● ~95 %** — paridad explícita M13/M35; OCR proveedor y ReteICA detalle en **C5** / impuestos |
| Operación (portería, apps, PQRS, paquetería, reservas, asambleas) | **●** |
| Citofonía PSTN sin app residente | **◐** Modo C documentado; **no** es MVP default (SIPHO sí lo vende como eje) |
| Calificación servicios por residente | **◐** **GAP-SIPHO-01** cerrado en spec M5 |
| Centros comerciales | **●** P-OTR |
| Marketplace, IA Portero, IoT multi-OEM, RH reloj, SAC 3 niveles, traspaso admin, Sign nativo, Google Workspace | **GestiaPH > SIPHO** (SIPHO no publica) |

**Respuesta:** en **planejamento documental**, GestiaPH **cubre o supera** el catálogo público SIPHO, con **4 lacunas doc menores** (tabla §4) ya con owner M#.

### 3.2 ¿Tenemos todo **implementado**?

**No.** SIPHO es producto **GA** en mercado. GestiaPH permanece **doc + gates** (crítico **NO-GO código** salvo autorización gate 4). Paridad real vs SIPHO exige **G-FISC**, **G-PAY**, apps nativas y **M15 Modo C** en producción.

---

## 4. Lacunas documentales (cerrar en producto)

| ID | SIPHO | Acción GestiaPH | Estado |
| --- | --- | --- | --- |
| **GAP-SIPHO-01** | Calificar PQRS, paquetería, reservas | § en [mercado-inicial-colombia.md](mercado-inicial-colombia.md) PQRS + encuesta ligera M17 | cerrado doc 2026-12-08 |
| **GAP-SIPHO-02** | Ingesta facturas proveedor email/OCR | Aliado a **C5** + [RADIAN](../engineering/dian-radian-recepcion-fe.md); no prometer GA antes de spike | abierto fase C5 |
| **GAP-SIPHO-03** | Citofonía celular sin internet / sin app residente | M15 Modo **C** como **oferta CO** recomendada vs VoIP app | cerrado doc 2026-12-08 |
| **GAP-SIPHO-04** | Lista 12 formatos exógena en marketing | Enumerar target en M13 fase C5 | cerrado doc 2026-12-08 |
| **GAP-SIPHO-05** | ReteICA matrices | Fila en M13 impuestos | cerrado doc 2026-12-08 |
| **GAP-SIPHO-06** | Demo login validar profundidad real | P0 runbook + [investigacao-p0](investigacao-p0-competencia-documental.md) | humano **GAP-C01** |
| **GAP-SIPHO-07** | Accesibilidad tamaño letra app vigilante | Requisito App Campo en [apps nativas](modulo-apps-moviles-nativas.md) | cerrado doc 2026-12-08 |

---

## 5. Donde GestiaPH **supera** SIPHO (no exigido por su web)

| Capacidad | Módulos |
| --- | --- |
| MQTT / 5 OEM acceso | M12, ADR-004 |
| Traspaso administradora tripartito | M31 |
| Marketplace, ads, vitrine profissionais | M27–M30 |
| Rendición, licitaciones, portal transparencia | M32 |
| SAC L0–L2 + compliance 1581 auditable | M33, M34 |
| Conciliación multicapa admin+conjunto+plataforma | M35 |
| Firma electrónica nativa (GestiaPH Sign) | M36 |
| Asistencia laboral CO + reloj ZKTeco/Hik/Dahua | M39 |
| Google Workspace por ámbito | M38 |
| Agent OS / escritorio | M40, M42 |

---

## 6. Próximo paso

1. **Demo SIPHO** (contador + portería): confirmar OCR CxP, exógena en vivo, conciliación cierre, citofonía PSTN.
2. **Priorizar gate 4** en orden **E0→E1→E3→E4** si objetivo es paridad operativa+fiscal vs SIPHO en 12–18 meses.
3. **Battlecard:** [battlecards § SIPHO](battlecards-competencia-es-co.md) — moat MQTT + M31 + M32; no guerra solo precio $95k/mes.

---

## Referencias

- [Investigação P0 SIPHO](investigacao-p0-competencia-documental.md)
- [Análise §11 SIPHO](analise-concorrentes-completa.md#11-sipho-building-intelligence)
- [GTM es-CO](../archive/2026-12/programa/gtm-es-co.md)