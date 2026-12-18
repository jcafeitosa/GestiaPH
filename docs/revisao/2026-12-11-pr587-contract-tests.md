# Revisão crítica — PR #587 (contract tests do agent-runtime headless)

Branch: `feat/agent-runtime-contract-tests` (base `feat/agent-runtime-headless`).
Diff: `.github/workflows/ci.yml` (+19) e `apps/agent-runtime/contract-tests/headless-contract.test.ts` (+75).

## Veredito: COM CONDIÇÕES

Os testes são corretos e passam; o job de CI é válido. As condições abaixo são pequenas, mas devem ser tratadas ou registradas antes do merge.

## Achados

1. **Média — `apps/agent-runtime/src/headless.ts:27-31` (código sob teste).** Cada chamada a `startHeadlessService` registra novos listeners de SIGINT/SIGTERM e nunca os remove. Os testes chamam o serviço 4 vezes no mesmo processo, acumulando listeners (limite padrão do Node: 10 por evento; hoje 4, e cada novo teste soma). Os listeners também chamam `process.exit(0)`. Recomendação: remover os listeners em `server.on("close")` ou registrá-los apenas em `import.meta.main`.
2. **Baixa — `headless-contract.test.ts:36-74`.** Contratos implícitos do roteamento não fixados: `request.url === "/health"` é igualdade estrita (`/health?x=1` cai em 404) e `startsWith("/browser")` captura também `/browserx` (503). Recomendação: testar ou documentar se forem intencionais.
3. **Baixa — `headless-contract.test.ts`.** Não cobre método HTTP (POST /health também responde 200). Aceitável para o escopo.
4. **Info — `.github/workflows/ci.yml:148-165`.** Job válido: `actions/checkout@v4`, `setup-bun@v2` com `1.4.5` (mesma versão dos outros jobs, linhas 27/78/140), `working-directory: apps/agent-runtime` para o install com `--frozen-lockfile` (bun.lock próprio), e `bun test apps/agent-runtime/contract-tests` da raiz executa o diretório certo (1 arquivo, 4 testes, confirmado localmente). `upstream/` está versionado (não é submódulo; 9257 arquivos), então o checkout padrão basta. Permissões herdam `contents: read`.
5. **Info — idioma.** Código, nomes e comentários em inglês, conforme AGENTS.md. Sem texto de usuário final, então es-CO não se aplica.
6. **Info — segurança.** Sem segredos nem rede externa: servidor em loopback (`127.0.0.1`), porta efêmera, fechado em `afterEach`. Nenhum problema novo introduzido. O default `0.0.0.0` do serviço é anterior a este PR.

## Os testes poderiam passar pelo motivo errado?

Pouco provável. Cada teste verifica status, `content-type` e corpo exato com `toEqual`, e cada rota tem resposta distinta (200/503/503/404), então uma resposta genérica não satisfaria todos. Ressalva: `fetch` mantém conexões keep-alive e `server.close` aguarda o fim delas; funcionou (92 ms), mas pode ficar lento em outras versões do Bun. Não fiz mutation testing (ver "Não verificado").

## Resultados observados (exatos)

`cd apps/agent-runtime && bun install --frozen-lockfile`:

```
warn: ignoring "patchedDependencies" in workspace package, move it to the root package.json
   at .../apps/agent-runtime/upstream/package.json:842:3
908 packages installed [6.24s]
Blocked 1 postinstall. Run `bun pm untrusted` for details.
```

`bun test apps/agent-runtime/contract-tests` (raiz, bun v1.4.5):

```
 4 pass
 0 fail
 12 expect() calls
Ran 4 tests across 1 file. [92.00ms]
```

O aviso de `patchedDependencies` e o postinstall bloqueado vêm do vendor `upstream/`, não deste PR.

## Não verificado

- Execução real do job no GitHub Actions (só reproduzi os mesmos comandos localmente, em macOS).
- Mutation testing (alterar `headless.ts` e confirmar que os testes falham).
- Qual postinstall foi bloqueado (`bun pm untrusted`) e se importa para o runtime.
- Se os demais jobs usam `timeout-minutes` e se este deveria usar.
- Regras de branch protection / required checks para o novo job.
- Comportamento em ubuntu-latest.
