---
title: ADR-054 — Custódia da chave da cadeia de auditoria (M34-1): condições do CISO antes da produção
status: proposed
decision_date: 2026-12-14
decided_by: CISO (proposta), com revisão do SRE e aceite do CEO/Julio. Revogável por Julio.
locale: pt-BR
---

# ADR-054: Custódia da chave da cadeia de auditoria (M34-1) — condições do CISO antes da produção

## Contexto

A cadeia de auditoria por copropriedade (M34-1) assina cada linha com HMAC-SHA256 sobre a chave `AUDIT_CHAIN_HMAC_KEY` (mínimo 32 bytes, base64), que nunca é guardada no banco nem em log (`apps/api/src/modules/compliance/audit-log.ts`, `loadAuditChainKey`). Os checkpoints assinados da cabeça da cadeia são publicados num destino WORM externo (`publishCheckpointOnce`, `httpCheckpointSink`).

O PR #626 (merge 9e047c22) passou o segredo pelo ambiente e gerou a runbook `docs/ops/audit-chain-custodia.md`. Na revisão do CISO, quatro condições ficaram pendentes para produção (#633):

1. Rotação com `key_id`: guarda-se o id da chave com cada entrada/checkpoint, para rotação manter checkpoints antigos verificáveis.
2. Montar a chave de um ficheiro: nunca como variável de ambiente (não aparece em `docker inspect`, `kubectl exec` ou listas de processos).
3. Procedimento documentado de perda: quem decide, como a cadeia é re-inicializada com uma nova chave e como se grava a ruptura.
4. Quoting seguro do `printf` na geração da chave (`>> ".env"`, valor entre aspas).

Bloqueia produção. Não bloqueia desenvolvimento local.

## Decisão

### 1. `key_id` na cadeia e nos checkpoints

Cada entrada de chain guarda `key_id` (identificador da versão da chave que assinou) ao lado de `last_seq` / `last_hash`, e cada checkpoint publicado carrega o `key_id` da chave usada. A verificação de um checkpoint antigo usa a chave indicada pelo seu `key_id`; a chave corrente continua a ser usada para novas assinaturas. A rotação introduz uma nova `key_id`, mantém a antiga para leitura/verificação de checkpoints antigos e trata a troca como mudança de esquema (expand/contract: escrita com a nova, leitura com as duas até não restar dado assinado com a antiga).

Estado: a coluna `key_id` existe (migração 0151) e a verificação aceita um keyring escolhido por `key_id` (`verifyAuditChain`, `verifyCheckpointAgainstTrail`, teste `audit-key-rotation.test.ts`). Carregar as chaves anteriores em produção (configuração de ambiente) ainda não existe; é passo do procedimento de rotação, a decidir pelo CISO.

### 2. A chave é montada de um ficheiro, nunca de variável de ambiente

Em produção o contêiner da API monta `AUDIT_CHAIN_HMAC_KEY` como ficheiro do secret store do ambiente (External Secrets sobre o gestor do provedor, ADR-033). O código lê os bytes do ficheiro apontado por `AUDIT_CHAIN_HMAC_KEY_FILE`. Em desenvolvimento local vale o fallback da variável de ambiente `AUDIT_CHAIN_HMAC_KEY` (`.env`, fora do git).

A variável de ambiente nunca carrega o valor da chave em produção; `docker inspect` / `kubectl exec` / `ps` não expõem o segredo.

### 3. Procedimento de perda ou comprometimento da chave

- Decisor: o CISO, com o SRE de plantão; o dono da conta (Julio) é informado.
- Se a chave for comprometida ou perdida: gerar nova chave, re-inicializar a cadeia com nova âncora e gravar um **checkpoint de ruptura** assinado com a chave antiga (quando ainda disponível) antes de descartá-la, registrando o `key_id` antigo e o novo. A verificação nunca aceita uma reescrita silenciosa como rotação: um checkpoint assinado com a chave antiga após a perda indica que a cadeia não foi re-iniciada corretamente.
- Nunca copiar a chave de produção para outro ambiente; cada ambiente tem a sua chave.
- Backup da chave separado do backup do banco: se viajam juntos, o backup entrega tudo. Cópia da chave em cofre separado, com acesso de duas pessoas e registro de leitura.

### 4. Geração da chave: quoting seguro do `printf`

Na máquina de quem operar, na raiz do repositório:

```sh
printf 'AUDIT_CHAIN_HMAC_KEY=%s\n' "$(openssl rand -base64 32)" >> ".env"
```

O caminho e o valor vão sempre entre aspas duplas, de forma que espaços ou caracteres especiais no caminho não quebrem o comando nem exponham o valor na linha de comando. O comando não imprime o valor na tela; o `.env` está no `.gitignore`. Confirmar com `git grep -n AUDIT_CHAIN_HMAC_KEY -- ':!.env.example'`, que deve voltar vazio.

## Consequências

- Boa: o segredo não aparece em variáveis de ambiente do contêiner, nem em listas de processos; rotação mantém checkpoints antigos verificáveis; perda tem procedimento documentado.
- Custo: a carga das chaves anteriores em produção ainda não tem configuração de ambiente; a rotação em si depende do procedimento do CISO.
- Reversível: nada aqui toca dados existentes; o `.env` local continua valendo para desenvolvimento.

## Rastreabilidade

- Runbook: `docs/ops/audit-chain-custodia.md` (condições #633, política de egress #635, decisão #669).
- Código relacionado: `apps/api/src/modules/compliance/audit-log.ts` (`loadAuditChainKey`, `signCheckpoint`, `verifyCheckpointAgainstTrail`), `checkpoint-scheduler.ts`, `checkpoint-sink-ssrf.test.ts`.
- Migração da cadeia: `0109` (`audit_log_head`, `GRANT SELECT, INSERT, UPDATE TO gestiaph_app`, FORCE RLS).
