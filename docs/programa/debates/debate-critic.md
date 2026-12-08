---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-09
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/architecture/overview.md
  - docs/engineering/stack-catalog.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/product/posicionamento-soma-competidores.md
  - docs/programa/critico-revisao-onda-2-m37-m38.md
  - docs/programa/debates/debate-coo.md
  - docs/programa/debates/debate-cso.md
  - docs/programa/debates/debate-chro.md
  - docs/programa/debates/debate-cco.md
  - docs/programa/debates/debate-ccs.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto de lectura (actualizado Crítico + CEO 2026-12-09):** En **repo principal** están versionados [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) (capas A/B/C + união U1–U32), [ceo-orquestracao.md](../ceo-orquestracao.md) (bloques **R9–R10**), los **7 debates transversais** + **5 C-level onda 2** (`debate-coo` … `debate-ccs`, CEO `accepted` 2026-12-08), [catalogo-modulos.md](../catalogo-modulos.md) y [critico-consolidado.md](../critico-consolidado.md) (tabla **G-*** con columna evidencia; backlog **R36–R40** desde [critico-revisao-onda-2-m37-m38.md](../critico-revisao-onda-2-m37-m38.md)). **Implementación en `apps/` bloqueada** por mandato CEO.

**Épicas de referencia (programa):** ver [catalogo-modulos.md](../catalogo-modulos.md) (tabla E0–E6); horizonte 90d en [debate-cto.md](debate-cto.md).

| Épica | Alcance (resumen) |
| --- | --- |
| **E0** | Fundación: auth multi-tenant, RLS, staging, CI fuga tenant |
| **E1** | Portería, paquetería, PQRS, comunicaciones MVP (demo 90d CTO) |
| **E2** | MQTT/OEM ingest, reservas (según capacidad) |
| **E3** | Cartera + pagos Wompi |
| **E4** | Contabilidad, DIAN, NIIF (M13) |
| **E5** | Staff / mantenimiento (M11) |
| **E6** | Asambleas (M10); IA/wallets/OEM ampliado = backlog |

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. ~~Sin doc canónica «soma»~~ **Mitigado (CEO):** [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) versionado; riesgo residual = ventas que ignoren capas A/B/C.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Baja** (doc publicada; vigilar cumplimiento comercial) |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- ~~Publicar posicionamento~~ **Hecho:** congelar comercialmente capas A/B/C en [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md); revisión trimestral CEO.
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Media** |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (G-TENANT, G-LEGAL-MKT).
- Primer segmento: administradoras 1–5 conjuntos, portería+PQRS; RFP enterprise post E3.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

Criterio red team: **GO** = puede iniciarse implementación con gates asignados cumplidos o plan de mitigación aceptado; **NO-GO** = inicio bloqueado hasta gate; **GO condicionado** = solo spikes/documentación.

| Épica | Veredicto | Condición principal | Gates |
| --- | --- | --- | --- |
| **E0** | **GO condicionado** | ADR-001 en OpenKnowledge; staging; test fuga CI | G-TENANT, G-STAGING |
| **E1** | **GO condicionado** | E0 merge blocker verde; MQTT mTLS; PWA offline cola | G-TENANT, G-OPS (runbook borrador) |
| **E2** | **NO-GO** (GA) / **GO** (dev interno) | DPA + disclaimers PQRS; checklist marketing | G-LEGAL-PQRS, G-LEGAL-MKT, G-LEGAL-MSA |
| **E3** | **GO condicionado** | E1/E2 estables; OTel solo staging | G-TENANT |
| **E4** | **NO-GO** | ADR FE DIAN + PSP + aislamiento fiscal tenant | G-FISC, G-PAY |
| **E5** | **NO-GO** | Abogado: modalidad asamblea + disclaimers acta | G-LEGAL-ASM |
| **E6** | **NO-GO** | 1 OEM ref + G-IA + decisión nativo/Capacitor | G-HW-OEM, G-IA, G-PAY |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar scaffold técnico E0–E1 | **GO** con gates |
| Vender «soma de todos» como producto cerrado | **NO-GO** hasta E3–E6 maduros y gates G-FISC/G-PAY; doc posicionamiento **sí** publicado |
| Lanzamiento comercial pagado Colombia | **NO-GO** sin G-LEGAL-MSA + G-TENANT + al menos E1 usable |
| IA en marketing principal | **NO-GO** sin G-IA |

---

## Rodada 11 — C-level onda 2 (COO–CCS) y M37/M38

Fuente detallada: [critico-revisao-onda-2-m37-m38.md](../critico-revisao-onda-2-m37-m38.md). Síntesis CEO: debates onda 2 **`accepted`** con gates abiertos; **GO doc** / **NO-GO GA** donde aplica.

| Debate | Hallazgos alta (red team) | Gates / backlog |
| --- | --- | --- |
| [debate-coo.md](debate-coo.md) | SLA numérico en marketing sin piloto | **G-OPS** (copy qualitativo; [runbook-porteria-mqtt](../../ops/runbook-porteria-mqtt.md)) |
| [debate-cso.md](debate-cso.md) | Cinco OEM prometidos en GA | **G-HW-OEM** / **R36** — 1 OEM lab |
| [debate-chro.md](debate-chro.md) | PILA / evaluación / GPS laboral | **G-RH-LABORAL**, **G-RH-EVAL**, **G-RH-PAYROLL-EXPORT**, **G-DPA-GEO** — [detalle es-CO](debate-chro-detalle-es-co.md) |
| [debate-cco.md](debate-cco.md) | Ads sectoriales; patrocinio M28 | **G-ADS** / **R40**; **G-MEDIA**, **G-MARKETPLACE** |
| [debate-ccs.md](debate-ccs.md) | M31 sin acta Legal; SAC 24×7 comercial | **G-MIGRATION-ADMIN** / **R39**; **G-SAC-TIER** |
| M37 / M38 | PII en log; Gmail 1581; OAuth L1/L2 UI | **G-OBS-DASHBOARD** / **R37**; **G-GOOGLE-WORKSPACE** / **R38**; modos A–D en onboarding |

**Veredicto onda 2:** condicionado — cerrar owners Legal/Ops/CTO en gates antes de GA M20–M31, M37–M38. Gate ítem 4 código: **NO-GO** sin cambio CEO.

---

## Síntesis CEO R9–R10 (punteros)

| Bloque | Doc | Nota red team |
| --- | --- | --- |
| **R9** Riscos e dependências | [ceo-orquestracao.md](../ceo-orquestracao.md#r9--riscos-e-dependências-síntese-ceo) | Top 10 + cadena D1→D5; G-OPS/R9-H2 abierto hasta runbook P1 operativo |
| **R10** Go / no-go | [ceo-orquestracao.md](../ceo-orquestracao.md#r10--go--no-go-programa-e-desenvolvimento) | **GO doc** / **NO-GO código** hasta orden usuario + gates épica |

## Registro de escalación al programa

| Ítem | Estado 2026-12-09 |
| --- | --- |
| Hallazgos alta → [critico-consolidado.md](../critico-consolidado.md) | Tabla **G-*** + columna **Evidencia / puntero** |
| `posicionamento-soma-competidores.md` | Versionado; R1-H2 **mitigado** (riesgo residual = ventas fuera capas A/B/C) |
| `ceo-orquestracao.md` + 7 debates | En main; R9–R10 cerrados en doc |
| Cerrar gates con owners (CTO, Legal, CFO) | **Pendiente** — MSA abogado, PT DIAN sandbox, CI G-TENANT |
| Acta CEO **G-SCOPE** (firma capas A/B/C) | Opcional; posicionamiento §4.1 listo para sign-off |
| Votación usuario **D1–D5** | [decisoes-pendentes-integracoes.md](../decisoes-pendentes-integracoes.md) |
| Revisión **onda 2** COO–CCS + M37/M38 | **Mergeado** en [critico-consolidado.md](../critico-consolidado.md) (notas gates + **R36–R40**); ver rodada 11 arriba |

*Mantenimiento:* actualizar tras cada gate cerrado; incrementar `last_updated`.*

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-07
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/architecture/overview.md
  - docs/engineering/stack-catalog.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/product/posicionamento-soma-competidores.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto de lectura (2026-12-07):** `docs/programa/` estaba en scaffold; `docs/product/posicionamento-soma-competidores.md` **aún no versionado** en el repositorio. Posicionamiento inferido de [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) (expectativa de módulos PH Fácil, Propi, Conjunto Cerrado App, ComunidadFeliz Colombia, Admina + diferencial IoT/multi-tenant/IA).

**Épicas de referencia (programa):**

| Épica | Alcance (resumen) |
| --- | --- |
| **E0** | Fundación: auth multi-tenant, RLS, Drizzle, CI fuga tenant, staging |
| **E1** | Portería, visitantes, MQTT cloud, PWA portería (horizonte ~90 días CTO) |
| **E2** | PQRS, outbox/eventos, comunicaciones básicas |
| **E3** | Reservas, operación diaria, worker Redis Streams, OTel staging |
| **E4** | Cartera, cuotas, pasarela CO, Siigo / contabilidad, facturación DIAN |
| **E5** | Asambleas, actas, gobierno copropiedad |
| **E6** | IA asistida, mobile nativo/wallets, edge MQTT, **5 OEM** hardware |

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. Sin `posicionamento-soma-competidores.md` versionado, cada rol (CMO, CPO) puede interpretar «soma» distinto → scope creep entre épicas.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Media** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- Publicar y congelar `posicionamento-soma-competidores.md` con **tres capas:** (A) paridad obligatoria por fase, (B) diferenciadores (IoT, RLS, trazabilidad), (C) explícitamente **fuera** hasta épica N.
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Media** |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (G-TENANT, G-LEGAL-MKT).
- Primer segmento: administradoras 1–5 conjuntos, portería+PQRS; RFP enterprise post E3.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

Criterio red team: **GO** = puede iniciarse implementación con gates asignados cumplidos o plan de mitigación aceptado; **NO-GO** = inicio bloqueado hasta gate; **GO condicionado** = solo spikes/documentación.

| Épica | Veredicto | Condición principal | Gates |
| --- | --- | --- | --- |
| **E0** | **GO condicionado** | ADR-001 en OpenKnowledge; staging; test fuga CI | G-TENANT, G-STAGING |
| **E1** | **GO condicionado** | E0 merge blocker verde; MQTT mTLS; PWA offline cola | G-TENANT, G-OPS (runbook borrador) |
| **E2** | **NO-GO** (GA) / **GO** (dev interno) | DPA + disclaimers PQRS; checklist marketing | G-LEGAL-MKT, G-LEGAL-MSA |
| **E3** | **GO condicionado** | E1/E2 estables; OTel solo staging | G-TENANT |
| **E4** | **NO-GO** | ADR FE DIAN + PSP + aislamiento fiscal tenant | G-FISC, G-PAY |
| **E5** | **NO-GO** | Abogado: modalidad asamblea + disclaimers acta | G-LEGAL-ASM |
| **E6** | **NO-GO** | 1 OEM ref + G-IA + decisión nativo/Capacitor | G-HW-OEM, G-IA, G-PAY |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar scaffold técnico E0–E1 | **GO** con gates |
| Vender «soma de todos» como producto cerrado | **NO-GO** hasta E4+E5 maduros y doc posicionamiento |
| Lanzamiento comercial pagado Colombia | **NO-GO** sin G-LEGAL-MSA + G-TENANT + al menos E1 usable |
| IA en marketing principal | **NO-GO** sin G-IA |

---

## Registro de escalación al programa

Hallazgos **alta** abiertos deben reflejarse en [critico-consolidado.md](../critico-consolidado.md). Sincronizar con debates CTO y Legal cuando `posicionamento-soma-competidores.md` y `ceo-orquestracao.md` se versionen.

*Mantenimiento:* actualizar tras cada debate de rol; incrementar `last_updated`.*

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-07
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/architecture/overview.md
  - docs/engineering/stack-catalog.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/product/posicionamento-soma-competidores.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto de lectura (2026-12-07):** `docs/programa/` estaba en scaffold; `docs/product/posicionamento-soma-competidores.md` **aún no versionado** en el repositorio. Posicionamiento inferido de [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) (expectativa de módulos PH Fácil, Propi, Conjunto Cerrado App, ComunidadFeliz Colombia, Admina + diferencial IoT/multi-tenant/IA).

**Épicas de referencia (programa):**

| Épica | Alcance (resumen) |
| --- | --- |
| **E0** | Fundación: auth multi-tenant, RLS, Drizzle, CI fuga tenant, staging |
| **E1** | Portería, visitantes, MQTT cloud, PWA portería (horizonte ~90 días CTO) |
| **E2** | PQRS, outbox/eventos, comunicaciones básicas |
| **E3** | Reservas, operación diaria, worker Redis Streams, OTel staging |
| **E4** | Cartera, cuotas, pasarela CO, Siigo / contabilidad, facturación DIAN |
| **E5** | Asambleas, actas, gobierno copropiedad |
| **E6** | IA asistida, mobile nativo/wallets, edge MQTT, **5 OEM** hardware |

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. Sin `posicionamento-soma-competidores.md` versionado, cada rol (CMO, CPO) puede interpretar «soma» distinto → scope creep entre épicas.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Media** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- Publicar y congelar `posicionamento-soma-competidores.md` con **tres capas:** (A) paridad obligatoria por fase, (B) diferenciadores (IoT, RLS, trazabilidad), (C) explícitamente **fuera** hasta épica N.
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Media** |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (G-TENANT, G-LEGAL-MKT).
- Primer segmento: administradoras 1–5 conjuntos, portería+PQRS; RFP enterprise post E3.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

Criterio red team: **GO** = puede iniciarse implementación con gates asignados cumplidos o plan de mitigación aceptado; **NO-GO** = inicio bloqueado hasta gate; **GO condicionado** = solo spikes/documentación.

| Épica | Veredicto | Condición principal | Gates |
| --- | --- | --- | --- |
| **E0** | **GO condicionado** | ADR-001 en OpenKnowledge; staging; test fuga CI | G-TENANT, G-STAGING |
| **E1** | **GO condicionado** | E0 merge blocker verde; MQTT mTLS; PWA offline cola | G-TENANT, G-OPS (runbook borrador) |
| **E2** | **NO-GO** (GA) / **GO** (dev interno) | DPA + disclaimers PQRS; checklist marketing | G-LEGAL-MKT, G-LEGAL-MSA |
| **E3** | **GO condicionado** | E1/E2 estables; OTel solo staging | G-TENANT |
| **E4** | **NO-GO** | ADR FE DIAN + PSP + aislamiento fiscal tenant | G-FISC, G-PAY |
| **E5** | **NO-GO** | Abogado: modalidad asamblea + disclaimers acta | G-LEGAL-ASM |
| **E6** | **NO-GO** | 1 OEM ref + G-IA + decisión nativo/Capacitor | G-HW-OEM, G-IA, G-PAY |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar scaffold técnico E0–E1 | **GO** con gates |
| Vender «soma de todos» como producto cerrado | **NO-GO** hasta E4+E5 maduros y doc posicionamiento |
| Lanzamiento comercial pagado Colombia | **NO-GO** sin G-LEGAL-MSA + G-TENANT + al menos E1 usable |
| IA en marketing principal | **NO-GO** sin G-IA |

---

## Registro de escalación al programa

Hallazgos **alta** abiertos deben reflejarse en [critico-consolidado.md](../critico-consolidado.md). Sincronizar con debates CTO y Legal cuando `posicionamento-soma-competidores.md` y `ceo-orquestracao.md` se versionen.

*Mantenimiento:* actualizar tras cada debate de rol; incrementar `last_updated`.*

---

---
title: Debate — Agente Crítico (síntese)
status: draft
---

# Debate Crítico — posición de referência

O agente **Crítico** valida propostas dos outros papéis antes da decisão CEO.

## Critérios recorrentes

1. **Consentimiento y legal:** ningún traspaso sin acta y sin revocación explícita de acceso saliente.
2. **Tenant:** mezclar datos entre `coproperty_id` o atar Wompi solo a `management_company_id` — **veto**.
3. **Scope MVP:** no prometer cartera completa ni facturación electrónica en onboarding día 1 sin CFO sign-off.
4. **SLA:** métricas 30/60/90 deben ser medibles con eventos de producto, não promessas vagas.

## Decisões pendentes para rodadas CCS

- ¿P-AUTO puede convertirse a P-ADM sin recrear `coproperty_id`? (preferência: sí, solo cambio `management_mode` + M31 lite)
- ¿Doble lectura saliente post-corte por cuántos días? (propuesta Crítico: 30 días, solo documentos y PQRS cerrados)

Este archivo es **entrada** para [debate-ccs.md](debate-ccs.md) rodada 6 y proposta ao Crítico.

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-07
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/architecture/overview.md
  - docs/engineering/stack-catalog.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/product/posicionamento-soma-competidores.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto de lectura (2026-12-07):** `docs/programa/` estaba en scaffold; `docs/product/posicionamento-soma-competidores.md` **aún no versionado** en el repositorio. Posicionamiento inferido de [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) (expectativa de módulos PH Fácil, Propi, Conjunto Cerrado App, ComunidadFeliz Colombia, Admina + diferencial IoT/multi-tenant/IA).

**Épicas de referencia (programa):**

| Épica | Alcance (resumen) |
| --- | --- |
| **E0** | Fundación: auth multi-tenant, RLS, Drizzle, CI fuga tenant, staging |
| **E1** | Portería, visitantes, MQTT cloud, PWA portería (horizonte ~90 días CTO) |
| **E2** | PQRS, outbox/eventos, comunicaciones básicas |
| **E3** | Reservas, operación diaria, worker Redis Streams, OTel staging |
| **E4** | Cartera, cuotas, pasarela CO, Siigo / contabilidad, facturación DIAN |
| **E5** | Asambleas, actas, gobierno copropiedad |
| **E6** | IA asistida, mobile nativo/wallets, edge MQTT, **5 OEM** hardware |

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. Sin `posicionamento-soma-competidores.md` versionado, cada rol (CMO, CPO) puede interpretar «soma» distinto → scope creep entre épicas.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Media** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- Publicar y congelar `posicionamento-soma-competidores.md` con **tres capas:** (A) paridad obligatoria por fase, (B) diferenciadores (IoT, RLS, trazabilidad), (C) explícitamente **fuera** hasta épica N.
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Media** |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (G-TENANT, G-LEGAL-MKT).
- Primer segmento: administradoras 1–5 conjuntos, portería+PQRS; RFP enterprise post E3.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

Criterio red team: **GO** = puede iniciarse implementación con gates asignados cumplidos o plan de mitigación aceptado; **NO-GO** = inicio bloqueado hasta gate; **GO condicionado** = solo spikes/documentación.

| Épica | Veredicto | Condición principal | Gates |
| --- | --- | --- | --- |
| **E0** | **GO condicionado** | ADR-001 en OpenKnowledge; staging; test fuga CI | G-TENANT, G-STAGING |
| **E1** | **GO condicionado** | E0 merge blocker verde; MQTT mTLS; PWA offline cola | G-TENANT, G-OPS (runbook borrador) |
| **E2** | **NO-GO** (GA) / **GO** (dev interno) | DPA + disclaimers PQRS; checklist marketing | G-LEGAL-MKT, G-LEGAL-MSA |
| **E3** | **GO condicionado** | E1/E2 estables; OTel solo staging | G-TENANT |
| **E4** | **NO-GO** | ADR FE DIAN + PSP + aislamiento fiscal tenant | G-FISC, G-PAY |
| **E5** | **NO-GO** | Abogado: modalidad asamblea + disclaimers acta | G-LEGAL-ASM |
| **E6** | **NO-GO** | 1 OEM ref + G-IA + decisión nativo/Capacitor | G-HW-OEM, G-IA, G-PAY |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar scaffold técnico E0–E1 | **GO** con gates |
| Vender «soma de todos» como producto cerrado | **NO-GO** hasta E4+E5 maduros y doc posicionamiento |
| Lanzamiento comercial pagado Colombia | **NO-GO** sin G-LEGAL-MSA + G-TENANT + al menos E1 usable |
| IA en marketing principal | **NO-GO** sin G-IA |

---

## Registro de escalación al programa

Hallazgos **alta** abiertos deben reflejarse en [critico-consolidado.md](../critico-consolidado.md). Sincronizar con debates CTO y Legal cuando `posicionamento-soma-competidores.md` y `ceo-orquestracao.md` se versionen.

*Mantenimiento:* actualizar tras cada debate de rol; incrementar `last_updated`.*

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-07
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/architecture/overview.md
  - docs/engineering/stack-catalog.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/product/posicionamento-soma-competidores.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto de lectura (2026-12-07):** `docs/programa/` estaba en scaffold; `docs/product/posicionamento-soma-competidores.md` **aún no versionado** en el repositorio. Posicionamiento inferido de [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) (expectativa de módulos PH Fácil, Propi, Conjunto Cerrado App, ComunidadFeliz Colombia, Admina + diferencial IoT/multi-tenant/IA).

**Épicas de referencia (programa):**

| Épica | Alcance (resumen) |
| --- | --- |
| **E0** | Fundación: auth multi-tenant, RLS, Drizzle, CI fuga tenant, staging |
| **E1** | Portería, visitantes, MQTT cloud, PWA portería (horizonte ~90 días CTO) |
| **E2** | PQRS, outbox/eventos, comunicaciones básicas |
| **E3** | Reservas, operación diaria, worker Redis Streams, OTel staging |
| **E4** | Cartera, cuotas, pasarela CO, Siigo / contabilidad, facturación DIAN |
| **E5** | Asambleas, actas, gobierno copropiedad |
| **E6** | IA asistida, mobile nativo/wallets, edge MQTT, **5 OEM** hardware |

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. Sin `posicionamento-soma-competidores.md` versionado, cada rol (CMO, CPO) puede interpretar «soma» distinto → scope creep entre épicas.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Media** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- Publicar y congelar `posicionamento-soma-competidores.md` con **tres capas:** (A) paridad obligatoria por fase, (B) diferenciadores (IoT, RLS, trazabilidad), (C) explícitamente **fuera** hasta épica N.
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Media** |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (G-TENANT, G-LEGAL-MKT).
- Primer segmento: administradoras 1–5 conjuntos, portería+PQRS; RFP enterprise post E3.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

Criterio red team: **GO** = puede iniciarse implementación con gates asignados cumplidos o plan de mitigación aceptado; **NO-GO** = inicio bloqueado hasta gate; **GO condicionado** = solo spikes/documentación.

| Épica | Veredicto | Condición principal | Gates |
| --- | --- | --- | --- |
| **E0** | **GO condicionado** | ADR-001 en OpenKnowledge; staging; test fuga CI | G-TENANT, G-STAGING |
| **E1** | **GO condicionado** | E0 merge blocker verde; MQTT mTLS; PWA offline cola | G-TENANT, G-OPS (runbook borrador) |
| **E2** | **NO-GO** (GA) / **GO** (dev interno) | DPA + disclaimers PQRS; checklist marketing | G-LEGAL-MKT, G-LEGAL-MSA |
| **E3** | **GO condicionado** | E1/E2 estables; OTel solo staging | G-TENANT |
| **E4** | **NO-GO** | ADR FE DIAN + PSP + aislamiento fiscal tenant | G-FISC, G-PAY |
| **E5** | **NO-GO** | Abogado: modalidad asamblea + disclaimers acta | G-LEGAL-ASM |
| **E6** | **NO-GO** | 1 OEM ref + G-IA + decisión nativo/Capacitor | G-HW-OEM, G-IA, G-PAY |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar scaffold técnico E0–E1 | **GO** con gates |
| Vender «soma de todos» como producto cerrado | **NO-GO** hasta E4+E5 maduros y doc posicionamiento |
| Lanzamiento comercial pagado Colombia | **NO-GO** sin G-LEGAL-MSA + G-TENANT + al menos E1 usable |
| IA en marketing principal | **NO-GO** sin G-IA |

---

## Registro de escalación al programa

Hallazgos **alta** abiertos deben reflejarse en [critico-consolidado.md](../critico-consolidado.md). Sincronizar con debates CTO y Legal cuando `posicionamento-soma-competidores.md` y `ceo-orquestracao.md` se versionen.

*Mantenimiento:* actualizar tras cada debate de rol; incrementar `last_updated`.*

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-09
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/product/posicionamento-soma-competidores.md
  - docs/programa/ceo-orquestracao.md
  - docs/programa/catalogo-modulos.md
  - docs/programa/critico-consolidado.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-cfo.md
  - docs/programa/debates/debate-cmo.md
  - docs/programa/debates/debate-cpo.md
  - docs/programa/debates/debate-integracoes.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto (2026-12-09):** Programa CEO versionado — [ceo-orquestracao.md](../ceo-orquestracao.md), [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) (ondas U1–U32 + moat D1–D10), [catalogo-modulos.md](../catalogo-modulos.md) (M1–M14), **7 debates** de rol en `docs/programa/debates/`. **Mandato activo:** solo documentación; **sin código** en `apps/` hasta orden explícita del usuario ([ceo-orquestracao.md](../ceo-orquestracao.md)).

**Épicas E0–E6 (canónico — alineado al catálogo):**

| Épica | Módulos (M*) | Alcance de ingeniería | Horizonte debate CTO |
| --- | --- | --- | --- |
| **E0** | M1, M2 | Auth multi-tenant, `management_company_id`, RLS skeleton, migraciones, CI fuga tenant | Fundación ~21d |
| **E1** | M3, M4, M5, M6 (MVP) | Portería, paquetería, PQRS radicado + outbox plazos, comunicaciones stub, PWA campo | Día ~90 MVP |
| **E2** | M12, M7 (opc.) | Adapter OEM + ingest MQTT cloud; reservas si capacidad | Post-MVP |
| **E3** | M8, M9 | PaymentIntent, Wompi webhook, cartera ledger stub | Fuera día 90 |
| **E4** | M13 | PUC, comprobante manual, cola DIAN sandbox (ADR-003) | Fase contábil |
| **E5** | M11 | Staff tasks + turnos API | P2 operación |
| **E6** | M10 | Asamblea convocatoria MVP (sin certificar legalidad) | P2 gobierno |

> **Corrección red team:** PQRS y comunicaciones viven en **E1**, no E2. IoT/OEM en **E2**; asambleas en **E6**; IA transversal con gate **G-IA** (no épica única).

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. ~~Sin doc canónica «soma»~~ → **mitigado (2026-12-08):** [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) + ondas U/D; riesgo residual = **mensaje moat** (D1–D10) vendido antes de épica.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Baja** — *mitigado doc*; pendiente firma CEO en **G-SCOPE** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- **Hecho:** `posicionamento-soma-competidores.md` publicado (intersección, união U1–U32, moat D1–D10, ondas 1–4). **Pendiente:** acta CEO congelando ventas vs onda ([G-SCOPE](../critico-consolidado.md)).
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de **E1** PQRS (M5) sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Baja** — *ondas 1–4 en posicionamiento* |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (véase [critico-consolidado.md](../critico-consolidado.md)).
- Primer segmento: administradoras 1–5 conjuntos, **E1** (M3–M6); RFP «soma completa» post onda 3–4.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA **E1**; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

**Fuente módulos:** [catalogo-modulos.md](../catalogo-modulos.md). **Mandato CEO:** veredictos de **código** aplican cuando exista orden de implementar; hoy solo **GO documentación** / **NO-GO promesa comercial**.

| Épica | Módulos | Veredicto (programa doc) | Veredicto futuro código | Gates hard |
| --- | --- | --- | --- | --- |
| **E0** | M1, M2 | **GO** spec/ADR | **GO condicionado** | G-TENANT, G-STAGING |
| **E1** | M3–M6 | **GO** wire + copy es-CO | **GO condicionado** | G-TENANT, G-LEGAL-PQRS, G-OPS |
| **E2** | M12, M7 | **GO** diseño OEM/MQTT | **NO-GO** GA hardware | G-HW-OEM |
| **E3** | M8, M9 | **GO** mocks UX-D7 | **NO-GO** cobro real | G-FISC, G-PAY, G-TENANT |
| **E4** | M13 | **GO** debate CFO + ADR-003 | **NO-GO** | G-FISC |
| **E5** | M11 | **GO** journeys staff | **GO condicionado** | G-TENANT |
| **E6** | M10 | **GO** disclaimers legal | **NO-GO** GA asamblea | G-LEGAL-ASM |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar debates + catálogo + ADRs | **GO** |
| Iniciar código `apps/*` (épica E0+) | **NO-GO** — mandato usuario/CEO |
| Vender checklist U1–U32 cerrado | **NO-GO** hasta ondas 3–4 + gates fiscales |
| Demo narrativa P0 (M3, M5, M14 slice) | **GO** con mocks y [gtm-es-co.md](../gtm-es-co.md) |
| IA en homepage como capacidad entregada | **NO-GO** sin **G-IA** |

---

## Crítico (rodada 9 — CEO): riesgos y dependencias

Síntesis alineada a [ceo-orquestracao.md](../ceo-orquestracao.md) R9 y debates de rol.

| # | Riesgo | Severidad | Dependencia | Evidencia doc |
| --- | --- | --- | --- | --- |
| 1 | Scope U1–U32 + D1–D10 sin equipo | Alta | Priorización ondas | posicionamento §4 |
| 2 | PT DIAN aliado no seleccionado | Alta | CEO/comercial | ADR-003, debate-cfo |
| 3 | Promesa Ley 675/DIAN en copy | Alta | Abogado externo | debate-legal |
| 4 | 5 OEM en paralelo | Alta | 1 OEM referencia primero | debate-integracoes, D3 |
| 5 | Fuga multi-tenant | Alta | E0 antes features | debate-cto rodada 1 |
| 6 | Portería P1 sin SLA | Alta | G-OPS runbook | debate-critic R9 |
| 7 | Wompi ≠ factura DIAN | Media | CFO + copy | debate-cfo, modulo-pagos |
| 8 | Piloto hardware inexistente | Media | Integraciones campo | decisões-pendentes |
| 9 | VecinoAI / IA moat prematuro | Media | G-IA, debate-cpo | posicionamento D7 |
| 10 | Merge multi-worktree drift M/E | Media | CEO merge + catálogo | catalogo-modulos |

- **Riscos:** top 3 = fiscal sin PT, legal en marketing, tenant sin RLS en código futuro.
- **Evidência em falta:** habilitación DIAN sandbox; MSA es-CO firmado; demo login competidor (CEO).
- **Decisões:** citofonía build vs partner (ola 4); shortlist PT — pendiente CEO.
- **Veredicto:** **seguir** documentación; **pausar** cualquier sprint de código.

---

## Crítico (rodada 10 — CEO): go / no-go desarrollo

Checklist «puede codar épica» (futuro — **hoy todo NO-GO código**):

| # | Criterio | Estado | Owner |
| --- | --- | --- | --- |
| 1 | Catálogo M1–M14 + criterios UX-D* | Cumplido doc | CPO |
| 2 | ADR-001 auth/RLS redactado | Cumplido doc | CTO |
| 3 | Gates G-* con evidencia registrada | En progreso | Crítico + owners |
| 4 | G-TENANT implementado en CI | Abierto | CTO |
| 5 | G-LEGAL-MSA antes cliente real | Abierto | Legal + CFO |
| 6 | Usuario autoriza código | **No** | CEO / usuario |

- **Veredicto CEO registrado:** **GO E0 solo documentación**; **NO-GO E1 código** hasta cierre R10 con usuario.

---

## Registro de escalación al programa

Hallazgos **alta** → [critico-consolidado.md](../critico-consolidado.md) (tabla gates + evidencia). R9–R10 CEO: cerrar **G-SCOPE** (acta) y **G-FISC** (PT shortlist).

*Mantenimiento:* actualizar tras cada merge de debates; incrementar `last_updated`.*

| Fecha | Cambio |
| --- | --- |
| 2026-12-08 | Worker critic wave-c: consolidación 10 rodadas; GA PQRS acoplado a **E1** (catálogo M5) |

---

---
title: Debate red team — Crítico transversal GestiaPH
status: draft
locale_debate: es-CO
role: critic
last_updated: 2026-12-09
references:
  - docs/product/mercado-inicial-colombia.md
  - docs/product/glossario-es-co.md
  - docs/product/posicionamento-soma-competidores.md
  - docs/programa/ceo-orquestracao.md
  - docs/programa/catalogo-modulos.md
  - docs/programa/critico-consolidado.md
  - docs/programa/debates/debate-cto.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-cfo.md
  - docs/programa/debates/debate-cmo.md
  - docs/programa/debates/debate-cpo.md
  - docs/programa/debates/debate-integracoes.md
---

# Crítico transversal — 10 rodadas red team

**Rol:** voz de **red team** presente en todos los debates del programa (CTO, Legal, CFO, CMO, CPO, Integraciones). Este documento consolida hallazgos **transversales**; no sustituye ADRs ni asesoría legal/contable.

**Contexto (2026-12-09):** Programa CEO versionado — [ceo-orquestracao.md](../ceo-orquestracao.md), [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) (ondas U1–U32 + moat D1–D10), [catalogo-modulos.md](../catalogo-modulos.md) (M1–M14), **7 debates** de rol en `docs/programa/debates/`. **Mandato activo:** solo documentación; **sin código** en `apps/` hasta orden explícita del usuario ([ceo-orquestracao.md](../ceo-orquestracao.md)).

**Épicas E0–E6 (canónico — alineado al catálogo):**

| Épica | Módulos (M*) | Alcance de ingeniería | Horizonte debate CTO |
| --- | --- | --- | --- |
| **E0** | M1, M2 | Auth multi-tenant, `management_company_id`, RLS skeleton, migraciones, CI fuga tenant | Fundación ~21d |
| **E1** | M3, M4, M5, M6 (MVP) | Portería, paquetería, PQRS radicado + outbox plazos, comunicaciones stub, PWA campo | Día ~90 MVP |
| **E2** | M12, M7 (opc.) | Adapter OEM + ingest MQTT cloud; reservas si capacidad | Post-MVP |
| **E3** | M8, M9 | PaymentIntent, Wompi webhook, cartera ledger stub | Fuera día 90 |
| **E4** | M13 | PUC, comprobante manual, cola DIAN sandbox (ADR-003) | Fase contábil |
| **E5** | M11 | Staff tasks + turnos API | P2 operación |
| **E6** | M10 | Asamblea convocatoria MVP (sin certificar legalidad) | P2 gobierno |

> **Corrección red team:** PQRS y comunicaciones viven en **E1**, no E2. IoT/OEM en **E2**; asambleas en **E6**; IA transversal con gate **G-IA** (no épica única).

**Formato por rodada:** hallazgos → severidad (alta / media / baja) → mitigación.

---

## Rodada 1 — Escopo «soma de todos»

### Hallazgos

1. La narrativa «sumamos todo lo que hacen PH Fácil, Propi, ComunidadFeliz, Admina **más** IoT, IA y fiscal» implícitamente **multiplica** superficie (portería + PQRS + cartera + asambleas + apps + pagos + facturación + 5 OEM) con equipo inicial y scaffold sin auth/RLS en código.
2. Competidores maduros llevan **años** de deuda pagada en cartera y apps nativas; copiar checklist en landing sin secuencia de entrega genera **RFP perdidos** (prometen módulo que no existe) o **ventas tóxicas** (cliente espera paridad día 1).
3. Diferencial real del repositorio hoy: arquitectura multi-tenant documentada, MQTT en Compose, marca GestiaPH — **no** paridad funcional.
4. ~~Sin doc canónica «soma»~~ → **mitigado (2026-12-08):** [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) + ondas U/D; riesgo residual = **mensaje moat** (D1–D10) vendido antes de épica.
5. Módulos en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md) ya priorizan portería → PQRS → comunicaciones → reservas → asambleas/cartera **posterior**; «soma de todos» choca con esa priorización si se vende como paquete único.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R1-H1 | Scope comercial = unión de competidores sin capacidad de entrega | **Alta** |
| R1-H2 | Ausencia de doc canónica «soma» | **Baja** — *mitigado doc*; pendiente firma CEO en **G-SCOPE** |
| R1-H3 | Desalineación ventas vs roadmap E0–E2 | **Alta** |

### Mitigación

- **Hecho:** `posicionamento-soma-competidores.md` publicado (intersección, união U1–U32, moat D1–D10, ondas 1–4). **Pendiente:** acta CEO congelando ventas vs onda ([G-SCOPE](../critico-consolidado.md)).
- Política comercial: ningún contrato multi-módulo sin **matriz de disponibilidad** fechada (véase [critico-consolidado.md](../critico-consolidado.md)).
- Mensaje es-CO honesto: *«En construcción por olas»* — no checklist competidor en homepage sin badge de fase.

---

## Rodada 2 — Fiscal DIAN / NIIF

### Hallazgos

1. Mercado CO espera **cuotas, estados de cuenta** y ruta hacia **Siigo Nube**; la facturación electrónica (**DIAN**: UBL, numeración, CUFE, eventos) es otro programa (certificación, ambiente habilitación, contingencia) — no un CRUD de «factura».
2. **NIIF** en copropiedad implica criterios de reconocimiento, provisiones y revelación — software de operación ≠ ERP; mezclar promete contabilidad que no está en `apps/api`.
3. CTO documenta **ADR pendiente** mes 4 para FE + PSP; sin gate, E4 puede iniciarse con integración frágil o datos fiscales incorrectos entre tenants.
4. Multi-tenant: mezclar resoluciones de facturación o certificados digitales entre `coproperty_id` es incidente **irreversible** ante DIAN.
5. Competidores venden «integrado contable»; GestiaPH sin CFO gate en producción de cartera = riesgo de multa al **cliente** y narrativa de responsabilidad del SaaS.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R2-H1 | FE DIAN tratada como feature UI | **Alta** |
| R2-H2 | Certificados/resolución por tenant sin modelo de aislamiento | **Alta** |
| R2-H3 | NIIF / cierre contable sobreprometido | **Media** |

### Mitigación

- **Gate G-FISC** antes de GA de E4: ADR fiscal + partner contable + prueba habilitación DIAN en tenant sandbox.
- Modelo: GestiaPH exporta **movimientos y soportes**; contabilidad oficial en Siigo/tercero hasta madurez — copy sin «reemplaza contador».
- Tabla `billing_identity` por tenant con cifrado y auditoría; prohibido compartir resolución entre copropiedades.

---

## Rodada 3 — Legal Ley 675 / PQRS

### Hallazgos

1. [debate-legal.md](debate-legal.md) fija postura correcta: trazabilidad y plazos **configurables**, no «cumplimiento automático Ley 675».
2. Riesgo red team: roadmap comercial «soma» repite claims de competencia en PQRS; una alerta fija de «15 días» **induce** incumplimiento (rodada legal — abogado del diablo).
3. PQRS ligado a outbox/auditoría (CTO) es necesario pero **insuficiente** sin disclaimers en UI y contrato MSA.
4. Portería + visitantes (Ley 1581) acoplada a PQRS en mismo sprint multiplica gates legales no resueltos.
5. Sin `competencia-ph-colombia.md`, ventas no tiene lista de claims prohibidos por referencia.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R3-H1 | Copy «Ley 675» en marketing sin gate legal | **Alta** |
| R3-H2 | Plazos PQRS por defecto incorrectos | **Alta** |
| R3-H3 | MSA / anexo datos ausente pre-primer cliente | **Alta** |

### Mitigación

- Adoptar checklist rodada 5 de [debate-legal.md](debate-legal.md) como **G-LEGAL-MKT**.
- UI PQRS: plazo mostrado = *«configurado por administración»* + enlace a política interna del conjunto.
- Bloquear GA de E2 PQRS sin DPA template revisado (aunque sea versión 0.1 con abogado).

---

## Rodada 4 — Mobile y wallets

### Hallazgos

1. CTO: **PWA first** día 90; Capacitor spike; Apple Pay / Google Pay fast-follow — coherente con capacidad, **incoherente** con «soma» si competidor muestra app store + pago en un tap.
2. Portería iOS: límites push/background afectan MQTT y alertas visitante — riesgo operativo **alta** severidad en conjuntos premium.
3. Cartera (E4) sin wallet nativo percibe «menos profesional»; integrar Web Payments sin certificación PCI/PSP robusta expone datos de pago.
4. Multi-tenant: sesión que cambia `coproperty_id` en móvil debe ser UX clara; error = pago a conjunto equivocado.
5. Mantener dos canales (PWA + futuro nativo) duplica QA de portería (cámara QR, offline).

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R4-H1 | Expectativa app store en «soma» vs PWA real | **Media** |
| R4-H2 | Pagos en E4 sin PSP gate | **Alta** |
| R4-H3 | Portería premium sin plan offline/iOS | **Media** |

### Mitigación

- Matriz comercial: móvil **PWA instalable** hasta cierre de spike Capacitor + métricas de adopción.
- API pagos agnóstica (`payment_provider`); wallets nativos solo tras certificación PSP y política de tokenización — **G-PAY**.
- Cola offline en PWA portería (decisión CTO rodada 4) como requisito de aceptación E1, no opcional.

---

## Rodada 5 — Hardware 5 OEM

### Hallazgos

1. «5 OEM» (típico: control de acceso / torniquete / facial / elevator / CCTV) implica **5 SDKs**, firmware, certificados, ACL MQTT distintos — scope de integrador, no de un monolito Bun en E1.
2. Cloud-first MQTT (CTO) reduce edge, pero OEMs exigen a menudo **on-prem** o VLAN — choca con broker único en cloud.
3. Dispositivo clonado + topic wildcard = compromiso **cross-tenant** (crítico CTO rodada 4) — severidad alta.
4. Soporte L1 no puede depurar 5 marcas; administradoras esperan «un proveedor» — GestiaPH asume rol de **orquestador** con SLAs fragmentados.
5. Sin catálogo OEM versionado (modelo, firmware mínimo, modo integración), ventas promete «compatible con todo».

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R5-H1 | Cinco integraciones hardware en paralelo | **Alta** |
| R5-H2 | ACL MQTT / mTLS mal configurada | **Alta** |
| R5-H3 | Soporte campo inexistente | **Media** |

### Mitigación

- **E6** solo tras **1 OEM referencia** en producción (elegir por volumen CO) + patrón `DeviceAdapter` documentado.
- Lista cerrada «certificado GestiaPH» por release; quinto OEM = proyecto con fecha, no roadmap slide.
- mTLS por `coproperty_id`, sin wildcards prod; pentest MQTT antes de escala.

---

## Rodada 6 — IA sin alucinaciones

### Hallazgos

1. README y marca enfatizan **IA**; sin política de uso, el producto tenderá a chat genérico sobre PQRS, plazos Ley 675 o montos de cuota — **alucinación = riesgo legal y fiscal**.
2. Competidor **VecinoAI** fija expectativa de IA en PH CO; «soma» empuja a paridad conversacional sin grounding.
3. Respuestas no ancladas a datos del tenant (`coproperty_id`) violan confidencialidad multi-tenant si el modelo mezcla contextos.
4. IA que redacta respuestas PQRS puede crear **obligaciones ficticias** firmadas por administrador.
5. No hay en stack-catalog modelo RAG/LLM aprobado ni ADR de costes y retención de prompts.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R6-H1 | IA generativa sin grounding en datos tenant | **Alta** |
| R6-H2 | IA en PQRS / legal sin human-in-the-loop | **Alta** |
| R6-H3 | Marketing IA antes de feature segura | **Media** |

### Mitigación

- **G-IA:** no GA hasta: (1) solo **lectura** sobre documentos indexados por tenant, (2) citas obligatorias a registro fuente, (3) bloqueo de temas legales/fiscales sin plantilla aprobada, (4) revisión humana en envío PQRS.
- Fase 1 IA: **resúmenes** y búsqueda en comunicaciones — no chat abierto.
- Registrar en ADR: proveedor, retención zero de prompts con PII, evaluación offline con casos es-CO.

---

## Rodada 7 — Multi-tenant security

### Hallazgos

1. ADR-001 (CTO): Better Auth + RLS + `SET LOCAL` — diseño sólido; **código aún no implementado** — riesgo de lanzar features antes de E0 cerrado.
2. Jobs async sin contexto tenant (crítico CTO) = fuga clásica; Redis cache keys sin prefijo `coproperty_id` = segunda fuga.
3. Logs: hash de tenant dificulta soporte; tenant completo en agregador público = filtración — equilibrio mal resuelto = incidente.
4. Administrador multi-copropiedad: selector de copropiedad activa obligatorio; bugs aquí exponen datos entre conjuntos del mismo cliente B2B (daño reputacional alto).
5. Dependabot no detecta **IDOR** lógico; test de fuga en CI (spike CTO) debe ser **merge blocker** permanente.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R7-H1 | Features antes de RLS en prod | **Alta** |
| R7-H2 | Cache/eventos sin aislamiento tenant | **Alta** |
| R7-H3 | Ausencia test fuga en CI | **Alta** |

### Mitigación

- **G-TENANT:** ningún endpoint de dominio sin RLS + test integración fuga verde.
- Convención obligatoria: `{coproperty_id}:` en Redis, MQTT, S3 prefixes, colas.
- Pentest lógico multi-tenant antes de primer cliente con >500 unidades.

---

## Rodada 8 — Time-to-market vs competencia

### Hallazgos

1. Roadmap CTO 90 días: portería + PQRS + PWA — **realista** para equipo pequeño; «soma» comercial sugiere 12–18 meses de competidor en un trimestre.
2. Sin staging antes día 45 (CTO) = MQTT y auth probados en prod temprana — retrasa ventas enterprise aunque acelere demo.
3. Competidores ya tienen cartera + app; entrar solo portería exige **land and expand** claro; de lo contrario pierden RFP «todo en uno».
4. Graphify/brain listos pero E0 sin migrations — tiempo de aprendizaje del stack no está en Gantt comercial.
5. Retrasar E0 para «un módulo más de la soma» en MVP empuja fecha útil y abre ventana a VecinoAI / incumbentes.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R8-H1 | Promesa paridad temporal irreal | **Alta** |
| R8-H2 | Staging tardío | **Media** |
| R8-H3 | Estrategia land-and-expand no escrita | **Baja** — *ondas 1–4 en posicionamiento* |

### Mitigación

- Placa pública de roadmap con fechas **sólo** para gates cumplidos (véase [critico-consolidado.md](../critico-consolidado.md)).
- Primer segmento: administradoras 1–5 conjuntos, **E1** (M3–M6); RFP «soma completa» post onda 3–4.
- Métrica interna: time-to-first-paid-tenant, no «features vs Propi».

---

## Rodada 9 — Ops soporte administradoras

### Hallazgos

1. Buyer = **administrador PH** multi-conjunto; soporte debe entender copropiedad activa, MQTT, OEM y PQRS — playbooks inexistentes.
2. Incidente en portería (no abre puerta) es **P1**; SLA genérico SaaS no sirve; sin 24/7, churn en conjuntos grandes.
3. Exportación PQRS y portabilidad al terminar contrato (legal rodada 4) — ops debe ejecutar; sin herramientas, bloqueo comercial.
4. Capacitación en es-CO: UI mezclada con docs PT-BR internos aumenta tickets.
5. Observabilidad (CTO): soporte necesita `coproperty_id` en sistema restringido; sin runbooks, escala a ingeniería cada ticket.

### Severidad

| ID | Hallazgo | Severidad |
| --- | --- | --- |
| R9-H1 | Sin playbooks portería/MQTT | **Media** |
| R9-H2 | SLA no definido para acceso físico | **Alta** |
| R9-H3 | Offboarding datos incompleto | **Media** |

### Mitigación

- **G-OPS:** runbook P1 portería + escalamiento OEM; objetivo respuesta inicial <30 min en horario CO.
- Portal admin: estado integraciones (MQTT, PSP, Siigo) por conjunto — reduce «caja negra».
- Export self-service PQRS/visitantes antes de GA E2; checklist offboarding en contrato.

---

## Rodada 10 — Veredicto GO / NO-GO por épica (E0–E6)

**Fuente módulos:** [catalogo-modulos.md](../catalogo-modulos.md). **Mandato CEO:** veredictos de **código** aplican cuando exista orden de implementar; hoy solo **GO documentación** / **NO-GO promesa comercial**.

| Épica | Módulos | Veredicto (programa doc) | Veredicto futuro código | Gates hard |
| --- | --- | --- | --- | --- |
| **E0** | M1, M2 | **GO** spec/ADR | **GO condicionado** | G-TENANT, G-STAGING |
| **E1** | M3–M6 | **GO** wire + copy es-CO | **GO condicionado** | G-TENANT, G-LEGAL-PQRS, G-OPS |
| **E2** | M12, M7 | **GO** diseño OEM/MQTT | **NO-GO** GA hardware | G-HW-OEM |
| **E3** | M8, M9 | **GO** mocks UX-D7 | **NO-GO** cobro real | G-FISC, G-PAY, G-TENANT |
| **E4** | M13 | **GO** debate CFO + ADR-003 | **NO-GO** | G-FISC |
| **E5** | M11 | **GO** journeys staff | **GO condicionado** | G-TENANT |
| **E6** | M10 | **GO** disclaimers legal | **NO-GO** GA asamblea | G-LEGAL-ASM |

### Veredicto programa (transversal)

| Dimensión | Veredicto |
| --- | --- |
| Continuar debates + catálogo + ADRs | **GO** |
| Iniciar código `apps/*` (épica E0+) | **NO-GO** — mandato usuario/CEO |
| Vender checklist U1–U32 cerrado | **NO-GO** hasta ondas 3–4 + gates fiscales |
| Demo narrativa P0 (M3, M5, M14 slice) | **GO** con mocks y [gtm-es-co.md](../gtm-es-co.md) |
| IA en homepage como capacidad entregada | **NO-GO** sin **G-IA** |

---

## Crítico (rodada 9 — CEO): riesgos y dependencias

Síntesis alineada a [ceo-orquestracao.md](../ceo-orquestracao.md) R9 y debates de rol.

| # | Riesgo | Severidad | Dependencia | Evidencia doc |
| --- | --- | --- | --- | --- |
| 1 | Scope U1–U32 + D1–D10 sin equipo | Alta | Priorización ondas | posicionamento §4 |
| 2 | PT DIAN aliado no seleccionado | Alta | CEO/comercial | ADR-003, debate-cfo |
| 3 | Promesa Ley 675/DIAN en copy | Alta | Abogado externo | debate-legal |
| 4 | 5 OEM en paralelo | Alta | 1 OEM referencia primero | debate-integracoes, D3 |
| 5 | Fuga multi-tenant | Alta | E0 antes features | debate-cto rodada 1 |
| 6 | Portería P1 sin SLA | Alta | G-OPS runbook | debate-critic R9 |
| 7 | Wompi ≠ factura DIAN | Media | CFO + copy | debate-cfo, modulo-pagos |
| 8 | Piloto hardware inexistente | Media | Integraciones campo | decisões-pendentes |
| 9 | VecinoAI / IA moat prematuro | Media | G-IA, debate-cpo | posicionamento D7 |
| 10 | Merge multi-worktree drift M/E | Media | CEO merge + catálogo | catalogo-modulos |

- **Riscos:** top 3 = fiscal sin PT, legal en marketing, tenant sin RLS en código futuro.
- **Evidência em falta:** habilitación DIAN sandbox; MSA es-CO firmado; demo login competidor (CEO).
- **Decisões:** citofonía build vs partner (ola 4); shortlist PT — pendiente CEO.
- **Veredicto:** **seguir** documentación; **pausar** cualquier sprint de código.

---

## Crítico (rodada 10 — CEO): go / no-go desarrollo

Checklist «puede codar épica» (futuro — **hoy todo NO-GO código**):

| # | Criterio | Estado | Owner |
| --- | --- | --- | --- |
| 1 | Catálogo M1–M14 + criterios UX-D* | Cumplido doc | CPO |
| 2 | ADR-001 auth/RLS redactado | Cumplido doc | CTO |
| 3 | Gates G-* con evidencia registrada | En progreso | Crítico + owners |
| 4 | G-TENANT implementado en CI | Abierto | CTO |
| 5 | G-LEGAL-MSA antes cliente real | Abierto | Legal + CFO |
| 6 | Usuario autoriza código | **No** | CEO / usuario |

- **Veredicto CEO registrado:** **GO E0 solo documentación**; **NO-GO E1 código** hasta cierre R10 con usuario.

---

## Registro de escalación al programa

Hallazgos **alta** → [critico-consolidado.md](../critico-consolidado.md) (tabla gates + evidencia). R9–R10 CEO: cerrar **G-SCOPE** (acta) y **G-FISC** (PT shortlist).

*Mantenimiento:* actualizar tras cada merge de debates; incrementar `last_updated`.*