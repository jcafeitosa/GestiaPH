---
title: Investigação P0 — SIPHO, PH Fácil, Propi, Portea (documentação + landing)
status: accepted
locale: pt-BR
method: docs GestiaPH + scrape HTML 2026-12-08 (UA Chrome, sin login)
owners: CEO, CMO, CFO
parent: runbook-demos-competencia-p0-p1.md
---

# P0 — dossier documental completo

**Objetivo:** preparar demo/login sin improvisar — cruzar **fichas canónicas**, **cobertura C/M**, **precios**, **battlecards** y **landing actual**.

**P0 eje runbook:** **F** fiscal DIAN/NIIF · **P** portería/visitas · **C** cartera/conciliación · **A** asambleas · **I** IA/canales (+ citofonía donde aplique).

| # | Vendor | URL canónica | Ficha | Cobertura |
| --- | --- | --- | --- | --- |
| 1 | **SIPHO** | [sipho.com.co](https://sipho.com.co/) | [analise §11](analise-concorrentes-completa.md#11-sipho-building-intelligence) | §3 #11 |
| 2 | **PH Fácil** | [phfacil.com](https://phfacil.com/) | [analise §1](analise-concorrentes-completa.md#1-ph-fácil) | §3 #1 |
| 3 | **Propi** | [propi.co](https://propi.co/) | [analise §27](analise-concorrentes-completa.md#27-propi-co) | §3 #27 |
| 4 | **Portea** | [portea.com.co/…/propiedad-horizontal](https://www.portea.com.co/administrar-propiedad-horizontal/) | [analise §10](analise-concorrentes-completa.md#10-portea) | §3 #10 |

---

## 1. SIPHO — referência fiscal CO + 5 apps

### 1.1 Documentação repo

| Tema | Evidencia interna |
| --- | --- |
| Polo mercado | **ERP + operação** — [posicionamento-soma](posicionamento-soma-competidores.md) §2.1, eixo fiscal alto |
| Capacidades C | **C-030–C-032**, **C-031**, **C-009**, **C-038**, **C-060** — [cobertura-100](cobertura-100-concorrentes.md) |
| Módulos GestiaPH | **M2–M16**, **M13** (núcleo), **M15** citofonía, **M35** conciliación (paridad narrativa) |
| Lacuna vs nós | UX «startup»; **IoT/MQTT** (D3–D4); wallets Apple/Google **[O]** ficha |
| GAP | **GAP-C01** — validar se M13 GestiaPH = mesma profundidade que SIPHO en login |

### 1.2 Landing 2026-12-08 **[V]**

| Bloque | Claims textuales (es-CO) |
| --- | --- |
| **Contabilidad** | «Lista para la DIAN»; NIIF (balance, ER, flujo, presupuesto); **FE** cuotas; **exógena** 12 formatos; **conciliación bancaria automática** |
| **Apps** | Administrador, residentes, contador (**app Gestión Financiera**), vigilancia; «5 apps» en ficha |
| **Portería** | Citofonía + residentes tiempo real; citofonía resistente a caída internet; visitas, paquetería |
| **Asambleas** | Quórum en vivo, voto coeficiente, **acta automática** |
| **Pagos** | PSE (costo al propietario); Nequi, Daviplata, tarjetas, recurrente «listos para activar» |
| **Otros** | Centros comerciales mismo stack PH; Ley 675 en ficha histórica |

**Precios públicos [V]** (home, tramo hasta 20 inmuebles): Citofonía + App Residentes **$70.000/mes**; **Todo incluido (con contabilidad) $95.000/mes**; otros escalones **$60.000–$500.000** en página.

### 1.3 Ejes P0 (landing → matriz)

| Eje | Marca | Notas demo |
| --- | --- | --- |
| **F** | **L** | Más fuerte P0; preguntar habilitación FE por NIT copropiedad |
| **P** | **L** | Visitantes, paquetes, vigilantes |
| **C** | **L** | Conciliación automática copy |
| **A** | **L** | Acta automática |
| **I** | **?** | IA no central en snippet; citofonía **L** |
| **H** | **?** | Sin multi-OEM en copy |
| **R** | **N** | Sin reloj laboral |
| **T** | **N** | Sin licitación landing |
| **M** | **N** | Sin marketplace |

### 1.4 Preguntas demo (CFO + CMO)

1. ¿FE emite por **copropiedad** (NIT PH) o solo administradora?
2. ¿Exógena y cierre NIIF son en-producto o export contador?
3. ¿Conciliación cierra período contable o solo match banco–recaudo?
4. ¿Citofonía es VoIP propio, partner o hardware?
5. ¿API/webhooks para integraciones (C-054)?

### 1.5 GestiaPH — contraste

| SIPHO gana narrativa | GestiaPH moat documentado |
| --- | --- |
| Fiscal 100 % CO maduro | **M13** + **G-FISC** piloto antes de claim |
| 5 apps rol | Dashboards L0–L3 + **RLS** ADR-001 |
| Conciliación | **M35** multicapa (admin + conjunto + plataforma) |
| — | **MQTT / 5 OEM** M12; **M31** traspaso administradora |

---

## 2. PH Fácil — paridad módulos + Siigo

### 2.1 Documentação repo

| Tema | Evidencia |
| --- | --- |
| Posicionamento | **12+ módulos** + **Siigo Nube** — polo IA+citofonía §2.3 |
| C-033 | Integración **Siigo** = **U32** migración GestiaPH, no dependencia obligatoria |
| Inventário | Table stakes 1–8; filas 3–25 operación; **NIIF/DIAN ◐** vs SIPHO |
| Lacuna **[O]** | Fiscal vía Siigo, não núcleo único; IoT fraco |

### 2.2 Landing 2026-12-08 **[V]**

| Módulo / plano | En landing |
| --- | --- |
| **PQRS** | Radicado, asignación, historial (Gratis+ ) |
| **Asambleas** | Convocatoria, votos, actas digitales coeficientes (Básico+) |
| **Cartera** | Cuotas, estados, **integración Siigo Nube** (Básico+) |
| **Portal residente** | PQRS, pagos, documentos, **QR portería** (Empresarial) |
| **Paquetería** | Aviso al residente en portería (Empresarial) |
| **WhatsApp** | Masivos + notificaciones inteligentes (Empresarial) |
| **Constructoras** | Programa entrega proyectos nuevos |

**Precios [V]:** Gratis $0; **$1.000/u/mes** Básico; **$1.500/u/mes** Empresarial (ej. 80u → $80k; 100u → $150k). Promos 6–24 meses gratis en copy.

**Keywords landing:** DIAN, factura, contab, Siigo, Ley 675 — **sin detalle FE nativa** en frases extraídas.

### 2.3 Ejes P0

| Eje | Marca | Notas |
| --- | --- | --- |
| **F** | **L\*** | *Contabilidad + DIAN en marketing; profundidade = Siigo vs nativo (**GAP-C01**)* |
| **P** | **L** | QR, visitantes, paquetería |
| **C** | **L** | Cartera + Siigo |
| **A** | **L** | Actas digitales |
| **I** | **L** | WhatsApp integrado |
| **H** | **N** | |
| **R** | **N** | |
| **T** | **L** | «Transparente» precios / informes (genérico) |
| **M** | **N** | |

### 2.4 Preguntas demo

1. ¿Plan Empresarial incluye **FE DIAN** nativa o solo puente Siigo?
2. ¿Qué campos sincronizan con Siigo (cartera, CxP, asientos)?
3. ¿Portería offline / hardware acceso?
4. ¿API constructoras (C-054)?

### 2.5 GestiaPH

| PH Fácil | Nosotros |
| --- | --- |
| Referencia **precio por unidad** | Modelo comercial futuro; foco **TCO** SAC+compliance |
| Siigo como núcleo fiscal | **M13** ledger propio + U32 **migración** |
| Mayor breadth módulos Ola 1–2 | **Inventário** alineado — ver gaps ENT en blueprint |

---

## 3. Propi — precio agresivo + transparencia

### 3.1 Documentação repo

| Tema | Evidencia |
| --- | --- |
| Cobertura #27 | Cartera, asambleas, contab., portería, informes; **conciliación, licit** landing 2026-12 |
| C/M | **M1, M3, M5–M10, M13–M14, M32, M35** |
| Lacuna | **GAP-C01** fiscal; **GAP-C04** licit workflow vs PDF |
| Battlecard | [battlecards §Propi](battlecards-competencia-es-co.md) |

### 3.2 Landing 2026-12-08 **[V]**

| Plan | Precio [V] | Alcance |
| --- | --- | --- |
| **Básico** | **$15.000 COP/mes** por administrador | PQR, reservas, onboarding residentes (link/QR), perfil consejo |
| **Completo** | **$15.000 COP/unidad/mes** (mín. 20 u.) | + cartera, asambleas, contabilidad, portería, informes gestión |
| UI mock | Torres, zonas comunes, aprobación residentes | Narrativa multi-copropiedad en una cuenta |

**Keywords:** conciliación, licitación, marketplace (en grep home), parqueadero, mantenimiento, IA.

**Nota [C]:** **propi.app** ≠ PH — [analise §28](analise-concorrentes-completa.md#28-não-competidores-ou-placeholder).

### 3.3 Ejes P0

| Eje | Marca | Demo |
| --- | --- | --- |
| **F** | **L\*** | Contabilidad en Completo; **DIAN nativa ?** |
| **P** | **L** | Portería, visitantes, QR |
| **C** | **L** | Conciliación en keywords |
| **A** | **L** | |
| **I** | **L** | IA en keywords |
| **H** | **N** | |
| **R** | **N** | |
| **T** | **L** | Licit + informes |
| **M** | **?** | Marketplace keyword — profundidade |

### 3.4 Preguntas demo (ligar [wireframes M32 Parte B](../archive/2026-12/programa/wireframes-texto-m32-m34-governanca.md))

1. ¿Licitación = estados W-M32-3 o carpeta PDF?
2. ¿Conciliación bancaria por unidad o solo cartera?
3. ¿FE / exógena en-producto?
4. ¿Marketplace es catálogo interno o pagos third-party?

### 3.5 GestiaPH

Transparencia **M32** + traspaso **M31**; no competir solo en **$15k** sin TCO; **M35** vs conciliación Propi.

---

## 4. Portea — Portero IA + precios 2026 + suite ampliada

### 4.1 Documentação repo

| Tema | Evidencia |
| --- | --- |
| Módulos doc | M3–M11, M13–M15, M19, **M27–M30, M32, M39** |
| GAP | **GAP-C01/C03/C04** — NIIF, marketplace, licit, reloj **L** landing |
| M39 | [§Paridad Portea](modulo-control-asistencia-ponto-colombia.md) |
| Precios | [competencia-precios-publicos.md](competencia-precios-publicos.md) |

### 4.2 Landing 2026-12-08 **[V]**

| Tema | Detalle textual |
| --- | --- |
| **Precio anual** | **Desde $2.737.000/año** (hasta 50 aptos); escalas **$4.284.000**, **$5.474.000** |
| **Módulos beta** | «Proplógica» administrativos; plan base **$49.900/mes** mencionado en copy técnico |
| **Operación** | PSE/tarjeta, cartera conciliada por unidad; portería **incluida**; **Arturo IA** portería remota |
| **PQRS** | Con fecha y responsable |
| **Paquetes** | Foto + aviso residente |
| **Fiscal copy** | PUC ESAL, notas, NIIF, revisor fiscal — **y disclaimer:** no prepara estados NIIF completos ni renta (texto crítico en landing) |
| **Comparador** | Menciona Vecindapp, Kipo, Kovive360, precios competidores |
| **Extra** | Marketplace/licit/reloj en auditoría previa; asambleas a veces **por evento** en comparador |

### 4.3 Ejes P0

| Eje | Marca |
| --- | --- |
| **F** | **L** (con disclaimer honesto en landing) |
| **P** | **L** |
| **C** | **L** |
| **A** | **L** (posible add-on por evento) |
| **I** | **L** (Oti / Arturo) |
| **H** | **?** |
| **R** | **L** |
| **T** | **L** |
| **M** | **L** |

### 4.4 Preguntas demo

1. ¿Qué incluye exactamente el anual vs módulos Proplógica beta?
2. ¿NIIF es reporte operativo o paquete contador?
3. ¿Marketplace y licitación son GA o roadmap?
4. ¿Reloj = asistencia personal o control acceso?
5. ¿Portería remota IA sustituye hardware?

### 4.5 GestiaPH

**M15+M19+M3** integrados; **M27–M30** opt-in; **G-FISC** antes de igualar claims NIIF; TCO **M33/M34** no solo precio anual.

---

## 5. Matriz comparativa P0 (landing + doc)

| Criterio | SIPHO | PH Fácil | Propi | Portea |
| --- | --- | --- | --- | --- |
| **Núcleo fiscal CO** | ●●● | ◐ Siigo | ◐? | ◐ copy + disclaimer |
| **Precio público claro** | ● tramos | ● por unidad | ●● agresivo | ● anual |
| **Citofonía / portería** | ●● | ◐ QR | ◐ | ●● + IA |
| **Asambleas** | ● | ● | ● | ● (± evento) |
| **Conciliación** | ● auto | ◐ Siigo | L keyword | ● recaudo |
| **Licit / transparencia** | ○ | ◐ | L | L |
| **IA comercial** | ○ | ◐ WA | ◐ | ● Oti/Arturo |
| **IoT / multi-OEM** | ○ | ○ | ○ | ◐ |
| **GestiaPH moat doc** | M13+G-FISC, M35, MQTT, M31 | U32 sin Siigo lock-in | M32+M31 | M39+M27–M30 |

Leyenda: ● confirmado landing/doc fuerte · ◐ parcial · ○ no foco P0.

---

## 6. TCO orientativo (solo landing, no normalizado)

| Vendor | Modelo [V] | Orden magnitud (referencia) |
| --- | --- | --- |
| SIPHO | Mes; paquete 20 u. | ~**$70k–95k/mes** según paquete citado |
| PH Fácil | COP / unidad / mes | **$1k–1,5k/u** → 100 u. ≈ **$150k/mes** |
| Propi | Admin + por u. | **$15k** admin + **$15k×u** (mín. 20) |
| Portea | Anual conjunto | **≥ $2,74M/año** (~**$228k/mes** si 50 u., no linear) |

Usar solo internamente; normalizar por unidad y **costos ocultos** (asamblea, transacción PSE, módulos beta) en demo.

---

## 7. Mapa C-### prioritário P0

| Código | Capacidad | Líder P0 en doc |
| --- | --- | --- |
| C-030–C-032 | NIIF, FE, exógena | **SIPHO** |
| C-033 | Siigo | **PH Fácil** |
| C-031 / C-083 | FE / conciliación | SIPHO, Portea, Propi (validar) |
| C-005, C-008, C-009 | Portería, paquetes, minuta | Portea, SIPHO |
| C-034 | Asambleas | Los 4 |
| C-038, C-040 | Citofonía, Portero IA | Portea, SIPHO |
| C-010 | PQRS radicado | PH Fácil, Propi |

Trace completo: [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md) §2–3.

---

## 8. Síntesis CEO — gaps que el login debe cerrar

| GAP | P0 implicado | Hipótesis doc | Demo debe confirmar |
| --- | --- | --- | --- |
| **GAP-C01** | SIPHO vs PH Fácil vs Propi vs Portea | SIPHO líder; resto Siigo o copy | FE por NIT, exógena, cierre |
| **GAP-C04** | Propi, Portea | Licit en HTML | Workflow W-M32-3 vs PDF |
| **GAP-C03** | Portea | Marketplace/reloj L | Add-on vs core |

Tras cada demo: [plantilla-registro-demo-vendor.md](plantilla-registro-demo-vendor.md) y actualizar [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md) (**D**).

---

## 9. Sitio SIPHO completo vs GestiaPH

Ver **[auditoria-sipho-sitio-completo-vs-gestiaph.md](auditoria-sipho-sitio-completo-vs-gestiaph.md)** (inventario 34 capacidades, veredicto doc vs implementación).

## 10. Referencias internas

- [runbook P0](../archive/2026-12/programa/runbook-demos-competencia-p0-p1.md)
- [inventario oportunidades](inventario-concorrentes-y-oportunidades.md)
- [competencia-ph-colombia.md](competencia-ph-colombia.md)
- [debate legal R5](../archive/2026-12/programa/debates/debate-legal.md) antes de usar en pitch externo