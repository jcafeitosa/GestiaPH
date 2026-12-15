# Upstream: OpenBot fork, absorvido ao monorepo

- Origem: fork local `gestiaph-openbot`, snapshot `d97af05` (branch de backup `backup/openbot-local-2026-12-10`).
- Esta pasta é a base do fork. O código pode ser modificado para integração, correção e atualização. Cada mudança do GestiaPH vai em commit separado, com prefixo `feat(agent-runtime)`, `fix(agent-runtime)` ou `chore(agent-runtime-sync)`, para que a sincronização com o fork continue gerenciável.
- Excluídos da cópia: `apps/auth-api` (conta central Cloudflare, não usada, ADR-026 §5), `remote/`, `docker/` do upstream, `resources/`, `vendor/` da raiz, `apps/mobile/google-services.json` (configuração com chave de cliente), builds, `node_modules`, `.env*`, `.gestiaph/`, `.git`.
- Declarado no registro de origem como única alteração de conteúdo em relação ao snapshot: `scripts/notification-summary-e2e.ts`. Verificado em `a5103e1`: o script usa o marcador `<EXAMPLE_TOKEN_NOT_REAL>` no lugar do literal de exemplo. A separação em commit próprio não foi verificada nesta base.
- Varredura: o registro de origem cita `gitleaks dir` com 145 itens, triados como fixtures de teste. Não reexecutado nesta base; `gitleaks` não foi rodado no escopo deste ramo.
- Licença do código herdado do upstream: PolyForm Noncommercial 1.0.0 (texto integral em `LICENSE` deste diretório; avisos em `NOTICE`). Risco registrado, revisão jurídica pendente. Escopo detalhado na seção abaixo.
- Este diretório não é workspace do monorepo: `apps/agent-runtime/upstream` não casa com o glob `apps/*`.
- `packages/whatsapp/vendor/` (baileys, 180 arquivos): copiado em commit próprio. Gitleaks sinalizou duas strings `AIza…` em `src/WABinary/constants.ts` (linha 601) e `types/WABinary/constants.d.ts` (linha 20). São entradas do dicionário de tokens do protocolo WhatsApp, constantes públicas do projeto baileys e não credenciais do GestiaPH. Trocar o valor quebraria a codificação do protocolo, então não foi alterado. Decisão pendente do coordenador: allowlist por fingerprint no gitleaks.

## Escopo da licença e procedência

- Código herdado do upstream `nightly-labs/openbot`: segue PolyForm Noncommercial 1.0.0. ADR-021, item 8: não há base legal para relicenciar esse código como MIT, e o uso comercial exige licença comercial do titular original.
- Código escrito pelo GestiaPH no fork: o pedido de licença MIT foi registrado pelo usuário em 2026-12-08 (ADR-021, Contexto). É declaração do titular, não verificada externamente. Pelo ADR-021 item 8, esse código só pode ser MIT depois que o fork separar claramente o código próprio do herdado. Essa separação ainda não foi feita nesta pasta: o pedido está condicionado a ela e não vale como cobertura vigente.
- A `LICENSE` da raiz em `a5103e1` é MIT. Esta pasta tem `LICENSE` PolyForm NC com bloco `Required Notice:` de copyright e contato da GestiaPH. Essa troca de aviso não comprova cessão de titularidade nem relicenciamento do código herdado. Como essas regras se aplicam ao código herdado é questão jurídica pendente; esta seção não a resolve.
- Terceiros incorporados mantêm a licença própria: `packages/whatsapp/vendor/baileys/` (LICENSE do Baileys só existe a partir de `e9806a05`, introduzido por #135; não existe em `a5103e1`), `marketplace/production-catalog/bundles/pstack/` (`LICENSE` e `NOTICE.md`) e o bloco do Blobatar (MIT) no `NOTICE` deste diretório.
- Pendente de confirmação do licenciante: se o titular do upstream autoriza qualquer relicenciamento de trecho herdado. Nenhum documento deste repositório registra essa autorização.
- Pendente de parecer jurídico: distribuição de PolyForm NC, GPL-3.0 e AGPL-3.0 junto com código MIT (ADR-021, Pendente).
- Pin `d97af05`: origem verificada no repositório do fork `gestiaph-openbot` (`/Users/jcafeitosa/orca/projects/gestiaph-openbot`). `refs/heads/backup/openbot-local-2026-12-10^{commit}` resolve para `d97af057850c52b1b8ae4154432018e202f3c8da`. Essa prova é só de procedência do snapshot: não atesta conteúdo nem licença.

## Política de sync (vale a partir de 2026-12-11)

Cada atualização do fork passa por revisão do CISO antes do merge. Parecer: `docs/archive/2026-12/revisao/2026-12-11-openbot-upstream-ciso.md`, arquivado em `c83ff53c`; esse commit não é ancestral de `a5103e1` nem de `main`. Evidência pendente na base: o gate não é removido por este texto.

1. Diff de `apps/agent-runtime/upstream/` contra o snapshot anterior, com foco em `exec`, `child_process`, `fetch` para hosts novos, leitura de variáveis de ambiente e novos endpoints.
2. Diff de lockfiles e dependências, com scanner de dependências.
3. `gitleaks` sobre o diff do sync. Nenhuma allowlist nova sem parecer do CISO. `.gitleaksignore` não existe em `a5103e1`; a allowlist de fingerprints do baileys é decisão pendente do coordenador.
4. Confirmação de que o fork continua sem acesso ao banco da plataforma (decisão de 2026-12-10).
5. Registro do novo snapshot neste arquivo.

Varreduras: `.github/codeql/codeql-config.yml` e `.semgrepignore` excluem este caminho das varreduras de CodeQL e Semgrep bloqueantes. O job `upstream-scan` em `.github/workflows/security.yml` roda CodeQL (`.github/codeql/codeql-upstream-config.yml`) e Semgrep sobre este caminho, publica SARIF e não bloqueia merges.
