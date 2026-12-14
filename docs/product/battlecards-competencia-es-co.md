---
title: Battlecards competencia — es-CO (CMO)
status: accepted
last_updated: 2026-12-08
locale: es-CO
parent: auditoria-recompetencia-2026-12-08.md
---

# Mensajes competitivos (uso comercial — validar Legal R5)

> **Precios y fechas:** la fuente única es [competencia-precios-publicos.md](competencia-precios-publicos.md) (captura 2026-12-08; reverificar antes de usar). Este documento no repite cifras. **Edifia** (edifia.com.co) y **Edifito** (edifito.co) son competidores distintos: no mezclar sus fichas.

> **Regla de demo (Estado hoy):** cite únicamente capacidades con código en `main`. **Prohibido citar en demo, propuesta o publicidad:** «M13 nativo», «5 OEM + MQTT», «M35 multicapa», «M31 traspaso» hasta que exista código y acta de laboratorio que los pruebe. Wompi (intención/firma/webhook en cartera) y conciliación bancaria básica sí existen en código; «multicapa L0–L2», «libro M13» y publicación MQTT a broker no.

| Capacidad citada abajo | Estado hoy |
| --- | --- |
| Wompi M9 (cobro cartera) | Existe en código (rutas de pago + adaptador cartera); no afirma FE DIAN |
| Conciliación bancaria básica | Existe en código (`modules/conciliacion`); verificar cierre de período en demo |
| «M35 multicapa L0–L2» | No implementado como tal — no citar |
| «M13 nativo» / libro M13 | No confirmado en `main` — no citar (gate G-FISC) |
| «5 OEM + MQTT» (D3–D4) | MQTT sin publicar (`not_configured`; apertura de puertas solo registra evento) — no citar |
| «M31 traspaso administradora» | Sin módulo/código — no citar |

## Propi (propi.co)

| | |
| --- | --- |
| **Prometen** | Todo-en-uno económico; transparencia; PQR, cartera, asambleas |
| **Pregunta demo** | ¿FE DIAN nativa por `coproperty_id` o export/Siigo? ¿Licitación es workflow o solo PDF? |
| **GestiaPH** | M32 rendición (verificar en demo); cartera con Wompi |
| **Estado hoy** | Prohibido citar M13 nativo, M31, 5 OEM y MQTT (ver tabla inicial) |
| **Evitar** | Prometer Capa C antes de gates G-FISC/G-PAY |

## Portea

| | |
| --- | --- |
| **Prometen** | Portero IA, citofonía, precio público; copy marketplace/licit/reloj (2026-12) |
| **Pregunta demo** | Profundidad NIIF, marketplace y marcación vs add-ons |
| **GestiaPH** | M15+M19 integrados a M3; M27–M30 opt-in; M39 laboral CO + ADR-007 |
| **Evitar** | Guerra de precio sin TCO (SAC-L0, compliance M34) |

## Kipo

| | |
| --- | --- |
| **Prometen** | Recaudo, conciliación, cartera |
| **Pregunta demo** | ¿Conciliación cierra período o solo match parcial? |
| **GestiaPH** | Conciliación bancaria básica + Wompi en cartera |
| **Estado hoy** | «M35 multicapa» y «libro M13» no existen como tal — no citar |
| **Moat** | Una plataforma para administradora y conjunto (RLS ADR-001) |

## Vecindapp (vecindapp.com.co)

| | |
| --- | --- |
| **Prometen** | Reservas, PQR, cartera; copy **licitación/transparencia** (2026-12) |
| **Pregunta demo** | ¿Licitación tiene sobre, conflicto y adjudicación auditada o solo documentos? |
| **GestiaPH** | M32 W-M32-3 + [matriz portal](matriz-portal-transparencia-m32.md) |
| **Evitar** | GAP-C04 — no citar «licit nativo» sin M32 ENT |

## Edifito (edifito.co)

| | |
| --- | --- |
| **Prometen** | PH «transparente» LATAM, asambleas, WhatsApp |
| **Pregunta demo** | ¿Portal residente por país o solo admin? ¿DIAN CO o export regional? |
| **GestiaPH** | M32 niveles portal + M10 + **mercado inicial CO** (Ley 675) |
| **Moat** | RLS multi-tenant administradora + **M31** traspaso |

## Gestor PH (gestorph.com)

| | |
| --- | --- |
| **Prometen** | Asambleas virtuales (precio por hora en landing) |
| **Pregunta demo** | ¿Incluye rendición anual y cartera o solo evento asamblea? |
| **GestiaPH** | M10 + M32 paquete anual; modelo SaaS por conjunto, no solo por hora |
| **Evitar** | Competir solo en precio evento sin TCO plataforma |

## SmartPH (smartph.co)

| | |
| --- | --- |
| **Prometen** | Sophi IA, citofonía VoIP, portería, copy DIAN/exógena |
| **Pregunta demo** | Profundidad FE DIAN vs SIPHO; integración Siigo |
| **GestiaPH** | M19 IA con guardrails (M13 solo post **G-FISC**) |
| **Estado hoy** | «M13 nativo» no citable hoy — no citar en demo |
| **Nota técnica** | Scrape apex + User-Agent OK; **www** bloqueado Cloudflare |

## ConjuntosApp (conjuntosapp.co)

| | |
| --- | --- |
| **Prometen** | SMB: QR visitantes, PQRS, reservas, citofonía, conciliación |
| **Pregunta demo** | Fiscal nativo vs export; encuestas y parqueadero profundidad |
| **GestiaPH** | Soma Capa B + conciliación bancaria básica |
| **Estado hoy** | «M35 multicapa» no existe como tal — no citar |
| **URL canónica** | **.co** — no usar `.com` (GAP-C02 cerrado doc) |

## SIPHO (sipho.com.co)

| | |
| --- | --- |
| **Prometen** | NIIF + FE + exógena + conciliación; 5 apps; citofonía; acta automática |
| **Pregunta demo** | NIT copropiedad FE; exógena en-app; conciliación cierra período |
| **GestiaPH** | Igualar **M13** con **G-FISC**; ganar UX |
| **Estado hoy** | MQTT sin publicar y M31 sin código — no citar en demo |
| **Precio** | No repetir cifras aquí: fuente única [competencia-precios-publicos.md](competencia-precios-publicos.md) (captura 2026-12-08; reverificar). |

## PH Fácil (phfacil.com)

| | |
| --- | --- |
| **Prometen** | 12+ módulos; PQRS radicado; asambleas; cartera + **Siigo Nube** |
| **Pregunta demo** | ¿FE nativa o solo sync Siigo? ¿QR portería sin hardware? |
| **GestiaPH** | **U32** migración; ledger propio; constructoras + API (C-054) |
| **Precio** | No repetir cifras aquí: fuente única [competencia-precios-publicos.md](competencia-precios-publicos.md) (captura 2026-12-08; reverificar). |

## ComunidadFeliz (comunidadfeliz.co)

| | |
| --- | --- |
| **Prometen** | Facturación masiva, cartera, app residentes, ecosistema regional |
| **Pregunta demo/cotiz** | Precio por unidad CO; DIAN/exógena nativa vs Chile |
| **GestiaPH** | Mercado **CO-first** Ley 675 |
| **Estado hoy** | M13 y M31 no confirmados en código — no citar en demo |
| **GAP** | [guia-cotizacion-gap-c08.md](guia-cotizacion-gap-c08.md) |

## Admina (admina.com.co — anexo, fuera del 27)

| | |
| --- | --- |
| **Prometen** | Asistente **IA** por WhatsApp; cobros, PQR, conciliación |
| **Pregunta demo** | ¿Portería/HW o solo mensajería? Modelo precio por unidad |
| **GestiaPH** | M19 + M6 Baileys + cartera M8; RLS administradora |
| **Evitar** | Competir solo en «chatbot» sin operación PH completa |

## Neivor (neivor.com)

| | |
| --- | --- |
| **Prometen** | Suite inmobiliaria: preventa, rentas, **condominios** |
| **Pregunta demo** | Profundidad módulos PH vs CRM constructora |
| **GestiaPH** | Foco PH Ley 675; no mezclar preventa como core |
| **GAP** | GAP-C07 landing SPA — validar en login |

## Copropio (copropio.app)

| | |
| --- | --- |
| **Prometen** | Flujo tripartito residente–admin–vigilante; **OCR** (research) |
| **Pregunta demo** | OCR facturas: campos y contabilización |
| **GestiaPH** | M3 coordinación + U47 docs |
| **Estado hoy** | RADIAN M13 no confirmado en código — no citar en demo |
| **Checklist** | [GAP-C10](checklist-demo-gap-c10-fintech-hw.md) |

## iHabitar (ihabitar.com)

| | |
| --- | --- |
| **Prometen** | Apps Residente / Staff / Contable; PSE, portería |
| **Pregunta demo** | **Golden Pass** — ¿residente paga aparte? |
| **GestiaPH** | **D10** app residente en plan B2B administradora |
| **Checklist** | [GAP-C10](checklist-demo-gap-c10-fintech-hw.md) |

Disclaimers obligatorios: [debate-legal](../archive/2026-12/programa/debates/debate-legal.md) rodada 5.