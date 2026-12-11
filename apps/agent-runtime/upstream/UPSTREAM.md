# Upstream: OpenBot fork, absorvido ao monorepo

- Origem: fork local `gestiaph-openbot`, snapshot `d97af05` (branch de backup `backup/openbot-local-2026-12-10`).
- Esta pasta é a base do fork. O código pode ser modificado para integração, correção e atualização. Cada mudança do GestiaPH vai em commit separado, com prefixo `feat(agent-runtime)`, `fix(agent-runtime)` ou `chore(agent-runtime-sync)`, para que a sincronização com o fork continue gerenciável.
- Excluídos da cópia: `apps/auth-api` (conta central Cloudflare, não usada, ADR-026 §5), `remote/`, `docker/` do upstream, `resources/`, `vendor/` da raiz, `apps/mobile/google-services.json` (configuração com chave de cliente), builds, `node_modules`, `.env*`, `.gestiaph/`, `.git`.
- Única alteração de conteúdo em relação ao snapshot: `scripts/notification-summary-e2e.ts`, em commit próprio. O literal `sk-live…` de 40 caracteres e a chave de exemplo foram trocados por marcadores explícitos (`<EXAMPLE_TOKEN_NOT_REAL>`), para que o gitleaks não aponte o conteúdo.
- Varredura: `gitleaks dir` no snapshot achou 145 itens. Triagem: fixtures de teste (vetores do WhatsApp, lock de hashes, ids e strings de exemplo, casos do redator de logs). O único item fora desse padrão foi o literal acima. Nenhuma chave real de provedor encontrada.
- Licença: PolyForm Noncommercial 1.0.0 (ver `LICENSE` e `NOTICE` na raiz do monorepo). Risco registrado, revisão jurídica pendente.
- Este diretório não é workspace do monorepo: `apps/agent-runtime/upstream` não casa com o glob `apps/*`.
- `packages/whatsapp/vendor/` (baileys, 180 arquivos): copiado em commit próprio. Gitleaks sinalizou duas strings `AIza…` em `src/WABinary/constants.ts` (linha 601) e `types/WABinary/constants.d.ts` (linha 20). São entradas do dicionário de tokens do protocolo WhatsApp, constantes públicas do projeto baileys e não credenciais do GestiaPH. Trocar o valor quebraria a codificação do protocolo, então não foi alterado. Decisão pendente do coordenador: allowlist por fingerprint no gitleaks.

## Política de sync (vale a partir de 2026-12-11)

Cada atualização do fork passa por revisão do CISO antes do merge. Parecer: `docs/revisao/2026-12-11-openbot-upstream-ciso.md`.

1. Diff de `apps/agent-runtime/upstream/` contra o snapshot anterior, com foco em `exec`, `child_process`, `fetch` para hosts novos, leitura de variáveis de ambiente e novos endpoints.
2. Diff de lockfiles e dependências, com scanner de dependências.
3. `gitleaks` sobre o diff do sync. Nenhuma allowlist nova sem parecer do CISO. As fingerprints atuais ficam em `.gitleaksignore` no ramo do pacote WhatsApp, onde os caminhos existem.
4. Confirmação de que o fork continua sem acesso ao banco da plataforma (decisão de 2026-12-10).
5. Registro do novo snapshot neste arquivo.

Varreduras: CodeQL e Semgrep bloqueantes excluem este caminho (`.github/codeql/codeql-config.yml`, `.semgrepignore`). O job `upstream-scan` em `.github/workflows/security.yml` roda CodeQL e Semgrep sobre este caminho e publica SARIF, sem bloquear.
