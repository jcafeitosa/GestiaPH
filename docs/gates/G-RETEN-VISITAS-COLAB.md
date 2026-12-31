# Gate: G-RETEN-VISITAS-COLAB — Retenção de dados de visitantes e colaboradores

## Status
`[PENDENTE-ASESOR]` — proposta de prazo marcada "borrador, aguarda asesor".

## 1. Contexto
- RF-149 (issue #421): retenção de dados de visitantes e colaboradores pendente de parecer do asesor jurídico.
- Origem: COO OPS-9 (revisões de liderança 2026-12-10). Bloqueia `staff_members` e `POST de visitante`.
- Critério de aceite: parecer obtido.

## 2. Proposta de prazo (borrador)
| Dado / Entidade | Prazo proposto | Base legal | Observação |
|-----------------|---------------|------------|------------|
| `visitor_log` (registro de entrada) | `[PENDENTE]` | Ley 1581 art. 10 | Confirmar com asesor |
| `collaborator_records` (dados colaboradores) | `[PENDENTE]` | Ley 1581 art. 10 | Pendente de definição |
| `audit_log` | D-10 (imutável, só `admin_ph`) | ADR-027 | Definido; see ADR-027 §2 |

## 3. Próximos passos
1. Legal advisor emite parecer sobre prazo de retenção para visitantes e colaboradores (Ley 1581).
2. Após parecer: atualizar spec `M34-compliance.md` com `retention_policy` e tabela de purge.
3. Implementar rota `/v1/audit/dashboard-events` com política de retenção.
4. Fechar gate: remover `[PENDENTE-ASESOR]` e documentar prazo confirmado.

## 4. Referências
- RF-149: #421 — Retenção de dados de visitantes e colaboradores pendente de asesor
- Ley 1581 de 2012 (proteção de dados pessoais)
- ADR-027: OpenTelemetry retenção de telemetria
- critico-consolidado.md: R34 — Checklists M34 (disclaimers + retenção log)