# DoD de módulo: eventos analíticos (regra D-4, M75)

Decisão do CEO em 2026-12-10 (`[DECIDIDO-CEO 2026-12-10, revogável]`), vale para **todos os módulos** que produzem dado de negócio.

Um módulo só é entregue quando:

1. Emite, via `appendEvents` e na mesma transação do estado de domínio, os eventos listados para ele no [catálogo de métricas M75](../specs/propostas/M75-catalogo-metricas.md) (§15, matriz de gaps). Nome com 4 segmentos + `.vN`, conforme ADR-020 e o registro do ADR-034.
2. Traz teste de contrato do payload: schema com allowlist de chaves, **sem PII** (nome, documento, placa, MAC, IP, `person_id`, `unit_id`) e dinheiro em `amount_minor` bigint.
3. Declara na spec do módulo quais métricas M75 alimenta e a fonte da verdade (`event` ou `snapshot`).
4. Se mudar o significado de um evento publicado, cria `v2` e mantém o `v1` até os projetores migrarem.

Exceção: módulo sem métrica no catálogo. Dúvida sobre se um dado é PII: tratar como PII e não emitir.
