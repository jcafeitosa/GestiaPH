# Parecer do crítico: M69 slice 2, agenda (PR #576)

Revisão de arquitetura e corretude da fatia de eventos e RSVP (`apps/api/src/modules/intranet/events-*.ts`, `ics.ts`, páginas web de agenda). Nenhum código foi alterado por esta revisão.

## Veredicto

**APROBADO CON CONDICIONES** (condições já aplicadas na branch `claude/m69-s2-agenda`).

## Achados e estado

| Sev. | Achado | Estado |
| --- | --- | --- |
| Blocker | ICS sem escape de ponto e vírgula (`"\;"` em JS é `";"`) | Corrigido (3d0cb231) |
| Major | Edição podia mover o horário para o passado | Corrigido: `EventInvalidTimesError` → 400 |
| Major | Cancelar evento já iniciado sem erro na UI | Corrigido: botão oculto após o início, `onError` com mensagem |
| Minor | Intervalo inválido devolvia 409 "bloqueado" | Corrigido: 400 `validationFailed` |
| Minor | Lista admin sem "ver más" | Corrigido |
| Minor | Falha no download ICS sem mensagem | Corrigido |
| Minor | Migração sem `statement-breakpoint` antes do `FORCE` | Corrigido |
| Minor | Admin enviava datas inválidas e o erro era genérico | Corrigido: validação no cliente |
| Minor | RSVP sem `SEQUENCE` no ICS cancelado | Aberto (backlog, ver abaixo) |

## Escopo diferido (registrado na spec M69 §5)

- Visibilidade `rol` e `unidad`: só `todos` e `propietarios`.
- Local como texto livre; migra para `space_node` (M67) quando existir.
- Asambleas (M10) não integradas; convocatoria de 15 días (PA-80) é regra própria.
- Tope de 14 dias por evento: regra de implementação, não da spec; registrada como decisão do CEO a confirmar.
- Auditoria de criação e edição de eventos: ainda não existe (ao contrário de `intranet_post_audit`). Abrir tarefa antes de liberar a fatia 3.

## Condição de merge

Renumeração para o máximo + 1 no momento do merge (hoje 0098), feita pelo CTO.
