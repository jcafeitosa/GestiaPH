# Upstream: OpenBot fork, absorvido ao monorepo

- Origem: fork local `gestiaph-openbot`, snapshot `d97af05` (branch de backup `backup/openbot-local-2026-12-10`).
- Esta pasta é a base do fork. O código pode ser modificado para integração, correção e atualização. Cada mudança do GestiaPH vai em commit separado, com prefixo `feat(agent-runtime)`, `fix(agent-runtime)` ou `chore(agent-runtime-sync)`, para que a sincronização com o fork continue gerenciável.
- Excluídos da cópia: `apps/auth-api` (conta central Cloudflare, não usada, ADR-026 §5), `remote/`, `docker/` do upstream, `resources/`, `vendor/` da raiz, `apps/mobile/google-services.json` (configuração com chave de cliente), builds, `node_modules`, `.env*`, `.gestiaph/`, `.git`.
- Única alteração de conteúdo em relação ao snapshot: `scripts/notification-summary-e2e.ts`, em commit próprio. O literal `sk-live…` de 40 caracteres e a chave de exemplo foram trocados por marcadores explícitos (`<EXAMPLE_TOKEN_NOT_REAL>`), para que o gitleaks não aponte o conteúdo.
- Varredura: `gitleaks dir` no snapshot achou 145 itens. Triagem: fixtures de teste (vetores do WhatsApp, lock de hashes, ids e strings de exemplo, casos do redator de logs). O único item fora desse padrão foi o literal acima. Nenhuma chave real de provedor encontrada.
- Licença: PolyForm Noncommercial 1.0.0 (ver `LICENSE` e `NOTICE` na raiz do monorepo). Risco registrado, revisão jurídica pendente.
- Este diretório não é workspace do monorepo: `apps/agent-runtime/upstream` não casa com o glob `apps/*`.
