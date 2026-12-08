---
title: Análisis de lacunas — governança, compras y servicio
status: active
locale: pt-BR
last_updated: 2026-12-08
owner: CEO
---

# Gaps e áreas antes descobertas (pós M31)

Auditoria CEO após mandate **rendição / licitações / compliance / SAC 3-tier**. Estado **documental** após fechamento **M32–M34** (2026-12-08).

## Legenda

| Estado | Significado |
| --- | --- |
| **Fechado (doc)** | Spec M# ou programa aceito |
| **Parcial** | Mencionado em outro módulo; falta spec 1:1 ou wireframe |
| **Aberto** | Sem owner doc; backlog |
| **Externo** | Depende laboratório, abogado, piloto banco |

## Lacunas que motivaram M32–M34

| # | Lacuna identificada | Antes | Depois |
| --- | --- | --- | --- |
| GAP-01 | Rendición periódica con workflow consejo/asamblea, no solo PDF M13 | **Doc cerrado** M32 | **M32** |
| GAP-02 | Portal transparencia residente (gastos aprobados) + **prestación administradora → consejo** (Parte C) | **Doc cerrado** M32 | **M32** portal L3 + [matriz L2](../product/matriz-portal-transparencia-administradora-l2.md) |
| GAP-03 | Licitación/cotizaciones con matriz y sobre cerrado | **Doc cerrado** M32 + GAP-17 ext. | **M32** Parte B |
| GAP-04 | SAC plataforma → administradora (factura SaaS, incidentes) | **Doc cerrado** M33 | **M33** SAC-L0 |
| GAP-05 | SAC administradora → conjuntos (portfolio) | **Doc cerrado** M33 | **M33** SAC-L1 |
| GAP-06 | SAC conjunto → residente separado de PQRS regulatorio | **Doc cerrado** M33 + M5 | **M33** + enlace M5 |
| GAP-07 | Checklists Ley 675 / 1581 / DIAN operativos | Disperso debate-legal | **M34** |
| GAP-08 | Auditoría inmutable multi-dominio | **Doc cerrado** M34 + M37 | **M34** P3 |
| GAP-09 | Conflictos interés en compras/votos | **Doc cerrado** M34 | **M34** P2 |

## Áreas ainda abertas (backlog doc)

| ID | Área | Impacto | Prioridade | Ação CEO |
| --- | --- | --- | --- | --- |
| **GAP-10** | **Nómina / PILA liquidador** | RH P-ADM | Média | **Doc cerrado** [export novedades](../product/export-novedades-pila-nomina-colombia.md); piloto partner post gate 4 |
| **GAP-11** | **Contabilidad consolidada grupo** (holding administradoras) | L1 enterprise | Baixa | **Doc cerrado** [consolidado grupo](../product/modulo-consolidado-financiero-grupo-administradora.md); código E4+ |
| **GAP-12** | **RADIAN / recepción FE proveedor** automática | Fiscal | Média | **Doc cerrado** [dian-radian-recepcion-fe](../engineering/dian-radian-recepcion-fe.md); PT piloto |
| **GAP-13** | **Firma electrónica CO** en actas/rendición | Legal | Alta | **Doc cerrado** [firma M10/M32](../product/integracion-firma-actas-rendicion-m10-m32.md); dictamen Legal |
| **GAP-14** | **Open banking / conciliación banco** vía **MCP adapters** (top 3 CO) | **M35** | Média | **Doc cerrado** [ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md) + [bancos top3](../engineering/integracion-bancos-colombia-top3-mcp.md); piloto checklist |
| **GAP-15** | **M15–M19 specs 1:1** | Paridad | Média | **Cerrado doc** CEO 2026-12-08 |
| **GAP-16** | **Centros comerciales P-OTR** coeficientes mixtos | Nicho | Baixa | **Doc cerrado** [PH mixto P-OTR](../product/modulo-copropiedad-mixta-centro-comercial.md) |
| **GAP-17** | **Subasta inversa / e-procurement público** | Licitación avanzada | Baixa | **Doc cerrado** [licitación avanzada](../product/modulo-licitacion-avanzada-e-procurement.md) |
| **GAP-18** | **Status page pública** + incident comms L0 | SAC-L0 | Média | **Doc cerrado** [status-page](../ops/status-page-publica-gestiaph.md); falta dominio + drill |
| **GAP-19** | **Capacitación/certificación consejeros** (microlearning) | Gobernanza | Baixa | **Doc cerrado** [microlearning](../product/modulo-capacitacion-consejeros-microlearning.md) |
| **GAP-20** | **Gestión energía / utilities conjunto** | ESG | Baixa | **Doc cerrado** [energía/utilities](../product/modulo-gestion-energia-utilities.md) |
| **GAP-21** | **Comité SST formal** actas y planes | SST | Média | [wireframes SST-W1](wireframes-texto-sst-w1-comite.md) + M34 **SST-REF** — dictamen SST externo pendiente |
| **GAP-22** | **Fondo empleados / caja menor** con arqueos | Tesorería | Média | **Doc cerrado** [caja menor](../product/modulo-tesoreria-caja-menor-fondos.md) |
| **GAP-23** | **Comunicación crisis** (incendio, amenaza) multicanal | M21/M6 | Média | **Doc cerrado** [playbook crisis](../ops/playbook-comunicacion-crisis-ph.md) |
| **GAP-24** | **Benchmarking anónimo** entre conjuntos (opt-in) | Analytics | Baixa | **Doc cerrado** [benchmarking](../product/modulo-benchmarking-anonimo-portfolio.md) |

## Cobertura competidor (lacunas vs mercado)

**Re-auditoría 2026-12-08:** [auditoria-recompetencia-2026-12-08.md](../product/auditoria-recompetencia-2026-12-08.md) — **GAP-C01–C12** (profundidade demo); spec **C-001–C091** mantém 100 % doc.

| Prática mercado | GestiaPH |
| --- | --- |
| Transparencia egresos (Edifito, Properix, **Propi**) | M32 portal + rendición; **C-092** prestación admin → consejo |
| Reportes financieros (SIPHO, Helisa) | M13 + paquete M32 |
| PQRS residente (todos) | M5 + SAC M33 |
| Soporte WhatsApp | M6/M33 canales |
| Licitación en **copy** (Portea, Propi, Vecindapp, Kipo) | **M32** — validar PROF en demo |
| Marketplace/reloj **copy** Portea | M27–M30, M39 |
| Compliance Ley 675 copy (Mi Conjunto) | M34 checklists (sin sobrepromesa) |

## Gates novos

| Gate | Módulo |
| --- | --- |
| G-ACCOUNTABILITY | M32 |
| G-SAC-TIER | M33 |
| G-COMPLIANCE-AUDIT | M34 |

Ver [critico-consolidado.md](critico-consolidado.md).

## Onda personas CEO 2026-12-08

| ID | Lacuna | Estado |
| --- | --- | --- |
| **GAP-P01** | DB-D fase 2 | **Cerrado doc** — P1 + wireframes DB-D |
| **GAP-P02** | Roles síndico/consejo/RF | **Cerrado doc** personas RBAC + E0 API |
| **GAP-P03** | Portal proveedor licitación | **Cerrado doc** M43 |
| **GAP-P04** | Calendario obligaciones | **Cerrado doc** M44 |
| **GAP-P05** | Comité convivencia | **Cerrado doc** ext. M25 |

## Próximo backlog (sem código)

1. ~~Wireframes M32–M34~~ ✅.
2. ~~C-077–C-082~~ ✅ em [cobertura-100-concorrentes.md](../product/cobertura-100-concorrentes.md).
3. ~~GAP-18/22/23 specs Ops/tesorería~~ ✅ CEO 2026-12-08.
4. ~~GAP-10/12/13~~ ✅ CEO 2026-12-08.
5. ~~GAP-11/16 + J17–J18 wireframes~~ ✅ CEO 2026-12-08.
6. ~~GAP-14,17,19,20,24 + M10 spec~~ ✅ CEO 2026-12-08.
7. ~~Acta doc E0 + gate 4~~ ✅ — [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md), [acta-gate-4-e0-codigo.md](acta-gate-4-e0-codigo.md); código E0.1–E0.2 em `apps/api`.
8. **Pilares externos (CEO 2026-12-08):** [acta-resolucion-pilares-externos-ceo.md](acta-resolucion-pilares-externos-ceo.md) — legal engagement, DIAN piloto doc, lab H1 plan, Ops runbooks + drill 2026-02-15. Pendente humano: dictamen CO, RFP PT, sesión lab física, roster SAC nombres.

## Crítico (rodada gaps)

- **Riscos:** lista GAP-10–24 vira escopo infinito — priorizar por gate comercial.
- **Evidencia faltante:** pesquisa preço concorrente transparencia (já em cobertura vendors).
- **Decisión:** M35+ só após Gate 4 code ou pedido owner explícito; GAP-20/24 ficam candidatos.

---

---
title: Análisis de lacunas — governança, compras y servicio
status: active
locale: pt-BR
last_updated: 2026-12-08
owner: CEO
---

# Gaps e áreas antes descobertas (pós M31)

Auditoria CEO após mandate **rendição / licitações / compliance / SAC 3-tier**. Estado **documental** após fechamento **M32–M34** (2026-12-08).

## Legenda

| Estado | Significado |
| --- | --- |
| **Fechado (doc)** | Spec M# ou programa aceito |
| **Parcial** | Mencionado em outro módulo; falta spec 1:1 ou wireframe |
| **Aberto** | Sem owner doc; backlog |
| **Externo** | Depende laboratório, abogado, piloto banco |

## Lacunas que motivaram M32–M34

| # | Lacuna identificada | Antes | Depois |
| --- | --- | --- | --- |
| GAP-01 | Rendición periódica con workflow consejo/asamblea, no solo PDF M13 | Parcial M13/M10 | **M32** |
| GAP-02 | Portal transparencia residente (gastos aprobados) | Ausente | **M32** portal |
| GAP-03 | Licitación/cotizaciones con matriz y sobre cerrado | Parcial M24 órdenes | **M32** Parte B |
| GAP-04 | SAC plataforma → administradora (factura SaaS, incidentes) | Ausente | **M33** SAC-L0 |
| GAP-05 | SAC administradora → conjuntos (portfolio) | Ausente | **M33** SAC-L1 |
| GAP-06 | SAC conjunto → residente separado de PQRS regulatorio | Confundido com M5 | **M33** + enlace M5 |
| GAP-07 | Checklists Ley 675 / 1581 / DIAN operativos | Disperso debate-legal | **M34** |
| GAP-08 | Auditoría inmutable multi-dominio | ADR-001 parcial | **M34** P3 |
| GAP-09 | Conflictos interés en compras/votos | Ausente | **M34** P2 |

## Áreas ainda abertas (backlog doc)

| ID | Área | Impacto | Prioridade | Ação CEO |
| --- | --- | --- | --- | --- |
| **GAP-10** | **Nómina / PILA liquidador** | RH P-ADM | Média | Manter export DPT-05; spec integración piloto se gate |
| **GAP-11** | **Contabilidad consolidada grupo** (holding administradoras) | L1 enterprise | Baixa | Epic pós-M13; nota en M14 DB-A |
| **GAP-12** | **RADIAN / recepción FE proveedor** automática | Fiscal | Média | Roadmap M13 § eventos; gate G-FISC |
| **GAP-13** | **Firma electrónica CO** en actas/rendición | Legal | Alta | M32/M10 integración proveedor; gate G-LEGAL-ASM |
| **GAP-14** | **Open banking / conciliación banco** real-time | M32 conciliación | Média | Piloto banco CO; parcial CSV primeiro |
| **GAP-15** | **M15–M17 specs 1:1** (citofonía, documentos, encuestas) | Paridad | Média | Ola 4 catálogo |
| **GAP-16** | **Centros comerciales P-OTR** coeficientes mixtos | Nicho | Baixa | Extensão M1 onboarding |
| **GAP-17** | **Subasta inversa / e-procurement público** | Licitación avanzada | Baixa | Roadmap M32 |
| **GAP-18** | **Status page pública** + incident comms L0 | SAC-L0 | Média | DB-0 widget; runbook G-OPS |
| **GAP-19** | **Capacitación/certificación consejeros** (microlearning) | Gobernanza | Baixa | Extensão M11 U42 |
| **GAP-20** | **Gestión energía / utilities conjunto** | ESG | Baixa | Futuro M23 ext. o módulo M35 candidato |
| **GAP-21** | **Comité SST formal** actas y planes | SST | Média | Ítems M34 checklist; wire SST-W1 pendente |
| **GAP-22** | **Fondo empleados / caja menor** con arqueos | Tesorería | Média | Extender M13 tesorería + M32 rendición |
| **GAP-23** | **Comunicación crisis** (incendio, amenaza) multicanal | M21/M6 | Média | Playbook COO + plantilla M6 |
| **GAP-24** | **Benchmarking anónimo** entre conjuntos (opt-in) | Analytics | Baixa | DB-A analytics fase 3 |

## Cobertura competidor (lacunas vs mercado)

| Prática mercado | GestiaPH |
| --- | --- |
| Transparencia egresos (Edifito, Properix) | M32 portal + rendición |
| Reportes financieros (SIPHO, Helisa) | M13 + paquete M32 |
| PQRS residente (todos) | M5 + SAC M33 |
| Soporte WhatsApp | M6/M33 canales |
| Licitación formal PH grande | **M32** moat vs mayoría SaaS residencial |
| Compliance Ley 675 copy (Mi Conjunto) | M34 checklists (sin sobrepromesa) |

## Gates novos

| Gate | Módulo |
| --- | --- |
| G-ACCOUNTABILITY | M32 |
| G-SAC-TIER | M33 |
| G-COMPLIANCE-AUDIT | M34 |

Ver [critico-consolidado.md](critico-consolidado.md).

## Próximo backlog (sem código)

1. Wireframes texto [wireframes-texto-m32-m34-governanca.md](wireframes-texto-m32-m34-governanca.md).
2. Atualizar [cobertura-100-concorrentes.md](../product/cobertura-100-concorrentes.md) C-077–C-082, U63–U68.
3. Merge debates wave C workers (COO/CSO/CCO) sem colidir M# canônico.

## Crítico (rodada gaps)

- **Riscos:** lista GAP-10–24 vira escopo infinito — priorizar por gate comercial.
- **Evidencia faltante:** pesquisa preço concorrente transparencia (já em cobertura vendors).
- **Decisión:** M35+ só após Gate 4 code ou pedido owner explícito; GAP-20/24 ficam candidatos.