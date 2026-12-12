# Parecer do CISO: M69 slice 2, agenda, RLS e autorização (PR #576)

Revisão de isolamento por tenant e de autorização das tabelas `intranet_event` e `intranet_event_rsvp` (migração 0098). Nenhum código foi alterado por esta revisão.

## Veredicto

**APROBADO CON CONDICIONES.**

## Verificado

- Políticas `copropertyIsolation` idênticas ao padrão das migrações 0052 e 0094 (`FOR ALL TO public`, `USING` e `WITH CHECK`).
- `ENABLE` e `FORCE ROW LEVEL SECURITY` nas duas tabelas.
- `GRANT SELECT, INSERT, UPDATE` sem `DELETE` para `gestiaph_app`: eventos se cancelam por status; respostas se atualizam.
- FKs com `ON DELETE restrict`.
- RSVP grava sempre `ctx.userId`; o corpo só traz `response`. `ON CONFLICT (event_id, user_id)` impede sobrescrever resposta de outro usuário.
- Eventos `owners` não chegam a residentes em lista, ICS nem RSVP (404 sem revelar existência).
- Erros genéricos; nenhum `created_by_user_id` no ICS.

## Condições (aplicadas na branch)

1. Consultas por id em `updateEvent` (select com lock e update) e em `upsertRsvp` agora filtram também por `copropertyId`, além do RLS (defesa em profundidade).
2. Probes G4 cobrem as duas tabelas novas, com limpeza que respeita a FK.
3. Comentários da migração e do schema apontam para 0098, não para o número reservado.

## Abertos (não bloqueiam)

- FK composta `(event_id, coproperty_id)` no RSVP, para o banco impedir divergência de copropiedade. Hoje garantido por RLS e serviço.
- Trilha de auditoria para criação e edição de eventos: faltando; abrir tarefa.
