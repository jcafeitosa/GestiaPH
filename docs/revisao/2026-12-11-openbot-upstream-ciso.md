# Revisão CISO: escopo dos scanners do fork OpenBot e fix de regex (#124, #116)

Data: 2026-12-11. Revisor: CISO (agente). Status dos achados: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] não se aplica; é revisão técnica.

## Escopo
- PR #124 (commit a13f230e, branch `feat/agent-runtime-upstream`): exclui `apps/agent-runtime/upstream/` de CodeQL e Semgrep e adiciona 2 fingerprints em `.gitleaksignore`.
- PR #116 (commit 733271e6, branch `feat/openbot-import-agent-runtime`): corrige padrões regex apontados pelo CodeQL em `packages/agent-contracts`.

## #124: parecer COM CONDIÇÕES

Verificado:
- `.github/codeql/codeql-config.yml`, `.semgrepignore` e a linha `config-file` em `security.yml` estão corretos e restritos a `apps/agent-runtime/upstream`. O código fora desse caminho continua no escopo.
- `UPSTREAM.md` documenta a origem (snapshot `d97af05`), a triagem de 145 itens do gitleaks e a ausência de chave real.

Condições:
1. **Bloqueante (P1): não deixar o fork sem nenhuma varredura.** O upstream roda no runtime de agentes e é atualizado por sync. Excluir do CodeQL/Semgrep sem outra varredura remove a visibilidade de qualquer regressão do fork. Exigido antes do merge: um job separado, não bloqueante, que rode Semgrep e CodeQL sobre `apps/agent-runtime/upstream/` e publique SARIF, mais `gitleaks` sobre o diff de cada sync.
2. **P2: fingerprints não verificáveis no commit.** Os dois caminhos de `.gitleaksignore` (`packages/whatsapp/vendor/baileys/...`) não existem na árvore de a13f230e. Ou a vendor entra em outro commit da branch, ou as entradas estão obsoletas. Antes do merge, confirmar na árvore final que o caminho existe e que a linha bate. A allowlist deve ser por fingerprint exato, como está escrito.
3. **P2: outras ocorrências `AIza`.** A busca no upstream encontra o padrão também em `apps/mobile/.../chart-view-document.generated.ts`, `packages/logging/src/index.ts` e `packages/logging/src/redaction.test.ts`. A triagem do UPSTREAM.md diz que são fixtures. Confirmar que o `gitleaks` da CI passa sem allowlist adicional, ou registrar cada item no mesmo padrão.

## #116: parecer APROVADO COM UM P2

- SemVer: a nova regex mais a checagem de zeros à esquerda em identificadores numéricos mantém a semântica de SemVer 2.0.0, item 9. Aprovado por leitura.
- Slug de time: o `trimDashes` linear é equivalente ao `^-+|-+$` anterior. Aprovado por leitura.
- **P2 (resource hint):** `RESOURCE_HINT` passou a usar quantificadores limitados (`[^>]{0,2000}`, `[^"'>]{0,500}`). Uma tag `<link>` com atributos maiores que o limite deixa de casar, e o `preconnect`/`prefetch` pode não ser removido pelo sanitizador de visuais de chat. Antes do merge: teste com tag longa que deve continuar sendo neutralizada, ou troca por análise linear em duas etapas com fail-closed.
- Testes não executados nesta revisão.

## Política de sync do upstream (vale a partir de agora)
Cada atualização do fork passa por revisão CISO antes do merge, com:
1. Diff de `apps/agent-runtime/upstream/` contra o snapshot anterior, com foco em `exec`, `child_process`, `fetch` para hosts novos, leitura de env e novos endpoints.
2. Diff de lockfiles e dependências, com scanner de dependências.
3. `gitleaks` sobre o diff, sem allowlist nova sem parecer.
4. Confirmação de que o fork continua sem acesso ao banco da plataforma (decisão 2026-12-10).
5. Registro do novo snapshot em `UPSTREAM.md`.
