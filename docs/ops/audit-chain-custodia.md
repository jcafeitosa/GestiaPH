# Cadeia de auditoria (M34-1): chave e checkpoints

Variáveis da API para a cadeia de auditoria por copropiedad. Regras gerais de custódia: [gestión de secretos](gestion-de-secretos.md).

| Variável | Valor | Onde fica |
| --- | --- | --- |
| `AUDIT_CHAIN_HMAC_KEY_FILE` | Caminho do ficheiro com a chave (base64, 32+ bytes) | Montagem do secret store do ambiente (produção). Nunca no banco, nunca em log, nunca em variável de ambiente. |
| `AUDIT_CHAIN_HMAC_KEY` | 32+ bytes aleatórios, base64 | `.env` local (só dev/test). **Não usar em produção**. |
| `AUDIT_CHECKPOINT_URL` | URL HTTPS do destino WORM | Vazia até o provedor ser escolhido. Sem valor, o agendador fica desligado. |
| `AUDIT_CHECKPOINT_INTERVAL_MIN` | minutos entre checkpoints (padrão 15) | `.env` ou ambiente |

## Gerar a chave (dev)

Na máquina de quem opera, na raiz do repositório:

```sh
# Docker Compose (dev): a chave vai para um ficheiro ignorado pelo git, montado como secret em /run/secrets/audit_chain_hmac_key
mkdir -p secrets && (umask 077 && openssl rand -base64 32 > "secrets/audit_chain_hmac_key")
# API fora do compose, em dev/test: variável de ambiente (a API recusa isto em produção)
printf 'AUDIT_CHAIN_HMAC_KEY=%s\n' "$(openssl rand -base64 32)" >> ".env"
# Para testar leitura de ficheiro (simula produção):
export AUDIT_CHAIN_HMAC_KEY_FILE="$PWD/secrets/audit_chain_hmac_key"
```

O comando não imprime o valor na tela. O `.env` está no `.gitignore`. Confira que a chave não está em nenhum arquivo versionado com `git grep -n AUDIT_CHAIN_HMAC_KEY -- ':!.env.example'`, que deve voltar vazio.

## Produção

- Cada ambiente tem a sua chave. Nunca copie a de produção para outro ambiente.
- A chave **nunca** fica em variável de ambiente. O contêiner monta a chave de um ficheiro do secret store (CISO #633):
  - Secret store (External Secrets, ADR-033) provisiona o ficheiro no caminho configurado em `AUDIT_CHAIN_HMAC_KEY_FILE`.
  - O contêiner monta esse ficheiro (ex.: `/run/secrets/audit-chain-hmac-key`).
  - A API lê `AUDIT_CHAIN_HMAC_KEY_FILE` no boot (síncrono, antes de `listen`).
- Cada ambiente tem a sua chave. Nunca copie a de produção para outro ambiente.
- Mantenha uma segunda cópia da chave em cofre separado do backup do banco. Se a chave e o backup forem juntos, a cadeia perde o valor de prova.
- Rotação: a chave assina checkpoints. Trocá-la sem guardar a antiga quebra a verificação de checkpoints antigos. Trate como mudança de esquema, com a chave antiga mantida para leitura.

## Destino dos checkpoints

Pendente de decisão do Julio sobre o provedor WORM (retenção ou object lock, HTTPS). Enquanto isso:

- `AUDIT_CHECKPOINT_URL` fica vazia e o agendador desligado.
- A cadeia continua funcionando sem âncora externa. Essa é a lacuna que o destino WORM fecha.

## Verificação

- Em produção (`APP_ENV=production`, ou sem `APP_ENV`/`NODE_ENV` definidos, que falha fechado) a API recusa carregar a chave se `AUDIT_CHAIN_HMAC_KEY` estiver definida (`audit_chain_key_env_forbidden`, mesmo com o ficheiro também definido) ou se `AUDIT_CHAIN_HMAC_KEY_FILE` faltar (`audit_chain_key_missing`). A mensagem cita só os nomes das variáveis, nunca o valor. Em development/test o fallback por variável continua aceito.
- O `compose.yaml` não injeta mais `AUDIT_CHAIN_HMAC_KEY`: monta o secret `audit_chain_hmac_key` (ficheiro `AUDIT_CHAIN_HMAC_KEY_SECRET_FILE`, padrão `./secrets/audit_chain_hmac_key`) e define `AUDIT_CHAIN_HMAC_KEY_FILE=/run/secrets/audit_chain_hmac_key`. Crie o ficheiro antes de `docker compose up`.
- A API recusa iniciar a cadeia sem chave (`audit_chain_key_missing`). Com chave curta, recusa com `audit_chain_key_short`.
- Os testes de `audit-log-db.test.ts` usam chaves geradas no teste. Nenhum teste lê a chave do ambiente.

## Condições do CISO para produção (#633)

1. **Rotação com `key_id`:** cada entrada do chain / checkpoint guarda o `key_id` da chave que a assinou, de forma que rotação mantém checkpoints antigos verificáveis (ADR-054). A verificação recebe um keyring (chave atual + anteriores) e usa, para cada linha e checkpoint, a chave indicada pelo seu `key_id`; sem a chave antiga no keyring, a verificação falha fechada.
2. **Montar a chave de um arquivo:** `AUDIT_CHAIN_HMAC_KEY` nunca fica em variável de ambiente. O contêiner monta a chave de um ficheiro do secret store, para não aparecer em listas de processos nem em `docker inspect` / `kubectl exec`. O código lê os bytes do ficheiro configurado em `AUDIT_CHAIN_HMAC_KEY_FILE` (fallback: `AUDIT_CHAIN_HMAC_KEY` só em dev local).
3. **Procedimento de perda:** se a chave for comprometida ou perdida, decide o CISO com o SRE de guardia. A cadeia é re-inicializada com uma nova chave e um **break gravado** na cadeia (checkpoint de ruptura assinado com a chave antiga quando ainda disponível, então nova âncora), para que a verificação nunca aceite uma reescrita silenciosa como rotação.
4. **Quoting seguro do `printf`:** o caminho e o valor da chave são sempre passados entre aspas duplas (`>> ".env"`), de forma que espaços ou caracteres especiais no caminho não quebrem o comando nem exponham o valor na linha de comando.

## Política de egress do sink de checkpoint (#635)

O guard `assertSafeCheckpointUrl` valida apenas o texto da URL: `https`, porta default 443, sem credenciais, sem IP/literal privado nem nomes internos. Ele **não resolve DNS**: um nome público que resolva para IP privado passa no check e o sink conectaria a endereço privado (SSRF por rebinding ou DNS malicioso).

Fechar a lacuna na política de egress do ambiente da API, não no código da API (sem código de rede novo em `apps/api`):

- Bloquear, no egress do processo da API (NetworkPolicy do cluster / proxy de saída), os intervalos privados RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local (`169.254.0.0/16` incluindo metadata `169.254.169.254`), CGNAT (`100.64.0.0/10`), multicast/reservados e endereços de metadata de nuvem (AWS `169.254.169.254`, GCP/Azure metadata). **Implementado** na regra `allow-api-checkpoint-egress` de `infra/deploy/base/network-policy.yaml`: egress TCP/443 do pod da API para `0.0.0.0/0` com `except` em `0.0.0.0/8`, RFC1918, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `192.0.0.0/24`, `198.18.0.0/15`, TEST-NETs e `224.0.0.0/4`/`240.0.0.0/4`. Um nome público que resolva para qualquer faixa exceptada não tem rota (a conexão morre na NetworkPolicy); egress IPv6 segue negado pelo default-deny. Na sobreposição local-staging a regra vem da base via kustomize; em cluster com CNI que ignore `except`, aplicar o equivalente no proxy de saída do ambiente antes de habilitar a URL.
- Bloquear redirecionamentos no sink: **confirmado** — `httpCheckpointSink` usa `redirect: "error"` (`apps/api/src/modules/compliance/audit-log.ts`), então um 3xx do destino levanta erro em vez de seguir para um endereço interno. Antes de habilitar `AUDIT_CHECKPOINT_URL` em produção, reconfirmar com o destino escolhido que ele responde 2xx direto, sem redirect.
- `AUDIT_CHECKPOINT_URL` continua vazia até o provedor WORM ser escolhido (pendente de decisão do Julio). Enquanto isso, o agendador fica desligado.
- Pendentes ainda: escolha do destino WORM e provisionamento de `AUDIT_CHAIN_HMAC_KEY` pelo secret store (não o banco) — veja #633.
