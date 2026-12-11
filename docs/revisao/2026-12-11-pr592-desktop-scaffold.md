# Revisão crítica: PR #592 (scaffold `apps/desktop`, Electron)

Branch `feat/desktop-scaffold` (revisado em edd87d21; o ponteiro avançou para 4cde9398 durante a revisão, ver item 1), base `feat/agent-runtime-headless` (merge-base f27edfdd). Diff do scaffold: 11 arquivos, 487 linhas, todos em `apps/desktop/`, mais `package.json` (+1 linha) e `docs/engineering/stack-catalog.md` (+1 linha).

## Veredito: COM CONDIÇÕES

O endurecimento do Electron e a política de navegação estão corretos para o escopo de scaffold, os testes passam e o pin do Electron confere. Condições para o merge: (C1) revisão do CISO, exigida pela própria decisão D-1; (C2) CI para o pacote; (C3) registrar a limitação do login social; (C4) fechar subframes/CSP antes de qualquer capacidade no preload. Itens 4 a 7 não bloqueiam o scaffold.

## Resultado dos testes (exato)

Comando, na raiz do worktree do PR: `bun test apps/desktop`

```
bun test v1.4.5 (a7733435c)

 13 pass
 0 fail
 32 expect() calls
Ran 13 tests across 1 file. [32.00ms]
```

## O que está correto

- `apps/desktop/src/main.ts:13-21`: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, `allowRunningInsecureContent: false`, `webviewTag: false`. Todos explícitos, nenhum depende de default.
- `main.ts:35-36`: `will-navigate` e `will-redirect` passam pela mesma política (`checkNavigation`); `main.ts:39`: `setWindowOpenHandler` nega tudo; `main.ts:40`: `will-attach-webview` bloqueado.
- `main.ts:43-46`: permissões de dispositivo negadas (request e check handlers).
- `main.ts:32`: o log da navegação bloqueada registra só o motivo, não a URL.
- `policy.ts:55-74`: compara `URL.origin` (esquema, host, porta). Nega `javascript:`, `file:`, `data:`, `about:`, `blob:` (`unsupported_scheme`), userinfo (inclui `https://app.gestiaph.example@evil.test/`), host com sufixo (`app.gestiaph.example.evil.test`), pai e irmão de domínio, porta diferente e downgrade http. Cobertos em `policy.test.ts:24-76`.
- `policy.ts:24-48`: `GESTIAPH_WEB_URL` obrigatória, sem default, http só em loopback, sem credenciais; falha fecha o app com mensagem es-CO (`main.ts:5-7`, `61-62`).
- `preload.ts:15`: `export {}`, nenhuma chamada a `contextBridge`. Confirmado por leitura: nada exposto.
- Pin: `apps/desktop/package.json:15` `"electron": "45.7.0"` (exato, sem `^`). `npm view electron version` retornou `45.7.0` nesta revisão; `apps/desktop/bun.lock:67` resolve `electron@45.7.0`. Catálogo atualizado (`stack-catalog.md:39`), conforme a política de stacks.
- `package.json` raiz: `"!apps/desktop"` ao lado de `"!apps/agent-runtime"` repete o padrão existente, mantém o `bun.lock` da raiz intacto (o diff não o toca) e evita que `bun install` na raiz baixe o binário do Electron. Correto. Efeito colateral: `apps/desktop` não participa de scripts por workspace.

## Achados

1. **M40 D-1 (Electron versus Tauri).** Quando a revisão começou, D-1 estava `pendente CEO` + CTO e o PR não podia ser mergeado. Durante a revisão a mesma branch recebeu o commit 4cde9398 (`docs/specs/modulos/M40-escritorio.md`), que registra D-1 como `decidido CEO` (2026-12-11, revogável): Electron em `apps/desktop/`, e exige **revisão do CISO antes do merge** (contextIsolation, sandbox, CSP, IPC allowlist, auto-update assinado). Esse registro não passou por mim além da leitura do diff; a confirmação da decisão deve ser do CEO/CTO, não deste parecer. Condição C1: o merge fica condicionado ao parecer do CISO. Observação: CSP, IPC allowlist e auto-update assinado ainda **não existem** neste scaffold (não há IPC; CSP e auto-update constam como pendentes no README), então o parecer do CISO cobrirá, neste PR, apenas contextIsolation e sandbox.
2. **Sem CI para o pacote (C2).** `.github/workflows/ci.yml` não menciona `apps/desktop` (os `bun test` das linhas 130 e 251 não o alcançam; `package.json` raiz também não tem script para ele). Como o pacote está fora dos workspaces, os 13 testes, o `tsc` e o build não rodam em PR algum. Pedir job mínimo (`bun install` com `ELECTRON_SKIP_BINARY_DOWNLOAD=1`, `bun test`, `bun run typecheck`, `bun run build`) ou registrar a lacuna como pendência explícita.
3. **Login social quebra por desenho (C3, `main.ts:28-39`).** O web app tem `apps/web/src/features/auth/social-providers.ts` na base atual. `will-navigate` e `setWindowOpenHandler` negam qualquer origem diferente da plataforma, então redirecionamento para provedor OAuth externo e popups serão bloqueados. É seguro, mas o desktop não conseguirá logar via provedor social. Registrar no README em "Não feito" (hoje só diz "Login com a sessão da plataforma") ou definir allowlist explícita depois.
4. **Subframes não cobertos (C4, `main.ts:35-36`).** `will-navigate` e `will-redirect` guardam o frame principal; navegação de iframes (`will-frame-navigate`) e CSP ficam sem regra. O README já lista "CSP e revisão de iframes de terceiros" como pendente. Aceitável para scaffold; fechar antes de qualquer capacidade no preload.
5. **Origem vem de variável de ambiente (menor, `main.ts:58`).** Qualquer origem https é aceita se `GESTIAPH_WEB_URL` for alterada na máquina do usuário. Em build de produção a origem deveria ser fixada em build ou assinada. Registrar para o item de release e assinatura.
6. **Hardening adicional não aplicado (menor).** Sem Electron Fuses (por exemplo `RunAsNode` e `EnableNodeCliInspectArguments` desligados, `OnlyLoadAppFromAsar`), sem `app.enableSandbox()` global, sem restrição de DevTools. Sem IPC, não há `senderFrame` a validar. Entra junto com empacotamento.
7. **Versões (menor).** `typescript: "^7.0.2"` (`package.json:16`) é faixa, enquanto Electron e `@types/bun` são exatos; o lock fixa o resultado. Alinhar o estilo é opcional.

## O que NÃO foi verificado

- Electron não foi iniciado (instrução da tarefa): comportamento real de `will-redirect`, `setWindowOpenHandler`, permissões e carga do preload em sandbox foi lido no código, não observado. O preload compilado em CJS sob sandbox (README diz ser necessário) também não foi exercitado.
- Não rodei `bun run build` nem `bun run typecheck` em `apps/desktop` (sem `bun install` no pacote, sem binário do Electron); `tsc` sobre `main.ts` não foi comprovado.
- Não auditei `apps/desktop/bun.lock` além da linha do `electron` (sem varredura de CVE da árvore de dependências).
- Não revisei o fork `apps/agent-runtime/upstream/` nem as ADR-014 e ADR-026 além das citações do README.
- A suíte rodada cobre só `policy.ts`; `main.ts` não tem teste (depende de Electron).
- CI remoto não foi consultado. O teste foi rodado em edd87d21; o commit 4cde9398 só altera documentação de M40.
