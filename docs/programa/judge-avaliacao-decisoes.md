---
title: Judge — avaliação objetiva de decisões (D1–D5 + G-SCOPE)
status: accepted
locale: pt-BR
session_date: 2026-12-08
mandate: usuário — «vamos usar o judge para avaliar as decisoes»
authority: programa CEO (recomendação vinculante doc; implementação continua bloqueada até gate item 4)
---

# Judge GestiaPH — sessão de julgamento

## Papel e mandato

O **Judge** é um papel **imparcial** (distinto do CEO, do Crítico e dos owners funcionais). Não redige arquitetura nova: **pondera opções já debatidas**, aplica uma rubrica única e emite **veredicto + condições** registráveis.

### Execução do modelo (owner 2026-12-08)

Sessões Judge e reconvocações usam **OMP** com **JEV 1.4** (`typesafe/jev-router` / OpenRouter). Fallback **free** via **OpenCode Go**: agente Orca `opencode`, não catálogo OMP — ver [omp-modelos-jev.md](omp-modelos-jev.md).

| Princípio | Regra |
| --- | --- |
| Fonte de verdade | [debate-integracoes.md](debates/debate-integracoes.md) R1–R7, ADR-002–004, [debate-cfo.md](debates/debate-cfo.md), [critico-consolidado.md](critico-consolidado.md) |
| Linguagem | Este documento: **pt-BR**; copy de produto referenciada: **es-CO** |
| Código | **Proibido** nesta sessão ([ceo-orquestracao.md](ceo-orquestracao.md) gate item 4 permanece ⬜) |
| Conflito Crítico × Judge | Gates de segurança/legal **não** são “waived”; veredicto só **destrava documentação e próximos passos comerciais/técnicos planejados** |
| Revisão | Judge pode ser reconvocado se fatos externos mudarem (contrato Wompi, lista PT DIAN, política Meta) |

## Rubrica (0–5 por critério → nota ponderada)

Peso total = 100 %.

| Critério | Peso | O que mede |
| --- | ---: | --- |
| **Risco legal/regulatório (CO)** | 25 % | Ley 675/1581, DIAN, PCI-ish, responsabilidade fiscal |
| **Risco operacional / reputação** | 20 % | Chargebacks, soporte portería, incidentes MQTT |
| **Time-to-market (Capa B)** | 15 % | Piloto administradora sem bloquear demo Capa A |
| **Custo total 12m** | 10 % | Fees BSP/PT/Wompi, ops edge, pessoal |
| **Escalabilidade multi-tenant** | 15 % | N administradoras × M copropiedades |
| **Reversibilidade / opção B** | 15 % | Interfaces `PaymentProvider`, `ElectronicInvoiceProvider`, segundo BSP |

**Escala por opção:** 0 = descartar; 3 = aceitável com ressalvas fortes; 5 = alinhado ao moat e aos gates.

**Limiar de adoção:** opção vencedora deve ter **média ≥ 3,8** e **não** pontuar 0 em risco legal.

---

## D1 — Titular comercial Wompi

**Pergunta:** GestiaPH agregador vs NIT copropiedad directo (e variantes).

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — GestiaPH merchant of record (agregador)** | 2.0 | 2.5 | 4.0 | 3.0 | 4.5 | 2.5 | **3.0** |
| **B — NIT copropiedad titular Wompi** | 4.5 | 4.0 | 3.5 | 4.0 | 4.0 | 4.5 | **4.1** |
| **C — Híbrido faseado (veredicto)** | 4.5 | 4.0 | 4.0 | 3.5 | 4.5 | 5.0 | **4.3** |

### Veredicto D1 — **APROVADO: modelo C (híbrido faseado)**

| Fase | Titular Wompi | Papel GestiaPH |
| --- | --- | --- |
| **Sandbox + Capa B piloto** | **NIT da copropiedad** (emissor/fechamento fiscal já é o conjunto — [debate-cfo](debates/debate-cfo.md) R2) | Orquestração: `PaymentIntent`, hosted checkout, webhooks, ledger; credenciais **por `coproperty_id`** em secret store |
| **Escala administradora** | NIT copropiedad **ou** NIT administradora quando MSA + contador definirem fluxo de recaudo | Mesma orquestração; **sem** reter fundos na conta GestiaPH |
| **v1 produção** | **Proibido** GestiaPH como único titular agregador de cuotas | Reavaliar “marketplace” só após parecer legal + G-PAY cumprido |

**Condições (obrigatórias antes piloto real):**

1. Checklist onboarding Wompi/KYC **por copropiedad** versionado (CFO).
2. UI/PDF **es-CO:** recibo Wompi ≠ factura electrónica ([ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md)).
3. `PaymentProvider` interno documentado; segundo PSP no roadmap 12m (debate R1 escéptico).

**Gate:** libera **planejamento** G-PAY; GO produção pagos exige contrato Wompi assinado pelo titular correto.

---

## D2 — PT DIAN #1

**Pergunta:** Shortlist 2 PTs + SLA vs parceiro único nomeado vs adiar só sandbox.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Shortlist 2 PT CO + SLA ≥99,5 %** | 4.5 | 4.0 | 3.5 | 3.5 | 4.5 | 5.0 | **4.2** |
| **B — Nomear 1 PT agora sem RFP** | 3.0 | 3.5 | 4.5 | 3.0 | 3.0 | 2.0 | **3.2** |
| **C — Só sandbox; sem shortlist** | 3.5 | 3.0 | 4.0 | 4.0 | 2.5 | 3.0 | **3.3** |

### Veredicto D2 — **APROVADO: opção A**

1. **RFP CFO:** shortlist **máx. 2** PT certificados DIAN (Colombia), matriz ponderada (uptime API, costo/FE, REST, habilitación multi-NIT, contingencia).
2. **SLA mínimo contratual:** disponibilidade API **≥ 99,5 %** mês; tempo resposta suporte crítico **≤ 4h** úteis; cláusula contingencia DIAN.
3. GestiaPH implementa **`ElectronicInvoiceProvider`**; vencedor RFP vira implementação `pt_primary`; segundo shortlist fica `pt_secondary` stub.
4. **Produção FE:** no-go até habilitación por NIT ([ADR-003](../architecture/adr/ADR-003-dian-strategy.md)); marketing sem “somos PT”.

**Prazo doc:** matriz scoring **assinada CFO + CEO** em ≤ 30 dias calendário (sem código).

**Gate:** destrava planejamento G-FISC; GO GA E4 exige PT contratado + sandbox por copropiedad piloto.

---

## D3 — WhatsApp

> **CEO amend 2026-12-08 (vigente):** **Baileys** (`@whiskeysockets/baileys`), sesión por `copropiedad` — [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md). El texto BSP abajo es histórico Judge; no implementar BSP como canal primario.

**Pergunta:** BSP local vs Cloud API Meta vs stub (Capa A).

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — BSP local certificado (CO/LATAM)** | 4.5 | 4.0 | 4.0 | 3.0 | 4.0 | 4.0 | **4.0** |
| **B — Cloud API Meta direta** | 4.0 | 2.5 | 3.0 | 4.5 | 4.5 | 4.5 | **3.8** |
| **C — Stub / email+push só** | 4.5 | 4.5 | 5.0 | 5.0 | 3.0 | 5.0 | **4.5** (só Capa A) |

### Veredicto D3 — **APROVADO: faseado A→A_produção**

| Capa | Canal WhatsApp |
| --- | --- |
| **Capa A (demo)** | **Stub** + email/push/in-app ([integracion-comunicaciones-whatsapp.md](../engineering/integracion-comunicaciones-whatsapp.md)); sem número prod |
| **Capa B (operación)** | **BSP local certificado**; fila assíncrona; opt-in **es-CO** auditável |
| **WABA** | **Um número por copropiedad** em v1 (evita pool multi-tenant em uma WABA) |
| **Roadmap 12m** | Cloud API direta se FTE ops + compliance Meta interno |

**Condições:** só mensagens **transaccionales** (visita, paquete, PQRS status); quality rating Meta monitorado; custo/mensagem no modelo pricing CMO.

**Gate:** não bloqueia E1; bloqueia promessa comercial “WhatsApp incluido” em MSA até BSP contratado.

---

## D4 — Edge acceso

**Pergunta:** Agente GestiaPH vs instalador partner vs cloud-only.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Agente edge GestiaPH (container)** | 4.0 | 4.0 | 3.5 | 3.5 | 4.5 | 4.5 | **4.0** |
| **B — Bridge exclusivo do instalador** | 3.0 | 2.5 | 3.0 | 2.5 | 2.0 | 2.0 | **2.5** |
| **C — Cloud-only (sem edge)** | 4.5 | 2.0 | 4.5 | 4.5 | 2.0 | 3.0 | **3.3** |

### Veredicto D4 — **APROVADO: opção A com parceiro só campo**

- **Software padrão:** imagem **Linux/container GestiaPH** (edge agent), updates e credenciais MQTT provisionadas pela plataforma ([ADR-004](../architecture/adr/ADR-004-access-oem-adapters.md)).
- **Parceiro instalador:** apenas **implantação física**, cableado, VLAN; **proibido** fork proprietário de protocolo como condição comercial.
- **H1 lab:** ZKTeco + Hikvision; Dahua/HID/Suprema permanecem backlog público interno até certificação.
- Modo degradado se internet cai (portería manual + sync posterior) — runbook G-OPS.

**Gate:** G-HW-OEM continua aberto até acta lab; D4 só fixa **modelo de entrega**.

---

## D5 — MQTT produção (sem anónimo + ACL)

**Pergunta:** corte dia 90 vs primeiro pagador M12 vs início E2.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Dia 90 calendário fixo** | 4.0 | 3.0 | 3.0 | 3.5 | 4.0 | 3.5 | **3.5** |
| **B — Primeiro edge real ou piloto M12 (o que vier primeiro)** | 4.5 | 4.5 | 4.0 | 4.0 | 4.5 | 4.0 | **4.3** |
| **C — Só no GA E6** | 3.0 | 2.0 | 4.5 | 4.0 | 3.0 | 3.0 | **3.3** |

### Veredicto D5 — **APROVADO: opção B (gatilho de evento)**

| Ambiente | Regra |
| --- | --- |
| **Dev local** | Broker isolado; nunca credenciais de prod |
| **Staging** | TLS; **sem** listener anónimo desde o primeiro deploy nomeado (G-STAGING) |
| **Produção** | **Sem MQTT anónimo** + **ACL deny-by-default** antes de: (1) **qualquer edge agent real** em conjunto, ou (2) **primeiro tenant piloto M12**, **o que ocorrer primeiro** |
| **Tópicos** | `gestiaph/{coproperty_id}/#`; teste CI/isolamento tenant A≠B |

**Condições:** plantilla ACL versionada; mTLS ou cert por edge agent (debate R6); pentest interno registrado.

**Gate:** G-HW-OEM / G-TENANT MQTT fecham com evidência de teste de fuga, não só data calendário.

---

## G-SCOPE — Capas comerciais A / B / C

**Pergunta:** ratificar congelamento em [posicionamento §4.1](../product/posicionamento-soma-competidores.md#41-capas-comerciais-a--b--c).

### Veredicto G-SCOPE — **RATIFICADO**

| Capa | Julgamento |
| --- | --- |
| **A — Demo 15–20 min** | **Válida** para vendas e demo; exclusões listadas (FE viva, wallets prod, biometria on, asamblea legal plena) são **vinculantes** |
| **B — Operación PH** | **Válida** para primeiro MSA padrão após G-LEGAL-MSA + piloto G-PAY |
| **C — Moat enterprise** | **Válida** só como anexo enterprise com G-FISC, G-PAY, G-HW-OEM, G-LEGAL-ASM |

**Ressalva Judge:** checklist U1–U32 **não** é promessa única em contrato; só Capa C após gates.

**Acta:** CEO R9 (2026-12-08) + esta sessão Judge substituem “acta CEO opcional” pendente em [critico-consolidado](critico-consolidado.md).

---

## Síntese executiva (uma página)

| ID | Decisão | Veredicto |
| --- | --- | --- |
| **D1** | Wompi titular | **Híbrido:** NIT copropiedad (v1 prod); GestiaPH orquestra; não agregador de fundos |
| **D2** | PT DIAN | **Shortlist 2 PT + SLA ≥99,5 %**; RFP CFO 30d |
| **D3** | WhatsApp | **Baileys** (CEO amend) — ver ADR-010; stub Capa A demo até QR |
| **D4** | Edge | **Agente GestiaPH**; instalador só obra |
| **D5** | MQTT prod | **Sem anónimo** antes de edge real ou piloto M12 (o que vier primeiro) |
| **G-SCOPE** | Capas A/B/C | **Ratificado** com exclusões obrigatórias |

```mermaid
flowchart LR
  D1[D1 Wompi NIT cp] --> G_PAY[G-PAY planejamento]
  D2[D2 Shortlist PT] --> G_FISC[G-FISC planejamento]
  D4[D4 Edge agent] --> D5[D5 MQTT ACL]
  D5 --> G_HW[G-HW-OEM evidência lab]
  G_SCOPE[G-SCOPE ratificado] --> MSA[MSA Capa B/C]
```

---

## Próximos passos (documentação only)

1. CFO: iniciar RFP PT (matriz template em spec cartera).
2. CTO/CFO: checklist onboarding Wompi por copropiedad.
3. CMO: ajustar [gtm-es-co.md](gtm-es-co.md) — WhatsApp via Baileys (CEO 2026-12-08); sem promessa comercial de WhatsApp em MSA até G-LEGAL-WHATSAPP (ToS Meta, opt-in) fechar.
4. Crítico: atualizar estados de gate em [critico-consolidado.md](critico-consolidado.md).
5. **Usuário:** gate item 4 (autorizar E0 código) permanece decisão separada.

---

## Crítico (sessão Judge)

**Riscos residuais:** contrato Wompi por conjunto pode atrasar piloto; RFP PT pode ultrapassar 30d; BSP Meta quality rating; edge em VLAN mal configurada.

**Evidência ainda faltante:** nome dos 2 PTs; BSP escolhido; acta lab H1 medida; contratos assinados.

**Decisão pendente pós-Judge:** apenas **gate item 4** (código) e sign-offs legais externos (G-LEGAL-*).

---

*Assinatura programa:* Judge (sessão documental) · CEO merge `main` · Crítico concordância de registro 2026-12-08.

---

---
title: Judge — avaliação objetiva de decisões (D1–D5 + G-SCOPE)
status: accepted
locale: pt-BR
session_date: 2026-12-08
mandate: usuário — «vamos usar o judge para avaliar as decisoes»
authority: programa CEO (recomendação vinculante doc; implementação continua bloqueada até gate item 4)
---

# Judge GestiaPH — sessão de julgamento

## Papel e mandato

O **Judge** é um papel **imparcial** (distinto do CEO, do Crítico e dos owners funcionais). Não redige arquitetura nova: **pondera opções já debatidas**, aplica uma rubrica única e emite **veredicto + condições** registráveis.

### Execução do modelo (owner 2026-12-08)

Sessões Judge e reconvocações usam **OMP** com **JEV 1.4** (`typesafe/jev-router` / OpenRouter). Fallback **free** via **OpenCode Go**: agente Orca `opencode`, não catálogo OMP — ver [omp-modelos-jev.md](omp-modelos-jev.md).

| Princípio | Regra |
| --- | --- |
| Fonte de verdade | [debate-integracoes.md](debates/debate-integracoes.md) R1–R7, ADR-002–004, [debate-cfo.md](debates/debate-cfo.md), [critico-consolidado.md](critico-consolidado.md) |
| Linguagem | Este documento: **pt-BR**; copy de produto referenciada: **es-CO** |
| Código | **Proibido** nesta sessão ([ceo-orquestracao.md](ceo-orquestracao.md) gate item 4 permanece ⬜) |
| Conflito Crítico × Judge | Gates de segurança/legal **não** são “waived”; veredicto só **destrava documentação e próximos passos comerciais/técnicos planejados** |
| Revisão | Judge pode ser reconvocado se fatos externos mudarem (contrato Wompi, lista PT DIAN, política Meta) |

## Rubrica (0–5 por critério → nota ponderada)

Peso total = 100 %.

| Critério | Peso | O que mede |
| --- | ---: | --- |
| **Risco legal/regulatório (CO)** | 25 % | Ley 675/1581, DIAN, PCI-ish, responsabilidade fiscal |
| **Risco operacional / reputação** | 20 % | Chargebacks, soporte portería, incidentes MQTT |
| **Time-to-market (Capa B)** | 15 % | Piloto administradora sem bloquear demo Capa A |
| **Custo total 12m** | 10 % | Fees BSP/PT/Wompi, ops edge, pessoal |
| **Escalabilidade multi-tenant** | 15 % | N administradoras × M copropiedades |
| **Reversibilidade / opção B** | 15 % | Interfaces `PaymentProvider`, `ElectronicInvoiceProvider`, segundo BSP |

**Escala por opção:** 0 = descartar; 3 = aceitável com ressalvas fortes; 5 = alinhado ao moat e aos gates.

**Limiar de adoção:** opção vencedora deve ter **média ≥ 3,8** e **não** pontuar 0 em risco legal.

---

## D1 — Titular comercial Wompi

**Pergunta:** GestiaPH agregador vs NIT copropiedad directo (e variantes).

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — GestiaPH merchant of record (agregador)** | 2.0 | 2.5 | 4.0 | 3.0 | 4.5 | 2.5 | **3.0** |
| **B — NIT copropiedad titular Wompi** | 4.5 | 4.0 | 3.5 | 4.0 | 4.0 | 4.5 | **4.1** |
| **C — Híbrido faseado (veredicto)** | 4.5 | 4.0 | 4.0 | 3.5 | 4.5 | 5.0 | **4.3** |

### Veredicto D1 — **APROVADO: modelo C (híbrido faseado)**

| Fase | Titular Wompi | Papel GestiaPH |
| --- | --- | --- |
| **Sandbox + Capa B piloto** | **NIT da copropiedad** (emissor/fechamento fiscal já é o conjunto — [debate-cfo](debates/debate-cfo.md) R2) | Orquestração: `PaymentIntent`, hosted checkout, webhooks, ledger; credenciais **por `coproperty_id`** em secret store |
| **Escala administradora** | NIT copropiedad **ou** NIT administradora quando MSA + contador definirem fluxo de recaudo | Mesma orquestração; **sem** reter fundos na conta GestiaPH |
| **v1 produção** | **Proibido** GestiaPH como único titular agregador de cuotas | Reavaliar “marketplace” só após parecer legal + G-PAY cumprido |

**Condições (obrigatórias antes piloto real):**

1. Checklist onboarding Wompi/KYC **por copropiedad** versionado (CFO).
2. UI/PDF **es-CO:** recibo Wompi ≠ factura electrónica ([ADR-002](../architecture/adr/ADR-002-wompi-payment-flow.md)).
3. `PaymentProvider` interno documentado; segundo PSP no roadmap 12m (debate R1 escéptico).

**Gate:** libera **planejamento** G-PAY; GO produção pagos exige contrato Wompi assinado pelo titular correto.

---

## D2 — PT DIAN #1

**Pergunta:** Shortlist 2 PTs + SLA vs parceiro único nomeado vs adiar só sandbox.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Shortlist 2 PT CO + SLA ≥99,5 %** | 4.5 | 4.0 | 3.5 | 3.5 | 4.5 | 5.0 | **4.2** |
| **B — Nomear 1 PT agora sem RFP** | 3.0 | 3.5 | 4.5 | 3.0 | 3.0 | 2.0 | **3.2** |
| **C — Só sandbox; sem shortlist** | 3.5 | 3.0 | 4.0 | 4.0 | 2.5 | 3.0 | **3.3** |

### Veredicto D2 — **APROVADO: opção A**

1. **RFP CFO:** shortlist **máx. 2** PT certificados DIAN (Colombia), matriz ponderada (uptime API, costo/FE, REST, habilitación multi-NIT, contingencia).
2. **SLA mínimo contratual:** disponibilidade API **≥ 99,5 %** mês; tempo resposta suporte crítico **≤ 4h** úteis; cláusula contingencia DIAN.
3. GestiaPH implementa **`ElectronicInvoiceProvider`**; vencedor RFP vira implementação `pt_primary`; segundo shortlist fica `pt_secondary` stub.
4. **Produção FE:** no-go até habilitación por NIT ([ADR-003](../architecture/adr/ADR-003-dian-strategy.md)); marketing sem “somos PT”.

**Prazo doc:** matriz scoring **assinada CFO + CEO** em ≤ 30 dias calendário (sem código).

**Gate:** destrava planejamento G-FISC; GO GA E4 exige PT contratado + sandbox por copropiedad piloto.

---

## D3 — WhatsApp

**Pergunta:** BSP local vs Cloud API Meta vs stub (Capa A).

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — BSP local certificado (CO/LATAM)** | 4.5 | 4.0 | 4.0 | 3.0 | 4.0 | 4.0 | **4.0** |
| **B — Cloud API Meta direta** | 4.0 | 2.5 | 3.0 | 4.5 | 4.5 | 4.5 | **3.8** |
| **C — Stub / email+push só** | 4.5 | 4.5 | 5.0 | 5.0 | 3.0 | 5.0 | **4.5** (só Capa A) |

### Veredicto D3 — **APROVADO: faseado A→A_produção**

| Capa | Canal WhatsApp |
| --- | --- |
| **Capa A (demo)** | **Stub** + email/push/in-app ([integracion-comunicaciones-whatsapp.md](../engineering/integracion-comunicaciones-whatsapp.md)); sem número prod |
| **Capa B (operación)** | **BSP local certificado**; fila assíncrona; opt-in **es-CO** auditável |
| **WABA** | **Um número por copropiedad** em v1 (evita pool multi-tenant em uma WABA) |
| **Roadmap 12m** | Cloud API direta se FTE ops + compliance Meta interno |

**Condições:** só mensagens **transaccionales** (visita, paquete, PQRS status); quality rating Meta monitorado; custo/mensagem no modelo pricing CMO.

**Gate:** não bloqueia E1; bloqueia promessa comercial “WhatsApp incluido” em MSA até BSP contratado.

---

## D4 — Edge acceso

**Pergunta:** Agente GestiaPH vs instalador partner vs cloud-only.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Agente edge GestiaPH (container)** | 4.0 | 4.0 | 3.5 | 3.5 | 4.5 | 4.5 | **4.0** |
| **B — Bridge exclusivo do instalador** | 3.0 | 2.5 | 3.0 | 2.5 | 2.0 | 2.0 | **2.5** |
| **C — Cloud-only (sem edge)** | 4.5 | 2.0 | 4.5 | 4.5 | 2.0 | 3.0 | **3.3** |

### Veredicto D4 — **APROVADO: opção A com parceiro só campo**

- **Software padrão:** imagem **Linux/container GestiaPH** (edge agent), updates e credenciais MQTT provisionadas pela plataforma ([ADR-004](../architecture/adr/ADR-004-access-oem-adapters.md)).
- **Parceiro instalador:** apenas **implantação física**, cableado, VLAN; **proibido** fork proprietário de protocolo como condição comercial.
- **H1 lab:** ZKTeco + Hikvision; Dahua/HID/Suprema permanecem backlog público interno até certificação.
- Modo degradado se internet cai (portería manual + sync posterior) — runbook G-OPS.

**Gate:** G-HW-OEM continua aberto até acta lab; D4 só fixa **modelo de entrega**.

---

## D5 — MQTT produção (sem anónimo + ACL)

**Pergunta:** corte dia 90 vs primeiro pagador M12 vs início E2.

| Opção | Legal | Ops | TTM | Custo | Escala | Reversível | **Média** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A — Dia 90 calendário fixo** | 4.0 | 3.0 | 3.0 | 3.5 | 4.0 | 3.5 | **3.5** |
| **B — Primeiro edge real ou piloto M12 (o que vier primeiro)** | 4.5 | 4.5 | 4.0 | 4.0 | 4.5 | 4.0 | **4.3** |
| **C — Só no GA E6** | 3.0 | 2.0 | 4.5 | 4.0 | 3.0 | 3.0 | **3.3** |

### Veredicto D5 — **APROVADO: opção B (gatilho de evento)**

| Ambiente | Regra |
| --- | --- |
| **Dev local** | Broker isolado; nunca credenciais de prod |
| **Staging** | TLS; **sem** listener anónimo desde o primeiro deploy nomeado (G-STAGING) |
| **Produção** | **Sem MQTT anónimo** + **ACL deny-by-default** antes de: (1) **qualquer edge agent real** em conjunto, ou (2) **primeiro tenant piloto M12**, **o que ocorrer primeiro** |
| **Tópicos** | `gestiaph/{coproperty_id}/#`; teste CI/isolamento tenant A≠B |

**Condições:** plantilla ACL versionada; mTLS ou cert por edge agent (debate R6); pentest interno registrado.

**Gate:** G-HW-OEM / G-TENANT MQTT fecham com evidência de teste de fuga, não só data calendário.

---

## G-SCOPE — Capas comerciais A / B / C

**Pergunta:** ratificar congelamento em [posicionamento §4.1](../product/posicionamento-soma-competidores.md#41-capas-comerciais-a--b--c).

### Veredicto G-SCOPE — **RATIFICADO**

| Capa | Julgamento |
| --- | --- |
| **A — Demo 15–20 min** | **Válida** para vendas e demo; exclusões listadas (FE viva, wallets prod, biometria on, asamblea legal plena) são **vinculantes** |
| **B — Operación PH** | **Válida** para primeiro MSA padrão após G-LEGAL-MSA + piloto G-PAY |
| **C — Moat enterprise** | **Válida** só como anexo enterprise com G-FISC, G-PAY, G-HW-OEM, G-LEGAL-ASM |

**Ressalva Judge:** checklist U1–U32 **não** é promessa única em contrato; só Capa C após gates.

**Acta:** CEO R9 (2026-12-08) + esta sessão Judge substituem “acta CEO opcional” pendente em [critico-consolidado](critico-consolidado.md).

---

## Síntese executiva (uma página)

| ID | Decisão | Veredicto |
| --- | --- | --- |
| **D1** | Wompi titular | **Híbrido:** NIT copropiedad (v1 prod); GestiaPH orquestra; não agregador de fundos |
| **D2** | PT DIAN | **Shortlist 2 PT + SLA ≥99,5 %**; RFP CFO 30d |
| **D3** | WhatsApp | **Stub Capa A** → **BSP local Capa B**; WABA por copropiedad |
| **D4** | Edge | **Agente GestiaPH**; instalador só obra |
| **D5** | MQTT prod | **Sem anónimo** antes de edge real ou piloto M12 (o que vier primeiro) |
| **G-SCOPE** | Capas A/B/C | **Ratificado** com exclusões obrigatórias |

```mermaid
flowchart LR
  D1[D1 Wompi NIT cp] --> G_PAY[G-PAY planejamento]
  D2[D2 Shortlist PT] --> G_FISC[G-FISC planejamento]
  D4[D4 Edge agent] --> D5[D5 MQTT ACL]
  D5 --> G_HW[G-HW-OEM evidência lab]
  G_SCOPE[G-SCOPE ratificado] --> MSA[MSA Capa B/C]
```

---

## Próximos passos (documentação only)

1. CFO: iniciar RFP PT (matriz template em spec cartera).
2. CTO/CFO: checklist onboarding Wompi por copropiedad.
3. CMO: ajustar [gtm-es-co.md](gtm-es-co.md) — sem WhatsApp prod até BSP.
4. Crítico: atualizar estados de gate em [critico-consolidado.md](critico-consolidado.md).
5. **Usuário:** gate item 4 (autorizar E0 código) permanece decisão separada.

---

## Crítico (sessão Judge)

**Riscos residuais:** contrato Wompi por conjunto pode atrasar piloto; RFP PT pode ultrapassar 30d; BSP Meta quality rating; edge em VLAN mal configurada.

**Evidência ainda faltante:** nome dos 2 PTs; BSP escolhido; acta lab H1 medida; contratos assinados.

**Decisão pendente pós-Judge:** apenas **gate item 4** (código) e sign-offs legais externos (G-LEGAL-*).

---

*Assinatura programa:* Judge (sessão documental) · CEO merge `main` · Crítico concordância de registro 2026-12-08.