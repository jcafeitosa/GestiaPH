---
title: Acta CEO — ADR-001–008 aceite documental
status: accepted
locale: pt-BR
decision_date: 2026-12-08
---

# ADRs — aprovados para planejamento e implementação pós gate 4

| ADR | Título | Doc | Impl. |
| --- | --- | --- | --- |
| ADR-001 | Multi-tenant RLS | accepted | blocked até E0 + CI |
| ADR-002 | Wompi flow | **accepted** CEO | após gate 4 + G-PAY piloto |
| ADR-003 | DIAN strategy | **accepted** CEO | G-FISC |
| ADR-004 | OEM + MQTT ACL | **accepted** CEO | G-HW-OEM |
| ADR-005 | GestiaPH Sign nativo M36 | **accepted** CEO | G-LEGAL-ESIGN |
| ADR-010 | WhatsApp Baileys | **accepted** CEO | G-LEGAL-WHATSAPP |
| ADR-011 | Desktop fork OpenBot M40 | **accepted** CEO | G-DESKTOP-CLIENT |
| ADR-006 | Google delegation | **accepted** CEO | G-GOOGLE-WORKSPACE |
| ADR-007 | Labor time CO | **accepted** CEO | M39 + Legal bio |
| ADR-008 | IA assistants | **accepted** CEO | G-IA |

**Nota:** `accepted` aqui = decisão de produto/arquitetura versionada; não implica deploy produção.

Índice canónico: [architecture/adr/README.md](../../../architecture/adr/README.md).

## Registro — submissão ao Judge (JEV)

Sessão: `omp -p --model openrouter/typesafe/jev-router --no-tools`, rubrica de [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md). Parecer completo é artefato local, não versionado.

| ID | Decisão operador | Parecer JEV | Condição registrada |
| --- | --- | --- | --- |
| J1 | Descartar `jcafeitosa/gestiaph-cpo` | CONDICIONAL (4,35) | SHAs removidos: `5471cef`, `5507256` (recuperáveis só por objeto/reflog até GC) |
| J2 | ADR-001..004 `accepted`, sem cópia `proposed` | CONDICIONAL (4,25) | Gate pendente declarado ao lado de cada `accepted`; corpo e data únicos |
| J3 | Gate `G-HW-OEM` (não `G6`) | APROVADO (4,60) | Sem alias |
| J4 | `stack-catalog.md` fora de `main` | CONDICIONAL (4,40) | Dono commita em branch próprio com licença Garage, Node 26 e procedência openbot verificadas |
| J5 | Repositório público | REPROVADO (2,55); **não confirmada** | Pendente decisão do CEO: tornar privado após auditoria de histórico e rotação de segredos |
