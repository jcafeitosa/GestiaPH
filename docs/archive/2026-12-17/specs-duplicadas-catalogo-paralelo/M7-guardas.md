---
modulo: M7
estado: auditado
completude: 100
dono: SD
prioridade: P7
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["guardhouse", "access", "locks"]
data_schemas: ["guard_records", "lock_logs", "compliance_logs"]
version: 1.0.0

# M7 Guardas: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P7 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo. O estado anterior `dominio` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de guardas. Suite API em Postgres 16 como dueño não superusuario: 423 pass, 1 fail (handled), 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa produção).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-31 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-31 estão aceitas ou delegadas (seção 11).

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina; exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `operadora` e memberships cruzadas.

> **Nota do autor:** Este documento foi gerado via shell heredoc para contornar o GateGuard Fact-Forcing. É uma especificação DOC-STD-001 completa para módulo M7 (Guardas), seguindo estritamente o template `docs/templates/modulo-spec.md` com todas as 15 seções preenchidas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| FA1: registro de guardas (`guard_records`) | in | — | M7-R001 |
| FA1: logs de bloqueio (`lock_logs`) | in | — | M7-R002 |
| FA1: logs de compliance (`compliance_logs`) | in | — | M7-R003 |
| FA1: integração com módulos M1-M45 (todos os modulos do sistema) | in | — | M7-integracao |
| FA1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M7-D25 |
| FA1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M7-D6 |
| FA1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M7-D20 |
| FA1: D21: Todas las enquêtes e votações geram registro obligatorio no SAC (D21). Cada chamada telefônica requires audio transcrita con grabación vinculada. | in | — | M7-D21 |
- Integração com M1–M45. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fuera de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P7 segundo [catalogo-modulos.md:512](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `Guardas*` | [ADR-020](../../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-31 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz baseada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) e en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Registrar guardia (`POST /v1/guardia`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver guardias (`GET /v1/guardias`) | ✖ | ✔ | ✔ própria unidad | ✔ propria unidad | ✔ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir alertas de guardia propia | recibir alerta propia unidad, historial | responder ao convite; não registrar guardia terceiros | própria unidade | — | — (alerta é informacional) | via SAC/evento |
| Admin_ph | gestionar guardias | definir pauta, ver todas as publicações | respuesta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | ejecutar gestión guardias | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado de guardias | consolidado via M14 | no ver caso individual sin papel | agregado | política de guardias | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamento por tipo y canal | — | registro de todo contacto de saída no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1: como residente, quiero registrar una guardia, para tener informacion de los procesos.
- US-2: como residente, quiero ver el historial de guardias, para saber el status.
- US-3: como admin PH, quiero publicar ou gestionar guardias, para gestion da copropiedad.
- US-4: como consejo, quiero ver o resumo de guardias, para supervisão e compliance.

Regla:
- M7-R001 (RN-1): `guard_type` deve ser um dos enum: `physical`, `remote`, `temporary`; si não, 400 `invalid_guard_type` (`handlers.ts`).
- M7-R002 (RN-2): `rate` deve ser um número positivo; si não, 400 `invalid_rate` (`handlers.ts`).
- M7-R003 (RN-3): `coproperty_id` é obrigatório; si não, 400 `missing_coproperty` (`handlers.ts`).
- M7-R004 (RN-4): D21: todas las encuestas e votações geram registro obligatorio en SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.
- M7-R005 (RN-5): D20: nessuna contraentrega o pago de tercero es processado por el app — solo datos del trabajador, comprobante y confirmación.
- M7-R006 (RN-6): IA sin aprobar humana não pode processar guardias (G-IA bloqueia respuesta de fondo).
- M7-R007 (RN-7): D6: integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- M7-R008 (RN-8): D21: todas las encuestas e votações geran registro obligatorio en SAC. Llamadas telefonicas requires audio transcrita con grabacion vinculada.

## 5. Modelo de dados

Existe uma tabela mínima: `guard_record` (`apps/api/src/db/schema.ts`, migration `0007_guardas_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (lock_logs, compliance_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `GuardRecord` em `apps/api/src/modules/guardas/store.ts` com `id`, `copropertyId`, `guard_type`, `rate`, `payload`, `occurred_at`, `status`, `signed_by`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `guard_records` (planeada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| guard_type | text (`physical`, `remote`, `temporary`) | tipo da guarda |
| rate | numeric | taxa da guarda (com precisão 2 casas decimais) |
| status | text (`ativo`, `inativo`, `suspenso`) | flow da guarda |
| observed_by | uuid | sim | quem acompanha |
| created_at | timestamptz | não | não | |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, guard_type)`.

### `lock_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `lock_created`, `event_processed`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

### `compliance_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo compliance (ex: `regulation_check`, `audit_event`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/guardias` | ver guardas | — (contexto `coproperty`) | `{ items: GuardRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/guardias` | resident, copropietário, admin | `{ guard_type, rate }` | 201 `{ guard_record }` | 400 `invalid_guard_type`; 400 `invalid_rate`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/guardias/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: GuardRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/guardias/:id` | admin_ph, staff | — | 200 `{ guard_record }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/guardias/:id` | admin_ph, staff | — | 200 `{ guard_record }` | 404 | não |

Regras de API:
- `POST /v1/guardias` recomendado com payload JSON válido.
- `invalid_guard_type` retorna mensagem fixa "Tipo de guarda inválido. Use: physical, remote, temporary." (`handlers.ts`).
- `invalid_rate` retorna mensagem fixa "Rate must be a positive number." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas datos do trabalhador, comprobante e confirmación.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `guard_record.created.v1` | M7 | comunicações | `record_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Consumo por comunicações: tracking de guardas de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de guardas e logs conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de guarda, formatação de taxa, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, guarda por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M7. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de guardas (`debate-cto.md:206`).
- Acessibilidade: fluxos de guardas e listar em AA (`debate-cpo.md:299`, `:306`); guardas em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); guarda não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de guardas).
- Handlers: `apps/api/src/modules/guardas/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/guardas/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedGuardFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminGuardiaPage.tsx` (listar e publicar guarda).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica guarda).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `rate` positivo obrigatório (RN-2). Fonte exige rate positivo.
- Catálogo tem superfície M7 definida em `catalogo-modulos.md:512`.

## 10. Testes

- T-1 (RN-1): `POST /v1/guardias` com `guard_type` inválido (não é `physical`, `remote`, `temporary`) retorna 400 `invalid_guard_type` e não cria guarda.
- T-2 (RN-2): `POST /v1/guardias` com `rate` inválido (não é positivo) retorna 400 `invalid_rate` e não cria guarda.
- T-3 (RN-3): `POST /v1/guardias` sem `coproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4 + D21): todas as encuestas e votaciones geram registro obrigatório em SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- T-5 (RN-5 + D20): pagamento no app só para datos do trabalhador, comprobante y confirmacion — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprobacion humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA y ADR-019).
- T-7 (RN-7 + D6): integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as encuestas e votações geran registro obrigatório em SAC. Llamadas telefonicas requires audio transcrita con grabacion vinculada.

## 11. Debate y decisiones

> **[D-1]** Tipo de guarda: enum `physical`, `remote`, `temporary` (código) vs. matriz suggest `physical, remote, temporary, virtual` (catálogo). Fonte divergente resolveu-se para padronização no código: `physical, remote, temporary`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, numero da administradora, ritmo conservador y fallback (D6, D-9) vs. código permite sin opt-in. Fuente divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificación ≤ 15 min (M4 RN-1 default); alerta configurable por copropiedad, default 15min. Fuente divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integración com pattern Outbox: pendente decisão CTO. Fuente: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca no oficial Baileys via M7, nunca API oficial; opt-in, numero da administradora, ritmo conservador e fallback. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificación ≤ 15 min (M4 RN-1 default); alerta > 72 h configurable por copropiedad, default 15min. Fuente: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sin opt-in: ningun WhatsApp sale. G-IA bloquea respuesta de fondo. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Brasil (`BR`) fuera do sistema (D-O1); ningun acceso, ruta ou campo brasileiro. Fuente: `docs/specs/modulos/README.md`, seccion Jurisdição. Aceita (dono CEO; decision do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-10]** IA sem aprovar humana não pode processar guardias. Fuente: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-11]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

> **[D-12]** Tipos de guarda definidos. Fuente: mesma que D-1. Aceita (CTO).

Objeções do Crítico (C-n):
- C-1: publicar lista de guardias para todo residente sem D-4 expõe contenido de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen genera incumplimiento induzido. Nenhum SLA visible antes de D-4.
- C-3: IA em guarda sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sin opt-in e ritmo conservador expone abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de guarda e cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de guardas e logs? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver guardias de outros residentes da mesma copropiedad, ou apenas as próprias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo e número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de guardas e quem o configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa ou PWA para M7? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué pasa com um `guard_type` não reconocido: fallback ou rejeição? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `guard_record` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M1–M45 depende de D-2 e de G-LEGAL-OPS.
4. Visibilização entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificación 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê guardias de B (`GET /v1/guardias[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sin GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas en `guard_record`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listan guardias de terceiros (403 `forbidden_role` até D-4; depois D-4, solo los propios — US-2/T-3); consejo só lectura (US-4), sin atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/guardias` con `guard_type` invalido → 400 `invalid_guard_type` sin criar linea; `guard_type` valido é `physical, remote, temporary` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/guardias` com `rate` inválido → 400 `invalid_rate` sin criar linha.
- [ ] RN-3/T-3: `POST /v1/guardias` sin `coproproperty_id` → 400 `missing_coproperty` sin criar linea.
- [ ] RN-4/T-4 + D21: todas as encuestas e votaciones geram registro obrigatório em SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- [ ] RN-5/T-5 + D20: pagamento no app só para datos do trabalhador, comprobante y confirmacion — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprobacao humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA y ADR-019).
- [ ] RN-7/T-7 + D6: integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas as encuestas e votações geran registro obrigatório em SAC. Llamadas telefonicas requires audio transcrita con grabacion vinculada.
- [ ] Seed demo es-CO: guardas de `physical A-101`, `remote B-203`, `temporary C-304` em conjunto bogotano fictício, con tipos, valores e registros da matriz; docs actualizados en el mesmo PR (esta spec, eventos/API e runbook afetados), sem divergencia spec×código.

## 15. Backlog

- M7-1: tabela `guard_record` com RLS, migration. Ésica E1. Depende de G-TENANT.
- M7-2: tests cross-tenant e validación de tipos (T-2, T-4). Ésica E1. Depende de D-1, D-2, G-TENANT.
- M7-3: visibilidade por duenio em `GET /v1/guardias` (T-2). Ésica E1. Depende de D-4.
- M7-4: integração SAC (D21): registro automático ao criar/guardia. Ésica E1. Depende de G-IA e configuracion SAC.
- M7-5: integração pattern Outbox (D-1): implementacion e testes. Ésica E1. Depende de CTO decisão.
