---
title: ADR-018 — Titularidad de la cuenta Google del conjunto y modelo de dominio de correo
status: accepted
locale: pt-BR
decision_date: 2026-12-08
amends: ADR-006
gates: G-GOOGLE-WORKSPACE, G-LEGAL-MSA
---

# ADR-018: Titularidad de la cuenta Google del conjunto y dominio de correo

## Contexto

O CEO pediu: a plataforma **gerencia a conta principal do condomínio** para usar o Google Drive; cada condomínio **gerencia o próprio domínio de e-mail ou usa Gmail**.

ADR-006 e M38 dizem que a titularidade do Workspace é **sempre do cliente** e que L2 usa OAuth por conjunto. Gestionar la cuenta principal **no** puede significar que GestiaPH sea titular de la cuenta del conjunto: eso haría a GestiaPH controlador de documentos oficiales (Ley 675, Ley 1581) y complicaría M31 (traspaso).

Logo: **a plataforma opera a conta; o conjunto é dono dela.**

## Decisão

### 1. Titularidade

| Ativo | Dono | GestiaPH faz |
| --- | --- | --- |
| Conta Google principal (ex.: `administracion@…`) | Conjunto | Opera via OAuth delegado; cria pastas e arquivos; não guarda senha |
| Domínio de e-mail | Conjunto (ou Gmail do próprio conjunto) | Valida DNS TXT para provar controle; não compra nem administra DNS |
| Dados em Drive (`/Oficial/*`) | Conjunto | Grava metadados + `drive_file_id` no PostgreSQL |
| Credenciais de super admin do Workspace | Conjunto | Nunca armazenadas. Recuperação de senha e 2FA ficam no Google do conjunto |

GestiaPH **não** cria contas Google sob domínio GestiaPH para conjuntos (sem `@gestiaph.*` por conjunto).

### 2. Três tipos de conta, uma interface

| Tipo | Quem cria a conta | Como GestiaPH conecta | Admin SDK | Escopo típico |
| --- | --- | --- | --- | --- |
| **T1 — Gmail do conjunto** (`@gmail.com`) | Pessoa do conjunto | OAuth 2.0 usuário (consent) | Não | `drive.file`, `gmail.send`, `calendar.events` |
| **T2 — Workspace do conjunto** (`@conjunto.com.co`) | Super admin do conjunto | OAuth 2.0 usuário + verificação de domínio (DNS TXT) | Só se super admin autorizar | Igual T1 + `admin.directory.user` (opcional, para criar `administracion@`) |
| **T3 — Conta principal gerida** (T2 com provisionamento) | Super admin do conjunto, com pedido GestiaPH | Igual T2; GestiaPH cria o usuário `administracion@` **a pedido** e com aprovação | Sim (`admin.directory.user`) | Igual T2 |

Regras:
- **Domain-wide delegation (DWD) não é usada para conjuntos.** Só o conjunto pode concedê-la no próprio Workspace; default = OAuth por usuário. Se um L1 (administradora) tiver DWD em seu próprio domínio, aplica ADR-006 para L1.
- **`drive.file` é o scope padrão** (somente arquivos criados ou abertos pelo app). Sem `drive` completo, a menos que o conjunto aprove por escrito.
- A conta é **uma por conjunto** em `google_connection` com `coproperty_id`. Nenhum token é compartilhado com outro conjunto.

### 3. Domínio de e-mail

| Opção | Validação | Recomendação |
| --- | --- | --- |
| Gmail (`@gmail.com`) | Consent da própria conta | Conjunto pequeno ou sem domínio |
| Domínio próprio em Workspace | TXT `google-site-verification` no DNS do conjunto | Conjunto com e-mail institucional |
| Domínio próprio sem Workspace | Não suportado para Gmail API | Oferecer Gmail ou Workspace; não contornar |

Mudança de domínio = nova `google_connection`; a antiga é revogada (M31).

### 4. Bibliotecas

| Uso | Pacote | Versão latest (npm, 2026-12-08) |
| --- | --- | --- |
| OAuth 2.0, refresh, tokens | `google-auth-library` | 11.4.0 |
| Drive v3 | `@googleapis/drive` | 27.1.0 |
| Gmail v1 | `@googleapis/gmail` | 22.1.0 |
| Calendar v3 | `@googleapis/calendar` | 20.2.0 |
| Admin Directory (T3 apenas) | `@googleapis/admin` | 37.0.3 |

Motivo: pacotes `@googleapis/*` são modulares (carregam só a API usada) e mantidos pelo time oficial da Google sobre `google-auth-library`. O monolítico `googleapis` fica fora para evitar bundle grande. Confirmar versões antes de `pnpm add` (AGENTS.md: latest estável).

**Proibido:** scraping de Gmail web, IMAP com senha, Apps Script para contornar OAuth.

### 5. Tokens e segredos

- Refresh token criptografado em repouso (chave por tenant; ADR-001).
- `state` do OAuth vincula `coproperty_id` e nonce; PKCE obrigatório.
- Revogação automática em M31 e ao desconectar; registro em M34.

## Consequências

| + | − |
| --- | --- |
| Conjunto mantém titularidade e pode sair sem perder dados | Operação depende de consent e de super admin do conjunto |
| Menos risco jurídico que conta GestiaPH por conjunto | Provisionamento T3 precisa de aprovação manual no Google |
| Bibliotecas oficiais, tipagem completa | Quotas Google e revisão de app OAuth (escopos sensíveis) |

## Gates

- **G-GOOGLE-WORKSPACE:** copy de titularidade em onboarding (es-CO); tabela T1/T2/T3 aprovada.
- **G-LEGAL-MSA:** anexo de encargado de tratamiento para Google Drive/Gmail do conjunto.
- Revisão de verificação OAuth Google antes de GA (escopos `gmail.*` são restritos).

## Decidido (2026-12-08, CEO)

- **T3 é add-on pago**, fora do plano Conjunto (provisionamento exige aprovação manual do super admin).
- **Scope padrão `drive.file`** também para M32 (rendición). `drive` completo fica fora de escopo até aprovação escrita do conjunto e revisão OAuth.

## Não decidido

- Revisão OAuth Google e DPA para escopos `gmail.*` (G-LEGAL-MSA, G-GOOGLE-WORKSPACE).

## Referências

- [ADR-006](ADR-006-google-workspace-delegation.md) (emendado)
- [M38](../../product/modulo-google-workspace-conjunto.md)
- [Integración Google](../../engineering/integracion-google-workspace.md)
- [google-api-nodejs-client](https://github.com/googleapis/google-api-nodejs-client)
- [Google Workspace APIs](https://developers.google.com/workspace)
