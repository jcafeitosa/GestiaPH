---
title: Decisões integrações — D1–D5 (encerradas pelo Judge)
status: decided
locale: pt-BR
source: docs/programa/debates/debate-integracoes.md
judgment: docs/programa/judge-avaliacao-decisoes.md
decided: 2026-12-08
---

# Integrações — decisões D1–D5

**Status:** encerradas por [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) (mandato usuário). Implementação continua **bloqueada** até gate item 4 em [ceo-orquestracao.md](ceo-orquestracao.md).

## Tabela de decisões

| # | Tema | Veredicto Judge | Owner execução |
| --- | --- | --- | --- |
| **D1** | Titular comercial Wompi | **Híbrido faseado:** NIT **copropiedad** titular em v1 prod; GestiaPH **orquestra** (hosted checkout, webhooks, ledger); **não** agregador de fundos | CFO + CTO |
| **D2** | PT DIAN #1 | **Shortlist 2 PT** CO + **SLA API ≥ 99,5 %**; RFP CFO ≤ 30d; abstração `ElectronicInvoiceProvider` | CFO |
| **D3** | WhatsApp | **Baileys** (`@whiskeysockets/baileys`); sesión por **`coproperty_id`**; worker `integrations/whatsapp/` — **CEO amend 2026-12-08** (supersede BSP Judge) · [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md) | CMO + CTO |
| **D4** | Edge acceso | **Agente edge GestiaPH** (container); instalador só implantação física | CTO + Integrações |
| **D5** | MQTT prod | **Sem anónimo + ACL** antes do **primeiro edge real** ou **piloto M12** (o que vier primeiro); staging sem anónimo desde deploy nomeado | CTO |

## Opções consideradas (histórico votação)

| # | Decisão | Opções debatidas | Escolha |
| --- | --- | --- | --- |
| 1 | Titular Wompi | GestiaPH agregador vs NIT copropiedad | **NIT copropiedad + orquestração** (rejeito agregador v1) |
| 2 | PT DIAN | Shortlist 2 + SLA vs parceiro único vs só sandbox | **Shortlist 2 + SLA** |
| 3 | WhatsApp | BSP vs Baileys vs stub | **Baileys** (CEO 2026-12-08) |
| 4 | Edge | Agente GestiaPH vs instalador partner | **Agente GestiaPH** (+ partner obra) |
| 5 | MQTT | Dia 90 vs evento vs E6 GA | **Gatilho evento** (edge ou M12) |

## Gates impactados

| Gate | Antes Judge | Após veredicto (planejamento) |
| --- | --- | --- |
| **G-PAY** | Bloqueado por D1 | **En progreso** — modelo titular definido; falta contrato/KYC piloto |
| **G-FISC** | Bloqueado por D2 | **En progreso** — RFP PT; falta shortlist assinado |
| **G-HW-OEM** | D4/D5 abertos | **En progreso** — modelo edge + data corte MQTT definidos; falta lab |
| **G-SCOPE** | Acta CEO pendente | **Cumplido (doc)** — ratificado pelo Judge |

Detalhes, rubrica e notas: [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md).

**Sessão debate humano:** [debate-integracoes.md](debates/debate-integracoes.md) § Registro de sesión.

---

---
title: Decisões integrações — D1–D5 (encerradas pelo Judge)
status: decided
locale: pt-BR
source: docs/programa/debates/debate-integracoes.md
judgment: docs/programa/judge-avaliacao-decisoes.md
decided: 2026-12-08
---

# Integrações — decisões D1–D5

**Status:** encerradas por [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) (mandato usuário). Implementação continua **bloqueada** até gate item 4 em [ceo-orquestracao.md](ceo-orquestracao.md).

## Tabela de decisões

| # | Tema | Veredicto Judge | Owner execução |
| --- | --- | --- | --- |
| **D1** | Titular comercial Wompi | **Híbrido faseado:** NIT **copropiedad** titular em v1 prod; GestiaPH **orquestra** (hosted checkout, webhooks, ledger); **não** agregador de fundos | CFO + CTO |
| **D2** | PT DIAN #1 | **Shortlist 2 PT** CO + **SLA API ≥ 99,5 %**; RFP CFO ≤ 30d; abstração `ElectronicInvoiceProvider` | CFO |
| **D3** | WhatsApp | **Stub** Capa A → **BSP local** Capa B; **WABA por copropiedad**; Cloud API Meta em roadmap 12m | CMO + CTO |
| **D4** | Edge acceso | **Agente edge GestiaPH** (container); instalador só implantação física | CTO + Integrações |
| **D5** | MQTT prod | **Sem anónimo + ACL** antes do **primeiro edge real** ou **piloto M12** (o que vier primeiro); staging sem anónimo desde deploy nomeado | CTO |

## Opções consideradas (histórico votação)

| # | Decisão | Opções debatidas | Escolha |
| --- | --- | --- | --- |
| 1 | Titular Wompi | GestiaPH agregador vs NIT copropiedad | **NIT copropiedad + orquestração** (rejeito agregador v1) |
| 2 | PT DIAN | Shortlist 2 + SLA vs parceiro único vs só sandbox | **Shortlist 2 + SLA** |
| 3 | WhatsApp | BSP local vs Cloud API vs stub | **Stub → BSP local** |
| 4 | Edge | Agente GestiaPH vs instalador partner | **Agente GestiaPH** (+ partner obra) |
| 5 | MQTT | Dia 90 vs evento vs E6 GA | **Gatilho evento** (edge ou M12) |

## Gates impactados

| Gate | Antes Judge | Após veredicto (planejamento) |
| --- | --- | --- |
| **G-PAY** | Bloqueado por D1 | **En progreso** — modelo titular definido; falta contrato/KYC piloto |
| **G-FISC** | Bloqueado por D2 | **En progreso** — RFP PT; falta shortlist assinado |
| **G-HW-OEM** | D4/D5 abertos | **En progreso** — modelo edge + data corte MQTT definidos; falta lab |
| **G-SCOPE** | Acta CEO pendente | **Cumplido (doc)** — ratificado pelo Judge |

Detalhes, rubrica e notas: [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md).

**Sessão debate humano:** [debate-integracoes.md](debates/debate-integracoes.md) § Registro de sesión.