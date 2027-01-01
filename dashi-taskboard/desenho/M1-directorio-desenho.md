Âncora: c188989a4 (main, data 2026-12-17)

# M1 Directorio y onboarding: desenho de sistema

**Regras deste desenho.** Fonte de verdade: somente o commit `c188989a4`, lido com `git show c188989a4:<caminho>` e `git grep -n <termo> c188989a4 -- <caminho>`. Nenhuma citação usa a árvore de trabalho, arquivos do disco, o índice do git ou outro commit. Formato de citação: `c188989a4:caminho:linha` (ou `:início-fim`). Toda busca negativa (resultado vazio) tem o comando exato na lista da seção 3.1 (BN-01 a BN-30; BN-30 tem saída, ver 3.1), refeito no próprio commit. Buscas que devolvem resultado aparecem como busca positiva, com as linhas citadas.

## 1. Fluxo do módulo

```mermaid
flowchart TD
  subgraph PLAT["Plataforma: L1 para L2"]
    P1["Conta da administradora: tenant_created (c188989a4:apps/api/src/modules/platform/onboarding.ts:110)"]
    P2["Administrador convidado: admin_invited (c188989a4:apps/api/src/modules/platform/onboarding.ts:150)"]
    P3["Vínculo coproperty_management ACTIVE exigido pelo guard (c188989a4:apps/api/src/tenant/guard.ts:117-120)"]
    P1 --> P2 --> P3
  end

  subgraph INV["Inventário: admin_ph e director escrevem unidades; só admin_ph cria personas"]
    U1["POST /v1/units: admin_ph e director (c188989a4:apps/api/src/openapi/catalog.ts:1324; c188989a4:apps/api/src/app.ts:812; c188989a4:apps/api/src/modules/directorio/handlers.ts:77-82,191-193)"]
    U2["POST /v1/persons: só admin_ph (c188989a4:apps/api/src/openapi/catalog.ts:1349; c188989a4:apps/api/src/app.ts:821; c188989a4:apps/api/src/modules/directorio/handlers.ts:66-71,237-238)"]
    VINC["Vínculo persona-unidad: sem rota no catálogo (LACUNA L-07; busca BN-01)"]
    IMP["POST /v1/onboarding/imports (c188989a4:apps/api/src/openapi/catalog.ts:1358; c188989a4:apps/api/src/modules/directorio/handlers.ts:312)"]
    LIN{"Linha válida?"}
    REL["Linha inválida vai para failed e as válidas seguem (c188989a4:apps/api/src/modules/directorio/onboarding.ts:262-274)"]
    LOTE["Gravação em lotes de 200 (c188989a4:apps/api/src/modules/directorio/service.ts:215,541-542)"]
    U1 --> U2 --> VINC
    IMP --> LIN
    LIN -->|"não"| REL
    LIN -->|"sim"| LOTE
  end

  subgraph COEF["Coeficiente: ciclo de versão"]
    D["draft: POST /v1/coefficients/versions (c188989a4:apps/api/src/modules/directorio/service.ts:691-700, sem checagem de soma; busca BN-30)"]
    PUB{"publish: soma exata igual a 100 (c188989a4:apps/api/src/modules/directorio/service.ts:785-787)"}
    E422["CoefficientSumError (c188989a4:apps/api/src/modules/directorio/service.ts:790)"]
    PB["published (c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:21)"]
    SUP["superseded (imutável)"]
    D --> PUB
    PUB -->|"não"| E422
    PUB -->|"sim"| PB
    PB -->|"nova versão publicada"| SUP
  end

  subgraph LEIT["Leitura por papel"]
    R1["admin_ph: unidades, personas e coeficientes (c188989a4:apps/api/src/modules/directorio/handlers.ts:92-98)"]
    R2["director e consejo: personas e coeficientes, em nível reduzido (c188989a4:apps/api/src/modules/directorio/handlers.ts:92-98)"]
    R3["staff: só unidades (c188989a4:apps/api/src/modules/directorio/handlers.ts:105-113)"]
    R4["copropietario e residente: 403 em GET /v1/units, GET /v1/persons e GET /v1/coefficients/current (c188989a4:apps/api/src/modules/directorio/handlers.ts:92-98,105-113; c188989a4:apps/api/src/openapi/catalog.ts:1367-1372)"]
    R5["residente e copropietario: GET /v1/units/mine (c188989a4:apps/api/src/openapi/catalog.ts:1276; c188989a4:apps/api/src/modules/directorio/handlers.ts:181-189)"]
    R6["copropietario: coeficiente da própria unidade (LACUNA L-06)"]
  end

  PB --> R1
  PB --> R2
  PB --> R3
  PB --> R4
  PB -.-> R6

  EVT["Eventos de domínio: nenhum emitido por directorio (busca BN-02; ADR-034 em proposed: c188989a4:docs/architecture/adr/README.md:39)"]
  AUD["Trilha de escrita RN-7: ausente (LACUNA L-05; busca BN-03). Registro M53 em c188989a4:apps/api/src/security/critical-actions.ts:321,335,814,921,1911,1925"]
  M8["M8 cartera: unitsOfUser duplicado (c188989a4:apps/api/src/modules/cartera/handlers.ts:59); sem leitura de coeficiente (LACUNA L-09; busca BN-04)"]
  M10["M10 asambleas: quórum recebido por parâmetro (c188989a4:apps/api/src/modules/assembly/domain.ts:135); o comentário em c188989a4:apps/api/src/modules/assembly/domain.ts:129 diz que o valor vem de jurisdiction_rule; sem leitura de coeficiente M1 (LACUNA L-10; buscas BN-05 e BN-21)"]
  U1 --> AUD
  U1 -.->|"sem evento"| EVT
  PB -.-> M8
  PB -.-> M10
```

Estados do coeficiente: `draft`, `published`, `superseded` (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:21`).
Estados da vinculação L1 para L2: `PENDING_ONBOARDING`, `ACTIVE`, `SUSPENDED`, `TRANSFERRING`, `TERMINATED` (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:32`).

## 2. Integrações

Eventos seguem a família do ADR-034: `<contexto>.<agregado>.<fato>.v<n>`, quatro segmentos mais versão (`c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:25`). O ADR está em `proposed` (`c188989a4:docs/architecture/adr/README.md:39`). Exemplos de nomes no código: `c188989a4:packages/contracts/src/events.ts:102,104`. A spec de M1 em c188989a4 não tem seção de eventos: busca BN-25 vazia, então nenhum nome de evento é da spec neste commit.

| Módulo vizinho | Direção | Evento (ADR-034) | Existe no código (c188989a4) | Estado |
|---|---|---|---|---|
| M2 acesso-roles (papéis e guard) | M2 para M1 | nenhum (chamada síncrona) | `c188989a4:apps/api/src/modules/directorio/handlers.ts:4` (hasAnyRole); `c188989a4:apps/api/src/modules/directorio/handlers.ts:69,80` (forbiddenRole) | PRESENTE |
| M2 convites por unidade | M1 para M2 | nenhum | `c188989a4:apps/api/src/openapi/catalog.ts:780`; `c188989a4:apps/api/src/tenant/invitations.ts:173-179` | PRESENTE. Convida, não vincula persona a unidad (L-07). Não citado na spec (L-18; busca BN-16) |
| M2 papéis no banco | M2 grava em memberships | nenhum | `c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81`; papéis canônicos em `c188989a4:apps/api/src/auth/roles.ts:7-26` | DIVERGÊNCIA (L-04) |
| M8 cartera (unidades) | M1 para M8 | nenhum | cópia em `c188989a4:apps/api/src/modules/cartera/handlers.ts:59,190,206`; canônico em `c188989a4:apps/api/src/modules/directorio/service.ts:833` | PARCIAL. Duplicado (L-09) |
| M8 cartera (coeficiente, Ley 675) | M1 para M8 | nenhum no código; a spec pede em `c188989a4:docs/specs/modulos/M1-directorio.md:128` | busca BN-04 vazia | LACUNA (L-09) |
| M10 asambleas | M1 para M10 | nenhum | `c188989a4:apps/api/src/modules/assembly/domain.ts:129` é comentário que diz que o parâmetro vem de jurisdiction_rule; `computeQuorum` recebe o valor por parâmetro (`c188989a4:apps/api/src/modules/assembly/domain.ts:135`); nenhum leitor de quorum.required_coefficient em apps/api/src (`git grep -n quorum.required_coefficient c188989a4 -- apps/api/src`, só o comentário). Só testes usam coefficient_version: `c188989a4:apps/api/src/modules/assembly/assembly-vote-db.test.ts:42,62`. A spec de M10 não menciona coeficiente (busca BN-22 vazia) | LACUNA (L-10) |
| M13 fiscal e legado | M13 para M1 (migração de legado U36, U48) | nenhum | busca BN-06 vazia | LACUNA (L-16) |
| M53 registro de ações | M1 para M53 | nenhum (registro, não emissão) | `c188989a4:apps/api/src/security/critical-actions.ts:321,335` (coefficient.version.create e publish); `c188989a4:apps/api/src/security/critical-actions.ts:814` (directory.units.import); `c188989a4:apps/api/src/security/critical-actions.ts:921` (directory.person.create); `c188989a4:apps/api/src/security/critical-actions.ts:1911,1925` (directory.unit.create e update) | PRESENTE como registro. Não é trilha de escrita RN-7 (L-05) |
| M73 eventos e outbox | M1 para M73 | proposta ainda sem nome em c188989a4, pois a spec não tem a seção; padrão em `c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:25` | busca BN-02 vazia. M73 com dono CTO + Arquitetura e estado pendente CTO: `c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43` | LACUNA (L-08) |
| Plataforma L1 para L2 | plataforma para M1 | nenhum | `c188989a4:apps/api/src/modules/platform/onboarding.ts:110,150`; `c188989a4:apps/api/src/tenant/guard.ts:117-120` | PRESENTE |
| M67 espaço | M1 para M67 (DuplicateRecordError; árvore espacial) | nenhum | `c188989a4:apps/api/src/modules/spatial/handlers.ts:8,139`; rotas em `c188989a4:apps/api/src/openapi/catalog.ts:1284,1299,1306,1315` | PRESENTE. Não citado na spec (L-18; busca BN-17) |
| Operações (reservas, unidades do usuário) | M1 para operations | nenhum (síncrono) | `c188989a4:apps/api/src/modules/operations/handlers.ts:98,301,438`; `c188989a4:apps/api/src/modules/operations/store.ts:32,1122` | PRESENTE |
| Pacotes de país (CO, MX, AR, PY, UY, CL) | país para M1 (regra de soma, zero, retenção) | nenhum | busca BN-07 vazia | LACUNA (L-11) |
| M28 homônimo; M31 traspaso | fora de escopo | nenhum | `c188989a4:docs/specs/modulos/M1-directorio.md:48-49` (out) | Fora de escopo |

## 3. Inventário de rotas da spec

Chaves exatas do catálogo em c188989a4 (`c188989a4:apps/api/src/openapi/catalog.ts`). Registro em `c188989a4:apps/api/src/app.ts`. A spec de c188989a4 não tem seção de API (§6 é "Risco e Fora de Escopo", `c188989a4:docs/specs/modulos/M1-directorio.md:146`), então a coluna "Spec" cita só o lugar onde a rota é mencionada, ou a busca negativa que mostra que não é.

| Chave exata | Status | Evidência (c188989a4) | Spec (c188989a4) |
|---|---|---|---|
| `GET /v1/units` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1260`; `c188989a4:apps/api/src/app.ts:811` | `c188989a4:docs/specs/modulos/M1-directorio.md:77` (admin), `c188989a4:docs/specs/modulos/M1-directorio.md:82` (staff) |
| `GET /v1/units/mine` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1276` (roles `RESIDENT_ROLES`, `c188989a4:apps/api/src/openapi/catalog.ts:461`); `c188989a4:apps/api/src/app.ts:810`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:181-189` | não citada (busca BN-12 vazia); a spec pede a unidade própria em `c188989a4:docs/specs/modulos/M1-directorio.md:78` |
| `POST /v1/units` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1324`; `c188989a4:apps/api/src/app.ts:812`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:77-82,191-218` (admin_ph e director) | `c188989a4:docs/specs/modulos/M1-directorio.md:77` |
| `PATCH /v1/units/:id` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1333`; `c188989a4:apps/api/src/app.ts:813`; mudança de coeficiente recusada em `c188989a4:apps/api/src/modules/directorio/handlers.ts:272` | não citada (busca BN-13 vazia) |
| `GET /v1/persons` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1341`; `c188989a4:apps/api/src/app.ts:819`; reduzido por nível em `c188989a4:apps/api/src/modules/directorio/handlers.ts:117,231` | `c188989a4:docs/specs/modulos/M1-directorio.md:77` |
| `POST /v1/persons` | PRESENTE (só admin_ph) | `c188989a4:apps/api/src/openapi/catalog.ts:1349`; `c188989a4:apps/api/src/app.ts:821`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:66-71,237-238` | `c188989a4:docs/specs/modulos/M1-directorio.md:77` |
| `POST /v1/onboarding/imports` | PRESENTE, com 201 e roles ADMIN_PH e DIRECTOR | `c188989a4:apps/api/src/openapi/catalog.ts:1358-1365`; `c188989a4:apps/api/src/app.ts:820`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:312-349` (`failed` em `c188989a4:apps/api/src/modules/directorio/handlers.ts:336`, 201 em `c188989a4:apps/api/src/modules/directorio/handlers.ts:342`) | `c188989a4:docs/specs/modulos/M1-directorio.md:43` (import atômico), `c188989a4:docs/specs/modulos/M1-directorio.md:77` |
| `GET /v1/coefficients/current` | PRESENTE. Copropietário recebe 403 | `c188989a4:apps/api/src/openapi/catalog.ts:1367-1372`; `c188989a4:apps/api/src/app.ts:814`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:92-98,350-352` | `c188989a4:docs/specs/modulos/M1-directorio.md:78` pede coeficiente próprio (L-06) |
| `POST /v1/coefficients/versions` | PRESENTE. Sem checagem de soma (BN-30: nenhuma linha de soma em 691-743) | `c188989a4:apps/api/src/openapi/catalog.ts:1374`; `c188989a4:apps/api/src/app.ts:815`; `c188989a4:apps/api/src/modules/directorio/service.ts:691-700` | `c188989a4:docs/specs/modulos/M1-directorio.md:42` |
| `POST /v1/coefficients/versions/:id/publish` | PRESENTE | `c188989a4:apps/api/src/openapi/catalog.ts:1383`; `c188989a4:apps/api/src/app.ts:816`; `c188989a4:apps/api/src/modules/directorio/service.ts:748-790` | `c188989a4:docs/specs/modulos/M1-directorio.md:42` |
| `POST /v1/memberships/invitations/batch-by-unit` | PRESENTE (convite, M2) | `c188989a4:apps/api/src/openapi/catalog.ts:780`; `c188989a4:apps/api/src/tenant/invitations.ts:173-179` | não citada (busca BN-14 vazia) |
| `GET /v1/space-nodes` | PRESENTE (M67) | `c188989a4:apps/api/src/openapi/catalog.ts:1284` | não citada (busca BN-15 vazia) |
| `GET /v1/space-nodes/validation` | PRESENTE (M67) | `c188989a4:apps/api/src/openapi/catalog.ts:1299` | não citada (busca BN-15 vazia) |
| `POST /v1/space-nodes` | PRESENTE (M67) | `c188989a4:apps/api/src/openapi/catalog.ts:1306` | não citada (busca BN-15 vazia) |
| `POST /v1/space-nodes/template` | PRESENTE (M67) | `c188989a4:apps/api/src/openapi/catalog.ts:1315` | não citada (busca BN-15 vazia) |
| `GET /v1/units/export` | AUSENTE | busca BN-08 vazia (sem resultado no catálogo nem em `c188989a4:apps/api/src/app.ts`) | `c188989a4:docs/specs/modulos/M1-directorio.md:27` diz "implementados"; `c188989a4:docs/specs/modulos/M1-directorio.md:44` diz "Export de directorio (rota pendente de D-6)" com estado "out" (L-03) |
| Vínculo persona-unidad (sem chave de rota) | AUSENTE | busca BN-01 vazia. O único vínculo garantido é um índice único parcial (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:101`) | `c188989a4:docs/specs/modulos/M1-directorio.md:41` (M1-R002) (L-07) |
| Anonimização de persona (sem chave de rota) | AUSENTE | buscas BN-09 e BN-10 vazias | não implementada em apps/api/src/modules/directorio (BN-09) nem na spec M1 (BN-10); o pacote CO define a regra como rota futura (`c188989a4:country_packs/CO/data_protection.json:5`) (L-15) |

### 3.1 Buscas negativas

Cada item abaixo é uma busca cujo resultado é vazio no commit `c188989a4`, exceto BN-30, que tem saída; nela a ausência de checagem de soma é lida pelos números de linha do intervalo 691-743. Qualquer lacuna ou teste ausente que diz "busca BN-xx" ou "busca vazia" remete a este bloco. Refazer no mesmo commit antes de usar o resultado.

- **BN-01** `git grep -n -i -E "persona.*unit|unit.*persona|person.*unit" c188989a4 -- apps/api/src/openapi/catalog.ts`
- **BN-02** `git grep -n -i -E "outbox|emit" c188989a4 -- apps/api/src/modules/directorio`
- **BN-03** `git grep -n -i audit c188989a4 -- apps/api/src/modules/directorio`
- **BN-04** `git grep -n -i coef c188989a4 -- apps/api/src/modules/cartera`
- **BN-05** `git grep -n -E "coefficientVersion|coefficient_version|coefficientVersions" c188989a4 -- apps/api/src/modules/assembly ':!*.test.ts'` (leitura de coeficiente de M1 fora de testes de M10)
- **BN-06** `git grep -n -i -E "legado|legacy" c188989a4 -- apps/api/src/modules/directorio`
- **BN-07** `git grep -n country_packs c188989a4 -- apps packages scripts`
- **BN-08** `git grep -nF "/v1/units/export" c188989a4 -- apps`
- **BN-09** `git grep -n -i anonim c188989a4 -- apps/api/src/modules/directorio`
- **BN-10** `git grep -n -i anonim c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-11** `git grep -n jurisdiction_rule c188989a4 -- apps/api/src/modules/directorio`
- **BN-12** `git grep -nF "/v1/units/mine" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-13** `git grep -nF "/v1/units/" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-14** `git grep -nF "batch-by-unit" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-15** `git grep -nF "space-nodes" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-16** `git grep -n -i -E "invitation|convite" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-17** `git grep -n -i -E "M67|spatial|espacial" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-18** `git grep -n -i -E "coefficient.*zero|value: 0" c188989a4 -- apps/api/src/modules/directorio apps/api/src/tenant`
- **BN-19** `git grep -n -i copropietario c188989a4 -- apps/api/src/modules/directorio/read-roles.test.ts apps/api/src/modules/directorio/directorio-wifi-contract.test.ts apps/api/src/modules/directorio/handlers.test.ts`
- **BN-20** `git grep -n -E "supervisor_seguridad|platform_(support|finance|compliance|sales)|support_break_glass" c188989a4 -- apps/api/src/modules/directorio`
- **BN-21** `git grep -n -i -E "vigente|current" c188989a4 -- 'apps/api/src/modules/assembly/*.test.ts'`
- **BN-22** `git grep -n -i coef c188989a4 -- docs/specs/modulos/M10-asambleas.md`
- **BN-23** `git grep -n -w -E "CEO|CPO" c188989a4 -- docs/time docs/modulos/README.md`
- **BN-24** `git grep -n -i Arrayanes c188989a4 -- apps/api/src`
- **BN-25** `git grep -n -i -E "^#+ .*evento" c188989a4 -- docs/specs/modulos/M1-directorio.md`
- **BN-26** `git grep -n -E "m1-directorio-rls" c188989a4 -- .github`
- **BN-27** `git grep -n . c188989a4 -- country_packs/CL/jurisdiction_rule.json` (saída vazia, rc=1: caminho inexistente no commit)
- **BN-28** `git grep -n . c188989a4 -- apps/api/src/modules/bank-adapters/bank-adapter.interface.ts` (saída vazia, rc=1)
- **BN-29** `git grep -n . c188989a4 -- apps/api/src/modules/fiscal/providers/sat-adapter.ts` (saída vazia, rc=1)
- **BN-30** `git grep -n -i -E "sum|soma" c188989a4 -- apps/api/src/modules/directorio/service.ts` (resultado não vazio: linhas 210, 222, 239, 438, 440, 441, 443, 444, 521, 635, 651, 659, 674-676, 681, 686, 690, 785-787, 790; nenhuma linha no intervalo 691-743 de `createCoefficientVersion`, cuja linha 690 diz que a soma não é checada)

Buscas positivas usadas como evidência (resultado não vazio):

- **PB-1** `git grep -n -E "^(> )?## " c188989a4 -- docs/specs/modulos/M1-directorio.md`: cabeçalhos de nível 2 nas linhas 35, 58, 71, 84, 124, 139, 146 e 152.
- **PB-2** `git grep -n -i zero c188989a4 -- docs/specs/modulos/M1-directorio.md`: linhas 102 e 114 (regras de país, sem valor fixado); a linha 91 diz só zero mudança no core.
- **PB-3** `git grep -n -F "M1-9" c188989a4 -- docs/specs/modulos/M1-directorio.md`: linhas 78 e 81, ambas na matriz de partes; nenhuma na seção 7 (backlog, a partir da linha 152).
- **PB-4** `git grep -n -E "coefficients/current" c188989a4 -- 'apps/api/src/**/*.test.ts'`: admin (`c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:240`), admin_ph em copropiedade B (`c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:270`), director e consejo (`c188989a4:apps/api/src/modules/directorio/read-roles.test.ts:201-205`) e staff com 403 (`c188989a4:apps/api/src/modules/ceo-decisions-2026-12-10.test.ts:129`).
- **PB-5** `git grep -n -E "TEST_DATABASE_URL" c188989a4 -- .github`: `c188989a4:.github/workflows/ci.yml:121,155,642,963`.
- **PB-6** `git grep -n -i -E "jurisdiction" c188989a4 -- apps/api/src/modules/directorio`: única ocorrência em `c188989a4:apps/api/src/modules/directorio/proxy-power/domain.ts:57`, comentário sobre limite de procuração, não leitura de jurisdiction_rule.
- **PB-7** `git grep -n -F "D-6" c188989a4 -- docs/specs/modulos/M1-directorio.md`: linhas 44 e 77, ambas referências; nenhuma define D-6.
- **PB-8** `git show --format= --stat c188989a4 -- docs/specs/modulos/M1-directorio.md`: "1 file changed, 141 insertions(+), 273 deletions(-)".

## 4. Lacunas e melhorias

Severidade: P0 bloqueia merge ou piloto, ou gera risco legal ou de privacidade. P1 é regra da spec não cumprida ou risco de integração. P2 é contrato ou cobertura incompleta. P3 é nomenclatura.

**Premissas verificadas no commit.**

1. Spec de M1 com 171 linhas (`git show c188989a4:docs/specs/modulos/M1-directorio.md | wc -l`). O próprio c188989a4 fez a redução: PB-8, 141 inserções e 273 remoções nesse arquivo. Esta é a L-01.
2. Spec de M2 com 126 linhas (`git show c188989a4:docs/specs/modulos/M2-acceso-roles.md | wc -l`). Seções presentes: 1, 2, 3, 4, 5 e 7 (`git grep -n "^## " c188989a4 -- docs/specs/modulos/M2-acceso-roles.md`: linhas 33, 71, 81, 94, 101 e 107). Faltam §6 e §8 em diante.
3. CHECK `memberships_roles_check`: `git grep -n memberships_roles_check c188989a4 -- 'apps/api/db/migrations/*.sql'` mostra só a migração 0008 (linhas 80-81, `c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81` para a lista). Nenhuma migração SQL posterior a redefine.
4. `GET /v1/units/export` ausente: BN-08 vazia.
5. Pacote CL sem `jurisdiction_rule.json`: BN-27 vazia (rc=1), apesar de `c188989a4:docs/specs/modulos/M1-directorio.md:17` listar CL.

**Donos (todos conferidos no commit).**

- **SD** (system designer): dono de M1 em `c188989a4:docs/modulos/README.md:50` (linha da tabela de módulos com coluna Dono = SD; definição da coluna em `c188989a4:docs/modulos/README.md:41`). Dono de M2, M8, M10 e M13 em `c188989a4:docs/modulos/README.md:51,57,59,62`.
- **Julio** (decisor de produto e de regra): `c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:3` ("Só do Julio") e `c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:30` (exemplo de decisão registrada por Julio).
- **DB** (time Banco de Dados), **Segurança**, **Integrações/API** e **FDE**: papéis da tabela em `c188989a4:docs/time/README.md:19-22`, com nível C por time em `c188989a4:docs/time/README.md:35`. Segurança responde por workflows (`c188989a4:docs/time/README.md:20`), e DB por migrações e testes de banco (`c188989a4:docs/time/README.md:19`).
- **CTO + Arquitetura** são donos da decisão de evento: `c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43` diz "Dono: CTO + Arquitetura" e estado pendente CTO. Julio como decisor de produto é inferência deste desenho, não o que a linha citada diz.
- **CEO** e **CPO** não são donos neste desenho. BN-23 vazia: não há papel CEO ou CPO na carta de papéis nem no índice de módulos. CEO aparece como referência a decisão provisória em `c188989a4:docs/modulos/auditoria-2026-12/grupo-m46-m58.md:105` ("provisória (CEO D-R1/D-J)"). CPO aparece em comentário de código (`c188989a4:apps/api/src/modules/operations/sac-policy.ts:19`), sem papel de dono.

### 4.1 Lacunas

| ID | Sev | Lacuna | Evidência (c188989a4) | Dono |
|---|---|---|---|---|
| L-01 | P0 | Spec de M1 regredida no próprio commit. O frontmatter diz `auditado` e 100 %, o índice diz `parcial` e 70 %. A spec tem 171 linhas e não tem seção de RN, AC, modelo, API, eventos ou perguntas. Testes e riscos existem só como §5 Testing Cross-Tenant (`c188989a4:docs/specs/modulos/M1-directorio.md:139`) e §6 Risco e Fora de Escopo (`c188989a4:docs/specs/modulos/M1-directorio.md:146`), fora da numeração do template (§10 e §13). Das 15 seções do template só 1 a 7 existem, com §5 duplicado. O texto afirma "15 seções" e rotas em `c188989a4:apps/api/src/app.ts:439-449` | `c188989a4:docs/specs/modulos/M1-directorio.md:3-4`, `c188989a4:docs/specs/modulos/M1-directorio.md:21`, `c188989a4:docs/specs/modulos/M1-directorio.md:27`; cabeçalhos PB-1; resíduos de conversão `c188989a4:docs/specs/modulos/M1-directorio.md:22` e `c188989a4:docs/specs/modulos/M1-directorio.md:42` (prefixo `NN|`); template `c188989a4:docs/templates/modulo-spec.md:27-182`; índice `c188989a4:docs/modulos/README.md:50`; busca BN-25 vazia | SD (spec, `c188989a4:docs/modulos/README.md:50`) |
| L-02 | P0 | Import não atômico. A spec exige import atômico (M1-R004). O código grava por linha, em lotes de 200, e mantém as linhas válidas quando há rejeitadas. Três testes afirmam o comportamento oposto ao da spec | spec `c188989a4:docs/specs/modulos/M1-directorio.md:43`; `c188989a4:apps/api/src/modules/directorio/service.ts:215` (lote 200), `c188989a4:apps/api/src/modules/directorio/service.ts:242` (comentário "#355"), `c188989a4:apps/api/src/modules/directorio/service.ts:418` (validação por linha), `c188989a4:apps/api/src/modules/directorio/service.ts:443` (checagem de soma só sem falhas), `c188989a4:apps/api/src/modules/directorio/service.ts:541-542` (lotes), `c188989a4:apps/api/src/modules/directorio/service.ts:560` (draft só sem falhas); `c188989a4:apps/api/src/modules/directorio/onboarding.ts:262-274`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:336,342`; testes `c188989a4:apps/api/src/modules/directorio/service.test.ts:168`, `c188989a4:apps/api/src/modules/directorio/service.test.ts:202` e `c188989a4:apps/api/src/modules/directorio/onboarding.test.ts:37` | Julio (decisão de produto, `c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:3`); SD (implementação) |
| L-03 | P1 | Export contraditório e ausente. A spec diz que está implementado (`c188989a4:docs/specs/modulos/M1-directorio.md:27`) e, ao mesmo tempo, que está fora de escopo com rota pendente de D-6 (`c188989a4:docs/specs/modulos/M1-directorio.md:44`). D-6 não tem definição no corpo da spec M1 (PB-7, linhas 44 e 77, só referências); no commit aparece como pendente (spec `c188989a4:docs/specs/modulos/M1-directorio.md:44`; `c188989a4:docs/desenhos/2026-12/ocupacao/01-estado-atual-evidencia.md:172`, "pendente D-6 do M1"), como "D-6 de M1" (`c188989a4:docs/archive/2026-12/programa/antifraude-matriz-acoes-criticas.md:339`) e como "D-6 aceita" (`c188989a4:docs/archive/2026-12/programa/backlog-goal-2026-12-10.tsv:8`). Registrar o conflito | spec `c188989a4:docs/specs/modulos/M1-directorio.md:27`, `c188989a4:docs/specs/modulos/M1-directorio.md:44`; BN-08 (catálogo sem `GET /v1/units/export`) | SD (spec e rota); Julio (decide D-6) |
| L-04 | P1 | CHECK `memberships_roles_check` não inclui `supervisor_seguridad`, `platform_support`, `platform_finance`, `platform_compliance`, `platform_sales` nem `support_break_glass`. Entre os papéis `platform_*`, só `platform_operator` está na lista. A exclusão já é conhecida no código (comentário), e `supervisor_seguridad` é papel real de porta e de dev-store. Efeito em runtime não testado (T-21) | `c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81` vs `c188989a4:apps/api/src/auth/roles.ts:7-13,23,26`; `c188989a4:apps/api/src/tenant/owner-write.ts:106`; `c188989a4:apps/api/src/access/door-unlock-rules.ts:5`; `c188989a4:apps/api/src/tenant/dev-store.ts:86` | DB (time Banco de Dados, migração, `c188989a4:docs/time/README.md:19`); SD (M2, `c188989a4:docs/modulos/README.md:51`) |
| L-05 | P1 | Trilha de escrita (auditoria) ausente. A spec pede que o administrador exporte "com auditoria" (`c188989a4:docs/specs/modulos/M1-directorio.md:77`). Busca BN-03 vazia. O registro M53 existe mas não é trilha de escrita | BN-03 (acima); spec `c188989a4:docs/specs/modulos/M1-directorio.md:77`; `c188989a4:apps/api/src/security/critical-actions.ts:321,335,814,921,1911,1925` | SD |
| L-06 | P1 | Copropietário não lê o próprio coeficiente. A spec pede (`c188989a4:docs/specs/modulos/M1-directorio.md:78`). O código dá 403 em `GET /v1/coefficients/current` (só admin, director e consejo) e em `GET /v1/units` (`c188989a4:apps/api/src/modules/directorio/handlers.ts:105-113`). `GET /v1/units/mine` entrega só unidades. Não há teste de coeficiente com copropietário (BN-19 vazia; PB-4 lista só admin, admin_ph em copropiedade B, director, consejo e staff). A spec cita "M1-9" (PB-3), identificador que não aparece na seção 7 (backlog, a partir de `c188989a4:docs/specs/modulos/M1-directorio.md:152`) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:78`, `c188989a4:docs/specs/modulos/M1-directorio.md:79`, `c188989a4:docs/specs/modulos/M1-directorio.md:81` ("código atual nega; divergência M1-9"); `c188989a4:apps/api/src/openapi/catalog.ts:1276,1367-1372`; `c188989a4:apps/api/src/modules/directorio/handlers.ts:92-98,105-113,181-189` | Julio (quem vê coeficiente); SD (código) |
| L-07 | P1 | Vínculo persona-unidad sem rota. A spec pede copropietários e residentes vinculados à unidad (`c188989a4:docs/specs/modulos/M1-directorio.md:41`). O banco garante um copropietário ativo por unidad (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:101`). Não há rota de vínculo: o único endpoint ligado à unidad convida (`c188989a4:apps/api/src/openapi/catalog.ts:780`) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:41`; `c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:101`; `c188989a4:apps/api/src/openapi/catalog.ts:780`; teste do índice único parcial `c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:116`; busca BN-01 | SD |
| L-08 | P1 | Eventos de domínio inexistentes. A spec de c188989a4 não tem seção de eventos. ADR-034 define quatro segmentos mais versão e está `proposed`. M73 deixa o evento pendente de CTO. Busca BN-02 vazia | `c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:25`; `c188989a4:docs/architecture/adr/README.md:39`; `c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43`; `c188989a4:packages/contracts/src/events.ts:102,104` (exemplos); BN-02 | CTO + Arquitetura (`c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43`); Julio como decisor de produto (inferência deste desenho); SD (implementação) |
| L-09 | P1 | M8 sem contrato de coeficiente, e escopo de unidade duplicado. A spec pede cota por coeficiente (`c188989a4:docs/specs/modulos/M1-directorio.md:128`). Cartera não tem nenhuma leitura de coeficiente (BN-04). `unitsOfUser` está copiado | spec `c188989a4:docs/specs/modulos/M1-directorio.md:128`; `c188989a4:apps/api/src/modules/cartera/handlers.ts:59,190,206`; `c188989a4:apps/api/src/modules/directorio/service.ts:833` | SD (M8, `c188989a4:docs/modulos/README.md:57`) |
| L-10 | P1 | M10 sem leitura do coeficiente de M1. A spec de M1 diz que M10 consome o coeficiente (`c188989a4:docs/specs/modulos/M1-directorio.md:129`). O comentário em `c188989a4:apps/api/src/modules/assembly/domain.ts:129` diz que o quórum vem de jurisdiction_rule; `computeQuorum` recebe o valor por parâmetro (`c188989a4:apps/api/src/modules/assembly/domain.ts:135`), e nenhum leitor de quorum.required_coefficient existe em apps/api/src (`git grep -n quorum.required_coefficient c188989a4 -- apps/api/src`, só o comentário em `c188989a4:apps/api/src/modules/assembly/domain.ts:129`). Fora de testes, M10 não lê coefficient_version (BN-05); nenhum teste de M10 afirma versão vigente (BN-21); a spec de M10 não menciona coeficiente (BN-22) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:129`; `c188989a4:apps/api/src/modules/assembly/domain.ts:129`; `c188989a4:apps/api/src/modules/assembly/assembly-vote-db.test.ts:42,62` | SD (M10, `c188989a4:docs/modulos/README.md:59`); Julio (regra de quórum) |
| L-11 | P1 | Regra de país não lida. A soma está fixa em 100 no SQL (`c188989a4:apps/api/src/modules/directorio/service.ts:785-787`). Nenhum leitor de jurisdiction_rule em directorio (BN-11). A única ocorrência de jurisdição em directorio é comentário (PB-6). `c188989a4:country_packs/CO/jurisdiction_rule.json` tem seis `rule_key` (linhas 5, 14, 22, 30, 38, 46), e a spec diz "7 rules" (`c188989a4:docs/specs/modulos/M1-directorio.md:102`). Nenhum consumidor de country_packs em apps, packages ou scripts (BN-07) | `c188989a4:apps/api/src/modules/directorio/service.ts:785-787`; `c188989a4:apps/api/src/db/schema.ts:795` (tabela); `c188989a4:country_packs/CO/jurisdiction_rule.json:5,14,22,30,38,46`; spec `c188989a4:docs/specs/modulos/M1-directorio.md:102` | SD (leitor); Julio (valores provisórios D-M1-1 a D-M1-4, citados em `c188989a4:docs/specs/modulos/M1-directorio.md:29`) |
| L-12 | P2 | Tolerância inconsistente. Import usa tolerância 1e-9 (`c188989a4:apps/api/src/modules/directorio/service.ts:443`); publish usa SQL exato (`c188989a4:apps/api/src/modules/directorio/service.ts:787`). Comentário diz que a tolerância depende de Q-2 (`c188989a4:apps/api/src/modules/directorio/service.ts:785`). A spec não fixa tolerância (`c188989a4:docs/specs/modulos/M1-directorio.md:42` só fala em validação de soma) | `c188989a4:apps/api/src/modules/directorio/service.ts:443,785,787` | SD; Julio (Q-2) |
| L-13 | P2 | Coeficiente zero aceito pelo banco. CHECK `value >= 0`. A spec só cita "zero" nas regras de país (PB-2: linhas 102 e 114; a linha 91 diz só zero mudança no core) e não fixa se zero é válido. A regra depende da restauração de L-01 | `c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:7`; PB-2; busca BN-18 vazia (nenhum teste de coeficiente zero) | SD; Julio (regra) |
| L-14 | P2 | Soma não validada na criação da versão. `createCoefficientVersion` (`c188989a4:apps/api/src/modules/directorio/service.ts:691-700`) não checa soma; só o publish checa (`c188989a4:apps/api/src/modules/directorio/service.ts:785-790`). A spec pede "validação de soma" (`c188989a4:docs/specs/modulos/M1-directorio.md:42`) sem dizer em que momento | `c188989a4:apps/api/src/modules/directorio/service.ts:691-700,785-790`; BN-30 (nenhuma linha de soma em 691-743); spec `c188989a4:docs/specs/modulos/M1-directorio.md:42` | SD |
| L-15 | P2 | Anonimização de persona sem mecanismo. O pacote CO cita Ley 1581 e direitos do titular (`c188989a4:docs/specs/modulos/M1-directorio.md:101`). Não há rota nem job (BN-09, BN-10) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:101`; BN-09; BN-10 | Julio (decisão jurídica); SD |
| L-16 | P2 | Legado de unidades fora da implementação. A spec põe a migração de legado como "in" (`c188989a4:docs/specs/modulos/M1-directorio.md:45`, M13-R001). Não há código (BN-06) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:45`; BN-06 | Julio (escopo); SD (M13, `c188989a4:docs/modulos/README.md:62`) |
| L-17 | P2 | Referências obsoletas na spec. A spec aponta rotas em `c188989a4:apps/api/src/app.ts:439-449` (`c188989a4:docs/specs/modulos/M1-directorio.md:27`), mas esse trecho é comentário e constante de limite de corpo (`c188989a4:apps/api/src/app.ts:439-449`, em particular 440); as rotas estão em `c188989a4:apps/api/src/app.ts:810-821`. "7 rules" (`c188989a4:docs/specs/modulos/M1-directorio.md:102`), quando há 6. CL em `country_packs_supported` (`c188989a4:docs/specs/modulos/M1-directorio.md:17`) sem `jurisdiction_rule.json` (BN-27). Adapters bancário e SAT citados (`c188989a4:docs/specs/modulos/M1-directorio.md:119-120`) e ausentes (BN-28, BN-29) | spec `c188989a4:docs/specs/modulos/M1-directorio.md:17,27,102,119-120`; `c188989a4:apps/api/src/app.ts:439-449,810-821` | SD |
| L-18 | P2 | Rotas presentes e não citadas na spec: `GET /v1/units/mine` (BN-12), `POST /v1/memberships/invitations/batch-by-unit` (BN-14), as quatro rotas space-nodes (BN-15, M67), o convite por unidade (BN-16) e o espaço M67 (BN-17) | `c188989a4:apps/api/src/openapi/catalog.ts:1276,780,1284,1299,1306,1315` | SD |
| L-19 | P2 | Seed e demo sem AC em c188989a4. Códigos de unidade "101" a "302" (`c188989a4:apps/api/src/db/seed/modules/residents.ts:12`). Coeficientes somam 100 (`c188989a4:apps/api/src/db/seed/modules/cartera-porteria.ts:2`). Nenhuma ocorrência de Arrayanes em apps/api/src (BN-24) | `c188989a4:apps/api/src/db/seed/modules/residents.ts:12`; `c188989a4:apps/api/src/db/seed/modules/cartera-porteria.ts:2`; BN-24 | SD (seed); FDE (realidade colombiana, `c188989a4:docs/time/README.md:22`) |
| L-20 | P2 | Cadastro de copropiedad vinculada à administradora (`c188989a4:docs/specs/modulos/M1-directorio.md:39`, M8-S01) tem só cobertura indireta: `c188989a4:apps/api/src/tenant/tenant-rls.test.ts:152,203` | spec `c188989a4:docs/specs/modulos/M1-directorio.md:39`; testes indicados | SD |
| L-21 | P2 | Spec de M2 truncada no commit: 126 linhas, sem §6 e sem §8 em diante | `c188989a4:docs/specs/modulos/M2-acceso-roles.md:33,71,81,94,101,107`; premissa 2 | SD (M2, `c188989a4:docs/modulos/README.md:51`) |
| L-22 | P1 | Não confirmado que o job de CI executa o teste cross-tenant de unidades (`c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts`). A spec exige "teste cross-tenant em CI" (`c188989a4:docs/specs/modulos/M1-directorio.md:62`). Nenhum workflow cita o arquivo (BN-26). O CI define `TEST_DATABASE_URL` (PB-5), mas não há prova de que o job roda esse arquivo. Pendência de T-01 | BN-26; PB-5; `c188989a4:docs/specs/modulos/M1-directorio.md:62` | Segurança (papel de workflows, `c188989a4:docs/time/README.md:20`). Gate: prova de execução no CI |
| L-23 | P2 | Suíte de units/mine (T-11) roda só com `DB_TESTS`. Sem `TEST_DATABASE_URL`, o bloco inteiro é pulado. Pendência de T-11 | `c188989a4:apps/api/src/modules/operations/reservation-blackout-lifecycle.test.ts:27` (`DB_TESTS`), `c188989a4:apps/api/src/modules/operations/reservation-blackout-lifecycle.test.ts:102` (`describe.skipIf(!DB_TESTS)`) | DB (time Banco de Dados, `c188989a4:docs/time/README.md:19`). Gate: suíte com banco no CI |

Resíduos de conversão na spec de M1 (`c188989a4:docs/specs/modulos/M1-directorio.md:22`, `c188989a4:docs/specs/modulos/M1-directorio.md:42`, com prefixo `NN|`) entram em L-01.

### 4.2 Arquitetura: decisões

- **D-A1. Fonte de verdade é c188989a4.** Todo PR deste módulo cita esse commit. A restauração da spec (PR-01) vem antes de qualquer PR de código que dependa de RN ou AC.
- **D-A2. Isolamento por `coproperty_id` (inegociável).** Tabelas de tenant com FORCE: `coefficient_value` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:9`), `coefficient_version` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:10`), `coproperty_management` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:12`), `person` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:18`), `unit` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:23`), `unit_membership` (`c188989a4:apps/api/db/migrations/0020_force_rls_tenant.sql:24`). `coproperties` e `management_companies` em `c188989a4:apps/api/db/migrations/0084_coproperty_management_link_birth.sql:13-14`. Acesso por `withTenantContext` (`c188989a4:apps/api/src/modules/directorio/service.ts:3`). Exceção: `jurisdiction_rule` é global e somente leitura para o papel da aplicação (`c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:138`).
- **D-A3. Coeficiente versionado e imutável após publicar.** Ciclo draft, published, superseded (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:21`). O publish trava a copropiedad com `for("update")` (`c188989a4:apps/api/src/modules/directorio/service.ts:748-790`). Soma exata em SQL (`c188989a4:apps/api/src/modules/directorio/service.ts:787`), sem tolerância.
- **D-A4. Atomicidade do import (L-02).** A spec pede tudo ou nada (`c188989a4:docs/specs/modulos/M1-directorio.md:43`). O código faz por linha (`c188989a4:apps/api/src/modules/directorio/service.ts:242`). Recomendação deste desenho: transação única, limitada por `MAX_IMPORT_ROWS` = 5000 (`c188989a4:apps/api/src/modules/directorio/onboarding.ts:4`). Quem decide é Julio. Se Julio escolher a outra opção, o PR reescreve a spec (`c188989a4:docs/specs/modulos/M1-directorio.md:43`) e os três testes conflitantes.
- **D-A5. Eventos seguem o ADR-034.** Quatro segmentos mais versão e outbox M73. Os nomes são decididos após o aceite do ADR (L-08).
- **D-A6. Leitura por papel e por vínculo.** Mantém `readContext` e `unitsReadContext` (`c188989a4:apps/api/src/modules/directorio/handlers.ts:92-113`). Copropietário já lê as próprias unidades (`c188989a4:apps/api/src/modules/directorio/handlers.ts:181-189`). Falta o coeficiente próprio (L-06).
- **D-A7. Export.** Escopo do export depende de D-6. A rota só entra depois que a spec for corrigida (PR-01) e D-6 decidido (PR-11).
- **D-A8. País por configuração.** A soma, o zero e a tolerância deveriam vir de jurisdiction_rule por país. Hoje a soma é fixa em 100 e nenhum código lê a tabela (L-11).

### 4.3 Riscos

| ID | Sev | Risco | Lacunas | Mitigação (PR) |
|---|---|---|---|---|
| R-1 | P0 | Import parcial, contra a spec (`c188989a4:docs/specs/modulos/M1-directorio.md:43`). Código e três testes assumem o comportamento errado | L-02 | PR-02, PR-03 |
| R-2 | P0 | Spec regredida: revisão e crítico avaliam contra uma spec sem RN, AC e API | L-01, L-03 | PR-01 antes de qualquer PR de código |
| R-3 | P0 | Papéis que o código usa (supervisor_seguridad e platform_*) não passam no CHECK de memberships | L-04 | PR-09 (rápido, só migração) |
| R-4 | P1 | Coeficiente errado em ata: soma imprecisa, zero aceito, soma fixa sem jurisdição. Afeta cota (M8) e quórum (M10) | L-11 a L-14 | PR-04 |
| R-5 | P1 | M8 e M10 sem contrato de coeficiente: cota e quórum com dado errado ou sem versão | L-09, L-10 | PR-10 |
| R-6 | P1 | Sem trilha de escrita: não há prova de quem alterou unidade, persona ou coeficiente | L-05 | PR-05 |
| R-7 | P2 | Bloqueio jurídico: tolerância, zero, retenção e anonimização dependem de decisão de Julio e de assessoria. Não é risco técnico | L-11, L-12, L-15 | PR-04 e PR-12 esperam a decisão |
| R-8 | P1 | Teste cross-tenant de unidades pode não rodar no CI, e a suíte de units/mine pode ser pulada sem banco | L-22, L-23 | PR-13 |

### 4.4 Lista de PRs (ordem de entrega)

Este módulo é entregue completo, como sequência de PRs. Nenhum item abaixo é corte de escopo.

1. **PR-01 (spec M1, dono SD).** Restaurar a spec de M1 com as seções 1 a 15 do template e corrigir `c188989a4:docs/specs/modulos/M1-directorio.md:17`, `c188989a4:docs/specs/modulos/M1-directorio.md:27`, `c188989a4:docs/specs/modulos/M1-directorio.md:102`, `c188989a4:docs/specs/modulos/M1-directorio.md:119-120`, os resíduos `NN|` e o §5 duplicado. Cobre L-01, L-03 (parte de documento), L-17. Gate: checagem de conformidade do template. Sem código.
2. **PR-02 (decisão de atomicidade, dono Julio).** Registrar a decisão sobre `c188989a4:docs/specs/modulos/M1-directorio.md:43` e ajustar a spec. Cobre L-02. Gate: decisão registrada.
3. **PR-03 (import pela decisão).** A decisão de 2026-12-18 sobre quem importa (admin_ph; diretor só unidades) está registrada em docs/decisoes/decisoes-dono-2026-12-18-diretor-importa.md (registro no repositório; a fonte, voz do dono e registro interno do CTO, fica fora dele e não é verificável aqui); ela não escolhe a opção de atomicidade, que depende de PR-02. Implementar a opção de atomicidade escolhida em `c188989a4:apps/api/src/modules/directorio/service.ts:418-443,541-560` e `c188989a4:apps/api/src/modules/directorio/onboarding.ts:262-274`. Inverter `c188989a4:apps/api/src/modules/directorio/service.test.ts:168,202` e `c188989a4:apps/api/src/modules/directorio/onboarding.test.ts:37`. Cobre L-02 e T-07. Depende de PR-02.
4. **PR-04 (soma e zero por jurisdição).** Validar soma na criação do draft (`c188989a4:apps/api/src/modules/directorio/service.ts:691-700`). Migração de CHECK `value > 0` sobre `c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:7`. Definir como a regra de país chega ao banco (L-11). Usar a mesma regra de soma em import e publish. Cobre L-11 a L-14 e T-03, T-25, T-26. Gate: decisão de Julio sobre D-M1-1 a D-M1-4.
5. **PR-05 (trilha de escrita).** Ator, coproperty e versão anterior em toda escrita de unidade, persona, coeficiente e import. Cobre L-05 e T-19.
6. **PR-06 (coeficiente do copropietário).** Leitura do coeficiente próprio, com decisão de rota. Cobre L-06 e T-12. Gate: decisão de Julio sobre quem vê coeficiente.
7. **PR-07 (vínculo persona-unidad).** Rota com copropietário ativo único, sobre `c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:101`. Cobre L-07 e T-16. Gate: caminho de rota em PR-01.
8. **PR-08 (eventos).** Outbox M73 e nomes ADR-034, sem PII no payload. Cobre L-08 e T-22. Gate: aceite do ADR-034 e decisão de CTO + Arquitetura (`c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43`).
9. **PR-09 (CHECK de memberships).** Nova migração que inclui supervisor_seguridad, platform_support, platform_finance, platform_compliance, platform_sales e support_break_glass na constraint. Cobre L-04 e T-21. Gate: confirmar com DB se esses papéis entram em memberships.
10. **PR-10 (contrato de leitura para M8 e M10).** Versão vigente e valores por contrato. Unificar `unitsOfUser` (`c188989a4:apps/api/src/modules/cartera/handlers.ts:59` para `c188989a4:apps/api/src/modules/directorio/service.ts:833`). Cobre L-09, L-10, T-23, T-24. Gate: decisão de regra de quórum de M10 (Julio).
11. **PR-11 (export, D-6).** Rota de export com auditoria e teste de papéis. Cobre L-03 e T-20. Gate: PR-01 e D-6 decidido.
12. **PR-12 (anonimização).** Rota com auditoria, sem job automático. Cobre L-15. Gate: decisão jurídica de Julio.
13. **PR-13 (cobertura, CI e seed).** Teste direto de cadastro de copropiedad (L-20); prova de que o job de CI roda `m1-directorio-rls.test.ts` (L-22); suíte de units/mine rodando com banco no CI, sem skip (L-23); seed es-CO conforme AC restaurado (L-19). Cobre T-01, T-11, T-27.
14. **PR-14 (legado).** Migração de legado U36 e U48 com M13. Cobre L-16. Gate: contrato do M13.
15. **PR-15 (M2, dono SD).** Restaurar §6 e §8 em diante da spec de M2 (L-21). Independente do restante, mas precisa vir antes de PR-09 para a spec de papéis estar correta.

Dependências: PR-01 e PR-02 podem correr em paralelo. PR-03 depende de PR-02. PR-09 pode entrar cedo, sem depender de outros PRs. PR-11 depende de PR-01. PR-06 depende de PR-01 e da decisão de Julio. PR-10 depende de PR-04.

## 5. Testes necessários

Os IDs T-01 a T-27 são deste desenho, não da spec. A spec de c188989a4 não define casos de teste: só tem o título "## 5. Testing Cross-Tenant" (`c188989a4:docs/specs/modulos/M1-directorio.md:139`) e numera o T-1 (`c188989a4:docs/specs/modulos/M1-directorio.md:141`); `c188989a4:docs/specs/modulos/M1-directorio.md:142` ("T-2 through T-11") não define cenários. Testes de existência valem para o código em c188989a4, verificados por busca de nomes e de linhas no commit. Nenhuma suíte foi executada neste desenho.

Toda pendência de teste aponta para um ID de lacuna da tabela 4.1, com dono de papel: T-01 (L-22, Segurança), T-07 (L-02), T-11 (L-23, DB), T-12 (L-06), T-16 (L-07), T-19 (L-05), T-20 (L-03), T-21 (L-04), T-22 (L-08), T-23 (L-09), T-24 (L-10), T-25 e T-26 (L-11, L-13, L-14), T-27 (L-19).

| ID | Cenário | Requisito (c188989a4) | Testes existentes (c188989a4) | Estado |
|---|---|---|---|---|
| T-01 | Usuário de uma copropiedad não lê nem grava unit, person ou coefficient de outra | T-1 (`c188989a4:docs/specs/modulos/M1-directorio.md:141`) | `c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:54,61,73,84,91`; `c188989a4:apps/api/src/tenant/tenant-rls.test.ts:152,203` | EXISTE. Job de CI que roda o arquivo não confirmado (L-22, Segurança; BN-26, PB-5) |
| T-02 | unit_code repetido na mesma copropiedade é recusado; em outra copropiedade, aceito | M1-R001 (`c188989a4:docs/specs/modulos/M1-directorio.md:40`) | `c188989a4:apps/api/src/modules/directorio/service.test.ts:90,96` | EXISTE |
| T-03 | Soma diferente de 100 é recusada no publish e o draft permanece | M1-R003 (`c188989a4:docs/specs/modulos/M1-directorio.md:42`) | `c188989a4:apps/api/src/modules/directorio/service.test.ts:447` | EXISTE |
| T-04 | Import com conjunto de coeficientes que não soma 100 é recusado antes de qualquer escrita | M1-R003, M1-R004 | `c188989a4:apps/api/src/modules/directorio/service.test.ts:316` | EXISTE |
| T-05 | Versão publicada não pode ser alterada no banco | M1-R003 "publicação imutável" (`c188989a4:docs/specs/modulos/M1-directorio.md:42`) | `c188989a4:apps/api/src/modules/directorio/service.test.ts:491,513` | EXISTE |
| T-06 | Nova versão não altera os valores da anterior | M1-R003 (`c188989a4:docs/specs/modulos/M1-directorio.md:42`) | `c188989a4:apps/api/src/modules/directorio/service.test.ts:403` | EXISTE |
| T-07 | Import com uma linha inválida não grava nenhuma linha | M1-R004 "atômico" (`c188989a4:docs/specs/modulos/M1-directorio.md:43`) | `c188989a4:apps/api/src/modules/directorio/service.test.ts:168,202`; `c188989a4:apps/api/src/modules/directorio/onboarding.test.ts:37` afirmam o oposto | CONFLITO (L-02). Inverter após PR-02 |
| T-08 | Residente recebe 403 em POST /v1/units | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:77`: só administradora cria) | `c188989a4:apps/api/src/modules/directorio/handlers.test.ts:54` | EXISTE |
| T-09 | Porteria não cria nem edita unidad | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:82`: staff só lê unidades) | `c188989a4:apps/api/src/modules/directorio/read-roles.test.ts:69,78` | EXISTE |
| T-10 | Staff lê unidades e não lê personas nem coeficientes | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:82`) | `c188989a4:apps/api/src/modules/ceo-decisions-2026-12-10.test.ts:122,128,129` | EXISTE |
| T-11 | Copropietário lê a própria unidad (GET /v1/units/mine) | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:78`) residente coberto (`c188989a4:apps/api/src/modules/operations/reservation-blackout-lifecycle.test.ts:175`, com DEV_USER_ZETA, residente em `c188989a4:apps/api/src/tenant/dev-store.ts:58-61`; bloco com `describe.skipIf(!DB_TESTS)` em `c188989a4:apps/api/src/modules/operations/reservation-blackout-lifecycle.test.ts:102`); copropietário AUSENTE (DEV_USER_MU, copropietário em `c188989a4:apps/api/src/tenant/dev-store.ts:95-98`) | PARCIAL (gated por DB_TESTS, L-23, DB; copropietário AUSENTE) |
| T-12 | Copropietário lê o próprio coeficiente | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:78`) | `c188989a4:apps/api/src/modules/directorio/read-roles.test.ts:201-205` cobre director e consejo; `c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:269-270` usa admin_ph (BETA). Nenhum teste com copropietário (BN-19; PB-4) | AUSENTE (L-06) |
| T-13 | Director lê a versão publicada com valores e soma (200) | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:77`, director/admin_ph; `c188989a4:docs/specs/modulos/M1-directorio.md:80`, consejo) | director coberto só por `c188989a4:apps/api/src/modules/directorio/read-roles.test.ts:201-205`, que asserta not.toBe(403), não 200; `c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:269-270` usa admin_ph (BETA), não director | PARCIAL |
| T-14 | Admin cria versão draft (201) e publica (200) | M1-R003 (`c188989a4:docs/specs/modulos/M1-directorio.md:42`) | `c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:226,260` | EXISTE |
| T-15 | Admin importa CSV (201); cabeçalho desconhecido é 4xx | M1-R004 (`c188989a4:docs/specs/modulos/M1-directorio.md:43`) | `c188989a4:apps/api/src/modules/directorio/directorio-wifi-contract.test.ts:208` | EXISTE |
| T-16 | Segundo copropietário ativo na mesma unidad é recusado | M1-R002 (`c188989a4:docs/specs/modulos/M1-directorio.md:41`); índice único parcial (`c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:101`) | `c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:116`. Rota de vínculo ausente (L-07; BN-01) | EXISTE (índice único parcial). Rota AUSENTE (L-07) |
| T-17 | Persona de A não pode ser vinculada à unidad de B | M1-R002 (`c188989a4:docs/specs/modulos/M1-directorio.md:41`) | `c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:103` | EXISTE |
| T-18 | jurisdiction_rule é somente leitura para o papel da aplicação | D-A8 e `c188989a4:docs/specs/modulos/M1-directorio.md:102` | `c188989a4:apps/api/src/tenant/m1-directorio-rls.test.ts:138` | EXISTE |
| T-19 | Escrita de unidad, persona, coeficiente e import gera trilha com ator e coproperty | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:77`, "com auditoria") | nenhum: busca BN-03 vazia | AUSENTE (L-05) |
| T-20 | Export: no código, só admin_ph e conselho exportam (`apps/api/src/modules/directorio/handlers.ts:192-195`, com auditoria `unit.export` em `service.ts:833-840`); director, copropietário e residente recebem 403 `forbidden_role`. A matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:77`) diz "Administradora (director/admin_ph) … exportar com auditoria (D-6)", ou seja, cita o director na linha de export, com a decisão pendente de D-6 (`c188989a4:docs/specs/modulos/M1-directorio.md:44`, "Export de directorio (rota pendente de D-6)"); no registro in-repo, D-6 já está `aceita` em `docs/product/decisoes.md:38` (CEO, 2026-12-10: `admin_ph` e consejo exportam, com log de auditoria), registro que já existia em `c188989a4:docs/product/decisoes.md:38`, e o código do HEAD (`handlers.ts:192-195`) segue esse registro | Matriz (`c188989a4:docs/specs/modulos/M1-directorio.md:77`) e D-6 (`c188989a4:docs/specs/modulos/M1-directorio.md:44`) | nenhum: busca BN-08 vazia | AUSENTE (L-03: estado do levantamento em c188989a4; a descrição de código desta linha é do HEAD da branch) |
| T-21 | supervisor_seguridad e platform_* não são gravados em memberships | `c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81` vs `c188989a4:apps/api/src/auth/roles.ts:7-26` | `c188989a4:apps/api/src/modules/directorio/service.test.ts:336-354` testa o CHECK só com papel fora do catálogo (`superuser`) e com roles vazio. Nos testes de directorio, busca BN-20 vazia. `c188989a4:apps/api/src/modules/operations/sac-tier-isolation.test.ts:44-51` grava platform_support em platformRoleGrants, não em memberships. `c188989a4:apps/api/src/tenant/invitations.test.ts:124` só envia platform_operator no corpo de um convite | AUSENTE (L-04) |
| T-22 | Evento no outbox na mesma transação da escrita, com nome ADR-034 e payload sem PII | ADR-034 (`c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:25`); M73 (`c188989a4:docs/specs/modulos/M73-eventos-dominio.md:43`) | nenhum: busca BN-02 vazia | AUSENTE (L-08) |
| T-23 | M8 cobra cota com coeficiente da versão vigente, por contrato | spec `c188989a4:docs/specs/modulos/M1-directorio.md:128` | nenhum: busca BN-04 vazia | AUSENTE (L-09) |
| T-24 | M10 usa coeficiente vigente por contrato | spec `c188989a4:docs/specs/modulos/M1-directorio.md:129` | PARCIAL: `c188989a4:apps/api/src/modules/assembly/assembly-vote-db.test.ts:42` (voto com coefficientVersionId) e `c188989a4:apps/api/src/modules/assembly/assembly-vote-db.test.ts:62` (fixture de versão publicada). Nenhum teste de assembly afirma versão vigente (BN-21) nem lê coeficiente de M1 fora de testes (BN-05) | PARCIAL (L-10) |
| T-25 | Soma e zero vêm de jurisdiction_rule do país; sem regra, publish falha fechado | spec `c188989a4:docs/specs/modulos/M1-directorio.md:102`; `c188989a4:apps/api/db/migrations/0003_m1_directorio_e0.sql:7` | `c188989a4:apps/api/src/modules/directorio/service.test.ts:447` cobre só soma fixa de 100. Nenhum teste lê jurisdiction_rule em directorio (BN-11) | AUSENTE para a regra por país (L-11) |
| T-26 | Coeficiente zero e soma validados na criação do draft | spec `c188989a4:docs/specs/modulos/M1-directorio.md:42` | nenhum teste de coeficiente zero: busca BN-18 vazia. Criação de draft sem checagem de soma (`c188989a4:apps/api/src/modules/directorio/service.ts:691-700`; BN-30: nenhuma linha de soma em 691-743) | AUSENTE (L-13, L-14) |
| T-27 | Seed demo es-CO com copropiedad, copropietário e residente na mesma unidad | sem AC em c188989a4 (L-19) | `c188989a4:apps/api/src/db/seed/modules/residents.ts:12`; `c188989a4:apps/api/src/db/seed/modules/cartera-porteria.ts:2` | PARCIAL (L-19, SD e FDE) |
