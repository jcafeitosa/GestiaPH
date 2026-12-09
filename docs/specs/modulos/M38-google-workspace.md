# M38 Google Workspace L1/L2: spec técnica
Status: `spec-only`. Evidência: nenhum código de OAuth, Gmail, Calendar ou Drive. `grep -rln "googleapis\|google-auth\|gmail\|accounts.google" apps packages` (exclui node_modules) retorna vazio. Rotas `/director/google` e `/admin/google` não existem (`apps/web/src/App.tsx:57-71`).

Gates:
- G-GOOGLE-WORKSPACE: `abierto` (`docs/programa/critico-consolidado.md:55`; l.114 nota em E5 ext.). Bloqueia GA de correo, agenda e documentos. Cobre scopes mínimos, matriz CRUD, DPA Google, titularidade do cliente, indexação de Gmail (1581, R38).
- G-LEGAL-MSA: `abierto` (l.28, l.83). Bloqueia venda B2B. Contrato e anexo 1581.
- G-OBS-DASHBOARD: `abierto` (l.54). Dependência para auditoria M37 dos dados Google.

Fontes:
- [módulo Google Workspace](../../product/modulo-google-workspace-conjunto.md) (front-matter: `status: accepted`)
- [integração Google Workspace](../../engineering/integracion-google-workspace.md)
- [wireframes M38](../../programa/wireframes-texto-m38-google-workspace.md)
- [ADR-006 delegação Google](../../architecture/adr/ADR-006-google-workspace-delegation.md) (front-matter: `status: proposed`)
- [ADR-018 titularidade Google](../../architecture/adr/ADR-018-google-titularidad-cuenta-y-dominio.md) (`status: accepted`, emenda ADR-006)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M38: l.75, E5 ext.)

## Escopo
Entra: conexão OAuth separada para L1 (administradora, `management_company_id`) e L2 (conjunto, `coproperty_id`), com Gmail, Calendar e Drive; matriz CRUD por âmbito; taxonomia Drive; documentos oficiais com `drive_file_id`.

Não entra: domain-wide delegation fora de L1 enterprise com contrato; iframe do Gmail; operação de correio dentro do GestiaPH (só deep link); binário canônico no Drive fora de política do tenant.

Público: P-ADM (DB-A, L1), P-COP e P-AUTO (DB-B, L2), P-CON (leitura). Shell: `/director/google` (DB-A) e `/admin/google` (DB-B).

Modos de operação (`modulo-google-workspace-conjunto.md`): A solo conjunto; B solo administradora; C dual (padrão para administradora com vários conjuntos); D híbrido documental.

ADR-018 (aceito): a plataforma opera a conta principal do conjunto, mas o conjunto é dono dela. GestiaPH não é titular.

## Atores e permissões
- Administrador L1: conecta OAuth L1, edita matriz do âmbito L1.
- Administrador L2: conecta OAuth L2 do conjunto.
- Consejo: leitura de documentos oficiais (planejado).
- RBAC real: não implementado. Nenhum role de Google em `apps/api/src/auth/roles.ts`.
- Enforcement: scopes OAuth e regras no servidor, nunca só no front (ADR-006, decisão 5).

## Capacidades
1. Conectar OAuth L1 por `management_company_id` e OAuth L2 por `coproperty_id`, com tokens separados (ADR-006, decisão 2).
2. Modo padrão C para administradora com vários conjuntos; modo A para autogestionado.
3. Matriz CRUD por serviço (Gmail, Calendar, Drive) e âmbito é fonte de intenção; a permissão efetiva é o scope OAuth (ADR-006, decisão 5).
4. Deep link `?tab=correo|agenda|documentos|permisos` em `/director/google` e `/admin/google`.
5. Taxonomia Drive: plantilla L2 por `coproperty_id` e plantilla L1 por `management_company_id`.
6. Metadados de documento oficial em PostgreSQL com `drive_file_id`; binário no Drive (ADR-006, decisão 6).
7. Scope `drive.file` para documentos gerados por M32 (ADR-018, `critico-consolidado.md:262`).
8. Desconectar OAuth remove tokens do âmbito sem afetar o outro.

## Modelo de dados
Sem tabela. Proposta (não implementada): `google_connections` (`tenant_key`, `tenant_type` L1/L2, `refresh_token` cifrado, estado), `google_permissions` (matriz CRUD por serviço e âmbito), `official_documents` (`drive_file_id`, `coproperty_id` ou `management_company_id`). Tokens fora de `apps/api` em claro.

## API e contratos
Sugestão do doc de integração (`docs/engineering/integracion-google-workspace.md:43-46`): `POST /v1/tenants/{id}/google/connect`, `GET /v1/tenants/{id}/google/status`, `CRUD /v1/tenants/{id}/google/permissions`, `GET /v1/tenants/{id}/google/mail/threads`.

Real: não existe rota `/v1/tenants/*`. O repo usa header `X-Coproperty-Id` (`apps/api/src/tenant/guard.ts`). Divergência a resolver antes de implementar.

Contratos em `packages/contracts/src/`: não existem para Google.

## Integrações e eventos
- Google Workspace APIs (Gmail, Calendar, Drive) via adapter `GoogleWorkspaceProvider` (ADR-006, decisão 1).
- M6, M10, M16, M22, M34, M37 (`modulo-google-workspace-conjunto.md`, front-matter `integrations`).
- M2: `google_workspace_mode` nas configurações (`modulo-google-workspace-conjunto.md:136`); não implementado.
- Eventos: nenhum.

## Estado real no repo (evidência)
- Existe: documentação (`docs/product/modulo-google-workspace-conjunto.md`, `docs/engineering/integracion-google-workspace.md`, ADR-006, ADR-018).
- Não existe: código de OAuth, SDK do Google, rota, tabela, contrato, tela `/director/google` ou `/admin/google`.
- Existe no repo: `apps/web/src/App.tsx:57-71` sem rota Google.

## Critérios de aceite para desenvolvimento
1. Tokens L1 e L2 não se misturam: teste de que conexão L1 não lê recurso de L2 e vice-versa.
2. Ação de escrita sem scope CRUD correspondente é recusada no servidor (teste de API, não de UI).
3. Pedido de Gmail a partir de conjunto sem conexão L2 retorna erro sem vazar dados de outro conjunto (teste de cross-tenant).
4. Deep link `?tab=` com valor fora da lista não quebra a página (teste de rota).
5. Documento oficial salvo sem `drive_file_id` é recusado (teste de contrato).

## Riscos e dependências
1. G-GOOGLE-WORKSPACE aberto; GA bloqueado.
2. Indexação de Gmail sob 1581 (R38, `critico-consolidado.md:176`) e DPA Google.
3. ADR-006 está `proposed` enquanto M38 está `accepted`; ADR-018 emenda ADR-006. Decisão a fechar.
4. Divergência de rotas: `/v1/tenants/{id}/google/*` (doc) × `X-Coproperty-Id` (código).
5. Quotas e políticas de Google; custo de add-on pago para `administracion@` (ADR-018, T3).

## Fora de escopo nesta fase
Domain-wide delegation para L2, iframe do Gmail, export de correio, operação de correio de terceiros, binário canônico no Drive por padrão.

## Backlog
- M38-1 Decidir rota e header de tenant para Google (`/v1/tenants/*` ou `X-Coproperty-Id`). E5 ext. Depende de G-GOOGLE-WORKSPACE.
- M38-2 Adapter `GoogleWorkspaceProvider` e OAuth L1/L2 com tokens separados. E5 ext. Depende de G-GOOGLE-WORKSPACE e G-TENANT.
- M38-3 Matriz CRUD e enforcement no servidor. E5 ext. Depende de G-GOOGLE-WORKSPACE.
- M38-4 Taxonomia Drive e `official_documents` com `drive_file_id`. E5 ext. Depende de G-ACCOUNTABILITY para M32.
- M38-5 Telas `/director/google` e `/admin/google` com deep link. E5 ext. Depende de M38-2.
- M38-6 Indexação de Gmail e DPA Google. E5 ext. Depende de G-GOOGLE-WORKSPACE e G-LEGAL-MSA.
