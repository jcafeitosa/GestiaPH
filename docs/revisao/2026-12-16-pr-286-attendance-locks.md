# Revisão: PR de locks de attendance (#286)

Revisores: critic e qa-engineer (Sonnet 5.5, leitura do diff). Veredito inicial: CHANGES REQUESTED nos dois.

## Achados e tratamento

| # | Achado | Tratamento |
|---|---|---|
| 1 | `FOR UPDATE` em `coproperties` conflita com `FOR KEY SHARE` de inserts em tabelas filhas, com risco de contenção e deadlock | `lockCoproperty` passa a usar `FOR NO KEY UPDATE`. Ele serializa os writers do condomínio e não conflita com `FOR KEY SHARE`. Afeta todos os chamadores de `lockCoproperty` |
| 2 | Fraude segura o lock do condomínio durante a chamada externa de IA, o que bloqueia os outros writers | Fraude sai deste PR e continua com advisory lock. Fica para decisão, junto do desenho do agent-os |
| 3 | O teste de espera pegava qualquer lock bloqueado no banco, o que o tornava frouxo | Filtra pelo statement `for no key update` em `coproperties`. Mutação verificada: sem o lock, o teste falha |
| 4 | Afirmação `settled = true` trivial e usuário fixo | Usa `randomUUID()` e exige `AttendanceDomainError` após obter o lock. `gate.resolve()` fica no `finally` |
| 5 | `tenant/` importa `modules/directorio` (inversão de camada) | Não tratado neste PR. Registrado como não bloqueante |
| 6 | Serialização de attendance passa de por pessoa para por condomínio | Aceito. Registrado na descrição do PR. Latência em horário de pico deve ser medida |
| 7 | Achados sobre `tenant/coproperty-lock.ts` e `operations/store.ts` vindos de uma árvore desatualizada | Descartados: a revisão leu o worktree antes deste branch |

## Testes

- `attendance/coproperty-lock.test.ts`: passa com o lock, falha sem ele (mutação).
- Suítes attendance, operations e fraude em banco novo: 1095 pass, 3 fail. As 3 falhas são de `sac-tier-isolation` (M33), as mesmas que já falham na main, segundo o #1012.
