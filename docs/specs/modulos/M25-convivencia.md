---
modulo: M25
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

Status de evidência: `spec-only`. Nenhum código de convivência (manual, expediente, comparendo, sanção, comité) existe em `apps/` ou `packages/` (ver seção 9). O único vínculo real é o roteamento `PQRS-DEN` → `M25`.

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Só roteamento PQRS-DEN→M25 na main; due-process no draft #232. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de preparação: `bloqueado` (G-LEGAL-OPS, G-TENANT e G-LEGAL-PQRS `abierto` por D-O3(2); decisões D-1 a D-14 abertas; ver seção 2).
Jurisdição: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; regras legais entram como dado em `jurisdiction_rule`; `country_code` em toda entidade com regra ou valor de jurisdição. A plataforma deve funcionar em qualquer país da América Latina por pacote de país; Brasil fora do sistema (D-O1).
Identificador: M25 = Convivencia y sanciones, conforme a [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) (aceita pelo CEO em 2026-12-08). O catálogo ainda usa M25 para Edge de acceso no plano de integrações (ver D-1).

Fontes: [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md) (accepted), [modulo-comite-convivencia-workflow](../../product/modulo-comite-convivencia-workflow.md) (ext. M25, accepted), [matriz PQRS](../../product/matriz-pqrs-tipos-plazos.md) (`draft_pending_counsel`), [wireframes W-CV25-1 a W-CV25-6](../../archive/2026-12/programa/wireframes-texto-m21-m26-operacion.md), [catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md), [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md), [cluster jurídico e privacidade](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md), [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (planejado):
- Manual de convivencia versionado por copropiedad, com secciones navegables (ruido, mascotas, zonas comunes, mudanzas M18, parqueaderos). Cada versão publicada aponta para a acta M10 que a aprova.
- Expediente de convivencia (`convivencia_case`) originado por: `PQRS-DEN` (M5, após triagem humana), reporte de portería, vínculo a incidente de M21, ou abertura manual pelo administrador.
- Comparendo com fluxo `reporte → notificación → descargos → decisión → sanción → cierre` (product, capacidad 2; W-CV25-3 e W-CV25-4).
- Sessão do comité de convivência (ext. M25): citação, acta do comité e recomendação ao consejo. Comité não é consejo (R46).
- Tipos de sanción: amonestación, restricción temporal de zona común e multa. Multa só se registra como proposta até aprovação em acta; cobrança a cartera passa por M8 somente com acta (RN-1).
- Métricas de incidentes e export para insumo de asamblea (M10), agregado e sem identificar unidade ou persona (RN-10).

Exclusões do sistema (detalhe na seção 14):
- Multa automática, cobrança direta ou cobrança sem acta (G-LEGAL-OPS; RN-1).
- "Tribunal interno", substituição de autoridad de policía ou de justicia ordinaria (workflow; §14).
- Calificação de vigilantes ou de personal por residentes (ver [modulo-personal-colaboradores](../../product/modulo-personal-colaboradores.md)).
- Cobranza judicial e escalada a proceso (M22); decisões de asamblea (M10); cobrança de cartera (M8).

Rótulo de fonte de produto: P2. Épica no catálogo: `E6 ext.` ([catálogo](../../archive/2026-12/programa/catalogo-modulos.md), linha 62). Superfícies: Web DB-B (gestão) e App Residente (notificação e descargos).

## 2. Bloqueios

| Gate / ADR | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-LEGAL-OPS | `abierto` (L43) | expedientes, comparendos, multa a cartera, plantillas sem sobrepromesa; GA de M22 e M25 | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L43; [cluster](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md) L26 e L257–266 |
| G-TENANT | `abierto` por D-O3(2) (`en progreso` em L25 sem dossiê datado); toda tabela de tenant; RLS por `coproperty_id` | critico L25, L327 |
| G-LEGAL-PQRS | `abierto` por D-O3(2) (`en progreso` em L30, L131 sem dossiê datado; `abierto` em L85, L112) | entrada `PQRS-DEN` → M25 | critico L30, L85, L112, L131 |
| G-AGENT-OPS | `en progreso` (L74) | operação por agente em M25 (R57, L195) | critico L74, L195 |
| G-COMMS-PLATFORM | (L75) | notificação do comparendo por M6 | critico L75 |
| G-LEGAL-COMMS-HORARIO | `abierto` (L77) | franjas de contato fora de cobrança (Ley 2300) para notificação | critico L77 |
| ADR-001 | `accepted` | RLS multi-tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| ADR-019 | `accepted` (operação por agentes humanos residuais) | declaração de operação por agente em M25 (R57) | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); critico L195 |
| ADR-020 | `proposed` | outbox e envelope de eventos | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |
| Pacote de país | proposta (D-J1) | `jurisdiction_rule` e adaptadores de prazo, franja e base legal | [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) |

Regra de gate: nenhum código de M25 entra antes de G-LEGAL-OPS passar de `abierto`. Testes de bloqueio de multa (T-1, T-2) são merge blockers.

## 3. Atores, permissões e matriz de partes

Papéis reais (`apps/api/src/auth/roles.ts:6-20`): `admin_ph`, `presidente_consejo`, `consejero`, `secretario_consejo`, `tesorero_consejo`, `porteria`, `staff`, `residente`, `copropietario`. Não existem papéis de comité no código.

Papéis planejados (fonte: workflow ext. M25): `miembro_comite_convivencia` (ver expedientes de convivência), `presidente_comite_convivencia` (convocar sesión). Criar esses papéis altera `roles.ts` (D-4).

| Ação | Residente / Copropietario | Portería | Admin PH | Comité (miembro / presidente) | Consejo (presidente / consejero) | Legal externo |
| --- | --- | --- | --- | --- | --- | --- |
| Ver manual publicado | sim | sim | sim | sim | sim | não |
| Editar manual (rascunho) | não | não | sim (rol autorizado) | não | não | não |
| Reportar incidente inicial | sim (via PQRS) | sim | sim | não | não | não |
| Triar `PQRS-DEN` | não | não | sim | não | não | não |
| Ver comparendo | só o próprio caso (RN-9) | não | sim | miembro: sim (planejado) | consejo: sim | não |
| Apresentar descargos | sim (próprio caso) | não | em nome do residente, com registro | não | não | não |
| Convocar sesión de comité | não | não | secretaría técnica | presidente: sim | não | não |
| Recomendar sanción | não | não | não | sim (acta de comité) | não | não |
| Decidir/ratificar sanción | não | não | não | não | sim, conforme D-2 | não |
| Registrar multa aprovada | não | não | sim (após acta) | não | não | não |

Matriz de atores e de decisão depende de Q-2 (quem aprova sanción económica).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario reportante | convivência respeitada | reportar via PQRS, ver manual | reporte verdadeiro, canal SAC (D21) | manual e próprio caso | reportar | — | reabrir no SAC |
| Residente denunciado | devido processo | notificação, descargos, ver só o próprio caso (RN-9) | cumprir decisão | próprio comparendo | descargos | multa só como cargo aprovado do condomínio (M8/D20) | contestar decisão conforme manual/lei |
| Portería | registrar fato sem julgar | reportar incidente inicial | não ver comparendo | manual | reportar | — | via admin_ph |
| Admin_ph | triagem e secretaria técnica | triar PQRS-DEN, editar manual rascunho, convocar sessão | triagem humana antes de expediente | expedientes | triagem | — | — |
| Comité de convivencia (planejado) | recomendar com acta | ver expedientes, recomendar sanción | não decidir sanción final | expedientes | recomendação | — | — |
| Consejo | decidir/ratificar sanción (D-2) | ver expedientes e manual | decisão fundamentada, nunca automática | expedientes | sanción | — | — |
| Legal externo | manual conforme lei | — sem acesso a caso | texto jurídico `[PENDENTE-ASESOR]` | manual público interno | — | honorários fora do app (D20) | — |
| Plataforma (GestiaPH) | manual versionado com acta M10 | — | nenhuma sanción automática por agente | métricas de caso | — | custo da operação | — |

## 4. Histórias e regras

Histórias:
- US-1: como administrador, quiero triar una PQRS-DEN y abrir un expediente de convivencia, para que el caso tenga trazabilidad sin perder el radicado de M5.
- US-2: como residente, quiero ver el manual vigente y la acta que lo aprobó, para conocer las reglas aplicables.
- US-3: como residente notificado, quiero presentar descargos con adjuntos dentro del plazo configurado, para ejercer mi derecho de defensa.
- US-4: como miembro del comité, quiero ver los expedientes asignados y dejar acta de la sesión, para emitir una recomendación al consejo.
- US-5: como consejo, quiero decidir una sanción con acta, para que cualquier cobro tenga respaldo.

Regras (RN):
- RN-1: multa nunca se gera automaticamente. Sem acta aprobada, não existe `convivencia_sanction` do tipo `multa` com cobrança, e M8 não recebe evento de cobrança. Fonte: product (§3), workflow («Multas automáticas sin acta asamblea» fora de escopo), G-LEGAL-OPS (critério a).
- RN-2: cada transição de decisão de comparendo exige ator humano registrado. Fonte: G-LEGAL-OPS (critério b).
- RN-3: `PQRS-DEN` não cria expediente automaticamente. O roteamento grava `routed_to = M25` (`routing.ts:24-25`); a abertura do caso é ação humana de triagem. Cópia de radicado em M5 segue D-1 de M5.
- RN-4: prazos de descargos e de decisão são configuráveis por copropiedad, com snapshot na abertura do caso. Nenhum valor é constante de código. Valores de referência: `[PENDENTE-ASESOR]` (Q-4).
- RN-5: a notificação do comparendo vai só ao afectado. Nenhum comunicado masivo contém nome, unidad ou detalhe de sanción (product, Crítico).
- RN-6: envio de notificação respeita franja horaria configurada como dado do país. Aplicabilidade da Ley 2300 fora de cobrança: `[PENDENTE-ASESOR]` (Q-5; G-LEGAL-COMMS-HORARIO).
- RN-7: copy de UI não usa "tribunal interno", "sanción automática", "plazo legal", "garantizado". Textos de prazo dizem que o plazo é definido pela administración conforme a normativa e o reglamento (texto alinhado a RN-9 de [M5](M5-pqrs.md)).
- RN-8: o comité recomenda; a decisão económica segue o órgão definido por reglamento e lei. Fonte conflitante: product diz que o consejo aprova sanciones; workflow diz que o consejo ratifica e que multa exige acta de asamblea. Não escolher silenciosamente (D-2).
- RN-9: isolamento e visibilidade. Residente vê só o próprio caso e nunca a identidade de denunciante quando a política do reglamento o proteja (`[PENDENTE-ASESOR]`, Q-6). Nenhum caso é visível a outra `coproperty_id`.
- RN-10: métricas e export para asamblea (M10) são agregados por tipo e período, sem unidad nem nome.
- RN-11: a portería reporta fatos, não qualifica residentes. Calificação de vigilantes por residentes é proibida (product, Crítico).
- RN-12: o manual publicado exige acta M10 aprobatoria (sem acta, versão fica em `draft`). Órgão aprobador: `[PENDENTE-ASESOR]` (Q-7).
- RN-13: vínculo com incidente de M21 é por `linked_id`, sem duplicar o caso entre M5 e M21 (SD, debate M5). Ver D-6.

## 5. Modelo de dados

Modelo planejado. Nenhuma tabela existe hoje (ver seção 9). Todas as tabelas têm `coproperty_id uuid not null`, `country_code char(2) not null` e RLS por `coproperty_id` (ADR-001; G-TENANT).

| Tabela | Campos principais | Regra |
| --- | --- | --- |
| `convivencia_manual` | `id`, `coproperty_id`, `country_code`, `version int`, `status` (`draft`, `approved`, `published`, `superseded`), `approval_acta_id uuid` (nullable até aprovação), `published_at` | `status = published` exige `approval_acta_id not null` (RN-12); unique (`coproperty_id`, `version`) |
| `convivencia_manual_section` | `manual_id`, `code`, `title`, `body` | append-only por versão; nova versão copia, não edita |
| `convivencia_case` | `id`, `coproperty_id`, `country_code`, `case_number int`, `unit_id`, `origin` (`pqrs`, `porteria`, `incidente`, `manual`), `origin_ref`, `type_code`, `status`, `opened_by_membership_id`, `opened_at`, `closed_at` | unique (`coproperty_id`, `case_number`); `origin = pqrs` exige `origin_ref` (radicado M5) |
| `convivencia_case_event` | `id`, `case_id`, `from_status`, `to_status`, `actor_membership_id`, `note`, `occurred_at`, `idempotency_key` | append-only; unique (`case_id`, `idempotency_key`); RN-2 |
| `convivencia_hearing` | `id`, `case_id`, `submitted_by_membership_id`, `text`, `attachment_refs` (M16) | prazo de RN-4 validado no insert |
| `convivencia_committee_session` | `id`, `coproperty_id`, `scheduled_at`, `status`, `acta_ref` | acta obrigatória para `closed` |
| `convivencia_sanction` | `id`, `case_id`, `kind` (`amonestacion`, `restriccion`, `multa`), `amount_minor bigint` (nullable), `currency char(3)` (do pacote de país), `approval_acta_id uuid` (nullable), `decided_by_body` (`consejo`, `asamblea`, `[PENDENTE-ASESOR]`) | `CHECK (kind <> 'multa' OR approval_acta_id IS NOT NULL)` (T-1); valores em unidade menor, `bigint` |
| `convivencia_charge_request` | `id`, `sanction_id`, `cartera_ref` (M8), `status`, `idempotency_key` | criada só com `sanction` aprovada; unique (`sanction_id`); Idempotency-Key obrigatória |

PII: nome, unidad, descargos e adjuntos são dados pessoais (Ley 1581 de 2012). Classificação, retenção e acesso: Q-6. Comprovantes de notificação são registro de auditoria append-only.

## 6. API

Rotas planejadas. Não existem hoje.

| Método | Rota | Papel | Body | Resposta | Erros | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/v1/convivencia/manuales` | admin_ph | `{ sections[] }` | 201 `{ manual }` (draft) | 403 `forbidden_role`; 422 `section_invalid` | planejado |
| POST | `/v1/convivencia/manuales/:id/publish` | admin_ph | `{ approval_acta_id }` | 200 `{ manual }` | 422 `approval_acta_required`; 409 `invalid_transition` | planejado |
| POST | `/v1/convivencia/cases` | admin_ph | `{ origin, origin_ref?, type_code, unit_id }` | 201 `{ case }` | 403; 422 `origin_ref_required` | planejado |
| POST | `/v1/convivencia/cases/:id/transitions` | admin_ph, miembro (decisão) | `{ to_status, note }` | 200 `{ case, event }` | 409 `invalid_transition`; 403 `forbidden_role` | planejado |
| POST | `/v1/convivencia/cases/:id/hearing` | residente (próprio caso) | `{ text, attachment_refs[] }` | 201 `{ hearing }` | 409 `hearing_window_closed`; 403 | planejado |
| POST | `/v1/convivencia/cases/:id/sanctions` | consejo | `{ kind, amount_minor?, approval_acta_id? }` | 201 `{ sanction }` | 422 `approval_acta_required`; 409 | planejado; `Idempotency-Key` |
| POST | `/v1/convivencia/sanctions/:id/charge-requests` | admin_ph | `{}` | 201 `{ charge_request }` | 422 `sanction_not_approved`; 409 `duplicate_request` | planejado; `Idempotency-Key` obrigatória |
| GET | `/v1/convivencia/cases` | admin_ph, comité, consejo | query `status`, `unit_id` | 200 `{ items }` | 403 | planejado |
| GET | `/v1/convivencia/metrics` | admin_ph, consejo | query `from`, `to` | 200 agregado | 403 | planejado (RN-10) |

Erros e códigos reutilizam o padrão de `tenant/errors.ts`. `Idempotency-Key` é obrigatória em toda escrita que gera cobrança.

## 7. Eventos

Eventos planejados. Publicação pelo outbox na mesma transação (ADR-020, `proposed`).

| Evento | Produtor | Consumidores | Payload | Observação |
| --- | --- | --- | --- | --- |
| `convivencia.case.opened.v1` | M25 | M6 (aviso ao residente, se aplicável) | `case_id`, `coproperty_id`, `country_code`, `origin`, `origin_ref`, `opened_at` | sem dados pessoais no payload |
| `convivencia.case.transitioned.v1` | M25 | M6 | `case_id`, `from_status`, `to_status`, `occurred_at` | notificação ao afectado somente (RN-5) |
| `convivencia.sanction.approved.v1` | M25 | M10 (métricas), M8 (somente se `kind = multa`) | `sanction_id`, `approval_acta_id`, `kind` | M8 não cria cobrança sem este evento |
| `convivencia.charge.requested.v1` | M25 | M8 | `charge_request_id`, `sanction_id`, `approval_acta_id`, `amount_minor`, `currency` | exige `approval_acta_id`; Idempotency-Key |

Fluxo de escalada a M22 (escalada judicial, product) não gera evento automático: é ação humana em M22 (RN-3, Crítico C-5).

## 8. NFR

Específico da Colômbia (pacote `CO`, não reaproveitável sem parecer próprio):
- Base legal de reglamento, comité e sanciones: Ley 675 de 2001 (propiedad horizontal); artigos, quórum e órgão aprobador `[PENDENTE-ASESOR]` (Q-1, Q-2).
- Franjas horarias de notificação: Ley 2300 de 2023, aplicabilidade fora de cobrança `[PENDENTE-ASESOR]` (Q-5).
- Dados pessoais: Ley 1581 de 2012 (habeas data) para residentes, denunciantes e descargos (Q-6).
- Fuso `America/Bogota`; textos es-CO; feriados colombianos para cálculo de prazos em días hábiles (`[PENDENTE-ASESOR]` para a regra de cálculo).
- Valor monetário em COP, `bigint` em unidade menor, somente via M8 com acta.

Reaproveitável (núcleo neutro):
- Máquina de estados de caso com evento append-only e ator humano em cada transição.
- RBAC por `coproperty_id` com RLS (ADR-001).
- Manual versionado com aprovação por acta, parametrizado por país.
- Outbox (ADR-020) e idempotência por chave em escritas com efeito financeiro.
- Prazos, tipos de sanción e franjas como dado do pacote de país (`jurisdiction_rule`), sem constante de país no código.

Desempenho e segurança: listagens paginadas por `coproperty_id`; URLs de adjunto assinadas de curta duração; log de acesso a expediente e a descargos.

## 9. Estado real no repo

Evidência de código (`spec-only`):
- `apps/api/src/modules/operations/routing.ts` inclui `M25` em `RoutedModule`.
- `apps/api/src/modules/operations/routing.ts`: `PQRS-DEN` → `M25`.
- `packages/contracts/src/operations.ts:21`: `routed_to` aceita `M25`.
- `apps/api/src/auth/roles.ts:6-20`: nenhum papel de comité.
- Busca por `convivencia`, `comparendo`, `expediente`, `sancion` e `multa` em `apps/api/src`, `apps/web/src`, `packages/contracts/src` e `apps/api/db/migrations`: sem resultados de produto.
- Fixture (não é produto M25): `apps/api/src/modules/domain/dev-fixtures.ts` tipa `routed_to` com `M25`; registros PQRS de demonstração em `dev-fixtures.ts:193`.

Nenhuma tabela, rota, evento ou tela de convivência existe. Todo conteúdo das seções 3 a 7 é planejado.

## 10. Testes

Planejados. Testes de bloqueio são merge blockers (seção 2).

- T-1 (RN-1, G-LEGAL-OPS): sanção `multa` sem `approval_acta_id` é recusada pelo banco (`CHECK`) e pela API (422 `approval_acta_required`); nenhum `convivencia_charge_request` é criado.
- T-2 (RN-1): `convivencia.charge.requested.v1` não é emitido sem acta aprovada; M8 não recebe evento.
- T-3 (RN-3): `PQRS-DEN` roteado a M25 cria apenas item de triagem; nenhum `convivencia_case` é criado sem ação humana.
- T-4 (G-TENANT): usuário de `coproperty` A não lista nem lê casos de B (`GET /v1/convivencia/cases` e `/cases/:id`); consulta direta com contexto B não retorna linhas de A.
- T-5 (RN-9): residente vê só o próprio caso; denunciante não é exposto quando a política protege identidade.
- T-6 (RN-2): transição inválida retorna 409 `invalid_transition`; `convivencia_case_event` é append-only (update e delete rejeitados).
- T-7 (RN-7): copy de UI de comparendo e de prazo não contém "tribunal", "sanción automática", "plazo legal" ou "garantizado".
- T-8 (idempotência): repetir POST de cobrança com a mesma `Idempotency-Key` não cria segunda `convivencia_charge_request`.
- T-9 (RN-6): notificação fora da franja configurada não é enviada e fica em fila. Valores de franja `[PENDENTE-ASESOR]`.
- T-10 (RN-12): publicar manual sem `approval_acta_id` retorna 422 `approval_acta_required`.

## 11. Debate e decisões

Debate de simulação (não é decisão do CEO). Posições derivadas das fontes citadas; papel sem impacto registra motivo.

| Papel | Posição | Objeção / condição | Fonte |
| --- | --- | --- | --- |
| CEO | Confirmar ID canônico M25 (acta G0-1) e decidir D-1, D-3, D-4 e D-5. | Sem decisão, catálogo e código divergem. | [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md); [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) L255 |
| CTO | RLS por `coproperty_id`; outbox por ADR-020; papéis de comité exigem alteração em `roles.ts` com teste de tenant. | G-TENANT `en progreso`: nenhuma tabela de convivência sem RLS e teste de fuga. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); critico L25 |
| SD | Contexto `convivencia` separado de `operations`; M5 publica o caso e M25 consome por evento; não gravar nas tabelas de M5. | Não duplicar caso entre M5, M21 e M25 sem `linked_id` (RN-13). | [M5](M5-pqrs.md) (debate SD) |
| SA | Integrações por evento: M5 (origem), M6 (aviso), M10 (acta e métricas), M8 (cobrança só com acta), M21 (incidente vinculado), M22 (escalada humana). | M8 e M22 nunca recebem ação automática (C-1, C-5). | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md) (Integraciones) |
| DP | Máquina de estados por dado (`jurisdiction_rule`), `country_code` em entidades com regra; estratégia de regra por país sem ramo condicional por código de país. | Ramo condicional por país no núcleo torna expansão um fork (C-4). | [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| CPO | Fase P2; manual, comparendo e comité como fluxos separados; expediente com timeline. | Conflito de quem aprova sanción (D-2): o produto não pode ser fechado sem asesor. | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md); [workflow](../../product/modulo-comite-convivencia-workflow.md) |
| CFO | Multa só com acta e gate contable; cobrança em M8 com conciliação; valor em unidade menor. | Sem multa automática (RN-1); sem cobrança sem `approval_acta_id`. | [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md); product (Sanciones) |
| COO | Triagem e agenda de comité são operação do administrador; SLA interno de triagem configurável por copropiedad, sem valor padrão no código. | Carga do administrador e origem PQRS sem radicado perdem rastreio. | [debate-coo-detalle-es-co](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) L30 (áreas conjunto M21–M26) |
| CMO | Sem impacto direto em aquisição: M25 é uso interno do conjunto e não tem copy pública. | Copy comercial que cite comparendo ou sanción exige G-LEGAL-OPS. | [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md) |
| CHRO | Sem impacto direto: contratação e RH não entram em convivência. Reabrir se portería investigada for objeto de caso. | Calificação de vigilantes por residentes é proibida (RN-11). | [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) L62, L74 |
| CCO | Denúncia e PQRS não têm patrocínio nem banner comercial. | Toggle comercial desligado nas telas de convivência. | [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md) L52, L131 |
| CCS | Notificação ao residente por M6 com texto sem promessa de sanción; franjas `[PENDENTE-ASESOR]`. | Aviso fora da franja aprovada não é enviado (T-9). | [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md); critico L77 |
| CSO | Log de acesso, URL assinada de curta duração e minimização de identidade do denunciante. | Descargos com PII exigem avaliação de residência de dados (Q-6). | [cluster-juridico-privacidade](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md) |
| Legal | Dono de G-LEGAL-OPS com CPO. Nenhum parecer; todo prazo, quórum e base legal é `[PENDENTE-ASESOR]`. | Sem dictamen, nenhum copy de sanción e nenhum fluxo de multa. | [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) L209–L210 |
| Crítico | Bloqueia multa automática, comunicado massivo com dados e expediente cross-tenant. | C-1 a C-5 abaixo. | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) |

Objeções do Crítico:
- C-1: multa gerada sem acta aprovada, mesmo como rascunho que chega à cobrança. Proibido (RN-1).
- C-2: comunicado massivo com nome, unidad ou detalhe de sanción. Proibido (RN-5).
- C-3: residentes calificando vigilantes ou portería. Proibido (RN-11).
- C-4: país codificado no núcleo (ramo por código de país). Proibido (seção 8).
- C-5: escalada automática a M22 ou a proceso judicial. Proibido: ação humana registrada.

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | ID de M25: "Convivencia y sanciones" (acta G0-1) vs "Edge acceso en conjunto" (catálogo `:274`, citado como L255). Resolvido por D-O3(4): o Edge perde o ID M25 e vira INT-* (acta G0-1 §1). | [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md); [catálogo](../../archive/2026-12/programa/catalogo-modulos.md) `:274` | resolvido (D-O3(4)); correção do catálogo fora do lote |
| D-2 | Quem aprova sanción económica: produto "Consejo aprueba sanciones" (§Capacidades 3) × workflow "consejo ratifica após recomendação de comité e acta de asamblea para multa". Conflito jurídico: vale o mais restritivo (D-O3(5)): ratificação do consejo e acta de asamblea para multa. Órgão e quórum `[PENDENTE-ASESOR]` Q-2. | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md) §Capacidades 3; [workflow](../../product/modulo-comite-convivencia-workflow.md) | resolvido no estado (mais restritivo); `pendente asesor` (Q-2) + CEO |
| D-3 | Estado de G-LEGAL-PQRS: `abierto` por D-O3(2) (sem dossiê datado; `en progreso` em critico L30, L131 cede ao mais restritivo). Afeta a entrada PQRS-DEN. | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) | estado resolvido; dono do gate `pendente CEO` |
| D-4 | Criar papéis `miembro_comite_convivencia` e `presidente_comite_convivencia` em `roles.ts` (ausentes hoje). | [workflow](../../product/modulo-comite-convivencia-workflow.md); `roles.ts:6-20`; critico R47 (L195 e L184–185) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): criar os papéis miembro_comite_convivencia e presidente_comite_convivencia em roles.ts: papéis exigidos pelo módulo |
| D-5 | Cobrança de multa: **M8 com acta** (product, "cargo a cartera M8 si acta lo autoriza"); a aprovação via M36 é a firma do acta autorizante, não um caminho paralelo de cobrança. Consumidor registrado: M8 (§7 desta spec; D-12 do M8). | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md); [M36](M36-firma-aprobaciones.md) | `aceita` (reconciliação RF-122, 2026-12-14) |
| D-6 | Incidente M21 e caso M25: vínculo por `linked_id` ou cópia. | [M5](M5-pqrs.md) (SD) | decidido (CPO): `linked_id` ([DC-4](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)); SD confirma |
| D-7 | Multa: nenhum evento de cobrança sem `approval_acta_id`. | G-LEGAL-OPS (critério a) | pendente CEO |
| D-8 | Países além de `CO`: pacote de país (D-J1, multi-país) antes de qualquer regra de outro país. | [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): outros países só com pacote de jurisdição; nenhuma regra de outro país agora: regra multi-país |
| D-9 | Notificação com dados pessoais em comunicado massivo fora do sistema (C-2). | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) | pendente CEO + DP |
| D-10 | Multa automática e cobrança sem acta fora do sistema (RN-1). | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md) | pendente CEO + CFO |
| D-11 | Calificação de residentes sobre vigilantes ou portería fora do sistema (RN-11). | [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) L62, L74 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): qualificação de vigilantes ou portaria fica fora do sistema: fora de escopo |
| D-12 | "Tribunal interno" e substituição de autoridade fora do sistema. | [workflow](../../product/modulo-comite-convivencia-workflow.md) | pendente asesor + CEO |
| D-13 | Escalada judicial automática fora do sistema (M22; C-5). | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): escalada judicial automática fica fora do sistema (M22): fronteira já definida |
| D-14 | Decisões de asamblea (M10) e cobrança de cartera (M8) fora de M25. | [modulo-convivencia-sanciones](../../product/modulo-convivencia-sanciones.md) | pendente CEO |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Quais tipos de expediente de convivência e qual processo de comparendo são obrigatórios pelo reglamento de PH e pela Ley 675 de 2001? | Asesor legal CO (via Legal) | antes de M25-2 |
| Q-2 | Quem aprova a sanción económica (consejo, asamblea ou comité com ratificação) e qual quórum? | Asesor legal CO | antes de M25-3 |
| Q-3 | Multa a cartera pode ser aplicada? Quais garantias de contradicción exigem o reglamento e a lei? | Asesor legal CO + CFO | antes de M25-4 |
| Q-4 | Quais são os prazos de descargos e de decisão, e a regra de cálculo em días hábiles para Colômbia? | Asesor legal CO | antes de M25-2 |
| Q-5 | A Ley 2300 de 2023 se aplica à notificação de comparendo (fora de cobrança) e com quais franjas? | Asesor legal CO + Legal | antes de M25-5 |
| Q-6 | Quais retenção, acesso e anonimização se aplicam a descargos, denunciante e comprovantes (Ley 1581)? | Asesor legal CO + CSO | antes de M25-1 |
| Q-7 | O manual de convivência exige aprovação por acta de asamblea ou de consejo? | Asesor legal CO + CPO | antes de M25-6 |
| Q-8 | A PQRS-DEN deve gerar cópia de radicado em M5 (D-1 de M5) ou ficar somente em M25? | CEO + CPO | antes de M25-3 |

## 13. Riscos

1. Multa sem acta chegando a cobrança: passivo para o conjunto e para GestiaPH (C-1). Mitigação: T-1 e T-2 como merge blockers.
2. Papel de comité criado sem RLS: vazamento de caso entre copropiedades (G-TENANT). Mitigação: T-4 e D-4.
3. Prazos ou franjas tomados como legais: promessa indevida (RN-4, RN-6). Mitigação: `[PENDENTE-ASESOR]` e Q-4, Q-5.
4. Conflito de órgão aprovador (D-2): decisão tomada pelo órgão errado. Mitigação: Q-2 antes de M25-3.
5. IDs conflitantes (D-1): implementação do módulo errado. Mitigação: decisão CEO antes de M25-1.

## 14. Fora de escopo do sistema

- Notificação com dados pessoais em comunicado massivo (C-2; D-9).
- Multa automática e cobrança sem acta (RN-1; D-10).
- Calificação de residentes sobre vigilantes ou portería (RN-11; D-11).
- "Tribunal interno", substituição de autoridade de policía ou de justiça (workflow; D-12).
- Escalada judicial automática (M22, C-5; D-13).
- Decisões de asamblea (M10) e cobrança de cartera (M8; D-14).
- Países além de `CO` (pacote de país pendente; D-8, D-J1).

## 15. Backlog

Épica de referência: `E6 ext.` (catálogo L62 e L109). Rótulo de fonte de produto: P2.

- M25-1: modelo `convivencia_manual`, `convivencia_case`, `convivencia_case_event`, `convivencia_hearing`, `convivencia_committee_session`, `convivencia_sanction`, `convivencia_charge_request` com `coproperty_id`, `country_code`, RLS e índices. Dependência de gate: G-TENANT, Q-6, D-1.
- M25-2: manual versionado com publicação por acta, e máquina de estados do comparendo com descargos. Dependência de gate: G-LEGAL-OPS, Q-1, Q-4, Q-7.
- M25-3: triagem de `PQRS-DEN` e vínculo com M5 e M21 por `linked_id`; papéis de comité. Dependência de gate: G-LEGAL-PQRS, D-3, D-4, D-6, Q-2, Q-8.
- M25-4: decisão de sanción e fluxo de multa com acta; cobrança via M8. Dependência de gate: G-LEGAL-OPS, D-2, D-5, Q-3.
- M25-5: notificações por M6 com franja horaria como dado de país. Dependência de gate: G-LEGAL-COMMS-HORARIO, G-COMMS-PLATFORM, Q-5.
- M25-6: métricas agregadas e export para asamblea (M10). Dependência de gate: G-TENANT, Q-7.

## Links de referência

- [Índice do padrão de módulos](README.md)
- [M5 PQRS](M5-pqrs.md) · [M8 cartera](M8-cartera.md) · [M10 asambleas](M10-asambleas.md) · [M21 seguridad](M21-seguridad-conjunto.md) · [M22 gestión jurídica](M22-gestion-juridica.md) · [M36 firma](M36-firma-aprobaciones.md) · [M6 comunicaciones](M6-comunicaciones.md) · [M18 mudanzas](M18-mudanzas-censos.md)
- [Glosario es-CO](../../product/glossario-es-co.md)

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo e gates jurídicos aplicáveis; nenhuma sanção, multa ou cobrança automática é aceita em hipótese alguma.

- **US/RN/T sob medida:** US-1+RN-3/T-3 (`PQRS-DEN` roteado cria só item de triagem; expediente nasce de triagem humana preservando o radicado M5); US-2+RN-12/T-10 (manual vigente com acta M10; publicar sem `approval_acta_id` → 422 e versão fica `draft`); US-3 (descargos com adjuntos dentro do prazo configurado, com snapshot RN-4 na abertura); US-4 (comité vê expedientes atribuídos, deixa acta e recomenda, sem decidir); US-5+RN-8 (consejo decide/ratifica conforme o órgão do reglamento/lei, sem escolher silenciosamente a fonte conflitante D-2). RN-1/T-1/T-2/T-8: multa sem acta aprovada é recusada no banco e na API (422 `approval_acta_required`), nenhum `convivencia_charge_request` nem evento a M8, e replay com a mesma `Idempotency-Key` não duplica cobrança aprovada. RN-2/T-6: toda transição de decisão tem ator humano registrado, transição inválida → 409 e `convivencia_case_event` append-only. RN-5: notificação só ao afectado, sem comunicado masivo com nome/unidade/sanción. RN-6/T-9: fora da franja configurada, notificação enfileira sem enviar. RN-7/T-7: copy sem «tribunal interno», «sanción automática», «plazo legal» nem «garantizado». RN-10: métricas/export à assembleia agregados, sem unidade nem nome. RN-11: portería reporta fato sem qualificar residente. RN-13: vínculo M21 por `linked_id`, sem duplicar caso entre M5/M21/M25.
- **Cross-tenant / RLS regra C:** manual, `convivencia_case`, comparendo, sesión/acta de comité e sanción com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-4 estendido: caso, manual em rascunho, descargos e métricas da copropiedade A invisíveis a partir de B por lista, ID e export; `linked_id` não resolve caso de outra copropiedade.
- **Cross-role (§3):** residente/copropietario vê manual e só o próprio caso (T-5/RN-9, sem identidade do denunciante quando a política protege), reporta via PQRS/SAC e apresenta descargos; portería reporta e não vê comparendo; `admin_ph` tria, edita rascunho, convoca como secretaría técnica e registra multa só após acta; comité (miembro/presidente, planejados) recomenda sem decidir sanción; consejo decide/ratifica; legal externo sem acesso a caso. Agente não decide, não sanciona e não cobra (transição de decisão é humana, RN-2).
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com manual publicado com acta e versão `draft`, `PQRS-DEN` em triagem, expediente por ruido e por mascotas, comparendo em descargos, sesión de comité com recomendação, sanción de amonestación e proposta de multa sem acta (para provar a recusa RN-1); usuários es-CO de residente reportante, residente denunciado, portería, `admin_ph`, comité e consejo nas duas, com unidades de mesmo número nas duas copropiedades.
- **Matriz de partes testada (§3):** reportante reporta e reabre via SAC (D21: contato de saída do conjunto sobre o caso gera registro SAC, voz transcrita com áudio vinculado); denunciado recebe notificação, apresenta descargos e só paga multa como cargo aprovado do condomínio via M8 (D20), contestando conforme manual/lei; portería só reporta; `admin_ph` faz triagem humana; comité recomenda com acta; consejo decide fundamentado, nunca automático; legal externo recebe honorários fora do app (D20) sem ver caso; plataforma não sanciona por agente.
