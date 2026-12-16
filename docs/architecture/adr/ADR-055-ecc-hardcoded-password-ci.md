---
title: ADR-055 — Auditoria ECC "Hardcoded password" em ci.yml (#669): exceção documentada + remediação do único literal
status: proposed
decision_date: 2026-12-14
decided_by: CISO (proposta), com revisão do SRE. Aguarda assinatura do CISO; revogável por Julio.
locale: pt-BR
---

# ADR-055: Auditoria ECC "Hardcoded password" em `.github/workflows/ci.yml` (#669) — exceção documentada + remediação do único literal

## Contexto

O check ECC Tools "PR Config Audit" no PR #600 reportou **43 findings [critical] "Hardcoded
password"** em `.github/workflows/ci.yml` (conclusão `action_required`), sobre linhas já na
`main` — o PR só tocou a lista de nomes do loop de valores de build na job `containers`
(`ANALYTICS_DB_PASSWORD`, `ANALYTICS_APP_SECRET`). O issue #669 pede decisão do CISO:
exceção documentada para placeholders de CI, ou mover os valores para variáveis/geração
mascarada sem literal no ficheiro. Nenhuma linha de `ci.yml` foi alterada para isto e o
scanner não foi silenciado. O PR #600 acabou mergeado (2026-12-11) apesar do
`action_required`; esta ADR fecha a decisão em aberto no #669 de forma retroativa e
verificável.

## Evidência: os 43 são ocorrências de token, não 43 credenciais

No commit auditado (`f0c1fb8f87e573abf7cafa295662495fd950896c`, HEAD do PR #600),
`grep -o -i 'password\|secret' .github/workflows/ci.yml | wc -l` = **43** (36× `password` +
7× `secret`). O scanner casa **nomes de token**, não valores. Classificação exaustiva dos 43:

| Classe | Tokens | n | O que é |
| --- | --- | --- | --- |
| A — valor gerado por run, referenciado por nome | `PGPASSWORD_CI` (7), `PGPASSWORD` (4), `SEED_DEV_PASSWORD` (1), `BETTER_AUTH_SECRET` exportado (1) | 13 | `scripts/ci/start-postgres.sh` gera `password="$(openssl rand -hex 24)"`, mascara (`::add-mask::`) e exporta só via `GITHUB_ENV`; `seed_pass="$(openssl rand -hex 16)"` e `BETTER_AUTH_SECRET="$(openssl rand -hex 32)"` idem. Nenhum valor no ficheiro. |
| B — só o nome da variável/parâmetro | `owner_password`/`api_password`/`relay_password` (4×3), `POSTGRES_PASSWORD`, `POSTGRES_OWNER_PASSWORD`, `POSTGRES_API_PASSWORD`, `ANALYTICS_DB_PASSWORD`, `ANALYTICS_APP_SECRET`, `BETTER_AUTH_SECRET` no loop (1 cada) | 18 | `-v owner_password="$owner_pass"` (o valor vem de `openssl rand -hex 24` mascarado no mesmo step) e a lista `for var in POSTGRES_PASSWORD …` da job `containers`, cujos valores são `openssl rand -hex 32` por run. |
| C — prosa/comentários/caminhos | `password` solto (7), `secrets` (4) | 11 | Comentários ("random per-run password"), nome de step ("Scan agent runtime for secrets") e paths `infra/mqtt/secrets/…`. Não são credenciais. |
| D — literal único | `GMAIL_APP_PASSWORD=ci-not-used` (1) | 1 | Job `demo-seed`, linha 320 no commit auditado (507 hoje). Placeholder não-funcional para `bot@gmail.test`: o seed nunca envia correio; só precisa de valor não-vazio em dev (`apps/api/src/env.ts`, `auth/email-sender.ts`). É o único literal que casa a regra. |

Total: 13 + 18 + 11 + 1 = **43**, conferido contra a contagem por token no commit auditado.
A contagem atual na `main` é 50 tokens (41 `password` + 9 `secret`): +7 desde a auditoria,
todos da mesma natureza (`auth_password`×4 e `POSTGRES_AUTH_PASSWORD` da job `containers`,
ambos gerados com `openssl rand -hex 24/32`; comentários e path `secrets/tls/ca.crt`).
**Nenhum literal novo foi introduzido.**

Histórico confirma que o desenho já é "sem literal": `ebb5821e` ("stop committing a literal
Postgres password in workflows") e `d30a0dbd` (#495, password aleatório por run) removeram os
literais antigos (ex.: `gestiaph-ci-ephemeral`, ainda citado como atual em
`docs/specs/infra-ci-deploy.md` critério 6/INF-7 — referência desactualizada a corrigir nesse
ficheiro, fora do âmbito desta ADR).

## Decisão (proposta — assinatura do CISO pendente)

1. **Exceção documentada para as classes A, B e C.** São falsos positivos por construção:
   o scanner casa o nome do token, e todos os valores são gerados por run com
   `openssl rand`, mascarados (`::add-mask::`) e exportados apenas para steps posteriores
   do mesmo job em runner efémero descartável. Esta ADR é a evidência da exceção; em cada
   PR futuro que toque `ci.yml`, colar o link desta ADR no comentário do ECC em vez de
   silenciar o check. Não se cria supressão cega / baseline no scanner.
2. **Remediação da classe D (único literal).** Substituir `GMAIL_APP_PASSWORD=ci-not-used`
   por valor gerado e mascarado por run, igual ao padrão de `SEED_DEV_PASSWORD` no mesmo
   step — diff proposto, **não aplicado** por esta auditoria (não editar segredos de
   `ci.yml` sem a decisão):

```diff
-          export GMAIL_USER=bot@gmail.test GMAIL_APP_PASSWORD=ci-not-used EMAIL_FROM="GestiaPH bot@gmail.test">
+          gmail_pass="$(openssl rand -hex 16)"
+          echo "::add-mask::$gmail_pass"
+          export GMAIL_USER=bot@gmail.test GMAIL_APP_PASSWORD="$gmail_pass" EMAIL_FROM="GestiaPH 
bot@gmail.test">
```

3. **Sem supressão global.** O gate `gitleaks`/`security.yml` (baseado em valores) continua a ser o scanner autoritativo de segredos commitados; o ECC (baseado em nomes) fica como sinal ruidoso cuja evidência é esta ADR. Qualquer literal futuro nas classes A–C reabre a exceção.

### Riscos residuais aceitos (não são findings de literal)

- `PGPASSWORD_CI` e as URLs montadas vivem em `GITHUB_ENV` do job: visíveis a steps posteriores do mesmo runner efémero — por desenho, todos no mesmo job descartável.
- `psql -v owner_password=…` expõe o valor em argv durante o step, apenas no runner efémero local ao job. Aceito em CI; proibido replicar fora de CI.

### Verificação após aplicar o item 2

```sh
grep -nE '(export )?[A-Z_]*PASSWORD[A-Z_]*=[A-Za-z0-9]' .github/workflows/ci.yml
# esperado: vazio (nenhum literal; só "$var" e "$(openssl rand …)")
grep -c 'ci-not-used' .github/workflows/ci.yml   # esperado: 0
bun run docs:check
```

ECC continuará a reportar as classes A–C (casa nomes); a resposta no PR é o link para esta ADR, não uma supressão.

## Consequências

- Boa: os 43 findings ficam explicados token a token (13 A + 18 B + 11 C + 1 D); o único literal sai do ficheiro; nenhum segredo real foi exposto (todos os valores reais são gerados por run, mascarados, em runner descartável).
- Custo: o ECC seguirá falhando em PRs que toquem `ci.yml` enquanto casar nomes — mitigado com esta evidência linkável, sem silenciar o scanner.
- Reversível: a exceção cai se qualquer valor real for commitado nas classes A–C.

## Rastreabilidade

- Issue: #669 (decisão CISO pedida; owner SRE). PR auditado: #600 (commit `f0c1fb8`).
- Ficheiros: `.github/workflows/ci.yml`, `scripts/ci/start-postgres.sh` (geração de `PGPASSWORD_CI`), `apps/api/src/env.ts` e `apps/api/src/auth/email-sender.ts` (consumo de `GMAIL_APP_PASSWORD`).
- Scanners existentes: `.github/workflows/security.yml` (gitleaks no subtree agent-runtime; semgrep `p/secrets`), `.gitleaks.toml`.
- Relacionados: ADR-054 (custódia de chave — mesmo padrão "CISO antes de produção"); `docs/specs/infra-ci-deploy.md` INF-7/critério 6 (referência a literal antigo já removido em `ebb5821e`/`d30a0dbd` — atualizar nesse ficheiro).