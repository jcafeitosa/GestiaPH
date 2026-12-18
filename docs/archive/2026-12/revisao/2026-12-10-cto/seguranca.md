---
title: Revisão CTO 2026-12-10, seguranca (relatório completo)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
---

# Revisão de segurança GestiaPH (main, somente leitura)

Escopo lido: apps/api/src/{app,env,auth,tenant,wompi,payments,livekit,security,integrations,edge,observability}, handlers de modules/* (operations, governance, finance, council, directorio, oncall, wifi, procurement, platform), migrations 0001/0009/0010/0020, infra/mqtt, infra/postgres, compose.yaml, apps/web/nginx.conf, .github/workflows/*.

## Resultado geral

Não encontrei P0 explorável hoje (sem vazamento entre tenants nem fraude em pagamentos no código ativo). Pontos fortes confirmados:

- A identidade do tenant vem da sessão do Better Auth mais a linha de `memberships` lida sob RLS. O cabeçalho `X-Coproperty-Id` nunca é confiado sozinho (tenant/guard.ts:50-65, 34-37; tenant/request-tx.ts).
- Há FORCE RLS em todas as tabelas com `coproperty_id` (migration 0020). O papel de runtime é `gestiaph_app`, e o teste `rls-inventory.test.ts` cobre o inventário de tabelas.
- Funções SECURITY DEFINER têm `SET search_path` (0009, 0010, 0020).
- Um `coproperty_id` inexistente e um sem vínculo respondem igual (403 `forbidden_coproperty`), então não há vazamento de existência. Recursos de outro tenant dão 404 igual ao inexistente (PQRS, wifi, unit na chamada, convite).
- Webhook Wompi: checksum SHA-256 com segredo, comparação em tempo constante, idempotência por checksum recomputado e persistência por função SECURITY DEFINER (wompi/webhook.ts:44-59; payments/wompi-routes.ts:110-121).
- Env fail-closed: sem `APP_ENV` vale produção, dev auth é recusado fora de dev/test, origens https são exigidas (env.ts:443-461, 482-502).
- Convite: token de 256 bits, só o hash é armazenado, e a aceitação exige e-mail verificado igual ao do convite (tenant/invitations.ts:43,140-171).
- `.env`, `secrets/`, `*.pem` estão no .gitignore. Não achei segredos reais versionados.

## Achados

### P0
Nenhum no código ativo. Ver o achado 8 (P1 latente), que vira P0 se a rota for ligada como está.

### P1

**1. Erros brutos vão para o log, com PII e payloads (parâmetros SQL).**
- Onde: apps/api/src/app.ts:205 (`console.error(..., error)`), payments/wompi-routes.ts:137 (`String(error)`) e :50, tenant/invitations.ts:119 (`err` do nodemailer com o destinatário).
- Descrição: erros do Drizzle e do Bun SQL carregam `query` e `params`. Eles podem conter e-mail, nome, documento, hash bcrypt do Wi-Fi e o payload completo do webhook Wompi (e-mail e telefone do pagador). `redactForLog` existe (observability/redact.ts:49) mas nenhum código de produção o usa.
- Correção: passar tudo por `redactForLog` (ou logar só `name`, `code` e `message` sem params) num helper único `logError`. Substituir os 4 pontos acima. Adicionar teste que force um erro de DB e confira que o log não tem PII.

**2. RADIUS do Wi-Fi: sem limite de tentativas e com custo de CPU (bcrypt 12) por requisição.**
- Onde: modules/wifi/radius-handlers.ts:9-23; modules/wifi/radius-authorize.ts:52-80 (hash fictício com cost 12 também em usuário inexistente); credential-password.ts:3.
- Descrição: cada tentativa de login no hotspot dispara um bcrypt cost 12 (~200 ms), mesmo para usuário inexistente. Quem está no alcance do SSID pode fazer brute force por usuário sem bloqueio e esgotar a CPU da API (DoS geral). O segredo compartilhado `RADIUS_REST_SECRET` é único para todos os tenants (radius-handlers.ts:10-14). Quem o obtiver testa credenciais de qualquer coproperty pela URL.
- Correção: limitar por (coproperty, username) e por NAS (por exemplo 5 falhas/5 min, com cooldown), tanto na API quanto com `rlm_rest` mais `rlm_expiration` no FreeRADIUS. Rodar o bcrypt numa fila de concorrência limitada. Usar um segredo por NAS/coproperty. Exigir a chave com 32 ou mais caracteres já no boot (hoje falha silenciosa em radius-secret.ts:29).

**3. Nenhum rate limit nem limite de corpo nas rotas /v1 (só Better Auth tem).**
- Onde: apps/api/src/app.ts:228-398 (nenhum middleware). Textos sem teto: modules/operations/handlers.ts:165-174 (`subject` da PQRS só tem mínimo), :455-464 (`summary`). Webhook Wompi sem auth, sem limite de corpo e com `JSON.stringify` do payload inteiro em `wompi_record_event` (wompi-routes.ts:94, wompi-events.ts:257). `Bun.serve` tem teto padrão de 128 MB (index.ts:11); o nginx só protege a rota proxiada (default 1m, nginx.conf sem `client_max_body_size`).
- Descrição: qualquer residente autenticado pode criar PQRS, incidentes, reservas e alertas em loop, e inflar o banco com textos gigantes. O webhook é um endpoint público de escrita no banco, disparável com POSTs válidos antes do checksum falhar (parse JSON ilimitado).
- Correção: `maxRequestBodySize` explícito (por exemplo 1 MiB, 64 KiB no webhook). Limites de tamanho em `subject` (por exemplo 200) e `summary` (por exemplo 2000). Rate limit por usuário e IP nas rotas de escrita. `limit_req` no nginx para `/v1/webhooks/` e `/v1/internal/`.

**4. Reservas: `unit_id` livre e sem limite de duração (residente reserva em nome de qualquer unidade e trava a área).**
- Onde: modules/operations/handlers.ts:273-298; modules/operations/store.ts:308-363 (`unitId: input.unit_id` sem validação; `reservation.unit_id` é `text` sem FK, migration 0013:42). Não há checagem de duração nem de antecedência máxima.
- Descrição: o comentário em handlers.ts:220 admite que não existe vínculo usuário→unidade. Um residente pode criar reservas `confirmed` (área `auto`) de dias ou anos para qualquer unit_id, bloqueando a área comum para todos. Isso também permite fraude de atribuição.
- Correção: validar `unit_id` contra `unit_membership` do usuário (ou admin/director), impor duração máxima, janela futura e cota de reservas ativas por unidade, e rate limit.

**5. Token de LiveKit `assembly` para qualquer UUID, sem entidade de assembleia.**
- Onde: livekit/handlers.ts:97-101 (o próprio código registra "no assembly table yet"); livekit/rooms.ts:59-68.
- Descrição: qualquer residente ou copropietario do tenant cria/entra em salas `gp:<cop>:assembly:<uuid>` arbitrárias com `canPublishData`. Isso permite spam de dados e sala fantasma, e o consentimento de gravação (recording-handlers.ts:50-52) vale para qualquer string de sala do tenant. O isolamento entre tenants se mantém, pois o room name inclui o `copropertyId` da sessão.
- Correção: só emitir token para assembleia existente, convocada e dentro da janela, com elegibilidade (copropietario ao dia). Limitar a emissão por usuário/min.

**6. Rate limit do Better Auth depende do IP de `X-Forwarded-For`, com lacunas de cobertura.**
- Onde: auth/auth.ts:14-19, 99-105; apps/web/nginx.conf:24,34 (`$proxy_add_x_forwarded_for`).
- Descrição: a versão 1.7.30 só confia em XFF de valor único (`@better-auth/core/dist/utils/ip.mjs`, getIPFromHeader). Com cliente que envia XFF falso, ou com um LB na frente do nginx (XFF com várias entradas), todo mundo cai no bucket compartilhado `NO_TRUSTED_IP_KEY`. Resultado: ou lockout global (5 logins/15 min para todos) ou limites sem efeito por IP. Faltam regras para `/send-verification-email` e `/reset-password`, que ficam no padrão 100/min e permitem e-mail-bombing e consumo da cota do Gmail SMTP (que também derruba convites). Não há limite por conta (credential stuffing distribuído).
- Correção: nginx `proxy_set_header X-Forwarded-For $remote_addr;` (sobrescrever) ou configurar `advanced.ipAddress.ipAddressHeaders: ["x-real-ip"]` e `trustedProxies`. Adicionar regras para `/send-verification-email`, `/reset-password`, `/verify-email`. Considerar bloqueio progressivo por e-mail.

**7. MQTT: autenticidade do dispositivo só por usuário/senha, e ACL por coproperty inteira.**
- Onde: infra/mqtt/mosquitto.conf:5-11; infra/mqtt/provision-agent.sh:45-49 (`topic readwrite gestiaph/<cop>/#`); apps/api/src/edge/event-contract.ts:55-66 (assume `device_id` e `coproperty_id` ligados a certificado de cliente). Não há `require_certificate` nem `use_identity_as_username` em nenhum arquivo do repo.
- Descrição: o isolamento entre tenants está correto (ACL deny-by-default, testado em CI). Dentro do tenant, qualquer credencial de agente lê e publica em tudo de `gestiaph/<cop>/#`, inclusive comandos e eventos de outros dispositivos. O contrato de eventos diz que o `device_id` vem do certificado, mas o broker não o aplica. Um dispositivo comprometido forja eventos de qualquer câmera ou dispositivo.
- Correção: mTLS (`require_certificate true`, `use_identity_as_username true`) com CN igual a `device_id`. ACL com `pattern readwrite gestiaph/<cop>/devices/%u/#` (um prefixo por dispositivo) e leitura de comandos separada da escrita de eventos. Ao ligar a ingestão, validar `device_id` contra o usuário autenticado do broker.

**8. LATENTE: rota de assinatura de checkout do Wompi, pública e com valor do cliente.**
- Onde: app.ts:373-375; payments/wompi-routes.ts:55-84 (sem auth, sem tenant, `amountInCents` e `reference` do cliente); wompi/integrity.ts:3-12.
- Descrição: hoje responde 501 depois de validar (:83), então sem impacto. Se alguém ligar a assinatura sem mudar o desenho, qualquer pessoa obtém assinatura de integridade para valor e referência arbitrários (pagar R$1 por uma cobrança de R$X, ou forjar referência de outro tenant). Isso seria P0.
- Correção: antes de ligar, exigir sessão e tenant (`requireTenantContext`), calcular valor e referência no servidor a partir de um PaymentIntent da própria copropriedade, ignorar o valor do cliente, e conciliar o webhook por `reference`+`amount` do intent, não do envelope. Adicionar teste de regressão que garanta o 501/401 até lá. No webhook, fixar o conjunto esperado de `signature.properties` (transaction.id, status, amount_in_cents) e uma janela de `timestamp` quando ele passar a mover estado.

### P2

**9. A API roda com o login dono do schema (DDL), não com um login só de runtime.**
- Onde: compose.yaml:8 (`gestiaph_owner` em `DATABASE_URL` da API), infra/postgres/sql/owner-bootstrap.sql:24-30, tenant/rls.ts:307-310 (`SET LOCAL ROLE`).
- Descrição: o isolamento depende de `SET LOCAL ROLE gestiaph_app` em toda transação. Qualquer SQL injection ou bug que execute `RESET ROLE`, ou uma query fora de `withTenantContext`, roda como dono (que também pode `NO FORCE`/`DISABLE RLS`). O guard estático só vê `db.*` direto.
- Correção: `migrate` com `gestiaph_owner`, API com login próprio `gestiaph_api` (NOINHERIT, só SET para `gestiaph_app`, sem DDL). Idealmente fazer o login do runtime ser o próprio `gestiaph_app` com `LOGIN`.

**10. OpenAPI/Scalar exposto em produção.**
- Onde: app.ts:201 (`.use(openapi())` incondicional, caminho padrão `/openapi`).
- Descrição: o mapa de rotas é escondido em produção (app.ts:144-145, comentário "unauthenticated"), mas o OpenAPI o publica de qualquer forma. O nginx só encaminha `/v1/` e `/api/auth/`, então o risco existe quando a API fica exposta direto ou atrás de outro proxy.
- Correção: `openapi()` só se `DEV_NODE_ENVS[env.NODE_ENV]`. Adicionar teste.

**11. Rotas mutáveis de /v1 sem verificação de Origin/CSRF (só /api/auth tem).**
- Onde: auth/auth.ts:25-32 (hook `requireTrustedOrigin` só cobre Better Auth); app.ts:231-398. `request.json()` aceita qualquer Content-Type.
- Descrição: hoje a defesa é o `SameSite=Lax` padrão do cookie. Isso não protege contra um subdomínio irmão comprometido, nem se o cookie for mudado para `None` um dia.
- Correção: middleware global que, em POST/PUT/PATCH/DELETE, exige `Origin` em `trustedOrigins` (exceto webhooks e `/v1/internal`) e `Content-Type: application/json`. Declarar `advanced.defaultCookieAttributes.sameSite` explicitamente.

**12. Agentes/MCP: ferramentas rodam com os privilégios totais da sessão e SSE sem teto.**
- Onde: integrations/agents/handlers.ts:116-134 e mcp-http.ts:141-158 (`invokeOpenBotTool` sem checagem de papel por ferramenta nem escopo); mcp-transport.ts:160 (reflete o `origin` recebido); handlers.ts:71-96 (GET SSE sem limite de conexões por usuário).
- Descrição: hoje as ferramentas são só leitura ou `not_implemented`. Ao implementá-las (PQRS, cartera), um agente LLM sob injeção de prompt agirá como o usuário, com todos os seus papéis. Há também risco de conexões SSE abertas sem teto. O discovery do MCP (`tools/list`) é público (mcp-http.ts:121).
- Correção: escopos por ferramenta (papel mínimo, lista explícita), confirmação humana para ações de escrita, limite de SSE por usuário, e não refletir o Origin no corpo do erro.

**13. Papéis de plataforma sem step-up e com sessão de 7 dias.**
- Onde: auth/auth.ts:84-91; modules/platform/guard.ts:251-280 (só confere `twoFactorEnabled`, não o frescor do segundo fator).
- Descrição: `contact-reveal`, notas de crédito, suspensão de cliente e sessões de suporte (acesso a PII de tenants) valem pelo mesmo cookie por 7 dias. O 2FA é exigido para existir, não para cada operação sensível.
- Correção: `freshAge` curto e reautenticação/TOTP recente para as operações de risco. Sessão mais curta e IP/UA vinculados para `platform_*`. Revogar sessões ao mudar papéis.

**14. Senha e conta: política padrão do Better Auth.**
- Onde: auth/auth.ts:48-70 (sem `minPasswordLength`, sem checagem de senhas vazadas), sign-up aberto (rate limit `/sign-up/email` 5/15 min por IP).
- Descrição: o mínimo padrão é 8 caracteres, sem lista de senhas comuns (o Wi-Fi tem essa lista em wifi/validate.ts, a conta principal não). Não verifiquei se o sign-up revela e-mails já cadastrados (ver "Não verificado").
- Correção: `minPasswordLength` 12, plugin de senhas vazadas (haveibeenpwned) e mensagem uniforme no cadastro.

**15. CI/CD: ações por tag, imagem Semgrep `latest`, sem varredura de dependências nem de imagem.**
- Onde: .github/workflows/security.yml:64 (`semgrep/semgrep:latest`), todas as `uses:` por tag (`@v4`, `@v3`, `@v6`; por exemplo container-publish.yml:20-41), container-publish.yml:38,48 (tag `latest` móvel, sem assinatura nem SBOM nem scan), nenhuma etapa de `bun audit`/dependency-review em ci.yml ou security.yml. Dockerfile `FROM oven/bun:1.4.5-alpine` sem digest.
- Descrição: risco de cadeia de suprimentos e imagens publicadas sem verificação. CodeQL e Semgrep estão bem configurados e com gate.
- Correção: fixar ações por SHA (o Renovate já existe e pode manter), fixar a imagem Semgrep, adicionar `actions/dependency-review-action` e `bun audit`, Trivy/Grype na imagem, `cosign` e atestado de proveniência, e permissões mínimas por job (`packages: write` só no job de publish).

**16. compose.yaml: endurecimento e S3 anônimo possível.**
- Onde: compose.yaml:134-146 (SeaweedFS sobe com `AWS_*` vazios quando `RECORDING_S3_*` não existe, então S3 sem autenticação, só em 127.0.0.1), :121-132 (Redis sem senha na rede interna), nenhum serviço com `read_only`, `cap_drop: [ALL]`, `security_opt: no-new-privileges`, limites de recursos. Porta do broker/DB/API só em 127.0.0.1 (bom).
- Correção: `:?` obrigatório nas chaves S3, `requirepass`/ACL no Redis, e flags de hardening nos serviços (API, web, site) em qualquer perfil de produção. Para produção, não reutilizar este compose.

**17. Mosquitto e scripts: limites e vazamento de senha em argv.**
- Onde: infra/mqtt/mosquitto.conf (sem `max_connections`, `message_size_limit`, `max_queued_messages`, `allow_zero_length_clientid false`), provision-agent.sh:39-40 (a senha vai na linha de comando do `docker run`, visível em `ps`), gen-tls.sh:82 (`server.key` com 644, aceito como dev, CA de 825 dias, RSA 2048).
- Correção: adicionar os limites, passar a senha por stdin (`mosquitto_passwd -b` com `-c`/arquivo temporário 600) e documentar que a chave 644 é só dev.

**18. `.env.example` e fixtures: falha aberta se copiado para produção.**
- Onde: .env.example (`APP_ENV=development` como padrão), modules/domain/dev-fixtures.ts:7 e :43 (token público `demo-vendor-bid-token-a` ativo quando `DEV_FIXTURES_ENABLED`), env.ts:458-460 e 505-509 (`assertServerEnv` não exige nada em modo dev, o e-mail vira arquivo em /tmp).
- Descrição: um deploy com `APP_ENV=development` (staging, por exemplo) desliga as variáveis obrigatórias, troca o e-mail por outbox em arquivo e ativa fixtures. A rota pública `/v1/public/vendor-bids/:token` responde com dados de demonstração.
- Correção: usar `APP_ENV=production` como padrão do exemplo (ou deixar vazio), e recusar boot em dev quando `API_PUBLIC_URL`/`WEB_ORIGIN` não forem localhost.

**19. Integridade dentro do tenant: IDs de usuário e campos de PII sem validação de vínculo.**
- Onde: modules/operations/handlers.ts:375-383 (`assignee_user_id` aceita qualquer string, sem checar que é membro da coproperty; migration 0030 sem FK), modules/directorio/handlers.ts:116-124 (director recebe `documentNumber` da pessoa, decisão do CEO), `PERSONs` listadas sem teto de resposta razoável em operations (stores sem LIMIT: operations/store.ts:365-408).
- Correção: validar `assignee_user_id` contra `memberships` do tenant, avaliar mascarar `documentNumber` para director (LGPD/Ley 1581) e paginar `list*` de operations.

**20. Higiene: /health e .mcp.json.**
- Onde: app.ts:211-219 (`/health` sem auth faz `select 1` por chamada e expõe `version`; sem limite, pode esgotar o pool de 10 conexões, db/client.ts:25); .mcp.json (executa `npx -y @inkeep/open-knowledge@latest`, pacote não fixado, rodando no ambiente de desenvolvimento).
- Correção: cache de 2-5 s no probe, retirar `version` da resposta pública (deixar no log) e fixar a versão do pacote MCP.

## O que NÃO verifiquei

- Dependências: não rodei `bun audit` nem consultei CVEs (sem acesso à rede de avisos). Só li os manifestos. better-auth 1.7.30, elysia ^1.4.32, nodemailer ^10.6.5 e livekit-server-sdk 2.20.2 não foram checados contra avisos.
- Comportamento em runtime: não subi a pilha, não executei os testes nem fiz requisições. Tudo é leitura estática. A afirmação de que erros do Drizzle trazem `params` vem do conhecimento da biblioteca, não de reprodução.
- Cadastro: não confirmei se `/sign-up/email` ou `/request-password-reset` revelam existência de e-mail na versão 1.7.30 (enumeração). Também não verifiquei os atributos reais do cookie (Secure, SameSite, HttpOnly) nem a rotação e invalidação do cookie cache de 5 min nas rotas internas do Better Auth.
- Uploads e SSRF: não há upload multipart no escopo lido. `snapshot_ref` e `clip_ref` do contrato edge (event-contract.ts:93-97) são strings livres, ainda sem consumidor de ingestão. Quando existir, validar esquema e host (risco de SSRF e path traversal). A única saída HTTP encontrada é Wompi (URL fixa por ambiente, wompi/config.ts:20-24) e o LiveKit (URL do operador).
- Políticas RLS tabela por tabela: li as migrations 0001, 0009, 0010 e 0020 e o teste de inventário. Não revisei cada política das ~48 migrations (em especial 0014, 0017, 0022, 0025: `platform_support_session_active`, votos de aprovação).
- Módulos não lidos a fundo: modules/platform/{billing,sales,sales-proposals,onboarding,ops,clients,compliance}.ts (conferi só que todos usam `runAsPlatformRole` com listas de papéis), modules/directorio/{service,onboarding}.ts (importação CSV de 1 MiB, validação por linha), modules/spatial, compliance/*, events/event-store.ts, push/, comms/, cctv/.
- apps/web (frontend), apps/marketing e packages/openbot-plugin: só o nginx.conf e o Dockerfile da API. Sem revisão de XSS, armazenamento de tokens ou CSP real do build. Não revisei `infra/livekit/*.yaml` além de segredos.
- Fora do escopo: configuração de produção real (TLS, WAF, LB, firewall, backups, rotação de segredos).
