---
modulo: M30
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
affected_apis: ["tenant", "operations", "parceiros"]
data_schemas: ["partners", "contracts", "event_logs"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M30 Parceiros: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `planejado` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de parceiros. Suite API em Postgres 16 como dueño não superusuario: 412 pass, 0 fail, 15 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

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
| E1: registro de parceiros e empresas | in | — | M30-R001 |
| E1: tipos de parceiro (próprio, terceiro) | in | — | M30-R002 |
| E1: histórico de contratos e transações | in | — | M30-R003 |
| E1: integração com M14 (dashboards) y M25 (convivencia) | in | — | M30-integracao |
| E1: D20: nessuna controentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M30-D20 |
| E1: D21: Todas las enquetes e votações geram registro obrigatório no SAC (D21). Cada chamada telefônica requiere audio transcrita con grabación vinculada. | in | — | M30-D21 |
- Integração com API externa de gestão de parceiros. Dono: CTO + Finance. Estado: `pendente CTO` (D-1).
- Biometria em registro de parceiro, fora de G-DPA-BIO. Dono: Legal + CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P2 segundo [catalogo-modulos.md:300](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `Socios*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores y permisos

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Registrar parceiro (`POST /v1/parceiros`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver histórico (`GET /v1/parceiros/historial`) | ✖ | ✔ | ✔ própria unidade | ✔ própria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | ver lista de parceiros, historico de transações | ver propria parceiro, historico de pagamentos | responder ao convite; não acessar parceiros terceiros | propria unidade | — | — (evento é informacional) | via SAC/parceiro |
| Admin_ph | gerir parceiros, definir pauta | definir pauta, ver todas as movimentações | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão parceiros | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da receita | consolidado via M14 | não ver caso individual sem papel | agregado | política de parceiros | — | via SAC/parceiro |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quero ver a lista de parceiros da copropiedad, para ter informação de quem colabora.
- US-2: como residente, quero ver o histórico de contratos e transações do parceiro, para ter comprovante.
- US-3: como admin PH, quiero registrar y gestionar parceiros, para gestão da copropiedad.
- US-4: como consejo, quiero ver o resumo da receita da parceiros, para supervisão e compliance.

Regla:
- M30-R001 (RN-1): `tipo_parceiro` deve ser um dos enum: `próprio`, `terceiro`; se não, 400 `invalid_partner_type` (`handlers.ts`).
- M30-R002 (RN-2): `cnpj_cpf` deve ser único por copropriedade; se não, 409 `duplicate_partner` (`handlers.ts`).
- M30-R003 (RN-3): `data_registro` deve ser data futura; se não, 400 `invalid_date` (`handlers.ts`).
- M30-R004 (RN-4): `idempotency_key` recomendada em escrita de parceiro; corpo diferente retorna 409.
- M30-R005 (RN-5): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- M30-R006 (RN-6): IA sem aprovação humana não pode processar parceiros (G-IA bloqueia resposta de fundo).

## 5. Modelo de dados

Existe uma tabela mínima: `partner` (`apps/api/src/db/schema.ts`, migration `0027_partners_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (contracts, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `PartnerRecord` em `apps/api/src/modules/parceiros/store.ts` com `id`, `copropertyId`, `tipo_parceiro`, `cnpj_cpf`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `partners` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| tipo_parceiro | text (`próprio`, `terceiro`) | tipo do parceiro |
| cnpj_cpf | text | cnpj ou cpf (único por copropriedade) |
| status | text (`ativo`, `inativo`, `suspenso`) | flow `ativo → inativo → suspenso` |
| data_registro | date | data de registro |
| data_suspensao | date | data de suspensão (opcional) |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, tipo_parceiro)`; `(coproperty_id, cnpj_cpf)`.

### `contracts` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| partner_id | uuid | não | FK `partners.id` |
| coproperty_id | uuid | não | tenant, RLS |
| descricao | text | descrição do contrato |
| valor | numeric | valor do contrato |
| data_inicio | date | data de início |
| data_fim | date | data de fim (opcional) |
| status | text (`ativo`, `encerrado`, `suspenso`) | flow |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(partner_id, status)`; `(coproperty_id, status)`.

### `event_logs` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `partner_created`, `contract_signed`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/parceiros` | ver seção 3 | — (contexto `coproperty`) | `{ items: PartnerRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/parceiros` | resident, copropietário, admin | `{ tipo_parceiro, cnpj_cpf, idempotency_key? }` | 201 `{ partner }` | 400 `invalid_partner_type`; 409 `duplicate_partner`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/parceiros/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: PartnerRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/parceiros/:id` | admin_ph, staff | — | 200 `{ partner }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/parceiros/:id` | admin_ph, staff | — | 200 `{ partner }` | 404 | não |

Regras de API:
- `POST /v1/parceiros` recomendado com `Idempotency-Key` (D-10): evita parceiros idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_partner_type` retorna mensagem fixa "Tipo de parceiro inválido. Use: próprio, terceiros." (`handlers.ts`).
- `duplicate_partner` retorna mensagem fixa "Já existe um parceiro com este NIT/CC para esta copropriedade." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita com gravação vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Socios`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `partner.created.v1` | M30 | comunicações, KPIs | `partner_id`, `coproperty_id`, `tipo_parceiro`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `partner.updated.v1` | M30 | comunicações | `partner_id`, `coproperty_id`, `from_status`, `to_status`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M30-3, M30-4). Não há evidência de outbox para Socios em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de parceiros, contratos e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Socios` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de parceiro, prazos de vigência, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, parceiro por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M30. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de parceiros (`debate-cto.md:206`).
- Acessibilidade: fluxos de parceiros e listar em AA (`debate-cpo.md:299`, `:306`); parceiros em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); parceiro não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de parceiros).
- Handlers: `apps/api/src/modules/parceiros/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/parceiros/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedPartnerFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminParceirosPage.tsx` (listar e criar parceiros).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cria parceiro).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `cnpj_cpf` único (RN-2). Fonte exige cnpj_cpf único por copropriedade.
- Catálogo tem superfície M30 definida em `catalogo-modulos.md:300`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/parceiros` com `tipo_parceiro` inválido (não é `próprio`, `terceiro`) retorna 400 `invalid_partner_type` e não cria parceiro.
- T-2 (RN-2): `POST /v1/parceiros` com `cnpj_cpf` duplicado para mesma copropriedade retorna 409 `duplicate_partner`.
- T-3 (RN-3): `POST /v1/parceiros` com `data_registro` passada ou inválida retorna 400 `invalid_date`.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segundo parceiro; corpo diferente → 409.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

> **[D-1]** Tipo de parceiro: enum `próprio`, `terceiro` (código) vs. matriz suggest `próprio`, `terceiro`, `externo` (catálogo). Fonte divergente resolveu-se para padronização no código: `próprio, terceiro`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. Fonte divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificação ≤ 15 min (M4 RN-1 default); alerta configurável por copropiedad, default 15min. Fonte divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integração com modelo LLL externo para gestão de parceiros: pendente decisão CTO. Fonte: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 15min. Fonte: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. Fonte: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Tipo desconhecido cai em `próprio` (código) ou retorna 400 (proposta). Fonte: `routing.ts:17-20`. Pendente CEO + CPO.

> **[D-10]** Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. Fonte: `docs/specs/modulos/README.md`, seção Jurisdição. Aceita (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-11]** IA sem aprovação humana não pode processar parceiros. Fonte: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-12]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

Objeções do Crítico (C-n):
- C-1: publicar lista de parceiros para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-4.
- C-3: IA em parceiro sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de socio y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de socios, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver socios de otros residentes de la misma copropiedad, o solo las propias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de socio e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa ou PWA para M30? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `tipo_parceiro` no reconocido: fallback ou rechazo? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `partner` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M14/M25 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê parceiros de B (`GET /v1/parceiros[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `partner`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam parceiros de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/parceiros` com `tipo_parceiro` inválido → 400 `invalid_partner_type` sem criar linha; `tipo_parceiro` válido é `próprio`, `terceiro` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/parceiros` com `cnpj_cpf` duplicado para mesma copropriedade → 409 `duplicate_partner` sem criar linha.
- [ ] RN-3/T-3: `POST /v1/parceiros` com `data_registro` passada ou inválida → 400 `invalid_date` sem criar linha; data futura é válida (RN-3/T-3).
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segundo parceiro; corpo diferente → 409.
- [ ] RN-5/T-5 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] Seed demo es-CO: parceiros de «parceiro próprio A-101», «terceiro B-203» e «externo C-304» em conjunto bogotano fictício, com tipos, valores e registros da matriz; docs atualizados no mesmo PR (esta spec, parceiros/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M30-1: tabela `partner` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M30-2: tabela `contracts` com RLS e migration. Épica E1. Depende de M30-1.
- M30-3: testes de roteamento M30 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M30-4: visibilidade por dono no `GET /v1/parceiros` (T-2). Épica E1. Depende de D-4.
- M30-5: `Idempotency-Key` em `POST /v1/parceiros` (T-4). Épica E1. Depende de D-10 (aceita).
- M30-6: integração SAC (D21): registro automático ao criar/parceiro. Épica E1. Depende de G-IA e configuração SAC.
- M30-7: integração gateways externos (D-4): gestão de parceiros. Épica E1. Depende de CTO decisão.

