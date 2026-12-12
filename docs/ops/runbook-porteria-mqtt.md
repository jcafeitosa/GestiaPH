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
| 3 | CTO/Ops: reinicio broker según [blueprint](../architecture/blueprint-desenvolvimento.md); validar ACL ADR-004 (ver sección «Credenciales MQTT y ACL por papel») |
| 4 | Post-mortem evento `iot.broker.down` en audit M34 |

## Escenario P3 — Cola de visitantes en hora pico

| Paso | Acción |
| --- | --- |
| 1 | Activar pre-registro WhatsApp M6 (U46) si disponible |
| 2 | Residente autoriza desde app; vigilante confirma identidad |
| 3 | KPI: tiempo espera registrado en timeline M3 |

## Credenciales MQTT y ACL por papel (CTO / Ops)

Gerador: `infra/mqtt/provision-agent.sh <agent_name> <coproperty_id> [legacy|device|agent]` (ADR-004, M12 RN-1). Segredos em `infra/mqtt/secrets/` (fora do git). A senha sai uma vez no stdout.

| Papel | Quem usa | Grants (todas dentro de `gestiaph/<coproperty_id>/`) |
| --- | --- | --- |
| `device` | Edge (lector, Frigate) | lê `command/#`; publica `event/#` e `health/#` |
| `agent` | API / serviço backend | publica `command/#`; lê `event/#` e `health/#` |
| `legacy` (default) | Chamadores atuais (job CI `mqtt-tenant`) | `readwrite` em `#` do tenant. Mais amplo que os outros papéis; migrar quando o edge estiver ligado |

Regras: sem anônimo (`allow_anonymous false`), sem `#` na raiz, sem grant fora do prefixo do tenant. Um device nunca publica em `command/`. Um agent nunca publica em `event/` nem em `health/`.

Verificação após provisionar ou trocar o ACL:

1. Recarregar o broker com o ACL novo (`docker kill -s HUP mqtt`, ou reiniciar o container).
2. Rodar `bun test src/tenant/mqtt-isolation.test.ts` em `apps/api` (estático).
3. Com os usuários de papel em mãos, rodar `mqtt-cross-tenant.test.ts` com `MQTT_TEST_USER_DEVICE_A`, `MQTT_TEST_PASS_DEVICE_A`, `MQTT_TEST_USER_AGENT_A`, `MQTT_TEST_PASS_AGENT_A`, `MQTT_TEST_USER_DEVICE_B` e `MQTT_TEST_PASS_DEVICE_B` definidos. Sem eles, os casos de papel são pulados (o CI hoje não os provisiona).

Topics: a forma `gestiaph/<coproperty_id>/command|event|health/...` vale para o ACL, mas M12 §7 ainda lista `.../access/...`. Não ligar um edge real antes de o CTO fixar a forma.

## Apertura remota (PR 1)

`POST /v1/access/doors/:id/unlock` existe, com rol `supervisor_seguridad`, `Idempotency-Key` y `reason`. Hoy solo registra el comando en el event store (`access.door_command.requested.v1`); **no envía nada al broker**. Por eso, con el broker caído o sin él, la portería sigue con el procedimiento manual de P2.

## SLA comunicación (qualitativo v1)

- Respuesta administrador a incidente P1: **mismo turno** portería.
- Sin cifras públicas en marketing hasta acta Ops firmada (**G-OPS**).

## Referencias

- [debate-coo](../archive/2026-12/programa/debates/debate-coo.md) R5
- [debate-cso](../archive/2026-12/programa/debates/debate-cso.md) R3
- [runbook-sac-l0](runbook-sac-l0.md)