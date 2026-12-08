---
title: Debate CFO — Contabilidad, DIAN y NIIF (GestiaPH)
status: draft
locale: es-CO
rodadas: 6
participante_cfo: Contador público CO (rol de producto; no asesoría vinculante)
references:
  - docs/product/modulo-contabilidad-dian-niif.md
  - docs/engineering/dian-facturacion-electronica.md
  - docs/architecture/adr/ADR-003-dian-strategy.md
last_updated: 2026-12-07
---

# Debate CFO — fiscal y contable (6 rodadas)

**Aviso legal (obligatorio en copy interno y externo):** Este documento es **debate de producto** entre roles (CFO, ingeniería, legal, marketing). **No constituye asesoría legal, tributaria ni contable vinculante.** Cualquier promesa al cliente sobre cumplimiento normativo exige **revisión de abogado y revisor fiscal** con contrato y hechos del conjunto.

**Postura CFO en todas las rodadas:** GestiaPH es **software de gestión PH**; la **responsabilidad fiscal y la firma de estados** recaen en **humanos habilitados** (administrador, contador/revisor fiscal del conjunto o de la administradora). El producto **facilita trazabilidad y exportes**; no sustituye juicio profesional ni obligaciones de cada NIT.

```mermaid
flowchart TD
  A[Evento operativo en GestiaPH] --> B{¿Hecho económico contable?}
  B -->|Sí| C[Causación / PUC en libro del conjunto]
  B -->|No| D[Solo operativo / cartera]
  C --> E{¿Documento DIAN?}
  E -->|Factura electrónica| F[Emisión vía proveedor habilitado]
  E -->|Documento soporte / nota| G[Reglas DIAN + perfil del obligado]
  D --> H[Recibo pasarela Wompi ≠ factura]
  C --> I[Cierre NIIF / paquete asamblea]
  I --> J[Firma humana obligatoria]
```

---

## Rodada 1 — PUC y causación de cuotas

### Pregunta

¿Qué debe hacer GestiaPH con el **Plan Único de Cuentas (PUC)** y la **causación** de las **cuotas de administración** sin convertirse en un ERP contable completo?

### Posición CFO (contador público CO)

| Tema | Tesis CFO | Riesgo si el producto se equivoca |
| --- | --- | --- |
| PUC | La copropiedad (persona jurídica sin ánimo de lucro en la práctica operativa) y la **administradora** (si es quien lleva libros) usan **PUC** y políticas acordadas con el revisor fiscal. GestiaPH debe ofrecer **mapeo configurable** (cuenta ↔ concepto de cuota, intereses, fondos) y **asientos sugeridos**, no un plan cerrado irreversible. | Imputar a cuentas equivocadas (p. ej. mezclar fondo de imprevistos con ingreso ordinario) invalida estados y asamblea. |
| Momento de causación | La **cuota de administración** se **causa** en el período devengado (mensual/bimestral según reglamento), **independiente** del cobro. El cobro es **cartera**; el pago concilia bancos. | Mostrar solo “pagado” sin deuda causada oculta incumplimientos y distorsiona NIIF y paz y salvo. |
| Coeficiente | El valor por unidad deriva del **presupuesto** y el **coeficiente de copropiedad** (Ley 675); el sistema debe **versionar** presupuesto y coeficientes con fecha de vigencia. | Recalcular sin historial genera reclamos y actas impugnables. |
| Fondos | Separar contablemente (mínimo en reportes): **ordinario**, **extraordinario**, **imprevistos**, **cuotas de financiación** si aplica. | Un solo “saldo” mezcla restricciones legales del reglamento. |

### Contrapuntos (producto / ingeniería)

- **Producto:** “El mercado espera Siigo Nube; ¿duplicamos contabilidad?”  
  **CFO:** No duplicar **libros oficiales**. GestiaPH = **origen operativo** (unidades, presupuesto, causación, estados de cuenta, export CSV/XML/API). La contabilidad legal puede vivir en Siigo u otro, con **sincronización unidireccional o asientos exportables**.
- **Ingeniería:** “¿Guardamos el PUC entero?”  
  **CFO:** Guardar **plan del tenant** (subset + cuentas auxiliares) y **plantillas de asiento** por evento: causación mensual, abono cartera, nota crédito interna, traslado entre fondos.

### Decisiones para GA fiscal (borrador)

1. Modelo de datos: `budget_version`, `fee_accrual` (período, unidad, monto causado, estado cartera), `chart_account_mapping`.
2. UI es-CO: “Causación del período”, no “facturación” en esta rodada (ver rodada 2).
3. **No** afirmar que GestiaPH “certifica” cuentas PUC; texto: *“Asientos sugeridos según parametrización del administrador y su contador.”*

### Pendientes humanos

- Validar con revisor fiscal tipo si la copropiedad obligada a NIIF usa PUC completo o simplificaciones acordadas en contrato de administración.

---

## Rodada 2 — Factura DIAN vs recibo Wompi

### Pregunta

Cuando el copropietario paga con **Wompi** (u otra pasarela), ¿qué es fiscalmente cada documento y qué debe generar GestiaPH?

### Posición CFO

| Documento | Qué es | Qué no es |
| --- | --- | --- |
| **Factura electrónica DIAN** | Documento fiscal de venta/servicio del **obligado a facturar** (administración/conjunto o administradora según estructura y responsable contractual), con CUFE/CUDE, XML y validación DIAN. | Un comprobante de pago. |
| **Recibo / comprobante Wompi** | Prueba de **transacción de pago** (tarjeta, PSE, etc.) entre pagador y pasarela/comercio. | Factura electrónica ni sustituto de causación contable. |
| **Estado de cuenta GestiaPH** | Extracto de **obligaciones y abonos** por unidad (cartera + causación). | Título valor ni factura por sí solo. |

### Debate crítico

- **Marketing (tentación):** “Paga en línea y recibe factura al instante.”  
  **CFO:** **Falso** si solo se entrega recibo Wompi. Copy permitido: *“Pago en línea; la factura electrónica la emite [responsable] según su calendario fiscal.”*  
- **Ingeniería:** “¿Emitimos FE desde GestiaPH?”  
  **CFO:** Solo si hay **módulo certificado** (proveedor tecnológico DIAN, resolución, numeración, contingencia) y **definición legal** de quién es el emisor (NIT del conjunto vs administradora). Si no, integrar **Siigo / Facturatech / otro PT** y almacenar **referencia** (CUFE, PDF, estado DIAN).  
- **Legal:** Doble emisión (pasarela + FE duplicada) o FE sin causación previa = multas y rechazos.

### Flujo objetivo (producto)

```mermaid
sequenceDiagram
  participant U as Copropietario
  participant G as GestiaPH
  participant W as Wompi
  participant D as Emisor FE DIAN
  U->>G: Consulta estado de cuenta
  G->>U: Muestra causación + saldo
  U->>W: Paga cuota
  W->>G: Webhook pago aprobado
  G->>G: Aplica abono a cartera
  G->>D: Solicita FE (async) si parametrizado
  D->>G: CUFE + XML/PDF
  G->>U: Descarga FE + comprobante pago (dos artefactos)
```

### Decisiones para GA fiscal (borrador)

1. Pantalla de pago: dos bloques claros — **Comprobante de pago** vs **Factura electrónica** (cuando exista).
2. Nunca usar el PDF de Wompi como único documento en paquete “deducible” sin validar con contador del usuario.
3. Webhooks idempotentes; el abono contable **no** depende de la FE exitosa (cartera sí; FE es paralela).

### Pendientes humanos

- **ADR-003** fija emisor parametrizado por tenant, partner PT (no FE nativa GA) y contingencia delegada; ver [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md).

---

## Rodada 3 — Cierre NIIF y paquete asamblea — qué firma humano

### Pregunta

GestiaPH puede **armar** estados financieros y el **paquete de asamblea**; ¿qué puede automatizar y qué **debe** firmar un humano?

### Posición CFO

| Entregable | Automatización GestiaPH | Firma / responsabilidad humana |
| --- | --- | --- |
| Libro auxiliar cartera y causación | Sí | Administrador valida coherencia con bancos |
| Estados financieros **NIIF** (PYMES u otra categoría aplicable) | Borrador desde saldos y mapeo PUC | **Revisor fiscal** o contador público según contrato y ley; **firma manuscrita o electrónica cualificada** según política del conjunto |
| Notas a los estados | Plantillas + datos; edición libre | Mismo profesional que certifica |
| Informe de gestión administrador | Borrador con KPIs del sistema | **Administrador PH** (responsable frente a copropietarios) |
| Acta de asamblea | Plantilla + anexos (orden del día, quórum) | **Secretario / presidente** de la asamblea; abogado si aplica |
| Paquete PDF “para asamblea” | Compilación automática | **No** sustituye acta firmada ni certificación NIIF |

### Debate crítico

- **Producto:** “Un clic y asamblea lista.”  
  **CFO:** Un clic genera **borrador no vinculante**. Sin firma del revisor fiscal, el paquete es **informativo interno**.  
- **Marketing:** “Cumplimos NIIF.”  
  **CFO:** **Prohibido.** GestiaPH **no** “cumple” NIIF; el **conjunto** presenta estados conforme a su obligación; el software **apoya** exportaciones y control de versiones.  
- **Ingeniería:** Versionado: `financial_close_v{n}`, `assembly_pack_v{n}`, hash y auditoría de quién aprobó borrador.

### Decisiones para GA fiscal (borrador)

1. Rol `accountant_reviewer` con permiso “marcar borrador revisado” **sin** equivaler a firma legal.
2. Descargas etiquetadas: *“BORRADOR — NO CERTIFICADO”* hasta que un humano suba PDF firmado escaneado o integración firma digital (fase posterior).
3. Separar **cierre contable** (fecha corte) de **cierre de cartera** (pagos en tránsito).

### Pendientes humanos

- Política por tenant: obligatoriedad de revisor fiscal (sí/no según ingresos y estatutos).

---

## Rodada 4 — Exógena y consolidado administradora

### Pregunta

¿Cómo trata GestiaPH la **información exógena tributaria** y el **consolidado** cuando un **administrador PH** gestiona varias copropiedades?

### Posición CFO

| Ámbito | Regla práctica | Límite del producto |
| --- | --- | --- |
| Exógena | Reportes a la DIAN de **pagos y contratos** (conceptos y formatos vigentes por año gravable) se alimentan de **terceros, retenciones y pagos** bien clasificados (NIT, concepto, monto). | GestiaPH exporta **archivos prevalidados** o layouts; **no** presenta por el cliente ante DIAN sin acto del responsable del NIT. |
| Por copropiedad | Cada **NIT** del conjunto reporta su exógena; proveedores de portería, vigilancia, contador, etc. | Datos maestros de terceros por tenant, no mezclar entre copropiedades. |
| Administradora multi-conjunto | La **administradora** (sociedad comercial) tiene su propia exógena y contratos; el **consolidado de gestión** para el dueño del portafolio ≠ consolidado NIIF de grupo sin reglas de consolidación. | Dashboard **operativo** (mora agregada, PQRS, cobranza); **no** llamar “estados consolidados NIIF” salvo módulo de grupo con reglas explícitas. |
| Retenciones | Si el conjunto practica retención en la fuente, el módulo debe registrar base, tarifa, concepto. | Errores en exógena generan sanciones; disclaimers y revisión contable obligatoria. |

### Debate crítico

- **Ventas B2B:** “Consolidado fiscal de todos sus edificios.”  
  **CFO:** Especificar: **consolidado operativo de cartera y pagos**, no declaración de renta consolidada ficticia.  
- **Privacidad:** Un administrador ve N copropiedades; **aislamiento estricto** `coproperty_id`; export exógena **solo** desde el tenant correcto.

### Decisiones para GA fiscal (borrador)

1. Exportadores por año gravable versionados (DIAN cambia formatos).
2. Informe “portafolio administradora”: KPIs sin mezclar cuentas PUC de distintos NIT.
3. Checklist pre-export: terceros sin NIT, pagos sin concepto → bloqueo suave.

### Pendientes humanos

- Calendario tributario por tenant (grandes contribuyentes, fechas exógena).

---

## Rodada 5 — Riesgos de prometer “cumplimiento” en marketing

### Pregunta

¿Qué frases están **proscritas** y cuáles son **seguras** en web, ads y contrato SaaS?

### Posición CFO (severa con marketing y legal)

**Proscrito (o alto riesgo sancionatorio / demanda):**

- “GestiaPH garantiza cumplimiento DIAN / NIIF / Ley 675.”
- “Evita multas tributarias.”
- “Facturación electrónica incluida” sin definir emisor, PT y costos.
- “Revisor fiscal incluido” o “contador gratis.”
- “Paz y salvo automático legalmente definitivo” (depende de reglamento, deudas extracontractuales, aprobación asamblea).
- “Certificado por la DIAN” respecto del software salvo que exista programa oficial aplicable y evidencia documental.

**Preferible (preciso y defendible):**

- “Herramienta para **registrar**, **causar** y **documentar** cuotas y pagos de su copropiedad.”
- “**Exportaciones** y **borradores** para que su contador o revisor fiscal prepare obligaciones.”
- “Integración con proveedores de facturación electrónica **terceros** (cuando esté disponible).”
- “Diseñado para flujos de **propiedad horizontal** en Colombia; **su asesor legal** define cumplimiento de Ley 675.”

### Matriz responsabilidad (contrato SaaS)

| Obligación | Responsable típico | GestiaPH |
| --- | --- | --- |
| Calendario tributario y presentación | Cliente / su contador | Recordatorios opcionales, sin garantía |
| Emisión FE | Cliente / PT contratado | Integración técnica si existe |
| Exactitud PUC y asientos | Contador del cliente | Sugerencias parametrizables |
| Seguridad y aislamiento multi-tenant | GestiaPH (SaaS) | Sí, con SLA estándar |
| Copy público | Marketing + legal | CFO bloquea claims fiscales |

### Debate legal

- Cláusula tipo: el cliente declara tener **asesoría contable independiente**; GestiaPH **no** es firma de contabilidad.
- **Ley 675:** plazos PQRS y gobierno copropietario son **jurídicos**; no mezclar con “cumplimiento tributario” en la misma bullet.

---

## Rodada 6 — Síntesis: requisitos para GA fiscal

### Objetivo

Lista única **priorizada** para considerar un **General Availability (GA)** del módulo fiscal/contable (no del portal completo).

### Must have (bloquean GA fiscal si faltan)

| # | Requisito | Rodada |
| --- | --- | --- |
| 1 | Causación por período + cartera separada; historial por unidad | 1 |
| 2 | Mapeo PUC configurable + export asientos (CSV/API) | 1 |
| 3 | Pago en línea con **etiquetado** recibo pasarela ≠ FE | 2 |
| 4 | Integración o handoff documentado a emisor FE (aunque sea manual upload CUFE) | 2 |
| 5 | Cierre con versionado; marcas de agua **BORRADOR** en estados | 3 |
| 6 | Roles que impiden confundir “aprobación sistema” con firma profesional | 3 |
| 7 | Export exógena por NIT/tenant con validaciones mínimas | 4 |
| 8 | Aislamiento multi-tenant verificado en cartera y exports | 4 |
| 9 | Copy aprobado por legal sin claims de “cumplimiento garantizado” | 5 |
| 10 | Disclaimer visible en módulo cartera/contabilidad | 5 |

### Should have (GA con deuda documentada)

- Webhook Wompi + conciliación bancaria importada.
- Plantillas notas NIIF editables.
- Paquete asamblea compilado (borrador) + anexos Ley 675 operativos.
- Sincronización Siigo Nube (expectativa mercado en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md)).

### Won’t promise at GA

- Firma electrónica cualificada integrada.
- Presentación automática ante DIAN.
- Dictamen de revisor fiscal generado por IA como sustituto legal.

### Criterio de salida CFO

GA fiscal es admisible cuando un **contador externo** (no el equipo de producto) cierre un **mes completo** en piloto: causación → cobro Wompi → FE vía flujo definido → borrador NIIF → export exógena de prueba → paquete asamblea marcado borrador, **sin** corregir datos en Excel fuera del sistema más del umbral acordado (p. ej. &lt; 5 % de movimientos).

---

## Registro de reconciliación (2026-12-07)

| Fuente | Estado | Alineación con este debate |
| --- | --- | --- |
| [modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md) | versionado | PUC/mapeo y causación rodada 1; no ERP completo |
| [dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md) | versionado | Estados FE, idempotencia, separación Wompi rodada 2 |
| [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) | proposed | Partner PT, emisor NIT explícito, sin pool numeración |

**Pendiente:** rodada 5 vs cláusulas MSA cuando legal versione checklist; piloto habilitación DIAN (**G-FISC**); espejo `brain/` opcional.

**CEO (repo principal):** insumos **existem** em `docs/product/`, `docs/engineering/`, `architecture/adr/` — reconciliação acima válida. Worktree `gestiaph-cfo` não tinha cópia no setup; não duplicar `architecture/decisions/`.

**CEO (2026-12-08):** `worker_done` task `task_55e4044d6655` / dispatch `ctx_70f8f5d70608` — aceite doc-only. Pendências herdadas: **G-FISC** (piloto DIAN), espelho opcional `brain/adr/ADR-003-dian-strategy.md`, alinhar `integracion-wompi.md` com entrega worktree integrações na fusão monorepo (sem código).

**CEO (2026-12-08, sync worktree):** dispatch `ctx_9fd014d58d24` / task `task_3678f7d8f541` — alinhamento `gestiaph-cfo` → `main` aceite; rotas só em `docs/architecture/adr/`.

**CEO (2026-12-08, CFO idle):** **D1** e **D2** **encerrados** pelo [Judge](../judge-avaliacao-decisoes.md) — ver [decisoes-pendentes-integracoes.md](../decisoes-pendentes-integracoes.md). Worktree CFO **parado** (doc-only) até evolução **G-FISC** (**humano**). Plantillas programa: [acta-milestone-g-fisc.md](../acta-milestone-g-fisc.md), [template-rfp-pt-dian.md](../template-rfp-pt-dian.md) — RFP completo só após acta cerrada. Não reabrir votação D1–D2.

**Última redacción:** debate CFO — canon em `GestiaPH` principal.

---

---
title: Debate CFO — Contabilidad, DIAN y NIIF (GestiaPH)
status: draft
locale: es-CO
rodadas: 6
participante_cfo: Contador público CO (rol de producto; no asesoría vinculante)
references:
  - docs/product/modulo-contabilidad-dian-niif.md
  - docs/engineering/dian-facturacion-electronica.md
  - docs/architecture/adr/ADR-003-dian-strategy.md
last_updated: 2026-12-07
---

# Debate CFO — fiscal y contable (6 rodadas)

**Aviso legal (obligatorio en copy interno y externo):** Este documento es **debate de producto** entre roles (CFO, ingeniería, legal, marketing). **No constituye asesoría legal, tributaria ni contable vinculante.** Cualquier promesa al cliente sobre cumplimiento normativo exige **revisión de abogado y revisor fiscal** con contrato y hechos del conjunto.

**Postura CFO en todas las rodadas:** GestiaPH es **software de gestión PH**; la **responsabilidad fiscal y la firma de estados** recaen en **humanos habilitados** (administrador, contador/revisor fiscal del conjunto o de la administradora). El producto **facilita trazabilidad y exportes**; no sustituye juicio profesional ni obligaciones de cada NIT.

```mermaid
flowchart TD
  A[Evento operativo en GestiaPH] --> B{¿Hecho económico contable?}
  B -->|Sí| C[Causación / PUC en libro del conjunto]
  B -->|No| D[Solo operativo / cartera]
  C --> E{¿Documento DIAN?}
  E -->|Factura electrónica| F[Emisión vía proveedor habilitado]
  E -->|Documento soporte / nota| G[Reglas DIAN + perfil del obligado]
  D --> H[Recibo pasarela Wompi ≠ factura]
  C --> I[Cierre NIIF / paquete asamblea]
  I --> J[Firma humana obligatoria]
```

---

## Rodada 1 — PUC y causación de cuotas

### Pregunta

¿Qué debe hacer GestiaPH con el **Plan Único de Cuentas (PUC)** y la **causación** de las **cuotas de administración** sin convertirse en un ERP contable completo?

### Posición CFO (contador público CO)

| Tema | Tesis CFO | Riesgo si el producto se equivoca |
| --- | --- | --- |
| PUC | La copropiedad (persona jurídica sin ánimo de lucro en la práctica operativa) y la **administradora** (si es quien lleva libros) usan **PUC** y políticas acordadas con el revisor fiscal. GestiaPH debe ofrecer **mapeo configurable** (cuenta ↔ concepto de cuota, intereses, fondos) y **asientos sugeridos**, no un plan cerrado irreversible. | Imputar a cuentas equivocadas (p. ej. mezclar fondo de imprevistos con ingreso ordinario) invalida estados y asamblea. |
| Momento de causación | La **cuota de administración** se **causa** en el período devengado (mensual/bimestral según reglamento), **independiente** del cobro. El cobro es **cartera**; el pago concilia bancos. | Mostrar solo “pagado” sin deuda causada oculta incumplimientos y distorsiona NIIF y paz y salvo. |
| Coeficiente | El valor por unidad deriva del **presupuesto** y el **coeficiente de copropiedad** (Ley 675); el sistema debe **versionar** presupuesto y coeficientes con fecha de vigencia. | Recalcular sin historial genera reclamos y actas impugnables. |
| Fondos | Separar contablemente (mínimo en reportes): **ordinario**, **extraordinario**, **imprevistos**, **cuotas de financiación** si aplica. | Un solo “saldo” mezcla restricciones legales del reglamento. |

### Contrapuntos (producto / ingeniería)

- **Producto:** “El mercado espera Siigo Nube; ¿duplicamos contabilidad?”  
  **CFO:** No duplicar **libros oficiales**. GestiaPH = **origen operativo** (unidades, presupuesto, causación, estados de cuenta, export CSV/XML/API). La contabilidad legal puede vivir en Siigo u otro, con **sincronización unidireccional o asientos exportables**.
- **Ingeniería:** “¿Guardamos el PUC entero?”  
  **CFO:** Guardar **plan del tenant** (subset + cuentas auxiliares) y **plantillas de asiento** por evento: causación mensual, abono cartera, nota crédito interna, traslado entre fondos.

### Decisiones para GA fiscal (borrador)

1. Modelo de datos: `budget_version`, `fee_accrual` (período, unidad, monto causado, estado cartera), `chart_account_mapping`.
2. UI es-CO: “Causación del período”, no “facturación” en esta rodada (ver rodada 2).
3. **No** afirmar que GestiaPH “certifica” cuentas PUC; texto: *“Asientos sugeridos según parametrización del administrador y su contador.”*

### Pendientes humanos

- Validar con revisor fiscal tipo si la copropiedad obligada a NIIF usa PUC completo o simplificaciones acordadas en contrato de administración.

---

## Rodada 2 — Factura DIAN vs recibo Wompi

### Pregunta

Cuando el copropietario paga con **Wompi** (u otra pasarela), ¿qué es fiscalmente cada documento y qué debe generar GestiaPH?

### Posición CFO

| Documento | Qué es | Qué no es |
| --- | --- | --- |
| **Factura electrónica DIAN** | Documento fiscal de venta/servicio del **obligado a facturar** (administración/conjunto o administradora según estructura y responsable contractual), con CUFE/CUDE, XML y validación DIAN. | Un comprobante de pago. |
| **Recibo / comprobante Wompi** | Prueba de **transacción de pago** (tarjeta, PSE, etc.) entre pagador y pasarela/comercio. | Factura electrónica ni sustituto de causación contable. |
| **Estado de cuenta GestiaPH** | Extracto de **obligaciones y abonos** por unidad (cartera + causación). | Título valor ni factura por sí solo. |

### Debate crítico

- **Marketing (tentación):** “Paga en línea y recibe factura al instante.”  
  **CFO:** **Falso** si solo se entrega recibo Wompi. Copy permitido: *“Pago en línea; la factura electrónica la emite [responsable] según su calendario fiscal.”*  
- **Ingeniería:** “¿Emitimos FE desde GestiaPH?”  
  **CFO:** Solo si hay **módulo certificado** (proveedor tecnológico DIAN, resolución, numeración, contingencia) y **definición legal** de quién es el emisor (NIT del conjunto vs administradora). Si no, integrar **Siigo / Facturatech / otro PT** y almacenar **referencia** (CUFE, PDF, estado DIAN).  
- **Legal:** Doble emisión (pasarela + FE duplicada) o FE sin causación previa = multas y rechazos.

### Flujo objetivo (producto)

```mermaid
sequenceDiagram
  participant U as Copropietario
  participant G as GestiaPH
  participant W as Wompi
  participant D as Emisor FE DIAN
  U->>G: Consulta estado de cuenta
  G->>U: Muestra causación + saldo
  U->>W: Paga cuota
  W->>G: Webhook pago aprobado
  G->>G: Aplica abono a cartera
  G->>D: Solicita FE (async) si parametrizado
  D->>G: CUFE + XML/PDF
  G->>U: Descarga FE + comprobante pago (dos artefactos)
```

### Decisiones para GA fiscal (borrador)

1. Pantalla de pago: dos bloques claros — **Comprobante de pago** vs **Factura electrónica** (cuando exista).
2. Nunca usar el PDF de Wompi como único documento en paquete “deducible” sin validar con contador del usuario.
3. Webhooks idempotentes; el abono contable **no** depende de la FE exitosa (cartera sí; FE es paralela).

### Pendientes humanos

- **ADR-003** fija emisor parametrizado por tenant, partner PT (no FE nativa GA) y contingencia delegada; ver [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md).

---

## Rodada 3 — Cierre NIIF y paquete asamblea — qué firma humano

### Pregunta

GestiaPH puede **armar** estados financieros y el **paquete de asamblea**; ¿qué puede automatizar y qué **debe** firmar un humano?

### Posición CFO

| Entregable | Automatización GestiaPH | Firma / responsabilidad humana |
| --- | --- | --- |
| Libro auxiliar cartera y causación | Sí | Administrador valida coherencia con bancos |
| Estados financieros **NIIF** (PYMES u otra categoría aplicable) | Borrador desde saldos y mapeo PUC | **Revisor fiscal** o contador público según contrato y ley; **firma manuscrita o electrónica cualificada** según política del conjunto |
| Notas a los estados | Plantillas + datos; edición libre | Mismo profesional que certifica |
| Informe de gestión administrador | Borrador con KPIs del sistema | **Administrador PH** (responsable frente a copropietarios) |
| Acta de asamblea | Plantilla + anexos (orden del día, quórum) | **Secretario / presidente** de la asamblea; abogado si aplica |
| Paquete PDF “para asamblea” | Compilación automática | **No** sustituye acta firmada ni certificación NIIF |

### Debate crítico

- **Producto:** “Un clic y asamblea lista.”  
  **CFO:** Un clic genera **borrador no vinculante**. Sin firma del revisor fiscal, el paquete es **informativo interno**.  
- **Marketing:** “Cumplimos NIIF.”  
  **CFO:** **Prohibido.** GestiaPH **no** “cumple” NIIF; el **conjunto** presenta estados conforme a su obligación; el software **apoya** exportaciones y control de versiones.  
- **Ingeniería:** Versionado: `financial_close_v{n}`, `assembly_pack_v{n}`, hash y auditoría de quién aprobó borrador.

### Decisiones para GA fiscal (borrador)

1. Rol `accountant_reviewer` con permiso “marcar borrador revisado” **sin** equivaler a firma legal.
2. Descargas etiquetadas: *“BORRADOR — NO CERTIFICADO”* hasta que un humano suba PDF firmado escaneado o integración firma digital (fase posterior).
3. Separar **cierre contable** (fecha corte) de **cierre de cartera** (pagos en tránsito).

### Pendientes humanos

- Política por tenant: obligatoriedad de revisor fiscal (sí/no según ingresos y estatutos).

---

## Rodada 4 — Exógena y consolidado administradora

### Pregunta

¿Cómo trata GestiaPH la **información exógena tributaria** y el **consolidado** cuando un **administrador PH** gestiona varias copropiedades?

### Posición CFO

| Ámbito | Regla práctica | Límite del producto |
| --- | --- | --- |
| Exógena | Reportes a la DIAN de **pagos y contratos** (conceptos y formatos vigentes por año gravable) se alimentan de **terceros, retenciones y pagos** bien clasificados (NIT, concepto, monto). | GestiaPH exporta **archivos prevalidados** o layouts; **no** presenta por el cliente ante DIAN sin acto del responsable del NIT. |
| Por copropiedad | Cada **NIT** del conjunto reporta su exógena; proveedores de portería, vigilancia, contador, etc. | Datos maestros de terceros por tenant, no mezclar entre copropiedades. |
| Administradora multi-conjunto | La **administradora** (sociedad comercial) tiene su propia exógena y contratos; el **consolidado de gestión** para el dueño del portafolio ≠ consolidado NIIF de grupo sin reglas de consolidación. | Dashboard **operativo** (mora agregada, PQRS, cobranza); **no** llamar “estados consolidados NIIF” salvo módulo de grupo con reglas explícitas. |
| Retenciones | Si el conjunto practica retención en la fuente, el módulo debe registrar base, tarifa, concepto. | Errores en exógena generan sanciones; disclaimers y revisión contable obligatoria. |

### Debate crítico

- **Ventas B2B:** “Consolidado fiscal de todos sus edificios.”  
  **CFO:** Especificar: **consolidado operativo de cartera y pagos**, no declaración de renta consolidada ficticia.  
- **Privacidad:** Un administrador ve N copropiedades; **aislamiento estricto** `coproperty_id`; export exógena **solo** desde el tenant correcto.

### Decisiones para GA fiscal (borrador)

1. Exportadores por año gravable versionados (DIAN cambia formatos).
2. Informe “portafolio administradora”: KPIs sin mezclar cuentas PUC de distintos NIT.
3. Checklist pre-export: terceros sin NIT, pagos sin concepto → bloqueo suave.

### Pendientes humanos

- Calendario tributario por tenant (grandes contribuyentes, fechas exógena).

---

## Rodada 5 — Riesgos de prometer “cumplimiento” en marketing

### Pregunta

¿Qué frases están **proscritas** y cuáles son **seguras** en web, ads y contrato SaaS?

### Posición CFO (severa con marketing y legal)

**Proscrito (o alto riesgo sancionatorio / demanda):**

- “GestiaPH garantiza cumplimiento DIAN / NIIF / Ley 675.”
- “Evita multas tributarias.”
- “Facturación electrónica incluida” sin definir emisor, PT y costos.
- “Revisor fiscal incluido” o “contador gratis.”
- “Paz y salvo automático legalmente definitivo” (depende de reglamento, deudas extracontractuales, aprobación asamblea).
- “Certificado por la DIAN” respecto del software salvo que exista programa oficial aplicable y evidencia documental.

**Preferible (preciso y defendible):**

- “Herramienta para **registrar**, **causar** y **documentar** cuotas y pagos de su copropiedad.”
- “**Exportaciones** y **borradores** para que su contador o revisor fiscal prepare obligaciones.”
- “Integración con proveedores de facturación electrónica **terceros** (cuando esté disponible).”
- “Diseñado para flujos de **propiedad horizontal** en Colombia; **su asesor legal** define cumplimiento de Ley 675.”

### Matriz responsabilidad (contrato SaaS)

| Obligación | Responsable típico | GestiaPH |
| --- | --- | --- |
| Calendario tributario y presentación | Cliente / su contador | Recordatorios opcionales, sin garantía |
| Emisión FE | Cliente / PT contratado | Integración técnica si existe |
| Exactitud PUC y asientos | Contador del cliente | Sugerencias parametrizables |
| Seguridad y aislamiento multi-tenant | GestiaPH (SaaS) | Sí, con SLA estándar |
| Copy público | Marketing + legal | CFO bloquea claims fiscales |

### Debate legal

- Cláusula tipo: el cliente declara tener **asesoría contable independiente**; GestiaPH **no** es firma de contabilidad.
- **Ley 675:** plazos PQRS y gobierno copropietario son **jurídicos**; no mezclar con “cumplimiento tributario” en la misma bullet.

---

## Rodada 6 — Síntesis: requisitos para GA fiscal

### Objetivo

Lista única **priorizada** para considerar un **General Availability (GA)** del módulo fiscal/contable (no del portal completo).

### Must have (bloquean GA fiscal si faltan)

| # | Requisito | Rodada |
| --- | --- | --- |
| 1 | Causación por período + cartera separada; historial por unidad | 1 |
| 2 | Mapeo PUC configurable + export asientos (CSV/API) | 1 |
| 3 | Pago en línea con **etiquetado** recibo pasarela ≠ FE | 2 |
| 4 | Integración o handoff documentado a emisor FE (aunque sea manual upload CUFE) | 2 |
| 5 | Cierre con versionado; marcas de agua **BORRADOR** en estados | 3 |
| 6 | Roles que impiden confundir “aprobación sistema” con firma profesional | 3 |
| 7 | Export exógena por NIT/tenant con validaciones mínimas | 4 |
| 8 | Aislamiento multi-tenant verificado en cartera y exports | 4 |
| 9 | Copy aprobado por legal sin claims de “cumplimiento garantizado” | 5 |
| 10 | Disclaimer visible en módulo cartera/contabilidad | 5 |

### Should have (GA con deuda documentada)

- Webhook Wompi + conciliación bancaria importada.
- Plantillas notas NIIF editables.
- Paquete asamblea compilado (borrador) + anexos Ley 675 operativos.
- Sincronización Siigo Nube (expectativa mercado en [mercado-inicial-colombia.md](../../product/mercado-inicial-colombia.md)).

### Won’t promise at GA

- Firma electrónica cualificada integrada.
- Presentación automática ante DIAN.
- Dictamen de revisor fiscal generado por IA como sustituto legal.

### Criterio de salida CFO

GA fiscal es admisible cuando un **contador externo** (no el equipo de producto) cierre un **mes completo** en piloto: causación → cobro Wompi → FE vía flujo definido → borrador NIIF → export exógena de prueba → paquete asamblea marcado borrador, **sin** corregir datos en Excel fuera del sistema más del umbral acordado (p. ej. &lt; 5 % de movimientos).

---

## Registro de reconciliación (2026-12-07)

| Fuente | Estado | Alineación con este debate |
| --- | --- | --- |
| [modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md) | versionado | PUC/mapeo y causación rodada 1; no ERP completo |
| [dian-facturacion-electronica.md](../../engineering/dian-facturacion-electronica.md) | versionado | Estados FE, idempotencia, separación Wompi rodada 2 |
| [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) | proposed | Partner PT, emisor NIT explícito, sin pool numeración |

**Pendiente:** rodada 5 vs cláusulas MSA cuando legal versione checklist; piloto habilitación DIAN (**G-FISC**); espejo `brain/` opcional.

**CEO (repo principal):** insumos **existem** em `docs/product/`, `docs/engineering/`, `architecture/adr/` — reconciliação acima válida. Worktree `gestiaph-cfo` não tinha cópia no setup; não duplicar `architecture/decisions/`.

**Última redacción:** debate CFO — canon em `GestiaPH` principal.