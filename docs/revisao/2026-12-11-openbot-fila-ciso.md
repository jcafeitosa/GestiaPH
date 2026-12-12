# Revisão CISO: fila do OpenBot (#589, #590, #588, #592)

Revisor: CISO (agente). Todos os PRs estão em draft e empilhados sobre `feat/agent-runtime-headless`. Testes não executados nesta passada; os pareceres são de leitura do código.

## #589: browser port e adaptador Playwright. BLOQUEADO até as condições 1 e 2

Verificado: `http`/`https` apenas; credenciais na URL recusadas; a política é allow-list vazia por padrão; IPs e nomes de rede interna são recusados mesmo se estiverem na lista (169.254.169.254, RFC1918, CGNAT, ULA IPv6, IPv4 mapeado, nomes de uma palavra, sufixos `.internal`, `.local`, `.lan`); downloads desativados; a guarda de rota aborta cada requisição fora da política, inclusive redirecionamentos.

1. **P1, bloqueante: DNS rebinding e resolução.** A allow-list compara o nome do host, não o endereço para o qual ele resolve. Um host permitido que resolva para `10.x`, `127.0.0.1` ou `169.254.169.254` passa a checagem, e o Chromium conecta. Confirmado por leitura: não há `lookup` nem checagem de IP no adaptador. Exigido antes do merge, um dos dois:
   - resolver cada host antes da conexão, checar todos os A e AAAA com `isNonPublicHost`, e fixar o IP resolvido (ou repassar a conexão por um proxy que recusa IP não público); ou
   - controle de egresso na rede do container (proxy ou iptables), com teste de aceitação de que `169.254.169.254` não responde ao browser.
   Teste de regressão com resolvedor falso que devolve IP privado para host permitido.
2. **P1, bloqueante: `--no-sandbox` por variável de ambiente.** `BROWSER_NO_SANDBOX=1` remove o sandbox do Chromium. Fica sem efeito em produção: recusar a flag quando `NODE_ENV=production` ou quando o processo não roda em container de CI descartável, e registrar em log quando ativa.
3. **P2: WebSocket e Service Worker.** A guarda usa `context.route`, que cobre requisições HTTP(S). Confirmar com teste que `ws:`/`wss:` para host interno é bloqueado, ou desativar WebSocket no contexto, e que um Service Worker não cria tráfego fora da política.

## #590: NATS subjects, bridge e cliente da API. Aprovado com condições para o transporte real

Verificado: `buildAgentSubject` aceita só token seguro (`[A-Za-z0-9_-]{1,64}`), então um id não abre wildcard nem muda de organização; eventos são lista fechada; o cliente da API tem `redirect: "error"`, valida UUID v4 no `X-Coproperty-Id`, não registra o token em erro, só repete métodos idempotentes e usa timeout.

1. **P1 antes de qualquer conexão real com o NATS: ACL no servidor.** A validação de subject no cliente não é fronteira de isolamento. O agente deve publicar só em `org.<id>.agents.>` da própria organização, e não assinar o barramento inteiro. Exigido: permissões por conta ou usuário no servidor NATS, com teste de aceitação de que uma credencial de A não publica em B. Até lá, o transporte fica desligado.
2. **P2:** teste de que o token do cliente não aparece em nenhuma mensagem de erro ou log, incluindo o caminho `GestiaPHApiError`.
3. **Confirmar no API:** o cabeçalho `X-Coproperty-Id` só vale com membership ativa da sessão ou do token. O cliente não é a verificação.

## #588: SSO adapter, fail-closed. Aprovado com condições

Verificado: tudo que falha vira `null`; cookie ou bearer; bearer precisa de audiência `agent-runtime` e vida de até 15 minutos; revogação passa por `get-session`; contexto precisa de um vínculo ativo; papel desconhecido nega; falha do registro de auditoria nega.

1. **P1: o bearer não é verificado no adaptador.** O próprio arquivo diz que a checagem é de escopo, não de assinatura. Isso é aceitável só se a API valida assinatura, audiência e expiração em `/v1/session/memberships` e `get-session`. Exigido: teste de integração em que um token com audiência e expiração corretas, mas assinatura inválida, é recusado pela API, e o adaptador devolve `null`.
2. **P2: precedência cookie × bearer.** Quando os dois vêm juntos, o código escolhe um. Definir a regra e testar as duas combinações.
3. **P2: tabela `SSO_ROLE_RANK` precisa de aprovação registrada** (o próprio arquivo pede). Um papel que sobe de rank amplia acesso. Aprovação do CTO ou do CEO antes do merge.

## #592: scaffold Electron (apps/desktop). Aprovado com condições para o merge

Verificado: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, `allowRunningInsecureContent: false`; `setWindowOpenHandler` nega; permissões negadas; navegação limitada a `https`, e `http` só para loopback; o preload está vazio, sem bridge exposto.

1. **P2 antes de carregar qualquer tela remota:** política de CSP. O próprio README lista como pendência. Sem CSP, a casca herda o risco de qualquer script da tela remota.
2. **Auto-update não está neste PR.** Quando entrar: atualização assinada, verificação de assinatura antes da instalação, URL fixa no main process (nunca vinda do renderer), e HTTPS apenas. Parecer separado.
3. **Confirmar que nenhum `shell.openExternal` recebe URL não validada.** Na leitura não apareceu, mas vale um teste.
4. **Código Electron do fork** (`src/main`, `src/preload`, `src/renderer` em `upstream/`) entra depois por sync e passa pela revisão de atualização do fork.
