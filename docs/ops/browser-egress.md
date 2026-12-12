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

Para validar escrita/rotação sem iniciar a stack nem acessar destinos externos, rode `scripts/ops/browser-egress-logs-acceptance.sh`. Ele executa o mesmo `infra/browser-egress/start.sh` usado pelo Compose em contêineres e volumes próprios, com rede `none`; usa somente uma requisição de loopback para a ACL já coberta pelo teste existente, sem expandir a matriz. A prova força, separadamente, o limiar de cada log, aguarda rotação agendada, verifica a retenção em cinco arquivos por log e provoca falha de rotação para confirmar teardown; não substitui `scripts/ops/browser-egress-acceptance.sh`.

## Logs

- `access.log` e `cache.log` ficam no volume `browser-egress-logs` (`/var/log/squid`), não no stdout; o serviço e o processo de rotação executam como `proxy`.
- `pid_filename /var/log/squid/squid.pid` permite ao comando de controle encontrar o processo Squid sem desativar o PID file.
- O entrypoint compartilhado verifica ambos os logs a cada 5 min e roda `squid -k rotate` quando qualquer um ultrapassa 50 MiB (52.428.800 bytes). `logfile_rotate 5` mantém cinco arquivos rotacionados por log (`.0` a `.4`), além do ativo; 50 MiB é um gatilho, não um teto de tamanho.
- O volume é persistente, mas não define retenção por si só; a retenção é limitada pelo número de arquivos rotacionados acima.
- Em falha de leitura/rotação o entrypoint encerra Squid com erro; não há política de restart automático. Consulte `docker compose logs browser-egress`, preserve o volume e não use `chmod 777` nem remova o volume. Corrija a causa com procedimento operacional controlado, valide com `scripts/ops/browser-egress-logs-acceptance.sh` e só então reinicie manualmente com `docker compose up -d browser-egress`.

## Limites conhecidos

- O Squid ignora as entradas IPv6 da ACL quando o runtime não tem IPv6. Por isso há também uma regra pela URL para IPv6 literal. Um nome cujo AAAA aponte para endereço IPv6 privado continua sendo um risco residual, até que o contêiner rode sem IPv6. Ponto para revisão do CISO.
- Sem allowlist de domínios no proxy. Ela fica na política do agent runtime.
- Desde esta revisão o proxy e a rede `agents` não têm IPv6 (`enable_ipv6: false` e sysctl `disable_ipv6`), então o risco de AAAA privado deixa de existir na rede. Verificar no primeiro `up` no Mac.
- O teste offline de logs `scripts/ops/browser-egress-logs-acceptance.sh` não inicia Compose nem valida egress. O teste de ACL `scripts/ops/browser-egress-acceptance.sh` e o primeiro `docker compose up` continuam sendo validações separadas do serviço completo.
- Imagem fixada por digest: `ubuntu/squid:6.13-25.04_beta@sha256:3de2e64f…501b8`. Atualizar só trocando o digest, após revisão.
- O contêiner do navegador (OpenBot) deve ficar só na rede `agents`, com IPv6 desligado. Ainda não existe no compose da main.
