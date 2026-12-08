---
title: Debate — integrações externas GestiaPH
status: accepted
locale: pt-BR
audience: engenharia, produto, operações
date: 2026-12-07
references:
  - docs/engineering/integracion-wompi.md
  - docs/engineering/integracion-hardware-acceso.md
  - docs/engineering/integracion-comunicaciones-whatsapp.md
  - docs/architecture/adr/ADR-002-wompi-payment-flow.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
---

# Debate de integrações — GestiaPH

**Papel facilitador:** Eng. Integrações.  
**Objetivo:** fechar premissas, dependências externas e riesgos antes de implementar cartera, portería IoT y comunicaciones.

**Leitura base (quando existirem no repo / OKF):**

| Artefacto | Tema esperado |
| --- | --- |
| [integracion-wompi.md](../../engineering/integracion-wompi.md) | Checkout, tokens, ambiente Bancolombia/Wompi |
| [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | OEM, protocolos, edge en conjunto |
| ADR-002 | Decisión de pasarela y modelo de conciliación |
| ADR-004 | Adapters OEM acceso (ZKTeco/Hikvision H1) + eventos MQTT |

**Contexto de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) — tenant = copropiedad, COP, `America/Bogota`, cartera y portería como palancas de valor.

**Tom de cada rodada:** postura **crítica** — asumir que el proveedor fallará, que el compliance cambiará y que el primer diseño será el que más cuesta migrar.

---

## Rodada 1 — Wompi sandbox → producción

### Escopo del debate

Pasar de integración de laboratorio (sandbox Wompi) a cobro real de **cuotas de administración** y pagos puntuales, sin acoplar el núcleo multi-tenant a un solo PSP.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Go rápido** | Wompi es estándar de mercado CO; sandbox suficiente para MVP cartera. |
| **Go cauteloso** | Producción exige KYC comercial, llaves rotadas, límites y responsabilidad PCI-ish vía hosted checkout. |
| **Escéptico** | Un solo PSP sin abstracción bloquea expansión LATAM y renegociación de fees. |

### Preguntas críticas

1. ¿El flujo es **redirect / widget Wompi** (datos de tarjeta fuera de GestiaPH) o hay intención de tokenización propia? Cualquier PAN en nuestra infraestructura es red flag.
2. ¿Quién es el **comercio titular** del contrato Wompi — GestiaPH (agregador) o cada administradora/copropiedad? Esto define split de pagos, facturación y chargebacks.
3. ¿Sandbox replica **webhooks, estados finales y timeouts** idénticos a prod? Si no, los tests de conciliación son teatro.
4. ¿Hay **montos mínimos, comisiones y retenciones** que hagan inviable el cobro de cuotas pequeñas?
5. ¿Rollback: si Wompi rechaza el go-live, hay **PSP alternativo** (ePayco, etc.) ya evaluado o meses de retrabajo?

### Riesgos

- Go-live sin contrato firmado y ambiente prod configurado por copropiedad → dinero en limbo y soporte manual.
- Mezclar `reference` / `idempotency` del cliente con IDs internos → duplicados o pagos no aplicados a la unidad correcta.
- Usar llaves de sandbox en staging expuesto → fraude o bloqueo de cuenta comercial.

### Criterios de salida (decisión)

- [ ] Modelo comercial documentado (quién contrata Wompi).
- [ ] Flujo solo **hosted** aprobado por seguridad.
- [ ] Checklist Bancolombia/Wompi prod: llaves, URL webhook, IPs si aplica.
- [ ] Plan de **segunda pasarela** mínimo a nivel de interfaz interna (`PaymentProvider`), aunque la impl inicial sea solo Wompi.

### Entregable

Actualizar `integracion-wompi.md` + ADR-002 con diagrama de estados de transacción y responsables por ambiente.

---

## Rodada 2 — Webhooks y idempotencia

### Escopo del debate

Wompi (y futuros PSPs) notifican de forma **asíncrona y repetida**. La API debe ser correcta bajo entrega duplicada, fuera de orden y tardía.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **“200 OK siempre”** | Evitar reintentos infinitos del PSP. |
| **“Validar firma primero”** | Sin HMAC/secret, el endpoint es un vector de fraude. |
| **Escéptico** | Procesar en el request del webhook es conveniente hasta que un pico tumba PostgreSQL. |

### Preguntas críticas

1. ¿Idempotencia por **`event_id` del PSP**, por `(payment_id, status)` o por clave de negocio `coproperty_id + ledger_entry_id`? Tres capas distintas; confundirlas genera bugs silenciosos.
2. ¿El handler responde **200 tras persistir en outbox** o tras aplicar cartera? Si es lo segundo, timeouts del PSP re-disparan eventos ya aplicados.
3. ¿Ventana de **reordenamiento** (evento `APPROVED` antes de `PENDING`)? ¿Se permite estado regresivo en la máquina de estados?
4. ¿Webhooks detrás de **WAF/CDN** con body raw para firma? Alterar el body invalida HMAC.
5. ¿Redis/PostgreSQL para dedupe — TTL mayor que el peor caso de reintento del PSP (días)?

### Riesgos

- Doble acreditación de cuota → confianza del administrador destruida; reverso manual costoso.
- Webhook sin auth → atacante marca pagos como aprobados.
- Procesamiento síncrono → cold start / lock en fila bloquea portería y PQRS en el mismo API.

### Criterios de salida

- [ ] Tabla `payment_webhook_events` (o equivalente) con unique constraint en `provider_event_id`.
- [ ] Patrón **outbox + worker** (Redis queue o job table) documentado en ADR-002.
- [ ] Tests de **replay** (mismo payload N veces, orden invertido).
- [ ] Runbook: “pago aprobado en Wompi, no reflejado en GestiaPH”.

### Entregable

Contrato OpenAPI del endpoint webhook + secuencia Mermaid en `integracion-wompi.md`.

```mermaid
sequenceDiagram
  participant W as Wompi
  participant API as apps/api
  participant OB as Outbox/Queue
  participant DB as PostgreSQL
  W->>API: POST webhook (signed)
  API->>API: Verify signature
  API->>DB: INSERT event idempotent
  API-->>W: 200 OK
  OB->>DB: Apply payment + ledger
```

---

## Rodada 3 — PT DIAN shortlist y SLA

### Escopo del debate

**Proveedor Tecnológico (PT)** para facturación electrónica DIAN (cartera y eventualmente otros documentos). Shortlist, SLAs y responsabilidad legal no son “detalle de integración” — son riesgo regulatorio.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **PT todo-en-uno** | API única emite, timbra y envía correo al copropietario. |
| **Siigo / ERP como fuente** | GestiaPH solo exporta; factura vive fuera. Menos scope, menos control UX. |
| **Escéptico** | DIAN cambia resoluciones; PT pequeño desaparece; quedan XML huérfanos. |

### Preguntas críticas

1. ¿GestiaPH emite **factura de cuota** a nombre de la copropiedad (NIT del conjunto) o solo **recibo / estado de cuenta** sin FE? Error aqui = asesoría legal obligatoria.
2. Shortlist: ¿criterios **ponderados** (uptime DIAN, soporte, costo por FE, API REST, ambiente habilitación)? ¿Hay dos PT en shortlist o dependencia monopsonio?
3. SLA: **disponibilidad API del PT** vs plazo legal de entrega al adquirente — ¿quién compensa si DIAN rechaza por culpa del PT?
4. ¿Modo **contingencia** (días sin servicio DIAN) está en el contrato PT y en nuestra UI (cola de emisión)?
5. ¿Multi-tenant: un API key por copropiedad o pool GestiaPH con resolución por NIT? Aislamiento y auditoría.

### Riesgos

- Prometer “facturación electrónica incluida” sin habilitación por NIT de cada conjunto.
- Almacenar XML/PDF sin política de retención (Ley 527 / contabilidad).
- Acoplar modelo de cartera al esquema XML de un solo PT → migración imposible en temporada de cierre.

### Criterios de salida

- [ ] Shortlist **máx. 3 PT** con matriz de scoring firmada por producto + CFO.
- [ ] SLA mínimo escrito: % uptime, tiempo de soporte, penalidades.
- [ ] Abstracción `ElectronicInvoiceProvider` — al menos stubs para PT #2.
- [ ] Flujo de habilitación DIAN por copropiedad checklist (no automatismo mágico).

### Entregable

Sección en spec cartera + nota ADR dedicada (o extensión ADR-002) con matriz PT; investigación DIAN en `brain/research/` si aplica.

---

## Rodada 4 — Proveedor WhatsApp (BSP)

### Escopo del debate

Comunicaciones al conjunto ([mercado-inicial-colombia](../../product/mercado-inicial-colombia.md): avisos, portería). WhatsApp Business Platform vía **BSP** (Meta Cloud API directa u intermediario).

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Cloud API directa** | Menos margen BSP; más trabajo compliance y ops. |
| **BSP regional** | Onboarding y plantillas más rápido; lock-in y costo por mensaje. |
| **Escéptico** | Sin opt-in claro, spam → bloqueo de línea y daño de marca GestiaPH. |

### Preguntas críticas

1. ¿**Un número WABA por copropiedad** o número GestiaPH con routing por tenant? Multi-tenant en un WABA complica políticas Meta y facturación.
2. ¿Plantillas (**HSM**) para qué eventos — solo transaccionales (visita, paquete) o marketing? Mezclar viola política y sube costo.
3. ¿Copropietario **opt-in** demostrable (timestamp, canal, texto)? ¿Baja y bloqueo?
4. ¿BSP provee **SLA de entrega y webhook de estado** (sent, delivered, read, failed)? ¿Idempotencia de callbacks similar a Wompi?
5. ¿Fallback **email/SMS** cuando WhatsApp falla o usuario sin app? ¿Quién paga SMS en CO?

### Riesgos

- Cuenta Meta **quality rating** bajo por plantillas genéricas → throttling en emergencia (corte de agua, seguridad).
- PII en mensajes (cédula, placa) sin cifrado en tránsito/reposo según política BSP.
- Costo variable por mensaje no modelado en pricing GestiaPH.

### Criterios de salida

- [ ] BSP elegido o shortlist de 2 con costo estimado por conjunto/mes.
- [ ] Política de consentimiento y copy **es-CO** revisada (no PT-BR).
- [ ] Integración vía cola; sin envío síncrono en request HTTP del usuario.
- [ ] Límite de rate por `coproperty_id` anti-abuso.

### Entregable

Spec `integracion-comunicaciones-whatsapp.md` (planejado) + eventos de dominio (`VisitorArrived`, `AnnouncementPublished`).

---

## Rodada 5 — ZKTeco + Hikvision H1 lab

### Escopo del debate

Laboratorio **H1** con dos OEM representativos: **ZKTeco** (ecosistema abierto / SDK común en LATAM) y **Hikvision** (presencia fuerte, licencias y restricciones geopolíticas). Objetivo: validar si [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) es viable sin un agente Windows por conjunto.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Agente on-prem por conjunto** | Push/pull hacia API GestiaPH; soporta firmware cerrado. |
| **MQTT directo desde dispositivo** | Menos piezas; no todo OEM publica en broker estándar. |
| **Escéptico** | Dahua, HID, Suprema luego exigen N protocolos — ¿SCOPE infinito? |

### Preguntas críticas

1. ¿H1 prueba **solo lectura de eventos** (puerta abierta, tarjeta rechazada) o también **escritura** (alta visitante / QR)? Escritura multiplica riesgo de seguridad física.
2. ZKTeco: ¿modelo con **API HTTP**, SDK C#, push a servidor, o solo ZKBio/Attendance? ¿Firmware soportado en CO tiene canal seguro?
3. Hikvision: ¿**ISAPI / Hik-Connect** permitido contractualmente para integrador SaaS? ¿Restricción de cloud externo?
4. ¿Identidad del visitante en GestiaPH se mapea a **credential id** OEM con TTL y revocación inmediata?
5. ¿Latencia máxima aceptable portería → apertura? Si >3s, el portero abre manual y la integración es decorativa.

### Riesgos

- Lab solo en un modelo de hardware → demo engañosa para otros conjuntos.
- Credenciales OEM por defecto en MQTT/API → incidente de seguridad en conjunto residencial.
- Dependencia de DLL Windows sin plan Linux/container para edge.

### Criterios de salida

- [ ] Acta H1: modelos probados, firmware, protocolo, latencia medida.
- [ ] Decisión **edge agent vs MQTT nativo** por OEM (matriz).
- [ ] Dahua / HID / Suprema en **backlog priorizado**, no en promesa comercial H1.
- [ ] Alineación con ADR-004 (tópicos, no credenciales globales).

### Entregable

Informe lab en `brain/research/hardware-h1-zk-hik.md` + actualización `integracion-hardware-acceso.md`.

---

## Rodada 6 — MQTT ACL producción

### Escopo del debate

Broker **Mosquitto** ([stack-catalog](../../engineering/stack-catalog.md)) en producción: autenticación, **ACL por copropiedad/unidad**, TLS, y separación dev/staging/prod (ADR-004).

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Usuario MQTT por copropiedad** | ACL simple; muchas credenciales que rotar. |
| **Certificado por edge agent** | Fuerte; operación pesada para administradoras pequeñas. |
| **Escéptico** | ACL mal configurada = un conjunto lee tópicos de otro (multitenancy roto). |

### Preguntas críticas

1. ¿Patrón de tópico **`gestiaph/{coproperty_id}/{unit_id|device_id}/{event}`** con deny-by-default a nivel broker?
2. ¿**MQTT 3.1.1 vs 5** — propiedades y shared subscriptions necesarias o YAGNI hasta escala?
3. ¿Dispositivos en VLAN del conjunto hablan con **broker cloud** o **bridge local**? NAT y caída de internet dejan portería ciega.
4. ¿Rotación de password/cert sin redeploy de todos los readers? ¿Revocación en <1 min?
5. ¿Monitoreo: métricas de conexiones anómalas, `ACL deny` logs, alertas?

### Riesgos

- Broker expuesto en `1883` sin TLS → credential sniffing en WiFi de portería.
- `coproperty_id` adivinable (UUID v4 vs secuencial) en tópico → enumeración.
- Mismo broker dev/prod → fuzzing accidental desde laptop de dev.

### Criterios de salida

- [ ] Archivo ACL versionado (plantilla) + proceso de provisión por tenant.
- [ ] TLS obligatorio prod; puerto anónimo deshabilitado.
- [ ] Prueba de penetración interna: tenant A no subscribe tenant B.
- [ ] Runbook caída broker (modo degradado portería).

### Entregable

ADR-004 actualizado + diagrama en [architecture/overview.md](../../architecture/overview.md) cuando ACL esté fijado.

```mermaid
flowchart TB
  subgraph tenant_a [Copropiedad A]
    EA[Edge agent]
  end
  subgraph mqtt [MQTT prod TLS]
    BR[Mosquitto + ACL]
  end
  API[apps/api]
  EA -->|publish/subscribe scoped| BR
  API -->|backend client ACL| BR
```

---

## Rodada 7 — Síntesis: dependencias externas y riesgos

### Mapa consolidado

| Dependencia | Tipo | Criticidad negocio | Dueño interno | Estado debate |
| --- | --- | --- | --- | --- |
| Wompi | PSP / pagos | Alta (cartera) | Integraciones + Backend | R1–R2 |
| Webhooks / cola | Interno | Alta | Backend | R2 |
| PT DIAN | Facturación FE | Alta (legal/fin) | Producto + CFO | R3 |
| WhatsApp BSP | Comunicaciones | Media-alta | Producto + Integraciones | R4 |
| ZKTeco / Hikvision | Acceso físico | Alta (portería) | IoT + Integraciones | R5 |
| Mosquitto ACL | Infra IoT | Alta (seguridad MT) | Platform + IoT | R6 |
| Dahua, HID, Suprema | Acceso (fase 2) | Media | IoT | Backlog post-H1 |

### Cadena de dependencias (orden sugerido)

1. **ADR-002 + Wompi sandbox** estable → webhooks/idempotencia (R2) en paralelo con diseño cartera.
2. **PT DIAN shortlist** antes de prometer FE en contrato comercial; puede ir en paralelo si MVP es solo recibo.
3. **MQTT ACL (R6)** antes de conectar cualquier edge real en prod — incluso antes de más OEMs.
4. **Lab H1 (R5)** valida edge; **WhatsApp (R4)** puede adelantarse si portería aún es manual, pero opt-in es prerequisito legal/comercial.

### Top riesgos residuales (postura crítica final)

| # | Riesgo | Mitigación mínima |
| --- | --- | --- |
| 1 | Monopsonio PSP + PT | Interfaces internas + segundo proveedor en roadmap 12m |
| 2 | Multitenancy roto (webhook o MQTT) | Tests de aislamiento automatizados en CI |
| 3 | Scope OEM ilimitado | Matriz OEM con “soportado / roadmap / no soportado” público interno |
| 4 | Ops sin runbooks | Un runbook por integración antes de prod |
| 5 | Secretos en `.env` plano | Secret manager + rotación (ver [overview](../../architecture/overview.md)) |

### Decisiones explícitas pendientes (votación programa)

1. Titular comercial Wompi: GestiaPH vs copropiedad.
2. PT DIAN #1 y SLA objetivo.
3. BSP WhatsApp o Cloud API directa.
4. Edge: agente único GestiaPH vs partners instaladores.
5. Fecha corte “sin MQTT anónimo en prod”.

### Próximos pasos documentales

1. **Guías en repo principal (CEO):** [integracion-wompi.md](../../engineering/integracion-wompi.md), [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md), [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md), [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md); WhatsApp [stub](../../engineering/integracion-comunicaciones-whatsapp.md).
2. Espejo ADR-002 / ADR-004 en OKF (`brain/`) — opcional; `npm run brain:bootstrap` cuando autorizado.
3. **Votación pendente (rodada 7):** cinco decisiones listadas arriba — CEO + usuario; sem código até fechar.
4. Revisión cruzada: seguridad (R2, R6), legal (R3), CPO (R4 messaging).

---

## Registro de sesión

| Campo | Valor |
| --- | --- |
| Facilitador | Eng. Integrações (worker `gestiaph-integ`, dispatch `ctx_6be3a693e499`) |
| Participantes | Debate documental 7 rodadas; **Judge** (mandato usuário) |
| Fecha sesión | 2026-12-09 (merge docs main); **Julgamento D1–D5:** 2026-12-08 |
| Conclusões vinculantes | Guias Wompi/hardware/WhatsApp no `main`; ADRs canónicos `ADR-002-wompi-payment-flow`, `ADR-004-access-oem-adapters` (não criar duplicatas `*-pagos-wompi-webhooks` / `*-mqtt-acl-acceso`). Lab H1: [acta-lab-h1-hardware.md](../acta-lab-h1-hardware.md). Revisão: [revisao-cruzada-integracoes.md](../revisao-cruzada-integracoes.md). **Decisões D1–D5:** [judge-avaliacao-decisoes.md](../judge-avaliacao-decisoes.md) → [decisoes-pendentes-integracoes.md](../decisoes-pendentes-integracoes.md) `decided`. |
| CEO accept | 2026-12-08 — rodada 7 votos absorvidos pelo Judge; debate `accepted`; implementação bloqueada gate 4 |

---

---
title: Debate — integrações externas GestiaPH
status: draft
locale: pt-BR
audience: engenharia, produto, operações
date: 2026-12-07
references:
  - docs/engineering/integracion-wompi.md
  - docs/engineering/integracion-hardware-acceso.md
  - docs/engineering/integracion-comunicaciones-whatsapp.md
  - docs/architecture/adr/ADR-002-wompi-payment-flow.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
---

# Debate de integrações — GestiaPH

**Papel facilitador:** Eng. Integrações.  
**Objetivo:** fechar premissas, dependências externas e riesgos antes de implementar cartera, portería IoT y comunicaciones.

**Leitura base (quando existirem no repo / OKF):**

| Artefacto | Tema esperado |
| --- | --- |
| [integracion-wompi.md](../../engineering/integracion-wompi.md) | Checkout, tokens, ambiente Bancolombia/Wompi |
| [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) | OEM, protocolos, edge en conjunto |
| ADR-002 | Decisión de pasarela y modelo de conciliación |
| ADR-004 | Adapters OEM acceso (ZKTeco/Hikvision H1) + eventos MQTT |

**Contexto de producto:** [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) — tenant = copropiedad, COP, `America/Bogota`, cartera y portería como palancas de valor.

**Tom de cada rodada:** postura **crítica** — asumir que el proveedor fallará, que el compliance cambiará y que el primer diseño será el que más cuesta migrar.

---

## Rodada 1 — Wompi sandbox → producción

### Escopo del debate

Pasar de integración de laboratorio (sandbox Wompi) a cobro real de **cuotas de administración** y pagos puntuales, sin acoplar el núcleo multi-tenant a un solo PSP.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Go rápido** | Wompi es estándar de mercado CO; sandbox suficiente para MVP cartera. |
| **Go cauteloso** | Producción exige KYC comercial, llaves rotadas, límites y responsabilidad PCI-ish vía hosted checkout. |
| **Escéptico** | Un solo PSP sin abstracción bloquea expansión LATAM y renegociación de fees. |

### Preguntas críticas

1. ¿El flujo es **redirect / widget Wompi** (datos de tarjeta fuera de GestiaPH) o hay intención de tokenización propia? Cualquier PAN en nuestra infraestructura es red flag.
2. ¿Quién es el **comercio titular** del contrato Wompi — GestiaPH (agregador) o cada administradora/copropiedad? Esto define split de pagos, facturación y chargebacks.
3. ¿Sandbox replica **webhooks, estados finales y timeouts** idénticos a prod? Si no, los tests de conciliación son teatro.
4. ¿Hay **montos mínimos, comisiones y retenciones** que hagan inviable el cobro de cuotas pequeñas?
5. ¿Rollback: si Wompi rechaza el go-live, hay **PSP alternativo** (ePayco, etc.) ya evaluado o meses de retrabajo?

### Riesgos

- Go-live sin contrato firmado y ambiente prod configurado por copropiedad → dinero en limbo y soporte manual.
- Mezclar `reference` / `idempotency` del cliente con IDs internos → duplicados o pagos no aplicados a la unidad correcta.
- Usar llaves de sandbox en staging expuesto → fraude o bloqueo de cuenta comercial.

### Criterios de salida (decisión)

- [ ] Modelo comercial documentado (quién contrata Wompi).
- [ ] Flujo solo **hosted** aprobado por seguridad.
- [ ] Checklist Bancolombia/Wompi prod: llaves, URL webhook, IPs si aplica.
- [ ] Plan de **segunda pasarela** mínimo a nivel de interfaz interna (`PaymentProvider`), aunque la impl inicial sea solo Wompi.

### Entregable

Actualizar `integracion-wompi.md` + ADR-002 con diagrama de estados de transacción y responsables por ambiente.

---

## Rodada 2 — Webhooks y idempotencia

### Escopo del debate

Wompi (y futuros PSPs) notifican de forma **asíncrona y repetida**. La API debe ser correcta bajo entrega duplicada, fuera de orden y tardía.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **“200 OK siempre”** | Evitar reintentos infinitos del PSP. |
| **“Validar firma primero”** | Sin HMAC/secret, el endpoint es un vector de fraude. |
| **Escéptico** | Procesar en el request del webhook es conveniente hasta que un pico tumba PostgreSQL. |

### Preguntas críticas

1. ¿Idempotencia por **`event_id` del PSP**, por `(payment_id, status)` o por clave de negocio `coproperty_id + ledger_entry_id`? Tres capas distintas; confundirlas genera bugs silenciosos.
2. ¿El handler responde **200 tras persistir en outbox** o tras aplicar cartera? Si es lo segundo, timeouts del PSP re-disparan eventos ya aplicados.
3. ¿Ventana de **reordenamiento** (evento `APPROVED` antes de `PENDING`)? ¿Se permite estado regresivo en la máquina de estados?
4. ¿Webhooks detrás de **WAF/CDN** con body raw para firma? Alterar el body invalida HMAC.
5. ¿Redis/PostgreSQL para dedupe — TTL mayor que el peor caso de reintento del PSP (días)?

### Riesgos

- Doble acreditación de cuota → confianza del administrador destruida; reverso manual costoso.
- Webhook sin auth → atacante marca pagos como aprobados.
- Procesamiento síncrono → cold start / lock en fila bloquea portería y PQRS en el mismo API.

### Criterios de salida

- [ ] Tabla `payment_webhook_events` (o equivalente) con unique constraint en `provider_event_id`.
- [ ] Patrón **outbox + worker** (Redis queue o job table) documentado en ADR-002.
- [ ] Tests de **replay** (mismo payload N veces, orden invertido).
- [ ] Runbook: “pago aprobado en Wompi, no reflejado en GestiaPH”.

### Entregable

Contrato OpenAPI del endpoint webhook + secuencia Mermaid en `integracion-wompi.md`.

```mermaid
sequenceDiagram
  participant W as Wompi
  participant API as apps/api
  participant OB as Outbox/Queue
  participant DB as PostgreSQL
  W->>API: POST webhook (signed)
  API->>API: Verify signature
  API->>DB: INSERT event idempotent
  API-->>W: 200 OK
  OB->>DB: Apply payment + ledger
```

---

## Rodada 3 — PT DIAN shortlist y SLA

### Escopo del debate

**Proveedor Tecnológico (PT)** para facturación electrónica DIAN (cartera y eventualmente otros documentos). Shortlist, SLAs y responsabilidad legal no son “detalle de integración” — son riesgo regulatorio.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **PT todo-en-uno** | API única emite, timbra y envía correo al copropietario. |
| **Siigo / ERP como fuente** | GestiaPH solo exporta; factura vive fuera. Menos scope, menos control UX. |
| **Escéptico** | DIAN cambia resoluciones; PT pequeño desaparece; quedan XML huérfanos. |

### Preguntas críticas

1. ¿GestiaPH emite **factura de cuota** a nombre de la copropiedad (NIT del conjunto) o solo **recibo / estado de cuenta** sin FE? Error aqui = asesoría legal obligatoria.
2. Shortlist: ¿criterios **ponderados** (uptime DIAN, soporte, costo por FE, API REST, ambiente habilitación)? ¿Hay dos PT en shortlist o dependencia monopsonio?
3. SLA: **disponibilidad API del PT** vs plazo legal de entrega al adquirente — ¿quién compensa si DIAN rechaza por culpa del PT?
4. ¿Modo **contingencia** (días sin servicio DIAN) está en el contrato PT y en nuestra UI (cola de emisión)?
5. ¿Multi-tenant: un API key por copropiedad o pool GestiaPH con resolución por NIT? Aislamiento y auditoría.

### Riesgos

- Prometer “facturación electrónica incluida” sin habilitación por NIT de cada conjunto.
- Almacenar XML/PDF sin política de retención (Ley 527 / contabilidad).
- Acoplar modelo de cartera al esquema XML de un solo PT → migración imposible en temporada de cierre.

### Criterios de salida

- [ ] Shortlist **máx. 3 PT** con matriz de scoring firmada por producto + CFO.
- [ ] SLA mínimo escrito: % uptime, tiempo de soporte, penalidades.
- [ ] Abstracción `ElectronicInvoiceProvider` — al menos stubs para PT #2.
- [ ] Flujo de habilitación DIAN por copropiedad checklist (no automatismo mágico).

### Entregable

Sección en spec cartera + nota ADR dedicada (o extensión ADR-002) con matriz PT; investigación DIAN en `brain/research/` si aplica.

---

## Rodada 4 — Proveedor WhatsApp (BSP)

### Escopo del debate

Comunicaciones al conjunto ([mercado-inicial-colombia](../../product/mercado-inicial-colombia.md): avisos, portería). WhatsApp Business Platform vía **BSP** (Meta Cloud API directa u intermediario).

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Cloud API directa** | Menos margen BSP; más trabajo compliance y ops. |
| **BSP regional** | Onboarding y plantillas más rápido; lock-in y costo por mensaje. |
| **Escéptico** | Sin opt-in claro, spam → bloqueo de línea y daño de marca GestiaPH. |

### Preguntas críticas

1. ¿**Un número WABA por copropiedad** o número GestiaPH con routing por tenant? Multi-tenant en un WABA complica políticas Meta y facturación.
2. ¿Plantillas (**HSM**) para qué eventos — solo transaccionales (visita, paquete) o marketing? Mezclar viola política y sube costo.
3. ¿Copropietario **opt-in** demostrable (timestamp, canal, texto)? ¿Baja y bloqueo?
4. ¿BSP provee **SLA de entrega y webhook de estado** (sent, delivered, read, failed)? ¿Idempotencia de callbacks similar a Wompi?
5. ¿Fallback **email/SMS** cuando WhatsApp falla o usuario sin app? ¿Quién paga SMS en CO?

### Riesgos

- Cuenta Meta **quality rating** bajo por plantillas genéricas → throttling en emergencia (corte de agua, seguridad).
- PII en mensajes (cédula, placa) sin cifrado en tránsito/reposo según política BSP.
- Costo variable por mensaje no modelado en pricing GestiaPH.

### Criterios de salida

- [ ] BSP elegido o shortlist de 2 con costo estimado por conjunto/mes.
- [ ] Política de consentimiento y copy **es-CO** revisada (no PT-BR).
- [ ] Integración vía cola; sin envío síncrono en request HTTP del usuario.
- [ ] Límite de rate por `coproperty_id` anti-abuso.

### Entregable

Spec `integracion-comunicaciones-whatsapp.md` (planejado) + eventos de dominio (`VisitorArrived`, `AnnouncementPublished`).

---

## Rodada 5 — ZKTeco + Hikvision H1 lab

### Escopo del debate

Laboratorio **H1** con dos OEM representativos: **ZKTeco** (ecosistema abierto / SDK común en LATAM) y **Hikvision** (presencia fuerte, licencias y restricciones geopolíticas). Objetivo: validar si [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md) es viable sin un agente Windows por conjunto.

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Agente on-prem por conjunto** | Push/pull hacia API GestiaPH; soporta firmware cerrado. |
| **MQTT directo desde dispositivo** | Menos piezas; no todo OEM publica en broker estándar. |
| **Escéptico** | Dahua, HID, Suprema luego exigen N protocolos — ¿SCOPE infinito? |

### Preguntas críticas

1. ¿H1 prueba **solo lectura de eventos** (puerta abierta, tarjeta rechazada) o también **escritura** (alta visitante / QR)? Escritura multiplica riesgo de seguridad física.
2. ZKTeco: ¿modelo con **API HTTP**, SDK C#, push a servidor, o solo ZKBio/Attendance? ¿Firmware soportado en CO tiene canal seguro?
3. Hikvision: ¿**ISAPI / Hik-Connect** permitido contractualmente para integrador SaaS? ¿Restricción de cloud externo?
4. ¿Identidad del visitante en GestiaPH se mapea a **credential id** OEM con TTL y revocación inmediata?
5. ¿Latencia máxima aceptable portería → apertura? Si >3s, el portero abre manual y la integración es decorativa.

### Riesgos

- Lab solo en un modelo de hardware → demo engañosa para otros conjuntos.
- Credenciales OEM por defecto en MQTT/API → incidente de seguridad en conjunto residencial.
- Dependencia de DLL Windows sin plan Linux/container para edge.

### Criterios de salida

- [ ] Acta H1: modelos probados, firmware, protocolo, latencia medida.
- [ ] Decisión **edge agent vs MQTT nativo** por OEM (matriz).
- [ ] Dahua / HID / Suprema en **backlog priorizado**, no en promesa comercial H1.
- [ ] Alineación con ADR-004 (tópicos, no credenciales globales).

### Entregable

Informe lab en `brain/research/hardware-h1-zk-hik.md` + actualización `integracion-hardware-acceso.md`.

---

## Rodada 6 — MQTT ACL producción

### Escopo del debate

Broker **Mosquitto** ([stack-catalog](../../engineering/stack-catalog.md)) en producción: autenticación, **ACL por copropiedad/unidad**, TLS, y separación dev/staging/prod (ADR-004).

### Posiciones típicas

| Postura | Argumento |
| --- | --- |
| **Usuario MQTT por copropiedad** | ACL simple; muchas credenciales que rotar. |
| **Certificado por edge agent** | Fuerte; operación pesada para administradoras pequeñas. |
| **Escéptico** | ACL mal configurada = un conjunto lee tópicos de otro (multitenancy roto). |

### Preguntas críticas

1. ¿Patrón de tópico **`gestiaph/{coproperty_id}/{unit_id|device_id}/{event}`** con deny-by-default a nivel broker?
2. ¿**MQTT 3.1.1 vs 5** — propiedades y shared subscriptions necesarias o YAGNI hasta escala?
3. ¿Dispositivos en VLAN del conjunto hablan con **broker cloud** o **bridge local**? NAT y caída de internet dejan portería ciega.
4. ¿Rotación de password/cert sin redeploy de todos los readers? ¿Revocación en <1 min?
5. ¿Monitoreo: métricas de conexiones anómalas, `ACL deny` logs, alertas?

### Riesgos

- Broker expuesto en `1883` sin TLS → credential sniffing en WiFi de portería.
- `coproperty_id` adivinable (UUID v4 vs secuencial) en tópico → enumeración.
- Mismo broker dev/prod → fuzzing accidental desde laptop de dev.

### Criterios de salida

- [ ] Archivo ACL versionado (plantilla) + proceso de provisión por tenant.
- [ ] TLS obligatorio prod; puerto anónimo deshabilitado.
- [ ] Prueba de penetración interna: tenant A no subscribe tenant B.
- [ ] Runbook caída broker (modo degradado portería).

### Entregable

ADR-004 actualizado + diagrama en [architecture/overview.md](../../architecture/overview.md) cuando ACL esté fijado.

```mermaid
flowchart TB
  subgraph tenant_a [Copropiedad A]
    EA[Edge agent]
  end
  subgraph mqtt [MQTT prod TLS]
    BR[Mosquitto + ACL]
  end
  API[apps/api]
  EA -->|publish/subscribe scoped| BR
  API -->|backend client ACL| BR
```

---

## Rodada 7 — Síntesis: dependencias externas y riesgos

### Mapa consolidado

| Dependencia | Tipo | Criticidad negocio | Dueño interno | Estado debate |
| --- | --- | --- | --- | --- |
| Wompi | PSP / pagos | Alta (cartera) | Integraciones + Backend | R1–R2 |
| Webhooks / cola | Interno | Alta | Backend | R2 |
| PT DIAN | Facturación FE | Alta (legal/fin) | Producto + CFO | R3 |
| WhatsApp BSP | Comunicaciones | Media-alta | Producto + Integraciones | R4 |
| ZKTeco / Hikvision | Acceso físico | Alta (portería) | IoT + Integraciones | R5 |
| Mosquitto ACL | Infra IoT | Alta (seguridad MT) | Platform + IoT | R6 |
| Dahua, HID, Suprema | Acceso (fase 2) | Media | IoT | Backlog post-H1 |

### Cadena de dependencias (orden sugerido)

1. **ADR-002 + Wompi sandbox** estable → webhooks/idempotencia (R2) en paralelo con diseño cartera.
2. **PT DIAN shortlist** antes de prometer FE en contrato comercial; puede ir en paralelo si MVP es solo recibo.
3. **MQTT ACL (R6)** antes de conectar cualquier edge real en prod — incluso antes de más OEMs.
4. **Lab H1 (R5)** valida edge; **WhatsApp (R4)** puede adelantarse si portería aún es manual, pero opt-in es prerequisito legal/comercial.

### Top riesgos residuales (postura crítica final)

| # | Riesgo | Mitigación mínima |
| --- | --- | --- |
| 1 | Monopsonio PSP + PT | Interfaces internas + segundo proveedor en roadmap 12m |
| 2 | Multitenancy roto (webhook o MQTT) | Tests de aislamiento automatizados en CI |
| 3 | Scope OEM ilimitado | Matriz OEM con “soportado / roadmap / no soportado” público interno |
| 4 | Ops sin runbooks | Un runbook por integración antes de prod |
| 5 | Secretos en `.env` plano | Secret manager + rotación (ver [overview](../../architecture/overview.md)) |

### Decisiones explícitas pendientes (votación programa)

1. Titular comercial Wompi: GestiaPH vs copropiedad.
2. PT DIAN #1 y SLA objetivo.
3. BSP WhatsApp o Cloud API directa.
4. Edge: agente único GestiaPH vs partners instaladores.
5. Fecha corte “sin MQTT anónimo en prod”.

### Próximos pasos documentales

1. **Guías en repo principal (CEO):** [integracion-wompi.md](../../engineering/integracion-wompi.md), [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md), [ADR-002](../../architecture/adr/ADR-002-wompi-payment-flow.md), [ADR-004](../../architecture/adr/ADR-004-access-oem-adapters.md); WhatsApp [stub](../../engineering/integracion-comunicaciones-whatsapp.md).
2. Espejo ADR-002 / ADR-004 en OKF (`brain/`) — opcional; `npm run brain:bootstrap` cuando autorizado.
3. **Votación pendente (rodada 7):** cinco decisiones listadas arriba — CEO + usuario; sem código até fechar.
4. Revisión cruzada: seguridad (R2, R6), legal (R3), CPO (R4 messaging).

---

## Registro de sesión

| Campo | Valor |
| --- | --- |
| Facilitador | Eng. Integrações |
| Participantes | _preencher_ |
| Fecha sesión | _preencher_ |
| Conclusões vinculantes | _preencher após debate_ |