---
modulo: M1
estado: parcial
completude: 70
dono: SD
prioridade: P0
---

# M1 Directorio y onboarding: especificación técnica

> **Estado auditado (2026-12-12):** `parcial` · 70% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Unidades/personas/coeficientes/import reais; falta vínculo persona-unidad por API, export e leitura do próprio copropietario. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `parcial`. Schema M1-1 existe (`apps/api/src/db/schema.ts`; migration `apps/api/db/migrations/0003_m1_directorio_e0.sql`) com RLS e teste T-1 (`apps/api/src/tenant/m1-directorio-rls.test.ts`). Rotas `/v1/units`, `/v1/persons`, `/v1/coefficients/*` e `/v1/onboarding/imports` existem (`apps/api/src/app.ts:439-449`). Existem o schema de contrato (`packages/contracts/src/directorio.ts`) e as páginas web `apps/web/src/features/directorio/pages/` (Unidades, Personas, Coeficientes, Importar, Configuracion); falta o onboarding completo L1 -> L2 -> unidades como fluxo único, o export e o vínculo persona-unidad.
Status de preparação: `bloqueado` (G-STAGING para a demo; regra de coeficiente `provisório, confirmar con asesor legal`, D-M1-1, D-M1-2 e D-M1-4; D-M1-3 decidida pelo dono em 2026-12-18, base legal por confirmar). G-TENANT está `cumplido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-7 estão aceitas ou delegadas (seção 11); as perguntas Q-2 e Q-3 foram decididas em 2026-12-11 como provisórias (D-M1-1 a D-M1-4, seção 11), sem bloquear o desenvolvimento.
Jurisdição aplicável: `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-7).

Evidência parcial relacionada: o isolamento por `coproperty_id` existe para `coproperties`, `memberships` e `management_companies` (`apps/api/src/db/schema.ts`; `apps/api/db/migrations/0001_tenant_rls.sql:8-11`). As tabelas `unit`, `person`, `unit_membership`, `coefficient_version`, `coefficient_value`, `coproperty_management` têm RLS desde M1-1; `jurisdiction_rule` não tem RLS (só grant SELECT) (`apps/api/db/migrations/0003_m1_directorio_e0.sql`).

## 1. Escopo

Entra (escopo completo): cadastro de copropiedad (L2) vinculada à administradora (L1); unidades (apartamento, local, parqueadero, depósito) com código único por copropiedad; copropietarios e residentes como personas vinculadas a unidad; coeficiente de copropiedad por unidad com versões, validação de soma e publicação imutável; onboarding em conjunto com carga inicial (manual e import CSV/Excel atômico); migração de legado de unidades (U48; U36 com M13); export de directorio (rota pendente de D-6).

Hierarquia de referência (`docs/product/modulo-empresa-administradora.md`): L1 administradora (`management_company_id`), L2 copropiedad (`coproperty_id`), L3 unidad, L4 personas. Estados de vínculo `coproperty_management`: `PENDING_ONBOARDING`, `ACTIVE`, `SUSPENDED`, `TRANSFERRING`, `TERMINATED`.

Não entra (módulo dono; não é recorte deste módulo): autenticação e RBAC (M2); cartera e cargos por unidad (M8); traspaso de administradora (M31); directorio B2B de administradoras licenciadas (M28, homônimo, ver D-5); contabilidade (M13), exceto import de legado; assembleias e quórum (M10 consome o coeficiente, não o calcula). Expansão para outro país da LatAm exige ADR própria e revisão de gates legais (README, Jurisdição; Q-9).

Público: administradora (`management_company`, admin_ph), directorio lido por copropietarios e residentes na própria unidad, e módulos consumidores M2, M8 e M10.

Épica: E0 (backlog M1-1 a M1-6).

## 2. Bloqueios

| Gate | Estado | Efeito em M1 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | ver fonte canônica (abaixo) | Fechado na etapa 1/E0.2; RLS forçado e teste cross-tenant em CI seguem obrigatórios por módulo | Fonte canônica única: [decisoes-autonomas §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-STAGING | `decidido` (definição, 2026-12-10; provisionamento é tarefa PLAT-7 a PLAT-10) | Demo de onboarding (UX-D1, < 10 min) e import de piloto dependem de ambiente de staging | `critico-consolidado.md:26,81,128,328` |
| G-DOC-E0 | `cumplido` | Documentação E0 disponível; não libera código | `critico-consolidado.md:40` |
| G-LEGAL-OPS | `abierto` | Cobre expedientes, comparendos e multas a cartera. **Não cobre coeficientes nem quórum.** Regra de coeficiente fica com `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2) | `critico-consolidado.md:43`; `docs/programa/gates/cluster-juridico-privacidade.md:26` |
| M2 | Spec-only | Autorização por papel e auditoria de acesso a dados de persona dependem de M2 | `docs/specs/modulos/M2-acceso-roles.md` |

Liberação: G-TENANT está fechado e o teste cross-tenant de unidad existe (T-1, `apps/api/src/tenant/m1-directorio-rls.test.ts`). O desenvolvimento segue com as regras provisórias D-M1-1 a D-M1-4 (2026-12-11; D-M1-3 decidida pelo dono em 2026-12-18); a confirmação do asesor legal pode reverter parâmetros sem mudar o modelo. O mapa de E0 marca "GO condicionado" por G-TENANT e G-STAGING (`critico-consolidado.md:148,303-304`).

## 3. Atores, permissões e matriz de partes

Legenda: ✔ permitido; ✖ negado (403 `forbiddenRole`, padrão de `apps/api/src/modules/operations/handlers.ts:58-59`); `pendente` = depende de decisão ou de M2.

| Ação | admin_ph | director | accountant | presidente_consejo / consejero | residente | copropietario |
| --- | --- | --- | --- | --- | --- | --- |
| Ver unidades e personas | ✔ | unidades, personas (sem e-mail/teléfono) e coeficientes (DC-2) | ✖ | unidades, coeficientes e nome de persona (existe, `handlers.ts:83-97`) | ✖ | própria unidad (não implementado, M1-9) |
| Criar / editar unidad | ✔ | ✔ (decisão do CEO 2026-12-10, `handlers.ts:73-79`) | ✖ | ✖ | ✖ | ✖ |
| Importar CSV/Excel | ✔ (só CSV) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver coeficientes | ✔ | ✔ leitura | ✖ (código; ver nota) | leitura | ✖ | própria unidad (não implementado, M1-9) |
| Alterar coeficiente vigente | ✔ com versão nova | ✖ | ✖ | ✖ | ✖ | ✖ |
| Anonimizar persona | ✔ só sem vínculo e sem pendência, com auditoria (D-M1-3) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar directorio | ✔ com auditoria (D-6) | ✖ | ✖ | ✔ com auditoria (D-6) | ✖ | ✖ |

Staff lê só unidades (`unitsReadContext`, `handlers.ts:104`); persona e coeficiente recusam staff. Q-5 está resolvido (DC-2). Divergência registrada: a matriz anterior dava leitura de coeficientes a `accountant`, mas o código só admite admin_ph, director e consejo; a matriz segue o código até o CPO confirmar (M1-9). Papéis existentes em `apps/api/src/auth/roles.ts:6-20` (`director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `residente`, `copropietario`). Membro de teste `residente` em `apps/api/src/tenant/dev-store.ts:46-50` (fixture).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora (director/admin_ph) | directorio íntegro do conjunto | criar/editar unidades, importar, exportar com auditoria (D-6; só admin_ph, ver matriz acima) | coeficiente com versão nova, nunca edição silenciosa | unidades, personas, coeficientes | cadastro de unidades pelo director e pelo admin_ph (regra do CEO de 2026-12-10, revogável pelo dono); cadastro de pessoas e publicação de coeficiente só pelo admin_ph (decisão do dono de 2026-12-18) | assinatura GestiaPH (M60) | via SAC/contrato |
| Copropietario | coeficiente correto da própria unidade | ver própria unidad e coeficiente (M1-9) | manter dados atualizados | própria unidad | — | cota por coeficiente (M8, Ley 675) | PQRS/SAC (D21) sobre coeficiente |
| Residente (não proprietário) | vínculo reconhecido | ver própria unidad | dados verdadeiros | própria unidad | — | cota se o contrato o obriga (fora do M1) | PQRS/SAC |
| Consejo | fiscalização do directorio | leitura de unidades/coeficientes; exportar directorio com auditoria (D-6) | não editar cadastro | unidades, coeficientes, nome de persona | — | — | apontar divergência ao admin_ph |
| Accountant | base para cartera/contabilidade | — (código atual nega; divergência M1-9) | não alterar coeficiente | — hoje | — | — | via administradora |
| Staff/portería | identificar unidade | leitura só de unidades | não ver persona/coeficiente | unidades | — | — | — |
| Plataforma (GestiaPH) | tenant isolado por RLS | — | isolamento cross-tenant testado (T-1) | métricas sem PII | — | custo da operação | — |
| SIC / autoridade de dados (CO) | proteção de dados pessoais | fiscalizar tratamento | — | sob requerimento legal | sanção `[PENDENTE-ASESOR]` | — | recebe reclamação do titular |

## 4. Histórias e regras de negócio

Histórias em es-CO (padrão M8).

- **US-1.** Como administrador de PH, quiero registrar cada unidad de la copropiedad con su código, tipo y coeficiente, para tener el inventario base de cobro y votación. Critério: código único por copropiedad (RN-1). Fonte: `catalogo-modulos.md:27`.
- **US-2.** Como administrador de PH, quiero cargar el inventario completo desde un archivo, para no digitar cientos de unidades. Critério: import atómico (RN-5). Fonte: `docs/programa/playbook-onboarding-cliente.md:43,50,55,104-113`.
- **US-3.** Como administrador de PH, quiero que el sistema rechace coeficientes que no sumen el total, para evitar actas impugnables. Critério: RN-2 e RN-3. Fonte: `docs/programa/debates/debate-cfo.md:34`; `docs/programa/debates/debate-legal.md:102,115`.
- **US-4.** Como copropietario, quiero ver mi unidad y mi coeficiente vigente, para verificar mis datos. Critério: sólo a própria unidad (RN-4). Fonte: `docs/programa/debates/debate-cpo.md:182`.
- **US-5.** Como residente, quiero que la persona titular de la unidad autorice visitas, para que el sistema no me trate como titular. Critério: residente não é titular (RN-4). Fonte: `debate-cpo.md:182`.
- **US-6.** Como administradora, quiero vincular varias copropiedades a una cuenta, para operar mi cartera de conjuntos sin duplicar usuarios. Critério: RN-6. Fonte: `docs/programa/debates/debate-ccs.md:85-135`.

Regras de negócio (todas com `country_code`; valores atuais são `CO`):

- **RN-1.** `unit_code` é único por `coproperty_id`. Duplicado retorna 409. Fonte: planejado (ver Modelo de dados).
- **RN-2.** Soma dos coeficientes da copropiedad na versão vigente deve ser 100 %. Fonte: `docs/programa/auditoria-individual-modulos-personas.md:40`. Regra de `CO`; em outro país vem da tabela de regras por `country_code`. Tolerância de soma padrão 0 (exata) e coeficiente zero rejeitado: provisório, confirmar com asesor legal (D-M1-1, D-M1-2; Q-2, D-3).
- **RN-3.** Mudança de coeficiente cria nova versão com fecha de vigencia. Versão anterior fica imutável para actas já emitidas. Recalcular sem histórico gera actas impugnáveis. Fonte: `debate-cfo.md:34`. Estado: `aceita` (D-4, CEO 2026-12-10).
- **RN-4.** Copropietario é titular da unidad; residente é ocupante e não autoriza visitas nem vota. Fonte: `debate-cpo.md:182`. Efeito de voto: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2).
- **RN-5.** Import é atómico: se uma linha falha, nenhuma linha é gravada. Retorna relatório de erros por linha (ver API). Fonte: `playbook-onboarding-cliente.md:104-113`.
- **RN-6.** Uma cuenta `management_company` pode administrar N copropiedades; a cuenta conta como 1 licença L1 (`debate-ccs.md:85`). Vínculo L1-L2 segue os estados de `modulo-empresa-administradora.md`.
- **RN-7.** Toda escritura de unidad ou coeficiente grava registro de auditoria com `actor_user_id`, `coproperty_id` e versão anterior (dependência M2).
- **RN-8.** Snapshot de coeficiente em aberto: M10 D-2 está `pendente CEO + asesor` (`M10-asambleas.md:266`). M10 RN-12 fixa no voto o `coefficient_version_id` e o snapshot do coeficiente usado, sem recálculo retroativo (`M10-asambleas.md:83`); M10 RN-14 marca o conflito com a convocatoria (`M10-asambleas.md:85`). Esta spec não escolhe entre as duas opções. M1 só expõe a versão publicada e o valor por unidad; o snapshot é de M10. Teste T-15.

## 5. Modelo de dados

As tabelas abaixo **existem** no schema e na migration `0003_m1_directorio_e0.sql` (ver seção 9; nomes Drizzle: `units`, `persons`, `unitMemberships`, `coefficientVersions`, `coefficientValues`, `copropertyManagements`, `jurisdictionRules`). Toda tabela de copropiedad tem `coproperty_id` e RLS por `app.coproperty_id` (ADR-001; padrão de `apps/api/src/db/schema.ts`). Tabela de vínculo L1 tem `management_company_id`.

`country_code` (ISO 3166-1 alpha-2, `char(2)`, não nulo, `CO` hoje) está nas entidades que carregam regra ou valor de jurisdição: `unit` (tipos e códigos de unidad são do país), `person` (tipo de documento é do país), `coefficient_version` (regra de soma e vigencia). `coproperty_management` não carrega regra de jurisdição e não recebe a coluna. A coluna `coproperties.country_code` existe (`apps/api/src/db/schema.ts:100`) e é o dado de referência de jurisdição de cada copropiedad.

| Tabela | Colunas principais | PII | Tenant | Restrições |
| --- | --- | --- | --- | --- |
| `unit` | `id uuid`, `coproperty_id`, `country_code char(2)`, `unit_code text`, `unit_type` (apartamento, local, parqueadero, deposito), `floor`, `area_m2 numeric`, `created_at`, `updated_at` | não | `coproperty_id` | `unique(coproperty_id, unit_code)` (RN-1); RLS |
| `person` | `id uuid`, `coproperty_id`, `country_code char(2)`, `document_type`, `document_number`, `full_name`, `email`, `phone`, `created_at` | sim | `coproperty_id` | `unique(coproperty_id, document_type, document_number)`; `document_type` é lista por `country_code`; ver NFR |
| `unit_membership` | `unit_id`, `person_id`, `coproperty_id`, `role` (copropietario, residente), `valid_from`, `valid_to` | não | `coproperty_id` | `check role in (...)`; no máximo um copropietario vigente por unidad (RN-4) |
| `coefficient_version` | `id`, `coproperty_id`, `country_code char(2)`, `version int`, `valid_from date`, `valid_to date`, `status` (draft, published, superseded) | não | `coproperty_id` | `unique(coproperty_id, version)`; published é imutável (RN-3); regra de soma lida de `jurisdiction_rule` por `country_code` |
| `coefficient_value` | `version_id`, `unit_id`, `coproperty_id`, `value numeric(10,6)` | não | `coproperty_id` | `unique(version_id, unit_id)`; soma validada em transação (RN-2) |
| `coproperty_management` | `management_company_id`, `coproperty_id`, `status` (PENDING_ONBOARDING, ACTIVE, SUSPENDED, TRANSFERRING, TERMINATED), `started_at`, `ended_at` | não | ambos | `unique(management_company_id, coproperty_id)` ativo; estados de `modulo-empresa-administradora.md` |
| `jurisdiction_rule` | `country_code char(2)`, `rule_key text`, `rule_value jsonb`, `source_ref text`, `valid_from date` | não | global (sem tenant) | `unique(country_code, rule_key, valid_from)`; cada linha exige `source_ref` (regra de `README.md` "Jurisdição") |

Índice: `(coproperty_id, unit_code)` (já coberto pela unicidade) e `(coproperty_id, unit_id)` em `unit_membership`.

Evidência de pontos de partida: `reservations.unit_id` é texto livre sem FK (`apps/api/src/modules/operations/handlers.ts:166,182-195`; fixture `apps/api/src/modules/operations/handlers.ts:253`, valor `"1204"`). Quando M1 existir, o campo precisa virar FK para `unit.id` (migração planejada; decisão de escopo em Q-6; registrado em M1-2).

### 5.1 Fontes de pendência de uma pessoa (D-M1-3, M1-8)

Consulta única: `apps/api/src/modules/directorio/person-blockers.ts`. Cada código abaixo é um `reasons[].code` da resposta 409. Módulo que cria tabela com dívida, pedido aberto ou custódia de pessoa ou unidade acrescenta a linha aqui, na consulta e em T-12.

Regras comuns:

| ID | Regra |
| --- | --- |
| PEND-R1 | Estado conta como aberto se não for terminal (sem transição de saída). Estado desconhecido bloqueia. |
| PEND-R2 | Item da unidade conta se a data for até o dia em que a pessoa saiu daquela unidade (`unit_membership.valid_to`). Item posterior é do ocupante seguinte. A comparação usa o dia UTC menos 1, para errar a favor do bloqueio. |
| PEND-R3 | Falha fechada: item sem unidade e sem solicitante bloqueia qualquer pessoa da copropiedad. |
| PEND-R4 | Falha fechada: se a pessoa não tem login vinculado, item sem unidade aberto por login que não está vinculado a outra `person` e não tem só papel operacional (administração, consejo, equipe, portería) bloqueia. |
| PEND-R5 | Pessoa sem nenhum `unit_membership` bloqueia: sem unidade não há como conferir a cartera. |

Vínculo (erro `person_link_active`):

| Código | Tabela.coluna | Condição que bloqueia |
| --- | --- | --- |
| `unit_link_active` | `unit_membership.person_id`, `valid_to` | `valid_to` nulo, futuro, de hoje ou de ontem (dia UTC) |
| `unit_history_missing` | `unit_membership.person_id` | nenhuma linha (PEND-R5) |
| `operational_role_active` | `memberships.user_id`, `roles` | algum papel fora de `residente` e `copropietario` |
| `staff_active` | `staff_members.user_id`, `active` | `active = true` |
| `invitation_pending` | `membership_invitation.email`, `status`, `expires_at` | convite `pending` e não vencido para o e-mail da pessoa |

Pendência (erro `person_has_pendencies`):

| Código | Tabela.coluna | Atribuição | Condição que bloqueia |
| --- | --- | --- | --- |
| `charge_outstanding` | `billing_charge.unit_id`, `status`, `amount_minor`, `period`, `created_at`; `payment_allocation.charge_id`, `kind`, `amount_minor` | unidade, por `period` ou `created_at`, o que vier antes | não `void` e: `open`, ou valor maior que pagamentos menos reversões |
| `payment_pending` | `payment_intents.unit_id`, `created_by_user_id`, `status` | unidade ou login | `pending` |
| `credit_balance` | `payment_settlement.unapplied_minor`, `status` (unidade e login via `payment_intents`) | unidade ou login | saldo a favor maior que 0 e não `reversed` |
| `coexistence_case_open` | `convivencia_case.affected_unit_id`, `status` | unidade, sem corte de data (`opened_at` não é a data do fato) | diferente de `closed` |
| `fine_unverified` | `convivencia_sanction.kind` (via `convivencia_case`) | unidade, sem corte de data | `multa` em caso `closed` não arquivado. Falha fechada: nada liga a multa a um `billing_charge`, então o pagamento não é comprovável |
| `pqrs_open` | `pqrs.unit_id`, `requester_user_id`, `status`, `received_at` | unidade ou login; PEND-R3 e PEND-R4 | diferente de `closed` |
| `support_ticket_open` | `sac_ticket.requester_user_id`, `status` | login; PEND-R3 e PEND-R4 | diferente de `cerrado` (`resuelto` pode reabrir) |
| `reservation_active` | `reservation.unit_id`, `booked_by_user_id`, `status`, `ends_at` | login ou unidade. Sem data de criação: reserva da unidade conta, salvo se feita por login vinculado a outra pessoa | `pending` ou `confirmed` que não terminou |
| `move_open` | `move_request.unit_id`, `requested_by`, `status`, `created_at` | unidade ou login | fora de `rejected`, `completed`, `cancelled`, mesmo com a janela vencida |
| `visit_open` | `visits.unit_id`, `host_user_id`, `status`, `valid_to` | unidade ou login | `checked_in`, ou `planned` com janela não vencida |
| `parcel_undelivered` | `parcel.unit_id`, `recipient_unit`, `status`, `received_at` | unidade. Sem `unit_id`, conta, salvo se o rótulo for o código de uma unidade que a pessoa nunca teve | fora de `delivered` e `returned` |
| `asset_custody` | `assets.responsible_staff_id` (guarda `person.id`), `status` | pessoa | diferente de `decommissioned` |
| `signature_pending` | `sign_signer.person_id`, `status`; `sign_envelope.status`, `expires_at` | `person.id` ou login | assinatura pendente em envelope aberto e não vencido |
| `approval_pending` | `approval_request.owner_person_id`, `status` | `person.id` ou login | `pending` |
| `task_open` | `work_task.assignee_user_id`, `status` | login | diferente de `done` |

Fontes avaliadas que não bloqueiam:

| Fonte | Motivo |
| --- | --- |
| Acordo de pagamento, empréstimo, depósito de reserva | sem tabela no schema (busca em `schema.ts` e nas migrations, 2026-12-18) |
| `assembly_vote`, `poll_vote`, `approval_vote`, `recording_consent`, `contact_preference`, `intranet_event_rsvp` | registro de ato já ocorrido ou preferência |
| `visitor_log` | registro da portería sem vínculo com a pessoa; nem toda linha recebe saída |
| `security_alert` | aviso emitido; nenhuma rota grava `resolved_at` |
| `wifi_credential`, `push_subscription`, `walkie_channel_member` | acesso da conta de login, que não é alterada |
| `wifi_event_credential` | derivada de `reservation`, já coberta |
| `fraud_hold`, `gaos_approval_requests`, `insurance_*`, `obligation`, `contracts`, `security_incident` | obrigação da copropiedad ou de quem a opera |
| `memberships` só com `residente` ou `copropietario` | acesso do login; nenhuma rota o encerra hoje. Pendência aberta em [decisão](../../decisoes/2026-12-18-m1-anonimizacao-pessoa.md) |

### 5.2 Dependências de `person.user_id`

Efeito de anular o vínculo: o login deixa de resolver esta `person`. Como a pessoa já não tem unidade vigente, as leituras abaixo já não devolviam unidade para ela.

| Consumidor | Uso |
| --- | --- |
| `cartera/handlers.ts` (`unitsOfUser`), `directorio/service.ts` (`unitIdsOfUserIn`), `moves/store.ts`, `polls/store.ts` | unidades vigentes do login |
| `livekit/handlers.ts`, `livekit/assembly-access.ts` | acesso do residente a chamadas e assembleia |
| `events/notification-consumer.ts`, `communications/store.ts` | destinatários e preferências de contato |
| `patrimonio/service.ts` (`assertActiveResponsible`) | responsável de bem; coberto por `asset_custody` |
| `tenant/invitations.ts` (aceite) | religa a `person` pelo e-mail quando `user_id` é nulo. Anular o e-mail na mesma escrita impede que um convite antigo religue o cadastro |

Reimportar a mesma pessoa com o documento real cria outra `person`: a linha antiga guarda `ANON-<id>`.

## 6. API e contratos

Rotas **existentes** (`apps/api/src/app.ts:439-449`; handlers em `apps/api/src/modules/directorio/handlers.ts`), exceto o export de directorio e as regras marcadas como pendentes de implementação (M1-7). `packages/contracts/src/directorio.ts` já tem os schemas de unidad (`unitSchema`) e de persona (`personSchema`, `personCreateBodySchema`). Cabeçalho `X-Coproperty-Id` obrigatório (`apps/api/src/tenant/guard.ts:17-19`). `country_code` vem da copropiedad no contexto; não é parâmetro livre do cliente.

| Método | Rota | Papel | Sucesso | Erros |
| --- | --- | --- | --- | --- |
| GET | `/v1/units` | admin_ph, director, consejo, staff (existe); copropietario (própria): `spec-only`, hoje 403 `forbiddenRole` (M1-9) | 200 lista paginada | 401 `unauthenticated`; 403 `forbiddenCoproperty` ou `forbiddenRole` |
| POST | `/v1/units` | admin_ph, director | 201 | 400 validação; 403; 409 `unit_code` duplicado (RN-1) |
| PATCH | `/v1/units/:id` | admin_ph, director | 200 | 404; 409 se coeficiente muda sem nova versão (RN-3) |
| GET | `/v1/persons` | admin_ph; director e consejo com campos reduzidos | 200 | 403 |
| POST | `/v1/persons` | admin_ph | 201 | 400; 409 documento duplicado |
| POST | `/v1/persons/:id/anonymize` | admin_ph | 200 com a `person` anonimizada; repetir devolve 200 sem gravar | 400 id inválido; 403; 404 `person_not_found`; 409 `person_link_active` ou `person_has_pendencies`, com `reasons[]` (`code`, `kind`, `message` em es-CO, `count`), sem alterar nada (seção 5.1) |
| GET | `/v1/coefficients/current` | admin_ph, director, consejo (existe); copropietario (própria): `spec-only`, hoje 403 (M1-9) | 200 com soma e versão | 404 sem versão publicada |
| POST | `/v1/coefficients/versions` | admin_ph | 201 draft | 422 soma ≠ 100 % (RN-2, D-M1-4; hoje só o publish valida, M1-7) |
| POST | `/v1/coefficients/versions/:id/publish` | admin_ph | 200 | 409 já publicada; 409 `versionOrderInvalid` (vigência anterior ou igual à versão em vigor, RN-3); 422 soma inválida |
| POST | `/v1/onboarding/imports` | admin_ph | 202 com `import_id` | 400 formato; 422 relatório por linha (RN-5); 409 `Idempotency-Key` repetida com corpo diferente |

Export de directorio: D-6 está `aceita` (administrador e consejo exportam, com log de auditoria), mas a rota ainda não existe no repo (`spec-only`; backlog M1-6).

Padrão de erro: `errorResponse(...)` em es-CO (`apps/api/src/tenant/errors.ts`). Import de arquivo usa `Idempotency-Key` header (planejado).

## 7. Integrações e eventos

Eventos **planejados**, gravados no outbox na mesma transação (ADR-020, `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:19`):

- `directory.unit.created`, `directory.unit.updated`
- `directory.coefficient_version.published`
- `directory.import.completed`

Consumidores planejados: M10 (snapshot de coeficiente), M8 (cargos por unidad), M2 (vínculo persona-usuário). Nomenclatura de eventos ainda não tem convenção no repo para este domínio (Q-4). Não há evento de "unidad creada" em `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`.

Integração com legado (Excel, Siigo, ERP) é parte de M13 e U32/U36; M1 só fornece o formato de import (ver Escopo, Não entra).

## 8. Requisitos não funcionais

- **Isolamento.** RLS em todas as tabelas de copropiedad; `SET LOCAL app.coproperty_id` antes de qualquer consulta (ADR-001; `apps/api/src/tenant/rls.ts:31-46`). Fail closed sem contexto.
- **Jurisdição: específico da Colômbia (`CO`).** Regra de coeficiente com soma 100 % e vigencia (Ley 675, fonte da regra em `auditoria-individual-modulos-personas.md:40`); `document_type` com valores colombianos (cédula de ciudadanía, NIT); moeda COP; fuso `America/Bogota`; locale es-CO; autoridade de dados e prazos de retención colombianos (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, Q-3). Ley 2300 e DIAN não se aplicam ao directorio de M1; ficam com os módulos que os usam.
- **Jurisdição: reaproveitável em outro país.** RLS por `coproperty_id`, outbox de eventos, versionamento imutável de coeficiente, import atômico com relatório por linha, estados de `coproperty_management` e o modelo de unidad, persona e vínculo. Trocar só `jurisdiction_rule` (soma, documentos, moeda, fuso, locale) e as listas de `document_type` por `country_code`.
- **Regra por país, não constante.** Nenhum `if (country === 'CO')` no código de M1. Meta (M1-7): a validação de soma lê `jurisdiction_rule` por `country_code`. Hoje o código compara com 100 fixo (`service.ts:376-381`) e não lê `jurisdiction_rule`; `CO` seria a única linha. Expansão para outro país exige ADR própria e revisão de gates legais do país (`docs/specs/modulos/README.md`, seção Jurisdição).
- **Residência de dados e transferência internacional.** Dados de residentes de outros países: `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país antes de cada expansão (Q-9).
- **Desempenho.** Import de até 1.000 unidades em lote com transação única; tempo alvo a propor pelo CTO (Q-7). Não é regra jurídica nem tem fonte no repo.
- **Retenção de dados pessoais.** Sem expurgo automático e sem apagar linha. Quem saiu e não tem pendência é anonimizado por ação de admin_ph com auditoria; quem tem vínculo ou pendência mantém o cadastro completo (D-M1-3, decisão do dono de 2026-12-18, [registro](../../decisoes/2026-12-18-m1-anonimizacao-pessoa.md)). Base legal (Ley 1581): confirmar con asesor legal (Q-3). O comentário `[PENDENTE-ASESOR] Q-3` em `apps/api/src/db/schema.ts` pertence ao bloco de convites de M2. Fonte da pergunta: `docs/programa/gates/cluster-hardware-movel-integraciones.md:215`.
- **Auditoria.** Toda escritura registra ator, data e valor anterior (RN-7).
- **Idioma.** Mensagens de erro e UI em es-CO (`apps/web/src/locales/es-CO.ts`; `debate-cto.md:130`).
- **Segurança.** Pentest antes de cliente acima de 500 unidades (`debate-critic.md:250-258`).

## 9. Estado real no repo (evidência)

| Item | Estado | Evidência |
| --- | --- | --- |
| Tabelas `unit`, `person`, `unit_membership`, `coefficient_*`, `jurisdiction_rule` | presente en schema y migraciones (`0003`) | `apps/api/src/db/schema.ts:259` (`units`), `:299` (`persons`), `:586` (`unitMemberships`), `:618` (`coefficientVersions`), `:642` (`coefficientValues`), `:676` (`copropertyManagements`), `:733` (`jurisdictionRules`) |
| `country_code` em `coproperties` | presente | `apps/api/src/db/schema.ts:100` |
| RLS por `coproperty_id` em tabelas de tenant | parcial (`jurisdiction_rule` só SELECT, sem RLS; inventário em `apps/api/src/tenant/rls-inventory.test.ts`) | `apps/api/db/migrations/0001_tenant_rls.sql:1-11`, `0003_m1_directorio_e0.sql`, `0009_wompi_events_rls_deny.sql` |
| Papéis de M1 | parcial | `apps/api/src/auth/roles.ts:6-20` |
| Guarda de tenant e contexto de RLS | parcial | `apps/api/src/tenant/guard.ts:10-59`; `apps/api/src/tenant/rls.ts:31-46` |
| Teste de isolamento de coproperties e memberships | parcial | `apps/api/src/tenant/tenant-rls.test.ts:40-78` |
| Teste de isolamento de unidad (T-1) | presente | `apps/api/src/tenant/m1-directorio-rls.test.ts` |
| Job CI de RLS | parcial | `.github/workflows/ci.yml:63` (job `tenant-rls`) |
| Rotas de unidad, persona, onboarding, coeficiente | parcial | GET/POST/PATCH `/v1/units`, GET/POST `/v1/persons` e `POST /v1/onboarding/imports` (CSV de unidades, atômico, 422 por linha) em `apps/api/src/modules/directorio/` (só admin_ph; sem Excel, sem `Idempotency-Key`, sem 202/`import_id`). Desde 2026-12-14 (#302): `?dry_run=true` planeja sem gravar; o CSV aceita proprietários, residentes e coeficientes (pessoa + vínculo + versão de coeficiente em rascunho). |
| Anonimização de persona (M1-8) | presente na API; sem tela | `apps/api/src/modules/directorio/service.ts` (`anonymizePerson`), `person-blockers.ts`; rota em `apps/api/src/app.ts` |
| Status "desactivado" ou "se mudó" de persona | ausente | `person` não tem coluna de status; a saída é só `unit_membership.valid_to`, e nenhuma rota o grava (M1-10) |
| Schema de contrato de unidad | presente | `packages/contracts/src/directorio.ts` |
| Páginas web de directorio | presente | `apps/web/src/features/directorio/pages/` (Unidades, Personas, Coeficientes, Importar, Configuracion) |
| Leitura por copropietario (US-4) | ausente | `handlers.ts:90-97` devolve `forbiddenRole` a copropietario |
| Vínculo persona-unidad (rota de `unit_membership`) | ausente | sem rota em `app.ts:439-449` (existem GET e POST de `/v1/units` e `/v1/persons`; falta só o vínculo `unit_membership`) |
| Rótulo de interface "Unidad" | parcial | `apps/web/src/locales/es-CO.ts:97` |
| `unit_id` em reservas | fixture | `apps/api/src/modules/operations/handlers.ts:166,182-195`; `apps/api/src/modules/operations/handlers.ts:253` |
| Membros de teste por papel | fixture | `apps/api/src/tenant/dev-store.ts:14-51` |

## 10. Testes

Estado dos testes: T-1 a T-6 e T-12 existem (evidência na coluna Estado); T-7 a T-11 e T-13 a T-15 são `spec-only` e hoje falhariam ou não existem, porque o código correspondente falta (M1-7, M1-9, M1-10).

| ID | Tipo | Cenário | Cobre | Estado |
| --- | --- | --- | --- | --- |
| T-1 | integração Postgres (CI `tenant-rls`) | Usuário de coproperty A não lê nem grava `unit` de coproperty B | RLS (isolamento) | existe: `apps/api/src/tenant/m1-directorio-rls.test.ts` |
| T-2 | integração | Soma de coeficientes ≠ 100 % é rejeitada em publish (422) e o draft permanece | RN-2, US-3 | existe: `apps/api/src/modules/directorio/service.test.ts:280` |
| T-3 | integração | Import com uma linha inválida não grava nenhuma linha | RN-5, US-2 | existe: `service.test.ts:135` |
| T-4 | integração | Residente recebe 403 em POST `/v1/units`; porteria recebe 403 em criar e editar; director e admin_ph criam | Matriz de permissões | existe em parte: `handlers.test.ts:54`, `read-roles.test.ts:69,78`; caso director criar é `spec-only` |
| T-5 | integração | Publicar nova versão de coeficiente não altera valores da versão anterior | RN-3 | existe: `service.test.ts:236` |
| T-6 | unidade | `unit_code` duplicado na mesma copropiedad retorna 409; em copropiedad distinta, aceita | RN-1 | existe: `service.test.ts:88,94` |
| T-7 | integração | Copropietario lê apenas a própria unidad e o coeficiente dela; outra unidad retorna 403/404. Hoje falha: `readContext` devolve 403 a copropietario | US-4, RN-4 | spec-only (M1-9) |
| T-8 | unidade | Hoje: publish com soma ≠ 100 falha com 422 `coefficientSumInvalid` usando 100 fixo. Meta (M1-7): a soma lê `jurisdiction_rule` por `country_code`; sem linha para o país, publish falha fechado (422) | Jurisdição | parte 1 existe (`service.test.ts:280`); parte meta `spec-only` |
| T-9 | integração | Soma 99,999999 e 100,000001 rejeitadas com tolerância padrão 0 (D-M1-1); soma exata 100 em ordem diferente de valores é aceita | RN-2 | spec-only (M1-7) |
| T-10 | integração | Coeficiente 0 em `POST /v1/coefficients/versions` retorna 422 `coefficientZeroInvalid` e não grava draft; inserção direta com `value = 0` falha no CHECK `value > 0` do banco (D-M1-2) | RN-2 | spec-only (M1-7) |
| T-11 | integração | `POST /v1/coefficients/versions` com soma ≠ 100 % retorna 422 `coefficientSumInvalid` e não grava draft (D-M1-4); com soma 100 retorna 201 | RN-2, US-3 | spec-only (M1-7) |
| T-12 | integração | Rota de anonimização (M1-8). 200 com efeito na linha, uma auditoria com ator e sem dado pessoal, login e `memberships` intactos. 409 sem alteração nem auditoria, um caso por código da seção 5.1. Itens encerrados ou do ocupante seguinte não bloqueiam. Corrida: cobrança ou ticket ainda sem commit faz a chamada esperar e recusar. Director, consejo, residente e copropietario recebem 403; pessoa de outra copropiedad, 404 | NFR retenção, RN-7, D-M1-3 | existe: `apps/api/src/modules/directorio/anonymize-person.test.ts` |
| T-13 | integração | Residente não é titular: vínculo `role=residente` não conta como copropietario vigente; segundo copropietario vigente na mesma unidad é rejeitado (RN-4, US-5) | RN-4, US-5 | spec-only (M1-10) |
| T-14 | integração | Admin com N copropiedades vinculadas (`coproperty_management` ACTIVE) acessa cada uma por `X-Coproperty-Id` e recebe 403 `forbiddenCoproperty` em copropiedad sem vínculo; conta como 1 licença L1 (RN-6, US-6) | RN-6, US-6 | spec-only (M1-10) |
| T-15 | integração | RN-7: toda escritura de unidad ou coeficiente grava auditoria com `actor_user_id`, `coproperty_id` e versão anterior. RN-8: a leitura de `/v1/coefficients/current` devolve `version` e valores imutáveis após nova publicação, base do snapshot de M10 | RN-7, RN-8 | spec-only (M1-6, M1-11) |

Testes de contrato de rota (OpenAPI) só depois de M1-2.

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem principal: `docs/programa/debates/debate-cpo.md`, `debate-cfo.md`, `debate-ccs.md`, `debate-critic.md`, `debate-cto.md`, `debate-legal.md`, `docs/programa/playbook-onboarding-cliente.md`.

| Papel | Posição sobre M1 | Consequência |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | D-1 a D-7 aceitas ou delegadas (ver seção de decisões) |
| CTO | Isolamento via RLS com `SET LOCAL` (ADR-001); jobs com conexão dedicada; spike de fuga cross-tenant em CI (`debate-cto.md:11-39`). | T-1, M1-1, M1-5 |
| SD | Contexto `tenant` e agregado de unidad com dono único; sem duas fontes de verdade (`debate-sd.md:22-27`). | Modelo de dados com `coproperty_id` como dono |
| SA | Fluxo de onboarding L1 → L2 → unidades, com playbook (`debate-sa.md:40`). | Backlog M1-2 e M1-4 |
| DP | Sem impacto direto. Dados pessoais de copropietarios exigem retenção definida (Q-3) e residência de dados por país (Q-9). | Q-3, Q-9 com asesor |
| CPO | M1 é P0 da demo; UX-D1 < 10 min; copropietario não é residente (`debate-cpo.md:42,64,182,323,335,349`). | US-4, US-5, RN-4, M1-4 |
| CFO | Coeficiente versionado com fecha de vigencia; recalcular sem histórico gera actas impugnáveis (`debate-cfo.md:34`). | RN-3, D-4, M1-3 |
| COO | Sem decisão específica de M1; M1 aparece em listas de docs de operação. | Sem impacto adicional |
| CMO | Sem impacto de copy de M1 hoje. | Sem impacto |
| CHRO | Sem impacto direto. Directorio unificado de RH é outro contexto. | Sem impacto |
| CCO | Directorio B2B (M28) é distinto de M1; diretório sem verificação vira phishing (`debate-cco.md:29,89,256,331`). Homônimo gera risco de confusão. | D-5 |
| CCS | Uma cuenta L1 com N copropiedades; piloto único; import de M1 em D0–D7; Company Admin sem auditoria de export é vetor de fuga (`debate-ccs.md:85-135`). | RN-6, RN-7, D-6, US-6 |
| CSO | Sem menção a M1 em `debate-cso.md`. [INFERÊNCIA] Persona (documento, e-mail, teléfono) é PII: acesso por papel e auditoria (RN-7, M2). | Q-3 (retención) e M2 |
| Legal | Votação sem coeficiente válido gera acta impugnável; checklist por tipo; sem certificação falsa (`debate-legal.md:102,115,213`). | RN-2, RN-4, Q-2 |
| Crítico | E0 GO especificação/ADR; GO condicionado para código; R7-H1 a H3; mitigação de cache com prefixo `{coproperty_id}:`; pentest antes de cliente acima de 500 unidades (`debate-critic.md:32,250-258,324`). | C-1 a C-3 |

Conflitos de fonte e decisões (D-<n>). As linhas D-M1-n nasceram da rodada de 2026-12-11, por ordem do CEO de decidir as questões abertas sem bloquear; não são parecer jurídico:

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | G-TENANT: `en progreso` na linha de estado e `abierto` na tabela de 2026-12-08. Estado canônico para liberar M1-1 e M1-5. | `critico-consolidado.md:21`; `:327` | `aceita` (CEO, 2026-12-10): `en progreso`; superada em 2026-12-11: `cumplido` por ADR-036 (`docs/programa/gates/decisoes-autonomas.md:19`) |
| D-2 | Gate de coeficiente: o texto anterior usava G-LEGAL-OPS, que não cobre coeficientes nem quórum. | `cluster-juridico-privacidade.md:26` | `pendente asesor` · **Delegada 2026-12-10:** coeficiente ligado ao G-LEGAL-ASM, não ao G-LEGAL-OPS (atribuição de gate, não conclusão jurídica) ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-3 | Tolerância de soma de coeficientes e tratamento de unidad com coeficiente zero. Sem fonte. | Sem fonte (Q-2) | `pendente asesor` · **Delegada 2026-12-10:** tolerância parametrizável por copropriedade com padrão 0 (exato); coeficiente zero rejeitado até orientação; segue `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-4 | Versionamento de coeficiente com vigencia entra em E0 ou depois. | `debate-cfo.md:34`; `catalogo-modulos.md:27` | `aceita` (CEO, 2026-12-10): vigência por data entra agora (E0) |
| D-5 | Homônimo "Directorio": M1 e M28. Nome de produto. | `catalogo-modulos.md:27`, `:65` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10, bloco 1): nome novo do M1 = "Unidades y personas" |
| D-6 | Export de directorio por Company Admin: quem pode e com que auditoria. | `debate-ccs.md:135` | `aceita` (CEO, 2026-12-10): administrador e consejo exportam, com registro em log de auditoria |
| D-M1-1 | Tolerância de soma de coeficientes: padrão 0 (soma exata 100 %). Hoje o valor 0 é o comportamento do código: `apps/api/src/modules/directorio/service.ts:376-381` compara com 100 fixo em SQL e nada lê `jurisdiction_rule`. A leitura por `country_code` e o parâmetro por copropiedad (`coefficient_sum_tolerance`) são meta de M1-7. Escolha mais conservadora: rejeita mais; reversível. | Q-2; D-3 (delegada 2026-12-10) | `provisório, confirmar com CPO` (rodada 2026-12-11; decisão de produto) e, para o efeito jurídico, confirmar com asesor legal. Não é parecer jurídico |
| D-M1-2 | Coeficiente zero rejeitado, em duas camadas: (a) validação no handler de `POST /v1/coefficients/versions` com 422 e código `coefficientZeroInvalid` (novo, es-CO em `errors.ts`); (b) CHECK `value > 0` em nova migração que substitui o `value >= 0` da migration `0003` (ver M1-7). Hoje zero é aceito em todas as camadas. Reversível: voltar ao CHECK `>= 0`. | Q-2; D-3 | `provisório, confirmar con asesor legal` (rodada 2026-12-11). Não é parecer jurídico |
| D-M1-3 | Dados pessoais de `person`: quem saiu e não tem pendência com o condomínio é anonimizado; quem tem vínculo ou qualquer pendência mantém o cadastro completo e inalterado. Nada é apagado. Anonimizar troca `full_name` por "Persona anonimizada" e `document_number` por `ANON-<id>`, e anula `email`, `phone` e `user_id`; a conta de login não muda. Só por rota de admin_ph com auditoria, sem job automático. Pendência não atribuível com segurança bloqueia (seção 5.1). Prazo por `country_code` entra em `jurisdiction_rule` (`person_retention`) se o asesor fixar um. | [Decisão do dono, 2026-12-18](../../decisoes/2026-12-18-m1-anonimizacao-pessoa.md); Q-3 | `aceita` (dono, 2026-12-18); base legal (Ley 1581) `provisório, confirmar con asesor legal`. Não é parecer jurídico |
| D-M1-4 | `POST /v1/coefficients/versions` valida a soma na criação (422 `coefficientSumInvalid`, sem gravar draft), além do publish. Impacto na UI: `CoeficientesPage` não pode mais salvar rascunho parcial; o rascunho só existe com todas as unidades somando 100 %. Edição incremental passa a ser feita no cliente antes do envio. Reversível: remover a checagem na criação. Hoje o código não valida (`service.ts:281`). | RN-2; gap de `backlog-goal-2026-12-10.tsv` (linha M1) | `provisório, confirmar com CPO` (rodada 2026-12-11; decisão de produto) |
| D-7 | Brasil (`BR`) fora do sistema (D-O1); nenhuma regra ou dado brasileiro entra no módulo. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Bloqueia |
| --- | --- | --- | --- |
| Q-1 | Estado canônico de G-TENANT para liberar M1-1 (D-1) | CEO | M1-1, M1-5 |
| Q-2 | Regra jurídica de coeficiente: tolerância de soma, unidade de coeficiente zero, efeito de coeficiente no voto e no quórum virtual. Decidido provisório em D-M1-1 e D-M1-2 (2026-12-11); efeito no voto e no quórum virtual segue com M10 D-2. Confirmar con asesor legal. | Asesor CO + Legal | Não bloqueia M1-3; ajuste de parâmetro se o asesor divergir |
| Q-3 | Retención de dados pessoais de copropietarios e residentes. O dono decidiu o comportamento em 2026-12-18 (D-M1-3, [registro](../../decisoes/2026-12-18-m1-anonimizacao-pessoa.md)): anonimizar quem saiu sem pendência, inclusive o nome; conservar completo quem tem pendência. Em aberto para o asesor: base legal na Ley 1581, prazo máximo de conservação e alcance sobre os demais registros que citam a pessoa. | Asesor CO + DP | Não bloqueia `person` em produção |
| Q-4 | Convenção de nomes de eventos de directorio e prefixo de cache (`{coproperty_id}:`) | CTO | M1-1, eventos |
| Q-5 | Escopo de `director` (leitura ou escrita) e de consejo (leitura) no directorio | CPO + M2 | Matriz de permissões; resolvido (CPO): [DC-2](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md); engenharia aplica |
| Q-6 | Migração de `reservations.unit_id` para FK | SD | M1-2 |
| Q-7 | Tempo alvo de import de 1.000 unidades | CTO | M1-4 (NFR) |
| Q-8 | Export de directorio por Company Admin: quem pode e com que auditoria (D-6) | CEO + Legal | Rota de export (não planejada) |
| Q-9 | Residência de dados e transferência internacional de dados de residentes, por país de expansão (LatAm, exceto Brasil, fora do sistema D-O1). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país | Asesor por país + DP | Expansão para cada país; não bloqueia CO |

## 13. Riscos e dependências (máx 5)

1. **Coeficiente errado em acta.** Soma fora de 100 % ou versão sobrescrita gera acta impugnável. Mitigação: RN-2, RN-3, T-2, T-5. Depende de Q-2.
2. **Fuga cross-tenant em unidad.** Tabela nova sem RLS vaza dados de outra copropiedad. Mitigação: T-1 em CI; G-TENANT fechado. Depende de D-1.
3. **Homônimo M1/M28.** Confusão de produto e de sinal de verificação. Mitigação: D-5.
4. **Import parcial.** Linhas gravadas sem as demais corrompem o inventário. Mitigação: RN-5, T-3.
5. **Regra de país vazando para código.** Constante `CO` no código de validação impede expansão. Mitigação: `jurisdiction_rule` por `country_code` (T-8); revisão de PR contra constante de país.

## 14. Fora de escopo

Itens fora do sistema GestiaPH. Não são recorte de fase deste módulo.

- Brasil (`BR`) fora do sistema (D-O1): nenhuma regra, integração, dado ou campo brasileiro. Dono: CEO. Estado: `aceita` (D-7).
- Parecer jurídico sobre coeficiente (tolerância, unidade de coeficiente zero, efeito no voto): não é produto de software; respondido pelo asesor CO. Dono: asesor CO. Estado: `provisório, confirmar con asesor legal` (D-2; D-M1-1 a D-M1-4).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-1): usuário da copropiedad A não lê nem grava `unit`/`person`/`coefficient_*` de B; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas.
- [ ] Cross-role 403 (T-4): residente recebe 403 `forbidden_role` em `POST /v1/units` e porteria em criar/editar unidade; só `admin_ph`/`director` escrevem (US-1).
- [ ] US-1/RN-1/T-6: `unit_code` duplicado na mesma copropiedad retorna 409; o mesmo código em outra copropiedad é aceito.
- [ ] US-3/RN-2/T-2,T-9,T-11: publish com soma de coeficientes ≠100% (incl. 99,999999) retorna 422 e não grava draft; soma exata publica.
- [ ] RN-3/T-5: nova versão de coeficiente não altera valores da versão anterior (imutável para actas de M10; RN-8/T-15 expõe `version_id` vigente).
- [ ] US-2/RN-5/T-3: import CSV/Excel com uma linha inválida é atômico — nenhuma linha gravada e relatório de erros por linha em es-CO.
- [ ] US-4/US-5/RN-4/T-7,T-13: copropietario lê só a própria unidad e seu coeficiente; residente não conta como titular nem autoriza visitas/vota.
- [ ] US-6/RN-6/T-14: administradora com N copropiedades `ACTIVE` acessa cada uma por `X-Coproperty-Id` e recebe 403 `forbiddenCoproperty` sem vínculo; RN-7/T-15: toda escrita grava auditoria com ator e versão anterior.
- [ ] Seed demo es-CO: «Conjunto Residencial Los Arrayanes» (Bogotá) com torres A/B, unidades `A-101`…`B-502`, parqueaderos/depósitos, coeficientes somando 100%, copropietario e residente distintos na mesma unidad e uma segunda copropiedad para o teste cross-tenant.
- [ ] docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código; contestação de coeficiente só via SAC/PQRS (D21), sem canal paralelo de correção.

## 15. Backlog (IDs `M1-<n>`)

| ID | Item | Épica | Dependência de gate | Depende de |
| --- | --- | --- | --- | --- |
| M1-1 | Tabelas planejadas (`unit`, `person`, `unit_membership`, `coefficient_*`, `coproperty_management`, `jurisdiction_rule`) com RLS; `country_code` em `coproperties` e nas entidades de regra | E0 | G-TENANT fechado (D-1) | Q-4 |
| M1-2 | Rotas `/v1/units` e `/v1/persons`; FK de `reservations.unit_id` (Q-6) | E0 | G-TENANT | M1-1; M2 para papéis |
| M1-3 | Versões de coeficiente com soma validada por `jurisdiction_rule` e publicação imutável | E0 | D-M1-1, D-M1-2 (provisórios), D-4 | M1-1 |
| M1-4 | Onboarding em conjunto e import CSV/Excel atômico | E0 | G-STAGING (UX-D1) | M1-2, M1-3 |
| M1-5 | Teste cross-tenant de unidad no job `tenant-rls` (T-1) | E0 | G-TENANT | M1-1 |
| M1-6 | Auditoria de escritura (RN-7) e export de directorio (D-6) | E0 | D-6 e M2 | M1-2 |
| M1-7 | Soma validada na criação de versão (422 `coefficientSumInvalid`, D-M1-4; impacto em `CoeficientesPage`); rejeição de coeficiente zero (422 `coefficientZeroInvalid`, validação no handler e nova migração com CHECK `value > 0`, D-M1-2); tolerância e soma lidas de `jurisdiction_rule` por `country_code` (D-M1-1); testes T-8 a T-11 | E0 | D-M1-1, D-M1-2, D-M1-4 | M1-3 |
| M1-8 | Rota de anonimização de `person` (admin_ph, auditoria, sem job automático, recusa 409 com vínculo ou pendência; D-M1-3); teste T-12. Estado: implementada na API; sem tela no portal | E0 | D-M1-3 e M2 | M1-6 |
| M1-9 | Leitura por copropietario da própria unidad e do coeficiente dela (US-4); alinhar matriz de `accountant` com o CPO; teste T-7 | E0 | Q-5 (DC-2) | M1-2, M2 |
| M1-10 | Rota de vínculo persona-unidad sobre `unit_membership` (RN-4, US-5) e prova de N copropiedades por conta L1 (RN-6, US-6); testes T-13 e T-14 | E0 | G-TENANT cumplido | M1-2 |
| M1-11 | Contrato de leitura da versão vigente para o snapshot de M10 (RN-8, alinhado a M10 D-2); teste T-15 | E0 | M10 D-2 | M1-3 |

Ordem: M1-1 → M1-2 → M1-3 → M1-4; M1-5 em paralelo com M1-1; M1-6 depois de M2. M10-4 depende de M1 implementado (`M10-asambleas.md`).

Links relativos usados neste arquivo: `../../product/modulo-empresa-administradora.md`, `../../programa/catalogo-modulos.md`, `../../programa/critico-consolidado.md`, `../../programa/debates/debate-cpo.md`, `../../programa/debates/debate-cfo.md`, `../../programa/debates/debate-ccs.md`, `../../programa/debates/debate-critic.md`, `../../programa/debates/debate-cto.md`, `../../programa/debates/debate-legal.md`, `../../programa/playbook-onboarding-cliente.md`, `../../programa/gates/cluster-juridico-privacidade.md`, `../../programa/gates/cluster-hardware-movel-integraciones.md`, `../../programa/auditoria-individual-modulos-personas.md`, `../../programa/acta-tipo-traspaso-administradora.md`, `../../architecture/adr/ADR-001-multi-tenant-rls.md`, `../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md`, `../../architecture/blueprint-tenant-rls.md`, `../../engineering/plataforma-comunicaciones-notificaciones-eventos.md`, `../../product/modulo-directorio-administradoras-licenciadas.md`, `../../product/modulo-cambio-administradora.md`, `./M2-acceso-roles.md`, `./M8-cartera.md`, `./M10-asambleas.md`, `./M28-directorio-administradoras.md`, `./M31-cambio-administradora.md`, `./M13-fiscal-contabilidad.md`, `./README.md`.
