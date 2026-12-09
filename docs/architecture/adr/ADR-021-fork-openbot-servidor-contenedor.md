---
title: ADR-021 — Fork próprio do OpenBot como servidor em contêiner
status: accepted
decision_date: 2026-12-08
supersedes: ADR-014 (somente a exclusão de OpenBot; Orca continua excluído)
amends: ADR-015 (integração plugin segue válida para o agente do fork)
locale: pt-BR
---

# ADR-021: Fork próprio do OpenBot como servidor em contêiner

## Contexto

- ADR-014 (accepted, CEO 2026-12-08) exclui OpenBot e Orca do produto. Cadeia anterior: ADR-011 → ADR-012 → ADR-014.
- Usuário (2026-12-08) pediu um sistema próprio a partir da versão atual do OpenBot, rebrandeado, com um **contêiner novo para subir o servidor do fork**. Escopo do v1 fica para análise posterior. Licença do upstream: **PolyForm Noncommercial 1.0.0** (`LICENSE`, `package.json` `"license": "PolyForm-Noncommercial-1.0.0"`), com licença comercial separada do titular original (`apps/auth-api/src/content/commercial-license.tsx`). O uso comercial do fork exige essa licença comercial. O pedido de licença MIT (2026-12-08) só pode cobrir código escrito pelo GestiaPH, não o código herdado (ver item 8); a divisão ainda não foi decidida.
- Upstream analisado: `nightly-labs/openbot` tag `v0.87.0` (2026-12-08), clone em `/Users/jcafeitosa/orca/projects/gestiaph-openbot` (fora do monorepo; 12.419 arquivos; `src/` tem 2.665 arquivos; `apps/auth-api` tem 1.461).

### Fatos verificados no upstream v0.87.0

- `docker/Dockerfile` **não compila a aplicação**. Usa base `ubuntu:24.04` fixada por digest, copia um `OpenBot.AppImage` pré-construído, extrai com `--appimage-extract` e exige `squashfs-root/resources/hosting/openbot-container`. Roda como usuário `openbot` UID 1000, `HOME=/data`, `VOLUME /data`, `ENTRYPOINT tini -- openbot-container`.
- `docker/compose.yaml`: imagem `ghcr.io/nightly-labs/openbot:latest`, `seccomp=./seccomp.json`, `no-new-privileges`, `shm_size: 1g`, `stop_grace_period: 60s`.
- `scripts/hosting/openbot-container` (bash): exige UID ≠ 0; exige user namespace (`unshare --user`), senão falla pedindo seccomp; sobe Xvfb `:0` 1280x800 e `:1` (tamanho de `OPENBOT_DISPLAY_SIZE`, entre 640x480 e 2576x2576); `dbus-launch`; `gnome-keyring-daemon` com senha em `~/.config/openbot-container/keyring-password`; `OPENBOT_SERVER=1`; watchdog `openbot-hosted-server`; executa `/opt/OpenBot/app/openbot --password-store=gnome-libsecret`.
- Modo: `/opt/OpenBot/hosted/mode` = `container`.
- Modo hospedado upstream (`docs/hosted-servers.md`): cada servidor é um sandbox **boat** por conta, parado após 15 min sem uso. Depende de `apps/auth-api` (Cloudflare Workers + D1) e da conta OpenBot.
- Dependência de conta no **app**, não só no backend: `src/main/central-auth-manager.ts`, `src/main/account-service-access.ts`, `src/main/session-configuration.ts`, `src/main/index.ts`.
- Pacotes de build: `electron-builder` com alvo AppImage (x64, arm64).
- Scripts `remote:*` e `test:remote-*` existem para o serviço remoto (`remote/`, coturn, nginx). Não fazem parte do servidor de contêiner e ficam fora do escopo base.

## Decisão

1. **Repositório separado**: `gestiaph-openbot`, fora do monorepo GestiaPH, com remote `upstream` em `nightly-labs/openbot`. O monorepo não recebe código do upstream.
2. **Artefato**: imagem própria construída a partir de um `Dockerfile` do fork que inclui o AppImage gerado pelo fork (não a imagem `ghcr.io/nightly-labs/openbot`). Nome, registry e organização pendentes.
3. **Implantação**: o monorepo declara o serviço em `compose.yaml` referenciando a imagem por digest, com `seccomp` e `no-new-privileges` como no upstream (o sandbox do Electron depende de user namespaces).
4. **Negócio**: sem Postgres de negócio próprio no contêiner e sem API de negócio paralela. Dados PH passam por `apps/api` (ADR-001, RLS, `X-Coproperty-Id`).
5. **Autenticação**: GestiaPH (Better Auth). O modo de conta OpenBot (`central-auth-manager`, `auth-api`, boat, Stripe) é desativado no fork.
6. **Escopo funcional**: Computer Use, remote desktop, Marketplace, conectores Slack/Discord/Telegram e agentes CLI com acesso total ao host **não** entram no v1 até ADR próprio. Este ADR não autoriza mantê-los.

> **Emenda (ADR-023, 2026-12-09):** exclusão de Computer Use revogada; Computer Use entra no escopo do sistema, executado no contêiner deste fork. Remote desktop, Marketplace, conectores e agentes CLI com acesso total ao host seguem fora.
7. **Regras mantidas de ADR-014/015**: negócio só em `apps/api`; agentes integram por MCP/HTTP (ADR-016) com `coproperty_id` obrigatório em tools mutáveis; Orca continua excluído.
8. **Licença**: o código herdado do upstream permanece sob PolyForm Noncommercial 1.0.0 e o uso comercial exige licença comercial do titular original (upstream; `apps/auth-api`, licenças e planos). Não há base legal para relicenciar esse código como MIT. O código escrito pelo GestiaPH no fork pode ser MIT somente se o fork separar claramente o código próprio do herdado; essa divisão é opção pendente, ainda não decidida. Os avisos legais do fork (`LICENSE`, `NOTICE`, `CLA.md`, `electron-builder.yml`) foram trocados para GestiaPH por decisão do usuário (2026-12-08). O usuário afirmou possuir as confirmações legais para manter o titular GestiaPH; esses documentos ainda não estão referenciados neste ADR. Os componentes GPL-3.0 (Sunshine e Moonlight, `native-runtime.lock.json`) e AGPL-3.0 (trechos do Baileys em `packages/whatsapp`) são mantidos e não são removidos; a distribuição deles junto com o restante exige revisão jurídica antes de GA.

## Consequências

| Positivo | Negativo |
| --- | --- |
| Base de UI e agente de v0.87.0 | Sincronização contínua com upstream (2.665 arquivos em `src/`) |
| Monorepo não herda 12.419 arquivos nem o CI do upstream | Uso comercial do código herdado exige licença comercial do titular original; sem ela o fork não pode ser usado comercialmente |
| Imagem sem cuentas OpenBot | É preciso remover o acoplamento de conta em `src/main` |
| | Não existe pipeline de build do AppImage no monorepo; é preciso criar |

## Riscos

- **Licença do código herdado**: PolyForm Noncommercial 1.0.0 proíbe uso comercial. O GestiaPH é SaaS comercial, então o fork não pode ir a produção sem licença comercial do titular original. Bloqueia GA e uso comercial. Este é o risco mais alto deste ADR e não é mitigado por MIT.
- **Licença de componentes de terceiros**: GPL-3.0 e AGPL-3.0 mantidos. Obrigação de fonte (GPL-3.0) e de rede (AGPL-3.0, quando o servidor é acessado remotamente) precisa de parecer antes de GA.
- **Segurança**: o modo servidor do upstream roda agentes com acesso total ao host; sem remover, o contêiner herda essa superfície.

## Pendente

- Escopo v1 (funções a desativar e a substituir).
- Nome da imagem, registry e organização.
- Licença comercial do titular original do código herdado ou decisão de não usar o código herdado (bloqueia GA).
- Parecer jurídico sobre distribuição de PolyForm NC, GPL-3.0 e AGPL-3.0 junto com código MIT.
