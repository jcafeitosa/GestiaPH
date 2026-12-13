# Upstream: OpenBot fork absorvido ao monorepo

- Origem: fork local `gestiaph-openbot`, snapshot `d97af05` (branch `backup/openbot-local-2026-12-10`). O commit de vendor `7146dac6` não existe nesse repositório e não é base deste candidato.
- Base do candidato: `main` remoto `7b60c92f`. Entrega como patch de conteúdo, sem histórico do fork. Nenhum commit nesta entrega; o Main faz o Git.
- Excluídos da cópia: `apps/auth-api` (ADR-026 §5), `apps/mobile/google-services.json`, `remote/.env.example`, `remote/.env.production`, `.claude/` (`.claude/skills` é link simbólico quebrado para `../.agents/skills`), `node_modules`, builds e `.env*`.
- Ausentes da cópia por marca, pendentes de decisão: arte e ícones do OpenBot em `build/`. Lista exata a registrar após inventário novo.

## Copiados sem marca nesta entrega

- `build/linux/gestiaph.apparmor` (sha256 `a880ff4f…f273`).
- 10 arquivos Swift de `apps/mobile/targets/watch-complication/` (lista em `/tmp/gph-rp-inv/copied-ceo.sha256`).
- `build/entitlements.mac.plist`, `build/entitlements.mac.inherit.plist`, `build/installer.nsh`: presentes; não constam no log de cópia por SHA256. Conferir contra o blob do d97 antes da aprovação.

## Pendente de procedência

- Sete arquivos no candidato sem registro de cópia e fora da lista aprovada: `Buddy.swift`, `ComplicationView.swift`, `GestiaPHComplication.swift`, `ServerIntent.swift`, `WidgetRefresh.swift`, `Info.plist`, `expo-target.config.js`. Existem no d97. Busca por `openbot` sem ocorrências nos 17 arquivos. Decisão de manter ou remover: Main.
- Diferenças de conteúdo em relação ao d97 (13 arquivos listados em `local://1064.log`): `build/icon-production.icns`, `build/icon-production.ico`, `build/macos/tray/tray-template.svg`, `build/macos/tray/trayTemplate.png`, `build/macos/tray/trayTemplate@2x.png`, `bun.lock`, `electron-builder.yml`, `package.json`, `packages/logging/src/redaction.test.ts`, `remote/api/src/ingress-forward.ts`, `scripts/notification-summary-e2e.ts`, `scripts/onepassword-proxy-electron.ts`, `scripts/voice-server-smoke.ts`. A contagem 23 do mesmo log não está reconciliada com 13. Motivo de cada diferença não verificado, exceto `bun.lock` e `package.json`.

## package.json (regra mecânica)

- Regra: remover toda chave de script cujo comando referencie `apps/auth-api`, mais `typecheck:api`. Aplicar a cada sync e registrar cada remoção.
- Chaves removidas: 101. Lista em `/tmp/gph-rp-inv/pkg-remove-final.txt`.
- `test` reescrito para `bun run test:desktop`, não removido.
- Arquivos de script removidos: `android-apk-release.ts`, `deploy-auth-api.ts`, `discord-mobile-release-announcement.ts`, `stripe-flows-e2e.ts`, `stripe-vat-migrate.ts`, `plugin-catalog-e2e.ts`, `app-minimum-version-e2e.ts`, `check-app-minimum-version.ts`, `mobile-ota-release-notes-e2e.ts`, `mobile-release-announcement-e2e.ts`, `mobile-release-steps.ts`, `mobile-release.ts`, `publish-mobile-release.ts`, `mobile-ota-release-notes.ts`.
- Pendente: `scripts/run-development.ts` mantido. Referencia `apps/auth-api` e é chamado por caminho em `scripts/dev-services.ts` e em cinco e2e (`agent-template-page-e2e.ts`, `landing-demo-e2e.ts`, `mcp-sign-in-https-relay-e2e.ts`, `site-locales-e2e.ts`). Remover exige corrigir os chamadores.
- Sete workflows do subtree referenciam `apps/auth-api`. Mantidos por decisão do Main. Inertes aqui. Cobertura confirmada: o `ci.yml` da raiz não os executa; o job `agent-runtime` (`.github/workflows/ci.yml`, linha 151) cobre typecheck, testes focais e gitleaks do subtree.

## Dependências com ressalva

- `patches/solid-recharts@1.0.1.patch`: usa APIs do Solid 1; peer `solid-js ^1.9.0`; lock resolve `solid-js 2.0.5`. Não aprovado sobre solid-js 2.x. Pin para 1.x só com confirmação do Main.
- `solid-recharts@1.0.1` aceito para este PR, com o patch que adapta os imports a solid2 (`dist/solid2.js`, `dist/solid2-web.js`), que é a configuração do próprio upstream. O aviso de peer `^1.9` é conhecido. Uso verificado: `packages/ui/src/chart.tsx`. A validação de que os gráficos funcionam fica no smoke do desktop (alvo 2); se uma tela de gráfico quebrar no lançamento real, a correção vai no PR do desktop.
- `patches/@openpanel%2Freact-native@1.4.4.patch`: `addHeader` aceita Promise; fila offline sem teto. Teto em correção separada, com teste.
- `.agents/skills/openpanel/SKILL.md` cita `apps/auth-api/.env.dev` e `apps/auth-api/.env.production`, caminhos inexistentes neste repositório. O arquivo não contém segredo. Mantido como cópia do upstream, sem edição.

## Varredura

- Gitleaks sobre o subtree sem o delta de triagem: rc 1, 142 achados brutos. Cinco são removidos do código (Stripe ×4 e Codex ×1), restando 137 no `.gitleaksignore`. Com o delta `42ba296f…` (`.gitleaksignore` e `TRIAGE.md`), o scan do subtree dá rc 0, "no leaks found" (`/tmp/gph-gl-subtree-rc0.log`). O rc0 vale para o estado do patch, não para ausência de chave real.
- Assert `A_wal_shrank_before_close`: era um harness fora do repositório. Aceito como não-bloqueio e removido, não reescrito: `wal_checkpoint(PASSIVE)` não trunca o WAL, e a segunda conexão aberta impede o shrink. A garantia válida é o checkpoint 10/10 do final3 (imagem `4736b462`) e os testes `runtime-database` do PR. Não há ocorrência em `apps/agent-runtime`.
- Patch de gitleaks aplicado: delta `42ba296f…` (decisão do Main). O `f3102efd…` é outra cópia, não usada.
- Chaves `AIza…` em `@whiskeysockets/baileys` (`WABinary/constants.ts`, linhas 601 e 20): são constantes públicas do upstream Baileys (chave do cliente web do WhatsApp, embutida em todo cliente), não credenciais GestiaPH. Suprimidas só por fingerprint no `.gitleaksignore`. Um scan do diretório WABinary sem o ignore acusa `gcp-api-key` (rc 1); com o ignore, o subtree dá rc 0.

## Versões do G1

- `package.json`: `koffi` `^3.4.1` para `^3.5.0`; `electron` `^45.6.2` para `^45.7.0`.
- `bun.lock`: 17 chaves de workspace; 0 referências a `auth-api`.

## Mensageria NATS (condição do MessagingCritic)

- Consumo inbound pela plataforma: dedupe pela janela do JetStream mais AiRun. Sem essa dupla proteção, redelivery duplica execução.
- No runtime: receipt idempotente. Repetir a mesma entrega não pode produzir efeito novo.
- Aprovação: delta `/tmp/gph-590-v3-delta.patch` (sha256 `6e4a150ad2f9b66fb96cd49dbf4124bf18bd76f8f076f226c3e58ad2d8e161e8`), conferido pelo Main.


## Workflows do subtree (inertes)

Os workflows em `upstream/.github/workflows/` não rodam neste repositório: o GitHub lê só `.github/workflows/` da raiz. Ficam no subtree sem edição. Nesta entrega nenhum foi removido, inclusive os de release (`release.yml`, `release-android.yml`, `release-ios.yml`, `release-extension.yml`, `release-rollout.yml` e os demais `release-*`). Decisão do Main: mantê-los, inertes, até que o fork tenha pipeline de release próprio.
## Política de sync

Cada atualização do fork: diff contra o snapshot anterior, com atenção a `exec`, `child_process`, `fetch` para hosts novos e leitura de variáveis de ambiente; diff de lockfiles; gitleaks sobre o diff; regra mecânica de `package.json` reaplicada e registrada; registro do novo snapshot aqui.
