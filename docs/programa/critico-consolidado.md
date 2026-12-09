# Consolidado red team — tabla de gates

Vista única para CEO/programa: **gates** que bloquean GO comercial o GA de épica. El Crítico registra **evidencia documental** (debates, ADRs, producto); el **owner** cierra con prueba operativa (legal firmado, CI verde, sandbox DIAN, etc.).

**Leyenda estado:** `abierto` | `en progreso` | `cumplido` | `waived` (solo CEO + riesgo aceptado)

**Mandato CEO:** sin código en `apps/`; gates **G-TENANT** / **G-STAGING** en `cumplido` exigen implementación — permanecen abiertos hasta autorización de desarrollo.

---

## Tabla de gates (actualizada 2026-12-09)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Evidencia documental (2026-12-09) | Falta para cumplido | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-SCOPE** | Producto | Soma acotada por ondas; ventas alineada | `en progreso` | [posicionamento-soma-competidores.md](../product/posicionamento-soma-competidores.md) U/D + ondas; [catalogo-modulos.md](catalogo-modulos.md) exclusiones | Acta CEO congelando RFP vs onda | CPO + CEO |
| **G-TENANT** | Multi-tenant | RLS + test fuga CI merge blocker | `abierto` | [debate-cto.md](debates/debate-cto.md) R1, blueprint ADR-001 | Código + CI | CTO |
| **G-STAGING** | Infra | Staging Compose día 45 | `abierto` | debate-cto R8 | Entorno operativo | CTO |
| **G-LEGAL-MKT** | Marketing | Checklist sin claims normativos | `en progreso` | [debate-legal.md](debates/debate-legal.md) rodada 5 | Revisión abogado CO por pieza pública | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA + anexo 1581 | `abierto` | debate-legal rodada 4 lista cláusulas | Plantilla firmada | Legal + CFO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; sin garantía | `en progreso` | debate-legal R1; debate-critic R3 | Matriz tipos→plazo abogado | Legal + CPO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad | `en progreso` | debate-legal R3 disclaimers | Checklist extraordinarias | Legal + CPO |
| **G-DPA-BIO** | Visitantes | Biometría off; retención | `en progreso` | debate-legal R2; catálogo exclusiones | Avisos portería aprobados | Legal + CPO |
| **G-FISC** | DIAN / NIIF | ADR + sandbox + aislamiento NIT | `en progreso` | [debate-cfo.md](debates/debate-cfo.md); ADR-003 proposed; modulo-contabilidad (cpo tree) | PT aliado + habilitación | CFO + CTO |
| **G-PAY** | Pagos | PSP CO; API agnóstica | `en progreso` | debate-cfo flujo Wompi≠factura; debate-critic R4 | Contrato Wompi + diseño PCI | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1 portería; export offboard | `en progreso` | debate-critic R9; debate-legal R4 portabilidad | Runbook operativo + SLA horario CO | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref; mTLS; catálogo firmware | `en progreso` | [debate-integracoes.md](debates/debate-integracoes.md); integracion-hardware 5 marcas (doc) | Piloto 1 OEM en campo | Integrações + CTO |
| **G-IA** | IA | RAG tenant; HITL PQRS; ADR proveedor | `en progreso` | posicionamento D7; debate-critic R6; debate-cpo | ADR IA + eval offline | CPO + CTO |

---

## Mapa gate → veredicto épica (catálogo canónico)

Fuente: [debate-critic.md](debates/debate-critic.md) rodada 10 + [catalogo-modulos.md](catalogo-modulos.md).

| Épica | Módulos | Veredicto doc (ahora) | Veredicto código (futuro) | Gates hard |
| --- | --- | --- | --- | --- |
| E0 | M1, M2 | GO | GO condicionado | G-TENANT, G-STAGING |
| E1 | M3–M6 | GO | GO condicionado | G-TENANT, G-LEGAL-PQRS, G-OPS |
| E2 | M12, M7 | GO diseño | NO-GO GA OEM | G-HW-OEM |
| E3 | M8, M9 | GO mock | NO-GO | G-FISC, G-PAY, G-TENANT |
| E4 | M13 | GO debate | NO-GO | G-FISC |
| E5 | M11 | GO journeys | GO condicionado | G-TENANT |
| E6 | M10 | GO disclaimers | NO-GO GA | G-LEGAL-ASM |

---

## Rodadas CEO R9–R10 (registro Crítico)

| Rodada | Entrada | Salida Crítico | Siguiente paso owner |
| --- | --- | --- | --- |
| **R9** | Debates 7 roles + posicionamiento | Top 10 riesgos en debate-critic § CEO R9 | CEO: PT DIAN shortlist; piloto OEM |
| **R10** | Mandato sin código | **GO** doc E0; **NO-GO** código E1+ | Usuario autoriza dev; luego cerrar G-TENANT en CI |

Template obligatorio (debates): ver [ceo-orquestracao.md](ceo-orquestracao.md).

---

## Hallazgos alta — backlog transversal

| ID | Tema | Gate | Evidencia |
| --- | --- | --- | --- |
| R1-H1 | Soma vs capacidad | G-SCOPE | posicionamento §4 ondas |
| R2-H1 | FE DIAN como UI | G-FISC | debate-cfo, ADR-003 |
| R3-H1 | Copy Ley 675 | G-LEGAL-MKT | debate-legal |
| R5-H2 | MQTT ACL | G-HW-OEM | debate-cto R4, debate-integracoes |
| R6-H1 | IA sin grounding | G-IA | debate-critic R6 |
| R7-H1 | Ship sin RLS | G-TENANT | debate-cto |
| R9-H2 | SLA portería | G-OPS | debate-critic R9 |

**Mitigados doc:** R1-H2 (posicionamento versionado); R8-H3 (ondas land-and-expand).

---

## Flujo de decisión (gate)

```mermaid
flowchart TD
  P[Propuesta GA épica o campaña] --> Q{¿Gate aplicable cumplido?}
  Q -->|No| N[NO-GO — actualizar tabla]
  Q -->|Sí| W{¿Mandato código CEO/usuario?}
  W -->|No| D[GO solo documentación]
  W -->|Sí| G[GO implementación si CI/legal OK]
  N --> R[Owner gate + evidencia]
```

---

## Historial de cambios

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Creación; 13 gates; veredictos E0–E6 |
| 2026-12-08 | G-SCOPE: posicionamento versionado |
| 2026-12-09 | Columna evidencia; épica↔M alineado catálogo; R9–R10 CEO; gates doc `en progreso` con pointers |

---

## Mandato CEO (pt-BR) — sem código

**NO-GO implementação** até ordem explícita do usuário. Estados `en progreso` aqui **não** autorizam merge em `apps/`.

```markdown
## Crítico (rodada N)
- **Riscos:**
- **Evidência em falta:**
- **Decisões:**
- **Veredicto:** seguir | pausar | reduzir escopo
```

## Mapa gate → veredicto épica (snapshot)

Fuente detallada: [debate-critic.md](debates/debate-critic.md) rodada 10.

| Épica | Veredicto Crítico | Gates hard |
| --- | --- | --- |
| E0 | GO condicionado (doc **G-DOC-E0** cumplido; gate 4 ✅) | G-TENANT (pool RLS real), G-STAGING |
| E1 | GO condicionado | G-TENANT, G-OPS (borrador) |
| E2 | NO-GO GA / dev interno OK | G-LEGAL-PQRS, G-LEGAL-MKT, G-LEGAL-MSA |
| E3 | GO condicionado | G-TENANT |
| E4 | NO-GO | G-FISC, G-PAY, G-TENANT |
| E5 | NO-GO | G-LEGAL-ASM, G-LEGAL-MKT |
| E6 | NO-GO | G-HW-OEM, G-IA, G-PAY |

---


## Mandato CEO (pt-BR) — código

**Gate 4 ✅ (2026-12-08):** código **permitido** só **Épica E0** (ADR-001) em `apps/api` — [acta-gate-4-e0-codigo.md](acta-gate-4-e0-codigo.md). **NO-GO GA** e épocas E1–E6 até gates G-* cumplidos. Documentação programa **G-PROGRAM-DOC** cerrada.

Template de rodada (obrigatório nos debates):

```markdown

## Tabla de gates (actualizada 2026-12-08)

| Gate | Dimensión | Criterio GO (resumen) | Estado | Hitos bloqueados | Severidad máx. | Owner |
| --- | --- | --- | --- | --- | --- | --- |
| **G-TENANT** | Seguridad multi-tenant | RLS; test fuga cross-tenant CI merge blocker; prefijo tenant Redis/MQTT | `abierto` | GA E1–E6; primer cliente pagado | Alta | CTO |
| **G-STAGING** | Infra | Staging Compose operativo | `abierto` | Prod MQTT/auth | Media | CTO / Ops |
| **G-LEGAL-MKT** | Legal / marketing | Checklist debate-legal rodada 5 | `abierto` | Marketing público | Alta | CMO + Legal ext. |
| **G-LEGAL-MSA** | Contratos | MSA es-CO + anexo 1581 | `abierto` | Ventas B2B | Alta | Legal ext. + CFO |
| **G-LEGAL-ASM** | Asambleas | Disclaimers acta/modalidad | `abierto` | GA E5 | Alta | Legal ext. + CPO |
| **G-LEGAL-PQRS** | PQRS | Plazos configurables; sin garantía en copy | `abierto` | GA E2 PQRS | Alta | Legal ext. + CPO |
| **G-FISC** | DIAN / NIIF | ADR FE; habilitación sandbox; cert por `coproperty_id` | `abierto` | GA E4 | Alta | CFO + CTO |
| **G-PAY** | Pagos | PSP CO; API agnóstica; tokenización | `abierto` | GA E4 pagos | Alta | CFO + CTO |
| **G-OPS** | Soporte | Runbook P1; SLA; export | `en progreso` | SLA portería E1 | Alta | CMO / Ops |
| **G-HW-OEM** | Hardware | 1 OEM ref; mTLS sin wildcards | `abierto` | GA E6; «5 OEM» | Alta | Integrações + CTO |
| **G-IA** | IA | Grounded; human-in-the-loop PQRS | `abierto` | GA IA | Alta | CPO + CTO |
| **G-SCOPE** | Producto | Posicionamiento capas A/B/C + acta CEO | `abierto` | RFP «soma» | Alta | CPO + CEO |
| **G-DPA-BIO** | Datos visitantes | Biometría off default; retención | `abierto` | GA biometría | Alta | Legal + CPO |
| **G-MARKETPLACE** | Marketplace B2B2C | M24 Capa B piloto; moderador PH; política datos; adopción residente ≥40 %; **G-TENANT** + **G-LEGAL-MSA** | `abierto` | GA comercial **M27** + **M30** listados | Alta | **CCO** + Legal |
| **G-ADS** | Publicidad | **G-MARKETPLACE** + **G-LEGAL-MKT** ampliado (patrocinio, menores); DPT-16; sin ad server prod v1 | `abierto` | **M29**; patrocinio pagado M6/M28/M30 | Alta | **CCO** + CMO + Legal |
| **G-MEDIA** | Medios indoor | Pantalla piloto; playlist editorial 2 semanas; contrato **sin RTB**; consejo informado | `abierto` | **M20** prod; venta «ingresos por pantallas» | Alta | **CCO** + Integrações |


### Co-requisitos gates CCO

```mermaid
flowchart TD
  GT[G-TENANT + G-LEGAL-MSA] --> GM[G-MARKETPLACE]
  GM --> GA[G-ADS]
  GM --> GI[G-MEDIA]
  GLM[G-LEGAL-MKT ampliado] --> GA
```

---


## Hallazgos alta — marketplace (debate CCO)

| ID | Tema | Mitigación | Gate |
| --- | --- | --- | --- |
| R-CCO-1 | Patrocinio en M6 mezclado con mora/PQRS | Templates separadas; toggle off default | G-ADS |
| R-CCO-2 | Programática M20 por defecto | Prohibición contractual + spec M20 | G-MEDIA |
| R-CCO-3 | M28 «recomendación» implícita | Disclaimers + solo «Patrocinio» etiquetado | G-ADS |
| R-CCO-4 | Marketplace sin moderación | Moderador nombrado; SLA 5 días hábiles | G-MARKETPLACE |

---
