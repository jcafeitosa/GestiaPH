---
title: Matriz — plano, debate, aprovação e documentação
status: accepted
locale: pt-BR
owner: CEO
last_updated: 2026-12-08
criterion: Mandato CEO — parar só quando cada fatia estiver nas 4 colunas
---

# Programa completo — rastreabilidad

**Legenda aprovação:** `CEO` = accepted documental 2026-12-08 · `EXT` = depende humano externo (abogado, DIAN, lab) — **não** bloqueia plano/debate/doc interno · `CODE` = gate 4 owner

## 1. Épicas e arquitetura

| Fatia | Plano | Debate | Aprovação | Documentação |
| --- | --- | --- | --- | --- |
| E0–E6 faseamento | blueprint E0–E6 | debate-cto R6 | CEO | [blueprint-desenvolvimento.md](../../../architecture/blueprint-desenvolvimento.md) |
| Multi-tenant RLS | ADR-001 | debate-cto R1 | CEO | ADR-001 |
| Event bus / domínios | blueprint | debate-cto R2–R4 | CEO | blueprint + catálogo |
| Mobile iOS/Android | Onda 4 | debate-cto R7 | CEO | [modulo-apps-moviles-nativas.md](../../../product/modulo-apps-moviles-nativas.md) |

## 2. Integrações

| Fatia | Debate | Doc | Gate humano |
| --- | --- | --- | --- |
| Wompi M9 | debate-integracoes + Judge D1 | ADR-002, checklist Wompi | G-PAY |
| DIAN M13 | debate-cfo | ADR-003 | G-FISC |
| Hardware/MQTT M12 | debate-cso, debate-integracoes | ADR-004 | G-HW-OEM |
| Firma M36 | debate-cfo-m35-m36 | ADR-005 | G-LEGAL-ESIGN |
| Google M38 | debate-cto-m37-m38 | ADR-006 | G-GOOGLE-WORKSPACE |
| Ponto M39 | debate-chro-m39 | ADR-007 | G-RH-* |
| IA M19 | debate-cpo, legal | ADR-008 | G-IA |
| WhatsApp M6 | debate-integracoes D3 | integracion-whatsapp | BSP + Legal |

## 3. Módulos M1–M39 (spec + debate quando aplicável)

| Faixa | Debate principal | Spec | Wireframes | CEO |
| --- | --- | --- | --- | --- |
| M1–M14 núcleo | debate-cpo, debate-cmo | catalogo + product/* | J1–J6, J7–J18 | ● |
| M15–M19 paridad | debate-cpo, debate-legal | modulo-* | J17–J18 | ● |
| M20–M30 marketplace | debate-cco | modulo-* | M27–M30 | ● |
| M31 traspaso | debate-ccs | M31 + playbook | M31 | ● |
| M32–M34 governança | **debate-cpo-m32-m34** | modulo-* | M32–M34 | ● |
| M35–M36 finanzas/firma | **debate-cfo-m35-m36** | modulo-* | **M35**, M36 | ● |
| M37–M38 plataforma | **debate-cto-m37-m38** | modulo-* | **M37**, M38 | ● |
| M39 asistencia | debate-chro-m39 | modulo-* | M39 | ● |
| M21–M26 áreas | debate-coo, debate-cso | modulo-* | OPS-WF01–06 | ● |

Detalhe por M#: [matriz-completude-documentacao.md](matriz-completude-documentacao.md).

## 4. Departamentos DPT-01–DPT-20

| DPT | Hub departamento | Módulos |
| --- | --- | --- |
| DPT-01 | [departamento-direccion-gerencia.md](../../../product/departamento-direccion-gerencia.md) | M14 |
| DPT-02 | [departamento-administrativo-operaciones.md](../../../product/departamento-administrativo-operaciones.md) | M1,M4–M6 |
| DPT-03–04 | [departamento-financiero-contabilidad.md](../../../product/departamento-financiero-contabilidad.md) + M13 | M8,M9,M13,M35 |
| DPT-05 | [departamento-rh-recursos-humanos.md](../../../product/departamento-rh-recursos-humanos.md) | M11,M39 |
| DPT-06 | [departamento-juridico-compliance.md](../../../product/departamento-juridico-compliance.md) | M22,M25,M10 |
| DPT-07 | [departamento-operaciones-porteria.md](../../../product/departamento-operaciones-porteria.md) | M3,M4 |
| DPT-08 | [departamento-seguridad-fisica.md](../../../product/departamento-seguridad-fisica.md) | M21 |
| DPT-09 | patrimonio hub → M23 | M11,M23 |
| DPT-10 | M24 spec | M24 |
| DPT-11 | [departamento-comunicaciones-medios.md](../../../product/departamento-comunicaciones-medios.md) | M6,M19,M20 |
| DPT-12 | [departamento-gobierno-asambleas.md](../../../product/departamento-gobierno-asambleas.md) | M10,M17 |
| DPT-13–14 | M26 / M25 specs | M26,M25 |
| DPT-15 | [departamento-tecnologia-iot.md](../../../product/departamento-tecnologia-iot.md) | M12 |
| DPT-16 | M27–M30 hub marketplace | M27–M30 |
| DPT-17 | M31 spec | M31 |
| DPT-18 | [departamento-sac-atencion-cliente.md](../../../product/departamento-sac-atencion-cliente.md) | M33 |
| DPT-19 | [departamento-transparencia-compras.md](../../../product/departamento-transparencia-compras.md) | M32 |
| DPT-20 | [departamento-control-interno.md](../../../product/departamento-control-interno.md) | M34,M37 |

## 5. C-Level debates (todos `accepted` CEO)

CEO, CTO, CMO, CPO, CFO, Crítico, Legal, Integrações, **COO, CSO, CHRO, CCO, CCS** + **CFO M35–M36**, **CPO M32–M34**, **CTO M37–M38**, **CHRO M39** — índice: [debates/README.md](debates/README.md).

## 5b. Arquitetura (SD / SA / DP)

| Papel | Debate | Documentação | Gate |
| --- | --- | --- | --- |
| **SD** | debate-sd | [mapa-contextos-nfr.md](../../../architecture/mapa-contextos-nfr.md) | G-ARCH-CONTEXT |
| **SA** | debate-sa | [vistas-solucao-l0-l3.md](../../../architecture/vistas-solucao-l0-l3.md) | G-SOLUTION-VIEWS |
| **DP** | debate-dp | [catalogo-padroes-gestiaph.md](../../../engineering/catalogo-padroes-gestiaph.md) | G-PATTERN-CATALOG |

## 6. Competidores y GTM

| Fatia | Doc | CEO |
| --- | --- | --- |
| 27 vendors + C-091 + GAP-C | cobertura + auditoria-recompetencia-2026-12-08 | ● G-COVERAGE doc |
| Posicionamento soma | posicionamento-soma-competidores | ● |
| GTM es-CO | gtm-es-co.md | ● plano; campaña paid EXT |

## 7. O que **não** faz parte do critério «documentação completa»

| Item | Tipo |
| --- | --- |
| Dictamen abogado CO | EXT |
| Piloto DIAN / Wompi KYC | EXT |
| Acta lab H1 medida | EXT |
| Figma alta fidelidad | Opcional CPO |
| Código `apps/` | CODE gate 4 |
| Tests RLS CI | CODE E0 |

## 8. Veredicto CEO

**Programa documental:** todas as fatias das secções 1–6 com plano + debate (onde aplicável) + **aprovação CEO** + spec/wireframe.

**Acta:** [acta-aprovacao-programa-documental-ceo.md](acta-aprovacao-programa-documental-ceo.md) (**G-PROGRAM-DOC**).