# Runbook: graceful shutdown da API

Contexto: P0-6. Antes, `apps/api/src/index.ts` só fazia `app.listen(...)`. Um deploy ou restart cortava requisições
em curso, inclusive webhooks do Wompi, e o pool do banco nunca era fechado. Agora a API drena antes de sair.

## Comportamento

Na primeira ocorrência de `SIGTERM` ou `SIGINT` (`apps/api/src/shutdown.ts`):

0. `GET /health` passa a responder não-pronto (`503 degraded`) antes mesmo de o
listener fechar (`createApp({ isDraining })` em `apps/api/src/app.ts`, ligado em
`apps/api/src/index.ts`): balanceadores param de rotear para esta instância
enquanto as requisições em voo drenam.
1. Para de aceitar conexões novas (`app.stop()` do Elysia).
2. Aguarda as requisições em curso terminarem, até `SHUTDOWN_TIMEOUT_MS` (default `25000`).
3. Fecha o pool do banco.
4. Sai com `0`. Sai com `1` se o drain estourar o timeout, se parar o servidor falhar ou se fechar o pool falhar.

Sinais seguintes são ignorados: a sequência roda uma só vez por processo.

Logs (inglês, prefixo livre): `SIGTERM received: stopping the server...`, `in-flight requests drained`,
`in-flight requests did not drain within N ms`, `database pool closed`.

## Configuração

| Variável | Default | Onde |
| --- | --- | --- |
| `SHUTDOWN_TIMEOUT_MS` | `25000` | `apps/api/src/env.ts`. Inteiro positivo em ms. Valor inválido impede o boot. |
| `stop_grace_period` | `30s` | `compose.yaml`, serviço `api`. Tempo que o Docker espera antes do `SIGKILL`. |

Mantenha `SHUTDOWN_TIMEOUT_MS` abaixo de `stop_grace_period`. Assim a saída com código `1` acontece antes do `SIGKILL`,
e o log mostra o timeout em vez de um kill silencioso.

## Verificação

Em um host com Docker Compose:

```bash
docker compose stop api        # envia SIGTERM e espera até 30s
docker compose logs --tail=20 api
docker inspect --format '{{.State.ExitCode}}' "$(docker compose ps -q api)"
```

- Esperado: `in-flight requests drained`, `database pool closed` e exit code `0`.
- Se aparecer `did not drain within`: há requisição presa. Veja o endpoint nos logs antes do shutdown e avalie
  aumentar `SHUTDOWN_TIMEOUT_MS` (até 29000) apenas como medida temporária.
- Exit code `137` sem log de shutdown: o `SIGKILL` chegou antes do fim do drain. Revise `stop_grace_period`.

Testes: `cd apps/api && bun test src/shutdown.test.ts src/env.test.ts`.

## Limites conhecidos

- O drain depende de as requisições terminarem. Conexões WebSocket ou SSE de longa duração contam como requisições em
  curso e consomem o timeout.
- Trabalho que não é uma requisição HTTP não é coordenado por esta sequência: o processo sai ao final dela mesmo
  que esse trabalho esteja pendente.

## Referências

- [runbook-db-owner-role](runbook-db-owner-role.md)
- [runbook-porteria-mqtt](runbook-porteria-mqtt.md)
