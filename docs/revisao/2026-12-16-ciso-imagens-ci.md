# Revisão CISO: pins de imagens da CI (PR #1112)

Revisor: agente crítico (papel CISO), sonnet. Escopo: pins de supply chain introduzidos para tirar as imagens da CI do Docker Hub.

## Verificado
- bun 1.4.5 musl x64 (zip): SHA-256 `9b6bdba1…` confere com o `SHASUMS256.txt` publicado na release `bun-v1.4.5`.
- SeaweedFS 4.58 linux_amd64.tar.gz: SHA-256 `3cb3b788…` reproduzido em dois downloads independentes do GitHub. **Não há checksum publicado conhecido** para a asset; o pin é trust-on-first-use.
- Digests ECR (postgres, eclipse-mosquitto, nats, ubuntu, alpine, nginx-unprivileged) resolvem anonimamente e são usados de forma idêntica em todos os arquivos.
- `requirements.lock` do Semgrep: `semgrep==1.100.0` e `setuptools==75.8.0` com hash; nenhum bloco sem hash.

## Não verificável daqui
- Digests do espelho GHCR (`bun`, `seaweedfs`): produzidos pelo workflow `image-mirror.yml`. Não há atestação verificada fora do run.

## Ajustes aplicados
1. Checagem SHA-256 do zip do bun também dentro do `infra/images/bun/Dockerfile` (antes só no workflow).
2. Procedência do build do BuildKit mantida (sem `--provenance=false`), para que as imagens do espelho carreguem atestação de build.
3. Digests do GHCR re-pinados após o rebuild, com os runs de origem registrados no PR.

## Não aplicados nesta rodada (registrados)
- `compose.yaml` e `infra/deploy/overlays/local-staging/db.yaml` usam `postgres:19@sha256:…` sem prefixo de registry (Docker Hub). Mesmo digest; fica para o ambiente local do Julio, fora da CI.
- SeaweedFS: sem checksum publicado; decisão de confiança (TOFU) registrada. Mitigação futura: build a partir de tag assinada ou checksum fora de banda.
- `apps/web/Dockerfile` faz `apk add --upgrade` a partir de `nginx.org` sem versão nem hash. Fora do escopo desta PR, mas enfraquece o objetivo de reprodutibilidade; abrir issue.
