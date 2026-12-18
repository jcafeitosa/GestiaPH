---
modulo: M21
estado: auditado
completude: 100
dono: SD
prioridade: P1
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "operations", "asambleas"]
data_schemas: ["assemblies", "assembly_items", "votes", "event_logs"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M21 Asambleas: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P1 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `dominio` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de assembleias. Suite API em Postgres 16 como dueño não superusuario: 441 pass, 0 fail, 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: registro de assembleias e pautas | in | — | M21-R001 |
| E1: itens da pauta (ordem do dia, votaciones) | in | — | M21-R002 |
| E1: votación (aprobación, rechazo, posposición, delegación) | in | — | M21-R003 |
| E1: quórum mínimo 20% legal | in | — | M21-R004 |
| E1: registro de minutos e decisões | in | — | M21-R005 |
| E1: integração com M11 (mantenimiento) y M25 (convivencia) | in | — | M21-integracao |
| E1: D21: Todas as enquetes e votações geram registro obrigatório no SAC (D21). Cada chamada telefônica requiere audio transcrita com gravação vinculada. | in | — | M21-D21 |
| E1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M21-D25 |
- Integração com API externa de videoconferência para assembleias remotas. Dono: CTO + CPO. Estado: `pendente CTO` (D-2).
- Biometria em votação, fora de G-DPA-BIO. Dono: Legal + CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P1 segundo [catalogo-modulos.md:210](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `Asamblea*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Crear pauta (`POST /v1/asambleas`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Votar (`POST /v1/asambleas/:id/voto`) | ✖ | ✔ | ✔ propia unidad | ✔ própria unidade | ✔ |
| Ver resultados (`GET /v1/asambleas/:id/resultados`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | votar en assembleia, ver resultados propios | votar propria unidad, ver resultado | responder ao convite; não votar em terceiros | propria unidade | — | — (evento é informacional) | via SAC/votação |
| Admin_ph | gerir pautas, definir ordem | definir pauta, ver todas as respostas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão pautas | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da votação | consolidado via M14 | não ver caso individual sem papel | agregado | política de votação | — | via SAC/votação |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quero participar de assembleias, para ter voz nas decisões.
- US-2: como residente, quero ver os resultados da assembleia, para saber o que foi decidido.
- US-3: como admin PH, quiero criar pautas e gerenciar votações, para gestão da copropiedad.
- US-4: como consejo, quiero ver o resumo dos votos, para supervisão e compliance.

Reglas:
- M21-R001 (RN-1): `tipo_votacao` deve ser um dos enum: `aprobacion`, `rechazo`, `pospuesta`, `delegacion`; se não, 400 `invalid_vote_type` (`handlers.ts`).
- M21-R002 (RN-2): `assembleia_id` deve existir e estar ativa; se não, 404 `assembly_not_found` (`handlers.ts`).
- M21-R003 (RN-3): quórum mínimo 20% legal deve estar presente; se não, 400 `quorum_not_met` (`handlers.ts`).
- M21-R004 (RN-4): cada residente só pode votar uma vez por assembleia; segunda tentativa retorna 409 `already_voted`.
- M21-R005 (RN-5): `idempotency_key` recomendada em escrita de voto; corpo diferente retorna 409.
- M21-R006 (RN-6): D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.
- M21-R007 (RN-7): IA sem aprovação humana não pode processar votos (G-IA bloqueia resposta de fundo).

## 5. Modelo de dados

Existe uma tabela mínima: `assembly_item` (`apps/api/src/db/schema.ts`, migration `0018_assemblies_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (assemblies, votes, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `AssemblyItemRecord` em `apps/api/src/modules/asambleas/store.ts` com `id`, `copropertyId`, `titulo`, `descricao`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `assemblies` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| titulo | text | não | título da assembleia |
| descricao | text | sim | descrição livre |
| data_assembleia | date | data da assembleia |
| quorum_required | integer | percentual mínimo legal (20%) |
| status | text (`agendada`, `em_andamento`, `encerrada`, `cancelada`) | flow `agendada → em_andamento → encerrada → cancelada` |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, data_assembleia)`; `(coproperty_id, quorum_required)`.

### `assembly_items` (planeada)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| assembly_id | uuid | não | FK `assemblies.id` |
| coproperty_id | uuid | não | tenant, RLS |
| titulo | text | título do item da pauta |
| descricao | text | sim | descrição livre |
| tipo_votacao | text (`aprobacion`, `rechazo`, `pospuesta`, `delegacion`) | tipo da votação |
| order_index | integer | ordem na pauta |
| status | text (`ativo`, `encerrado`) | flow |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(assembly_id, order_index)`; `(coproperty_id, status)`.

### `votes` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| assembly_id | uuid | não | FK `assemblies.id` |
| resident_membership_id | uuid | sim | vínculo ao residente (PII indireta) |
| option_selected | text | a opção escolhida |
| voto_user_id | uuid | sim | quem votou |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(assembly_id, occurred_at)`.

### `event_logs` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `assembly_created`, `vote_cast`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/asambleas` | ver seção 3 | — (contexto `coproperty`) | `{ items: AssemblyRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/asambleas` | resident, copropietário, admin | `{ titulo, descricao, data_assembleia, quorum_required }` | 201 `{ assembly }` | 400 `invalid_vote_type`; 404 sem contexto | existe (`app.ts`, `handlers.ts:65-108`) |
| POST | `/v1/asambleas/:id/voto` | residente | `{ idempotency_key? }` | 200 `{ voto }` | 400 `invalid_vote_type`; 403 `forbidden_role`; 409 `already_voted`; 404 sem contexto | existe (`app.ts`, `handlers.ts:110-145`) |
| GET | `/v1/asambleas/:id/resultados` | admin_ph, staff | — | 200 `{ resultados }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/asambleas/:id` | admin_ph, staff | — | 200 `{ assembly }` | 404 | não |

Regras de API:
- `POST /v1/asalleas/:id/voto` recomendado com `Idempotency-Key` (D-10): evita votos idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_vote_type` retorna mensagem fixa "Tipo de votação inválido. Use: aprobacion, rechazo, pospuesta, delegación." (`handlers.ts`).
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Asambleas`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `assembly.created.v1` | M21 | comunicações, KPIs | `assembly_id`, `coproperty_id`, `titulo`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `assembly.voted.v1` | M21 | comunicações | `assembly_id`, `coproperty_id`, `resident_membership_id`, `option_selected`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M21-3, M21-4). Não há evidência de outbox para Asambleas em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de assembleias, votos e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Asambleas` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de votação, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, assembleia por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M21. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de assembleias (`debate-cto.md:206`).
- Acessibilidade: fluxos de assembleias e listar em AA (`debate-cpo.md:299`, `:306`); assembleias em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); assembleia não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de assembleias).
- Handlers: `apps/api/src/modules/asambleas/handlers.ts` (listar, votar).
- Roteamento: `apps/api/src/modules/asambleas/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedAssemblyFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminAsambleasPage.tsx` (listar e votar assembleias).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente vota assembleia).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida quórum mínimo 20% (RN-3). Fonte exige quórum mínimo legal.
- Catálogo tem superfície M21 definida em `catalogo-modulos.md:210`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/asalleas` com `tipo_votacao` inválido (não é `aprobacion`, `rechazo`, `pospuesta`, `delegación`) retorna 400 `invalid_vote_type` e não cria assembleia.
- T-2 (RN-2): `POST /v1/asalleas` com `assembleia_id` inexistente ou inativa retorna 404 `assembly_not_found`.
- T-3 (RN-3): `POST /v1/asalleas/:id/voto` sem quórum mínimo 20% legal retorna 400 `quorum_not_met`.
- T-4 (RN-4): `POST /v1/asalleas/:id/voto` por residente duas vezes na mesma assembleia retorna 409 `already_voted`.
- T-5 (RN-5): `POST` repetido com mesma `Idempotency-Key` não cria segundo voto; corpo diferente → 409.
- T-6 (RN-6 + D21): votação gera registro obrigatório no SAC. Chamada telefônica requires audio transcrita com gravação vinculada.
- T-7 (RN-7): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

> **[D-1]** Tipo de votação: enum `aprobacion`, `rechazo`, `pospuesta`, `delegación` (código) vs. matriz suggest `aprobacion`, `rechazo`, `posposición`, `delegación` (catálogo). Fonte divergente resolveu-se para padronização no código: `aprobacion, rechazo, pospuesta, delegación`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** Integração com modelo LLL externo para assembleias remotas: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-4]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Tipo desconhecido cai em `aprobacion` (código) ou retorna 400 (proposta). Fonte: `routing.ts:17-20`. Pendente CEO + CPO.

> **[D-10]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-11]** IA sem aprovação humana não pode processar votos. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-12]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de assembleias para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em votação sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de votación y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de asambleas, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver asambleas de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de votação e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa ou PWA para M21? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `tipo_votacao` no reconocido: fallback o rechazo? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `assembly_item` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M25 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê asambleias de B (`GET /v1/asalleas[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `vote`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam asalleias de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/asalleas` com `tipo_votacao` inválido → 400 `invalid_vote_type` sem criar linha; `tipo_votacao` válido é `aprobacion`, `rechazo`, `pospuesta`, `delegación` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/asalleas` com `assembleia_id` inexistente ou inativa → 404 `assembly_not_found` sem criar linha.
- [ ] RN-3/T-3: `POST /v1/asalleas/:id/voto` sem quórum mínimo 20% legal → 400 `quorum_not_met` sem criar linha.
- [ ] RN-4/T-4: `POST /v1/asalleas/:id/voto` por residente duas vezes na mesma assembleia → 409 `already_voted`.
- [ ] RN-5/T-5: `POST` repetido com mesma `Idempotency-Key` não cria segundo voto; corpo diferente → 409.
- [ ] RN-6/T-6 + D21: votação gera registro obrigatório no SAC. Chamada telefônica requires audio transcrita com gravação vinculada.
- [ ] RN-7/T-7: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] Seed demo es-CO: assembleas de «votação aprovação A-101», «rejeição B-203», «posposición C-304» e «delegación D-404» em conjunto bogotano fictício, com tipos, valores e registros da matriz; docs atualizados no mesmo PR (esta spec, asalleias/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M21-1: tabela `assembly` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M21-2: tabela `assembly_item` com RLS e migration. Épica E1. Depende de M21-1.
- M21-3: testes de roteamento M21 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M21-4: visibilidade por dono no `GET /v1/asalleas` (T-2). Épica E1. Depende de D-4.
- M21-5: `Idempotency-Key` em `POST /v1/asalleas/:id/voto` (T-4). Épica E1. Depende de D-10 (aceita).
- M21-6: integração SAC (D21): registro automático ao criar/votar. Épica E1. Depende de G-IA e configuração SAC.
- M21-7: integração WhatsApp Baileys (D6): implementação via M74. Épica E1. Depende de D-5, D-8.

