Âncora: c188989a4 (main, data 2026-12-17)

# M2 Acceso y roles: desenho de sistema

Fonte de verdade: commit c188989a4 (c188989a4297e7ef7cb5e0b4711c5a1bffe7ac79, 2026-12-17 11:18:05 -0500). Toda citação é `c188989a4:caminho:linha` (linha ou intervalo) ou `c188989a4:caminho` (arquivo ou diretório), lida com `git show`, `git grep` ou `git cat-file` nesse commit. Buscas que sustentam uma afirmação negativa aparecem com o comando exato e o resultado declarado: vazio (rc=1) ou com as linhas citadas (rc=0).

## 1. Fluxo

O que o fluxo mostra:

- A spec de c188989a4 não cumpre o template: 126 linhas, 6 das 15 seções do template, sem IDs RN-n, US-n ou AC-n (`git grep -n -E 'RN-|US-|AC-' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md`, rc=1). A linha 23 usa "RN/AC" só em prosa (`git grep -n -w -E 'RN|AC|US' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna essa linha, rc=0). A única ocorrência de T-n é T-1 (`git grep -n -E 'T-[0-9]+' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna só c188989a4:docs/specs/modulos/M2-acceso-roles.md:96).
- O núcleo de acesso existe: guard de tenant, contexto RLS, FORCE de RLS em `memberships` (c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:15) e convites com auditoria.
- Defeitos de contrato: `supervisor_seguridad` é aceito pela API de convites (c188989a4:packages/contracts/src/tenant.ts:21, c188989a4:packages/contracts/src/tenant.ts:29) e recusado pelo CHECK do convite (c188989a4:apps/api/db/migrations/0010_m2_invitations_audit.sql:20). Rotas de gestão de membership e o export de unidades não existem.

```mermaid
flowchart TD
  A["Cliente web ou app"] --> B["Better Auth em /api/auth/*"]
  B --> C{"Sessão válida?"}
  C -- não --> E0["401 unauthenticated"]
  C -- sim --> D{"Header x-coproperty-id válido?"}
  D -- não --> E1["400 missingCopropertyHeader"]
  D -- sim --> F{"Membership derivada do token?"}
  F -- não --> E2["403 forbiddenCoproperty"]
  F -- sim --> G{"Conta com status bloqueado?"}
  G -- sim --> E3["Acesso bloqueado"]
  G -- não --> H["Contexto RLS: app.user_id e app.coproperty_id"]
  H --> I{"Papel permitido na rota?"}
  I -- não --> E4["403 forbidden_role"]
  I -- sim --> J["POST /v1/memberships/invitations"]
  J --> K["CHECK do convite"]
  K --> L["Aceite insere membership"]
  L --> M["CHECK de memberships"]
  H --> N["Rotas /v1/platform"]
  N --> O{"Papel L0 com MFA?"}
  O -- não --> E5["403 forbidden_role ou mfaRequired"]
```

Evidência de cada nó (os rótulos do diagrama resumem nomes de código; não são citações literais):

| nó | evidência |
|---|---|
| Better Auth em /api/auth/* | c188989a4:apps/api/src/app.ts:1259 (trecho truncado: `.all("/api/auth/*")`; a linha real tem um segundo argumento); c188989a4:apps/api/src/openapi/catalog.ts:3036 |
| sessão inválida → 401 | c188989a4:apps/api/src/tenant/guard.ts:33; c188989a4:apps/api/src/tenant/errors.ts:13-16 (`unauthenticated`, status 401) |
| header ausente → 400 | c188989a4:apps/api/src/tenant/guard.ts:35-38; c188989a4:apps/api/src/tenant/errors.ts:2-6 (`missingCopropertyHeader`, status 400) |
| membership ausente → 403 | caminho de produção: c188989a4:apps/api/src/tenant/guard.ts:93-104, com `forbiddenCoproperty` em c188989a4:apps/api/src/tenant/guard.ts:102 (c188989a4:apps/api/src/tenant/errors.ts:18-22, status 403). O ramo `isDevAuthEnabled()` (c188989a4:apps/api/src/tenant/guard.ts:58-69) é só de desenvolvimento |
| conta bloqueada | c188989a4:apps/api/src/tenant/guard.ts:132-138 (RF-114; o comentário cita a recusa no banco pela migração 0148); lista em c188989a4:apps/api/src/tenant/guard.ts:143 |
| contexto RLS | c188989a4:apps/api/src/tenant/rls.ts:22-25 (`app.user_id`, c188989a4:apps/api/src/tenant/rls.ts:23); c188989a4:apps/api/src/tenant/rls.ts:28-31 (`app.coproperty_id`, c188989a4:apps/api/src/tenant/rls.ts:30) |
| papel → 403 | c188989a4:apps/api/src/tenant/errors.ts:321-325 (`forbidden_role`); plataforma: c188989a4:apps/api/src/modules/platform/guard.ts:96 |
| convite | c188989a4:apps/api/src/app.ts:699-701; c188989a4:apps/api/src/tenant/invitations.ts:104-107 (erro que não é de unicidade é relançado) |
| CHECK do convite | c188989a4:apps/api/db/migrations/0010_m2_invitations_audit.sql:20 |
| aceite grava membership | c188989a4:apps/api/src/tenant/invitations.ts:333 |
| CHECK de memberships | c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81; c188989a4:apps/api/src/db/schema.ts:148-149 |
| rotas de plataforma e MFA | c188989a4:apps/api/src/app.ts:1179 (`GET /v1/platform/coproperties`); c188989a4:apps/api/src/modules/platform/guard.ts:98 (`mfaRequired`) |

## 2. Integrações

M2 entrega identidade, papel e escopo aos vizinhos. O ADR-034 está `proposed` (c188989a4:docs/architecture/adr/README.md:39). Não há evento de membership: `git grep -n -i membership c188989a4 -- packages/contracts/src/events.ts` retorna vazio (rc=1). Os eventos de `access` listados no contrato são c188989a4:packages/contracts/src/events.ts:129-130.

| vizinho | direção | evento ADR-034 | evidência (c188989a4) | situação | dono | gap |
|---|---|---|---|---|---|---|
| M1 directorio (unidades, coeficientes) | M2 → M1 (escopo por RLS) | LACUNA | c188989a4:apps/api/src/app.ts:810-813 (rotas /v1/units); c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts | RLS existe; sem contrato de evento | SD (System Design) | G-15 |
| M8 cartera (cota por coeficiente) | M8 consome | LACUNA | c188989a4:apps/api/src/modules/cartera (módulo existe; referência a M2 não verificada); c188989a4:docs/specs/modulos/M2-acceso-roles.md:85 | sem evento e sem consumidor declarado | SD | G-16 |
| M10 asambleas (consumo de coeficiente) | M10 consome | LACUNA | c188989a4:apps/api/src/modules/assembly (módulo existe); c188989a4:docs/specs/modulos/M2-acceso-roles.md:86 | sem evento | SD | G-17 |
| M13 fiscal (jurisdição) | M13 consome | LACUNA | c188989a4:apps/api/src/modules/fiscal (módulo existe); c188989a4:docs/specs/modulos/M2-acceso-roles.md:87 | sem evento | SD | G-18 |
| M24 proveedores (taxIdTypes por país) | M24 consome | LACUNA | c188989a4:apps/api/src/modules/proveedores (módulo existe); c188989a4:docs/specs/modulos/M2-acceso-roles.md:88 | sem evento de M2 | SD | G-19 |
| platform e finance (suporte L0, billing) | M2 → platform | parcial: `access.support_session.started.v1` (c188989a4:packages/contracts/src/events.ts:130) é emitido em c188989a4:apps/api/src/modules/platform/handlers.ts:166 (a constante está em c188989a4:apps/api/src/modules/platform/handlers.ts:18) | c188989a4:apps/api/src/modules/platform (módulo existe); c188989a4:apps/api/src/modules/finance (módulo existe) | consumidor declarado: LACUNA | SD | G-20 |

Nomes de evento de M2 só são definidos depois do ADR-034 aceito. Não criar nomes antes disso. Consumidor declarado, neste desenho, significa consumidor de evento com contrato; a spec lista consumidores só em texto, sob "Consumidores diretos" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:83-88).

Sobre G-20: `git grep -n -E 'access.support_session|SUPPORT_SESSION_STARTED' c188989a4 -- apps packages` mostra a constante (c188989a4:apps/api/src/modules/platform/handlers.ts:18), a emissão (c188989a4:apps/api/src/modules/platform/handlers.ts:166), um comentário (c188989a4:apps/api/src/modules/platform/handlers.ts:108) e o contrato (c188989a4:packages/contracts/src/events.ts:130). As únicas outras ocorrências são o import (c188989a4:apps/api/src/modules/platform/platform.test.ts:9) e a consulta ao event store nesse teste (c188989a4:apps/api/src/modules/platform/platform.test.ts:170); isso é teste de emissão, não consumidor declarado.

## 3. Inventário de rotas

A spec de c188989a4 não tem seção de API: `git grep -n '/v1/' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna vazio (rc=1), e `git grep -n '^## 6' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` também (rc=1). A seção "6. API e contratos" do template está em c188989a4:docs/templates/modulo-spec.md:86. Os headings reais são 1, 2, 3, 4, 5 e 7 (c188989a4:docs/specs/modulos/M2-acceso-roles.md:33, c188989a4:docs/specs/modulos/M2-acceso-roles.md:71, c188989a4:docs/specs/modulos/M2-acceso-roles.md:81, c188989a4:docs/specs/modulos/M2-acceso-roles.md:94, c188989a4:docs/specs/modulos/M2-acceso-roles.md:101, c188989a4:docs/specs/modulos/M2-acceso-roles.md:107). O inventário abaixo vem só do catálogo e do código.

Rotas de M2 presentes (chave exata do catálogo):

| chave exata | catálogo | registro em app.ts | situação |
|---|---|---|---|
| GET /v1/session/memberships | c188989a4:apps/api/src/openapi/catalog.ts:745 | c188989a4:apps/api/src/app.ts:693 | PRESENTE |
| POST /v1/session/active-coproperty | c188989a4:apps/api/src/openapi/catalog.ts:751 | c188989a4:apps/api/src/app.ts:696 | PRESENTE |
| POST /v1/memberships/invitations | c188989a4:apps/api/src/openapi/catalog.ts:771 | c188989a4:apps/api/src/app.ts:699 | PRESENTE |
| POST /v1/memberships/invitations/batch-by-unit | c188989a4:apps/api/src/openapi/catalog.ts:780 | c188989a4:apps/api/src/app.ts:700 | PRESENTE |
| POST /v1/memberships/invitations/accept | c188989a4:apps/api/src/openapi/catalog.ts:788 | c188989a4:apps/api/src/app.ts:701 | PRESENTE |
| GET /v1/units | c188989a4:apps/api/src/openapi/catalog.ts:1260 | c188989a4:apps/api/src/app.ts:811 | PRESENTE |
| GET /v1/units/mine | c188989a4:apps/api/src/openapi/catalog.ts:1276 | c188989a4:apps/api/src/app.ts:810 | PRESENTE |
| POST /v1/units | c188989a4:apps/api/src/openapi/catalog.ts:1324 | c188989a4:apps/api/src/app.ts:812 | PRESENTE |
| PATCH /v1/units/:id | c188989a4:apps/api/src/openapi/catalog.ts:1333 | c188989a4:apps/api/src/app.ts:813 | PRESENTE |
| GET /v1/platform/coproperties | c188989a4:apps/api/src/openapi/catalog.ts:2647 | c188989a4:apps/api/src/app.ts:1179 | PRESENTE |
| POST /v1/platform/support-sessions | c188989a4:apps/api/src/openapi/catalog.ts:2969 | c188989a4:apps/api/src/app.ts:1225 | PRESENTE |
| GET /v1/platform/support-sessions/active | c188989a4:apps/api/src/openapi/catalog.ts:2961 | c188989a4:apps/api/src/app.ts:1228 | PRESENTE |
| ALL /api/auth/* | c188989a4:apps/api/src/openapi/catalog.ts:3036 | c188989a4:apps/api/src/app.ts:1259 | PRESENTE (método ALL) |

Rotas AUSENTES (sem chave no catálogo e sem registro em app.ts):

| chave | situação | gap |
|---|---|---|
| GET /v1/memberships | AUSENTE | G-07 |
| PATCH /v1/memberships/:user_id | AUSENTE | G-07 |
| DELETE /v1/memberships/:user_id | AUSENTE | G-07 |
| GET /v1/units/export | AUSENTE | G-06 |

Buscas negativas que sustentam a tabela:

- `git grep -n 'v1/memberships' c188989a4 -- apps/api/src/app.ts apps/api/src/openapi/catalog.ts` retorna só as rotas de convite (c188989a4:apps/api/src/app.ts:699-701; c188989a4:apps/api/src/openapi/catalog.ts:771, c188989a4:apps/api/src/openapi/catalog.ts:780, c188989a4:apps/api/src/openapi/catalog.ts:788).
- `git grep -n 'units/export' c188989a4 -- apps packages docs` retorna vazio (rc=1).

## 4. Lacunas, decisões e PRs

Cada lacuna tem dono nomeado. SD é o código de dono do módulo (c188989a4:docs/modulos/README.md:41-42, "SD system designer"; c188989a4:docs/specs/modulos/M2-acceso-roles.md:5, "dono: SD"). O frontmatter traz também owner_role "SD-C" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:9); este desenho não usa SD-C como dono. Os papéis da carta são os da tabela de papéis (c188989a4:docs/time/README.md:13-22); C é o chefe do time (c188989a4:docs/time/README.md:30). CTO, CEO, CSO e Legal não são papéis da carta: aparecem como donos porque a spec os nomeia (c188989a4:docs/specs/modulos/M2-acceso-roles.md:27, G-12) e porque o ADR-034 está em redação pelo CTO (c188989a4:docs/desenhos/2026-12/auditoria-completude/bloco1-fundacoes.md:22, G-09). Quando a spec ou o README nomeia o dono, a citação está na linha. Todo dono aparece na tabela com ID; item sem ID não entra como pendência.

| ID | severidade | evidência (c188989a4) | dono | ação |
|---|---|---|---|---|
| G-01 | CRÍTICA | Spec truncada frente ao template: 126 linhas, 6 de 15 seções (c188989a4:docs/specs/modulos/M2-acceso-roles.md:33-107; c188989a4:docs/templates/modulo-spec.md:27-182). Sem IDs RN-n, US-n ou AC-n (comando na seção 1). O backlog tem linha elidida "\| ... \|" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:116) | SD (System Design); dono da spec em c188989a4:docs/specs/modulos/M2-acceso-roles.md:5 (`dono: SD`); owner_role `SD-C` em c188989a4:docs/specs/modulos/M2-acceso-roles.md:9 | PR de docs que restaura o conteúdo da spec com as seções do template, RN, AC e T-n; crítico independente antes do merge |
| G-02 | ALTA | Spec diz "auditado", "completude: 100" e "cobertura total das 15 seções" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:3-4, c188989a4:docs/specs/modulos/M2-acceso-roles.md:21). O índice diz "parcial \| 75" (c188989a4:docs/modulos/README.md:51). A regra do índice exige a mesma atualização no PR (c188989a4:docs/modulos/README.md:220) | SD (System Design) | alinhar frontmatter e índice ao estado real, no mesmo PR do G-01 |
| G-03 | ALTA | A API aceita `supervisor_seguridad` (c188989a4:packages/contracts/src/tenant.ts:21, lista INVITABLE_ROLES; c188989a4:packages/contracts/src/tenant.ts:29, schema do convite). O CHECK do convite não tem o papel (c188989a4:apps/api/db/migrations/0010_m2_invitations_audit.sql:20). Erro que não é de unicidade é relançado (c188989a4:apps/api/src/tenant/invitations.ts:104-107). O handler global responde 500 `internal` (c188989a4:apps/api/src/app-errors.ts:51-54). O 500 é inferência por leitura de código, não reproduzido | Integrações/API (C), para contrato e mapeamento de erro; Banco de dados (C), para o CHECK | PR-1 (CHECK) e PR-2 (erro de domínio; T-5 com o papel) |
| G-04 | ALTA | `memberships_roles_check` não tem `supervisor_seguridad` (c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81; c188989a4:apps/api/src/db/schema.ts:148-149). Nenhuma migração posterior altera a constraint: `git grep -n memberships_roles_check c188989a4 -- 'apps/api/db/migrations/*.sql'` mostra só c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:80-81 de 0008, e `git grep -n supervisor_seguridad c188989a4 -- 'apps/api/db/migrations/*.sql'` retorna vazio (rc=1). O papel é de copropriedade (c188989a4:apps/api/src/auth/roles.ts:105). A divergência é reconhecida no código (c188989a4:apps/api/src/tenant/owner-write.ts:106-107) e o dev store usa o papel (c188989a4:apps/api/src/tenant/dev-store.ts:86) | Banco de dados (C) | migração no próximo slot 0155 (c188989a4:docs/engineering/banco-de-dados/fila-migrations.md:3, `proximo_slot`; journal com head 0154 em c188989a4:apps/api/db/migrations/meta/_journal.json:856); cobrir com T-3 |
| G-05 | BAIXA | `platform_operator` está em `memberships_roles_check` (c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81). Pelo RF-170, os escopos são disjuntos (c188989a4:apps/api/src/auth/roles.ts:31-36), e `platform_operator` tem escopo `platform` (c188989a4:apps/api/src/auth/roles.ts:89-90) | Banco de dados (C) | remover na mesma migração do G-04 |
| G-06 | ALTA | `GET /v1/units/export` não existe no catálogo nem no código (c188989a4:apps/api/src/openapi/catalog.ts:1260, c188989a4:apps/api/src/openapi/catalog.ts:1276, c188989a4:apps/api/src/openapi/catalog.ts:1324, c188989a4:apps/api/src/openapi/catalog.ts:1333 têm só as outras rotas de unidades). A spec promete "exportar com auditoria (D-6)" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:75). `git grep -n 'D-6' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna só c188989a4:docs/specs/modulos/M2-acceso-roles.md:75, ou seja, D-6 não está definido. Contraprova da própria spec: c188989a4:docs/specs/modulos/M2-acceso-roles.md:27 diz "D-1 a D-7 definidas" e "D-1 a D-7 estão aceitas ou delegadas (seção 11)", mas a spec não tem seção 11 (`git grep -n -E '^#+ *11' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md`, rc=1; cabeçalhos reais 1, 2, 3, 4, 5 e 7). A negativa se mantém: a afirmação de definição na linha 27 não se confirma para D-6 | Integrações/API (C), para a rota; SD (System Design), para definir D-6 | definir D-6 no PR de docs (G-01); implementar a rota com auditoria (PR-4), depois de G-12 |
| G-07 | ALTA | Faltam `GET`, `PATCH` e `DELETE /v1/memberships` no catálogo e no código (ver seção 3). A spec não declara listar, alterar nem remover membership: `git grep -n -i -e remov -e revog -e listar -e convid c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna só c188989a4:docs/specs/modulos/M2-acceso-roles.md:27 ("revogável", sobre decisão do CEO), rc=0. Não há RF nem RN de origem (`git grep -n -e RF- -e RN- c188989a4 -- docs/specs/modulos/M2-acceso-roles.md`, rc=1) | Integrações/API (C), para implementação; SD (System Design), para decidir o escopo na spec | SD decide o escopo no PR de docs; PR-3 implementa |
| G-08 | MÉDIA | Paridade parcial, não ausente. Checagem app→catálogo: c188989a4:apps/api/src/openapi/build-spec.ts:313-314 lança erro quando uma rota do app não está em ROUTE_CATALOG; a verificação aceita também a chave `ALL caminho`, então um método registrado é coberto por qualquer entrada `ALL` do mesmo caminho. Checagem catálogo→spec: c188989a4:apps/api/src/openapi/build-spec.test.ts:17-23 (cada rota documentada está em spec.paths) e c188989a4:apps/api/src/openapi/build-spec.test.ts:25 (docs/api/openapi.json igual ao build). Lacuna real: falta teste de método+caminho de cada rota registrada contra o catálogo. Os nomes `route-parity` e `spectral-refusal` não aparecem em apps: `git grep -n route-parity c188989a4 -- apps` e `git grep -n spectral-refusal c188989a4 -- apps` retornam vazio (rc=1 nos dois) | Integrações/API (C) | PR-5 (T-10) |
| G-09 | MÉDIA | M2 não tem evento ADR-034. O ADR-034 está `proposed` (c188989a4:docs/architecture/adr/README.md:39). A lista de eventos não tem membership (c188989a4:packages/contracts/src/events.ts:128-136). A redação do ADR-034 está em curso (c188989a4:docs/desenhos/2026-12/auditoria-completude/bloco1-fundacoes.md:22, "En redacción por el CTO") | CTO (redação do ADR-034); Integrações/API (C), para o contrato de consumo depois do aceite | PR-6, depois do ADR aceito |
| G-10 | MÉDIA | A spec cita dois arquivos que não existem em c188989a4: `apps/api/src/modules/bank-adapters/bank-adapter.interface.ts` e `apps/api/src/modules/fiscal/providers/sat-adapter.ts` (c188989a4:docs/specs/modulos/M2-acceso-roles.md:68-69). Os dois falham (rc=128): `git cat-file -e c188989a4:apps/api/src/modules/bank-adapters/bank-adapter.interface.ts` e `git cat-file -e c188989a4:apps/api/src/modules/fiscal/providers/sat-adapter.ts` | SD (System Design) | remover ou corrigir a referência no PR de docs |
| G-11 | MÉDIA | A spec mistura conteúdo de outros módulos: §2 tem coeficiente, unidades e cota (c188989a4:docs/specs/modulos/M2-acceso-roles.md:73-79), e §3 lista consumidores de M1, M8, M10, M13 e M24 (c188989a4:docs/specs/modulos/M2-acceso-roles.md:83-88) | SD (System Design) | separar, no PR de docs, o que é de M2 e o que é de M1, M8, M10, M13 e M24 |
| G-12 | ALTA (gate) | Gates abertos: G-PLATFORM-ADMIN, "awaiting CTO/CEO decisão", e G-COMPLIANCE-AUDIT, "awaiting CSO/Legal decisão" (c188989a4:docs/specs/modulos/M2-acceso-roles.md:27). A spec registra os dois como abertos | CTO e CEO (G-PLATFORM-ADMIN); CSO e Legal (G-COMPLIANCE-AUDIT), como nomeado na spec. Decisão de produto que só o Julio pode tomar volta com recomendação (c188989a4:docs/time/README.md:39) | decidir antes de rotas de plataforma novas (G-PLATFORM-ADMIN) e antes do export de dados (G-COMPLIANCE-AUDIT, PR-4) |
| G-13 | BAIXA | O ponteiro de evidência de RLS aponta c188989a4:apps/api/db/migrations/0001_tenant_rls.sql:1-11 (c188989a4:docs/specs/modulos/M2-acceso-roles.md:25). O FORCE de `memberships` está em c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:15 | SD (System Design) | corrigir o ponteiro no PR de docs |
| G-14 | MÉDIA | Testes existem sem vínculo com IDs de requisito. A spec só tem T-1 (`git grep -n -E 'T-[0-9]+' c188989a4 -- docs/specs/modulos/M2-acceso-roles.md` retorna só c188989a4:docs/specs/modulos/M2-acceso-roles.md:96) e M2-1 a M2-3 (c188989a4:docs/specs/modulos/M2-acceso-roles.md:113-115) | SD (System Design), para os IDs; Integrações/API (C), para as tags nos testes | ver seção 5 |
| G-15 | MÉDIA | M1 consome o escopo de M2 por RLS, sem contrato de evento (c188989a4:apps/api/src/app.ts:810-813; c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts) | SD (System Design) | declarar o consumidor e o contrato depois do ADR-034 |
| G-16 | MÉDIA | M8 (cota por coeficiente) sem evento e sem consumidor declarado (ver seção 2) | SD (System Design) | declarar o consumidor depois do ADR-034 |
| G-17 | MÉDIA | M10 (consumo de coeficiente) sem evento (ver seção 2) | SD (System Design) | declarar o consumidor depois do ADR-034 |
| G-18 | MÉDIA | M13 (jurisdição) sem evento (ver seção 2) | SD (System Design) | declarar o consumidor depois do ADR-034 |
| G-19 | MÉDIA | M24 (taxIdTypes por país) sem evento de M2 (ver seção 2) | SD (System Design) | declarar o consumidor depois do ADR-034 |
| G-20 | MÉDIA | `access.support_session.started.v1` é emitido (c188989a4:apps/api/src/modules/platform/handlers.ts:166), mas o consumidor em platform e finance não está declarado (comando na seção 2) | SD (System Design) | declarar o consumidor e a trilha de auditoria |
| G-21 | MÉDIA | Cobertura não verificada linha a linha de três pendências de teste: T-2 (401, 400 e 403 do guard, c188989a4:apps/api/src/tenant/guard.ts:33, c188989a4:apps/api/src/tenant/guard.ts:35-38, c188989a4:apps/api/src/tenant/guard.ts:102), T-7 (ramo `mfaRequired`, c188989a4:apps/api/src/modules/platform/guard.ts:98) e T-11 (`requireEmailVerification`, c188989a4:apps/api/src/auth/auth.ts:53). `git grep -n -e requireEmailVerification -e mfaRequired c188989a4 -- apps/api/src/auth/http-flows.test.ts apps/api/src/auth/recovery-mfa.test.ts` retorna vazio (rc=1) | Segurança (C), para a cobertura de auth, guard e MFA | conferir cada ramo nos arquivos de T-2, T-7 e T-11; criar caso onde faltar; tag T-n no PR-7 |

### Decisões

- D1: a spec volta por PR de docs de SD (G-01). Este desenho não edita spec.
- D2: `supervisor_seguridad` entra em `memberships_roles_check` e no CHECK do convite. `platform_operator` sai de `memberships_roles_check` (G-04, G-05). T-3 garante que a lista de `roles.ts` e o CHECK do banco são iguais.
- D3: violação de CHECK vira erro de domínio, não 500 genérico (G-03).
- D4: gestão de membership (listar, alterar, remover) com auditoria, sob escopo decidido por SD (G-07). Alterar só `roles` já é exigido pelo teste de c188989a4:apps/api/src/tenant/membership-scope-rls.test.ts:212 (T-4).
- D5: eventos de membership só depois do ADR-034 aceito (G-09).

### Riscos

- R1: sem IDs RN-n ou AC-n, nenhum PR de código do M2 tem critério de aceite rastreável (G-01). Mitigação: PR-0 primeiro.
- R2: convite com `supervisor_seguridad` deve falhar no CHECK do convite (c188989a4:apps/api/db/migrations/0010_m2_invitations_audit.sql:20). Não reproduzido; inferência por leitura (G-03). Mitigação: PR-2.
- R3: trocar a constraint de `memberships` pode falhar se já houver linha com papel fora da nova lista (G-04). Mitigação: Banco de dados (C) verifica os dados antes da migração.
- R4: o dev store aceita papel que o banco recusa (c188989a4:apps/api/src/tenant/dev-store.ts:86). Os testes de dev divergem do banco. Mitigação: T-3 (G-04).
- R5: G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (G-12) bloqueiam rotas de plataforma novas e o export de dados.

### Ordem de PRs

Uma sequência, sem MVP:

- PR-0 (docs, SD): restaurar a spec M2 com as seções do template, RN, AC e T-n; corrigir índice e frontmatter; definir D-6; remover ou corrigir os arquivos inexistentes; separar o conteúdo de outros módulos (G-01, G-02, G-06, G-10, G-11, G-13). Bloqueia todos os outros.
- PR-1 (migração, Banco de dados (C)): incluir `supervisor_seguridad` em `memberships_roles_check` e no CHECK do convite; remover `platform_operator` de memberships; inclui T-3. Slot 0155 (G-04, G-05).
- PR-2 (API de convites, Integrações/API (C)): mapear violação de CHECK para erro de domínio; caso T-5 com `supervisor_seguridad` (G-03).
- PR-3 (API de memberships, Integrações/API (C)): `GET /v1/memberships`, `PATCH` e `DELETE /v1/memberships/:user_id` com auditoria, no escopo que SD decidir; T-4 como regressão (G-07).
- PR-4 (API de unidades, Integrações/API (C)): `GET /v1/units/export` com auditoria e T-9. Depende de D-6 no PR-0 e de G-COMPLIANCE-AUDIT (G-06, G-12).
- PR-5 (CI, Integrações/API (C)): teste de paridade entre catálogo e rotas (T-10; G-08).
- PR-6 (eventos, CTO e Integrações/API (C)): catálogo de eventos de membership e consumidores, depois do ADR-034 aceito (G-09, G-15 a G-20).
- PR-7 (testes, Integrações/API (C)): tags T-n nos testes existentes (T-1, T-2, T-5 a T-8, T-11, T-12; G-14). Cobertura de auth, guard e MFA, Segurança (C) (G-21).

Ordem de bloqueio: PR-0 antes de PR-1 a PR-7. G-PLATFORM-ADMIN antes de qualquer rota de plataforma nova. G-COMPLIANCE-AUDIT antes de PR-4.

## 5. Testes T-n

Não há IDs RN-n nem AC-n na spec de c188989a4 (comando na seção 1). T-1 está em c188989a4:docs/specs/modulos/M2-acceso-roles.md:96, e M2-1, M2-2 e M2-3 estão em c188989a4:docs/specs/modulos/M2-acceso-roles.md:113-115. Os demais T-n não têm RN de origem no texto (G-01 e G-14). Não reconstruir RN-1 a RN-13 aqui.

| T | verifica | liga a (c188989a4) | arquivo existente (c188989a4) | estado |
|---|---|---|---|---|
| T-1 | isolamento cross-tenant por `coproperty_id` | c188989a4:docs/specs/modulos/M2-acceso-roles.md:96; M2-2 em c188989a4:docs/specs/modulos/M2-acceso-roles.md:114 | c188989a4:apps/api/src/tenant/tenant-rls.test.ts; c188989a4:apps/api/src/tenant/cross-tenant-rls.test.ts; c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts | arquivos existem |
| T-2 | guard: 401 sem sessão, 400 sem header, 403 sem membership | c188989a4:apps/api/src/tenant/guard.ts:33, c188989a4:apps/api/src/tenant/guard.ts:35-38, c188989a4:apps/api/src/tenant/guard.ts:102 | c188989a4:apps/api/src/tenant/tenant-guard.test.ts; c188989a4:apps/api/src/tenant/guard-revocation.test.ts | arquivos existem; cobertura de cada código não verificada linha a linha (G-21) |
| T-3 | paridade entre a lista de papéis e `memberships_roles_check` | G-04, G-05; c188989a4:apps/api/src/auth/roles.ts:105 | nenhum teste de paridade com roles.ts. c188989a4:apps/api/src/auth/roles.test.ts existe, mas não cita `memberships_roles_check` (`git grep -n roles_check c188989a4 -- apps/api/src/auth/roles.test.ts`, rc=1). Busca repo-wide: `git grep -n memberships_roles_check c188989a4 -- apps packages` (rc=0) retorna também c188989a4:apps/api/src/modules/directorio/service.test.ts:341,353; os testes em c188989a4:apps/api/src/modules/directorio/service.test.ts:341,353 rejeitam papel inválido ('superuser' e array vazio); não comparam com roles.ts | NOVO TESTE (G-04) |
| T-4 | membership: UPDATE só em `roles` | c188989a4:apps/api/src/tenant/membership-scope-rls.test.ts:212 | c188989a4:apps/api/src/tenant/membership-scope-rls.test.ts | existe e cobre o caso |
| T-5 | convites: criar, aceitar, lote por unidade | G-03; a spec não tem item de convites (`git grep -n -i convid c188989a4 -- docs/specs/modulos/M2-acceso-roles.md`, rc=1) | c188989a4:apps/api/src/tenant/invitations.test.ts; c188989a4:apps/api/src/tenant/invitations-accept-http.test.ts; c188989a4:apps/api/src/tenant/invitations-batch-db.test.ts | arquivos existem; falta caso com `supervisor_seguridad` (G-03). Busca negativa: `git grep -n supervisor_seguridad c188989a4 -- 'apps/api/src/tenant/invitations*'` (rc=1) |
| T-6 | dev-auth inativo sem flag explícita | G-01; c188989a4:apps/api/src/tenant/guard.ts:58 | c188989a4:apps/api/src/tenant/dev-auth.test.ts | arquivo existe |
| T-7 | MFA obrigatório para papel de plataforma | M2-3 em c188989a4:docs/specs/modulos/M2-acceso-roles.md:115 ("MFA plugin implementado"); a exigência está no código, c188989a4:apps/api/src/modules/platform/guard.ts:98 | c188989a4:apps/api/src/auth/recovery-mfa.test.ts | arquivo existe; cobertura de `mfaRequired` não verificada (G-21) |
| T-8 | operador de suporte do tenant A não vê nem escreve a sessão do tenant B, e tudo é revertido (título do teste em c188989a4:apps/api/src/tenant/platform-support-session-ab.test.ts:53) | G-01; c188989a4:apps/api/db/migrations/0022_platform_support_session.sql; c188989a4:apps/api/src/modules/platform/handlers.ts:166 | c188989a4:apps/api/src/tenant/platform-support-session-ab.test.ts | arquivo existe |
| T-9 | export de unidades com auditoria | G-06 | nenhum (`git grep -n 'units/export' c188989a4 -- apps packages docs`, rc=1) | NOVO TESTE (G-06) |
| T-10 | paridade entre catálogo e rotas | G-08 | parcial: c188989a4:apps/api/src/openapi/build-spec.test.ts:17-23 e c188989a4:apps/api/src/openapi/build-spec.ts:313-314 existem; NOVO TESTE para método+caminho (G-08) | NOVO TESTE (G-08) |
| T-11 | e-mail verificado obrigatório no login | c188989a4:apps/api/src/auth/auth.ts:53 | c188989a4:apps/api/src/auth/http-flows.test.ts | arquivo existe; cobertura de `requireEmailVerification` não verificada (G-21) |
| T-12 | reset de senha com token de uso único | G-01 | c188989a4:apps/api/src/auth/recovery-mfa.test.ts; c188989a4:apps/api/src/auth/email-sender.test.ts | arquivos existem |

Limites desta análise: não executei testes nem migrações. Não revisei linha a linha a semântica do guard, a cobertura de cada T-n nem o ramo `mfaRequired` além de c188989a4:apps/api/src/modules/platform/guard.ts:98; essa cobertura é a pendência G-21. L-01 não aparece em c188989a4:docs/specs/modulos/M1-directorio.md (`git grep -n L-01 c188989a4 -- docs/specs/modulos/M1-directorio.md`, rc=1), então não entra neste desenho. Fora desse arquivo, `git grep -n L-01 c188989a4 -- docs` acha substrings em PL-01 e CL-01 de outros documentos (por exemplo c188989a4:docs/archive/2026-12/programa/antifraude-matriz-acoes-criticas.md:277 e c188989a4:docs/archive/2026-12/programa/pesquisa-fraudes-administracion-ph.md:66) e um ID L-01 de outro desenho sobre inadimplência (c188989a4:docs/desenhos/2026-12/inadimplencia/06-cobertura-lacunas.md:48); nenhum se refere ao M1. Este arquivo é a única escrita feita.
