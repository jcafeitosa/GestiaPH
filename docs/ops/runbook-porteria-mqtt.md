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

Gerador: `infra/mqtt/provision-agent.sh <agent_name> <coproperty_id> <device|agent> [door_id ...]` (ADR-004, M12 RN-1). O papel é obrigatório; `device` exige ao menos uma porta. Segredos em `infra/mqtt/secrets/` (fora do git). A senha sai uma vez no stdout.

| Papel | Quem usa | Grants (todas dentro de `gestiaph/<coproperty_id>/`) |
| --- | --- | --- |
| `device` | Edge (lector) | lê `access/command/<door_id>` (uma por porta provisionada); publica `access/event/<device_id>` e `access/health/<device_id>` (tópicos exatos) |
| `agent` | API / serviço backend | publica `access/command/#`; lê `access/event/#` e `access/health/#` |

Regras: sem anônimo (`allow_anonymous false`), sem `#` na raiz, sem grant fora do prefixo do tenant, sem papel `legacy`. Um device nunca publica em `access/command/`. Um agent nunca publica em `access/event/` nem em `access/health/`.

Verificação após provisionar ou trocar o ACL:

1. Recarregar o broker com o ACL novo (`docker kill -s HUP mqtt`, ou reiniciar o container).
2. Rodar `bun test src/tenant/mqtt-isolation.test.ts` em `apps/api` (estático).
3. Com os usuários de papel em mãos, rodar `mqtt-cross-tenant.test.ts` com `MQTT_TEST_USER_DEVICE_A`, `MQTT_TEST_PASS_DEVICE_A`, `MQTT_TEST_USER_AGENT_A`, `MQTT_TEST_PASS_AGENT_A`, `MQTT_TEST_USER_DEVICE_B` e `MQTT_TEST_PASS_DEVICE_B` definidos. Sem eles, os casos de papel são pulados (o job CI `mqtt-tenant` os provisiona).

Tópicos: `gestiaph/<coproperty_id>/access/command|event|health/...`, forma fixada pelo CTO (M12). Não ligar um edge real antes de existir o produtor do device no repo.

## Hardening del broker y rotación de la CA (RF-176, #448)

Configuración versionada: `infra/mqtt/mosquitto.conf` (montada en el broker y en el job CI `mqtt-tenant`).

| Control | Valor / mecanismo |
| --- | --- |
| TLS | Solo puerto 8883, `tls_version tlsv1.2` como piso mínimo. En la imagen fijada (mosquitto 2.1.4, digest en `compose.yaml`) el piso no es techo: TLS 1.3 negocia (verificado 2026-12-14) |
| Anonimato | `allow_anonymous false` + `password_file` + `acl_file` (deny-by-default) |
| Límites | `max_connections 500`, `max_inflight_messages 50`, `max_queued_messages 1000`, `max_packet_size 262144`, `allow_zero_length_clientid false` |
| Clave del broker | `server.key` 600 en el host (nunca 644). Al arrancar, el entrypoint (compose y CI) copia la clave a `/mosquitto/data/server.key` como `mosquitto:600` antes de bajar privilegios; `keyfile` apunta a la copia. Si el broker no arranca tras rotar TLS, revisar primero ese paso |
| Contraseñas de agentes | `provision-agent.sh` nunca pasa la contraseña por argv (visible en `ps`): viaja por un archivo temporal 600 dentro de `secrets/` (700) hasta el stdin de `mosquitto_passwd`, y se borra al salir |

**CA de desarrollo vs. CA de producción.** `infra/mqtt/gen-tls.sh` crea una CA local/de CI (825 días, clave de la CA borrada al terminar); **no** es la CA de producción y ningún edge real debe confiar en ella.

**Rotación de la CA de producción (procedimiento):**

1. Generar la CA nueva fuera del repo (HSM o máquina custodiada), con vigencia menor que la anterior y revisión agendada 90 días antes de expirar (la dev vive 825 días; la de producción debe rotar antes, nunca al borde).
2. Emitir el certificado del broker con la CA nueva y distribuir el `ca.crt` nuevo a cada edge/agente **antes** del corte. Durante la ventana de rotación el `cafile` puede ser un bundle con ambas CA (`cat ca-vieja.crt ca-nueva.crt > ca-bundle.crt`): primero se distribuye la CA nueva a los clientes, después se cambia el certificado del broker.
3. Sustituir `server.crt`/`server.key` en `secrets/tls/` (clave siempre 600), reiniciar el broker (el entrypoint vuelve a copiar la clave) y verificar: handshake TLS 1.2 y 1.3 contra la CA nueva, CONNECT anónimo rechazado, y un agente `device`/`agent` publicando en su prefijo.
4. Retirar la CA vieja del bundle recién cuando todos los clientes hayan migrado; conservar la revocada/inactiva según la política de custodia.
5. Revocación: generar la CRL (`openssl ca -gencrl`) como `tls/crl.pem`, descomentar `crlfile` en `mosquitto.conf` y recargar. Sin el archivo el broker no arranca: publicar la CRL **antes** de descomentar.

Fuera de este alcance (pendiente, no cambia con esta rotación): mTLS por dispositivo (`require_certificate` + identidad del certificado como usuario) — hoy la autenticidad es usuario/contraseña + ACL por copropiedad.

## Apertura remota (PR 1)

`POST /v1/access/doors/:id/unlock` existe, com rol `supervisor_seguridad`, `Idempotency-Key` y `reason`. Hoy solo registra el comando en el event store (`access.door_command.requested.v1`); **no envía nada al broker**. Por eso, con el broker caído o sin él, la portería sigue con el procedimiento manual de P2.

## SLA de comunicación (alineado a la matriz canónica §4)

- Disparador interno: portería sin sync **> 30 min** → ticket SAC L2 categoría `operations/porteria` (paso 3 arriba). Es un disparador operativo, no una promesa pública.
- La respuesta del administrador al incidente P1 en el mismo turno es el objetivo cualitativo v1; la cifra rectora es la de la [matriz canónica §4](matriz-sla-canonica.md) (`> 30 min sin sync` → escalar a L2). La cifra de 4 h de debates previos quedó descartada (#411).
- Sin cifras públicas en marketing hasta acta Ops firmada y KPI medido (**G-OPS**; matriz §5).

## Referencias

- [debate-coo](../archive/2026-12/programa/debates/debate-coo.md) R5
- [debate-cso](../archive/2026-12/programa/debates/debate-cso.md) R3
- [runbook-sac-l0](runbook-sac-l0.md)