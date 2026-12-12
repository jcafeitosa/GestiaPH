---
title: OpenBot / MCP — operación y límites
status: accepted
locale_engineering: es
---

# OpenBot / MCP — estado real: ⚠️ parcial

Es el tema más documentado del repo (8 ADRs) y uno de los menos conectados;
este archivo dice qué hay de verdad.

## Qué existe

- Servidor MCP HTTP en la API: `apps/api/src/integrations/agents/`
  (transporte, agent-card, well-known) y tools en
  `apps/api/src/integrations/openbot/tools.ts`.
- Plugin stdio: `packages/openbot-plugin/` (`mcp-stdio.ts`, `tools.ts`,
  `api-client.ts`).
- Catálogo de adapters (estudio): [mcp-adapters-catalog.md](../engineering/mcp-adapters-catalog.md).

## Qué no existe todavía

- **OAuth del plugin no funcional** (la spec del paquete registra 501):
  tratar el plugin como dev-only hasta que haya OAuth/PAT real.
- Las tools del plugin y de la API se mantienen en sincronía manual
  ("keep in sync"); la fuente única propuesta es
  `packages/contracts/src/agents.ts`, que ya lista los IDs — pendiente de
  conectar ambos lados a ella.
- El plugin y los e2e no consumen `packages/contracts` (drift manual).

## Operación

Al agregar una tool: registrarla en la API, reflejarla en el plugin y
actualizar este archivo en el mismo PR. Si una tool toca datos de tenant,
pasa por el mismo RLS que cualquier ruta `tenant` del
[OpenAPI](../api/README.md).
