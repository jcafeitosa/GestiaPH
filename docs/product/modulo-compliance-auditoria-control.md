---
title: Módulo — Compliance, control interno y auditoría
status: accepted
locale_producto: es-CO
module_id: M34
department_ids: DPT-06, DPT-19, DPT-20
capa: B
prioridad_demo: P2
profiles: P-ADM, P-COP, P-CON, P-PLT
---

# Compliance riguroso y pista de auditoría (M34)

Marco transversal de **control interno**, **cumplimiento normativo operativo** (Ley 675/2001, Ley 1581/2012 Habeas Data, obligaciones DIAN en flujo M13, SST referencial) y **auditoría inmutable** de acciones sensibles. Complementa **M22 jurídico** (expedientes) con **checklists, políticas y evidencia** reproducible.

> **No es opinión legal automática.** Plantillas y alertas basadas en configuración; validación humana (abogado, contador, revisor fiscal) antes de marketing de «cumplimiento total». Copy UI: [disclaimers-compliance-m34-ui.md](disclaimers-compliance-m34-ui.md) (R34).

## Pilares

| Pilar | Función |
| --- | --- |
| **P1 Políticas y checklists** | Biblioteca por tipo conjunto y perfil P-* |
| **P2 Declaraciones** | Conflictos de interés, regalos, relacionamiento proveedor |
| **P3 Auditoría de eventos** | Log append-only con hash encadenado por tenant |
| **P4 Controles periódicos** | Calendario revisiones (cierre M13, backup, accesos) |
| **P5 Privacidad (1581)** | ROPA, consentimientos, derechos titular, retención |
| **P6 Export compliance** | Paquete para revisor fiscal / auditor externo |

## P1 — Checklists normativos (configurables)

Ejemplos de **programas de cumplimiento** (es-CO):

| Programa | Ítems ejemplo | Owner rol |
| --- | --- | --- |
| **LEY675-GOV** | Convocatoria asamblea plazos, quórum última sesión, acta publicada | Admin + consejo |
| **LEY675-FIN** | Rendición M32 anual aprobada, presupuesto siguiente ejercicio | Contador |
| **HABEAS-1581** | Aviso privacidad actualizado, canal derechos ARCO/PQRS | Admin |
| **DIAN-OPS** | Resolución vigente, cola FE sin rechazos críticos | Contador |
| **SST-REF** | Plan emergencias, brigada, extintores (M21 enlaza) — UI [SST-W1](../programa/wireframes-texto-sst-w1-comite.md) | Coordinador SST |
| **CONTRATACION** | Licitaciones sobre umbral con matriz M32 | Consejo |

Estado por ítem: `pendiente` | `cumplido` | `no_aplica` | `vencido`; evidencia adjunta obligatoria en ítems críticos.

## P2 — Conflictos de interés

- Declaración anual y **por evento** (voto licitación M32, adjudicación M24).
- Registro: relación con proveedor, familiar en consejo, etc.
- **Bloqueo soft:** usuario con conflicto no puntúa matriz comparativa; solo abstención registrada.

## P3 — Pista de auditoría

Eventos mínimos (inglés en API, UI es-CO):

| Dominio | Eventos auditados |
| --- | --- |
| Auth | login, MFA, role change, impersonation L0 |
| Finanzas | cierre periodo, anulación comprobante, ajuste cartera |
| Gobierno | voto asamblea, aprobación rendición |
| Compras | apertura sobre licitación, adjudicación |
| Datos | export PII, eliminación titular 1581 |
| Transfer | M31 consentimientos, inicio migración |

**Retención:** 10 años financiero/gobierno (configurable); 5 años operativo por defecto.

**Integridad:** cada registro `audit_log` incluye `prev_hash` (Merkle light por `coproperty_id`).

## P4 — Controles calendarizados

- Integración calendario consejo / contador.
- Notificaciones M6 cuando control vence en &lt; 7 días.
- Dashboard **semáforo compliance** en DB-B y portfolio DB-A.

## P5 — Privacidad (1581)

| Artefacto | Descripción |
| --- | --- |
| **ROPA** | Registro tratamientos (portería, biometría off, citofonía M15) |
| **Consentimientos** | Bitácora por titular y finalidad |
| **Derechos titular** | Workflow derivado de PQRS tipo «datos personales» M5 |
| **Retención** | Políticas por categoría; job purge con audit trail |
| **Transferencias** | M31 checklist DPA entre administradoras |

Gate existente **G-DPA-BIO** se gestiona aquí como ítem programa HABEAS.

## P6 — Paquete auditor externo

Export ZIP: audit_log filtrado, rendiciones M32, actas M10, comprobantes muestra, declaraciones conflicto, estado checklists.

## Superficies

| Shell | Uso |
| --- | --- |
| **DB-0** | Políticas plataforma, audit impersonation, SLAs SAC-L0 compliance |
| **DB-A** | Semáforo portfolio, conflictos central admin |
| **DB-B** | Checklists conjunto, declaraciones consejo |
| **DB-C** | Programa DIAN-OPS, controles cierre |
| **DB-D** | Lectura compliance + votos con conflicto |

## Integraciones

M22 expedientes regulatorios · M32 rendición/licitación · M33 tickets escalados · M10 actas · **M37** observabilidad dashboards · **M38** audit cambios Google · ADR-001 tenant · [debate-legal](../programa/debates/debate-legal.md).

## Departamento DPT-20 (CEO)

**Control interno y auditoría** — owner operativo M34; matriz perfil en [modelo-departamentos](../product/modelo-departamentos-perfil-cliente.md).

## Gate

**G-COMPLIANCE-AUDIT** — política retención aprobada legal; copy checklist sin prometer certificación ISO; prueba restauración backup documentada para GA.

## Crítico (rodada CEO M34)

- **Riesgos:** checklist como «certificado legal»; log tampering si no append-only en DB.
- **Evidencia faltante:** revisión abogado programas LEY675-*; WORM storage decisión CTO.
- **Decisión:** contexto `compliance` separado de `governance`; consume eventos de otros contextos vía bus.

---

---
title: Módulo — Compliance, control interno y auditoría
status: accepted
locale_producto: es-CO
module_id: M34
department_ids: DPT-06, DPT-19, DPT-20
capa: B
prioridad_demo: P2
profiles: P-ADM, P-COP, P-CON, P-PLT
---

# Compliance riguroso y pista de auditoría (M34)

Marco transversal de **control interno**, **cumplimiento normativo operativo** (Ley 675/2001, Ley 1581/2012 Habeas Data, obligaciones DIAN en flujo M13, SST referencial) y **auditoría inmutable** de acciones sensibles. Complementa **M22 jurídico** (expedientes) con **checklists, políticas y evidencia** reproducible.

> **No es opinión legal automática.** Plantillas y alertas basadas en configuración; validación humana (abogado, contador, revisor fiscal) antes de marketing de «cumplimiento total».

## Pilares

| Pilar | Función |
| --- | --- |
| **P1 Políticas y checklists** | Biblioteca por tipo conjunto y perfil P-* |
| **P2 Declaraciones** | Conflictos de interés, regalos, relacionamiento proveedor |
| **P3 Auditoría de eventos** | Log append-only con hash encadenado por tenant |
| **P4 Controles periódicos** | Calendario revisiones (cierre M13, backup, accesos) |
| **P5 Privacidad (1581)** | ROPA, consentimientos, derechos titular, retención |
| **P6 Export compliance** | Paquete para revisor fiscal / auditor externo |

## P1 — Checklists normativos (configurables)

Ejemplos de **programas de cumplimiento** (es-CO):

| Programa | Ítems ejemplo | Owner rol |
| --- | --- | --- |
| **LEY675-GOV** | Convocatoria asamblea plazos, quórum última sesión, acta publicada | Admin + consejo |
| **LEY675-FIN** | Rendición M32 anual aprobada, presupuesto siguiente ejercicio | Contador |
| **HABEAS-1581** | Aviso privacidad actualizado, canal derechos ARCO/PQRS | Admin |
| **DIAN-OPS** | Resolución vigente, cola FE sin rechazos críticos | Contador |
| **SST-REF** | Plan emergencias, brigada, extintores (M21 enlaza) | Coordinador SST |
| **CONTRATACION** | Licitaciones sobre umbral con matriz M32 | Consejo |

Estado por ítem: `pendiente` | `cumplido` | `no_aplica` | `vencido`; evidencia adjunta obligatoria en ítems críticos.

## P2 — Conflictos de interés

- Declaración anual y **por evento** (voto licitación M32, adjudicación M24).
- Registro: relación con proveedor, familiar en consejo, etc.
- **Bloqueo soft:** usuario con conflicto no puntúa matriz comparativa; solo abstención registrada.

## P3 — Pista de auditoría

Eventos mínimos (inglés en API, UI es-CO):

| Dominio | Eventos auditados |
| --- | --- |
| Auth | login, MFA, role change, impersonation L0 |
| Finanzas | cierre periodo, anulación comprobante, ajuste cartera |
| Gobierno | voto asamblea, aprobación rendición |
| Compras | apertura sobre licitación, adjudicación |
| Datos | export PII, eliminación titular 1581 |
| Transfer | M31 consentimientos, inicio migración |

**Retención:** 10 años financiero/gobierno (configurable); 5 años operativo por defecto.

**Integridad:** cada registro `audit_log` incluye `prev_hash` (Merkle light por `coproperty_id`).

## P4 — Controles calendarizados

- Integración calendario consejo / contador.
- Notificaciones M6 cuando control vence en &lt; 7 días.
- Dashboard **semáforo compliance** en DB-B y portfolio DB-A.

## P5 — Privacidad (1581)

| Artefacto | Descripción |
| --- | --- |
| **ROPA** | Registro tratamientos (portería, biometría off, citofonía M15) |
| **Consentimientos** | Bitácora por titular y finalidad |
| **Derechos titular** | Workflow derivado de PQRS tipo «datos personales» M5 |
| **Retención** | Políticas por categoría; job purge con audit trail |
| **Transferencias** | M31 checklist DPA entre administradoras |

Gate existente **G-DPA-BIO** se gestiona aquí como ítem programa HABEAS.

## P6 — Paquete auditor externo

Export ZIP: audit_log filtrado, rendiciones M32, actas M10, comprobantes muestra, declaraciones conflicto, estado checklists.

## Superficies

| Shell | Uso |
| --- | --- |
| **DB-0** | Políticas plataforma, audit impersonation, SLAs SAC-L0 compliance |
| **DB-A** | Semáforo portfolio, conflictos central admin |
| **DB-B** | Checklists conjunto, declaraciones consejo |
| **DB-C** | Programa DIAN-OPS, controles cierre |
| **DB-D** | Lectura compliance + votos con conflicto |

## Integraciones

M22 expedientes regulatorios · M32 rendición/licitación · M33 tickets escalados · M10 actas · ADR-001 tenant · [debate-legal](../programa/debates/debate-legal.md).

## Departamento DPT-20 (CEO)

**Control interno y auditoría** — owner operativo M34; matriz perfil en [modelo-departamentos](../product/modelo-departamentos-perfil-cliente.md).

## Gate

**G-COMPLIANCE-AUDIT** — política retención aprobada legal; copy checklist sin prometer certificación ISO; prueba restauración backup documentada para GA.

## Crítico (rodada CEO M34)

- **Riesgos:** checklist como «certificado legal»; log tampering si no append-only en DB.
- **Evidencia faltante:** revisión abogado programas LEY675-*; WORM storage decisión CTO.
- **Decisión:** contexto `compliance` separado de `governance`; consume eventos de otros contextos vía bus.