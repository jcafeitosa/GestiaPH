# Revisão crítica — PR 590 (ponte NATS e cliente da API do agent-runtime)

Branch: `feat/agent-runtime-nats-bridge`, base `feat/agent-runtime-headless`. Escopo: 6 arquivos em `apps/agent-runtime/adapters/` (+763 linhas).

## Veredito: COM CONDIÇÕES

O isolamento entre organizações no subject NATS está correto e bem testado. O cliente da API está correto nos pontos pedidos (header, UUID v4, Bearer, retry, URL absoluta). Há uma lacuna sem teste e sem defesa: o seguimento de redirecionamentos. Ela precisa de correção, ou de uma decisão registrada, antes de o cliente ser usado contra um host real.

## Resultado dos testes (executado na raiz do repositório)

```
$ bun test apps/agent-runtime/adapters
bun test v1.4.5 (a7733435c)

 42 pass
 0 fail
 139 expect() calls
Ran 42 tests across 3 files. [41.00ms]
```

## Isolamento por organização (subjects)

Sem achados bloqueantes.

- `nats/subjects.ts:10` — o padrão `^[A-Za-z0-9_-]{1,64}$` não aceita ponto, `*`, `>`, espaço, vazio nem acima de 64 caracteres. No JavaScript, `$` sem a flag `m` não aceita newline final, então `"abc\n"` é rejeitado (verificado por leitura do padrão; os testes só cobrem `"a\nb"`).
- `nats/subjects.ts:41-46` — `typeof value !== "string"` rejeita não-string antes do regex.
- `nats/subjects.ts:56-61` — o subject é `org.<id>.agents.<event>`. O `event` vem de lista fechada (`AGENT_EVENTS`, linha 13) e é revalidado em tempo de execução (linha 58). Os pontos de `session.started` são fixos, nunca vêm do chamador. Não há case folding, então ids distintos geram subjects distintos.
- `nats/bridge.ts:46-47` — a organização é parâmetro explícito e nunca é lida do evento. `bridge.ts:62` valida de novo o id no envelope. Subject e envelope não podem divergir.
- `nats/bridge.ts:77-78` — a publicação só ocorre depois do mapeamento. Se o mapeamento falha, nada é publicado (testado em `bridge.test.ts:93`).

Observações menores, não bloqueantes:

- `bridge.ts:49` valida `agentId` só como string não vazia. Ele vai no payload, não no subject, então não afeta o isolamento.
- `bridge.ts:52` — `Date.parse` aceita formatos que não são ISO 8601 (por exemplo `"2020"`). A mensagem de erro diz ISO 8601, mas a validação é mais frouxa.
- O subject aceita qualquer token seguro, não só UUID. Isso é intencional. Vale registrar no ADR-026 que o id usado no subject precisa ser o mesmo id autoritativo que a API usa, senão duas representações do mesmo tenant podem surgir.

## Cliente da API

- `api/client.ts:13,119` — o nome do header é `X-Coproperty-Id`. A API lê `x-coproperty-id` em minúsculas (`apps/api/src/tenant/guard.ts:17,60`), e HTTP compara header sem diferenciar maiúsculas. Correto.
- `api/client.ts:12` — o padrão UUID v4 é idêntico, caractere a caractere, ao de `isUuidV4` em `apps/api/src/tenant/auth-dev.ts:21`. Correto.
- `api/client.ts:135` — o `organizationId` é validado antes de qualquer `fetch`, e não há valor padrão. Correto.
- `api/client.ts:118` — `Authorization: Bearer <token>`. O token é validado em `client.ts:106` (não vazio, sem espaço). Mensagens e códigos de erro não incluem o token nem o corpo da resposta (`client.ts:149,155,166,174`; teste em `client.test.ts:212`).
- `api/client.ts:17,139-140` — o retry vale só para GET, HEAD, PUT e DELETE. POST e PATCH têm uma tentativa. Os testes de POST (`client.test.ts:148,158`) cobrem 503 e erro de rede. Correto.
- `api/client.ts:77-86` — o path precisa começar com um único `/`, não pode começar com `//` nem conter `\`, e a origem final é conferida. Testei fora da suíte: `"/\t/evil.com"` e `"/\n/evil.com"` (que o parser de URL normaliza para `//evil.com`) são rejeitados pela checagem de origem. `"/a@evil.com"` e `"/@evil.com"` ficam em `https://api.x.co/...`. Nenhum desvio encontrado para um host absoluto.

### Achados

1. **Médio — redirecionamento não é controlado.** `api/client.ts:121-125,130` — `init` não define `redirect`, então o padrão é `follow`. A spec do fetch remove `Authorization` em redirect para outra origem, mas **não** remove o header customizado `X-Coproperty-Id`. Um 3xx do servidor (ou de proxy mal configurado) para outro host vaza o id da organização e pode vazar o token, conforme o runtime. A proteção descrita em `client.ts:9` cobre só o path, não o redirect. Não há teste para isso. Correção sugerida: `redirect: "error"` ou `"manual"`, mais um teste que confira `init.redirect`.
2. **Baixo — corpo de respostas 502/503/504 retentadas não é consumido ou cancelado** (`client.ts:158-161`). Em GET repetido pode segurar conexões. Sugestão: `await response.body?.cancel()` antes do `continue`.
3. **Baixo — o timeout não é retentado, por decisão** (`client.ts:148-150`). É seguro, mas deve ser registrado no comentário do cabeçalho.
4. **Baixo — `body` em GET/HEAD.** Nada impede. O fetch lança `TypeError`, que cairia em `network_error` e seria retentado. É erro de uso mascarado como erro de rede.
5. **Baixo — `retryDelayMs * attempt` sem jitter nem teto.** Aceitável com no máximo 3 tentativas.

## Os testes poderiam passar pelo motivo errado?

- Subjects: os testes de rejeição usam `toThrow(UnsafeSubjectTokenError)`, que verifica o tipo do erro, não só "lançou". O teste de "duas organizações" (`subjects.test.ts:66`) e o de prefixo (`:78`) comparam resultados reais. Sem achado de falso positivo.
- Cliente: o `fetch` injetado é um script (`scriptedFetch`) e confere chamadas e `init`. O teste de timeout (`client.test.ts:123`) usa um fetch que escuta o `signal` real, então exercita o `AbortSignal.timeout`. Lacunas: não há teste de redirect (achado 1), de 5xx em PUT/DELETE e de `HEAD`. Os casos de path com tab e newline que verifiquei manualmente não estão na suíte e valem como regressão.
- Bridge: o transporte é um fake. Isso prova o mapeamento e a ordem (nada publicado se inválido), não o comportamento do NATS.

## O que NÃO foi verificado

- **Nenhum NATS real.** Não há conexão, publicação nem assinatura. Autorização por subject no servidor (permissões por conta/usuário) não foi avaliada, e é ela que de fato impede que um cliente assine `org.>`. O builder só garante que o publicador não amplia o subject.
- Não foi executado o cliente contra a API real nem contra o guard (`guard.ts`) ponta a ponta. A comparação foi por leitura do padrão e dos nomes de header.
- Não foi verificado o comportamento de redirect no runtime Bun (se ele remove `X-Coproperty-Id`). O achado 1 se baseia na spec do fetch, sem teste empírico.
- Não foi revisada a integração com `apps/agent-runtime` fora de `adapters/`, nem o ADR-026 além do que os comentários citam.
- Sem revisão de dependências: o PR não adiciona nenhuma.

## Condições para aprovar

1. Tratar o achado 1: definir `redirect` e testar.
2. Registrar em comentário ou ADR a decisão sobre o achado 3 e o vínculo do id do subject com o id autoritativo do tenant.
