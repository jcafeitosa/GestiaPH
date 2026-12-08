---
title: Playbook — Onboarding y éxito del cliente (L1/L2)
status: accepted
locale: pt-BR (proceso interno) · UI es-CO
owner: CCS · CEO aprobación 2026-12-08
gates: G-MIGRATION-ADMIN, G-PAY, G-FISC (corte traspaso)
---

# Playbook Customer Success GestiaPH

Operación CS alineada a debate **DPT-17** ([debate-ccs](debates/debate-ccs.md) · [detalle es-CO](debates/debate-ccs-detalle-es-co.md)).

## Clasificación inicial (24 h)

| Señal | Track | Owner CS |
| --- | --- | --- |
| NIT empresa + varias copropiedades | **P-ADM** | CCS portafolio |
| Una copropiedad + administradora externa | **P-COP** | CCS conjunto |
| Consejo sin administradora externa | **P-AUTO** | CCS autogestionado |
| Solo hardware / portería IoT | **P-CTR** | CCS + CTO |

Registrar: `management_company_id` (si aplica), lista `coproperty_id`, plan comercial.

## Definiciones de etapa

| Etapa | Quién | Meta |
| --- | --- | --- |
| **L1 signup** | Empresa administradora o conjunto P-AUTO | Tenant + primer `coproperty_id` |
| **L2 go-live** | Copropiedad bajo L1 o directa | M1 + M8 sandbox + portería mínima |
| **L3 adopción** | Residentes | ≥60 % unidades con app en 90 días (meta enterprise) |

## Administradora (P-ADM) — piloto y 30/60/90

**Regla:** un `coproperty_id` **piloto** en producción antes de abrir más de **tres** conjuntos en paralelo. Vínculo `coproperty_management` = `PENDING_ONBOARDING` hasta portería **o** PQRS en uso real.

### Fase A — Cuenta L1 (días 0–7)

1. Kickoff, owner L1, plantilla datos por conjunto.
2. Crear empresa administradora y usuarios (owner, operaciones, cartera).
3. Alta piloto + import unidades / coeficientes.

### Fase B — Por copropiedad (paralelo controlado)

Por cada conjunto:

- [ ] Alta `coproperty_id` + vínculo `PENDING_ONBOARDING`
- [ ] Import unidades / copropietarios
- [ ] Usuarios consejo y portería
- [ ] [Checklist Wompi](../integrations/checklist-onboarding-wompi-coproperty.md) si aplica pagos en línea
- [ ] Pasar a `ACTIVE` cuando portería **o** PQRS en uso real

| Día | Actividad | Módulos |
| --- | --- | --- |
| 0–7 | KYC Wompi por conjunto, usuarios RBAC, import M1 | M1, M2 |
| 8–30 | Portería + paquetería + PQRS | M3, M4, M5 |
| 31–60 | Cartera live, comunicaciones, reservas | M6–M9 |
| 61–90 | RH sede, reportes portfolio DB-A | M11, M14 |

| Día | Entregable CS (primer valor) |
| --- | --- |
| 30 | ≥1 copropiedad live (portería o PQRS) |
| 60 | 50% copropiedades con ≥3 usuarios activos/semana |
| 90 | Cartera o contable piloto si contratado |

## Conjunto autogestionado (P-AUTO)

- `management_mode = SELF`; sin `management_company_id` activo.
- Mismo hito día 30 (portería o PQRS).
- Upgrade a L1: **M31 lite** — mismo `coproperty_id`, sin nuevo tenant.

## P-COP — bajo administradora existente

- No duplicar L1; usuarios scoped al conjunto.
- Coordinación con contacto P-ADM del portafolio.
- Wompi siempre por `coproperty_id`.

## Constructora (P-CTR)

- Proyecto temporal → handoff checklist M1 U48 → pasa a P-COP.
- SLA: dispositivo MQTT en línea → 2 conjuntos referencia → runbook entregado (90 días).

## Traspaso administradora — M31

Ver [modulo-cambio-administradora](../product/modulo-cambio-administradora.md) y [blueprint RLS](../architecture/blueprint-tenant-rls.md).

| Fase | Owner CS | Validación |
| --- | --- | --- |
| Intento | Conjunto L2 | Consejo/asamblea digital o acta adjunta |
| Saliente | Administradora L1 actual | Inventario + export; lectura 30 días post-corte |
| Entrante | Nueva L1 | Preview sandbox `coproperty_id` |
| Corte | Programa + CFO | G-FISC período cerrado, Wompi titular |
| `RLS_SWITCH` | CTO + CS | Cutover `management_company_id`; war room 24 h |
| Post | CCS | Hypercare 14 días; **revoke tokens Google M38** |

**CS — checklist resumido:** (1) triple consentimiento, (2) paquete G-MIGRATION-ADMIN, (3) T0 fiscal CFO, (4) handoff Wompi, (5) RLS_SWITCH, (6) NPS a 7 días.

Escalamiento: Legal (actas/PII), CFO (períodos/conciliación), CTO (RLS/webhooks/MQTT).

## Google Workspace (debate-ccs R1)

| Perfil | Modo M38 | Paso onboarding |
| --- | --- | --- |
| P-AUTO | A — solo conjunto | OAuth L2 en `/admin/google` |
| P-ADM portfolio | C — dual habitual | OAuth L1 + L2 por `coproperty_id` |
| Traspaso M31 | — | Revoke + checklist consentimiento triple |

## SAC escalamiento (debate-ccs R4)

- **L2→L1→L0:** colas **M33**; L0 24×7 solo operación plataforma interna (no promesa comercial hasta acta Ops **G-SAC-TIER**).
- Runbook: [runbook-sac-l0](../ops/runbook-sac-l0.md).

## KPIs onboarding health (debate-ccs R5 / M14)

Widgets DB-A / DB-B / DB-0 (métricas vía **M37** donde aplique; pre-E0 checklist manual):

| KPI | Meta orientativa |
| --- | --- |
| Time-to-first-recaudo | < 45 días go-live L2 |
| Time-to-first-PQRS | < 14 días go-live |
| Unidades con app residente | ≥ 60 % a 90 días (enterprise) |
| NPS admin L2 | Encuesta trimestral (opt-in) |

Eventos objetivo post-E0: `first_visitor_checkin`, `pqrs_created`.

## SLAs internos

| Prioridad / ticket | Primera respuesta | Resolución objetivo |
| --- | --- | --- |
| Bloqueo pago / acceso | 4 h hábiles | 2 días |
| Bloqueo onboarding | 4 h hábiles | 2 días |
| M31 en DATA_EXPORT | 4 h | Según plan proyecto |
| Incidente pagos post-M31 | 1 h | 4 h |
| Consulta funcional | 1 día hábil | Backlog CPO si gap |

## Plantillas comunicación (es-CO)

**Bienvenida P-ADM:** «Bienvenidos a GestiaPH. Su portafolio de copropiedades queda bajo la cuenta {empresa}. Próximo paso: cargar la información del primer conjunto.»

**M31 go-live:** «Le informamos que a partir del {fecha} la administración de su copropiedad está a cargo de {administradora entrante}. Los pagos en línea {siguen igual / se actualizan según instructivo adjunto}.»

## Referencias

- [Modelo clientes dashboards](modelo-clientes-dashboards-integrados.md)
- [Wireframes M31](wireframes-texto-m31-traspaso-administradora.md)
- [Blueprint tenant RLS](../architecture/blueprint-tenant-rls.md)