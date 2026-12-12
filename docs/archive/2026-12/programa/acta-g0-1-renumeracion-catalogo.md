---
title: Acta CEO — G0-1 numeración canónica M# e integraciones INT-*
status: accepted
date: 2026-12-08
owner: CEO
locale: pt-BR (acta) · producto es-CO
gates: G-SCOPE
---

# Acta G0-1 — Renumeración y namespaces (merge wave C)

**Objetivo:** eliminar colisión entre **módulos de producto M1–M39**, **wireframes operativos OPS-WF**, y **componentes de integración** referenciados en debates CSO/Integrações.

**Vigencia:** canónico en **main** desde merge CEO 2026-12-08; debates y specs nuevos **deben** citar esta acta.

---

## 1. Regla matriz

| Namespace | Uso | Ejemplo |
| --- | --- | --- |
| **M1–M39** | Contrato de producto, catálogo, cobertura, jornadas | **M21** = Seguridad del conjunto |
| **OPS-WF01–06** | Wireframes texto flujo día a día COO (no son módulos nuevos) | Portería, paquetería, OT emergencia |
| **INT-\*** | Integraciones técnicas (edge, broker, PSP, APIs) | **INT-M25** agente acceso · **INT-M26** ACL MQTT |
| **UX-D1–UX-D9** | Entregáveis demo documental CPO (≠ épicas E0–E6) | UX-D6 App Campo |
| **E0–E6 (+ ext.)** | Épicas de implementación código | E5 ext. M39 |

**Prohibido:** reutilizar **M21** en documentación nueva para Wompi, DIAN, WhatsApp o MQTT. Esos temas viven en **INT-\***, ADR-002/003/004 y `docs/integrations/`.

---

## 2. Tabla de colisiones resueltas

| Tema histórico (worker/borrador) | ID canónico main | Nota |
| --- | --- | --- |
| «M15 patrimonio» (error COO borrador) | **M23** Patrimonio y activos | G0-1 corrige a M23 |
| «M16 proveedores» (error) | **M24** Proveedores | G0-1 corrige a M24 |
| M21 en debate integraciones = Wompi | **INT** + **M9** pagos + ADR-002 | No renumerar M21 seguridad |
| M25 convivencia vs MQTT ACL | **M25** convivencia · **INT-M26** ACL | Distintos dominios |
| Portfolio multi-sede | **M14** extensión | [modulo-operacion-multi-sede.md](../../../product/modulo-operacion-multi-sede.md) |
| M15–M19 paridad competencia | Specs 1:1 en `docs/product/modulo-*` | GAP-15 cerrado doc CEO 2026-12-08 |

---

## 3. INT-* registrados (v1)

| ID | Componente | ADR / doc |
| --- | --- | --- |
| INT-M25 | Edge agent `gestiaph-access-agent` (VLAN cerrada) | ADR-004, [integracion-hardware-acceso.md](../../../engineering/integracion-hardware-acceso.md) |
| INT-M26 | ACL MQTT multi-tenant | ADR-001, ADR-004 |
| INT-PAY | Adapter Wompi | ADR-002 |
| INT-DIAN | Estrategia PT / FE | ADR-003 |
| INT-WA | WhatsApp Baileys (ADR-010) | [integracion-comunicaciones-whatsapp](../../../engineering/integracion-comunicaciones-whatsapp.md) |
| INT-GOOGLE | Workspace APIs | ADR-006, M38 |
| INT-MCP-REG | Registry adapters MCP salida | ADR-017, [mcp-adapters-catalog.md](../../../engineering/mcp-adapters-catalog.md) |
| INT-BANK-BCOL | Bancolombia (lectura M35) | [integracion-bancos-colombia-top3-mcp.md](../../../engineering/integracion-bancos-colombia-top3-mcp.md) |
| INT-BANK-DAV | Davivienda (lectura M35) | idem |
| INT-BANK-BBOG | Banco de Bogotá / Aval (lectura M35) | idem |

Nuevas integraciones: registrar aquí y en [blueprint-desenvolvimento.md](../../../architecture/blueprint-desenvolvimento.md) antes de código (gate 4).

---

## 4. M21–M26 (áreas conjunto) — confirmación

| M# | Nombre es-CO | Spec producto |
| --- | --- | --- |
| M21 | Seguridad del conjunto | modulo-seguridad-conjunto |
| M22 | Gestión jurídica | modulo-gestion-juridica |
| M23 | Patrimonio y activos | modulo-patrimonio-activos |
| M24 | Proveedores | modulo-proveedores-contratos |
| M25 | Convivencia y sanciones | modulo-convivencia-sanciones |
| M26 | Seguros y riesgos | modulo-seguros-riesgos |

Wireframes operativos transversales: [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) y [wireframes-texto-ops-wf.md](wireframes-texto-ops-wf.md) (OPS-WF sustituye confusión ops en numeración M).

---

## 5. M35–M39 (onda 2–3 CEO)

| M# | Nombre | Gate principal |
| --- | --- | --- |
| M35 | Finanzas conciliación multicapa | G-FIN-RECON |
| M36 | Aprobaciones y firma electrónica | G-LEGAL-ESIGN |
| M37 | Auditoría observabilidad dashboards | G-OBS-DASHBOARD |
| M38 | Google Workspace L1/L2 | G-GOOGLE-WORKSPACE |
| M39 | Control asistencia Colombia | G-RH-TIME-ENGINE, G-HW-OEM, G-DPA-BIO-STAFF |

---

## 6. Decisión CEO

| Punto | Decisión |
| --- | --- |
| Acta | **Aprobada** — fuente única para agents y Crítico |
| Debates draft con IDs viejos | Al citar Wompi/MQTT usar **INT-\***; al citar seguridad usar **M21** |
| Código | Sin cambio hasta gate item 4 |
| Próximo | Actualizar debates solo si contradicen esta tabla (no reescribir histórico) |

---

## Referencias

- [catalogo-modulos.md](catalogo-modulos.md)
- [debate-coo-detalle-es-co.md](debates/debate-coo-detalle-es-co.md) § G0-1
- [debate-cso-detalle-es-co.md](debates/debate-cso-detalle-es-co.md) colisión IDs
- [critico-consolidado.md](critico-consolidado.md)