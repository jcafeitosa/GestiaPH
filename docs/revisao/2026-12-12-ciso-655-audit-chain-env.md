# Revisão CISO: #655 (comentário da chave AUDIT_CHAIN_HMAC_KEY no compose)

- Data: 2026-12-12
- PR: #655, mergeado na main (`6ddde297`). Head revisado: `c09860ed31ecb933b1384ccf9fdbf5ce723979bd`.
- Escopo: `compose.yaml`, uma linha (comentário). Sem mudança de comportamento.
- Relacionado: #626 (parecer em `pulls/626#issuecomment-7628694989`), #597 (M34-1), #633 (condições CISO de custódia), #669 (achados de senha em `ci.yml`).

## Parecer

**Aprovado.** O diff troca só o comentário. Antes, ele dizia que a API recusa chave vazia ao subir. Isso não é verdade na main, porque a API ainda não lê `AUDIT_CHAIN_HMAC_KEY`. O texto novo corrige a afirmação e aponta para o #597.

Verifiquei no head e na main:
- o diff tem uma linha em `compose.yaml`, só comentário;
- nenhuma variável nova, nenhum default alterado, nenhum segredo;
- `AUDIT_CHAIN_HMAC_KEY` segue com default vazio;
- os checks do head `c09860ed` estão todos em success (16 de 16).

## Ponto a acompanhar (P3)

O comentário novo afirma que, com o #597, "uma chave ausente bloqueia o boot só quando `AUDIT_CHECKPOINT_URL` está definida". Isso é comportamento a ser confirmado no código do #597, não no compose. Quando o #597 for revisado, a regra precisa ser checada. Se a condição for outra, o comentário volta a ficar errado. Ação: revisar o #597 contra essa frase.

## Estado dos itens relacionados

- **#633** (custódia da chave, condições CISO antes de produção): issue aberta. Não é PR. As condições do parecer do #626 (key_id na rotação, chave como arquivo montado, procedimento de perda, correção do `printf` no `.env`) seguem pendentes.
- **#669** (achados de senha em `ci.yml` pelo ECC): issue aberta. Não é PR. Decisão CISO ainda não registrada neste arquivo.

## Ações

Nenhuma reversão. Nenhum problema de severidade P0 a P2 neste head. Não abri issue nova para o CTO.

_Revisão de segurança pelo CISO._
