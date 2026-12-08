---
title: ADR-019 — Operación por agentes; humanos sólo como alimentación y residuo
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
module: transversal (M19, M42, todos los módulos)
---

# ADR-019: Operación por agentes; humanos sólo como alimentación y residuo

## Contexto

CEO (2026-12-08): el sistema debe ser **operado por agentes**. Las personas **alimentan** el sistema (datos, documentos, decisiones de negocio iniciales) y **actúan sólo donde los agentes aún no tienen capacidad** (acciones legales, firma, presencia física, relación con terceros que exige humano, decisiones de riesgo).

Esto amplía ADR-013 (GAOS). Hoy GAOS es un asistente: genera `AiSuggestion` y el humano aprueba. El principio nuevo cambia el default: el agente **ejecuta** dentro de una política; el humano **revisa excepciones**.

## Decisión

### 1. Principio

| Rol | Hace | No hace |
| --- | --- | --- |
| **Persona (alimentar)** | Carga datos, documentos, reglas de negocio, aprueba política inicial | Operar flujos rutinarios |
| **Agente (operar)** | Ejecuta tareas, cobra, concilia, notifica, responde PQRS, programa OT, reserva, provisiona | Ejecutar acciones fuera de su mandato |
| **Persona (residuo)** | Acciones marcadas como `HUMAN_ONLY` (ver §3) | — |

Regla: **por defecto el agente actúa**; una acción pasa a humano sólo si está en la lista `HUMAN_ONLY` o si el agente la marca como excepción (incertidumbre, monto o riesgo sobre umbral).

### 2. Mecanismo

- **Mandato por agente**: cada agente tiene alcance (tenant, `coproperty_id`, módulos, herramientas) y límites de monto/acción. Extiende ADR-013 (tool registry por rol).
- **Política de excepción**: el agente escala a cola humana con evidencia, nunca decide en silencio. Cada escalamiento genera `ApprovalRequest` con plazo y dueño.
- **Trazabilidad**: toda acción de agente queda en `AiRun` / `ToolCall` (append-only, ya definido en ADR-013), con actor = agente y mandante = persona o regla.
- **Kill switch por módulo y por tenant**: un humano puede suspender a un agente sin tocar el resto.
- **Degradación**: si el agente no puede actuar, la tarea pasa a humano con contexto completo; no se pierde.

### 3. Acciones `HUMAN_ONLY` (residuo inicial)

Lista derivada de gates abiertos en `docs/programa/critico-consolidado.md`. No se reduce sin cerrar el gate correspondiente.

| Acción | Motivo | Gate |
| --- | --- | --- |
| Firma de actas, poderes y contratos con validez legal | Firma electrónica con validez jurídica pendiente | G-LEGAL-ESIGN |
| Dictamen y cambio de texto jurídico de cobranza, PQRS y asambleas | Responsabilidad legal | G-LEGAL-COBRANZA, G-LEGAL-PQRS, G-LEGAL-ASM |
| Autorización de tratamiento biométrico | Ley 1581 + DPA | G-DPA-BIO |
| Traspaso de administradora (acta, cierre, revocación) | Acto jurídico entre partes; M31 | G-MIGRATION-ADMIN, G-CAMBIO-VINCULOS |
| Presencia física: instalación de hardware, entrega de llaves, inspección | Mundo físico | G-HW-OEM, G-OPS |
| Certificación y envío DIAN; piloto fiscal | Autoridad tributaria; firma digital | G-FISC |
| Aprobación de provisionamiento Google Workspace T3 y revisión OAuth | Contrato y verificación de Google | G-GOOGLE-WORKSPACE, G-LEGAL-MSA |
| Decisión de precio, add-on y contratación de terceros | Negocio | CFO |
| Respuesta a queja formal que exige decisión de la administración o de la plataforma (no rutinaria) | Política interna de producto. Sin base legal verificada que obligue a persona [INFERENCE] | G-SAC-TIER |

### 4. Qué sí opera el agente (ejemplos verificables)

Cobranza y conciliación Wompi/bancos; recordatorios y segmentación; respuesta de PQRS y enrutamiento a M5/M11/M25; programación de OT y tablero de tareas (M11); reservas (M7); provisión de cuentas Google T1/T2 con confirmación del conjunto; cierre de periodo contable preparatorio; reportes; soporte nivel 1.

## Base legal verificada (2026-12-08)

Fuente: texto oficial de la Ley 2300 de 2023 publicado por el Senado (`secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html`), leído en esta revisión.

| Artículo | Texto (resumen fiel) | Decisión para el agente |
| --- | --- | --- |
| Art. 1 y parágrafo | Aplica a cobranza directa, por terceros o por cesión de obligaciones **financieras o crediticias** | Alcance de expensas de PH no es claro en el texto. Decisión: se aplica igual por defecto (ver abajo) |
| Art. 3 | Tras contacto directo, no por varios canales en la misma semana ni más de una vez al día. Horario: L-V 7:00–19:00, sáb 8:00–15:00; sin contacto domingos ni festivos. Horario distinto sólo si el consumidor lo pide expresamente por un instrumento distinto del contrato (parágrafo) | El agente de cobranza y recordatorios usa calendario de festivos colombianos y tope de contactos |
| Art. 4 | Prohibido contactar referencias personales o de otra índole. Avalista, codeudor o deudor solidario se contacta en esa condición | Segmentación excluye referencias |
| Art. 5 | Se aplica en los mismos términos a mensajes comerciales o publicitarios (SMS, apps, correo, llamadas) | No aplica a cobranza de expensas; sí a cualquier mensaje comercial del producto |

**Decisión (CEO aprobó seguir la ley; criterio del agente):** las franjas del art. 3 y la regla de art. 4 se aplican a toda cobranza y recordatorio de expensas, aunque el alcance del art. 1 no sea claro para PH. Costo: sólo reduce horario de contacto. Reversible sólo con dictamen de Legal que confirme no aplicabilidad.

Pendiente de Legal (no bloquea el diseño): dictamen sobre aplicabilidad a administradoras PH; base legal de firma electrónica (Ley 527/1999) y tratamiento biométrico (Ley 1581/2012), que no fueron verificadas.

## Consecuencias

- Cambia el default de GAOS: de sugerencia a ejecución dentro de mandato. Requiere revisión de M19 (`docs/product/` y specs de M19).
- Toda funcionalidad nueva debe declarar: qué opera el agente, qué excepción escala, qué queda `HUMAN_ONLY`.
- Riesgo: el agente ejecuta mal sin detectarlo. Mitigación: límites de monto, reversibilidad, muestreo de auditoría y kill switch. [INFERENCE: umbrales a definir por CFO y Legal].
- La lista §3 es conservadora. Cada reducción necesita cierre del gate asociado y acta de CEO.

## Pendiente

1. Hecho: CEO aprobó el principio y la lista §3 (2026-12-08).
2. Legal: dictamen sobre aplicabilidad de Ley 2300 a administradoras PH; base legal de firma (Ley 527/1999) y biometría (Ley 1581/2012).
3. CTO: diseñar `ApprovalRequest` y el kill switch sobre GAOS (ADR-013).
4. Revisar M19 y los specs de cobranza/PQRS para declarar operación por agente.
