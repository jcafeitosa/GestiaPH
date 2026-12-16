---
modulo: M34
estado: dominio
completude: 25
dono: SEG
prioridade: P0
---

# M34 — Compliance y pista de auditoría

> **Estado auditado (2026-12-12):** `dominio` · 25% · P0 · dono SEG — [índice único de módulos](../../modulos/README.md). Domínio hash-chain + logs parciais; `audit_log` append-only entrou na migration 0109 (merge do #597); programas/exportação seguem spec. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

- **Estado de evidencia:** `dominio` (`audit_log` e cadeia HMAC na migração `0109_m34_audit_log.sql`, testes em `audit-log-db.test.ts`; rotas `/v1/compliance*` ainda não existem; ver seção 9).
- **Estado de preparação:** `bloqueado` (G-COMPLIANCE-AUDIT `en progreso`; G-DPA-BIO `abierto`; pendentes só de asesor: D-1/Q-1, D-2/Q-2, Q-3, Q-5; e ADR-054 atualizado com destino WORM e aceito pelo Julio para produção).
- **Épica:** Transversal, P2 (catálogo L71). Dono operativo: DPT-20 Control interno y auditoría.
- **Fontes:** [modulo-compliance-auditoria-control.md](../../product/modulo-compliance-auditoria-control.md) (nome real do documento de produto; não existe `modulo-gestion-compliance*`); [disclaimers-compliance-m34-ui.md](../../product/disclaimers-compliance-m34-ui.md) (borrador R34); [mapa de superfícies de fraude](../../archive/2026-12/programa/mapa-superficies-fraude.md) §2.12.
- **Controles de fraude:** M34 é a trilha de auditoria de M53. Regras de bloqueio, cruzamento e alerta ficam em [M53](M53-anti-fraude.md); esta spec define o registro, os programas e a declaração de conflito que M53 consome.

## 1. Escopo

Entra:
- P1 — biblioteca de programas de cumprimento (LEY675-GOV, LEY675-FIN, HABEAS-1581, DIAN-OPS, SST-REF, CONTRATACION) com estados `pendiente`, `cumplido`, `no_aplica`, `vencido`.
- P2 — declaração de conflito de interesse, anual e por evento, com bloqueio de pontuação.
- P3 — registro de auditoria append-only com encadeamento de hash por `coproperty_id`.
- P4 — controles calendarizados e alertas (M6) antes do vencimento.
- P5 — artefatos de privacidade Ley 1581 (ROPA, consentimentos, derechos do titular, retenção) como programa HABEAS-1581.
- P6 — pacote de exportação para auditor externo.

Não entra:
- Parecer jurídico, interpretação de norma ou certificação (ISO ou outra; D-9).
- Armazenamento WORM do log inteiro (D-3, aceita em 2026-12-16). Fora de escopo para GA; o checkpoint WORM externo é obrigatório. O destino WORM ainda não está no ADR-054 (`proposed`, sem WORM).
- Captura de tela ou gravação de sessão (D-11).
- Pagamentos, aprovações de ato (M36) e cadastro de equipe (M52).

Público:
- L0 `platform_operator`: políticas e agregados, sem dados de tenant sem sessão de suporte auditada.
- DB-A `director`: semáforo do portfólio.
- DB-B `admin_ph`: checklists do conjunto e declarações.
- DB-C `accountant` e `revisor_fiscal`: programas LEY675-FIN e DIAN-OPS.
- DB-D consejo (`COUNCIL_SHELL_ROLES`): leitura de LEY675-GOV e votos com conflito.

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: programas LEY675-GOV e LEY675-FIN (Ley 675 de 2001), HABEAS-1581 (Ley 1581 de 2012), DIAN-OPS (obrigações DIAN), prazos em `America/Bogota`, moeda COP nos valores declarados, NIT da administradora (dado de país, não constante).
- Reaproveitável em outro país: tabelas de programa, item, evidência, conflito, `audit_log`, `retention_policy`, motor de estado e alertas. Os programas e itens de cada país entram como pacote de regras (`country_pack` e `jurisdiction_rule`, ADR-017; [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)). Nenhum `if (country === 'CO')` no núcleo.
- Não assumir COP nem NIT como universais. Brasil fora do sistema (D-O1).
- Expansão para outro país: [PENDENTE-ASESOR] por país (residência de dados e transferência internacional).

## 2. Bloqueios

| ID | Bloqueio | Efeito | Fonte | Estado |
| --- | --- | --- | --- | --- |
| G-COMPLIANCE-AUDIT | Checklists sem certificação ISO; `audit` append-only; retenção 1581 | Bloqueia GA de M34 e de M37-7 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L79 | `en progreso` |
| G-DPA-BIO | Dados de visitantes, avisos e retenção (programa HABEAS-1581, P5) | Bloqueia P5 em produção | critico L71 | `abierto` (regra D-O3 3; L133 `en progreso` sem dossiê datado) |
| G-PLATFORM-ADMIN | Console L0 separado; sessão de suporte auditada | Bloqueia acesso L0 a dados de tenant | critico L63 | `abierto` |
| G-TENANT | RLS nas tabelas de compliance; teste de fuga cruzada | Bloqueia qualquer tabela nova | critico L21 `cumplido` (CEO, 2026-12-10; decisão do dono vence, D-O3 1) | `cumplido (plataforma); por tabela via T-n` |
| G-LEGAL-ASM | Disclaimers de assembleia para LEY675-GOV | Bloqueia itens de assembleia | critico L25 `abierto` (G-LEGAL-ASM; sem dossiê datado, D-O3 3) | `abierto` (regra D-O3 3) |
| G-AGENT-OPS | Mandato e kill switch para agentes (ADR-019) | Bloqueia agentes de compliance | critico L74; [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) | `en progreso` |
| G-OBS-DASHBOARD | Retenção e mascaramento de uso (compartilhado com M37) | Bloqueia retenção de `dashboard_event` | critico L54 | `abierto` |

Riscos de conteúdo registrados: R34 (critico L172) — checklists de M34 precisam de disclaimers e retenção antes de GA.

## 3. Atores e permissões e matriz de partes

Papéis reais: `Role` em `apps/api/src/auth/roles.ts:6-19`. Papéis planejados (`platform_ops`, `platform_support`, `director_l1`, `board_member`) não existem no código: o código usa `platform_operator`, `director`, `consejero`. A matriz abaixo é planejada.

| Ação | platform_operator | director | admin_ph | accountant / revisor_fiscal | consejo (COUNCIL_SHELL_ROLES) | residente |
| --- | --- | --- | --- | --- | --- | --- |
| Ver programas e estado | ✔ agregado, sem PII | ✔ portfólio | ✔ próprio conjunto | ✔ LEY675-FIN, DIAN-OPS | ✔ LEY675-GOV | ✖ |
| Marcar item `cumplido` (não crítico) | ✖ | ✖ | ✔ próprio conjunto | ✔ próprio conjunto | ✔ LEY675-GOV | ✖ |
| Marcar item crítico `cumplido` | ✖ | ✖ | ✖ (requer ApprovalRequest) | ✖ (requer ApprovalRequest) | ✖ (requer ApprovalRequest) | ✖ |
| Anexar evidência | ✖ | ✖ | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✖ |
| Declarar conflito | ✔ própria | ✔ própria | ✔ própria | ✔ própria | ✔ própria | ✖ |
| Ver `audit_log` do tenant | ✖ (só com sessão de suporte auditada) | ✔ | ✔ próprio conjunto | ✔ próprio conjunto | ✔ próprio conjunto | ✖ |
| Exportar pacote P6 | ✖ | ✔ | ✔ | ✔ `revisor_fiscal` | ✔ | ✖ |
| Alterar política de retenção | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ (somente via D-2) |

Agentes (ADR-019; M52 §3.3 e §4.4): `agente-compliance` (proposta, D-7) tem supervisor humano (`admin_ph`), mandato escrito e kill switch por tenant. Pode gerar alertas, propor itens, anexar evidência coletada e enviar lembretes. Não marca item crítico como `cumplido`, não declara conflito por pessoa e não altera retenção. Papel de aprovação de agente é proibido (M53 RN-12).

Conflito de segregação: quem declara conflito em um assunto não pontua esse assunto (RN-4). Quem registra movimento não concilia o que registra (mapa C-8 com M35).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/titular de dados | privacidade e governo lícito | derechos Ley 1581, ROPA/consentimento | dados verdadeiros | próprios dados e programas publicados | exercer derechos | cota (D20) | SAC/PQRS e autoridade de dados |
| Admin_ph | checklist cumprido sem parecer jurídico | programas, declarações, alertas de vencimento | evidência verdadeira; conflito de interesse declarado | conjunto | declarar/cumprir | — | via consejo |
| Consejo | voto sem conflito oculto | leitura LEY675-GOV, votos com conflito | declarar conflito anual e por evento | leitura | votar (bloqueio por conflito) | — | impugnar voto conflitante |
| Accountant/revisor fiscal | programas fiscais íntegros | LEY675-FIN/DIAN-OPS, pacote p/ auditor | sem certificar o que não auditou | leitura fiscal | — | honorário fora do app (D20) | via consejo |
| Administradora/director | semáforo da carteira | agregado por conjunto | não misturar dado entre conjuntos | portfólio agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Auditor externo | evidência exportável | pacote de exportação autorizado | sigilo do pacote | só o pacote | parecer próprio | honorário fora do app (D20) | via consejo |
| Platform_operator | política sem dado de tenant | agregados; suporte auditado | break-glass somente leitura (D16); audit_log append-only | agregado | — | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como `admin_ph`, quero ver os itens vencidos do meu conjunto, para cumprir prazos da Ley 675.
- US-2: como `accountant`, quero anexar a evidência DIAN-OPS com data, para deixar rastro do cumprimento.
- US-3: como `consejero`, quero declarar conflito antes de votar uma licitação, para que meu voto não pontue a matriz.
- US-4: como `revisor_fiscal`, quero um pacote ZIP filtrado, para auditar sem acessar outras áreas.
- US-5: como `admin_ph`, quero registrar consentimento e derechos do titular, para cumprir a Ley 1581.
- US-6: como `platform_operator`, quero que toda sessão de suporte que acesse dados de tenant fique registrada, para responder por ela.

Regras de negócio:
- RN-1: todo programa e item tem fonte (norma ou documento) e dono por papel. Item sem fonte jurídica fica `[PENDENTE-ASESOR]`. Fonte: modulo-compliance P1 (L19–32).
- RN-2: estados `pendiente`, `cumplido`, `no_aplica`, `vencido`. `vencido` é calculado quando `due_date` passa, no fuso `America/Bogota`. Fonte: modulo-compliance L32 e P4.
- RN-3: item marcado como crítico exige evidência anexada antes de `cumplido`. Lista de itens críticos: `[PENDENTE-ASESOR]` (Q-1). Agente não marca crítico (seção 3).
- RN-4: declaração de conflito é anual e por evento (voto de licitação M32, adjudicação M24). Quem declara fica sem pontuação na matriz comparativa; registra abstenção. Regra (D-5, aceita em 2026-12-16): hard na pontuação, soft na participação. Quem declara conflito não pontua (score nulo; tentativa de pontuar → 422) e a abstenção fica registrada em M34. A pessoa não é removida da comissão nem do processo. Igual a M32 RN-9 e T-3. Fonte: modulo-compliance P2 (L36–38); mapa C-7 (M32).
- RN-5: `audit_log` é append-only: o papel de aplicação não tem UPDATE nem DELETE. Cada registro carrega `prev_hash` e `row_hash` por `coproperty_id`. A cabeça da cadeia é publicada como checkpoint assinado em destino WORM externo (D-3, aceita em 2026-12-16; destino a definir no ADR-054, hoje `proposed` e sem WORM). Fonte: modulo-compliance P3 (L45 e L47); M53 RN-16 e RN-17.
- RN-6: purga por retenção gera registro `purge.executed` no próprio `audit_log`, com contagem e categoria, sem conteúdo. Fonte: modulo-compliance P5 (L60). **[Resolução #314, 2026-12-14]** o conflito com D-3 (sem DELETE) se resolve por anonimização/crypto-shredding dos campos pessoais + esse evento; nenhuma tabela transacional sofre DELETE físico. Ver [política única de retenção](../../seguranca/retencao-politica-unica.md).
- RN-7: retenção padrão: 10 anos financeiro e governança; 5 anos operativo (configurável). Confirmação legal: `[PENDENTE-ASESOR]` (Q-2; D-2). Fonte: modulo-compliance L43. **[Superado como número em código por #314]** nenhum prazo vive mais em constante: a política única `retention_policy` (migração 0152) nasce com `period_months` NULL (não purga) e purga automática desligada; os números finais entram por parecer como linhas da tabela, nunca como constantes. A categoria `security_audit` fica com ação `none` até M34-7.
- RN-8: alerta M6 quando um item vence em menos de 7 dias. Fonte: modulo-compliance L50–52.
- RN-9: `audit_log` guarda referência ao payload (`payload_ref`) e hash, não o conteúdo. Export sem PII fora da finalidade declarada. Filtro de busca por PII só por hash.
- RN-10: export P6 (ZIP): `audit_log` filtrado, rendições M32, actas M10, comprobantes em amostra, declarações de conflito, estado dos checklists. Cada export gera `export.requested` e `export.completed`. Fonte: modulo-compliance L67.
- RN-11: copy de UI: checklist não é certificado. Proibido "certificado", "certificación ISO" e "cumplimiento garantizado". Copy final: [PENDENTE-ASESOR] (Q-5). Fonte: critico L79; disclaimers-compliance-m34-ui.md.
- RN-12: M34 é fonte de evidência para os cruzamentos de M53 (S-xx). Quando M53 bloqueia um ato (R-20 com `ApprovalRecord` de M36), o bloqueio é registrado no `audit_log` como `act.blocked`. Fonte: [M53](M53-anti-fraude.md) §4.3.
- RN-13: contexto `compliance` é separado de `governance`; consome eventos de outros contextos pelo bus. Fonte: modulo-compliance L595.

## 5. Modelo de dados

Nomes planejados, exceto `audit_log` e `audit_log_head` (migração `0109_m34_audit_log.sql`, M34-1, em main). Evidência de existência: `apps/api/src/db/schema.ts`, `:29`, `:50` (managementCompanies, coproperties, memberships); nenhuma tabela de compliance nessa lista.

Chave de tenant em toda tabela de tenant: `coproperty_id` ou `management_company_id`. Tabelas globais declaram "global".

| Tabela | Colunas principais (nome, tipo, nulo, PII) | Chave de tenant | `country_code` | Índices e unicidade |
| --- | --- | --- | --- | --- |
| `compliance_program` | `id uuid`; `program_code text`; `scope text` (platform, management_company, coproperty); `source_ref text`; `owner_role text`; `rule_set_version int`; `status text`; PII não | `coproperty_id` ou `management_company_id` (nulo se global) | sim (`char(2)`, `'CO'`) | unique (`scope`, chave, `program_code`, `rule_set_version`) |
| `compliance_item` | `id uuid`; `program_id uuid`; `item_code text`; `title text`; `due_date date`; `status text`; `critical boolean`; PII não | `coproperty_id` | sim | unique (`program_id`, `coproperty_id`, `item_code`); índice (`coproperty_id`, `status`, `due_date`) |
| `compliance_evidence` | `id uuid`; `item_id uuid`; `storage_key text`; `sha256 char(64)`; `uploaded_by_user_id uuid`; `captured_at timestamptz`; PII sim (documentos anexados) | `coproperty_id` | sim | unique (`item_id`, `sha256`) |
| `conflict_declaration` | `id uuid`; `person_id uuid`; `subject_ref text` (licitação M32, adjudicação M24); `relation text`; `declared_at timestamptz`; PII sim | `coproperty_id` | sim | unique (`person_id`, `subject_ref`, `relation`) |
| `audit_log` | `id uuid`; `seq bigint`; `actor_type text` (user, agent, system); `actor_id text` (identificador; nunca nome); `audit_log_head` (M34-1): `coproperty_id`, `last_seq`, `last_hash`, trava de append; `action text`; `entity_ref text`; `payload_ref text`; `payload_hash char(64)`; `prev_hash char(64)`; `row_hash char(64)`; `occurred_at timestamptz`; PII sim (`actor_id`, IP quando registrado) | `coproperty_id` (NOT NULL em M34-1; eventos L0 agregados ficam fora desta migração e exigem decisão separada) | sim | unique (`coproperty_id`, `seq`); índice (`coproperty_id`, `occurred_at`); índice (`action`, `occurred_at`) |
| `consent_record` (P5) | `id uuid`; `holder_person_id uuid`; `purpose_code text`; `channel text`; `granted_at timestamptz`; `revoked_at timestamptz` nulo; PII sim | `coproperty_id` | sim | unique (`holder_person_id`, `purpose_code`, `granted_at`) |
| `retention_policy` | `id uuid`; `category text`; `period_months int` nulo (nulo = não purgar, fail-closed); `legal_basis_ref text`; `purge_enabled bool` (default falso); `status text`; PII não | `coproperty_id` ou global | sim | unique (`category`, `country_code`, `scope`); compartilhada com M37. Modelo canônico: [política única de retenção](../../seguranca/retencao-politica-unica.md) (#392) — nenhuma coluna de anos fixos |

Idempotência: escrita de evidência e de declaração usa `sha256` e chave única para não duplicar.

Nota: M53 RN-16 e RN-17 citam `M34 RN-5` por ID (Q-7, resolvida em 2026-12-16).

## 6. API

Nenhuma rota implementada. Lista planejada (`/v1/compliance/*`). Escrita sem `Idempotency-Key` para evidência e declaração; export exige `Idempotency-Key`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/compliance/programs` | ver tabela de permissões (seção 3) | query `scope` | lista de programas e estado | 403 `forbiddenRole` (código real: `errorResponse("forbiddenRole")`) |
| GET | `/v1/compliance/programs/:code/items` | idem | query `status` | itens | 404 `program_not_found` |
| PATCH | `/v1/compliance/items/:id` | ver seção 3 | `status` | item atualizado | 409 `item_evidence_required`; 403 `critical_requires_approval` |
| POST | `/v1/compliance/items/:id/evidence` | ver seção 3 | arquivo + `sha256` | evidência | 409 `duplicate_evidence` |
| POST | `/v1/compliance/conflicts` | ver seção 3 | `person_id`, `subject_ref`, `relation` | declaração | 422 `conflict_blocks_scoring` (efeito de M32) |
| GET | `/v1/compliance/audit-log` | ver seção 3 | `from`, `to`, `cursor`, `action`, `actor_hash` | páginas | 403 |
| POST | `/v1/compliance/exports/auditor` | ver seção 3 | `scope`, `period` | 202 + `export_id` | 409 `export_in_progress` |
| GET | `/v1/compliance/retention-policies` | `admin_ph`, `platform_operator` | — | políticas | — |

Ponto de integração já existente: `GET /health` (`apps/api/src/app.ts:60`). Não expõe dado de tenant.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `audit.event.appended` | todos os contextos (via função de escrita) | M37 (alimenta uso), M34 P6 | `event_id`, `coproperty_id`, `action`, `actor_type`, `occurred_at` | outbox |
| `compliance.item.overdue` | M34 (agendador P4) | M6 (notificação), M53 (leitura de alerta) | `item_id`, `due_date`, `coproperty_id` | outbox |
| `conflict.declared` | M34 | M32 (matriz), M24 (adjudicação), M52 (avaliação de pessoal) | `conflict_id`, `person_id`, `subject_ref` | outbox |
| `act.blocked` | M53 | M34 (registro), M36 | `act_ref`, `reason`, `coproperty_id` | outbox |

Não usa MQTT. Eventos com dado pessoal carregam referência, não o dado.

## 8. Requisitos não funcionais

- Retenção: RN-7 e D-2. Dados pessoais de `consent_record` e `compliance_evidence`: retenção por categoria, decidida com asesor (Q-3).
- Auditoria: todo acesso de leitura a `audit_log` gera registro. Acesso L0 a dado de tenant gera registro com motivo.
- Fuso: `America/Bogota` para prazos e `due_date`. Por país no futuro (pacote de país).
- Locale: es-CO em toda UI. Nomes de papel e de programa em es-CO; código em inglês.
- Moeda e formatos fiscais: valores declarados em `amount_minor bigint` com `currency_code char(3)`. CO: COP com `country_pack`. NIT é dado de país, não constante; M34 não valida NIT.
- Integridade: `row_hash` = hash de `prev_hash` + conteúdo. Verificação periódica da cadeia por `coproperty_id` (job). Prova de restauração de backup documentada para GA (critico L79).
- Limite de taxa: export P6 limitado a 1 por tenant por hora (proposta; D-8).
- Disponibilidade: append de `audit_log` não bloqueia a operação de origem; falha de escrita de auditoria gera erro registrado e reprocessamento via outbox.

## 9. Estado real no repo

- `apps/api/src/db/schema.ts`: tabelas de tenant, directorio, coeficientes y eventos; sem tabela `audit_log` nem de compliance (`access_audit_log` é de acesso, não de M34). `audit_log` fica na migração 0109.
- `apps/api/src/db/schema.ts`, `:40`, `:67`, `:73`: políticas RLS (`pgPolicy`) só nas tabelas de tenant e membership.
- `apps/api/src/auth/roles.ts:6-19`: enum `Role`. `:25-30` `COUNCIL_SHELL_ROLES`. `:32-35` `FISCAL_OVERSIGHT_ROLES` (`revisor_fiscal`, `accountant`).
- `apps/api/src/tenant/rls.ts` e `apps/api/src/tenant/tenant-rls.test.ts`: isolamento de tenant em geral. `audit_log`: T-1, T-2, isolamento e checkpoints em `apps/api/src/modules/compliance/audit-log-db.test.ts`; precisam de `TEST_DATABASE_URL`. Em CI (`CI=1` ou `REQUIRE_DB=1`) o arquivo lança erro ao carregar sem ela (`audit-log-db.test.ts:32-33`); localmente os testes são pulados (`describe.skipIf`, `:198`). Nenhum teste de outra tabela de compliance.
- `apps/api/src/app.ts`: sem rota `/v1/compliance*` nem `/v1/audit*`. `apps/api/src/app.ts:60` tem `/health`.
- `apps/api/src/health.ts:1-9`: resposta `{status, service, version}`, sem dado de tenant.
- `audit_log` implementado: `apps/api/db/migrations/0109_m34_audit_log.sql` (append-only; FORCE RLS em `:71-72`; chave HMAC fora do banco em `:7-9`).
- `docs/product/disclaimers-compliance-m34-ui.md`: borrador R34 (documento, não código).
- Fixture: nenhuma.

Estado de evidência: `dominio` (M34-1 em main).

## 10. Testes

Os testes abaixo são a especificação de aceite. T-1 e T-2 existem (M34-1); T-3 a T-9 não.

Estado M34-1 (2026-12-11, revisado após o parecer do QA): T-1 e T-2 implementados em `apps/api/src/modules/compliance/audit-log-db.test.ts`, com a tabela `audit_log` na migração `0109_m34_audit_log` (slot 0109 da fila viva, recorte do #597 sobre a main). Os demais testes (T-3 a T-9) seguem pendentes em M34-2 em diante.

- T-1 (US-5, RN-5): UPDATE e DELETE em `audit_log` negados ao papel de aplicação. Falha se o papel de API puder alterar registro.
- T-2 (RN-5): alterar um registro no meio da cadeia faz a verificação de `prev_hash` falhar. Falha se a cadeia não detectar edição.
- T-3 (US-3, RN-4): quem declarou conflito em uma licitação não recebe pontuação nessa licitação. Falha se o voto ou a nota entrar na matriz.
- T-4 (RN-6, RN-7): purga por retenção com relógio controlado gera `purge.executed` e não apaga registro antes do prazo. Falha se apagar registro com `period_months` nulo, com purga desligada ou antes do período configurado por parecer `[PENDENTE-ASESOR]` (D-2) — nenhum prazo fixo 10/5 em teste (#392).
- T-5 (RN-9, critério 5): export P6 não contém PII fora da finalidade declarada. Falha se o export incluir nome, documento ou contato.
- T-6 (RN-11): UI de M34 não contém "certificado" nem "certificación ISO". Falha se a copy prometer certificação.
- T-7 (RN-2, RN-8): item vence às 00:00 de `America/Bogota`; alerta M6 dispara em 7 dias. Falha se usar UTC para o vencimento.
- T-8 (RN-1, seção 3): residente recebe 403 em todas as rotas de compliance. Falha se residente ler checklist.
- T-9 (seção 5, G-TENANT): consulta cruzada de `coproperty_id` A por tenant B retorna vazio ou 403. Falha se vazar item de outro conjunto.

## 11. Debate e decisões

Debate simulado com a equipe completa. É simulação, não decisão do CEO. Papel sem fonte no módulo: marcado `[INFERÊNCIA]`.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Trilha e programas são GA de governança (catálogo L21, decisão 2026-12-08). Prioriza M34 antes de M36 GA. | Lançar sem trilha íntegra. | D-1, D-2, D-3 com decisão antes de GA. |
| CTO | Hash encadeado em Postgres para E2; WORM é decisão de CTO (mapa §2.12). | Adulteração por quem tem acesso ao banco. | Papel sem UPDATE/DELETE + verificação periódica; WORM decidido antes de M34-7 (D-3). |
| SD | Contexto `compliance` separado; eventos versionados. | Acoplamento com `governance`. | Contrato de `audit.event.appended` versionado (seção 7). |
| SA | Particionamento de `audit_log` por `coproperty_id` e mês; export assíncrono. | Custo de verificação de cadeia. | ADR de particionamento e retenção antes de M34-1 `[INFERÊNCIA]`. |
| DP | Minimizar PII no `audit_log` (`payload_ref`, hash); retenção por categoria. | Retenção excessiva vs. supressão. | RN-5, RN-6 e Q-3 respondidas pelo asesor. |
| CPO | Checklist é ferramenta de trabalho do admin. Copy sem certificação. | Expectativa de certificado. | RN-11 e R34 aprovados. |
| CFO | Controles LEY675-FIN e DIAN-OPS com contador; custo de WORM. | Custo sem receita direta `[INFERÊNCIA]`. | Decisão CFO+CTO antes de M34-7. |
| COO | Dono por item (RN-1); alertas M6 com prazo de 7 dias. | Prazo sem dono. | `owner_role` obrigatório por item. |
| CMO | Não vender "cumplimiento garantizado". | Claim de marketing sem base. | RN-11 e revisão de copy (Q-5). |
| CHRO | Pessoal e SST-REF sem dado de pessoa além de `actor_id`; cadastro é M52. | Dado de pessoal em log. | M52 dono do cadastro; M34 só referencia. |
| CCO | Conflito de interesse com fornecedor em contratação (M24/M32). | Fornecedor declarado com vínculo oculto. | RN-4 com declaração por evento. |
| CCS | Suporte L0 com acesso a tenant gera registro. | Vazamento por suporte. | G-PLATFORM-ADMIN e registro de RN-6. |
| CSO | Eventos de segurança (M21) entram na trilha; sem SIEM no v1. | Acesso indevido sem detecção. | Eventos de segurança com retenção de D-2; sem copy de SIEM. |
| Legal | Programas, prazos e retenção dependem de revisão. Sem parecer. | Responsabilidade legal. | Q-1, Q-2, Q-5 respondidas; `[PENDENTE-ASESOR]`. |
| Crítico | Gate em progresso, mas nenhum código. Checklist lido como certificado; log sem WORM. | Bloqueia GA de M36, M37 e M35. | C-1 a C-5 tratadas; sem liberação. |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Conteúdo dos programas LEY675-GOV, LEY675-FIN, HABEAS-1581, DIAN-OPS, SST-REF e CONTRATACION (itens e fontes) | modulo-compliance P1 (L19–32); critico L101 | pendente asesor |
| D-2 | Prazos de retenção e base legal por categoria | modulo-compliance L43; critico L79 | `[PENDENTE-ASESOR]`: os valores 10 anos financeiro/governança e 5 anos operativo do produto ficam como proposta referencial, não como prazo em código/tabela; o período final entra por parecer como linha de `retention_policy` (`period_months`), conforme a [política única de retenção](../../seguranca/retencao-politica-unica.md) (#392; resolução provisória anterior superada como número fixo) |
| D-3 | Imutabilidade: hash encadeado em Postgres com papel sem UPDATE/DELETE (E2), ou WORM (E5) | modulo-compliance L59–63 (`WORM`); mapa §2.12 | `aceita` (Carlos, 2026-12-16): GA = cadeia HMAC em Postgres (0109) + checkpoint assinado em WORM externo (destino a definir; ADR-054 hoje `proposed`, sem WORM); WORM do log inteiro fora de escopo. Produção depende do ADR-054 atualizado e aceito pelo Julio |
| D-4 | Contexto `compliance` separado de `governance`; consome eventos pelo bus | modulo-compliance L595 | aceita (rodada CEO M34) |
| D-5 | Bloqueio de pontuação por conflito: hard (não participa) ou soft (abstenção registrada) | modulo-compliance L36–38 | `aceita` (Carlos, 2026-12-16): hard na pontuação, soft na participação (igual a M32 RN-9 e T-3) |
| D-6 | Pacote de país (programas por jurisdição) em vez de programas fixos no código | [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) D-J1 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): programas por jurisdição via pacote de país, não no código: regra multi-país |
| D-7 | Agente `agente-compliance` (proposta): mandato e limites da seção 3 | ADR-019 §2–§4; M52 §4.4 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): agente-compliance só lê e monta checklist; não aprova nada: humano decide |
| D-8 | Limite de export P6 (1 por tenant por hora) | proposta de engenharia (seção 8) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): limite de export P6 de 1 por tenant por hora: proposta com proteção contra vazamento |
| D-9 | Certificação ISO e selos de conformidade fora do sistema; checklist nunca vira certificado (RN-11). | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): certificação ISO e selos ficam fora do sistema: fora de escopo |
| D-10 | SIEM enterprise e APM comercial fora do sistema. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): SIEM e APM comercial ficam fora do sistema: fora de escopo |
| D-11 | Captura de tela e gravação de sessão fora do sistema. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): captura de tela e gravação de sessão ficam fora do sistema: privacidade |

Objeções do Crítico (C-n):
- C-1: checklist lido como certificado. Ação: RN-11, T-6, copy revisada.
- C-2: log alterável sem WORM. Ação: T-1, T-2, D-3.
- C-3: programas LEY675 sem revisão jurídica. Ação: D-1, Q-1, `[PENDENTE-ASESOR]`.
- C-4: retenção definida sem Legal. Ação: D-2, Q-2.
- C-5: M34 é cruzamento de todos os módulos, mas nenhum controle está implementado (mapa §2.12). Ação: M34-1 antes de qualquer checklist.

## 12. Perguntas abertas

| # | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Quais itens de LEY675-GOV, LEY675-FIN e HABEAS-1581 são críticos (exigem evidência e aprovação)? `[PENDENTE-ASESOR]` | asesor legal | antes de M34-3 |
| Q-2 | Qual norma fixa os 10 anos financeiros e governança e os 5 anos operativos? Retenção de dados de consentimento segue o mesmo prazo? `[PENDENTE-ASESOR]` | asesor legal | antes de M34-1 |
| Q-3 | Qual base legal e finalidade para guardar `actor_id` e IP no `audit_log`? Qual prazo para `consent_record`? `[PENDENTE-ASESOR]` | asesor legal | antes de M34-5 |
| Q-4 | WORM é exigido para GA ou basta hash encadeado com papel sem escrita (D-3)? **Aceita (Carlos, 2026-12-16):** GA = cadeia HMAC em Postgres + checkpoint assinado em WORM externo (destino a definir no ADR-054); WORM do log inteiro fora de escopo. | CTO | antes de M34-7 |
| Q-5 | Qual copy aprovada para checklist "cumplido" sem certificação ISO? `[PENDENTE-ASESOR]` | asesor legal + CPO | antes de GA |
| Q-6 | Conflito bloqueia pontuação (hard) ou só registra abstenção (soft)? **Aceita (Carlos, 2026-12-16):** hard na pontuação, soft na participação (RN-4). | CEO | antes de M34-4 |
| Q-7 | **Resolvida (2026-12-16):** M53 RN-16 e RN-17 citam `M34 RN-5` por ID; G-TENANT `cumplido` na plataforma (critico L21), por tabela via T-n; G-LEGAL-ASM segue `abierto` (§2). | engenharia (M53) e operação | — |

## 12.1 Registro de decisões pendentes (passo 1, GES-179)

Levantamento feito contra `origin/main` (ff72feced). Cada decisão tem o arquivo:linha de origem e o destino. Nada aqui muda estado; o estado segue `bloqueado` até as decisões de destino `asesor` e `Carlos` fecharem.

| Decisão | Tipo | Destino | Evidência (arquivo:linha) | Estado no repo |
| --- | --- | --- | --- | --- |
| D-1 / Q-1 (programas e itens críticos) | jurídica | asesor legal | docs/specs/modulos/M34-compliance.md:235, :258, :108 (RN-3) | aberta |
| D-2 / Q-2 (prazos e base legal de retenção) | jurídica | asesor legal | M34-compliance.md:236, :259, :112 (RN-7) | aberta; valores 10/5 anos são referência |
| Q-3 (base legal de `actor_id`, IP e `consent_record`) | jurídica | asesor legal | M34-compliance.md:260 | aberta |
| Q-5 e RN-11 (copy de "cumplido" sem certificação) | jurídica + CPO | asesor legal + CPO | M34-compliance.md:116, :262 | aberta |
| D-3 / Q-4 (hash encadeado vs WORM para GA) | técnica | Carlos (decisão CTO) | M34-compliance.md:237, :261; mapa §2.12 | resolvida (Carlos, 2026-12-16); destino WORM e ADR-054 a atualizar e aceitar |
| D-5 / Q-6 (conflito hard ou soft) | produto | Carlos (decisão CEO) | M34-compliance.md:239, :263; RN-4 linha 109 | resolvida (Carlos, 2026-12-16) |
| D-9, D-10, D-11 | produto | Carlos | M34-compliance.md:243-245 dizem `aceita`; §14 dizia `pendente CEO` | resolvida: §14 corrigida para `aceita` |
| Q-7 (refs de M53 e status de G-TENANT, G-LEGAL-ASM) | documentação | Carlos (com M53) | M34-compliance.md:264; critico L21 (G-TENANT), L25 (G-LEGAL-ASM) (spec :57-58) | resolvida (Carlos, 2026-12-16); G-LEGAL-ASM segue `abierto` |
| Estado da spec | documentação | Carlos | M34-compliance.md:3 (`dominio`) vs :14 (`bloqueado`); docs/modulos/README.md (linha M34: `defasada (diz spec-only)`) | resolvida na spec (§9, §10 e linha 13 em `dominio`) |
| RN-5 (append-only) | segurança | Segurança (fechado) | apps/api/db/migrations/0109_m34_audit_log.sql:10-15, :73; audit-log-db.test.ts (T-1, T-2) | implementado em main |
| RN-9 (sem PII no `audit_log`, só `payload_ref` e hash) | segurança | Segurança | 0109_m34_audit_log.sql:35, :46-47 | constraint presente; export sem PII (T-5) ainda não verificado |

## 13. Riscos e dependências

1. Checklist lido como certificado (C-1). Mitigação: RN-11, T-6.
2. Log alterável sem prova de integridade (C-2). Mitigação: T-1, T-2, D-3.
3. Programas LEY675 sem revisão jurídica (C-3). Mitigação: D-1 e Q-1 antes de M34-3.
4. Dependências de M22, M32, M33, M10 e M37; M34 é pré-requisito de M36-6 e de M37-7.
5. Cadeia de gates: G-COMPLIANCE-AUDIT, G-DPA-BIO, G-PLATFORM-ADMIN, G-TENANT e G-AGENT-OPS abertos ou em progresso.

## 14. Fora de escopo

- Parecer jurídico, certificação ISO ou selo de conformidade (D-9; dono CEO + Legal; `aceita`).
- WORM do log inteiro como requisito de GA (D-3; `aceita`). Checkpoint WORM externo é obrigatório; destino a definir no ADR-054 (M34-7).
- SIEM enterprise e APM comercial (D-10; dono CSO + CTO; `aceita`).
- Captura de tela ou gravação de sessão (D-11; dono CSO + DP; `aceita`).
- Programas de outros países (D-6; dono CEO; `aceita`; pacote futuro, ADR própria).

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M34-1 | E0/E2 | `audit_log` append-only com `prev_hash`, papel sem UPDATE/DELETE, T-1 e T-2 | G-COMPLIANCE-AUDIT; G-TENANT; D-3 |
| M34-2 | E2 | Contexto `compliance` e contrato de eventos (seção 7) | M34-1 |
| M34-3 | E5 ext. | Programas, itens, estados, alertas M6 (RN-1, RN-2, RN-8) | G-COMPLIANCE-AUDIT; G-LEGAL-ASM; D-1 |
| M34-4 | E4 ext. | Declaração de conflito e bloqueio de pontuação (RN-4, T-3) | M32 (D-5 aceita) |
| M34-5 | E5 ext. | HABEAS-1581: ROPA, consentimentos, derechos, retenção (P5) | G-DPA-BIO; D-2; Q-3 |
| M34-6 | E5 ext. | Export P6 (RN-10, T-5) | M34-1; M37-7 |
| M34-7 | E5 | Prova de restauração de backup + checkpoint WORM externo (destino a definir) | D-3 e Q-4 aceitas; ADR-054 a atualizar com destino WORM e aceitar (Julio) |
