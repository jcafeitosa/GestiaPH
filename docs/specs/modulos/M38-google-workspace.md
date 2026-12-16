---
modulo: M38
estado: planejado
completude: 5
dono: SEG
prioridade: P2
---

# M38 Google Workspace L1/L2: especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono SEG — [índice único de módulos](../../modulos/README.md). Spec + stub de erro 'não conectado'; zero OAuth/Gmail/Drive. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Sem código de OAuth, Gmail, Calendar ou Drive.
Status de preparação: `bloqueado` (G-GOOGLE-WORKSPACE aberto; D-2, D-5 e D-6 pendentes; D-1, D-9 a D-12 e D-14 resolvidas em `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md`; D-13 resolvida na reconciliação RF-124).
Jurisdição aplicável: `CO`. Ver "## Jurisdição (multi-país)".

Evidência verificada:
- `grep -rln "googleapis\|google-auth\|gmail\|accounts.google" apps packages` (sem `node_modules`) retorna vazio.
- Rotas `/director/google` e `/admin/google` não existem: `apps/web/src/App.tsx`.
- Sem tabela Google em `apps/api/src/db/schema.ts` (só `managementCompanies`, `coproperties`, `memberships`).
- Sem role de Google em `apps/api/src/auth/roles.ts:6-19`.

## 1. Escopo

Entra: conexão OAuth separada para L1 (administradora, `management_company_id`, DB-A) e L2 (conjunto, `coproperty_id`, DB-B), com Gmail, Calendar e Drive; matriz CRUD por âmbito; taxonomia Drive; documentos oficiais com `drive_file_id`; deep link de tela (`?tab=correo|agenda|documentos|permisos`).

Não entra: domain-wide delegation (DWD) para L2 (D-4); OAuth misto, com L1 e L2 no mesmo token (D-9); iframe do Gmail (D-10); operação de correio, dentro do GestiaPH ou de terceiros, só deep link (D-14); export de correio e IMAP massivo (D-11); Google Vault (D-12); binário canônico no Drive por padrão (D-13).

Público: P-ADM (DB-A, L1); P-COP e P-AUTO (DB-B, L2); P-CON (leitura de documentos oficiais). Shell planejado: `/director/google` (DB-A) e `/admin/google` (DB-B).

Modos de operação (`docs/product/modulo-google-workspace-conjunto.md`): A solo conjunto; B solo administradora; C dual (padrão para administradora com vários conjuntos); D híbrido documental.

Épica: E5 ext. (`docs/programa/catalogo-modulos.md:75`; épicas E5 ext. em `:114`).

Fraude: não movimenta dinheiro. Quando o Drive guarda versão final de acta ou contrato (M46, M51), aplicam-se C-9 e C-11 de `docs/programa/mapa-superficies-fraude.md` e os controles de segregação de [M53](M53-anti-fraude.md).

Base de conhecimento compartilhada: nada é global. Plantillas de Drive são por tenant. Qualquer plantilla compartilhada entre tenants passa pelas regras R-A1…R-A6 do mapa §5A e revisão humana (M53 RN-26).

Receitas M49–M51: não aplica, exceto o caso de contrato indicado acima.

## 2. Bloqueios

| Gate | Estado | Efeito em M38 | Evidência |
| --- | --- | --- | --- |
| G-GOOGLE-WORKSPACE | `abierto` | Bloqueia GA de correo, agenda e documentos. Cobre scopes mínimos, matriz CRUD, DPA Google, titularidade do cliente e indexação de Gmail (Ley 1581, R38) | `docs/programa/critico-consolidado.md:55`; `:114`; R38 em `:176` |
| G-LEGAL-MSA | `abierto` | Bloqueia venda B2B; exige contrato e anexo 1581 | `critico-consolidado.md:28`, `:83` |
| G-OBS-DASHBOARD | `abierto` | Dependência para auditoria M37 dos dados Google (retenção, PII) | `critico-consolidado.md:54`; R37 em `:175` |
| G-COMPLIANCE-AUDIT | `en progreso` | Trilha append-only das conexões e da matriz; retenção 1581 | `critico-consolidado.md:79`; R34 em `:172` |
| ADR-006 | `proposed` | Decisão de delegação sem aceite formal; emendada por ADR-018 (`accepted`) | `docs/architecture/adr/ADR-006-google-workspace-delegation.md` (front-matter); `ADR-018-google-titularidad-cuenta-y-dominio.md` |

Liberação: nenhuma linha de código de Google antes de G-GOOGLE-WORKSPACE e G-LEGAL-MSA. Desenvolvimento com fixture de Google (sem conta real) pode começar após D-1 e D-2.

## 3. Atores e permissões e matriz de partes

| Ação | P-ADM (L1) | Admin conjunto (L2) | Consejo (`consejo`) | Residente | Agente (M52 `employment = agent`) |
| --- | --- | --- | --- | --- | --- |
| Conectar OAuth L1 | ✔ | ✖ | ✖ | ✖ | ✖ |
| Conectar OAuth L2 | ✖ | ✔ | ✖ | ✖ | ✖ |
| Desconectar L1 ou L2 (só o seu âmbito) | ✔ | ✔ | ✖ | ✖ | ✖ |
| Editar matriz CRUD do âmbito | ✔ (L1) | ✔ (L2) | ✖ | ✖ | ✖ |
| Ler documentos oficiais | ✔ | ✔ | ✔ (lectura) | ✖ | ✖ |
| Salvar documento oficial | ✔ | ✔ | ✖ | ✖ | ✖ |
| Conectar add-on pago ou T3 (provisionamento) | ✔ com aprovação humana | ✔ com aprovação humana | ✖ | ✖ | ✖ (HUMAN_ONLY) |

RBAC real: nenhum role de Google em `apps/api/src/auth/roles.ts:6-19`. A matriz acima é planejada. A aplicação é no servidor, pelos scopes OAuth e pelas regras da API, nunca só no front (ADR-006, decisão 5).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora (L1) | Gmail/Calendar/Drive da carteira | conectar OAuth L1, matriz CRUD do âmbito | token L1 nunca misturado com L2 | âmbito L1 | conectar/desconectar L1 | assinatura Google própria; GestiaPH via M60 | via SAC/contrato |
| Admin do conjunto (L2) | documentos oficiais do conjunto | conectar OAuth L2, salvar documento oficial | sem domain-wide delegation p/ L2 | âmbito L2 | conectar/desconectar L2 | cota (D20) | via consejo |
| Consejo | ler documento oficial | leitura de documentos oficiais | — | leitura | — | — | apontar documento divergente |
| Residente | documento publicado acessível | ver o publicado no app (M16), não o Drive | — | publicado | — | cota (D20) | SAC/PQRS |
| Contador (P-CON) | documento oficial p/ fechar contas | leitura | sigilo | leitura autorizada | — | honorário fora do app (D20) | via consejo |
| Google (terceiro) | operar Workspace | termos próprios | DPA e habeas data | dado do âmbito conectado | — | — | via titular da conta |
| Plataforma (GestiaPH) | integração sem custodiar correio | deep link, sem operar correio | binário canônico não é o Drive por padrão; plantilla por tenant | metadado de conexão | — | custo da operação | — |

## 4. Histórias e regras de negócio

US-1: Como administradora (P-ADM), quero conectar a conta L1 e operar a matriz de comunicação em modo C, para responder em nome da administradora com trilha.
US-2: Como administração de conjunto (P-COP, P-AUTO), quero conectar a conta L2 do conjunto, para gerir correio, agenda e documentos sem depender da administradora (modo A).
US-3: Como consejo (P-CON), quero ler documentos oficiais salvos, sem editá-los.
US-4: Como administrador, quero definir CRUD por serviço e âmbito, para que a permissão efetiva seja a que o Google concede.

RN-1: Tokens L1 (`management_company_id`) e L2 (`coproperty_id`) são separados. Nenhuma chamada usa token de um âmbito para ler recurso de outro. Fonte: ADR-006 decisão 2 (`proposed`); ADR-018.
RN-2: A titularidade da conta principal é do conjunto. GestiaPH não é titular e não guarda a conta fora do âmbito contratado. Fonte: ADR-018 (`accepted`); `docs/product/modulo-google-workspace-conjunto.md`.
RN-3: Escopo padrão de Drive é `drive.file` (arquivos criados ou abertos pelo app). Escopo amplo só com aprovação T3 (RN-9). Fonte: ADR-018; `critico-consolidado.md:262`.
RN-4: A matriz CRUD é intenção; o efeito real é o scope OAuth concedido. Escrita sem CRUD correspondente é recusada no servidor com 403 `google_scope_denied`. Fonte: ADR-006 decisão 5.
RN-5: Modo padrão por tenant: C para administradora com vários conjuntos; A para autogestionado; B para administradora sem conjunto próprio; D para uso só documental. Fonte: `docs/product/modulo-google-workspace-conjunto.md`.
RN-6: **Fonte canônica do arquivo oficial (RF-124, reconciliação 2026-12-14):** o binário canônico de documento nascido ou assinado na plataforma é o `storage_ref` do M16 (storage da GestiaPH, sha256, RN-5 do M16) — o Drive do conjunto é espelho/vínculo (`drive_file_id`), nunca fonte primária por padrão (D-13). Documento que só existe no Drive do conjunto (ponte M38/ADR-018) tem a fonte primária no Drive, e o M16 guarda só metadados + `drive_file_id` (RN-6 do M16). A titularidade do conteúdo é sempre do conjunto (ADR-018); a custódia operacional é da GestiaPH como encarregada, exportável na troca de administradora (M31). O texto anterior desta regra (binário no Drive, ADR-006 decisão 6) está **superado** por esta reconciliação.
RN-7: Desconectar um âmbito remove tokens desse âmbito e revoga o refresh token no Google. Não afeta o outro âmbito. [INFERÊNCIA] revogação remota a validar com CTO.
RN-8: Indexação de Gmail só com base legal, DPA Google e aviso ao residente aprovados. Enquanto isso, nenhuma indexação. [PENDENTE-ASESOR] (Ley 1581/2012). Fonte: R38 (`critico-consolidado.md:176`); G-GOOGLE-WORKSPACE.
RN-9: Provisionamento T3, add-on pago e revisão OAuth são HUMAN_ONLY (ADR-019 §3; G-GOOGLE-WORKSPACE, G-LEGAL-MSA). Agente não conecta nem altera conexão. Fonte: `docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md` §3.
RN-10: Rota e tenant decididos em D-1 (`decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md`): tenant pelo header `X-Coproperty-Id` (`apps/api/src/tenant/guard.ts:35`, `:62`); rota `/v1/google/*`, sem `{id}` no path.

## 5. Modelo de dados

Sem tabela no repo (`apps/api/src/db/schema.ts`). Modelo planejado, não implementado.

| Tabela | Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- | --- |
| `google_connections` | `id` | uuid | não | não | PK |
| | `tenant_type` | enum `L1` \| `L2` | não | não | |
| | `management_company_id` | uuid | sim | não | preenchido se L1 |
| | `coproperty_id` | uuid | sim | não | preenchido se L2; `CHECK` exclusivo com L1 |
| | `country_code` | char(2) | não | não | ISO 3166-1; `CO` hoje |
| | `refresh_token_enc` | bytea | não | sim (credencial) | cifrado; fora de `apps/api` em claro |
| | `status` | enum `active` \| `revoked` \| `error` | não | não | |
| | `connected_by_user_id` | uuid | não | sim | auditoria |
| | `created_at`, `revoked_at` | timestamptz | não / sim | não | |
| `google_permissions` | `connection_id` | uuid FK | não | não | |
| | `service` | enum `gmail` \| `calendar` \| `drive` | não | não | |
| | `crud` | bitmask ou enum C/R/U/D | não | não | intenção (RN-4) |
| | `scope_granted` | text[] | não | não | scope efetivo do Google |
| | `country_code` | char(2) | não | não | |
| `official_documents` | `id` | uuid | não | não | PK |
| | `drive_file_id` | text | não | não | obrigatório **nesta tabela-ponte** (RN-6): espelho/vínculo; a fonte canônica de documento da plataforma é o `storage_ref` do M16 |
| | `coproperty_id` ou `management_company_id` | uuid | sim | não | chave de tenant (uma das duas) |
| | `document_type` | text | não | não | ex.: acta, circular, contrato (M46, M51) |
| | `country_code` | char(2) | não | não | |
| | `created_by_user_id` | uuid | não | sim | |

Índices: `(management_company_id)` e `(coproperty_id)` em `google_connections`, únicos por `(tenant_type, tenant_key)` com `status = active` (uma conexão ativa por âmbito). Restrição de tenant: RLS por `coproperty_id` ou `management_company_id` (ADR-001).

## 6. API e contratos

Divergência resolvida em D-1: tenant pelo header `X-Coproperty-Id` e rota `/v1/google/*`. A tabela abaixo ainda usa o caminho antigo e será reescrita antes de publicar contrato. Versão antiga do doc de integração (`docs/engineering/integracion-google-workspace.md:43-46`): `POST /v1/tenants/{id}/google/connect`, `GET /v1/tenants/{id}/google/status`, `CRUD /v1/tenants/{id}/google/permissions`, `GET /v1/tenants/{id}/google/mail/threads`. Código atual: nenhuma rota `/v1/tenants/*`; o padrão é header `X-Coproperty-Id` (`apps/api/src/tenant/guard.ts`).

| Método | Caminho (proposto) | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `…/google/connect` | P-ADM (L1) ou admin conjunto (L2) | `{ scope_set, service_list }` | 302 para OAuth com PKCE | 403 `role_not_allowed` |
| GET | `…/google/status` | ver §3 | — | `{ tenant_type, status, services }` | 404 `connection_not_found` |
| PUT | `…/google/permissions` | ver §3 | `[{ service, crud }]` | 200 | 403 `google_scope_denied`; 400 `invalid_crud` |
| GET | `…/google/mail/threads` | admin conjunto | filtros | lista paginada | 409 `google_connection_missing` (sem leak de outro âmbito) |
| POST | `…/official-documents` | ver §3 | `{ drive_file_id, document_type }` | 201 | 400 `drive_file_id_required`; 403 `google_scope_denied` |
| POST | `…/google/disconnect` | ver §3 | `{ connection_id }` | 204 | 403 `not_owner_of_scope` |

Idempotência: `official-documents` e `connect` aceitam `Idempotency-Key` (repetição não cria segunda conexão nem segundo documento). Não há escrita financeira.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `google.connection.connected.v1` | M38 | M34 (auditoria), M37 | `connection_id`, `tenant_type`, `tenant_key`, `services`, `at` | outbox |
| `google.connection.revoked.v1` | M38 | M34, M37 | `connection_id`, `tenant_type`, `reason`, `at` | outbox |
| `official_document.saved.v1` | M38 | M16 (documentos), M37 | `official_document_id`, `drive_file_id`, `document_type`, `tenant_key` | outbox |

Sem token, sem conteúdo de e-mail e sem nome de remetente no payload.

## 8. Requisitos não funcionais

- Retenção: `google_connections` e `google_permissions` pelo período do contrato mais prazo a validar com Legal (Q-2); `audit_log` com `prev_hash` (M34).
- Auditoria: toda conexão, desconexão, mudança de matriz e salvamento de documento gera linha em `audit_log` (append-only).
- Fuso: `America/Bogota` para registro de tempo; `es-CO` para textos ao usuário.
- Moeda: não aplica (sem valor monetário no módulo).
- Formatos fiscais: não aplica. Documentos oficiais seguem o formato do `country_pack` do tenant; em CO, sem NIT no payload de Google.
- Desempenho: chamada ao Google com timeout e retry limitado; falha de provedor não bloqueia outras telas.
- Segurança: PKCE em todo fluxo OAuth; `state` com `coproperty_id` (ADR-018); refresh token cifrado; sem token em log.

## 9. Estado real no repo (evidência)

- Existe: documentação (`docs/product/modulo-google-workspace-conjunto.md`, `docs/engineering/integracion-google-workspace.md`, `docs/programa/wireframes-texto-m38-google-workspace.md`, ADR-006, ADR-018).
- Não existe: código de OAuth, SDK do Google, rota, tabela, contrato `packages/contracts/src/` para Google, tela `/director/google` ou `/admin/google`.
- Existe no repo, sem relação com Google: `apps/web/src/App.tsx` (rotas de shell, sem Google); `apps/api/src/tenant/guard.ts` (`X-Coproperty-Id`).
- Fixture: nenhuma.

## 10. Testes

- T-1 (US-1, RN-1): token L1 não lê recurso de L2 e vice-versa. Defeito: vazamento entre administradora e conjunto.
- T-2 (US-2, RN-4): escrita sem CRUD correspondente retorna 403 `google_scope_denied` no servidor (teste de API).
- T-3 (US-2, RN-1): pedido de Gmail de conjunto sem conexão L2 retorna 409 `google_connection_missing` sem dado de outro conjunto. Defeito: fuga cross-tenant.
- T-4 (RN-6): documento oficial sem `drive_file_id` retorna 400 `drive_file_id_required`. Defeito: metadado órfão.
- T-5 (RN-7): desconectar L2 remove tokens do conjunto; L1 segue conectada e operando. Defeito: desconexão que derruba o outro âmbito.
- T-6 (RN-8): nenhuma indexação de Gmail é iniciada sem flag de base legal aprovada. Defeito: indexação sem base (Ley 1581).
- T-7 (RN-9, US-4): agente (`employment = agent`) que pede conexão recebe 403 `human_only_action`. Defeito: agente conectando conta.
- T-8 (RN-10): `?tab=` fora da lista não quebra a página (renderiza aba padrão). Defeito: tela em branco.
- T-9 (US-3): consejo lê documento oficial (200) e não salva (403). Defeito: consejo editando documento oficial.
- T-10 (RN-2): conexão L2 sem `coproperty_id` é recusada, e a plataforma não grava a conta do conjunto como titular própria. Defeito: GestiaPH assumindo titularidade da conta.
- T-11 (RN-3): conexão Drive sem aprovação T3 pede somente `drive.file`; pedido de escopo amplo recebe 403 `google_scope_denied`. Defeito: escopo amplo por padrão.
- T-12 (RN-5): modo padrão por tenant: administradora com vários conjuntos recebe C; conjunto autogestionado recebe A. Defeito: modo errado para o tipo de tenant.
- T-13 (RN-10): rotas Google em `packages/contracts` usam `/v1/google/*` e recebem o tenant pelo header `X-Coproperty-Id`; `/v1/tenants/{id}/google/*` é recusado. Defeito: tenant no path, fora da decisão D-1.

## 11. Debate e decisões

Debate simulado com os 15 papéis. Não é aprovação do CEO. Papel sem fonte no repo registra [INFERÊNCIA]. Não há debate registrado específico do M38; as posições vêm de ADR-006, ADR-018, do módulo de produto e do mapa de gates.

| Papel | Posição | Objeção ou condição | Fonte |
| --- | --- | --- | --- |
| CEO | Conjunto é dono da conta; GestiaPH opera sem ser titular | Não liberar GA sem G-GOOGLE-WORKSPACE | ADR-018 |
| CTO | Adapter `GoogleWorkspaceProvider`; tokens L1 e L2 separados | Decidir rota e header de tenant (D-1) antes de código | ADR-006 decisão 1–2; `integracion-google-workspace.md` |
| SD | Escopo mínimo `drive.file` por padrão | Sem DWD para L2 | ADR-018 |
| SA | Tokens cifrados fora de `apps/api` em claro | Revogação remota a validar | [INFERÊNCIA] |
| DP | Indexação de Gmail é tratamento de dados de terceiros | Só com base legal e DPA (RN-8) | R38 (`critico-consolidado.md:176`) |
| CPO | Modos A/B/C/D; L2 autogestionado é um caso válido | Deep link e telas só após D-1 | `modulo-google-workspace-conjunto.md` |
| CFO | Add-on pago para `administracion@` tem custo recorrente | Decisão de compra com CFO (D-5) | ADR-018 (T3) |
| COO | Matriz CRUD exige operação de administradora | Sem atalho para o operador: mudança de matriz gera trilha | [INFERÊNCIA] |
| CMO | Comunicação por correio da administradora é canal de marketing? | Não usar para marketing; sem claim de Google | [INFERÊNCIA] |
| CHRO | Sem impacto direto | Não usa dados de colaboradores neste módulo | [INFERÊNCIA] |
| CCO | Sem impacto direto | Canal de cobrança por correio só após M8 e política aprovada | [INFERÊNCIA] |
| CCS | Residente não conecta conta; só recebe comunicação | Sem indexação do correio do residente | [INFERÊNCIA] |
| CSO | Escopo amplo e OAuth são superfície de ataque | Pentest leve antes de GA; sem token em log | [INFERÊNCIA] |
| Legal | Dados de correio sob Ley 1581; contrato MSA pendente | RN-8 e G-LEGAL-MSA; [PENDENTE-ASESOR] | `critico-consolidado.md:28` |
| Crítico | Sem prova de isolamento L1/L2, o módulo é NO-GO | C-1 a C-3 abaixo | — |

D-n:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Rota e header de tenant: `/v1/google/*` com tenant pelo header `X-Coproperty-Id` | `integracion-google-workspace.md:43-46`; `apps/api/src/tenant/guard.ts:35`, `:62`; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12, delegação do Julio) |
| D-2 | Status de ADR-006 (`proposed`) frente a ADR-018 (`accepted`, emenda) | ADR-006; ADR-018 | `pendente CEO` + CTO + Legal |
| D-3 | GestiaPH não é titular; conjunto é dono da conta | ADR-018 | `aceita` |
| D-4 | DWD não é usada para conjuntos (L2); L1 enterprise com contrato fica em aberto | ADR-018 (T1/T2/T3) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): DWD não é usada para conjuntos; L1 enterprise fica fora da v1: delegação ampla exige decisão própria |
| D-5 | Compra de add-on pago e provisionamento T3 | ADR-018; ADR-019 §3 | `pendente CFO` + CEO |
| D-6 | Indexação de Gmail sob Ley 1581 e DPA Google | R38; G-GOOGLE-WORKSPACE | `pendente asesor` |
| D-7 | Escopo `drive.file` como padrão | ADR-018 | `aceita` |
| D-8 | Quem aprova a conexão L1 (director ou admin PH) | `modulo-google-workspace-conjunto.md`; M52 D-14 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): conexão L1 aprovada pelo admin PH no conjunto e pelo director na administradora: quem tem o contrato decide |
| D-9 | OAuth misto (L1 e L2 no mesmo token) fora do sistema; tokens separados por L1 e L2 | RN-9; M38-2; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12) |
| D-10 | iframe do Gmail fora do sistema | seção 1 e 14; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12) |
| D-11 | Export de correio e IMAP massivo fora do sistema | seção 1 e 14; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12) |
| D-12 | Google Vault fora do sistema | seção 1 e 14; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12) |
| D-13 | Binário canônico **não** é o Drive por padrão: fonte canônica é o `storage_ref` do M16 para documento da plataforma; o Drive do conjunto é espelho/vínculo (`drive_file_id`) — ver RN-6. **Decisão registrada neste doc perdedor:** o texto anterior da RN-6 (ADR-006 decisão 6: binário no Drive) perde para o M16 D-1, alinhado à titularidade do ADR-018. | seção 1 e 14; [M16](M16-documentos-contratos.md) D-1/RN-6; ADR-018 | `aceita` (reconciliação RF-124, 2026-12-14) |
| D-14 | Operação de correio, dentro do GestiaPH ou de terceiros: só deep link | seção 1 e 14; `decisoes-carlos/DEC-2026-12-16-M38-google-workspace.md` | `aceita` (Carlos, 16/12) |
| D-15 | Agente conectando ou alterando conexão Google | RN-9; ADR-019 §3 | `aceita` |

Objeções do Crítico:
- C-1: sem trilha de conexão e de matriz, não há como provar isolamento L1/L2 (RN-1, RN-4). NO-GO até T-1 e T-3 passarem.
- C-2: indexação de Gmail sem base legal é tratamento irregular (RN-8). NO-GO até D-6.
- C-3: agente ou operador de plataforma conectando conta do conjunto (RN-9). NO-GO até T-7.

## 12. Perguntas abertas

- Q-1 (asesor): Indexação de Gmail sob Ley 1581 exige base legal própria ou basta consentimento do residente? Antes de RN-8 em produção.
- Q-2 (asesor): Prazo de retenção de `google_connections` e de `audit_log` do módulo. Antes de GA.
- Q-3 (asesor): Validade de documento oficial salvo no Drive frente à Ley 527/1999. Antes de `official_documents` em produção.
- Q-4 (CEO + CTO): Rota definitiva de tenant (D-1). Antes de contrato de API.
- Q-5 (asesor, por país): residência de dados Google e transferência internacional, antes de qualquer expansão fora de CO.

## 13. Riscos e dependências

1. G-GOOGLE-WORKSPACE e G-LEGAL-MSA abertos: GA bloqueada.
2. Indexação de Gmail sob Ley 1581 e DPA Google (R38).
3. ADR-006 `proposed` enquanto M38 está `accepted`; decisão D-2.
4. Divergência de rotas entre doc e código (D-1).
5. Custo de add-on pago e quotas de Google (D-5).

## 14. Fora de escopo

- Domain-wide delegation para L2 (D-4; `aceita` para L2).
- iframe do Gmail (D-10; `aceita`, Carlos 16/12).
- Export de correio e IMAP massivo (D-11; `aceita`, Carlos 16/12).
- Operação de correio, de terceiros ou dentro do GestiaPH (D-14; `aceita`, Carlos 16/12: só deep link).
- Google Vault (D-12; `aceita`, Carlos 16/12).
- Binário canônico no Drive por padrão (D-13; `aceita` na reconciliação RF-124 — fonte canônica é o `storage_ref` do M16, ver RN-6).
- Indexação de Gmail sem RN-8 (D-6; `pendente asesor`).
- Agente conectando conta (D-15; `aceita`, ADR-019 §3).

## 15. Backlog

- M38-1: decidir rota e header de tenant (D-1). E5 ext. Depende de G-GOOGLE-WORKSPACE.
- M38-2: adapter `GoogleWorkspaceProvider` e OAuth L1/L2 com tokens separados. E5 ext. Depende de G-GOOGLE-WORKSPACE e G-TENANT.
- M38-3: matriz CRUD e enforcement no servidor (RN-4). E5 ext. Depende de G-GOOGLE-WORKSPACE.
- M38-4: taxonomia Drive e `official_documents` com `drive_file_id`. E5 ext. Depende de G-ACCOUNTABILITY para M32.
- M38-5: telas `/director/google` e `/admin/google` com deep link. E5 ext. Depende de M38-2.
- M38-6: indexação de Gmail e DPA Google (RN-8). E5 ext. Depende de G-GOOGLE-WORKSPACE e G-LEGAL-MSA.

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581/2012 (dados de correio e de residentes); Ley 527/1999 (validade de mensagem de dados, Q-3); Ley 675 para actas e documentos de propiedad horizontal (referência de M46). `America/Bogota`.
- Reaproveitável em outro país: modelo de dupla conexão L1/L2, matriz CRUD, adapter `GoogleWorkspaceProvider`, tabela `official_documents`. Trocar só o `country_pack` (base legal, DPA, formatos de documento) e o adapter de provedor, nunca ramo de país no núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residência de dados e transferência internacional de dados Google: `[PENDENTE-ASESOR]` por país antes de expansão (Q-5).
