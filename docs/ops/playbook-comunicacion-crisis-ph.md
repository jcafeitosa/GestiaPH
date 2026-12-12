---
title: Playbook — comunicación de crisis en copropiedad (GAP-23)
status: draft
locale: es-CO
gap: GAP-23
links: M6, M21, M15, M3
owner: COO + CPO
---

# Comunicación de crisis — conjunto (Colombia)

Eventos que exigen aviso **rápido**, **multicanal** y **trazable**: incendio, amenaza, falla ascensor atrapados, corte vital prolongado, intrusión grave.

**Distinto de:** circular informativa **M6** rutina o PQRS **M5**.

**Referencias competencia:** comunicaciones masivas en Vecindapp/Edifia/Mi Conjunto; GestiaPH suma **plantillas crisis** + auditoría **M34** + portería **M3**.

## Tipos de crisis (taxonomía)

| Código | Situación | Canales mínimos |
| --- | --- | --- |
| **CR-01** | Incendio / evacuación | Push + sirena lógica M20 + SMS fallback |
| **CR-02** | Amenaza / seguridad | Push + portería M3 alerta |
| **CR-03** | Personas atrapadas (ascensor) | Push torre afectada + llamada M15 |
| **CR-04** | Corte agua/luz >4h | M6 + M17 encuesta impacto opcional |
| **CR-05** | Fuga datos / phishing conjunto | M6 sin enlaces externos; M22 si legal |

## Flujo operativo

1. **Origen:** portería, guardia **M21**, sensor IoT, consejo.
2. **Autorizar envío crisis:** rol `crisis_publisher` (admin + consejo o delegado).
3. **Plantilla** preaprobada (es-CO) — editar solo hechos verificados.
4. **M6** modo `urgente` — bypass cola normal.
5. **Registro M34** `crisis_communication_sent` con hash contenido.

```mermaid
sequenceDiagram
  participant P as Portería
  participant A as Admin PH
  participant API as API
  participant R as Residentes
  P->>A: Confirma hecho CR-xx
  A->>API: Publicar crisis (plantilla)
  API->>R: Push + SMS si config
  API->>API: Audit M34
```

## Plantillas (es-CO) — extracto

### CR-01 Evacuación

**Asunto:** `ALERTA — evacuación [torre/área]`

**Cuerpo:**

> Siga instrucciones de brigada y rutas de evacuación señalizadas. No use ascensores. Punto de encuentro: [lugar]. Más información por canales oficiales del conjunto.

### CR-03 Ascensor

> Reportamos personas en ascensor [torre]. Servicio técnico y bomberos notificados. Evite el ascensor [identificación]. Contacto portería: [tel conjunto].

## Integración módulos

| Módulo | Uso crisis |
| --- | --- |
| **M6** | Envío multicanal |
| **M20** | Pantalla indoor mensaje CR-01 |
| **M15** | Llamada masiva torre (si configurado) |
| **M21** | Bitácora incidente enlazada |
| **M34** | Evidencia para aseguradora / autoridad |
| **M17** | Post-crisis encuesta (no durante CR-01) |

## Límites legales

- No difundir nombres de víctimas sin autorización familiar / autoridad.
- Grabaciones citofonía: política **M15** + 1581.
- **G-LEGAL-OPS** — revisión abogado para texto CR-05.

## Entrenamiento

- Simulacro anual — checklist **SST-W1** ([wireframes-texto-sst-w1-comite.md](../archive/2026-12/programa/wireframes-texto-sst-w1-comite.md)).
- Portería: capacitación **M11** task «crisis_publish_dry_run».

## Gate

**G-OPS** — playbook + al menos 3 plantillas aprobadas admin piloto.

## Referencias

- [modulo-comunicaciones-conjunto.md](../product/modulo-comunicaciones-conjunto.md)
- [modulo-seguridad-conjunto.md](../product/modulo-seguridad-conjunto.md)
- [debate-coo-detalle-es-co.md](../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md)