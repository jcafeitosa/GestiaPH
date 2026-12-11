# M5 PQRS: especificação técnica

Status de evidência: `parcial`. Listagem e radicação persistidas em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `pqrs` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Status de preparação: `bloqueado` (gates G-LEGAL-PQRS e G-IA; G-TENANT está `cumplido`). Decisões CEO aplicadas: D-1, D-2, D-3, D-4, D-6, D-10, D-12, D-14. Provisórias, confirmar com asesor: D-5, D-13 e a parte jurídica de D-14. O bloqueio restante é de gate (GA), não de decisão de produto.

Fonte de produto: [matriz PQRS](../../product/matriz-pqrs-tipos-plazos.md) (`status: draft_pending_counsel`), [enrutamiento M5/M11/M21/M25/M33](../../product/submodulo-enrutamiento-novedades-m5-m21-m11.md) (`status: accepted`), [catálogo de módulos](../../programa/catalogo-modulos.md) (linha M5, `:31` e `:37`).

## 1. Escopo

Entra (escopo completo):
- Radicar PQRS (petición, queja, reclamo, sugerencia, denuncia, acceso/portería, cartera/pago, asamblea/acta, datos personales) com `type_code` e `subject`.
- Listar PQRS da copropiedad ativa, com visibilidade por dono para residente e copropietario; admin PH vê todas (D-4).
- Rotear cada caso para o módulo de destino a partir de `type_code` e do assunto (M5, M11, M25; M21 e M33 recebem por evento, sem produtor no código atual).
- Registrar estado (`open`, `in_progress`, `closed`) e histórico append-only de mudanças (M5-3).
- Calcular o vencimento a partir de `pqrs_type_rules` do tenant, com snapshot na criação (D-5, provisória: matriz parametrizável, sem prazos fixados até o asesor; confirmar com asesor).
- Notificação ao consejo quando o tipo exige (`requires_board_notification`, falso por padrão, habilitado só por tipo configurado; D-13, provisória, confirmar com asesor).
- Anexos, exportação e portabilidade, incluindo export self-service no encerramento do contrato, em JSON e CSV (D-14; pré-condição de GA; prazo de resposta ao titular conforme o jurídico, provisório, confirmar com asesor).
- Emitir `pqrs.case.created.v1` e `pqrs.case.status_changed.v1` (planejado, ver seção 7).

Não entra (módulo dono ou decisão registrada):
- Resposta de fundo por IA sem aprovação humana registrada (D-12; G-IA, ADR-019): ver seção 14.
- Cobrança (M8), convivência formal (M25) e SAC da plataforma (M33).
- Notificações por WhatsApp (M6; ADR-010, G-LEGAL-WHATSAPP).

Público: residente e copropietário (criar; listar, conforme D-4), administrador PH e staff (listar, tratar), consejo (listar).

Épica: E1 no catálogo (`catalogo-modulos.md:99`). GA de PQRS depende de G-LEGAL-PQRS, que o catálogo e o crítico situam em E1 e em E2 (ver Bloqueios e D-6).

## 2. Bloqueios

| Gate | Estado | Efeito em M5 | Evidência |
| --- | --- | --- | --- |
| G-LEGAL-PQRS | `abierto` (D-6) | Matriz de tipos e plazos sem dictamen do asesor; bloqueia GA E2 | `docs/programa/gates/decisoes-autonomas.md:43`; `matriz-pqrs-tipos-plazos.md` (checklist L2 `⬜ Humano`) |
| G-TENANT | `cumplido` (2026-12-11, ADR-036) | RLS ativo; `pqrs` tem RLS com prova de isolamento. Não bloqueia M5; as tabelas planejadas desta spec precisam de RLS e de teste cross-tenant próprio (T-15) | `docs/programa/gates/decisoes-autonomas.md:19`; [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-OPS | `en progreso` | Runbook P1 e SLA de atendimento; OPS-02 (export/offboarding de PQRS) é a fonte da pré-condição de export para GA, não a TSV de D-14 | `docs/programa/gates/cluster-operacao-soporte.md:283` |
| G-IA | `abierto` | Human-in-the-loop obrigatório para qualquer resposta assistida | `decisoes-autonomas.md:37`; `docs/programa/debates/debate-critic.md:230` |
| G-AGENT-OPS | `abierto` | Mandato por agente, `ApprovalRequest`, kill switch antes de GA de PQRS | `decisoes-autonomas.md:39`; [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) |
| G-COMMS-RETENCION | `abierto` | `max_age` do stream `PQRS` depende deste gate | `docs/programa/gates/cluster-juridico-privacidade.md:31`; `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md:58` |

Conflito de gate: E1 aparece como `GO condicionado` com G-LEGAL-PQRS (`critico-consolidado.md:149`) e sem G-LEGAL-PQRS (`:305`). E2 é `NO-GO` GA por G-LEGAL-PQRS (`:306`). D-6 decidida: G-LEGAL-PQRS = `abierto` (registro canônico); a implementação de M5 fica na épica E1 (o catálogo é a fonte) e a GA fica condicionada ao gate.

Liberação: nenhuma linha de PQRS de produção antes de G-LEGAL-PQRS (E2); G-TENANT já está `cumplido`. Desenvolvimento com dados sintéticos e fixtures segue liberado: D-1 a D-4 estão decididas.

## 3. Atores e permissões

Matriz planejada. A coluna "Código hoje" indica o que já existe em `apps/api/src/modules/operations/handlers.ts`.

| Ação | Residente / Copropietário | Admin PH | Staff | Consejo (presidente / consejero) | Portería | Contador / Tesorero / Secretario | Administradora (Director) | Legal tenant (planejado) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Radicar PQRS | ✔ própria (D-4) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Listar PQRS da copropiedad | ✔ própria (D-4) | ✔ | ✔ | ✔ (leitura) | ✖ | ✖ | ✖ (consolidado, M14) | ✔ |
| Ver detalhe e histórico | ✔ própria | ✔ | ✔ | ✔ (leitura) | ✖ | ✖ | ✖ | ✔ |
| Mudar estado / asignar | ✖ | ✔ | ✔ (planejado) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Editar matriz de tipos e plazos | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (texto jurídico, somente asesor; papel `legal_tenant` ainda não existe em `roles.ts`, M5-13) |
| Resposta de fundo (aceite humano, D-12) | ✖ | ✔ humano; IA ✖ sem aprovação | ✖ (redige `draft`; não aceita) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar PQRS próprias (direito do titular, RN-12) | ✔ própria | ✔ (todas) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar PQRS do tenant (offboarding, RN-13) | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Código hoje: listar e ler um caso aceitam `ADMIN_PH`, `STAFF`, `PRESIDENTE_CONSEJO`, `CONSEJERO` (`PQRS_READ_ROLES` em `handlers.ts`); criar aceita `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`. Residente e copropietario recebem 403 `forbidden_role` em `GET /v1/pqrs` e `GET /v1/pqrs/:id` (C-1): a tabela `pqrs` não tem coluna de requerente, então a API não distingue o caso próprio do caso de um vizinho. D-4 decidida: o residente vê só as próprias PQRS e o admin PH vê todas; falta implementar a coluna de requerente e o filtro por dono (M5-8, T-5). O código atual diverge da decisão e deve ser corrigido. Não há RBAC por estado. `legal_tenant` não existe em `apps/api/src/auth/roles.ts:6-21`. Os papéis `tesorero_consejo`, `secretario_consejo`, `accountant`, `porteria`, `director` existem em roles.ts, mas não têm acesso a PQRS no código.

As linhas Export e a restrição de Staff em resposta de fundo são proposta de desenho (não decidida pelo CEO). Fonte da matriz de permissões: [matriz PQRS, seção "Operación por agente"](../../product/matriz-pqrs-tipos-plazos.md) e [ADR-019 `:44`, `:55`](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) (dictamen e texto jurídico somente humano).

## 4. Histórias e regras de negócio

Histórias:
- US-1: como residente, quiero radicar una PQRS con tipo y asunto, para tener un radicado de mi petición.
- US-2: como residente, quiero ver solo mis PQRS, para saber su estado sin ver casos de otros vecinos (D-4).
- US-3: como admin PH, quiero listar y asignar PQRS de la copropiedad, para cumplir el trámite interno.
- US-4: como consejero, quiero ver el listado de PQRS en modo lectura, para supervisar la gestión.
- US-5: como copropietario, quiero que una denuncia de convivencia vaya a su expediente (M25), para que no se mezcle con una queja genérica.
- US-6: como legal tenant, quiero mantener la matriz de tipos y plazos, para que el texto de plazo sea el aprobado (RN-14).
- US-7: como admin PH, quiero asignar una PQRS a un miembro del staff, para repartir el trámite (RN-15).

Regras:
- RN-1: `subject` tiene al menos 3 caracteres tras `trim()`; si no, 400 `invalid_subject` (`handlers.ts:171-179`; teste `p0-p1-routes.test.ts:70` cobre o caminho feliz).
- RN-2: `type_code` é normalizado para maiúsculas; código desconhecido é rejeitado com 400 `invalid_type_code`; `type_code` ausente cai em `PQRS-PET` (`routing.ts:18-22`, `handlers.ts:181-188`; D-10, já implementado).
- RN-3: `PQRS-DEN` roteia para `M25`; demais tipos para `M5` (`routing.ts:24-26`). D-1: `PQRS-DEN` é tratado em M25 e o radicado fica em M5 (`routed_to=M25`; a linha `pqrs` é gravada). D-3: o radicado de `PQRS-ACC` e `PQRS-PAG` fica em M5, com enlace por referência a M3/M4 e M8/M9, sem duplicar o caso; os enlaces secundários não são gravados hoje (planejado, M5-10).
- RN-4: assunto com palavras de manutenção (ascensor, filtración, fuga, agua, aire, mantenimiento, avería, eléctrico, gas, SST) sobrescreve `routed_to` para `M11` (`routing.ts:32`, `handlers.ts:190-193`). D-2 decidida: o radicado continua em M5 e o M11 cria a OT com origem `pqrs` (`source_pqrs_id`). O código já grava a PQRS com `routed_to=M11` (`handlers.ts:190-195`, `store.ts:285`); a criação da OT por evento é planejada (M5-7).
- RN-4b (precedência entre D-1 e D-2, proposta de desenho (não decidida pelo CEO), confirmar com CEO: Q-11): `PQRS-DEN` prevalece, mantém `routed_to=M25` mesmo com palavra de manutenção, e o M11 recebe o evento para criar a OT com `source_pqrs_id` sem tirar o caso de M25 (protege US-5); para os demais tipos, assunto de manutenção grava `routed_to=M11`. Divergência no código hoje: `handlers.ts:191` sobrescreve `routed_to` para M11 sem checar o tipo, então uma `PQRS-DEN` com "agua", "aire" ou "gas" vai a M11 e viola US-5; corrigir em M5-14 (T-3).
- RN-5: a listagem filtra só por `coproperty_id` ativo. D-4 decidida (minimização de dados, Ley 1581 em `debate-legal.md`): residente e copropietario veem só as próprias PQRS (filtro por `requester_membership_id`); `admin_ph` vê todas. Até a coluna de requerente existir, o código mantém 403 `forbidden_role` para residente em GET e isso deve ser corrigido (T-5, M5-8).
- RN-6: o caso guarda o `routed_to` decidido na criação; reroteamento exige histórico de estado (planejado, M5-3).
- RN-7: prazo de resposta: `response_days_business` vem da matriz configurada por tenant, snapshot na criação. D-5 (provisória, confirmar com asesor): a matriz por tipo é parametrizável e o sistema não fixa prazos nem afirma cumprimento legal até a validação do asesor; os valores de referência da matriz de produto (15, 30, 10, 5 e 20 días hábiles) ficam fora do código e do seed. Reabrir quando a matriz jurídica for aprovada.
- RN-8: D-12: o agente recebe, classifica, roteia e redige rascunho; a resposta de fundo só sai com aceite humano (`accepted_by_user_id` not null) enquanto G-AGENT-OPS estiver `abierto`; o acuse de recibo automático é permitido. Texto jurídico segue `[PENDENTE-ASESOR]` (G-IA, ADR-019).
- RN-9: a UI não promete prazo legal. Texto fixo: "GestiaPH registra y traza PQRS. Los plazos de respuesta los define la administración de la copropiedad conforme a la normativa y al reglamento interno." (fonte: matriz, seção "Texto UI fijo"). Uso de "Ley 675" ou "PQRS" sem certificação: [PENDENTE-ASESOR].
- RN-10: radicado `#n` é único por copropiedad e não é reutilizado após fechamento.
- RN-11 (D-13, provisória, confirmar com asesor): `requires_board_notification` e `public_transparency_m32` são `false` por padrão em `pqrs_type_rules`; a notificação ao consejo só ocorre para o tipo em que o tenant a habilitou; nada é publicado em transparência (M32) até validação jurídica.
- RN-12 (D-14; escopo do direito do titular): a exportação self-service de PQRS sai em JSON e CSV; o prazo de resposta a direitos do titular (Ley 1581) segue o jurídico, provisório: consulta 10 días hábiles e reclamo 15 ([resolução](../../programa/resolucoes-juridicas-retencao-2026-12-10.md#m5-d-14-prazo-de-resposta-ao-titular-e-exportação)); confirmar com asesor. Decisão revogável. "Sem PII de terceiros" (definição, proposta de desenho (não decidida pelo CEO)): o export lista só casos com `requester_membership_id` igual ao do solicitante, com colunas `radicado_number`, `type_code`, `subject`, `status`, `created_at`, `closed_at`, `due_date` e o texto das respostas `substantive` enviadas a ele; nunca `pqrs_event.note`, rascunhos, `accepted_by_user_id`, `requester_membership_id` de outros nem casos de outra copropiedad. Em CSV, toda célula de texto que comece com `=`, `+`, `-` ou `@` recebe o prefixo `'` (CSV injection). O prazo de resposta ao titular (10/15 días hábiles) é parametrizável por tenant e contado pelo pacote do país; o export em si não é obrigação legal (resolução jurídica), é requisito de produto e de OPS-02.
- RN-13 (offboarding, proposta de desenho (não decidida pelo CEO), fonte OPS-02 e `debate-ccs.md:105`): no encerramento do contrato o admin PH exporta todas as PQRS do tenant em JSON e CSV, com o mesmo tratamento de CSV injection, em até 30 dias após a saída; é fluxo separado do direito do titular (RN-12), com papel e rota próprios, e inclui `pqrs_event` e respostas, mas nunca outro tenant.
- RN-14 (US-6, D-5, D-13): só o papel `legal_tenant` altera `pqrs_type_rules`; cada alteração cria nova `version` com `approved_by` e `approved_at`; `response_days_business` deve ser inteiro ≥1 (senão 400 `invalid_response_days`); admin PH recebe 403 `forbidden_role`; enquanto não houver regra aprovada para o tipo, o caso é radicado sem `due_date` e a UI não mostra prazo (RN-9, C-2).
- RN-15 (US-7, proposta de desenho (não decidida pelo CEO)): `assigned_to_membership_id` (staff do mesmo tenant) é definido por `PATCH /v1/pqrs/:id/assignee` por admin PH; atribuição a membro de outro tenant retorna 404 `membership_not_found`.
- RN-16 (D-12, proposta de desenho (não decidida pelo CEO)): o aceite humano é derivado da sessão autenticada, nunca do corpo: `accepted_by_user_id` = usuário da sessão, com papel admin PH e ator humano (não `agent`); `sent_at` só é gravado depois do aceite; staff e agente podem registrar `draft`, não `substantive`.

## 5. Modelo de dados

Existe uma tabela mínima de PQRS: `pqrs` (`apps/api/src/db/schema.ts:974`, migration `0013_operations_tenant_tables.sql`) com `id` texto gerado por sequence (`pqrs-001`…), `coproperty_id`, `subject`, `type_code`, `routed_to`, `status` e `created_at`, com RLS por `coproperty_id`. As demais tabelas desta seção (eventos, regras de plazo, histórico) são planejadas e não existem.

Tipo atual (evidência, não produto): `PqrsRecord` em `apps/api/src/modules/operations/store.ts:44` com `id`, `copropertyId`, `subject`, `type_code`, `routed_to` (`M5|M11|M21|M25|M33`), `status`, `created_at`.

Tabelas planejadas (proposta de engenharia, D-8). Nomes ainda não existem no repo.

| Tabela | Colunas principais | Tenant | Índice / unicidade |
| --- | --- | --- | --- |
| `pqrs` | `id` uuid; `coproperty_id` uuid not null; `country_code` char(2) not null (ISO 3166-1 alpha-2, define pacote de país; ver [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)); `radicado_number` int not null; `requester_membership_id` uuid not null (PII indireta; base do filtro por dono, D-4); `assigned_to_membership_id` uuid null (RN-15); `linked_module` text null (valores permitidos: `M3`, `M4`, `M8`, `M9`) e `linked_ref` text null (id da linha referenciada), ambos ou nenhum, definidos pelo serviço de M5 na radicação de `PQRS-ACC` (M3/M4) e `PQRS-PAG` (M8/M9), nunca pelo corpo do `POST /v1/pqrs`; a referência deve existir no mesmo `coproperty_id` (validação no serviço, FK composta `(coproperty_id, linked_ref)` quando a tabela de destino existir); fora do tenant, o `POST` retorna 404 `linked_ref_not_found` e não grava (D-3; `linked_*` é proposta de desenho (não decidida pelo CEO)); `type_code` text not null (check contra `pqrs_type_rules`); `subject` text not null, min 3 (PII: sim, texto livre); `routed_to` text not null (`M5`, `M11`, `M21`, `M25`, `M33`); `source_pqrs_id` uuid null (OT/incidente de origem); `status` (`open`, `in_progress`, `closed`); `response_days_business` int not null (snapshot, ≥1, do pacote do país); `due_date` date null (fuso do pacote do país); `created_at`, `closed_at` null; `idempotency_key` text null | `coproperty_id` com RLS (ADR-001) | único `(coproperty_id, radicado_number)`; único `(coproperty_id, idempotency_key)` quando não nulo; índice `(coproperty_id, status, due_date)` |
| `pqrs_type_rules` (planejado, M5-2) | `coproperty_id`, `country_code`, `type_code` (PQRS-PET … PQRS-DAT), `response_days_business` int ≥1, `requires_board_notification` bool not null default false (D-13), `public_transparency_m32` bool not null default false (D-13), `legal_basis_hint` text (editável só por legal tenant), `response_days_business` sem valor default de sistema (D-5), `version`, `approved_by`, `approved_at` | `coproperty_id` | único `(coproperty_id, country_code, type_code, version)` |
| `pqrs_event` (planejado, M5-3) | `id`, `coproperty_id`, `country_code`, `pqrs_id`, `from_status`, `to_status`, `actor_user_id`, `note` text (PII: sim), `created_at`; append-only | `coproperty_id` | índice `(pqrs_id, created_at)`; sem UPDATE/DELETE por grant |
| `pqrs_response` (planejado, M5-6; proposta de desenho (não decidida pelo CEO)) | `id`, `coproperty_id`, `country_code`, `pqrs_id`, `kind` (`ack_auto`, `draft`, `substantive`), `body` text (PII: sim), `drafted_by` (`agent` ou `user`), `accepted_by_user_id` uuid null (derivado da sessão, RN-16; obrigatório quando `kind=substantive`), `idempotency_key` text not null, `created_at`, `sent_at` null | `coproperty_id` | check: `substantive` só com `accepted_by_user_id` not null e `sent_at` não anterior ao aceite; índice único `(pqrs_id, idempotency_key)`; índice `(pqrs_id, created_at)` |
| `domain_event` (outbox, ADR-020) | conforme ADR-020; consumido por M11 e comunicações | `coproperty_id` | ver seção 7 |

Campos explicitamente não previstos hoje: `response_days_business`, `legal_basis_hint`, `requires_board_notification` aparecem na matriz de produto, mas não existem em `PqrsRecord` nem em `packages/contracts/src/operations.ts:16-28`.

PII: `subject`, `note` e vínculo ao requerente. Telefone e e-mail não entram na tabela (eventos e payload, seção 7).

Chave de tenant: `coproperty_id` (todas as tabelas acima). A tabela `pqrs` já tem RLS com prova de isolamento (`operations/tenant-isolation.test.ts`); G-TENANT está `cumplido` no registro canônico de gates.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/pqrs` | ver seção 3; residente e copropietario recebem só as próprias (D-4, planejado, M5-8); admin vê todas | — (contexto `coproperty`) | `{ items: PqrsRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts:142`) |
| POST | `/v1/pqrs` | residente, copropietario, admin | `{ subject, type_code? }` | 201 `{ pqrs }` | 400 `invalid_payload`; 400 `invalid_subject`; 400 `invalid_type_code` (D-10); 403 `forbidden_role` | existe (`app.ts:143`, `handlers.ts:65-108`) |
| GET | `/v1/pqrs/:id` | admin, staff, consejo; residente e copropietario só o caso próprio, 404 `pqrs_not_found` para o de terceiros (D-4; hoje 403 até M5-8) | — | 200 `{ pqrs }` | 403 `forbidden_role`; 404 `pqrs_not_found` (inclui caso de outra copropiedad) | existe (sem `events[]`: `pqrs_event` segue planejado) |
| PATCH | `/v1/pqrs/:id/status` | admin, staff | `{ to_status }` | 200 `{ pqrs }` | 400 `invalid_status`; 404 `pqrs_not_found`; 409 `invalid_transition`; 403 `forbidden_role` | existe; transições `open→in_progress`, `open→closed`, `in_progress→closed` (`operations/pqrs-status.ts`); `closed` é terminal |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/pqrs/types` | todos os autenticados da copropiedad | — | lista de `pqrs_type_rules` vigentes | 403 | não |
| PUT | `/v1/pqrs/types/:code` | legal tenant | `{ response_days_business, legal_basis_hint, requires_board_notification?, public_transparency_m32?, … }` (D-5, D-13: provisórios, confirmar com asesor) | 200 | 403 `forbidden_role`; 400 `invalid_response_days` | não |
| GET | `/v1/pqrs/export` (proposta de desenho (não decidida pelo CEO)) | residente, copropietario, admin PH (RN-12) | `?format=json\|csv` | 200 arquivo com só os casos do solicitante, colunas da RN-12 e proteção contra CSV injection | 400 `invalid_format`; 403 `forbidden_role` | não |
| GET | `/v1/pqrs/export/tenant` (proposta de desenho (não decidida pelo CEO)) | admin PH (RN-13) | `?format=json\|csv` | 200 arquivo com todos os casos, eventos e respostas do tenant | 400 `invalid_format`; 403 `forbidden_role` | não |
| PATCH | `/v1/pqrs/:id/assignee` (proposta de desenho (não decidida pelo CEO)) | admin PH | `{ assigned_to_membership_id }` | 200 `{ pqrs }` | 404 `membership_not_found`; 403 `forbidden_role` | não |
| POST | `/v1/pqrs/:id/responses` (proposta de desenho (não decidida pelo CEO)) | `draft` e `ack_auto`: admin PH, staff, agente; `substantive`: só admin PH humano (RN-16) | `{ kind, body }`; `accepted_by_user_id` NÃO é aceito no corpo e vem da sessão | 201 `{ response }`; `substantive` grava aceite e `sent_at` | 400 `invalid_kind`; 403 `forbidden_role`; 409 `human_acceptance_required` | obrigatória (envio ao residente; evita duplo envio) |

Regras de API:
- A rota literal `/v1/pqrs/export` é registrada antes de `/v1/pqrs/:id` (senão `export` seria lido como id).
- Os códigos `invalid_format`, `human_acceptance_required`, `invalid_kind`, `linked_ref_not_found`, `membership_not_found` e `invalid_response_days` são proposta de desenho (não decidida pelo CEO).
- `POST /v1/pqrs` recomendado com `Idempotency-Key` (D-9): evita dois radicados por duplo envio. Não é obrigatório pelo README (escrita financeira ou de pagamento), mas é recomendação de engenharia.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_subject` retorna mensagem fixa "El asunto debe tener al menos 3 caracteres." (`handlers.ts`), conforme código atual. Texto oficial ainda precisa de revisão do CPO.
- Contrato atual (`packages/contracts/src/operations.ts:16-28`) usa `copropertyId` em camelCase e `type_code` em snake_case. Padronização para snake_case: D-11 (engenharia, aceita quando o contrato for migrado).

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:49` stream `PQRS`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `pqrs.case.created.v1` | M5 | M11 (roteamento), comunicações (confirmação ao residente) | `pqrs_id`, `coproperty_id`, `radicado_number`, `type_code`, `routed_to`, `requester_membership_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `pqrs.case.status_changed.v1` | M5 | comunicações, consejo (só se `requires_board_notification` do tipo, D-13) | `pqrs_id`, `coproperty_id`, `radicado_number`, `from_status`, `to_status`, `actor`, `occurred_at` | outbox |

| `pqrs.response.sent.v1` (proposta de desenho (não decidida pelo CEO)) | M5 | comunicações | `pqrs_id`, `coproperty_id`, `radicado_number`, `kind`, `occurred_at` (sem `body`) | outbox |

Regras:
- O outbox é gravado na mesma transação do `INSERT`/`UPDATE`: rollback da escrita não emite evento (T-16).
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M5-3, M5-4). Não há evidência de outbox para PQRS em `apps/api/src`.
- Consumo por M11: cria a OT com origem `pqrs` e `source_pqrs_id` (D-2). Consumo por M25: `PQRS-DEN` com o radicado mantido em M5 (D-1). Enlaces M3/M4 e M8/M9 por referência (D-3).
- Resposta de fundo: nenhum envio ao residente sem `accepted_by_user_id` (D-12).

## 8. Requisitos não funcionais

- Retenção (D-14: prazo conforme o jurídico, provisório): registros de PQRS, histórico e exportações conforme política `[PENDENTE-ASESOR]` (Q-3). Retenção do stream `PQRS` depende de G-COMMS-RETENCION.
- Auditoria: toda criação e mudança de estado com usuário, timestamp e, na mudança de estado, nota. `pqrs_event` é append-only.
- Portabilidade: exportação de PQRS no encerramento do contrato, em JSON e CSV (D-14), é pré-condição de GA por OPS-02 (G-OPS), não por D-14.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, plazos, base legal, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): plazos e base legal por tipo (`[PENDENTE-ASESOR]`, marco citado em `debate-legal.md`), feriados, fuso `America/Bogota`, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, radicado por copropiedad, roteamento por `type_code`, histórico append-only, eventos, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M5. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de portería e PQRS (`debate-cto.md:206`).
- Acessibilidade: fluxos de radicar e listar em AA (`debate-cpo.md:299`, `:306`); tabelas em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); PQRS de titular de dados (PQRS-DAT) usa fluxo M34 e canal dedicado.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts:246` (catálogo), `:418-421`.
- Handlers: `apps/api/src/modules/operations/handlers.ts:76` (listar), `:87` (detalhe), `:100` (status), `:147` (criar; assunto `:171-179`, tipo `:181-188`, sobrescrita para M11 `:190-193`, 201 `:195-196`).
- Roteamento: `apps/api/src/modules/operations/routing.ts` (tipos), `:18-22` (normalizar), `:24-26` (rotear), `:32` (palavras de manutenção).
- Persistência: tipo `store.ts:27`; `listPqrs` `:263`; `createPqrs` `:269`; semente de desenvolvimento `pqrs-001` "Ruido en zona común", `PQRS-QUE`, `M5`, `open` em `seedOperationsFixtures` (`:705`); tabela `schema.ts:974`.
- Contrato: `packages/contracts/src/operations.ts:16-28` (`pqrsSchema`, `pqrsListSchema`).
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx:17-35` (listar e criar), `:61-63` (renderização); `apps/web/src/api/operations.ts:16-21`.
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts:70` (residente cria PQRS); `apps/api/src/modules/e2-operations-slice.test.ts:31-48` (assunto de manutenção roteia a M11).
- `radicado_number` por copropiedad (migration `0018_pqrs_radicado_status.sql`, único `(coproperty_id, radicado_number)`, atribuído sob advisory lock), `GET /v1/pqrs/:id` e `PATCH /v1/pqrs/:id/status` com regra de transição. Testes: `apps/api/src/modules/operations/pqrs.test.ts` (T-1, T-2, T-4, T-6 sem histórico, T-10) e `pqrs-status.test.ts`.
- Código desconhecido já retorna 400 `invalid_type_code` (`routing.ts:18-22`, `handlers.ts:181-188`; D-10). `PQRS-DEN` grava a linha `pqrs` com `routed_to=M25` e assunto de manutenção grava `routed_to=M11` (`handlers.ts:190-195`; D-1, D-2).
- Sem eventos de PQRS (produtor ausente), sem histórico, sem plazo calculado, sem `pqrs_event` nem `pqrs_type_rules`.
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código roteia `PQRS-ACC` e `PQRS-PAG` para M5 (`routing.ts:24-26`), alinhado a D-3; falta gravar o enlace por referência a M3/M4 e M8/M9 (M5-10).
- Código sobrescreve `routed_to` por assunto de manutenção mas mantém o radicado (`handlers.ts:190-195`), alinhado a D-2; falta a OT em M11 com `source_pqrs_id` (M5-7).
- Código do residente em `GET /v1/pqrs` retorna 403 (`PQRS_READ_ROLES`, `handlers.ts:44-49`) e a tabela `pqrs` não tem coluna de requerente; diverge de D-4 e deve ser corrigido (T-5, M5-8). A TSV de D-4 cita `dev-fixtures.ts:366`, arquivo que não existe nesta branch.
- Enum de `routed_to` inclui M21 e M33, sem produtor no código.
- Catálogo: a linha de M5 está em `catalogo-modulos.md:24` com "Web + App Residente nativa"; a outra superfície citada antes ("Web + PWA Residente") não foi localizada nesta branch. Ver Q-7.

## 10. Testes

Mapeamento a RN/US. Cada teste deve falhar com um defeito plausível de consumidor.

- T-1 (RN-1, US-1): `POST /v1/pqrs` com `subject` de 2 caracteres retorna 400 `invalid_subject` e não cria linha. Coberto em `pqrs.test.ts:86`.
- T-2 (RN-2, RN-3, D-1, D-10): `type_code` `PQRS-DEN` roteia a `M25` e grava radicado em M5; `PQRS-PET` roteia a `M5`; código desconhecido retorna 400 `invalid_type_code` e não cria linha; `type_code` ausente vira `PQRS-PET`.
- T-3 (RN-4, RN-4b, D-1, D-2, US-5): `PQRS-DEN` com assunto "ruido de aire acondicionado" mantém `routed_to=M25` (falha hoje: o código manda a M11); `PQRS-QUE` com "ascensor" grava `routed_to=M11` com `radicado_number` em M5; nos dois casos o evento `pqrs.case.created.v1` permite a M11 criar a OT com `source_pqrs_id` e nenhuma segunda linha `pqrs` é criada.
- T-4 (isolamento de `pqrs`, G-TENANT cumplido): residente da copropiedad A não lista nem lê PQRS da copropiedad B (`GET /v1/pqrs` e `GET /v1/pqrs/:id`); consulta direta ao banco com contexto B não retorna linhas de A.
- T-5 (RN-5, D-4): residente X não lista nem lê PQRS de residente Y na mesma copropiedad (GET lista e GET :id; o de terceiros retorna 404), e `admin_ph` vê as duas. Falha hoje (código diverge) e deve passar após M5-8.
- T-6 (RN-6): mudança de estado gera linha em `pqrs_event` e evento `pqrs.case.status_changed.v1`; transição inválida retorna 409 e não grava evento: `closed` é terminal, então `closed` → `open` e `closed` → `in_progress` retornam 409 `invalid_transition` (`pqrs-status.ts`); não há reabertura.
- T-7 (RN-7, D-5): `response_days_business` vem de `pqrs_type_rules` do tenant; alterar a regra não altera casos já radicados (snapshot).
- T-8 (RN-8, RN-16, D-12): `POST /v1/pqrs/:id/responses` com `kind=substantive` por ator `agent`, por staff ou por usuário de outra copropiedad retorna 403 e não grava `sent_at`; `kind=ack_auto` por agente é aceito; `accepted_by_user_id` enviado no corpo é ignorado (grava o da sessão), de modo que um aceite forjado não passa.
- T-9 (D-9): `POST` repetido com mesma `Idempotency-Key` não cria segundo radicado; corpo diferente retorna 409.
- T-11 (RN-11, D-13): `pqrs_type_rules` criado sem flags tem `requires_board_notification=false` e `public_transparency_m32=false`; sem habilitar o tipo, mudança de estado não notifica o consejo nem publica em M32.
- T-12 (RN-16, D-12): `substantive` por admin PH humano grava `accepted_by_user_id` igual ao usuário da sessão e só então `sent_at`; a linha nunca fica com `sent_at` e sem aceite (check no banco, teste por `INSERT` direto); `ack_auto` e `draft` não exigem aceite; resposta repetida com a mesma `Idempotency-Key` não duplica o envio nem o evento `pqrs.response.sent.v1`; sem `Idempotency-Key` retorna 400 `idempotency_key_required`.
- T-13 (RN-12, RN-13, D-14): export do titular em JSON e CSV devolve só os casos do solicitante e só as colunas da RN-12; um caso com `pqrs_event.note`, rascunho e `requester_membership_id` de outro não aparece em nenhum campo; `subject` iniciado por `=`, `+`, `-` ou `@` sai com prefixo `'` no CSV; `format=xml` retorna 400 `invalid_format`; `GET /v1/pqrs/export` não é capturado por `/:id`; copropiedad B não vaza no export de A; `GET /v1/pqrs/export/tenant` retorna 403 para residente.
- T-14 (D-3, RN-3): `PQRS-ACC` e `PQRS-PAG` gravam radicado em M5 com `linked_module` em {`M3`,`M4`,`M8`,`M9`} e `linked_ref` existente no mesmo tenant, sem criar caso duplicado no destino; `linked_ref` de outra copropiedad retorna 404 `linked_ref_not_found` e não grava; `linked_ref` enviado no corpo do `POST /v1/pqrs` é ignorado.
- T-15 (RN-9): as telas de radicar e listar mostram o texto fixo da RN-9 e nenhum número de días de prazo nem a expressão "Ley 675" enquanto não houver regra aprovada; falha se a UI renderizar `response_days_business` de referência.
- T-16 (G-TENANT cumplido, RN-6): com contexto de B, `pqrs_event`, `pqrs_response`, `pqrs_type_rules` e `domain_event` não retornam linhas de A nem aceitam `INSERT` com `coproperty_id` de A; rollback do `INSERT` de `pqrs` não deixa evento no outbox.
- T-17 (RN-14, US-6): `PUT /v1/pqrs/types/:code` por `legal_tenant` cria nova `version` com `approved_by`; por admin PH retorna 403; `response_days_business` 0 ou negativo retorna 400 `invalid_response_days`; tipo sem regra aprovada gera caso sem `due_date`.
- T-18 (RN-12, D-14): o prazo de resposta a direitos do titular lido de `pqrs_type_rules` (10 e 15 días hábiles como valor inicial provisório) muda quando o tenant altera a regra e não está fixo no código.
- T-19 (RN-10): fechar o caso #n e radicar outro não reutiliza `n`.
- T-20 (RN-15, US-7): `PATCH /v1/pqrs/:id/assignee` por admin PH grava a atribuição; por residente retorna 403; com `assigned_to_membership_id` de outro tenant retorna 404 `membership_not_found`.
- T-10 (RN-10): `radicado_number` é único por copropiedad sob concorrência (dois `POST` simultâneos geram números distintos).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../programa/debates/debate-cpo.md), [debate-cto](../../programa/debates/debate-cto.md), [debate-critic](../../programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../programa/debates/debate-cso.md), [debate-cmo](../../programa/debates/debate-cmo.md), [debate-ccs](../../programa/debates/debate-ccs.md), [debate-cco](../../programa/debates/debate-cco.md), [debate-coo](../../programa/debates/debate-coo.md), [debate-chro](../../programa/debates/debate-chro.md), [debate-cfo](../../programa/debates/debate-cfo.md), [debate-sd](../../programa/debates/debate-sd.md), [debate-sa](../../programa/debates/debate-sa.md), [debate-dp](../../programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Decisões D-1 a D-14 registradas abaixo (2026-12-10 e 2026-12-11). | Itens provisórios dependem de asesor |
| CTO | Outbox no mesmo banco para `pqrs.case.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | G-TENANT `cumplido`; tabelas novas precisam de RLS (T-16) |
| SD | M5 é o contexto de atendimento ao residente; M11, M21 e M25 são consumidores por evento; M5 não grava nas tabelas deles. | Não duplicar caso entre M5 e M21 sem `linked_id` (enrutamiento, "Anti-patrón") |
| SA | Serviço de PQRS é o único escritor de `pqrs`; enrutamento por evento, não por chamada direta. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M5 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `requester` e de `subject` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + listar + SLA visual (`:337`). Denuncia vai a M25 com copia M5 (`submodulo` `:30`). Painel de admin sem misturar export CFO com ação. | Alinhar D-1, D-2 e D-3 antes de demo com roteamento |
| CFO | Sem impacto direto em tributos. Plazos de PQRS são jurídicos, não de cumprimento tributário (`debate-cfo.md:215`). | Não misturar PQRS-PAG com fatura DIAN; recibo ≠ factura |
| COO | Origem PQRS para OT (`debate-coo.md:96`); tratamento de filtração/ascensor é operação. | D-2: sem radicado M5 perde-se rastreio do residente |
| CMO | Pilar "radicado PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de PQRS (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tareas (M11) recebe origem PQRS, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Denuncia e PQRS não podem ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas PQRS |
| CCS | Primeiro valor do conjunto: PQRS em produção (`debate-ccs.md:103`); exportação de PQRS fechados por 30 dias na saída (`:105`). | Sem export self-service, offboarding bloqueado (Q-6) |
| CSO | PQRS de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em PQRS são PII. | D-4 (visibilidade) e retenção (Q-3) |
| Legal | Sem parecer. Plazos, base legal de tipo, texto de copy e retenção são `[PENDENTE-ASESOR]`. Matriz continua `draft_pending_counsel`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de PQRS sem DPA e sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "15 dias" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | `PQRS-DEN` tratado em M25, com radicado mantido em M5 (`routed_to=M25`). | `routing.ts:24-26`; `handlers.ts:190-195` | `decidida` (CEO, 2026-12-10) |
| D-2 | Radicado mantido em M5 e OT criada em M11 com origem `pqrs`. A spec anterior ("sem radicado") estava desatualizada. | `handlers.ts:190-195`; `store.ts:285` | `decidida` (CEO, 2026-12-10) |
| D-3 | Radicado de `PQRS-ACC` e `PQRS-PAG` fica em M5, com enlace por referência a M3/M4 e M8/M9, sem duplicar o caso. | `routing.ts:24-26`; `handlers.ts:190-195` | `decidida` (CEO, 2026-12-10) |
| D-4 | Residente vê só as próprias PQRS; `admin_ph` vê todas. Código atual diverge (403 em `handlers.ts:44-49`; a citação `dev-fixtures.ts:366` da TSV não existe nesta branch) e deve ser corrigido (T-5). | `decisoes-do-dono-2026-12-09.md:37` | `decidida` (CEO, 2026-12-10) |
| D-5 | Matriz de prazos por tipo parametrizável, sem afirmar cumprimento legal nem fixar prazos até validação do asesor; reabrir quando a matriz jurídica for aprovada. Não resolve matriz de prazos e base legal. | matriz `draft_pending_counsel` | `decidida-provisória`, confirmar com asesor (CEO, 2026-12-11) |
| D-6 | G-LEGAL-PQRS = `abierto` (registro canônico). Épica de implementação de M5 = E1 (catálogo é fonte); GA condicionada ao gate. | `decisoes-autonomas.md:43`; `catalogo-modulos.md:79`, `:99` | `decidida` (CEO, 2026-12-10) |
| D-7 | Eventos por tipo versionado (`pqrs.case.*.v1`), não `domain_event` genérico. | [plataforma de eventos §3.1](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) | `aceita` (engenharia; decisão local desta spec, não consta nas TSV do CEO) |
| D-8 | Tabela `pqrs` e `pqrs_event` com `coproperty_id` e RLS. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | `aceita` (engenharia; decisão local desta spec, não consta nas TSV do CEO) |
| D-9 | `Idempotency-Key` recomendada em `POST /v1/pqrs`. | proposta CTO | `aceita` (engenharia; decisão local desta spec, não consta nas TSV do CEO) |
| D-10 | Código desconhecido rejeitado com 400 `invalid_type_code` (implementado); ausente cai em `PQRS-PET`. | `routing.ts:18-22`; `handlers.ts:181-188` | `decidida` (CEO, 2026-12-10) |
| D-11 | Padronizar contrato em snake_case (`copropertyId` → `coproperty_id`). | `packages/contracts/src/operations.ts:16-28` | `aceita` (engenharia; decisão local desta spec, não consta nas TSV do CEO), na migração do contrato |
| D-12 | Agente recebe, classifica, roteia e redige rascunho; resposta de fundo só com aceite humano (`accepted_by_user_id`) enquanto G-AGENT-OPS estiver `abierto`; acuse de recibo automático permitido. | ADR-008 `:21`; ADR-019 `:51`; `decisoes-autonomas.md:39` | `decidida` (CEO, 2026-12-10) |
| D-13 | `requires_board_notification` e `public_transparency_m32` falsos por padrão; notificação ao consejo só por tipo configurado; sem publicar transparência até validação jurídica. Não resolve a obrigação legal de notificar ou publicar por tipo. | matriz PQRS (`matriz-pqrs-tipos-plazos.md`) | `decidida-provisória`, confirmar com asesor (CEO, 2026-12-11) |
| D-14 | Exportação self-service em JSON e CSV (revogável); prazo de resposta a direitos do titular conforme o jurídico (Ley 1581). Pré-condição de GA. | [cluster-operacao-soporte.md:283](../../programa/gates/cluster-operacao-soporte.md) (OPS-02); [debate-ccs.md:105](../../programa/debates/debate-ccs.md) | `decidida` (CEO, 2026-12-10); prazo jurídico `[RESOLVIDO-PROVISÓRIO]`, confirmar com asesor: consulta 10 dias úteis, reclamo 15 ([resolução](../../programa/resolucoes-juridicas-retencao-2026-12-10.md#m5-d-14-prazo-de-resposta-ao-titular-e-exportação)) |
| D-15 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; registrada como D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`; o número D-15 é local desta spec e não consta nas TSV do CEO) |

Propostas de desenho desta spec (não decididas pelo CEO; precisam de aceite do CEO ou do CPO): `pqrs_response` e `POST /v1/pqrs/:id/responses` (D-12), `GET /v1/pqrs/export` e `/export/tenant` (D-14), `PATCH /v1/pqrs/:id/assignee` (US-7), `linked_module`/`linked_ref` (D-3), os códigos `invalid_format`, `human_acceptance_required`, `linked_ref_not_found`, `membership_not_found`, `invalid_response_days`, o evento `pqrs.response.sent.v1`, a precedência RN-4b entre D-1 e D-2 e as definições de RN-12, RN-13 e RN-16. D-7, D-8, D-9, D-11 e D-15 são decisões de engenharia locais desta spec, ausentes das TSV.

Objeções do Crítico (C-n):
- C-1: publicar lista de PQRS para todo residente expõe conteúdo de terceiros. Tratado por D-4 (filtro por dono); bloqueio de produção até M5-8.
- C-2: plazo por default sem dictamen gera incumprimento induzido. Nenhum plazo visível antes da validação do asesor (D-5, provisória).
- C-3: radicado sem DPA e sem export antes de GA de E2 viola a promessa de portabilidade.
- C-4: IA em PQRS sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿Cuál es el plazo de respuesta en días hábiles para cada tipo PQRS-PET, QUE, REC, SUG, DEN, ACC, PAG, ASM y DAT, y en qué norma se funda? (D-5, provisória) | asesor legal CO |
| Q-11 | ¿Para `PQRS-DEN` con asunto de mantenimiento, prevalece M25 (propuesta RN-4b) o M11? (precedencia entre D-1 y D-2) | CEO + CPO |
| Q-10 | ¿La ley obliga a notificar al consejo o a publicar en transparencia (M32) algún tipo de PQRS? (D-13, provisória; flags en falso por defecto) | asesor legal CO |
| Q-2 | ¿Qué texto de `legal_basis_hint` por tipo puede mostrarse al residente, sin garantía de validez? | asesor legal CO |
| Q-3 | ¿Cuál es el plazo de retención de PQRS, historial y exportaciones? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-4 | Cerrada por D-4: el residente ve solo las propias y admin PH ve todas. Sin pregunta abierta. | CEO |
| Q-5 | ¿Cuál es la lista de feriados y horario hábil para contar días? | asesor legal CO |
| Q-6 | ¿Cuál es el plazo de portabilidad al terminar contrato y el plazo de respuesta a derechos del titular? Formato decidido: JSON y CSV (D-14, provisória) | operación (OPS-02) + asesor |
| Q-7 | ¿La app de residente es nativa o PWA para M5? (catálogo `:24`: "App Residente nativa"; confirmar se há linha PWA) | CPO + CEO |
| Q-8 | Cerrada por D-6: G-LEGAL-PQRS = `abierto`. Sin pregunta abierta. | CEO |
| Q-9 | Cerrada por D-10: código desconocido retorna 400 `invalid_type_code`; ausente cae en `PQRS-PET`. Sin pregunta abierta. | CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-PQRS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `pqrs` guarda só os campos acima; sem plazo, histórico nem eventos. GA depende de G-LEGAL-PQRS (G-TENANT está `cumplido`); D-1 a D-4 estão decididas e falta implementá-las (M5-7, M5-8, M5-10).
3. Roteamento para M25 e M11 (D-1, D-2) depende de G-LEGAL-OPS (M25).
4. Enquanto M5-8 não for entregue, o código diverge de D-4 e há risco de exposição de PII na copropiedad.
5. Dependência de G-AGENT-OPS e G-IA para qualquer automação de resposta.

## 14. Fora de escopo

- Respostas de fundo assistidas por IA sem aprovação humana registrada. Dono: CEO. Estado: `decidida` (D-12).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-15).

## 15. Backlog

- M5-1: tabela `pqrs` com RLS, `radicado_number` e migration. Épica E1. G-TENANT `cumplido`.
- M5-2: `pqrs_type_rules` configurável por tenant, com versão e aprovação. Épica E1. Depende de G-LEGAL-PQRS; D-5 e D-13 provisórias (flags em falso por padrão, sem prazos fixados; confirmar com asesor).
- M5-3: histórico de estado `pqrs_event` (append-only) e transições. Épica E1. Depende de M5-1.
- M5-4: contrato completo em `packages/contracts/src/operations.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-11.
- M5-5: testes de roteamento M5/M11/M25 e fuga cross-tenant (T-2, T-4). Épica E1. G-TENANT `cumplido`; D-1, D-2, D-3 e D-10 decididas.
- M5-6: `pqrs_response` e aceite humano (`accepted_by_user_id`) antes de resposta de fundo; acuse automático permitido (T-12). Épica E1 (D-6; a menção anterior a E6 ext. saiu: a resposta de fundo humana é parte do atendimento de PQRS). Depende de G-IA e G-AGENT-OPS; D-12 decidida.
- M5-7: outbox `pqrs.case.created.v1` e `pqrs.case.status_changed.v1` (ADR-020). Épica E1. Depende de G-COMMS-RETENCION para `max_age`.
- M5-8: visibilidade por dono no `GET /v1/pqrs` (T-5). Épica E1. D-4 decidida; inclui `requester_membership_id` e correção do código (T-5).
- M5-9: `Idempotency-Key` em `POST /v1/pqrs` (T-9). Épica E1. Depende de D-9 (aceita).
- M5-10: gravar enlace por referência (`linked_module`, `linked_ref`) de `PQRS-ACC` e `PQRS-PAG` a M3/M4 e M8/M9 sem duplicar o caso (T-14). Épica E1. D-3 decidida; valores e validação de tenant da seção 5; `linked_*` é proposta de desenho (não decidida pelo CEO).
- M5-11: `GET /v1/pqrs/export` em JSON e CSV (T-13) e prazo de resposta ao titular parametrizável. Épica E1. Depende de G-OPS (OPS-02) e G-LEGAL-PQRS para o prazo; D-14; export do titular (RN-12) e de offboarding (RN-13) em rotas separadas, proposta de desenho (não decidida pelo CEO); prazo jurídico provisório, confirmar com asesor (T-13, T-18).
- M5-12: flags `requires_board_notification` e `public_transparency_m32` em falso por padrão e notificação por tipo configurado (T-11). Épica E1. D-13 provisória, confirmar com asesor.
- M5-13: papel `legal_tenant` em `roles.ts`, `GET /v1/pqrs/types` e `PUT /v1/pqrs/types/:code` (US-6, RN-14, T-17). Épica E1. Depende de G-LEGAL-PQRS e M5-2; D-5 e D-13 provisórias.
- M5-14: corrigir o roteamento para que `PQRS-DEN` não vá a M11 por palavra de manutenção (RN-4b, T-3). Épica E1. Depende da confirmação de Q-11.
- M5-15: atribuição `PATCH /v1/pqrs/:id/assignee` (US-7, RN-15, T-20). Épica E1. proposta de desenho (não decidida pelo CEO).
- M5-16: textos fixos da RN-9 e ausência de prazo na UI (T-15). Épica E1. Depende de G-LEGAL-PQRS.
