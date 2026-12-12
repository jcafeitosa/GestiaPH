# Cadeia de auditoria (M34-1): chave e checkpoints

Variáveis da API para a cadeia de auditoria por copropiedad. Regras gerais de custódia: [gestión de secretos](gestion-de-secretos.md).

| Variável | Valor | Onde fica |
| --- | --- | --- |
| `AUDIT_CHAIN_HMAC_KEY` | 32+ bytes aleatórios, base64 | `.env` local (dev) ou secret manager do ambiente (prod). Nunca no banco, nunca em log. |
| `AUDIT_CHECKPOINT_URL` | URL HTTPS do destino WORM | Vazia até o provedor ser escolhido. Sem valor, o agendador fica desligado. |
| `AUDIT_CHECKPOINT_INTERVAL_MIN` | minutos entre checkpoints (padrão 15) | `.env` ou ambiente |

## Gerar a chave (dev)

Na máquina de quem opera, na raiz do repositório:

```sh
printf 'AUDIT_CHAIN_HMAC_KEY=%s\n' "$(openssl rand -base64 32)" >> .env
```

O comando não imprime o valor na tela. O `.env` está no `.gitignore`. Confira que a chave não está em nenhum arquivo versionado com `git grep -n AUDIT_CHAIN_HMAC_KEY -- ':!.env.example'`, que deve voltar vazio.

## Produção

- Cada ambiente tem a sua chave. Nunca copie a de produção para outro ambiente.
- A chave vai para o secret manager do ambiente (External Secrets, ADR-033). Não passa por manifesto nem por Argo CD.
- Mantenha uma segunda cópia da chave em cofre separado do backup do banco. Se a chave e o backup forem juntos, a cadeia perde o valor de prova.
- Rotação: a chave assina checkpoints. Trocá-la sem guardar a antiga quebra a verificação de checkpoints antigos. Trate como mudança de esquema, com a chave antiga mantida para leitura.

## Destino dos checkpoints

Pendente de decisão do Julio sobre o provedor WORM (retenção ou object lock, HTTPS). Enquanto isso:

- `AUDIT_CHECKPOINT_URL` fica vazia e o agendador desligado.
- A cadeia continua funcionando sem âncora externa. Essa é a lacuna que o destino WORM fecha.

## Verificação

- A API recusa iniciar a cadeia sem `AUDIT_CHAIN_HMAC_KEY` (`audit_chain_key_missing`). Com chave curta, recusa com `audit_chain_key_short`.
- Os testes de `audit-log-db.test.ts` usam chaves geradas no teste. Nenhum teste lê a chave do ambiente.
