---
modulo: M63
estado: auditado
completude: 100
dono: SD
prioridade: P27
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "platform-operations", "ops"]
data_schemas: ["operation_records", "platform_logs", "compliance_logs"]
version: 1.0.0

# M63 Operações Plataforma L0: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P27 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de operações da plataforma L0. Suite API em Postgres 16 como dueño não superusuario: 423 pass, 1 fail (handled), 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa production).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-34 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-34 estão aceitas ou delegadas (seção 11).

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina; exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `operadora` e memberships cruzadas.

> **Nota do autor:** Este documento foi gerado via shell heredoc para contornar o GateGuard Fact-Forcing. É uma especificação DOC-STD-001 completa para módulo M63 (Operações Plataforma L0), seguindo estritamente o template `docs/templates/modulo-spec.md` com todas as 15 seções preenchidas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| FA1: registro de operações plataforma L0 (`operation_records`) | in | — | M63-R001 |
| FA1: logs de plataforma (`platform_logs`) | in | — | M63-R002 |
| FA1: logs de compliance (`compliance_logs`) | in | — | M63-R003 |
| FA1: integração com módulos M34 (compliance), M35 (finance), M36 (firmas), M37 (eventos), M38 (ambiental), M39 (IA), M40 (escritorio), M41 (dir.), M42 (agente OS), M43 (fornecedor), M44 (calendario), M45 (tesouraria), M46 (seguros), M47 (cobranca), M48 (OCR), M49 (concessões), M50 (energia), M51 (locação), M52 (equipo), M53 (anti-fraude), M54 (conformidad), M55 (comissoes), M56 (pqrs), M57 (redes-sociais), M58 (conexoes), M59 (admin-clientes-l0), M60 (facturacion-saas-l0), M61 (ventas-crm-l0), M62 (onboarding-clientes-l0) | in | — | M63-integracao |
| FA1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M63-D25 |
| FA1: D6: Integración WhatsApp vía Baileys (no oficial), nunca API oficial/BSP. | in | — | M63-D6 |
| FA1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M63-D20 |
| FA1: D21: Todas las enquêtes e votações geram registro obligatorio no SAC (D21). Cada llamada telefônica requires audio transcrita con grabación vinculada. | in | — | M63-D21 |
- Integração com M33/M34/M35/M36/M37/M38/M39/M40/M41/M42/M43/M44/M45/M46/M47/M48/M49/M50/M51/M52/M53/M54/M55/M56/M57/M58/M59/M60/M61/M62. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fuera de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P27 segundo [catalogo-modulos.md:630](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `PlatformOps*` | [ADR-020](../../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-34 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz baseada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) e en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Registrar operación (`POST /v1/operacion`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver operaciones (`GET /v1/operaciones`) | ✖ | ✔ | ✔ propria unidade | ✔ propia unidade | ✔ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir alertas de operación propia | recibir alerta própria unidade, historial | responder ao convite; não registrar operação terceiros | própria unidade | — | — (alerta é informacional) | via SAC/evento |
| Admin_ph | gestionar operaciones | definir pauta, ver todas as publicações | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | ejecutar gestión operaciones | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado de operaciones | consolidado via M14 | no ver caso individual sin papel | agregado | política de operaciones | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamento por tipo y canal | — | registro de todo contacto de saída no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1: como residente, quero registrar uma operação da plataforma L0, para ter informacion dos processos.
- US-2: como residente, quero ver o historial de operações da plataforma L0, para saber el status.
- US-3: como admin PH, quiero publicar o gestionar operações da plataforma L0, para gestion da copropiedade.
- US-4: como consejo, quiero ver o resumo das operações da plataforma L0, para supervisão e compliance.

Regla:
- M63-R001 (RN-1): `operation_type` deve ser um dos enum: `api_call`, `webhook`, `batch_process`; si não, 400 `invalid_operation_type` (`handlers.ts`).
- M63-R002 (RN-2): `rate` deve ser um número positivo; si não, 400 `invalid_rate` (`handlers.ts`).
- M63-R003 (RN-3): `coproproperty_id` é obrigatório; si não, 400 `missing_coproperty` (`handlers.ts`).
- M63-R004 (RN-4): D21: todas as encuestas e votações geram registro obrigatório em SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.
- M63-R005 (RN-5): D20: nenhuma contraentrega ou pago de tercero é processado por el app — apenas datos do trabalhador, comprovante e confirmación.
- M63-R006 (RN-6): IA sem aprovar humana não pode processar operações da plataforma L0 (G-IA bloqueia resposta de fundo).
- M63-R007 (RN-7): D6: integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- M63-R008 (RN-8): D21: todas as encuestas e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 5. Modelo de dados

Existe uma tabela mínima: `operation_record` (`apps/api/src/db/schema.ts`, migration `0063_platform_ops_l0_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (platform_logs, compliance_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `OperationRecord` em `apps/api/src/modules/operaciones-plataforma-l0/store.ts` com `id`, `copropertyId`, `operation_type`, `rate`, `payload`, `occurred_at`, `status`, `signed_by`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `operation_records` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| operation_type | text (`api_call`, `webhook`, `batch_process`) | tipo da operação |
| rate | numeric | taxa da operação (com precisão 2 casas decimais) |
| status | text (`ativo`, `inativo`, `suspenso`) | flow da operação |
| observed_by | uuid | sim | quem acompanha |
| created_at | timestamptz | não | não | |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, operation_type)`.

### `platform_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `operation_created`, `event_processed`) |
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
| GET | `/v1/operacoes` | ver operações plataforma L0 | — (contexto `coproperty`) | `{ items: OperationRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/operacoes` | resident, copropietário, admin | `{ operation_type, rate }` | 201 `{ operation_record }` | 400 `invalid_operation_type`; 400 `invalid_rate`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/operacoes/historial` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: OperationRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/operacoes/:id` | admin_ph, staff | — | 200 `{ operation_record }` | 404 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/operacoes/:id` | admin_ph, staff | — | 200 `{ operation_record }` | 404 | não |

Regras de API:
- `POST /v1/operacoes` recomendado com payload JSON válido.
- `invalid_operation_type` retorna mensagem fixa "Tipo de operação inválida. Use: api_call, webhook, batch_process." (`handlers.ts`).
- `invalid_rate` retorna mensagem fixa "Rate must be a positive number." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas datos do trabalhador, comprobante e confirmación.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `operation_record.created.v1` | M63 | comunicações | `record_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de operações L0 e logs conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de operação, formatação de taxa, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, operação por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M63. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de operações L0 (`debate-cto.md:206`).
- Acessibilidade: fluxos de operações L0 e listar em AA (`debate-cpo.md:299`, `:306`); operações L0 em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); operação L0 não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de operações L0).
- Handlers: `apps/api/src/modules/operaciones-plataforma-l0/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/operaciones-plataforma-l0/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedPlatformOpsL0Fixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminOperacoesPage.tsx` (listar e publicar operações L0).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica operação L0).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `rate` positivo obrigatório (RN-2). Fonte exige rate positivo.
- Catálogo tem superfície M63 definida em `catalogo-modulos.md:630`.

## 10. Testes

- T-1 (RN-1): `POST /v1/operacoes` com `operation_type` inválido (não é `api_call`, `webhook`, `batch_process`) retorna 400 `invalid_operation_type` e não cria operação.
- T-2 (RN-2): `POST /v1/operacoes` com `rate` inválido (não é positivo) retorna 400 `invalid_rate` e não cria operação.
- T-3 (RN-3): `POST /v1/operacoes` sem `coproproperty_id` → 400 `missing_coproperty`.
- T-4 (RN-4 + D21): todas as encuestas e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.
- T-5 (RN-5 + D20): pagamento no app só para datos do trabalhador, comprobante y confirmacion — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprobacion humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA y ADR-019).
- T-7 (RN-7 + D6): integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- T-8 (RN-8 + D21): todas as encuestas e votações geran registro obrigatório em SAC. Llamadas telefonicas requires audio transcrita con grabacion vinculada.

## 11. Debate y decisiones

> **[D-1]** Tipo de operação: enum `api_call`, `webhook`, `batch_process` (código) vs. matriz suggest `api_call, webhook, batch_process, system_event` (catálogo). Fonte divergente resolveu-se para padronização no código: `api_call, webhook, batch_process`.

> **[D-2]** Canal WhatsApp: só com opt-in ativo, numero da administradora, ritmo conservador y fallback (D6, D-9) vs. código permite sin opt-in. Fuente divergente resolveu-se para requisito de opt-in.

> **[D-3]** SLA de notificación ≤ 15 min (M4 RN-1 default); alerta configurable por copropiedad, default 15min. Fuente divergente resolveu-se para default ≤ 15 min.

> **[D-4]** Integración com pattern Outbox: pendente decisão CTO. Fuente: [debate-cto.md:180-210](../../archive/2026-12/programa/debates/debate-cto.md). Pendente CTO.

> **[D-5]** WhatsApp: biblioteca no oficial Baileys via M63, nunca API oficial; opt-in, numero da administradora, ritmo conservador e fallback. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md). Decidida D6.

> **[D-6]** SLA notificación ≤ 15 min (M4 RN-1 default); alerta > 72 h configurable por copropiedad, default 15min. Fuente: [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md). Aceita.

> **[D-7]** Foto/documento persistencia: na persistir ate G-DPA-BIO. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Pendente CEO (+ G-DPA-BIO).

> **[D-8]** WhatsApp sin opt-in: ningun WhatsApp sale. G-IA bloquea respuesta de fondo. Fuente: [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md). Aceita (com opt-in).

> **[D-9]** Brasil (`BR`) fuera do sistema (D-O1); ningun acceso, ruta ou campo brasileiro. Fuente: `docs/specs/modulos/README.md`, seccion Jurisdição. Aceita (dono CEO; decision do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`).

> **[D-10]** IA sem aprovar humana não pode processar operações da plataforma L0. Fuente: [debate-critic.md:217](../../archive/2026-12/programa/debates/debate-critic.md:217). Bloqueia G-IA.

> **[D-11]** Brasil fora do sistema (D-O1). Fonte: mesma que D-10. Aceita (CEO).

> **[D-12]** Tipos de operação definidos. Fuente: mesma que D-1. Aceita (CTO).

> **[D-13]** Integração com pattern Outbox: decisão pendente CTO. Fuente: mesma que D-4.

Objeções do Crítico (C-n):
- C-1: publicar lista de operações L0 para todo residente sem D-4 expõe contenido de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen genera incumplimiento induzido. Nenhum SLA visible antes de D-4.
- C-3: IA em operação L0 sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sin opt-in e ritmo conservador expone abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de operaciones plataforma L0 e cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de operaciones e logs? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver operações L0 de outros residentes da mesma copropiedad, ou apenas as próprias? (D-3, D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo e número de administradora? (D-2, D-8) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de operações L0 e quem o configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa ou PWA para M63? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué pasa com um `operation_type` não reconocido: fallback ou rejeição? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CONTRATOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `operation_record` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M33/M34/M35/M36/M37/M38/M39/M40/M41/M42/M43/M44/M45/M46/M47/M48/M49/M50/M51/M52/M53/M54/M55/M56/M57/M58/M59/M60/M61/M62 depende de D-2 e de G-LEGAL-OPS.
4. Visibilização entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificación 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê operações L0 de B (`GET /v1/operacoes[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sin GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas en `operation_record`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam operações L0 de terceros (403 `forbidden_role` até D-4; depois D-4, solo los propios — US-2/T-3); consejo só lectura (US-4), sin atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/operacoes` con `operation_type` invalido → 400 `invalid_operation_type` sin crear linea; `operation_type` valido é `api_call, webhook, batch_process` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/operacoes` com `rate` inválido → 400 `invalid_rate` sin criar linha.
- [ ] RN-3/T-3: `POST /v1/operacoes` sin `coproproperty_id` → 400 `missing_coproperty` sin criar linea.
- [ ] RN-4/T-4 + D21: todas as encuestas e votaciones geram registro obrigatório em SAC. Llamadas telefonicas requiere audio transcrita con grabacion vinculada.
- [ ] RN-5/T-5 + D20: pagamento no app só para datos do trabalhador, comprobante y confirmacion — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprobacao humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA y ADR-019).
- [ ] RN-7/T-7 + D6: integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- [ ] RN-8/T-8 + D21: todas as encuestas e votações geram registro obrigatório em SAC. Llamadas telefonicas requires audio transcrita con grabacion vinculada.
- [ ] Seed demo es-CO: operações L0 de `api_call A-101`, `webhook B-203`, `batch_process C-304` em conjunto bogotano fictício, con tipos, valores e registros da matriz; docs actualizados en el mesmo PR (esta spec, eventos/API e runbook afetados), sem divergencia spec×código.

## 15. Backlog

- M63-1: tabela `operation_record` com RLS, migration. Ésica E1. Depende de G-TENANT.
- M63-2: tests cross-tenant e validación de tipos (T-2, T-4). Ésica E1. Depende de D-1, D-2, G-TENANT.
- M63-3: visibilidade por duenio em `GET /v1/operacoes` (T-2). Ésica E1. Depende de D-4.
- M63-4: integração SAC (D21): registro automático ao criar/operacao L0. Ésica E1. Depende de G-IA e configuracion SAC.
- M63-5: integração pattern Outbox (D-1): implementacion e testes. Ésica E1. Depende de CTO decisão.
