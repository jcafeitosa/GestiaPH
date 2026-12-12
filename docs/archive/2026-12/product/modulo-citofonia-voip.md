---
title: Módulo — Citofonía y VoIP (portería ↔ residente)
status: draft
locale_producto: es-CO
module_id: M15
mercado: Colombia
canonical_path: docs/product/modulo-citofonia-voip.md
last_updated: 2026-12-08
references:
  - mercado-inicial-colombia.md
  - modulo-control-acceso-hardware.md
  - modulo-apps-moviles-nativas.md
---

# M15 — Citofonía y comunicación de voz en portería

Paridad **U20 / U43** ([cobertura-100-concorrentes.md](../../../product/cobertura-100-concorrentes.md)) con Edifia, Vecindapp, Portea, SIPHO. Complementa **M3** portería (visitantes, timeline) sin duplicar control de acceso físico (**M12**).

**Estrategia CEO (debate CTO / CMO):** **partner first** (CPaaS / videportero OEM) con adaptador GestiaPH; build propio solo si economics + **G-OPS** lo justifican (Ola 4).

## Alcance

| Incluido M15 | Fuera v1 |
| --- | --- |
| Llamada portería → unidad / residente (voz) | Central telefónica PBX completa del conjunto |
| Videollamada residente ↔ portería (si hardware/app) | Grabación masiva sin consentimiento |
| Notificación push «portería le llama» | Citofonía a proveedores externos sin política |
| Bitácora de intento de llamada en timeline M3 | Reemplazo de línea fija PSTN del conjunto |
| Integración lista visitante **M3** (nombre + unidad) | IA voz sustituta de humano (**M19** opcional) |

## Personas

| Persona | Necesidad |
| --- | --- |
| **Portería (P-CAM)** | Marcar unidad, ver si residente atiende, alternativa WhatsApp política |
| **Residente (App)** | Recibir llamada/vídeo, abrir puerta remota si **M12** lo permite |
| **Administrador PH** | Configurar horarios, tono fuera de horario, proveedor |
| **Empresa administradora** | Plantilla multi-conjunto (misma CPaaS cuenta L1 opcional) |

## Modalidades

| Modo | Descripción | Gate |
| --- | --- | --- |
| **A — App nativa** | WebRTC / push VoIP entre App Residente y shell portería | G-MOBILE-STORE |
| **B — Partner videportero** | Dispositivo Hik/Homyco-like → webhook → GestiaPH notifica app | G-HW-OEM |
| **C — Click-to-call PSTN** | Portería marca; CPaaS enlaza móvil residente (costo minuto) | CFO + copy consumo |
| **D — Solo notificación** | Sin audio: push «autorice ingreso» — fallback MVP Capa A | — |

**MVP documental recomendado:** Modo **D** en demo web; **A** en piloto App; **B** con un OEM H1.

### Paridad SIPHO (P0 fiscal CO)

En [sipho.com.co](https://sipho.com.co/) la citofonía **primaria** es **Modo C** (PSTN/celular): portería llama al móvil o fijo del residente **sin app** y **sin depender de internet** del conjunto; número del residente oculto (**U43**, Ley 1581). Para competir en RFP «citofonía Habeas Data», GestiaPH debe ofertar **Modo C** en GA (CPaaS + costo minuto CFO), no solo VoIP in-app (**Modo A**). Ver [auditoría SIPHO](../../../product/auditoria-sipho-sitio-completo-vs-gestiaph.md) **GAP-SIPHO-03**.

## Flujo (portería → residente)

```mermaid
sequenceDiagram
  participant P as Portería
  participant API as GestiaPH
  participant CP as CPaaS / App
  participant R as Residente
  P->>API: initiate_call(unit_id, visitor_id?)
  API->>R: push / ring
  R->>API: accept | decline
  API->>P: resultado es-CO
  alt accept + policy
    API->>API: optional remote_unlock M12
  end
```

## Datos y privacidad

| Dato | Retención | Nota |
| --- | --- | --- |
| Metadatos llamada (inicio, fin, unidad) | 12–24 meses configurable | **M34** audit |
| Grabación audio/video | **Off** por defecto | Si on: consentimiento explícito residente + aviso portería (**G-DPA-REC** futuro) |
| Caller ID portería | `staff_id` + turno | Enlace **M11** |

Registrar en **ROPA M34**: finalidad «comunicación portería–residente».

## Integraciones

| Sistema | Uso |
| --- | --- |
| **M3** | Visitante activo al iniciar llamada |
| **M12** | Apertura remota post-aceptación |
| **M6** | SMS/WhatsApp fallback si no contesta (política conjunto, **INT-WA**) |
| **M19** | Stub «Portero IA» — no sustituye M15 en GA sin **G-IA** |

Proveedores tipo evaluación (no endorse): Twilio/Vonage-class, partners videoportero ya instalados en CO — elegir en **ADR** futuro **ADR-008-voip-citofonia** cuando gate 4.

## Superficies

| Shell | Función |
| --- | --- |
| App Residente | Recibir, colgar, videollamada |
| PWA/App Campo portería | Discador unidad, estado |
| `/admin/telefonia` | Config CPaaS, horarios, costos |

## KPI (M14 DB-B)

| ID | Métrica |
| --- | --- |
| KPI-CT-B01 | % llamadas portería contestadas < 60 s |
| KPI-CT-B02 | Tiempo medio apertura tras llamada aceptada |

## Fases

| Fase | Entregable |
| --- | --- |
| P0 doc | Este spec + [wireframes J17](../../../archive/2026-12/programa/wireframes-texto-j17-j18-citofonia-documentos.md#j17--llamada-portería--residente-modo-da) |
| P1 | Modo D notificación + timeline M3 |
| P2 | App VoIP + partner piloto |
| P3 | Videoportero OEM certificado |

## Competencia

| Vendor | GestiaPH |
| --- | --- |
| Vecindapp citofonía | M15 + mismo login residente |
| SIPHO 5 apps | 2 apps/OS — citofonía dentro App Residente |

## Gates

| Gate | Relación |
| --- | --- |
| G-LEGAL-MKT | No prometer «citofonía certificada Ley 675» |
| G-DPA-BIO / grabación | Si video biométrico en videoportero |
| G-HW-OEM | Modo B |
| G-MOBILE-STORE | Modo A |

## Referencias

- [Glosario es-CO](../../../product/glossario-es-co.md)
- [Catálogo M15](../../../archive/2026-12/programa/catalogo-modulos.md)
- [Debate CMO M15](../../../archive/2026-12/programa/debates/debate-cmo.md) (segmento B2B)