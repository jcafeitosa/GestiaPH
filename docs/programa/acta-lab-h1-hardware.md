---
title: Acta lab H1 — ZKTeco + Hikvision
status: open
locale: pt-BR
gate: G-HW-OEM
---

# Lab H1 — validação hardware acesso

**Objetivo:** evidência reproduzível antes de demo comercial com portería IoT (gate **G-HW-OEM**).

## Equipamento mínimo

| Item | Qtd | Notas |
| --- | ---: | --- |
| Leitor/controlador ZKTeco (série com PUSH HTTP) | 1 | Firmware documentado na matriz |
| Terminal Hikvision ACS (ISAPI) | 1 | Usuário integração sem admin NVR |
| Switch VLAN isolada | 1 | Sem NAT público para lectores |
| Host edge (opcional) | 1 | Container `gestiaph-access-agent` |

Relatório longo opcional (não versionado): `brain/research/hardware-h1-zk-hik.md` após `npm run brain:bootstrap`.

## Casos de teste (pass/fail)

| ID | Cenário | Critério de sucesso |
| --- | --- | --- |
| H1-T1 | Credencial residente sincronizada | Usuário aparece no dispositivo em &lt; SLA definido no piloto |
| H1-T2 | Evento entrada | `AccessEvent` na timeline GestiaPH em &lt; 5 s (KPI-S5 / KPI-S6 CSO) |
| H1-T3 | Visitante QR temporal | Provision + evento com `visitor_id` |
| H1-T4 | Apertura remota | Comando auditado + estado porta |
| H1-T5 | Falha rede VLAN | Fila edge / retry; sem perda silenciosa |
| H1-T6 | MQTT ACL | Agente A não publica em tópico de `coproperty_id` B |

## Registro de sessão

| Campo | Valor |
| --- | --- |
| Data | _pendente_ |
| Participantes | Integrações, Platform, Critic |
| Ambiente | sandbox / VLAN lab |
| Firmware ZKTeco | _versão_ |
| Firmware Hikvision | _versão_ |
| Resultado geral | GO / NO-GO demo IoT |
| Evidências | _links capturas, logs sanetizados_ |

## Métricas programa (rellenar en sesión física)

| Métrica | Objetivo | Medido | Fecha |
| --- | --- | --- | --- |
| API/cloud → apertura | &lt; 3 s | _—_ | _—_ |
| Evento puerta → UI portería/seguridad | &lt; 5 s | _—_ | _—_ |
| Revocación visitante | &lt; 60 s | _—_ | _—_ |

Checklist **G-HW-1…G-HW-7:** [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md) §G-HW-OEM.

Atualizar [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md) com modelos validados em `supported_models[]` quando lab fechar.

---

---
title: Acta laboratorio H1 — ZKTeco y Hikvision
status: aguardando_lab
last_updated: 2026-12-07
owner: Integrações
references:
  - docs/engineering/integracion-hardware-acceso.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
  - docs/programa/debates/debate-cso.md
---

# Acta lab H1 — hardware de acceso

> **Estado:** laboratorio **no montado** aún. Plantilla programa; rellenar métricas solo con sesión física.

## Objetivo H1

Validar latencia, protocolo y edge (M25) vs MQTT (M26) para **un** OEM referencia antes de GA E2 (**G-HW-OEM**).

## Equipos candidatos

| OEM | Modelo | Firmware | Serial / ID | ¿Presente en lab? |
| --- | --- | --- | --- | --- |
| ZKTeco | _pending_ | _pending_ | _pending_ | no |
| Hikvision | _pending_ | _pending_ | _pending_ | no |

## Métricas (rellenar en lab)

| Métrica | Objetivo | Medido | Fecha | Notas |
| --- | --- | --- | --- | --- |
| API/cloud → apertura | &lt; 3 s | _—_ | _—_ | |
| Evento puerta → UI portería/seguridad | &lt; 5 s | _—_ | _—_ | KPI-S6 CSO |
| Revocación visitante | &lt; 60 s | _—_ | _—_ | |

## Protocolo observado

| OEM | API/SDK | Push/pull | MQTT nativo | Edge agent requerido |
| --- | --- | --- | --- | --- |
| ZKTeco | _pending_ | _pending_ | _pending_ | _pending_ |
| Hikvision | _pending_ | _pending_ | _pending_ | _pending_ |

## Seguridad en lab

- [ ] Credenciales factory cambiadas antes de red
- [ ] Broker lab ACL deny-by-default (ADR-004)
- [ ] Sin datos reales de copropietarios

## Decisión post-lab (pendiente)

| Pregunta | Respuesta |
| --- | --- |
| OEM referencia #1 «Certificado» | _pending_ |
| Modelo edge (M25) | _pending_ |

Al cerrar: actualizar matriz en [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md) y **G-HW-OEM**.

---

---
title: Acta laboratorio H1 — ZKTeco y Hikvision
status: aguardando_lab
last_updated: 2026-12-07
owner: Integrações
references:
  - docs/engineering/integracion-hardware-acceso.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
  - docs/programa/debates/debate-cso.md
---

# Acta lab H1 — hardware de acceso

> **Estado:** laboratorio **no montado** aún. Plantilla programa; rellenar métricas solo con sesión física.

## Objetivo H1

Validar latencia, protocolo y edge (M25) vs MQTT (M26) para **un** OEM referencia antes de GA E2 (**G-HW-OEM**).

## Equipos candidatos

| OEM | Modelo | Firmware | Serial / ID | ¿Presente en lab? |
| --- | --- | --- | --- | --- |
| ZKTeco | _pending_ | _pending_ | _pending_ | no |
| Hikvision | _pending_ | _pending_ | _pending_ | no |

## Métricas (rellenar en lab)

| Métrica | Objetivo | Medido | Fecha | Notas |
| --- | --- | --- | --- | --- |
| API/cloud → apertura | &lt; 3 s | _—_ | _—_ | |
| Evento puerta → UI portería/seguridad | &lt; 5 s | _—_ | _—_ | KPI-S6 CSO |
| Revocación visitante | &lt; 60 s | _—_ | _—_ | |

## Protocolo observado

| OEM | API/SDK | Push/pull | MQTT nativo | Edge agent requerido |
| --- | --- | --- | --- | --- |
| ZKTeco | _pending_ | _pending_ | _pending_ | _pending_ |
| Hikvision | _pending_ | _pending_ | _pending_ | _pending_ |

## Seguridad en lab

- [ ] Credenciales factory cambiadas antes de red
- [ ] Broker lab ACL deny-by-default (ADR-004)
- [ ] Sin datos reales de copropietarios

## Decisión post-lab (pendiente)

| Pregunta | Respuesta |
| --- | --- |
| OEM referencia #1 «Certificado» | _pending_ |
| Modelo edge (M25) | _pending_ |

Al cerrar: actualizar matriz en [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md) y **G-HW-OEM**.