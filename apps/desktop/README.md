# @gestiaph/desktop

Casca desktop do GestiaPH em Electron. É uma **extensão** da plataforma: adiciona apenas capacidades locais e usa as contas da plataforma web. Não é uma segunda aplicação com login, banco ou regras de negócio próprios.

Referências: [ADR-014](../../docs/architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md) (cliente desktop integrado) e [ADR-026](../../docs/architecture/adr/ADR-026-openbot-modulo-monorepo-runtime-online.md) (desktop como cliente do runtime).

## Modelo de extensão

- **Renderer = plataforma.** A janela carrega somente a origem definida em `GESTIAPH_WEB_URL`. Qualquer outra navegação, redirecionamento, janela nova ou webview é bloqueado (`src/main.ts`, `src/policy.ts`).
- **Sem bridge por padrão.** `src/preload.ts` não expõe nenhuma API. Cada capacidade local (por exemplo, acesso a arquivos ou notificações do sistema) entra uma a uma, com nota de risco, registro de auditoria, API tipada via `contextBridge` e teste.
- **Dado de negócio não fica no desktop.** A fonte de verdade é a API (ADR-001). O desktop renderiza a interface e sincroniza estado com o runtime.
- **CSP restrita.** Respostas da origem da plataforma recebem `Content-Security-Policy` (`src/csp.ts`): só a origem de `GESTIAPH_WEB_URL` é fonte remota, sem `unsafe-eval` e sem `unsafe-inline` em scripts. Um `<meta>` é usado somente como fallback. Configuração inválida resulta em política que não carrega nada.
- **Subframes com a mesma regra.** Navegação em iframe para outra origem é bloqueada (`will-frame-navigate`).
- **Permissões de dispositivo negadas.** Câmera, microfone, geolocalização e notificações são recusadas até existir uma capacidade aprovada.

## Modos de alto risco: desligados por padrão

| Modo | Estado | Motivo |
| --- | --- | --- |
| `danger-full-access` do runtime | desligado | ADR-026 §7: desligado no runtime e no desktop |
| Computer Use no cliente | fora do cliente | execução só no contêiner do servidor (ADR-023, M40 D-O2) |
| Remote desktop | fora do escopo | M40, seção "Não entra" |
| `nodeIntegration` | `false` | renderer não acessa Node |
| Sandbox e `contextIsolation` | `true` | isolamento do renderer |
| `webviewTag` e novas janelas | bloqueados | evita abrir conteúdo fora da origem |

## Configuração

`GESTIAPH_WEB_URL` é obrigatória e não tem valor padrão. O valor precisa ser uma URL absoluta:

- `https://...` para ambientes reais;
- `http://` somente em loopback (`localhost`, `127.0.0.1`, `[::1]`), para desenvolvimento;
- sem credenciais embutidas.

Se a variável for inválida, a aplicação mostra uma mensagem em espanhol e encerra.

## Scripts

```bash
bun install          # dentro de apps/desktop (pacote fora dos workspaces raiz)
bun test             # testes da política de navegação
bun run typecheck    # tsc --noEmit
bun run build        # emite dist/ em CommonJS (o preload precisa ser CJS no sandbox)
bun run start        # abre o Electron (requer o binário baixado pelo install)
```

O install usa o binário do Electron. Em CI e neste scaffold, o binário não é baixado (`ELECTRON_SKIP_BINARY_DOWNLOAD=1`) e a aplicação não é iniciada: não há display.

## Versões

- Electron pinado em `45.7.0` (última estável em `npm view electron version`, verificada na criação do pacote). Atualizações são feitas com `bun add -E electron@<versão>` e registro no catálogo de stack.
- Este pacote fica fora dos workspaces raiz (`"!apps/desktop"` em `package.json`), igual a `apps/agent-runtime`. Assim o `bun.lock` da raiz não muda, e o lock deste pacote fica em `apps/desktop/bun.lock`.

## Estado

**Feito neste scaffold:** casca com janela endurecida, política de navegação testada, preload vazio, build em CommonJS.

**Não feito (pendente):**

- Mover o código Electron do fork (`src/main`, `src/preload`, `src/renderer` em `apps/agent-runtime/upstream/`). Esse código continua no upstream, que não é editado aqui.
- Capacidades locais de qualquer tipo.
- Login com a sessão da plataforma. Hoje o desktop depende só de a janela carregar o web app.
- Assinatura de build, atualização automática e canal de release (G-DESKTOP-CLIENT, M40).
- Revisão de CSP com o web app: a política não permite `style` inline nem conexões `wss://`. Se a plataforma precisar delas, a mudança é uma decisão de segurança do CISO.
- Revisão de segurança do CISO antes do merge (contextIsolation, sandbox, CSP, allowlist de IPC, auto-update assinado).

Decisão D-1 (Electron, revogável, 2026-12-11) registrada em M40. Tauri fica fora por enquanto.
