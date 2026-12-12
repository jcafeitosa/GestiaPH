---
title: Debate SA — Arquiteto de Soluções (vistas L0–L3)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
rounds: 6
deliverable: docs/architecture/vistas-solucao-l0-l3.md
references:
  - docs/programa/modelo-clientes-dashboards-integrados.md
  - docs/product/posicionamento-soma-competidores.md
  - docs/programa/debates/debate-ccs.md
---

# Debate Arquiteto de Soluções — SA (6 rodadas)

**Papel SA:** **vista de solução** por cliente da plataforma (L0 plataforma, L1 administradora, L2 copropiedad, L3 residente/proveedor), empacotamento comercial A/B/C, integrações «como o cliente vive», e narrativa RFP/diagrama para comprador CO — complementa CTO (implementação) e CPO (jornada UX).

**Formato:** proposta SA → Crítico (3 bullets) → decisão.

---

## R1 — Quem é «cliente» em cada camada

**SA propõe:** Todos são clientes SaaS; relações comerciais encadeadas: **L0** GestiaPH opera multi-tenant; **L1** `management_company` vê portfolio DB-B; **L2** `coproperty` governa residentes DB-A; **L3** residente/portería/proveedor apps limitadas. Billing L0↔L1; cobrança cuota L2↔L3 — módulos M8/M9 não confundem os dois fluxos.

**Crítico:** (1) Condomínio autogestionado sem L1 — rota P-AUTO. (2) «Cliente» único em contrato MSA. (3) Marketplace M28 expõe L1 a L2 sem consentimento.

**Decisão:** Matriz persona já em [modelo-clientes-dashboards-integrados.md](../modelo-clientes-dashboards-integrados.md); SA documenta **pacotes solução** em [vistas-solucao-l0-l3.md](../../../../architecture/vistas-solucao-l0-l3.md) §1.

## R2 — Empacotamento Capas A / B / C

**SA propõe:** **Capa A** núcleo CO (portería, PQRS, cartera básica, comunicaciones); **B** + administração NIIF-light + hardware 1 OEM; **C** soma marketplace, ads, M37–M39, apps nativas — cada capa com diagrama C4 Container e lista integrações obrigatórias.

**Crítico:** (1) RFP pede Capa C ao preço A. (2) G-SCOPE já fechou — SA não reabre módulos. (3) DIAN só encaixa em B+ com G-FISC.

**Decisão:** Vistas por capa §2; vendas só checklist U1–U55 + acta G-SCOPE; exceções waiver CEO escrito.

## R3 — Diagrama de solução por jornada crítica

**SA propõe:** Um **solution flow** por: onboarding L1/L2 ([playbook-onboarding-cliente.md](../../../../implantacion/playbook-onboarding.md)); pago Wompi residente; traspaso M31 tripartito; asamblea M10 + firma M36; SAC M33 três níveis.

**Crítico:** (1) M31 sem cutover fiscal documentado — bloqueio CFO. (2) Firma M36 sem proveedor — fluxo quebrado no slide. (3) SAC L0 não vaza tickets entre tenants.

**Decisão:** Fluxos em vistas §3; legendas «requiere gate» onde aplicável; sem seta sólida para integração não decidida (Judge/ADR).

## R4 — Topologia de deploy ofertada

**SA propõe:** **Oferta padrão:** multi-tenant SaaS único (api + web + marketing + Postgres + Redis + MQTT shared com isolamento lógico). **Não** ofertar single-tenant dedicado em GA v1; **não** on-prem salvo waiver enterprise documentado.

**Crítico:** (1) RFP sector público pede on-prem. (2) Data residency — região única Americas. (3) Edge acceso (ADR-004) não é «deploy cliente».

**Decisão:** §4 vistas; edge é **dispositivo** no conjunto, não datacenter; resposta RFP template em GTM apêndice SA (CMO).

## R5 — Integrações como «blocos de solução»

**SA propõe:** Blocos nomeados es-CO: **Pagos Wompi**, **Facturación vía PT**, **Acceso biométrico (OEM ref.)**, **WhatsApp BSP**, **Google Workspace conjunto**, **Firma electrónica**, **Reloj asistencia** — cada bloco: pré-requisitos legais, atores, dados entrada/saída, não-objetivos v1.

**Crítico:** (1) Bloque WhatsApp ainda stub. (2) Open banking GAP-14 não é bloco v1. (3) Siigo/ERP — export apenas.

**Decisão:** Tabela blocos §5; alinhada ADR-002–007 e gates G-PAY, G-FISC, etc.

## R6 — Síntesis

| Artefacto | Gate |
| --- | --- |
| [vistas-solucao-l0-l3.md](../../../../architecture/vistas-solucao-l0-l3.md) | **G-SOLUTION-VIEWS** |
| Battlecards CMO referenciam capa + blocos | CMO |
| Crítico valida promessa vs gates | [critico-consolidado.md](../critico-consolidado.md) |

**Participação obrigatória em rodadas transversais:** R4 arquitetura (com CTO/SD), R6 faseamento, R9 riscos, R10 go-doc — SA revisa diagramas antes «soma completa».

**Status debate:** `accepted` (CEO 2026-12-08).