---
modulo: M10
estado: dominio
completude: 15
dono: SD
prioridade: P2
---

# M10 Asambleas (convocatoria, quórum, votación, acta): spec técnica

> **Estado auditado (2026-12-12):** `dominio` · 15% · P2 · dono SD — [índice único de módulos](../../modulos/README.md). Domínio de quórum/voto + LiveKit (`apps/api/src/modules/assembly/domain.ts`, testes em `domain.test.ts` e `assembly-vote-db.test.ts`); tabela `assembly` existe (`apps/api/src/db/schema.ts:2428`); sem rota nem tela de assembleia (G-LEGAL-ASM). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `dominio` (`apps/api/src/modules/assembly/domain.ts`, testes em `domain.test.ts` e `assembly-vote-db.test.ts`; sem rota de assembleia). Preparação: `bloqueado` (G-LEGAL-ASM sem dictamen; M1 coeficiente não implementado; M16 poderes não implementado; M34 e M36 dependem deste módulo). Dono: CEO (D-1, D-2, D-3, D-5, D-7, D-8, D-10); asesor e Legal ext. (D-4, D-6, D-11).
Evidência: domínio de quórum e voto em `apps/api/src/modules/assembly/domain.ts`, com testes em `domain.test.ts` e `assembly-vote-db.test.ts`; tabela `assembly` em `apps/api/src/db/schema.ts:2428` (as demais tabelas do M10 são planejadas, não existem); sem rota de assembleia. Há também fixtures de aprovação em memória, rotuladas como fixture (`apps/api/src/modules/domain/dev-fixtures.ts`, `:321-331`).
Jurisdição: `CO` (Colombia). Não é parecer jurídico. Toda regra de Ley 675, decretos de asamblea virtual, quórum, mayorías, plazos e identificação do votante fica `[PENDENTE-ASESOR]` até fonte verificada.
Fontes principais: [modulo-asambleas-copropiedad](../../product/modulo-asambleas-copropiedad.md), [integracion-firma-actas-rendicion-m10-m32](../../product/integracion-firma-actas-rendicion-m10-m32.md), [departamento-gobierno-asambleas](../../product/departamento-gobierno-asambleas.md), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 1. Escopo

Entra (escopo completo do módulo):
- Cadastro de assembleia (`ordinaria` ou `extraordinaria`) com modalidade `presencial`, `virtual` ou `hibrida`.
- Itens de pauta com tipo de votação (`simple`, `calificada`, `uninominal`, `lista`; ver Q-6).
- Convocatória enviada por M6 (evento `governance.assembly.convened.v1`), com plazo mínimo lido de `jurisdiction_rule`.
- Registro de presença (copropietario, residente não votante, apoderado com poder M16).
- Cálculo de quórum por coeficiente, com snapshot de versão de coeficiente vinda de M1.
- Votação por item, uma vez por unidade habilitada, com registro do `person_id` que exerceu o voto e do coeficiente.
- Fechamento de item com resultado congelado; rascunho de acta enviado a M36 para firma (proposta).
- Trilha de auditoria append-only (M34).

Não entra:
- Cálculo ou alteração de coeficiente (pertence a M1; M10 só consome).
- Declarar validade legal de assembleia, acta ou voto. GestiaPH facilita, não certifica (ver debate-legal R3).
- Votação informal ou pesquisa (M17). Sondagem sem quórum nem acta não é assembleia.
- Assinatura eletrônica (M36/GestiaPH Sign, ADR-005) e arquivo de actas (M16).
- Pagamentos ou cobrança de multas decorrentes de decisões de assembleia (M8).
- Presença física com hardware (M12) e transmissão de vídeo (fora do módulo; ver Fora de escopo).

## 2. Bloqueios

| Gate / dependência | Descrição | Estado (fonte) | Efeito em M10 | Link |
| --- | --- | --- | --- | --- |
| G-LEGAL-ASM | Disclaimers de acta/modalidade; checklist por tipo ordinária/extraordinária; dictamen do asesor CO | `abierto` (D-O3 §3: sem dossiê datado → mais restritivo; `en progreso` em [critico-consolidado.md:29](../../archive/2026-12/programa/critico-consolidado.md), `:132`) | Bloqueia GA e qualquer emissão de acta. Ver D-1 | [cluster-juridico-privacidade](../../archive/2026-12/programa/gates/cluster-juridico-privacidade.md) |
| G-LEGAL-ESIGN | Firma de acta via M36: copy Ley 527, niveles de firma, custodia Ley 1581 | `abierto` ([critico-consolidado.md:50](../../archive/2026-12/programa/critico-consolidado.md)) | Bloqueia US-7 (envio a firma) em GA | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| G-TENANT | RLS em domínio; teste de fuga cross-tenant como merge blocker | `cumplido` (etapa 1/E0.2, não é GO de produção; fonte canônica única: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md); os estados `abierto`/`en progreso` de cópias datadas em [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) estão superados) | Não bloqueia mais por si só: toda tabela de M10 nasce com RLS por `coproperty_id` + teste de fuga (etapa 2/B' segue gate de go-live) | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md), [ADR-036](../../architecture/adr/ADR-036-modelo-confianca-guc-tenant.md) |
| G-COMPLIANCE-AUDIT | Auditoria append-only, retenção Ley 1581 | `abierto` (D-O3 §3; `en progreso` em [critico-consolidado.md:79](../../archive/2026-12/programa/critico-consolidado.md) vs `abierto` em [cluster-operacao-soporte](../../archive/2026-12/programa/gates/cluster-operacao-soporte.md)) | Bloqueia M10-7 (trilha exportável) | [M34](M34-compliance.md) |
| M1 coeficiente | `coefficient_version` com `country_code`, `coefficient_value numeric(10,6)`, versão publicada imutável | modelo existe no repo (`coefficient_version`, §9); publicação de coeficiente real segue em M1 | Sem coeficiente publicado não há quórum real; M10 pode usar o modelo existente | [M1](M1-directorio.md) |
| M16 poderes | Poder de apoderado e actas versionadas | módulo planejado | Sem poder validado, apoderado não vota | [M16](M16-documentos-contratos.md) |
| M36 | `BOARD_QUORUM` e aprovação/firma de acta | fixture ([M36](M36-firma-aprobaciones.md) l.2) | Consome `quorum_met` e `acta_generated` | [M36](M36-firma-aprobaciones.md) |
| M34 | Export auditor de trilha de votação | planejado | Consome eventos de auditoria | [M34](M34-compliance.md) |
| Núcleo multi-país | `jurisdiction_rule` como dado; sem constante de país no código | proposta | Requisito de M10-1 | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |

## 3. Atores, permissões e matriz de partes

Papéis de `apps/api/src/auth/roles.ts:6-19` e RBAC de [personas-consejo-roles-rbac](../../product/personas-consejo-roles-rbac.md). Legenda: ✔ permitido; ✖ negado; ✔ própria unidade (copropietario vota só pela sua unidade; o voto é da unidade, D-3).

| Ação | presidente_consejo | consejero | secretario_consejo | tesorero_consejo | admin_ph | copropietario habilitado | residente | revisor_fiscal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Criar assembleia e itens | ✔ | ✖ | ✔ | ✖ | ✔ | ✖ | ✖ | ✖ |
| Convocar (enviar convocatória) | ✔ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Registrar presença | ✔ | ✔ | ✔ | ✖ | ✔ | ✔ própria unidad | ✖ | ✖ |
| Calcular quórum | ✔ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Votar | ✔ própria unidad | ✔ própria unidad | ✔ própria unidad | ✔ própria unidad | ✖ | ✔ própria unidad | ✖ | ✖ |
| Fechar item | ✔ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Gerar acta e enviar a firma | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ler resultado | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ após fechamento | ✖ | ✔ |
| Exportar trilha de voto (M34) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (pendente D-3) |

Regras:
- `admin_ph` não substitui consejo em voto e não recebe voto por delegação (personas-consejo-roles-rbac l.37). Pode operar cadastro e presença, sem voto.
- Quem vota é a unidade, exercida por copropietario habilitado ou apoderado com poder vigente em M16 (D-3, [DECIDIDO-CEO 2026-12-10, revogável]). Cargo de consejo não dá voto próprio: o consejero vota só pela própria unidade; `admin_ph` nunca vota. A matriz de personas `R*` (personas l.44) lê-se assim.
- Apoderado vota só com poder vigente em M16 (Q-5).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Copropietario habilitado | decidir o destino do conjunto | convocatória no prazo, votar pela própria unidad, resultado após fechamento | quórum e coeficiente (Ley 675) | pauta, presença própria, resultado | voto simples/calificada | cota aprovada em asamblea (M8) | impugnação conforme lei `[PENDENTE-ASESOR]` |
| Apoderado | representar copropietario | votar só com poder vigente em M16 | poder válido e registrado | item em votação | voto delegado | — | via copropietario |
| Residente não votante | acompanhar decisões | presença sem voto | não votar por unidade alheia | pauta | — | cota se contrato obriga | PQRS/SAC |
| Presidente/secretario consejo | asamblea válida e acta fiel | criar, convocar, fechar item, gerar acta a firma | prazo de convocatória de `jurisdiction_rule` | presença, quórum, resultado | condução e fechamento | — | — |
| Consejo (consejero/tesorero) | fiscalização do ato | presença, quórum, resultado; voto própria unidad | não substituir copropietario | resultado | voto próprio | — | apontar vício de quórum |
| Admin_ph | operar cadastro/presença | criar assembleia, registrar presença | nunca votar nem receber delegação | cadastro e resultado | operação | — | — |
| Revisor_fiscal | trilha íntegra | resultado e export de trilha (D-3 pendente) | parecer independente | resultado/trilha | parecer | honorários fora do app (D20) | apontar irregularidade |
| Administradora | asamblea sem nulidade | acompanhar carteira | convocatória via M6/SAC (D21) | agregado | — | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | voto por coeficiente auditável | — | nenhum voto automático por agente | métricas de quórum | — | custo da operação | — |

## 4. Histórias e regras

US (usuário) e RN (regra) com fonte. Regra jurídica sem fonte verificada = `[PENDENTE-ASESOR]`.

- **US-1** Como secretario, cadastro uma assembleia com tipo e modalidade para que a convocatória seja válida. Fonte: fluxo admin 1–7 (modulo-asambleas-copropiedad).
  - RN-1: `type` ∈ {`ordinaria`, `extraordinaria`}; `modality` ∈ {`presencial`, `virtual`, `hibrida`}. Checklist por tipo: `[PENDENTE-ASESOR]` (debate-legal R3, brief-revision l.59–62).
  - RN-2: `scheduled_at` em `America/Bogota`. Armazenado em `timestamptz`.
- **US-2** Como presidente, envio convocatória com antecedência mínima. Fonte: convocatoria P1 (modulo-asambleas-copropiedad; citação de prioridade, não limite); M6 l.136.
  - RN-3: plazo mínimo de convocatória = `jurisdiction_rule` (`rule_key='convocation.min_days'`). Valor `[PENDENTE-ASESOR]` (Q-2).
  - RN-4: envio via M6 com evento `governance.assembly.convened.v1`. Canal (email, push, WhatsApp) segue M6 RN-6/RN-7 e Ley 2300 `[PENDENTE-ASESOR]`.
- **US-3** Como secretario, registro presença e apoderados antes do quórum. Fonte: modulo-asambleas-copropiedad (modalidades); M16 poderes.
  - RN-5: uma presença por unidade por assembleia (`unique(assembly_id, unit_id)`). Co-propietarios com uma unidade: `[PENDENTE-ASESOR]` (Q-4).
  - RN-6: apoderado exige poder vigente em M16. Sem poder, presença é recusada.
  - RN-7: modalidade virtual exige método de identificação do votante e consentimento de gravação; ambos `[PENDENTE-ASESOR]` (Q-3, Q-7).
- **US-4** Como sistema, calculo quórum por coeficiente. Fonte: M1 RN-8 (snapshot da versão vigente); modulo-asambleas-copropiedad (quórum).
  - RN-8: `present_coefficient = soma(coefficient_value)` das unidades presentes; `required_coefficient` vem de `jurisdiction_rule`. Limiar: `[PENDENTE-ASESOR]` (Q-1).
  - RN-9: cada cálculo grava `assembly_quorum_check` (append-only). Só o último cálculo com `quorum_met=true` libera votação.
  - RN-10: quórum insuficiente → `suspended`. Regra de retomada: `[PENDENTE-ASESOR]` (Q-8).
- **US-5** Como copropietario habilitado, voto em cada item. Fonte: product doc (tipos de voto).
  - RN-11: um voto por `(assembly_item_id, unit_id)` (constraint). O `person_id` é o ator que exerceu o voto da unidade, não a identidade do voto: dois copropietarios da mesma unidade não votam duas vezes. Repetição = erro, não sobrescrita (D-3).
  - RN-12: o voto grava `coefficient_version_id` e `coefficient` (snapshot). Mudança posterior de coeficiente não altera voto (AC-4).
  - RN-13: votação só em `voting`. Em `suspended` ou fora de estado, rejeita.
  - RN-14: coeficiente da versão usada: snapshot na convocatoria ou no voto. Conflito: D-2.
- **US-6** Como secretario, fecho o item e congelo o resultado. Fonte: AC-5; regras de maioria `[PENDENTE-ASESOR]`.
  - RN-15: resultado congelado em `assembly_item_result`. Maioria simple/calificada: `[PENDENTE-ASESOR]` (Q-6).
  - RN-16: decisão de estatuto que exige assembleia não é derivada de M17 (M17 l.50).
- **US-7** Como secretario, gero rascunho de acta e envio à firma. Fonte: integracion-firma-actas (secuencia M10→M36; `BOARD_QUORUM`).
  - RN-17: acta só gera com `quorum_met=true` e itens fechados. Caso contrário, erro `quorum_not_met` (AC-5).
  - RN-18: acta contém disclaimer aprovado em G-LEGAL-ASM. Texto final `[PENDENTE-ASESOR]`.
  - RN-19: envio à firma só depois de `acta_pending`. Assinatura em M36 (G-LEGAL-ESIGN).
  - RN-20: revisão do consejo com prazo "48 h configurables" (integracion-firma-actas, DB-D). Valor e natureza do prazo: D-6.

## 5. Modelo de dados

Proposta de engenharia. Tabelas planejadas, não existentes. Todas com `coproperty_id` (tenant key; RLS por `app.coproperty_id`, padrão de `apps/api/db/migrations/0001_tenant_rls.sql:8`).

| Tabela | Campo | Tipo | Nulo | PII | Tenant key | country_code | Índices / unicidade / idempotência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `assembly` | id | uuid | não | não | — | — | PK |
| | coproperty_id | uuid | não | não | sim | — | índice (coproperty_id, scheduled_at) |
| | country_code | char(2) | não | não | — | sim | regra de quórum/convocatoria |
| | type | text enum | não | não | — | — | `ordinaria`, `extraordinaria` |
| | modality | text enum | não | não | — | — | `presencial`, `virtual`, `hibrida` |
| | status | text enum | não | não | — | — | `scheduled`, `live`, `quorum_check`, `suspended`, `voting`, `closed`, `acta_pending`, `completed` |
| | scheduled_at | timestamptz | não | não | — | — | `America/Bogota` na apresentação |
| | place_text / meeting_ref | text | sim | não | — | — | referência, não gravação |
| `assembly_item` | id, assembly_id, coproperty_id | uuid | não | não | sim | — | unique (assembly_id, position) |
| | country_code | char(2) | não | não | — | sim | |
| | vote_type | text enum | não | não | — | — | `simple`, `calificada`, `uninominal`, `lista` (Q-6) |
| | title | text | não | não | — | — | |
| | m32_ref | uuid | sim | não | — | — | referência M32 (rendición) |
| `attendance` | id, assembly_id, coproperty_id | uuid | não | não | sim | — | unique (assembly_id, unit_id) (RN-5) |
| | unit_id | uuid | não | não | — | — | referência M1 |
| | person_id | uuid | não | sim | — | — | referência M1 |
| | mode | text enum | não | não | — | — | `presencial`, `virtual` |
| | represented_by_person_id | uuid | sim | sim | — | — | apoderado (RN-6) |
| | power_ref | uuid | sim | não | — | — | referência M16 |
| | identity_method | text | sim | sim | — | sim | `[PENDENTE-ASESOR]` (Q-3) |
| | country_code | char(2) | não | não | — | sim | |
| `vote` | id, assembly_item_id, coproperty_id | uuid | não | não | sim | — | unique (assembly_item_id, unit_id) (RN-11, D-3); índice (assembly_id) |
| | assembly_id | uuid | não | não | — | — | herda `country_code` de assembly |
| | unit_id | uuid | não | não | — | — | unidade que vota (M1); identidade do voto |
| | person_id | uuid | não | sim | — | — | ator que exerceu o voto da unidade (trilha, não unicidade) |
| | choice | text enum | não | sim | — | — | `yes`, `no`, `abstain`, `blank`, `candidate_id` (conforme vote_type) |
| | coefficient_version_id | uuid | não | não | — | — | referência M1 |
| | coefficient | numeric(10,6) | não | não | — | — | snapshot (RN-12) |
| | cast_at | timestamptz | não | não | — | — | |
| `assembly_quorum_check` | id, assembly_id, coproperty_id | uuid | não | não | sim | — | índice (assembly_id, computed_at desc) |
| | country_code | char(2) | não | não | — | sim | |
| | present_coefficient | numeric(10,6) | não | não | — | — | |
| | required_coefficient | numeric(10,6) | não | não | — | — | |
| | quorum_met | boolean | não | não | — | — | |
| | rule_id | uuid | não | não | — | — | referência `jurisdiction_rule` |
| | computed_at | timestamptz | não | não | — | — | append-only |
| `assembly_item_result` | assembly_item_id, coproperty_id | uuid | não | não | sim | — | unique (assembly_item_id) |
| | favor / against / abstain / blank | numeric(10,6) | não | não | — | — | congelado no fechamento |
| | decided | text enum | não | não | — | — | `approved`, `rejected`, `no_decision` `[PENDENTE-ASESOR]` |
| | closed_at, closed_by | timestamptz / uuid | não | sim | — | — | |
| `acta_draft` | id, assembly_id, coproperty_id | uuid | não | não | sim | — | unique (assembly_id, version) |
| | country_code | char(2) | não | não | — | sim | |
| | version | int | não | não | — | — | |
| | document_ref | uuid | não | não | — | — | M16 (GOV) |
| | m36_request_ref | uuid | sim | não | — | — | M36 |
| | status | text enum | não | não | — | — | `draft`, `sent_to_sign`, `signed` (M36 evento) |
| `jurisdiction_rule` | id | uuid | não | não | — | — | catálogo global, sem tenant |
| | country_code | char(2) | não | não | — | sim | unique (country_code, rule_key, version) |
| | rule_key | text | não | não | — | — | ex.: `convocation.min_days`, `quorum.required_coefficient`, `majority.simple`, `majority.qualified` |
| | value | jsonb | não | não | — | — | |
| | source | text | não | não | — | — | norma ou `[PENDENTE-ASESOR]` |
| | version | int | não | não | — | — | |
| | valid_from | date | não | não | — | — | |

Eventos de auditoria (M34) gravam `actor`, `action`, `entity`, `before`/`after` em tabela append-only; sem campo de voto em claro no log de sistema (ver RNF).

## 6. API

Rotas planejadas. Não existem `/v1/assemblies*`. Hoje só há `/v1/governance/approvals` (fixture, `apps/api/src/app.ts:127-130`, `apps/api/src/modules/governance/handlers.ts:13`, `:29`). Formato de erro planejado conforme M8: `{ error: { code, message_es_co } }`. O handler atual usa `{ error, message }` (`handlers.ts:44-48`). Unificação: engenharia (sem D-n de produto).

`Idempotency-Key`: não exigido. M10 não tem escrita financeira ou de pagamento. Unicidade de voto e de presença é garantida por constraint (RN-5, RN-11), não por chave de requisição.

**Dono único do rascunho de acta (RF-121, reconciliação 2026-12-14):** tabela `acta_draft`, estados e rotas `POST /v1/assemblies/:id/acta-drafts` e `.../send-to-signature` são do **M10**. O M46 é só a tela de secretaria que lê e revisa (a rota `review` dele grava `review_status` na mesma tabela); o M57 (proposta) gera texto assistido em `minutes_drafts` próprio e, ao aprovar, materializa o `acta_draft` do M10 — nunca publica acta por conta própria.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/assemblies` | secretario_consejo, presidente_consejo, admin_ph | `type`, `modality`, `scheduled_at` | 201 `assembly` | 403 `forbidden_role`; 422 `invalid_type_or_modality` |
| POST | `/v1/assemblies/:id/items` | secretario_consejo, presidente_consejo | `title`, `vote_type`, `position` | 201 `assembly_item` | 409 `assembly_not_scheduled`; 409 `position_taken` |
| POST | `/v1/assemblies/:id/convocations` | presidente_consejo, secretario_consejo | — | 201 `convocation` | 422 `convocation_min_days_not_met` (RN-3); 422 `no_items`; 409 `already_convened` |
| POST | `/v1/assemblies/:id/attendance` | secretario_consejo, admin_ph, copropietario habilitado (própria) | `unit_id`, `person_id`, `mode`, `power_ref?` | 201 `attendance` | 409 `unit_already_registered`; 403 `power_not_valid` (RN-6) |
| POST | `/v1/assemblies/:id/quorum-checks` | presidente_consejo, secretario_consejo, consejero | — | 200 `{present_coefficient, required_coefficient, quorum_met}` | 409 `assembly_not_live` |
| POST | `/v1/assemblies/:id/items/:itemId/votes` | copropietario habilitado, consejero, tesorero, secretario (própria) | `choice` | 201 `vote` | 409 `vote_already_recorded` (RN-11); 409 `assembly_not_voting`; 422 `choice_invalid_for_vote_type` |
| POST | `/v1/assemblies/:id/items/:itemId/close` | presidente_consejo, secretario_consejo | — | 200 `assembly_item_result` | 409 `item_not_open` |
| POST | `/v1/assemblies/:id/acta-drafts` | secretario_consejo | — | 201 `acta_draft` | 422 `quorum_not_met` (RN-17); 409 `items_open` |
| POST | `/v1/assemblies/:id/acta-drafts/:draftId/send-to-signature` | secretario_consejo | — | 202 | 409 `already_sent`; 422 `not_acta_pending` |
| GET | `/v1/assemblies/:id` | secretario, presidente, consejero, tesorero, admin_ph; copropietario habilitado | — | 200 `assembly` | 403 `forbidden_role`; 404 |
| GET | `/v1/assemblies/:id/items/:itemId/result` | habilitados; após fechamento | — | 200 `assembly_item_result` | 409 `item_not_closed`; 403 `forbidden_role` |
| GET | `/v1/assemblies/:id/vote-trail` | revisor_fiscal, secretario (export M34) | — | 200 trilha | 403 `forbidden_role`; pendente D-3 |

## 7. Eventos

Convenção do repo: `<dominio>.<agregado>.<acao>.v<n>` (`docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §3.1; ADR-020). Produtos planejados. Entrega por outbox transacional (ADR-020; `plataforma-comunicaciones` §3.1). Tópico MQTT só para estado operacional sem PII.

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `governance.assembly.convened.v1` | M10 | M6 (convocatoria) | `assembly_id`, `coproperty_id`, `scheduled_at`, `country_code` | outbox |
| `governance.assembly.quorum_checked.v1` | M10 | M36 (`BOARD_QUORUM`), M34, M14 | `assembly_id`, `quorum_met`, `quorum_check_id` | outbox |
| `governance.assembly.vote_recorded.v1` | M10 | M34 | `vote_id`, `assembly_item_id`, `coefficient_version_id`, `coefficient` (sem `choice`) | outbox |
| `governance.assembly.item_closed.v1` | M10 | M34, M14 | `assembly_item_id`, `decided` | outbox |
| `governance.assembly.acta_generated.v1` | M10 | M16 (GOV), M36, M46 | `acta_draft_id`, `document_ref` | outbox |
| `governance.assembly.acta_signed.v1` | M36 | M10 (status), M16, M34 | `acta_draft_id`, `envelope_ref` | outbox |

Nota: o `choice` do voto nunca vai no evento. Decisão de publicar voto individual: D-5.

## 8. Requisitos não funcionais

Jurisdição `CO` (padrão de [multi-pais-nucleo](../../architecture/multi-pais-nucleo-y-adaptadores.md)):
- **Específico da Colômbia** (todo valor como dado em `jurisdiction_rule`, com fonte ou `[PENDENTE-ASESOR]`): Ley 675 de 2001 (regime de PH e asamblea); decretos de asamblea virtual (398 e 579; vigência e ano a confirmar por asesor, D-4); Ley 2300 (horário de contato em convocatoria, Q-2); Ley 1581 (custodia e retenção de voto e acta, Q-9); Ley 527 (mensagem de dados e firma, ADR-005); fuso `America/Bogota`; locale `es-CO`. Não há moeda nem cálculo fiscal neste módulo (M10 não move dinheiro).
- **Reaproveitável** (sem constante de país no código): modelo de snapshot de coeficiente versionado; máquina de estados da assembleia; regras de quórum e maioria lidas de `jurisdiction_rule`; trilha append-only; RLS por `coproperty_id`; eventos e outbox.
- Não há referência ou requisito brasileiro neste módulo.

Outros RNF:
- **Retenção:** acta e trilha de voto: prazo `[PENDENTE-ASESOR]` (Q-9, D-4). Em M16, GOV é permanente como política planejada, sem validação legal (`M16` l.33).
- **Auditoria:** toda transição de estado e toda escrita de voto/presença gera registro append-only (M34). Sem log de `choice` em claro.
- **Privacidade:** `person_id`, `represented_by_person_id`, `identity_method` e `choice` são PII de tratamento sensível. Acesso por RLS e papel. Export só para revisor_fiscal com trilha.
- **Consistência:** fechamento de item e geração de acta em transação; quórum recalculado no fechamento se houver nova presença após último cálculo (RN-9).
- **Desempenho:** cálculo de quórum é soma sobre `attendance` da assembleia, sem consultas por unidade. Sem números de carga definidos (fora de escopo de spec).

## 9. Estado real no repo

Verificado (`grep` em `/tmp/wt-gates`):
- Núcleo de domínio existe: `apps/api/src/modules/assembly/domain.ts` (teste em `domain.test.ts`). Contém máquina de estados (`check_quorum`, `open_voting`, `suspend`), quórum por coeficiente em micro-unidades (1e-6, `bigint`; `numeric(10,6)` guardado como string), regras de voto ponderado por coeficiente e `assertNoPriorVoteByUnit` (RF-123: dois copropietarios da mesma unidade não votam duas vezes).
- Fatia M10-1 (2026-12-14, PR deste turno): tabelas `assembly`, `assembly_item` e `assembly_vote` em `schema.ts` + migration 0135, com RLS FORCE, policy `TO gestiaph_app` (regra C), PK/FK compostas por `coproperty_id`, grants mínimos (voto só SELECT/INSERT, guarda append-only) e `unique(assembly_item_id, unit_id)` (RN-11/D-3). Teste Postgres: `apps/api/src/modules/assembly/assembly-vote-db.test.ts` (segundo dono da mesma unidade recusado 23505; outra unidade aceita; RLS; append-only).
- `assemblyExists` (`apps/api/src/livekit/assembly-access.ts`) já lê a tabela `assembly` sob RLS (antes retornava `false` fixo); sem linha, nenhum token de assembleia.
- Maiorias e quórum, Ley 675 arts. 45-46 `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: maioria ordinária = mais da metade dos coeficientes representados, com abstenções no denominador; maioria qualificada = 70% inclusive; nenhuma maioria acima de 70%, salvo extinção da propiedad horizontal. Quórum = mais da metade dos coeficientes. Segunda convocatória (art. 41) = qualquer número plural de proprietários; o código deixa o tratamento para a fatia M10-2.
- M1 `coefficient_version` e `jurisdiction_rule` já existem no repo (`apps/api/src/db/schema.ts`). A linha "M1 coeficiente" de §2 estava desatualizada e foi corrigida.
- Roles de consejo existem: `apps/api/src/auth/roles.ts:6-19`. `Role.PRESIDENTE_CONSEJO`, `CONSEJERO`, `TESORERO_CONSEJO`, `SECRETARIO_CONSEJO`, `ADMIN_PH`, `COPROPIETARIO`, `RESIDENTE`.
- Fixture de aprovação com `module_ref: "M10"` (tipo): `apps/api/src/modules/domain/dev-fixtures.ts`. Aprovações fixture: `:130` (array), `:321-331` (`castApprovalVote` incrementa `votes_cast` sem identidade, sem dedupe, sem coeficiente).
- Contrato: `packages/contracts/src/governance.ts:3-13`. `quorum: double|triple|plenary` e `module_ref` com `M10`. Sem coeficiente, sem pessoa.
- Rotas existentes: `GET /v1/governance/approvals`, `POST /v1/governance/approvals/:id/vote` (`apps/api/src/app.ts:127-130`). Não há `/v1/assemblies*`.
- Shell do consejo: `apps/web/src/features/consejo/pages/ConsejoPage.tsx` (rota `/consejo`; aba "Asambleas" é planejada no RBAC, não verificada como funcional).
- Schema: `apps/api/src/db/schema.ts` (management_companies, coproperties, memberships) + `assembly`, `assembly_item`, `assembly_vote` (fatia M10-1). RLS: migration 0135 e `apps/api/db/migrations/0001_tenant_rls.sql:1-8`.
- Sem rota de assembleia (`/v1/assemblies*`), sem `outbox`, sem `Idempotency-Key`, sem `country_code` nas tabelas da fatia. `jurisdiction_rule` existe (ver topo de §9). Estado: `dominio` + persistência parcial, sem rota.

## 10. Testes

Planejados. Nenhum existe. Mapeados a US/RN.

| ID | Tipo | Cenário | Cobre |
| --- | --- | --- | --- |
| T-1 | unidade | convocatoria recusada se `scheduled_at` < plazo mínimo lido de `jurisdiction_rule` (fixture com valor marcado) | US-2, RN-3 |
| T-2 | unidade | quórum: presentes com coeficiente somado correto; `quorum_met` false → `suspended` | US-4, RN-8, RN-10 |
| T-3 | unidade | voto duplicado mesma `(item, unit)` → 409/23505, sem sobrescrita (implementado no teste Postgres do M10-1) | US-5, RN-11, D-3 |
| T-4 | unidade | mudança de `coefficient_value` após voto não altera `vote.coefficient` | US-5, RN-12 (AC-4) |
| T-5 | integração | voto em `suspended` → 409 `assembly_not_voting` | US-5, RN-13 |
| T-6 | integração | acta com `quorum_met=false` → 422 `quorum_not_met` | US-7, RN-17 (AC-5) |
| T-7 | integração | RLS: pessoa de outro `coproperty_id` não lê assembleia nem voto | RNF Privacidade, G-TENANT |
| T-8 | integração | evento `vote_recorded.v1` não contém `choice` | Eventos §7 |
| T-9 | unidade | apoderado sem poder vigente → 403 `power_not_valid` | US-3, RN-6 |
| T-10 | integração | `send-to-signature` duplicado → 409 `already_sent` | US-7, RN-19 |

Testes que dependem de regra jurídica (T-1, T-2, RN-15) usam valor de fixture marcado como `[PENDENTE-ASESOR]`, não número de lei.

## 11. Debate e decisões

Simulação de equipe. Não é decisão do CEO. Cada papel: posição ou "sem impacto" com motivo.

| Papel | Posição | Fonte |
| --- | --- | --- |
| CEO | Decide estado de G-LEGAL-ASM e épica de M10 (D-1, D-7). Aprovado: `docs/product/modulo-asambleas-copropiedad.md` (owner CEO, 2026-12-08). | modulo-asambleas-copropiedad; catalogo-modulos l.228 |
| CTO | RLS por `coproperty_id` em todas as tabelas; quórum no serviço; sem M10 no dia 90 (debate-cto l.253). | debate-cto l.253; ADR-001 |
| SD | Contexto `gobierno-asambleas` separado de M17 e M36. M10 não reusa fixture de `governance/approvals`. | departamento-gobierno-asambleas; M17 l.50 |
| SA | Quórum e estado de assembleia no serviço; M36 consome `quorum_met` por evento. | debate-sa l.40; M36 |
| DP | Modalidade e regra de jurisdição por Strategy/`jurisdiction_rule`. Sem `if (country === 'CO')` no código. | multi-pais-nucleo §4–§5 |
| CPO | Prioridade P1 convocatoria e lista manual; P2 voto digital e quórum; P3 virtual com M32 (sequência de produto, não limite). M10 fora da demo inicial sem corte de escopo (D-10). | debate-cpo l.34; modulo-asambleas fases; catalogo l.44 |
| CFO | Coeficiente versionado de M1 (RN-3). Acta pós-quórum → firma sequencial. | debate-cfo l.34; debate-cfo-m35-m36 R3 |
| COO | Operação presencial e híbrida: check-in, suporte de voto, contingência de conexão. Sem SLA definido (Q-10). | modulo-asambleas (modalidades) |
| CMO | Não vender "asamblea con validez legal". Disclaimer obrigatório. Sem pacote NIIF dia 1 (debate-cmo l.249). | debate-cmo l.249; debate-legal R3 |
| CHRO | Sem impacto direto. Papéis de secretario e presidente não envolvem dado de RH. | personas-consejo-roles-rbac |
| CCO | Consolidado de presença/quórum para administradora sem impacto contratual direto. | M46 l.9 (shell) |
| CCS | Residente pergunta sobre assembleia via M33; resposta não altera voto nem quórum. | M33 (planejado) |
| CSO | PII de voto e identidade. Gravação com consentimento. RLS e export restrito. | Ley 1581 (Q-9); RNF Privacidade |
| Legal | Sem parecer. Perguntas ao asesor CO (Q-1 a Q-9). Disclaimers aprovados antes de GA. | cluster-juridico l.225–235; brief-revision l.59–62 |
| Crítico | Aprovado para spec com bloqueios: G-LEGAL-ASM, G-TENANT, M1, M16. Objeções C-1 a C-5 abaixo. | debate-critic l.29, l.38, l.330 |

Decisões (D-n). Nenhuma escolha silenciosa.

| ID | Conflito / decisão | Fontes | Estado | Dono |
| --- | --- | --- | --- | --- |
| D-1 | G-LEGAL-ASM: `en progreso` vs `abierto` | critico l.29, l.132 vs l.84, l.111, l.331; cluster-juridico l.24, l.36 | resolvido: `abierto` (D-O3 §3, sem dossiê datado → mais restritivo) | CEO (ratificar) |
| D-2 | Snapshot de coeficiente: na convocatoria (M1 RN-8) ou no voto (M10 RN-12) | M1 RN-8; M10 AC-4 | pendente CEO + asesor | CEO / Legal |
| D-3 | Quem vota: copropietario habilitado (product) vs consejo `R*` (personas l.44) | modulo-asambleas; personas l.44 | [DECIDIDO-CEO 2026-12-10, revogável]: voto é da unidade — copropietario habilitado ou apoderado com poder M16; cargo de consejo vota só pela própria unidade; `admin_ph` nunca vota. Constraint: `unique(assembly_item_id, unit_id)`, não `(item, person_id)` ([R-1](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)) | CEO |
| D-4 | Vigência dos Decretos 398/579 sem ano confirmado; prazo de retenção de voto e acta | cluster-juridico l.229; debate-legal R3; M34 | pendente asesor | Legal ext. |
| D-5 | Publicação de voto individual ou PII em acta (integracion-firma l.34) | integracion-firma l.34; risco 5 | pendente CEO + asesor | CEO / Legal |
| D-6 | Prazo "48 h configurables" de revisão do consejo: natureza e valor | integracion-firma l.31 | pendente asesor | Legal ext. |
| D-7 | Épica de M10: E6 (catálogo l.44, critico l.154) vs "GA E5" (critico l.84, l.331; debate-critic l.29) | catálogo l.44; critico l.84, l.154 | resolvido: E6 (catálogo l.44 e critico l.154); "GA E5" é nota de gate, épica segue o catálogo | CEO (ratificar) |
| D-8 | Catálogo: M10 duplicado (l.44 com gate G-LEGAL-ASM; l.47 com "mercado" e gate "—") | catalogo-modulos l.44, l.47 | resolvido na spec: l.44 é canônica (D-O3 §5); l.47 é defeito de catálogo (LotFontes) | CEO / CPO |
| D-9 | Nome de evento: `assembly.*` (spec antiga) vs `governance.assembly.*.v1` | M10 antigo; plataforma §3.1 | aceita (engenharia): convenção do repo | CTO |
| D-10 | Ordem P1/P2/P3 e M10 fora da demo inicial (CPO) vs escopo completo do módulo (sem corte). | debate-cpo l.34; catálogo l.44 | pendente CEO | CEO |
| D-11 | Validade legal de assembleia, acta ou voto (responsabilidade do asesor e da administradora); GestiaPH não certifica. | debate-legal R3; RN-18 | pendente asesor | Legal ext. |
| D-12 | Transmissão de vídeo e sala virtual própria (canal externo; sem integração no módulo). | M10 §1 | pendente CEO | CEO |
| D-13 | Votação informal e pesquisa (M17; sondagem sem quórum não é assembleia). | M17 l.50; M10 C-3 | pendente CEO | CEO |
| D-14 | Assinatura eletrônica nativa (M36 / ADR-005). | ADR-005 | aceita (ADR-005) | CEO |
| D-15 | M10 só registra a multa aprovada em ata; a cobrança vira cargo do M8 e o pagamento do M9. Valor e legalidade ficam com o asesor. | M10 §1; `docs/programa/decisoes-ceo-2026-12-10.tsv` (M10, D-15) | `[DECIDIDO-CEO 2026-12-10, revogável]` | CEO |
| D-16 | Hardware de presença física (M12). | M12 §1 | pendente CEO | CTO |
| D-17 | Outras jurisdições além de CO: pacote de país; demais países só como dado em `jurisdiction_rule`, sem código. | multi-país-núcleo | pendente CEO | CEO |

Objeções do Crítico (C-n):
- C-1: voto sem identidade e sem coeficiente = acta impugnável. Mitigação: RN-11, RN-12, T-3, T-4.
- C-2: "asamblea legal" vendida como produto = falsa segurança. Mitigação: disclaimer (RN-18); CMO sem promessa.
- C-3: M17 não substitui assembleia (M17 l.50). M10 não aceita votação informal como quórum.
- C-4: `castApprovalVote` atual (`dev-fixtures.ts:321-331`) não pode virar base de M10. Substituir, não estender (sem shim).
- C-5: publicar `choice` em evento ou log viola sigilo e Ley 1581. Mitigação: T-8.

## 12. Perguntas abertas (Q-n)

Dono do bloco: asesor legal CO (Legal ext.), salvo indicado. Prazo: antes de M10-2.

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é o limiar de quórum (coeficiente presente) por tipo de assembleia, em Ley 675 e reglamento, e como se aplica em asamblea virtual? | Legal ext. | antes de M10-2 |
| Q-2 | Qual é o plazo mínimo de convocatoria para ordinária e extraordinária, e se Ley 2300 horário de contato se aplica à convocatoria? | Legal ext. | antes de M10-3 |
| Q-3 | Qual método de identificação do votante é válido em asamblea virtual, e quais consentimentos são exigidos? | Legal ext. | antes de M10-5 |
| Q-4 | Quando varios copropietarios dividem uma unidade, quem vota e como se evita doble conteo de coeficiente? | Legal ext. | antes de M10-2 |
| Q-5 | Qual validade tem poder de apoderado registrado em M16 para votar em asamblea? Requisitos de forma? | Legal ext. + Produto M16 | antes de M10-4 |
| Q-6 | Quais são as mayorías simple e calificada por tipo de decisão, e a votação uninominal/lista para consejo se distingue? | Legal ext. | antes de M10-3 |
| Q-7 | Quais disclaimers de validade são obrigatórios na acta, e a gravação exige consentimento de cada participante? | Legal ext. + CPO | antes de M10-6 |
| Q-8 | Se quórum for insuficiente, a assembleia pode ser retomada na mesma data? Qual prazo? | Legal ext. | antes de M10-2 |
| Q-9 | Qual é o prazo de retenção de votos e actas, e quem é responsável pela custodia (GestiaPH ou administradora)? | Legal ext. + CSO | antes de M10-7 |
| Q-10 | Qual SLA de suporte durante assembleia presencial/híbrida? | COO | antes de M10-5 |

## 13. Riscos

Máximo 5.

1. Acta sem quórum ou sem identidade do votante gera impugnação. Mitigação: RN-5, RN-11, RN-17; G-LEGAL-ASM antes de GA.
2. Mudança de coeficiente durante assembleia altera resultado. Mitigação: snapshot (RN-12); decidir D-2.
3. Dependência cruzada de M1 e M16 atrasa M10 inteiro. Mitigação: M10-1 sem coeficiente real usa fixture marcada.
4. Vazamento de voto individual via evento ou log. Mitigação: T-8, C-5.
5. Marketing de "asamblea legal" sem parecer. Mitigação: C-2, disclaimer, CMO sem promessa.

## 14. Fora de escopo

- Validade legal de assembleia, acta ou voto (D-11).
- Transmissão de vídeo e sala virtual própria (D-12).
- Votação informal e pesquisa, M17 (D-13).
- Assinatura eletrônica nativa, M36 / ADR-005 (D-14).
- Pagamento e cobrança de multa de assembleia, M8/M9 (D-15).
- Hardware de presença, M12 (D-16).
- Outras jurisdições além de CO (D-17).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-7): pessoa de outro `coproperty_id` não lê assembleia, presença, voto nem acta; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em assembleias/itens/presenças/votos/resultados.
- [ ] Cross-role 403: residente não votante não vota nem cadastra assembleia; só secretario/presidente conduzem (US-1/US-2/US-7) e papéis sem função recebem 403 `forbidden_role` (apoderado sem poder vigente em M16 → 403 `power_not_valid`, RN-6/T-9).
- [ ] US-1/RN-1/RN-2: `type`/`modality` fora do enum são recusados; `scheduled_at` em `America/Bogota` gravado em `timestamptz`.
- [ ] US-2/RN-3/RN-4/T-1: convocatória antes do plazo mínimo de `jurisdiction_rule` é recusada; envio via M6 emite `governance.assembly.convened.v1` (WhatsApp só Baileys não oficial D6 via M74, nunca oficial).
- [ ] US-3/RN-5: uma presença por `(assembly_id, unit_id)`; duplicada é recusada sem sobrescrever a primeira.
- [ ] US-4/RN-8/RN-9/RN-10/T-2: quórum soma coeficientes das unidades presentes, grava `assembly_quorum_check` append-only e só `quorum_met=true` libera votação; insuficiente → `suspended`.
- [ ] US-5/RN-11/RN-12/RN-13/T-3,T-4,T-5: um voto por `(item, unit)` (D-3; repetição 409/23505), voto fora de `voting` recusado e snapshot de coeficiente imune a mudança posterior em M1; evento de voto sem `choice` (T-8). Constraint e teste Postgres feitos; rota pendente.
- [ ] US-6/RN-15/RN-16: resultado congelado por item após fecho; nenhuma decisão de estatuto é derivada de encuesta M17.
- [ ] US-7/RN-17/RN-19/T-6,T-10: acta só gera com quórum e itens fechados (senão 422 `quorum_not_met`), com disclaimer aprovado; envio à firma M36 duplicado → 409 `already_sent`.
- [ ] Seed demo es-CO: assembleia ordinaria híbrida de conjunto fictício em Cali com pauta (presupuesto, cuota extraordinaria), presenças por coeficiente somando quórum, um apoderado com poder M16 e acta em rascunho; contestação via SAC (D21) e docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

| ID | Épica | Entrega | Gate | Depende de |
| --- | --- | --- | --- | --- |
| M10-1 | E6 (D-7) | Modelo de dados e máquina de estados (`assembly`, `assembly_item`, `attendance`, `vote`, `assembly_quorum_check`, `jurisdiction_rule`) com RLS | G-TENANT; G-LEGAL-ASM (modelo pode começar) | G-TENANT |
| M10-2 | E6 | Convocatoria, presença e quórum (RN-3 a RN-10) | G-LEGAL-ASM | M10-1, M1 coeficiente |
| M10-3 | E6 | Votação por item e fechamento (RN-11 a RN-15) | G-LEGAL-ASM | M10-2 |
| M10-4 | E6 | Apoderado e poder M16 (RN-6) | G-LEGAL-ASM | M16 implementado; M10-2 |
| M10-5 | E6 | Modalidade virtual e híbrida (RN-7) | G-LEGAL-ASM | M10-3; Q-3 |
| M10-6 | E6 | Acta e envio a firma (RN-17 a RN-20) | G-LEGAL-ASM; G-LEGAL-ESIGN | M10-3; M36 |
| M10-7 | E6 | Trilha de auditoria exportável (M34) e retenção | G-COMPLIANCE-AUDIT; G-LEGAL-ASM | M10-6; Q-9 |

Nota: M46 (secretaría de asamblea) depende de M10-1 e M10-6 (M46 l.9).
