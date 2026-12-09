# M33 SAC multinivel: spec técnica
Status: `fixture`. Evidência: rota `GET /v1/sac/tickets` (`apps/api/src/app.ts:144`), handler `apps/api/src/modules/operations/handlers.ts:355-367`, seed de um ticket `sac-001` com `tier: "L2"` (`apps/api/src/modules/domain/dev-fixtures.ts:270-278`). Fixture em memória, sem tabela. Não há L0 nem L1, SLA, escalamiento, base de conhecimento, CSAT nem criação de ticket.
Gates:
- G-SAC-TIER: en progreso; colas L0/L1/L2 aisladas, escalamiento y PII enmascarada L0; bloqueia GA M33 sem waiver (`docs/programa/critico-consolidado.md:73`, `:125`). Roster P0 com acta de Ops pendente (`docs/ops/runbook-sac-l0.md`).
- G-OPS: en progreso; condiciona E1 (`critico-consolidado.md:33`).
- G-TENANT: abierto; bloqueia GA.

Fontes:
- [Atención SAC multinivel](../../product/modulo-atencion-sac-multinivel.md) (M33, L0 plataforma, L1 administradora, L2 conjunto→residente)
- [Runbook SAC L0](../../ops/runbook-sac-l0.md)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (M33 = SAC multinivel, P2, E1 ext., G-SAC-TIER)

## Escopo
- Entra: mesa de atendimento em três níveis (L0 plataforma, L1 administradora, L2 conjunto→residente), com escalamiento entre níveis.
- Não entra: chat em tempo real (ver ADR-020 §1), IA de atendimento (M19), PQRS formal (M5).
- Público: P-PLAT (L0, soporte da plataforma), P-ADM (L1), P-COP / residente (L2).

## Atores e permissões
- RBAC real: `GET /v1/sac/tickets` aceita `ADMIN_PH`, `DIRECTOR`, `STAFF` (`apps/api/src/modules/operations/handlers.ts:361`). Não há papel L0 nem L1 separado.
- RBAC planejado: `sac_agent` L0 com PII mascarada; papel L1 de administradora; L2 do conjunto. Nenhum desses papéis existe em `apps/api/src/auth/roles.ts`.
- Papel `platform_support` e `helpdesk_admin` não existem no código.

## Capacidades
1. Listar tickets por `coproperty_id` (`apps/api/src/modules/domain/dev-fixtures.ts:492`). Real, em memória.
2. Criar ticket em L0, L1 ou L2. Não implementado.
3. Escalar ticket de um nível para o seguinte, preservando histórico. Não implementado.
4. Mascarar PII em L0. Não implementado.
5. Medir SLA por nível. Não implementado.
6. Base de conhecimento por nível. Não implementado.

## Modelo de dados
- Fixture: `SacTicket` (`apps/api/src/modules/domain/dev-fixtures.ts:101-107`) com `tier: "L2"` e `status: "open" | "escalated"`. Sem L0 e L1, sem prioridade, sem SLA.
- Sem tabela `sac_ticket` em `apps/api/src/db/schema.ts`. Sem tabela.

## API e contratos
- Real: `GET /v1/sac/tickets` (`apps/api/src/app.ts:144`).
- Não implementado: POST, escalamiento, KB, CSAT. Nenhum contrato SAC em `packages/contracts/src/`.

## Integrações e eventos
- Não implementado. ADR-020 exclui chat humano do escopo de comunicações (`docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §1).

## Estado real no repo (evidência)
- Fixture em memória: `sac-001` "Demora en respuesta PQRS" (`dev-fixtures.ts:270-278`).
- Web: `apps/web/src/pages/AdminPage.tsx:22-25` consome `fetchSacTickets` sem tipo de contrato (`apps/web/src/api/operations.ts`).
- Testes: nenhum teste de SAC encontrado nas suites de `apps/api/src`.

## Critérios de aceite para desenvolvimento
- Teste: ticket L0 não expõe PII (teléfono, documento) ao rol L0.
- Teste: escalamiento L0→L1→L2 preserva histórico e nível de origem.
- Teste: ticket de outro `coproperty_id` não aparece em listagem (fuga zero).
- Teste: papel `residente` não lista tickets L0 ni L1.
- Teste: SLA por nível calcula a partir de la cola configurada, sem valor fixo no código.

## Riscos e dependências
1. Roster P0 e acta de Ops pendentes; GA sem waiver (G-SAC-TIER).
2. PII em L0 sem máscara (G-SAC-TIER, PII enmascarada L0).
3. Depende de M5 para derivar PQRS e de G-TENANT para isolamento.

## Fora de escopo nesta fase
- Chat em tiempo real, IA de atendimento, CSAT público sem dictamen, integración con mesa externa.

## Backlog
- M33-1: tabela `sac_ticket` com tier, prioridad, SLA y RLS. Épica E1 ext. Depende de G-TENANT.
- M33-2: papéis `sac_agent` L0/L1/L2 en `auth/roles.ts`. Épica E1 ext. Depende de G-SAC-TIER.
- M33-3: escalamiento entre niveles con historial. Épica E1 ext.
- M33-4: máscara de PII en L0. Épica E1 ext. Depende de G-SAC-TIER.
- M33-5: SLA por nível, configurable. Épica E1 ext.
- M33-6: drill documentado em 2026-02-15 (`critico-consolidado.md:73`). Épica E1 ext. Depende de G-OPS.
