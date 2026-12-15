---
title: Guía cotización — ComunidadFeliz y Admina (GAP-C08)
status: accepted
locale: es-CO
parent: competencia-precios-publicos.md
captured_at: 2026-12-08
---

# GAP-C08 — Sin tarifa pública en HTML

**Objetivo comercial:** obtener **COP/unidad/mes** (o modelo anual) comparable a PH Fácil / Propi / Portea para RFP interno. **No** publicar cifras de terceros en marketing sin reverificación.

## Evidencia landing (scrape 2026-12-08, UA Chrome)

| Vendor | URL canónica | HTTP | Precio en HTML | CTA observado |
| --- | --- | --- | --- | --- |
| **ComunidadFeliz** | [comunidadfeliz.co](https://comunidadfeliz.co/) | 200 | **No** (lista vacía) | «**Cotizar**», «Contratar»; perfiles Admin / Residentes |
| **ComunidadFeliz** | comunidadfeliz.com `/co` | 404 | — | Usar **`.co`** para Colombia |
| **Admina** | [admina.com.co](https://admina.com.co/) | 200 | **No** | «Solicitar un demo»; copy **IA WhatsApp**, conciliación, PQR |
| **Admina** | admina.com / www | ~vacío | — | **[C]** producto CO en **`.com.co`**, no confundir con placeholder `admina.com` |

Copy Admina **[V]** (fragmento landing): asistente IA vía WhatsApp; cobros, comprobantes, PQR; métricas «+5.000 apartamentos», conciliación.

Copy ComunidadFeliz **[V]**: facturación masiva, cartera, digitalización portería; ecosistema de productos; app residentes.

> **Nota cobertura 27:** ComunidadFeliz es vendor **#20** en [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md). Admina **no** entra en el conteo 27 (§28 histórico); esta guía cubre paridad LATAM/IA emergente CO.

## Preguntas estándar (email o demo)

Enviar en **es-CO**; adjuntar [plantilla-registro-demo-vendor.md](plantilla-registro-demo-vendor.md) al cerrar la llamada.

### ComunidadFeliz

1. Precio por **unidad/mes** o **copropiedad/mes** (mínimo de unidades, setup).
2. Módulos incluidos vs add-on: **DIAN/exógena Colombia**, citofonía, asambleas virtuales.
3. ¿Contabilidad **nativa** o export a Siigo/Helisa?
4. Multi-copropiedad para **administradora** (L1): ¿un contrato o por conjunto?
5. SLA soporte y migración de datos.

### Admina

1. Modelo: por unidad, por conjunto o fee fijo + variable **pagos procesados**.
2. ¿La **conciliación** cierra período contable o solo match de transferencias?
3. ¿Portería física (visitantes, paquetes) o solo **comunicación/cobro**?
4. Entrenamiento del asistente IA: datos del conjunto, retención, Habeas (Ley 1581).
5. Integración contable / **M13** — export o libro propio.

## Tabla interna (rellenar post-cotización)

| Vendor | $/unidad/mes | Mín. unidades | Setup | Módulos clave confirmados | Fecha | Fuente |
| --- | --- | --- | --- | --- | --- | --- |
| ComunidadFeliz | | | | | | |
| Admina | | | | | | |

Al cerrar fila → actualizar [competencia-precios-publicos.md](competencia-precios-publicos.md) y matriz demo eje **F/C**.

## Battlecard rápido (es-CO)

| | ComunidadFeliz | Admina |
| --- | --- | --- |
| **Ángulo** | Escala LATAM, ecosistema | IA WhatsApp + conciliación |
| **GestiaPH** | M13 CO nativo + Ley 675 + MQTT (D3) | M19 guardrails + M6 Baileys + cartera **M8** sin depender de un solo chat |
| **Pregunta demo** | DIAN CO vs Chile | ¿Portería QR y HW o solo mensajería? |

## Referencias

- [auditoria-recompetencia-2026-12-08.md](auditoria-recompetencia-2026-12-08.md) GAP-C08
- [plano-acao-gaps-competencia.md](../archive/2026-12/programa/plano-acao-gaps-competencia.md) Fase 1.3