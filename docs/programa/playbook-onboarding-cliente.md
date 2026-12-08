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

---

---
title: Playbook CS — Onboarding de cliente GestiaPH
status: accepted
locale_producto: es-CO
---

# Playbook operativo — Onboarding de cliente (CS)

Documento **operativo** para Customer Success L1/L2/L3. Mensajes al cliente en **es-CO**.

## 1. Clasificación inicial (24 h)

| Señal | Track | Owner CS |
| --- | --- | --- |
| NIT empresa + varias copropiedades | **P-ADM** | CCS L2 portafolio |
| Una copropiedad + administradora externa ya definida | **P-COP** | CCS L1 conjunto |
| Consejo sin administradora externa | **P-AUTO** | CCS L1 autogestionado |
| Solo hardware / portería IoT | **P-CTR** | CCS L3 + CTO |

Registrar en CRM interno: `management_company_id` (si aplica), lista `coproperty_id`, plan comercial.

## 2. P-ADM — Administradora (N copropiedades)

### Fase A — Cuenta L1 (días 0–7)

1. Kickoff: owner, alcance N conjuntos, calendario 30/60/90.
2. Crear empresa administradora y usuarios (owner, operaciones, cartera).
3. Plantilla de datos por copropiedad (unidades, coeficientes, contactos).

### Fase B — Por copropiedad (paralelo)

Por cada conjunto:

- [ ] Alta `coproperty_id` + vínculo `coproperty_management` = `PENDING_ONBOARDING`
- [ ] Import unidades / copropietarios
- [ ] Usuarios consejo y portería
- [ ] [Checklist Wompi](../integrations/checklist-onboarding-wompi-coproperty.md) si aplica pagos en línea
- [ ] Pasar a `ACTIVE` cuando portería **o** PQRS en uso real

### Fase C — Primer valor

| Día | Entregable CS |
| --- | --- |
| 30 | ≥1 copropiedad en producción (portería o PQRS) |
| 60 | 50% copropiedades con ≥3 usuarios activos/semana |
| 90 | Plan cartera o integración contable (si contratado) |

## 3. P-AUTO — Conjunto autogestionado

- `management_mode = SELF`; sin `management_company_id`.
- Onboarding **único** conjunto: consejo + portería + PQRS.
- Oferta L1: si contratan administradora después → abrir **M31 lite** (mismo `coproperty_id`).

**vs bajo L1:** P-AUTO no ve portafolio; permisos admin locales. SLA 30 días: mismo hito operativo (portería o PQRS).

## 4. P-COP — Copropiedad bajo administradora existente

- No duplicar L1; invitar usuarios del conjunto con rol scoped.
- Coordinación con contacto P-ADM del portafolio.
- Wompi siempre por `coproperty_id`.

## 5. M31 — Cambio / traspaso de administradora

CS abre caso tipo `M31` y sigue módulo producto:

[modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md)

### CS — checklist resumido

1. Triple consentimiento (acta, saliente, entrante).
2. Paquete exportación datos (plantilla G-MIGRATION-ADMIN).
3. Fecha T0 y corte fiscal (escalar CFO).
4. Handoff Wompi (escalar si cambia beneficiario).
5. Cutover `management_company_id` (escalar CTO); comunicación es-CO a copropietarios.
6. Cierre caso + NPS a 7 días.

### Escalamiento

| Tema | Rol |
| --- | --- |
| Actas, PII, retención | Legal |
| Períodos fiscales, conciliación | CFO |
| RLS, webhooks, MQTT | CTO |

## 6. Plantillas de comunicación (es-CO)

**Bienvenida P-ADM:** «Bienvenidos a GestiaPH. Su portafolio de copropiedades queda bajo la cuenta {empresa}. Próximo paso: cargar la información del primer conjunto.»

**M31 go-live:** «Le informamos que a partir del {fecha} la administración de su copropiedad está a cargo de {administradora entrante}. Los pagos en línea {siguen igual / se actualizan según instructivo adjunto}.»

## 7. SLA CS internos

| Prioridad | Primera respuesta | Resolución objetivo |
| --- | --- | --- |
| Bloqueo onboarding | 4 h hábiles | 2 días |
| M31 en DATA_EXPORT | 4 h | según plan proyecto |
| Incidente pagos post-M31 | 1 h | 4 h |

## Referencias

- [Blueprint RLS](../../architecture/blueprint-tenant-rls.md)
- [Empresa administradora](../../product/modulo-empresa-administradora.md)
- [M28 Directorio](../../product/modulo-directorio-administradoras-licenciadas.md)

---

---
title: Playbook CS — Onboarding cliente GestiaPH
status: draft
dpt: DPT-17
playbooks: P-ADM, P-COP, P-AUTO, P-CTR
locale_comunicacion: es-CO
---

# Playbook operativo — Onboarding cliente

Documento de **Customer Success** (L1/L2/L3). Mensajes al cliente en **es-CO**. Código y tickets internos pueden usar inglés.

## Tipos de cliente

| Código | Descripción | Cuenta raíz en blueprint |
| --- | --- | --- |
| **P-ADM** | Empresa administradora (N copropiedades) | `management_company_id` |
| **P-COP** | Una copropiedad gestionada por administradora L1 | `coproperty_id` + `management_company_id` |
| **P-AUTO** | Conjunto autogestionado (sin administradora externa) | `coproperty_id`; `management_company_id` nulo o entidad autogestionada |
| **P-CTR** | Contrato / titularidad (pagos Wompi, facturación GestiaPH) | Vinculado a P-ADM o P-AUTO |

## Roles CS

| Nivel | Alcance |
| --- | --- |
| L1 | Onboarding estándar, checklist, capacitación portería |
| L2 | Migraciones M31, escalaciones Wompi, multi-PH |
| L3 | Incidentes severos, rollback M31, acuerdos comerciales excepcionales |

## Fase 0 — Pre-kickoff (comercial → CS)

- [ ] Tipo de playbook identificado (P-ADM / P-COP / P-AUTO).
- [ ] Contrato y add-ons registrados.
- [ ] Contactos: decisor, operación diaria, representante legal (si pagos o M31).
- [ ] Copropiedad piloto definida (P-ADM) o única PH (P-COP / P-AUTO).

## P-ADM — Administradora (N copropiedades)

### Semana 1 (D0–D7)

| Día | Actividad | Entregable |
| --- | --- | --- |
| D0 | Kickoff | Acta objetivos 30/60/90 |
| D1–D2 | Alta `management_company`, usuarios Company Admin | Acceso portal |
| D3–D5 | Validación plantilla datos maestros piloto | CSV aprobado |
| D6–D7 | Capacitación portería + PQRS (remota) | Grabación / guía es-CO |

### Semana 2–4 (primer valor 30 días)

- Portería operativa (visitantes o correspondencia según módulos contratados).
- Al menos **1 PQRS** radicado y cerrado en piloto.
- Comunicación a copropietarios: bienvenida + canal oficial.

### D31–D60

- Alta copropiedades 2..N (misma plantilla).
- Revisión permisos RLS y memberships por PH.

### D61–D90

- Informe operativo de uso multi-PH (adopción PQRS/portería; dashboard producto M14 cuando GA).
- Plan módulos fase 2 (cartera, asambleas).

## P-COP — Copropiedad bajo administradora L1

- Mismos hitos operativos que piloto P-ADM en esa PH.
- Contacto primario: administrador de la copropiedad; escalación a Company Admin de la administradora.
- Wompi: titular según contrato P-CTR (administradora vs conjunto).

## P-AUTO — Conjunto autogestionado

| Regla | Detalle |
| --- | --- |
| Soporte | Self-serve + documentación; 2 office hours grupales / mes |
| Escalación L2 | Solo con add-on soporte o incidente severo |
| Datos maestros | Responsabilidad del consejo / delegado |
| Wompi | Titular = representante legal (P-CTR); no heredar cuenta de administradora |

Hitos 30 días: autodiagnóstico completado, **PQRS o reservas** activos, lista portería mínima.

## P-CTR — Pagos y Wompi (transversal)

Checklist por copropiedad:

1. Identificar titular legal y beneficiario.
2. Completar KYC Wompi.
3. Configurar webhook en entorno de la copropiedad.
4. Prueba sandbox + pago real de verificación.
5. Documentar en CRM CS (sin almacenar llaves en tickets).

Para **M31**, ver [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) — cutover Wompi **antes** de cerrar gate G-MIGRATION-ADMIN.

## SLA primer valor

| Métrica | 30 días | 60 días | 90 días |
| --- | --- | --- | --- |
| P-ADM | Piloto portería+PQRS | +2 PH | Informe operativo multi-PH (hasta GA M14) |
| P-COP | Igual piloto en su PH | Comunicaciones | Reservas/avanzado |
| P-AUTO | 1 módulo core live | Pagos opcional | Evaluación upgrade M28 |

Tiempos de respuesta: ver tabla en [debate-ccs.md](debates/debate-ccs.md) (ronda 5).

## Plantillas de comunicación (es-CO)

- Bienvenida copropietarios (nombre conjunto, canal PQRS, horario portería).
- Aviso M31 (cambio administradora, fecha corte, contacto entrante).
- Post-cutover (confirmación, enlaces pago si aplica).

## Escalación

| Situación | Destino |
| --- | --- |
| M31 en ventana | L2 + CTO on-call |
| Fallo import / RLS | CTO; bloquear cutover |
| Disputa Legal tripartito | Legal cliente + GestiaPH Legal |
| Churn P-AUTO por soporte | Comercial + CCS (oferta add-on) |

## Cierre de onboarding

- Checklist 90 días completado o excepción documentada (DPT-17).
- Traspaso a cuenta **estable** (CSM L1 o success digital P-AUTO).
- NPS o encuesta breve es-CO.

## Referencias

- [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) (M31)
- [mercado-inicial-colombia.md](../product/mercado-inicial-colombia.md)
- [glossario-es-co.md](../product/glossario-es-co.md)