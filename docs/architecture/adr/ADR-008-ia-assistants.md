---
title: ADR-008 — IA asistida y proveedor LLM (M19)
status: accepted
last_updated: 2026-12-08
---

# ADR-008: AI assistants and LLM provider (M19)

## Status

**Accepted** (CEO, `acta-adr-aceite-documental.md`) — blocked for GA features IA-02…IA-08 until **G-IA** evidence.

## Context

Competitors advertise Otto/Sophi/Portero IA. GestiaPH **M19** requires tenant-grounded answers, human-in-the-loop for consequential actions, and no cross-tenant leakage ([debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) R6).

## Decision

1. **RAG source of truth:** published M16 documents + admin FAQ tables per `coproperty_id` only.
2. **Provider selection:** documented in stack-catalog before code; prefer API with **no training on customer data** (contractual).
3. **Orchestration:** suggestion records `AiSuggestion` with `accepted_by_user_id` required before side effects (create PQRS, send M6).
4. **No voice GA** until separate security review.
5. **Agent OS (GAOS):** orquestração central em `apps/api` ([ADR-013](ADR-013-agent-os-platform-runtime.md)); M19/M40/WhatsApp são clientes.
6. **Desktop M40:** cliente nativo ([ADR-014](ADR-014-runtime-nativo-sem-orca-openbot.md)) — SSE/REST GAOS.

## Consequences

- Inbox IA-01 can ship without LLM (rules + templates).
- Marketing must not claim parity SmartPH voice without ADR + G-IA closed.

## References

- [modulo-ia-canales-multicanal.md](../../product/modulo-ia-canales-multicanal.md)
- Gate **G-IA** in [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md)