---
title: MyCondo — índice de conhecimento
status: draft
---

# MyCondo — brain/

Base **local** OpenKnowledge (OKF). Não versionada no Git.

## Começar

- Arquitetura versionada: [docs/architecture/overview.md](../../architecture/overview.md)
- SOP: [docs/sop/openknowledge-graphify.md](../../sop/openknowledge-graphify.md)

## Estrutura sugerida

| Pasta | Conteúdo |
| --- | --- |
| `project-docs/specs/` | Contratos por capacidade |
| `project-docs/decisions/` | ADRs |
| `notes/` | Rascunhos e contexto |
| `research/` | Pesquisas e trade-offs |

## Domínio (condomínio inteligente)

- Multi-tenant por empreendimento
- Unidades, moradores, visitantes, portaria
- Dispositivos IoT (MQTT): catracas, interfones, sensores
- Comunicados, reservas, financeiro (futuro)