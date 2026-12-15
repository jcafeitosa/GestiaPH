# Runner self-hosted (Mac) para a CI do GestiaPH

Objetivo: destravar a fila de CI, que ficou parada com runners hospedados no limite da conta. O runner roda no Mac do Julio, com o usuário dele, sob launchd.

## Instalar (uma vez)

1. Em https://github.com/jcafeitosa/GestiaPH/settings/actions/runners/new, gere o token de registro. Ele vale por pouco tempo.
2. No Terminal do Mac, na pasta do repositório:

   ```sh
   scripts/ops/self-hosted-runner.sh install
   ```

3. Cole o token quando o script pedir. A entrada fica oculta. O token não é gravado em disco nem em log.
4. Confira em Settings > Actions > Runners: o runner `<host>-gestiaph` deve aparecer como Idle.

## Usar

```sh
scripts/ops/self-hosted-runner.sh status
scripts/ops/self-hosted-runner.sh start
scripts/ops/self-hosted-runner.sh stop
```

`stop` deixa de aceitar jobs. Os jobs em andamento terminam antes.

## Validar

Dispare o workflow `Runner smoke` em Actions (workflow_dispatch) e confirme que o job roda no runner `gestiaph`. Os jobs que não usam `self-hosted` continuam nos runners hospedados.

## Remover

```sh
scripts/ops/self-hosted-runner.sh remove
```

O script pede um token de remoção, gerado na mesma página de runners. Depois pode apagar a pasta `~/actions-runner-gestiaph`.

## Riscos

- **Regra dura: nunca job de PR/fork neste runner.** O repositório é público e o runner executa código no Mac do Julio; só `workflow_dispatch` manual (smoke) ou push em `main` podem usá-lo. Nenhum workflow de `pull_request` pode apontar para `self-hosted`.
- Os segredos ficam no Mac enquanto o job roda. Nenhum segredo de produção deve ser usado aqui.
- O Mac precisa estar ligado e com a sessão aberta. Se ele dormir, os jobs ficam na fila.
