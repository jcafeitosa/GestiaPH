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

## Onda personas CEO 2026-12-08

| ID | Lacuna | Estado |
| --- | --- | --- |
| **GAP-P01** | DB-D fase 2 | **Cerrado doc** — P1 + wireframes DB-D |
| **GAP-P02** | Roles síndico/consejo/RF | **Cerrado doc** personas RBAC + E0 API |
| **GAP-P03** | Portal proveedor licitación | **Cerrado doc** M43 |
| **GAP-P04** | Calendario obligaciones | **Cerrado doc** M44 |
| **GAP-P05** | Comité convivencia | **Cerrado doc** ext. M25 |
