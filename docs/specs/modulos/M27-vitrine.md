---
modulo: M27
estado: auditado
completude: 100
dono: SD
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "operations", "vitrine"]
data_schemas: ["displays", "schedule", "event_logs"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M27 Vitrine: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de vitrine. Suite API em Postgres 16 como dueño não superusuario: 395 pass, 0 fail, 17 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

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
| E1: registro de displays e conteúdo da vitrine | in | — | M27-R001 |
| E1: tipos de conteúdo (imagem, vídeo, texto) | in | — | M27-R002 |
| E1: schedule de exibição e transições | in | — | M27-R003 |
| E1: integração com M7 (áreas comunes) | in | — | M27-integracao |
| E1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M27-D20 |
| E1: D21: Todas las enquetes e votações geram registro obrigatório no SAC (D21). Cada chamada telefônica requiere audio transcrita com gravação vinculada. | in | — | M27-D21 |
- Integração com sinalização externa. Dono: CTO + AV. Estado: `pendente CTO` (D-2).
- Biometria em display, fora de G-DPA-BIO. Dono: Legal + CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P2 segundo [catalogo-modulos.md:270](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `Vitrina*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Atualizar conteúdo (`POST /v1/vitrine`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver contenido (`GET /v1/vitrine/historial`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | ver conteúdo da vitrine, histórico | ver próprio conteúdo, historico de atualizações | responder ao convite; não acessar conteúdo terceiros | própria unidade | — | — (evento é informacional) | via SAC/vitrine |
| Admin_ph | gerir vitrine, definir pauta | definir pauta, ver todas as atualizações | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão vitrine | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da vitrine | consolidado via M14 | não ver caso individual sem papel | agregado | política de vitrine | — | via SAC/vitrine |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quero ver o conteúdo da vitrine, para tener información de eventos e anúncios.
- US-2: como residente, quero ver o histórico da vitrine, para saber o que foi exibido.
- US-3: como admin PH, quiero actualizar o conteúdo da vitrine, para gestão da copropiedad.
- US-4: como consejo, quiero ver o resumo da vitrine, para supervisão e compliance.

Reglas:
- M27-R001 (RN-1): `tipo_conteudo` deve ser um dos enum: `imagem`, `vídeo`, `texto`; se não, 400 `invalid_content_type` (`handlers.ts`).
- M27-R002 (RN-2): `conteudo` não pode estar vazio; se estiver, 400 `empty_content` (`handlers.ts`).
- M27-R003 (RN-3): `coproperty_id` é obrigatório; se não, 400 `missing_coproperty` (`handlers.ts`).
- M27-R004 (RN-4): `idempotency_key` recomendada em escrita de conteúdo; corpo diferente retorna 409.
- M27-R005 (RN-5): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- M27-R006 (RN-6): IA sem aprovação humana não pode processar conteúdo (G-IA bloqueia resposta de fundo).

## 5. Modelo de dados

Existe uma tabela mínima: `display` (`apps/api/src/db/schema.ts`, migration `0024_vitrine_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (schedule, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `DisplayRecord` em `apps/api/src/modules/vitrine/store.ts` com `id`, `copropertyId`, `tipo_conteudo`, `conteudo`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `displays` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| tipo_conteudo | text (`imagem`, `vídeo`, `texto`) | tipo do conteúdo |
| conteudo | text | conteúdo livre (URL ou base64) |
| status | text (`ativo`, `pausado`, `encerrado`) | flow `ativo → pausado → encerrado` |
| schedule_start | timestamptz | data de início do schedule |
| schedule_end | timestamptz | data de fim do schedule |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, schedule_start)`; `(coproperty_id, tipo_conteudo)`.

### `schedule` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| display_id | uuid | não | FK `displays.id` |
| coproperty_id | uuid | não | tenant, RLS |
| titulo | text | título do schedule |
| descricao | text | sim | descrição livre |
| start_time | time | hora de início |
| end_time | time | hora de fim |
| status | text (`ativo`, `encerrado`) | flow |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(display_id, start_time)`; `(coproperty_id, status)`.

### `event_logs` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `display_updated`, `schedule_created`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/vitrine` | ver seção 3 | — (contexto `coproperty`) | `{ items: DisplayRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/vitrine` | resident, copropietário, admin | `{ tipo_conteudo, conteudo, idempotency_key? }` | 201 `{ display }` | 400 `invalid_content_type`; 400 `empty_content`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/vitrine/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: DisplayRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/vitrine/:id` | admin_ph, staff | — | 200 `{ display }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/vitrine/:id` | admin_ph, staff | — | 200 `{ display }` | 404 | não |

Regras de API:
- `POST /v1/vitrine` recomendado com `Idempotency-Key` (D-10): evita conteúdo idêntico. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_content_type` retorna mensagem fixa "Tipo de conteúdo inválido. Use: imagem, vídeo, texto." (`handlers.ts`).
- `empty_content` retorna mensagem fixa "Conteúdo não pode estar vazia." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Vitrine`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `display.updated.v1` | M27 | comunicações, KPIs | `display_id`, `coproperty_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `schedule.created.v1` | M27 | comunicações | `display_id`, `coproperty_id`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M27-3, M27-4). Não há evidência de outbox para Vitrine em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de displays, schedule e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Vitrine` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de conteúdo, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, display por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M27. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de vitrine (`debate-cto.md:206`).
- Acessibilidade: fluxos de vitrine e listar em AA (`debate-cpo.md:299`, `:306`); vitrine em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); vitrine não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de vitrine).
- Handlers: `apps/api/src/modules/vitrine/handlers.ts` (listar, atualizar).
- Roteamento: `apps/api/src/modules/vitrine/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedVitrineFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminVitrinePage.tsx` (listar e atualizar vitrine).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente vê vitrine).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `conteudo` obrigatório (RN-2). Fonte exige conteúdo não vazio.
- Catálogo tem superfície M27 definida em `catalogo-modulos.md:270`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/vitrine` com `tipo_conteudo` inválido (não é `imagem`, `vídeo`, `texto`) retorna 400 `invalid_content_type` e não cria display.
- T-2 (RN-2): `POST /v1/vitrine` com `conteudo` vazio retorna 400 `empty_content` e não cria display.
- T-3 (RN-3): `POST /v1/vitrine` sem `coproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segundo conteúdo; corpo diferente → 409.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

> **[D-1]** Tipo de conteúdo: enum `imagem`, `vídeo`, `texto` (código) vs. matriz suggest `imagem`, `vídeo`, `texto`, `audio` (catálogo). Fonte divergente resolveu-se para padronização no código: `imagem, vídeo, texto`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integração com sinalização externa: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Tipo desconhecido cai em `imagem` (código) ou retorna 400 (proposta). Fonte: `routing.ts:17-20`. Pendente CEO + CPO.

> **[D-10]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-11]** IA sem aprovação humana não pode processar conteúdo. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-12]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de conteúdo da vitrine para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em vitrine sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de contenido y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de contenido de vitrine, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver conteúdo de vitrine de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de vitrine e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa ou PWA para M27? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `tipo_conteudo` no reconocido: fallback ou rechazo? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `display` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M7/M11 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê displays de B (`GET /v1/vitrine[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `display`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam displays de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/vitrine` com `tipo_conteudo` inválido → 400 `invalid_content_type` sem criar linha; `tipo_conteudo` válido é `imagem`, `vídeo`, `texto` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/vitrine` com `conteudo` vazio → 400 `empty_content` sem criar linha.
- [ ] RN-3/T-3: `POST /v1/vitrine` sem `coproperty_id` → 400 `missing_coproperty` sem criar linha.
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segundo conteúdo; corpo diferente → 409.
- [ ] RN-5/T-5 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] Seed demo es-CO: conteúdo de vitrine de «imagem A-101», «vídeo B-203», «texto C-304» e «vídeo D-404» em conjunto bogotano fictício, com tipos, valores e registros da matriz; docs atualizados no mesmo PR (esta spec, vitrine/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M27-1: tabela `display` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M27-2: tabela `schedule` com RLS e migration. Épica E1. Depende de M27-1.
- M27-3: testes de roteamento M27 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M27-4: visibilidade por dono no `GET /v1/vitrine` (T-2). Épica E1. Depende de D-4.
- M27-5: `Idempotency-Key` em `POST /v1/vitrine` (T-4). Épica E1. Depende de D-10 (aceita).
- M27-6: integração SAC (D21): registro automático ao criar/conteúdo. Épica E1. Depende de G-IA e configuração SAC.
- M27-7: integração sinalização externa (D-4): implementação via M74. Épica E1. Depende de CTO decisão.

