---
title: Crítico — revisão M32–M34 (governança)
status: accepted
locale: pt-BR
owner: critic
date: 2026-12-08
verdict_doc: GO
verdict_ga: NO-GO
references:
  - docs/product/modulo-rendicion-cuentas-licitaciones.md
  - docs/product/modulo-atencion-sac-multinivel.md
  - docs/product/modulo-compliance-auditoria-control.md
  - docs/programa/critico-consolidado.md
---

# Revisão Crítico — M32, M33, M34

Síntese pós-spec CEO (rendición, SAC multinivel, compliance). **GO documentação** para planejamento e wireframes; **NO-GO GA** até gates **G-ACCOUNTABILITY**, **G-SAC-TIER**, **G-COMPLIANCE-AUDIT**, **G-LEGAL-COBRANZA** e backlog **R32–R35** fechados com owners (dictamen Legal onde aplicável).

---

## M32 — Rendición de cuentas y licitaciones

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | Portal transparencia residente sem critério GO explícito (nível de dado, redação «aprovado em asamblea», sem vazar pré-asamblea) | Matriz publicação por estado rendición + copy legal es-CO em portal; gate **G-ACCOUNTABILITY** | Legal + CPO |
| **Média** | Licitación «sobre cerrado» exige trilha anti-fraude e conflito com **M34/M24** ainda não acoplada em UX | Gate adjudicação bloqueia se declaração conflito pendente; wireframe licitação §3 | CPO + CFO |
| **Baixa** | Conciliação M32↔M13 pode sobreprometer «um clic NIIF» | Manter disclaimer spec; CTA «exportar paquete» não «certificar» | CFO |

---

## M33 — SAC multinivel

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | **SAC-L0** vê metadados de clientes L1/L2 sem **RLS + audit** implementado (hoje só doc) | Cola L0 em `platform_id`; PII mascarada; sessão suporte auditada (**G-TENANT**, **G-PLATFORM-ADMIN**) | CTO |
| **Média** | Escalação L2→L1→L0 sem **runbook SAC-L0** (SLA, plantillas, status page) | `docs/ops/runbook-sac-l0.md` (GAP-18); gate **G-SAC-TIER** | CPO + Ops |
| **Baixa** | Confusão SAC vs **M5 PQRS** em marketing | Glossário es-CO + tooltips UI; checklist G-LEGAL-PQRS | CPO |

---

## M34 — Compliance y auditoría

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | Checklists LEY675/DIAN/1581 podem ser lidos como **certificação legal/ISO** | Banner «herramienta de control» em toda UI M34; proibir copy «certificado» em marketing (**G-LEGAL-MKT**) | Legal + CMO |
| **Média** | Audit log encadenado exige política retenção 1581 e export sem vazar tenant | ADR retenção + job purge; teste fuga em export | CTO + Legal |
| **Baixa** | Conflito de interesse sem workflow obrigatório em adjudicação M32 | Regra cruzada M32×M34 no catálogo | CPO |

---

## Veredicto

| Escopo | Decisão |
| --- | --- |
| Documentação M32–M34, lacunas, wireframes | **GO** — manter em catálogo **M1–M34** e cobertura **D17–D18** |
| GA comercial M32–M34 + centro jurídico | **NO-GO** — depende gates abertos + R32–R35 |
| Código / E0+ | Fora desta revisão; **gate item 4** CEO bloqueado |

---

## Backlog Crítico (registro em critico-consolidado)

| ID | Gate | Resumo |
| --- | --- | --- |
| **R32** | G-ACCOUNTABILITY | Plantillas rendición + matriz portal transparencia assinadas Legal/CFO |
| **R33** | G-SAC-TIER | Runbook SAC-L0 + prova isolamento colas (doc+design; CI na fase código) |
| **R34** | G-COMPLIANCE-AUDIT | Disclaimers checklists + política retenção audit log |
| **R35** | G-LEGAL-COBRANZA | Contrato tipo L1→L2 asesoría/cobranza revisado abogado |

## Cola CEO (artefactos doc en main)

| # | ID | Artefacto | Estado doc |
| --- | --- | --- | --- |
| 1 | R32 | [matriz-portal-transparencia-m32.md](../product/matriz-portal-transparencia-m32.md) + [matriz L2 admin](../product/matriz-portal-transparencia-administradora-l2.md) + [acta](acta-cierre-doc-g-accountability-ceo.md) | **Cerrado doc** CEO 2026-12-08; dictamen Legal pendiente GA |
| 2 | R33 | [runbook-sac-l0.md](../ops/runbook-sac-l0.md) + [acta-ops-sac-l0-roster.md](../ops/acta-ops-sac-l0-roster.md) | Plantilla acta doc — **falta** O1–O2 nombres/tel reales y firma Ops |
| 3 | R34 | [disclaimers-compliance-m34-ui.md](../product/disclaimers-compliance-m34-ui.md) | Borrador — falta abogado CO |
| 4 | R35 | [plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) | Borrador — no uso comercial hasta Legal |

**Crítico:** **idle** — red team solo tras checklists Legal/CFO firmados (R32, R34, R35) o cambio spec M22/M32–M36. **2026-12-08 CEO:** M35/M36 en main; gates **G-FIN-RECON**, **G-LEGAL-ESIGN** abiertos doc; sin dispatch Crítico hasta R32–R35 cerrados o spec change. **R33:** roster doc cerrado; **G-SAC-TIER** pendiente **acta Ops** + drill P0. CEO prioriza abogado CO y acta Ops en paralelo. Gate item 4 código **NO-GO** (sin waiver GA).

---

*Merge canónico main; worker Orca `task_e8bc969925f1` (2026-12-08).*

---

---
title: Crítico — revisão M32–M34 (governança)
status: accepted
locale: pt-BR
owner: critic
date: 2026-12-08
verdict_doc: GO
verdict_ga: NO-GO
references:
  - docs/product/modulo-rendicion-cuentas-licitaciones.md
  - docs/product/modulo-atencion-sac-multinivel.md
  - docs/product/modulo-compliance-auditoria-control.md
  - docs/programa/critico-consolidado.md
---

# Revisão Crítico — M32, M33, M34

Síntese pós-spec CEO (rendición, SAC multinivel, compliance). **GO documentação** para planejamento e wireframes; **NO-GO GA** até gates **G-ACCOUNTABILITY**, **G-SAC-TIER**, **G-COMPLIANCE-AUDIT**, **G-LEGAL-COBRANZA** e backlog **R32–R35** fechados com owners (dictamen Legal onde aplicável).

---

## M32 — Rendición de cuentas y licitaciones

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | Portal transparencia residente sem critério GO explícito (nível de dado, redação «aprovado em asamblea», sem vazar pré-asamblea) | Matriz publicação por estado rendición + copy legal es-CO em portal; gate **G-ACCOUNTABILITY** | Legal + CPO |
| **Média** | Licitación «sobre cerrado» exige trilha anti-fraude e conflito com **M34/M24** ainda não acoplada em UX | Gate adjudicação bloqueia se declaração conflito pendente; wireframe licitação §3 | CPO + CFO |
| **Baixa** | Conciliação M32↔M13 pode sobreprometer «um clic NIIF» | Manter disclaimer spec; CTA «exportar paquete» não «certificar» | CFO |

---

## M33 — SAC multinivel

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | **SAC-L0** vê metadados de clientes L1/L2 sem **RLS + audit** implementado (hoje só doc) | Cola L0 em `platform_id`; PII mascarada; sessão suporte auditada (**G-TENANT**, **G-PLATFORM-ADMIN**) | CTO |
| **Média** | Escalação L2→L1→L0 sem **runbook SAC-L0** (SLA, plantillas, status page) | `docs/ops/runbook-sac-l0.md` (GAP-18); gate **G-SAC-TIER** | CPO + Ops |
| **Baixa** | Confusão SAC vs **M5 PQRS** em marketing | Glossário es-CO + tooltips UI; checklist G-LEGAL-PQRS | CPO |

---

## M34 — Compliance y auditoría

| Sev. | Achado | Mitigação | Owner |
| --- | --- | --- | --- |
| **Alta** | Checklists LEY675/DIAN/1581 podem ser lidos como **certificação legal/ISO** | Banner «herramienta de control» em toda UI M34; proibir copy «certificado» em marketing (**G-LEGAL-MKT**) | Legal + CMO |
| **Média** | Audit log encadenado exige política retenção 1581 e export sem vazar tenant | ADR retenção + job purge; teste fuga em export | CTO + Legal |
| **Baixa** | Conflito de interesse sem workflow obrigatório em adjudicação M32 | Regra cruzada M32×M34 no catálogo | CPO |

---

## Veredicto

| Escopo | Decisão |
| --- | --- |
| Documentação M32–M34, lacunas, wireframes | **GO** — manter em catálogo **M1–M34** e cobertura **D17–D18** |
| GA comercial M32–M34 + centro jurídico | **NO-GO** — depende gates abertos + R32–R35 |
| Código / E0+ | Fora desta revisão; **gate item 4** CEO bloqueado |

---

## Backlog Crítico (registro em critico-consolidado)

| ID | Gate | Resumo |
| --- | --- | --- |
| **R32** | G-ACCOUNTABILITY | Plantillas rendición + matriz portal transparencia assinadas Legal/CFO |
| **R33** | G-SAC-TIER | Runbook SAC-L0 + prova isolamento colas (doc+design; CI na fase código) |
| **R34** | G-COMPLIANCE-AUDIT | Disclaimers checklists + política retenção audit log |
| **R35** | G-LEGAL-COBRANZA | Contrato tipo L1→L2 asesoría/cobranza revisado abogado |

## Cola CEO (artefactos doc en main)

| # | ID | Artefacto | Estado doc |
| --- | --- | --- | --- |
| 1 | R32 | [matriz-portal-transparencia-m32.md](../product/matriz-portal-transparencia-m32.md) | Borrador — falta marcar Legal/CFO |
| 2 | R33 | [runbook-sac-l0.md](../ops/runbook-sac-l0.md) | Roster P0 explícito doc — **falta acta Ops nombres/tel** y plantillas SAC |
| 3 | R34 | [disclaimers-compliance-m34-ui.md](../product/disclaimers-compliance-m34-ui.md) | Borrador — falta abogado CO |
| 4 | R35 | [plantilla-contrato-servicios-juridico-cobranza-l1-l2.md](../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) | Borrador — no uso comercial hasta Legal |

**Crítico:** **idle** — red team solo tras checklists Legal/CFO firmados (R32, R34, R35) o cambio spec M22/M32–M36. **2026-12-08 CEO:** M35/M36 en main; gates **G-FIN-RECON**, **G-LEGAL-ESIGN** abiertos doc; sin dispatch Crítico hasta R32–R35 cerrados o spec change. **R33:** roster doc cerrado; **G-SAC-TIER** pendiente **acta Ops** + drill P0. CEO prioriza abogado CO y acta Ops en paralelo. Gate item 4 código **NO-GO** (sin waiver GA).

---

*Merge canónico main; worker Orca `task_e8bc969925f1` (2026-12-08).*