---
title: Runbook — portería offline y MQTT
status: draft
locale_ops: es-CO
owner: COO + CTO
gate: G-OPS
---

# Runbook operativo — portería y MQTT (borrador)

**Audiencia:** administrador conjunto (L2), equipo portería, soporte GestiaPH L0 (escalado).  
**Módulos:** M3, M12, M4, M33. Competencia referencial: **Portea**, **Homyco** (SLA operación diaria).

> Copy es-CO al cliente; procedimiento interno puede estar en pt-BR en tickets L0.

## Escenario P1 — App portería sin sincronizar

| Paso | Acción |
| --- | --- |
| 1 | Verificar red Wi-Fi del conjunto y `status` en dispositivo Campo |
| 2 | Modo degradado: registro visitante en **libreta física** + reingreso manual cuando vuelva sync |
| 3 | Si persiste &gt; 30 min → ticket SAC L2 (M33) categoría `operations/porteria` |
| 4 | L0 solo tras escalamiento; sesión soporte auditada M37 |

## Escenario P2 — Broker MQTT caído (acceso automático)

| Paso | Acción |
| --- | --- |
| 1 | Portería **no** confiar en apertura remota; procedimiento manual |
| 2 | Administrador revisa widget salud M37 / alerta configurada |
| 3 | CTO/Ops: reinicio broker según [blueprint](../architecture/blueprint-desenvolvimento.md); validar ACL ADR-004 |
| 4 | Post-mortem evento `iot.broker.down` en audit M34 |

## Escenario P3 — Cola de visitantes en hora pico

| Paso | Acción |
| --- | --- |
| 1 | Activar pre-registro WhatsApp M6 (U46) si disponible |
| 2 | Residente autoriza desde app; vigilante confirma identidad |
| 3 | KPI: tiempo espera registrado en timeline M3 |

## SLA comunicación (qualitativo v1)

- Respuesta administrador a incidente P1: **mismo turno** portería.
- Sin cifras públicas en marketing hasta acta Ops firmada (**G-OPS**).

## Referencias

- [debate-coo](../programa/debates/debate-coo.md) R5
- [debate-cso](../programa/debates/debate-cso.md) R3
- [runbook-sac-l0](runbook-sac-l0.md)