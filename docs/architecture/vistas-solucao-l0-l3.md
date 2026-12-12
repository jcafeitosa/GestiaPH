---
title: Vistas de solução L0–L3 e capas comerciais
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
owner_roles: [sa, cpo]
debate: docs/programa/debates/debate-sa.md
---

# Arquitetura de solução (visão cliente)

Complementa [modelo-clientes-dashboards-integrados.md](../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md) e [posicionamento-soma-competidores.md](../product/posicionamento-soma-competidores.md#41-capas-comerciales-a--b--c).

## 1. Camadas de cliente

| Nível | Actor | Dashboard | Dados principais |
| --- | --- | --- | --- |
| **L0** | Operador GestiaPH | DB-0 `/platform` | Tenants, billing SaaS, SAC L0 |
| **L1** | Administradora | DB-B portfolio | N copropiedades, KPIs agregados |
| **L2** | Conjunto / consejo | DB-A operación | Residentes, cartera, portería |
| **L3** | Residente / proveedor | App / portal limitado | Pagos, reservas, PQRS |

**Fluxo comercial:** L0 contrata com L1 (o P-AUTO L2 direto); L2 governa L3; marketplace M27–M30 **nunca** expõe PII L3 a L1 sem base legal + config tenant.

## 2. Pacotes Capa A / B / C

| Capa | Incluye (solution) | Integrações mínimas | Gates |
| --- | --- | --- | --- |
| **A** | Portería, PQRS, comunicaciones, cartera básica, reservas | Email; pagos piloto Wompi | G-PAY piloto |
| **B** | A + contabilidad export, 1 OEM acceso ref., asambleas light | PT DIAN path; hardware lab | G-FISC, G-HW-OEM |
| **C** | B + marketplace, ads, M37–M39, apps nativas | BSP, reloj, Google, firma | G-* módulo |

Venta **Capa C** exige checklist U1–U55 + acta [G-SCOPE](../archive/2026-12/programa/acta-g-scope-ceo.md).

## 3. Fluxos solução (índice)

| Fluxo | Documentación |
| --- | --- |
| Onboarding L1/L2 | [playbook-onboarding-cliente.md](../implantacion/playbook-onboarding.md) |
| Pago residente Wompi | [integracion-wompi.md](../engineering/integracion-wompi.md) + ADR-002 |
| Traspaso administradora | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) |
| Asamblea + firma | M10 + M36 + ADR-005 |
| SAC multinivel | M33 + [debate-cpo-m32-m34](../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md) |

## 4. Deploy ofertado

- **Padrão:** SaaS multi-tenant (api, web, marketing, Postgres, Redis, MQTT lógico compartilhado).
- **Edge:** dispositivos acceso/reloj no conjunto — **não** equivale a on-prem do core.
- **On-prem / single-tenant:** fora GA v1; só waiver CEO + Legal.

Região: Americas única v1 (detalhe infra CTO).

## 5. Blocos de integração (RFP)

| Bloque es-CO | ADR / doc | Gate |
| --- | --- | --- |
| Pagos Wompi | ADR-002 | G-PAY |
| Facturación electrónica (PT) | ADR-003 | G-FISC |
| Acceso biométrico OEM | ADR-004 | G-HW-OEM |
| WhatsApp | integracion-comunicaciones-whatsapp | Baileys (ADR-010) |
| Google Workspace | ADR-006 | G-GOOGLE-WORKSPACE |
| Firma electrónica | ADR-005 | G-LEGAL-ESIGN |
| Control de asistencia | ADR-007 | G-RH-TIME-ENGINE |

**Não bloco v1:** open banking nativo, nómina/PILA substitute, SIEM enterprise.