# ADR-025: Better Auth ponta a ponta

## ADR-025: Better Auth ponta a ponta

**Status:** Accepted (executado por System Designer GestiaPH per regra de execução Julio 16/12, sem esperar parecer do decider CTO; Crítico reavalia em PR)
**Implementation:** `apps/api/src/auth/auth.ts`, `apps/api/src/tenant/invitations.ts`, `apps/api/src/env.ts`, `apps/web/src/auth/dev-auth.ts`
**Date:** 2026-12-10
**Deciders:** CTO (aceite executado por SD; parecer do Crítico pendente)
**Delta de:** [ADR-001](ADR-001-multi-tenant-rls.md). ADR-001 não muda; este ADR detalha os fluxos de autenticação ponta a ponta.

### Context

O E0 usava um bypass de dev (`GESTIAPH_E0_DEV_AUTH`, `apps/api/src/env.ts:65`). A SPA (ADR-009) e a API precisam de login real, verificação de email, recuperação de senha, convite por email e seleção de copropriedade, sem depender de bypass.

### Decision

1. **Email e senha com verificação obrigatória.** A conta só entra depois de verificar o email (`apps/api/src/auth/auth.ts`, `emailAndPassword` e `sendVerificationEmail`).
2. **Recuperação de senha.** O link enviado é `${WEB_ORIGIN}/restablecer?token=…` (`auth.ts:20`). Os endpoints do Better Auth são os padrões da biblioteca sob `/api/auth/` [INFERENCE: nome exato a confirmar na versão 1.7.x]. A resposta é neutra (não revela se o email existe). `revokeSessionsOnPasswordReset: true` (`auth.ts:18`) encerra as sessões ativas ao trocar a senha.
3. **Reenvio de verificação.** A SPA pode pedir novo email de verificação.
4. **Convite por email.** Link `${WEB_ORIGIN}/invitacion?token=…` (`apps/api/src/tenant/invitations.ts:96`). Validade de 7 dias (`INVITATION_TTL_MS`, `invitations.ts:19`). Só o hash SHA-256 do token é guardado (`invitations.ts:22`). Se o envio falhar, o convite vira `expired` (`invitations.ts:116`) e não fica pendente sem envio.
5. **Seleção de copropriedade.** `GET /v1/session/memberships` lista os vínculos do usuário; `POST /v1/session/active-coproperty` define a copropriedade ativa (`apps/api/src/app.ts`).
6. **Login obrigatório também em dev.** O bypass só existe com flags explícitas: `VITE_GESTIAPH_DEV_AUTH=1` no front, exigido também com `import.meta.env.DEV` (`apps/web/src/auth/dev-auth.ts:7`), e `GESTIAPH_E0_DEV_AUTH=1` na API. A API recusa `GESTIAPH_E0_DEV_AUTH=1` fora de `development`/`test` (`apps/api/src/env.ts:65-69`).
7. **Plugins não adotados neste ciclo.** `organization`, `admin` e `twoFactor` do Better Auth não entram agora. O modelo de memberships com RLS (ADR-001) continua sendo a fonte de autorização. 2FA é RN-10 e será planejado depois.

### Consequences

- Os fluxos dependem de `WEB_ORIGIN` e `BETTER_AUTH_URL`; `trustedOrigins` usa ambos (`apps/api/src/auth/auth.ts:52`).
- A SPA tem as rotas `/invitacion` e `/restablecer` (`apps/web/src/features/auth/routes.ts`); a API gera os links. Ver [ADR-009](ADR-009-astro-public-saas-spa.md).
- Adotar `organization` ou `admin` no futuro exige novo ADR, porque substitui parte do modelo de memberships.

### Conformidade com ADR-001 (isolamento por coproperty_id)

| Item ADR-001 | ADR-025 | Conforme |
|---|---|---|
| `coproperty_id` em toda tabela tenant (M1) | Memberships com RLS por `coproperty_id` | ✓ |
| Nenhum contexto lê tabela de outro | `GET /v1/session/memberships` lista só vínculos do usuário; `POST /v1/session/active-coproperty` define ativa com validação de tenant | ✓ |
| RLS é fonte de autorização | Modelo de memberships com RLS continua sendo a fonte (item 7) | ✓ |
