# Proxy de saída do navegador dos agentes (browser-egress)

Serviço `browser-egress` no `compose.yaml` (Squid, config em `infra/browser-egress/squid.conf`). Serve ao navegador do agent runtime (port do OpenBot, #589). Não é o `egress` do LiveKit (gravações).

## O que faz

- Só aceita clientes na rede `agents` (`10.250.240.0/24`). Nenhum outro serviço do compose alcança o proxy.
- Recusa todo destino não público, verificado pelo endereço que o próprio proxy resolve e para o qual conecta: RFC1918, loopback, link-local (inclui o metadata `169.254.169.254`), CGNAT (`100.64.0.0/10`), TEST-NET, benchmarking, multicast e reservados; IPv6 literal (recusado pela URL) e IPv4-mapeado.
- Resolve DNS no proxy. O navegador não resolve nomes, o que fecha o DNS rebinding do lado do cliente.
- Só portas 80 e 443. CONNECT só para 443. Sem cache, sem `Via` nem `X-Forwarded-For`.

## Uso pelo navegador

O contêiner do navegador deve estar **somente** na rede `agents`, com IPv6 desligado, e usar `http://browser-egress:3128` como proxy (HTTP e HTTPS, via CONNECT). O proxy não é um controle sozinho: o agent runtime mantém a própria política de hosts (`BROWSER_ALLOWED_HOSTS`).

## Teste de aceitação

Com o Docker ligado e o serviço no ar:

```sh
docker compose up -d browser-egress
scripts/ops/browser-egress-acceptance.sh
```

O script tenta alcançar alvos privados (IPv4, IPv6, mapeados, metadata, nomes que apontam para `localhost`) e exige 403 em todos. Os CONNECTs recusados também precisam aparecer como `TCP_DENIED/403` no log do proxy. Por fim, testa um destino público (`PUBLIC_URL`, padrão `http://example.com/`) e exige 2xx ou 3xx. Use `PUBLIC_URL=` para pular esse último teste sem rede externa.

## Logs

- `access.log` e `cache.log` ficam no volume `browser-egress-logs` (`/var/log/squid`), não no stdout.
- Rotação: quando `access.log` passa de 50 MB, o contêiner roda `squid -k rotate`, checado a cada 5 min. Ficam até 5 arquivos rotacionados.
- `strip_query_terms on`: a query string (que pode ter token) não entra no log.
- O acceptance confere que `/var/log/squid` pertence ao usuário `proxy`. Em aarch64, a falha de permissão foi o que derrubou o contêiner.

## Limites conhecidos

- O Squid ignora as entradas IPv6 da ACL quando o runtime não tem IPv6. Por isso há também uma regra pela URL para IPv6 literal. Um nome cujo AAAA aponte para endereço IPv6 privado continua sendo um risco residual, até que o contêiner rode sem IPv6. Ponto para revisão do CISO.
- Sem allowlist de domínios no proxy. Ela fica na política do agent runtime.
- Desde esta revisão o proxy e a rede `agents` não têm IPv6 (`enable_ipv6: false` e sysctl `disable_ipv6`), então o risco de AAAA privado deixa de existir na rede. Verificar no primeiro `up` no Mac.
- Não validado em Docker nesta sessão (daemon indisponível). Validado com Squid 6.14 local: as regras de negação passaram e a resolução de nomes foi feita pelo próprio Squid. Os passos de `docker compose` precisam rodar no Mac.
- Imagem fixada por digest: `ubuntu/squid:6.13-25.04_beta@sha256:3de2e64f…501b8`. Atualizar só trocando o digest, após revisão.
- O contêiner do navegador (OpenBot) deve ficar só na rede `agents`, com IPv6 desligado. Ainda não existe no compose da main.
