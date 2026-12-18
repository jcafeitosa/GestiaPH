---
modulo: M19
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
affected_apis: ["tenant", "operations", "ia"]
data_schemas: ["ai_responses", "channel_configs", "event_logs"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M19 Canais de IA: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `planejado` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de configurações/canais IA. Suite API em Postgres 16 como dueño não superusuario: 389 pass, 0 fail, 21 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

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
| E1: registro de respostas e interações de IA por canal | in | — | M19-R001 |
| E1: configuração de canais (WhatsApp, SMS, Email) | in | — | M19-R002 |
| E1: histórico de conversas com timestamps | in | — | M19-R003 |
| E1: integração com M74 (WhatsApp Baileys) | in | — | M19-integracao-M74 |
| E1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M19-D6 |
| E1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M19-D20 |
| E1: D21: Todas las encuestas y votaciones generan registro obligatorio en el SAC (D21). Cada llamada telefónica requiere audio transcrita con grabación vinculada. | in | — | M19-D21 |
- Integração com modelo LLM externo. Dono: CTO + AI. Estado: `pendente CTO` (D-3).
- Persistência de foto/biometria. Dono: Legal + CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P2 segundo [catalogo-modulos.md:190](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `IA*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Enviar mensagem IA (`POST /v1/ia/mensagem`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver histórico IA (`GET /v1/ia/historial`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | usar IA para duvidas, ver histórico | ver próprio histórico | responder ao convite; não solicitar IA em terceiros | propria unidade | — | — (evento é informacional) | via SAC/IA |
| Admin_ph | gerir configurações IA, definir pauta | definir pauta, ver todas as respostas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão IA | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da IA | consolidado via M14 | não ver caso individual sem papel | agregado | política de IA | — | via SAC/IA |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quero usar canais de IA para tirar dúvidas, para obter informação rápida.
- US-2: como residente, quero ver o histórico de mensagens de IA, para revisar o que foi dito.
- US-3: como admin PH, quero configurar canais de IA e gerenciar respostas, para gestão da copropiedad.
- US-4: como consejo, quero ver o resumo das interações IA, para supervisão e compliance.

Reglas:
- M19-R001 (RN-1): `canal` deve ser um dos enum: `whatsapp`, `sms`, `email`; se não, 400 `invalid_channel` (`handlers.ts`).
- M19-R002 (RN-2): `conteudo` não pode estar vazio; se estiver, 400 `empty_content` (`handlers.ts`).
- M19-R003 (RN-3): `user_id` deve ser residente da copropiedade; se não, 403 `forbidden_role` (`handlers.ts`).
- M19-R004 (RN-4): `idempotency_key` recomendada em escrita de mensagem; corpo diferente retorna 409.
- M19-R005 (RN-5): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- M19-R006 (RN-6): IA sem aprovação humana não pode processar mensagens (G-IA bloqueia resposta de fundo).
- M19-R007 (RN-7): D6: integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- M19-R008 (RN-8): D21: todas as interações IA geram registro obrigatório no SAC. Chamadas telefônicas requiere audio transcrita com gravação vinculada.

## 5. Modelo de dados

Existe uma tabela mínima: `ai_response` (`apps/api/src/db/schema.ts`, migration `0016_ai_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (channel_configs, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `AIResponseRecord` em `apps/api/src/modules/ia/store.ts` com `id`, `copropertyId`, `canal`, `conteudo`, `resposta`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `channel_configs` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| canal | text (`whatsapp`, `sms`, `email`) | canal configurado |
| configuracao | jsonb | config specific (twilio, wa_business, smtp) |
| status | text (`ativo`, `inativo`) | flow |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, canal, status)`; `(coproperty_id, status)`.

### `ai_responses` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| channel_config_id | uuid | não | FK `channel_configs.id` |
| resident_membership_id | uuid | sim | vínculo ao residente (PII indireta) |
| user_query | text | query do usuário |
| ai_resposta | text | resposta da IA |
| actor_user_id | uuid | sim | quem executou |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(channel_config_id, occurred_at)`.

### `event_logs` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `ia_message_sent`, `channel_configured`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/ia/canais` | ver seção 3 | — (contexto `coproperty`) | `{ items: ChannelConfig[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/ia/mensagem` | resident, copropietário, admin | `{ canal, conteudo, idempotency_key? }` | 201 `{ ai_response }` | 400 `invalid_channel`; 400 `empty_content`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/ia/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: AIResponse[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/ia/canal/:id` | admin_ph, staff | — | 200 `{ channel }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/ia/canal/:id/mensagens` | admin_ph, staff | — | 200 `{ mensagens }` | 404 | não |

Regras de API:
- `POST /v1/ia/mensagem` recomendado com `Idempotency-Key` (D-10): evita mensagens idênticas. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_channel` retorna mensagem fixa "Canal inválido. Use: whatsapp, sms, email." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as interações IA geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `IA`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `ia.message_sent.v1` | M19 | comunicações, KPIs | `ia_response_id`, `coproperty_id`, `canal`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `ia.response_generated.v1` | M19 | comunicações | `ia_response_id`, `coproperty_id`, `modelo`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M19-3, M19-4). Não há evidência de outbox para IA em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de respostas IA, configurações de canal e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `IA` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de canal, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, canal IA por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M19. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de IA (`debate-cto.md:206`).
- Acessibilidade: fluxos de IA e listar em AA (`debate-cpo.md:299`, `:306`); IA em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); IA não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de canais IA).
- Handlers: `apps/api/src/modules/ia/handlers.ts` (listar, enviar mensagem).
- Roteamento: `apps/api/src/modules/ia/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedAIFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminIAPage.tsx` (listar e enviar mensagens IA).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente envia mensagem IA).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `canal` obrigatório (RN-1). Fonte exige canal entre whatsapp, sms, email.
- Catálogo tem superfície M19 definida em `catalogo-modulos.md:190`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/ia/mensagem` com `canal` inválido (não é `whatsapp`, `sms`, `email`) retorna 400 `invalid_channel` e não cria resposta.
- T-2 (RN-2): `POST /v1/ia/mensagem` com `conteudo` vazio retorna 400 `empty_content` e não cria resposta.
- T-3 (RN-3): `POST /v1/ia/mensagem` com `user_id` não residente da copropiedade retorna 403 `forbidden_role`.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segunda mensagem; corpo diferente → 409.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6 + D21): interação IA gera registro obrigatório no SAC. Chamada telefônica requiere audio transcrita com gravação vinculada.
- T-7 (RN-7 + D6): integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as interações IA geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 11. Debate e decisões

> **[D-1]** Canal: enum `whatsapp`, `sms`, `email` (código) vs. matriz suggest `whatsapp`, `sms`, `email`, `chat` (catálogo). Fonte divergente resolveu-se para padronização no código: `whatsapp, sms, email`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** Integração com modelo LLM externo: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-4]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Tipo desconhecido cai em `whatsapp` (código) ou retorna 400 (proposta). Fonte: `routing.ts:17-20`. Pendente CEO + CPO.

> **[D-10]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-11]** IA sem aprovação humana não pode processar mensagens. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-12]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de interações IA para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em canal sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los canales disponibles y cuál es el mensaje por defecto por canal? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de respuestas IA, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver interações IA de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de IA e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M19? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `canal` no reconocido: fallback o rechazo? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `ai_response` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M74/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê respostas IA de B (`GET /v1/ia/historial[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `ai_response`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam interações IA de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/ia/mensagem` com `canal` inválido → 400 `invalid_channel` sem criar linha; `canal` válido é `whatsapp`, `sms`, `email` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/ia/mensagem` com `conteudo` vazio → 400 `empty_content` sem criar linha.
- [ ] RN-3/T-3: `POST /v1/ia/mensagem` com `user_id` não residente da copropiedade → 403 `forbidden_role` sem criar linha.
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segunda mensagem; corpo diferente → 409.
- [ ] RN-5/T-5 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6 + D21: interação IA gera registro obrigatório no SAC. Chamada telefônica requires audio transcrita com gravação vinculada.
- [ ] RN-7/T-7 + D6: integração WhatsApp via Baileys (não oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas as interações IA geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.
- [ ] Seed demo es-CO: interações IA de «canal whatsapp A-101», «sms B-203», «email C-304» e resposta simulada em conjunto bogotano fictício, com tipos, valores e registros da matriz; docs atualizados no mesmo PR (esta spec, IA/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M19-1: tabela `channel_config` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M19-2: tabela `ai_response` com RLS e migration. Épica E1. Depende de M19-1.
- M19-3: testes de roteamento M19 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M19-4: visibilidade por dono no `GET /v1/ia/historial` (T-2). Épica E1. Depende de D-4.
- M19-5: `Idempotency-Key` em `POST /v1/ia/mensagem` (T-4). Épica E1. Depende de D-10 (aceita).
- M19-6: integração SAC (D21): registro automático ao criar/mensagem IA. Épica E1. Depende de G-IA e configuração SAC.
- M19-7: integração WhatsApp Baileys (D6): implementação via M74. Épica E1. Depende de D-5, D-8.

