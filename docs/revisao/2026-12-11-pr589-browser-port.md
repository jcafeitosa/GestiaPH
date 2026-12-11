# Revisão crítica — PR #589 (browser port do runtime de agentes)

Branch: `feat/agent-runtime-browser-port` (base `feat/agent-runtime-headless`). Revisor: crítico independente. Nenhum código foi alterado.

## Veredito: COM CONDIÇÕES

Pode ser integrado na branch de base **somente porque a porta não está ligada a nada** (ver achado 7). A guarda de segurança é fraca demais para qualquer ligação à rota pública ou a agentes reais. As condições C1 a C5 abaixo devem ser cumpridas **antes** de qualquer wiring.

## Achados

### Condições para o wiring

1. **C1 — Não há allow-list de URL, apenas filtro de esquema.** `apps/agent-runtime/adapters/browser/port.ts:52-70`. `assertAllowedUrl` aceita qualquer `http(s)`: `http://169.254.169.254/`, `http://localhost:...`, IPs privados, serviços internos (Postgres admin, Redis, MQTT, API interna). Bloqueia `file:`/`javascript:`/`data:`, mas falta lista de hosts permitidos (ou, no mínimo, bloqueio de loopback/link-local/RFC1918 com resolução de DNS).
2. **C2 — A guarda só roda no ponto de entrada; redirects e navegação iniciada pela página escapam.** `playwright-browser.ts:31,39,45,46`. `page.goto` segue redirects 30x para qualquer destino (inclusive internos) e a página pode navegar sozinha (`location=`, links clicados via `click`, `window.open`). Nenhum `context.route` ou listener de navegação reaplica `assertAllowedUrl`. A guarda é contornável por um redirect em site de terceiro.
3. **C3 — Não há limites de navegação.** Nenhum limite de abas abertas, de navegações por sessão, de tempo total ou de tamanho de resposta; `page.goto` usa só o timeout padrão do Playwright (30 s). Cada `openTab` cria um `newContext` (`playwright-browser.ts:34`) sem teto. Se `goto` falhar após o registro (`:37-39`), a aba fica registrada e o contexto vaza.
4. **C4 — Seletores NÃO são só CSS.** `playwright-browser.ts:65,70`. `page.locator(selector)` aceita `text=`, `xpath=`, `//...` (vira XPath automaticamente), `role=`, `internal:*`, `>>` encadeado e pseudo-classes do Playwright (`:has-text`, `:text`). O contrato em `port.ts:26-29` diz "CSS selector", mas nada o impõe (nem prefixo `css=`, nem validação).
5. **C5 — Downloads e permissões do contexto não foram endurecidos.** `playwright-browser.ts:34`. `browser.newContext()` sem opções: `acceptDownloads` fica `true` (padrão do Playwright), sem `permissions` explícitas, sem `serviceWorkers: "block"`. Um agente pode provocar download para o disco do host.

### Menores e observações

6. **`--no-sandbox` está restrito, com ressalvas.** `playwright-browser.ts:97-102`: o flag só entra quando `options.executablePath === undefined` **e** `existsSync("/opt/pw-browsers/chromium")`. Com `executablePath` explícito ou `null` (Chromium empacotado), não entra. Ressalva 1: o gatilho é só a existência de um caminho fixo, sem variável de ambiente ou confirmação de que é o binário controlado. Ressalva 2: o layout usual do Playwright é `chromium-<rev>/chrome-linux/chrome`, então o caminho fixo pode ser um diretório e nunca funcionar como executável (não verificado).
7. **Não ligado à rota pública: confirmado.** `apps/agent-runtime/src/headless.ts` não consta no diff (`/browser*` continua respondendo 503, linhas 11-15) e nenhum arquivo fora de `adapters/browser/` importa `port.ts` ou `playwright-browser.ts` (o único resultado do grep foi `upstream/.../browser-port.ts`, outro módulo, sem relação).
8. **Limite de snapshot limita a saída, não a leitura.** `playwright-browser.ts:53,59`: o `innerText` do body inteiro é lido e só depois cortado em 20 000 caracteres. `title` e `url` não têm limite. O `.catch(() => "")` devolve texto vazio sem sinalizar falha. O corte pode partir um par substituto UTF-16.
9. **Dependência.** `playwright` pinado em `1.66.0` (`package.json`) e linha no `docs/engineering/stack-catalog.md:119`, conforme a política de stack. O `bun install` informou `Blocked 1 postinstall`, ou seja, nenhum navegador é baixado: coerente com o uso do Chromium pré-instalado, mas convém documentar.

### Os testes podem passar pelo motivo errado? Sim

- `port.test.ts:23-90` define um `FakeBrowserPort` e `port.test.ts:92-181` testa **o próprio fake**. `PlaywrightBrowserPort` não é importado nem exercitado: nenhuma linha de `playwright-browser.ts` tem cobertura. Os 10 testes de "contrato" provam só que o fake se comporta como foi escrito (ex.: `selector in tab.inputs` simula "CSS", sem relação com o Playwright).
- O único teste com valor real é `assertAllowedUrl` (`port.test.ts:183-199`, 9 casos). Cobre os esquemas bloqueados, mas **não** hosts internos (C1), redirects (C2), `ftp:`/`blob:`/`ws:` nem URLs com credenciais.
- Nada testa a lógica de `--no-sandbox` (`ensureBrowser`), o corte de 20 000 caracteres, a limpeza em `closeTab`/`close`.
- Conclusão: o PR afirma um contrato de segurança que a suíte não verifica no código real.

## Resultados dos testes (executados por mim)

Comando 1: `cd apps/agent-runtime && bun install --frozen-lockfile`

```
bun install v1.4.5 (a7733435c)
warn: ignoring "patchedDependencies" in workspace package, move it to the root package.json
   at .../apps/agent-runtime/upstream/package.json:842:3
warn: Slow filesystem detected. ...
+ playwright@1.66.0

910 packages installed [6.39s]

Blocked 1 postinstall. Run `bun pm untrusted` for details.
```

Comando 2 (na raiz do repositório): `bun test apps/agent-runtime/adapters/browser`

```
bun test v1.4.5 (a7733435c)

 19 pass
 0 fail
 31 expect() calls
Ran 19 tests across 1 file. [75.00ms]
```

## O que NÃO foi verificado

- Nenhum navegador real foi executado: `/opt/pw-browsers` não existe nesta máquina e o postinstall do playwright foi bloqueado. O comportamento de `PlaywrightBrowserPort` (goto, redirects, locator, download, screenshot, `--no-sandbox`) foi avaliado só por leitura de código e conhecimento da API.
- Não confirmei contra a documentação oficial do Playwright 1.66 os motores de seletor e o padrão de `acceptDownloads`; C4/C5 seguem o comportamento documentado de versões anteriores.
- Não rodei `bun run verify`, lint, typecheck nem o CI do PR.
- Não verifiquei o layout real de `/opt/pw-browsers` no ambiente controlado.

## Condições para aprovar o wiring

C1 allow-list de hosts ou bloqueio de redes internas com resolução de DNS; C2 reaplicar a guarda em todo request de navegação (`context.route`) e nos redirects; C3 limites de abas, navegações, tempo e memória, com limpeza em falha de `goto`; C4 impor CSS-only (prefixar `css=` e rejeitar `>>`, `xpath`, `text=`, `//`) com testes; C5 `acceptDownloads: false` e contexto restrito; e testes que exercitem `PlaywrightBrowserPort` de verdade (integração com navegador ou mock do módulo `playwright` verificando argumentos de launch e chamadas).
